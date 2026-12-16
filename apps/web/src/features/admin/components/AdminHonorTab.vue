<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { ApiError } from '@/api/client';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import BaseAvatar from '@/components/base/BaseAvatar.vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import AdminModal from './AdminModal.vue';
import AdminSwitch from './AdminSwitch.vue';
import {
  asRecord,
  boolFrom,
  deadlineText,
  errorText,
  strOrNull,
} from '../constants';
import {
  addAdminHonorCandidate,
  fetchAdminHonorPeriod,
  fetchAdminHonorPeriods,
  fetchAdminMembers,
  fetchAdminSetting,
  updateAdminSetting,
  withdrawAdminHonorCandidate,
  type AdminHonorCandidate,
  type AdminHonorPeriodDetail,
  type AdminHonorPeriodSummary,
  type AdminMember,
} from '../api';

const toast = useToast();
const { can } = usePermission();
const canWrite = computed(() => can('honor.manage'));

const loading = ref(true);
const error = ref('');
const version = ref(0);
const rawValue = ref<Record<string, unknown>>({});
const periodSummary = ref<AdminHonorPeriodSummary | null>(null);
const detail = ref<AdminHonorPeriodDetail | null>(null);
const members = ref<AdminMember[]>([]);

const config = reactive({
  activePeriodCode: null as string | null,
  votingEnabled: true,
  titleOverride: null as string | null,
  deadlineTextOverride: null as string | null,
});

const titleInput = ref('');
const deadlineInput = ref('');
const configSaving = ref(false);
let inputsInitialized = false;

function applyConfig(value: unknown) {
  const record = asRecord(value);
  config.activePeriodCode = strOrNull(record, 'activePeriodCode');
  config.votingEnabled = boolFrom(record, 'votingEnabled', true);
  config.titleOverride = strOrNull(record, 'titleOverride');
  config.deadlineTextOverride = strOrNull(record, 'deadlineTextOverride');
}

function initInputs() {
  const period = detail.value?.period;
  if (!period) return;
  titleInput.value = config.titleOverride ?? period.title;
  deadlineInput.value = config.deadlineTextOverride ?? deadlineText(period.deadline);
  inputsInitialized = true;
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const setting = await fetchAdminSetting('honor.config');
    version.value = setting.version;
    rawValue.value = asRecord(setting.value) ?? {};
    applyConfig(setting.value);

    const [periods, memberPage] = await Promise.all([
      fetchAdminHonorPeriods({ status: 'all', includeDraft: true, limit: 50 }),
      fetchAdminMembers({ status: 'active', limit: 100 }).catch(() => null),
    ]);
    if (memberPage) members.value = memberPage.items;

    const list = periods.items;
    const matched =
      list.find((p) => p.code === config.activePeriodCode) ??
      list.find((p) => p.status === 'open') ??
      list[0] ??
      null;
    periodSummary.value = matched;
    if (matched) {
      const nextDetail = await fetchAdminHonorPeriod(matched.code);
      detail.value = nextDetail;
      if (!config.activePeriodCode) config.activePeriodCode = matched.code;
      if (!inputsInitialized) initInputs();
    }
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : errorText(e, '荣誉评选加载失败，请稍后重试');
  } finally {
    loading.value = false;
  }
}

async function patchConfig(patch: Record<string, unknown>): Promise<boolean> {
  if (configSaving.value) return false;
  configSaving.value = true;
  try {
    const value = {
      ...rawValue.value,
      activePeriodCode: config.activePeriodCode,
      votingEnabled: config.votingEnabled,
      titleOverride: config.titleOverride,
      deadlineTextOverride: config.deadlineTextOverride,
      ...patch,
    };
    const result = await updateAdminSetting('honor.config', {
      value,
      baseVersion: version.value,
    });
    version.value = result.version;
    rawValue.value = asRecord(result.value) ?? value;
    applyConfig(result.value);
    return true;
  } catch (e) {
    toast.error(errorText(e, '保存失败，请稍后重试'));
    return false;
  } finally {
    configSaving.value = false;
  }
}

async function toggleVoting(next: boolean) {
  const ok = await patchConfig({
    votingEnabled: next,
    activePeriodCode: periodSummary.value?.code ?? config.activePeriodCode,
  });
  if (ok) toast.success(next ? '投票已开启' : '投票已关闭，前台显示「已结束」');
}

async function saveHonorText() {
  const period = detail.value?.period;
  if (!period || !canWrite.value) return;
  const title = titleInput.value.trim();
  const deadline = deadlineInput.value.trim();
  if (!title || title.length > 24) {
    toast.warn('标题需为 1—24 字');
    return;
  }
  if (deadline.length > 24) {
    toast.warn('截止说明最多 24 字');
    return;
  }
  const defaultDeadline = deadlineText(period.deadline);
  const titleOverride = title === period.title ? null : title;
  const deadlineTextOverride = deadline === defaultDeadline ? null : deadline || null;
  config.activePeriodCode = period.code;
  const ok = await patchConfig({ titleOverride, deadlineTextOverride });
  if (!ok) return;
  titleInput.value = title;
  deadlineInput.value = deadline;
  toast.success('本期评选信息已保存');
}

// ------------------------------------------------------------- 候选人

const candidates = computed<AdminHonorCandidate[]>(() => detail.value?.candidates ?? []);
const candidateIds = computed(() => new Set(candidates.value.map((c) => c.userId)));
const pool = computed(() => members.value.filter((m) => !candidateIds.value.has(m.id)));

const addOpen = ref(false);
const addUserId = ref('');
const addReason = ref('');
const addSaving = ref(false);

const addValid = computed(
  () =>
    !!addUserId.value &&
    addReason.value.trim().length >= 10 &&
    addReason.value.trim().length <= 120,
);

function openAdd() {
  addUserId.value = '';
  addReason.value = '';
  addOpen.value = true;
}

async function reloadDetail() {
  const period = periodSummary.value;
  if (!period) return;
  try {
    detail.value = await fetchAdminHonorPeriod(period.code);
  } catch (e) {
    toast.error(errorText(e, '候选人列表刷新失败，请稍后重试'));
  }
}

async function submitAdd() {
  const period = detail.value?.period;
  if (!period || !addValid.value || addSaving.value) return;
  addSaving.value = true;
  try {
    await addAdminHonorCandidate(period.id, {
      userId: addUserId.value,
      reason: addReason.value.trim(),
    });
    toast.success('已加入候选名单');
    addOpen.value = false;
    await reloadDetail();
  } catch (e) {
    toast.error(errorText(e, '添加候选人失败，请稍后重试'));
  } finally {
    addSaving.value = false;
  }
}

const removeOpen = ref(false);
const removeTarget = ref<AdminHonorCandidate | null>(null);
const removeSaving = ref(false);

function openRemove(candidate: AdminHonorCandidate) {
  removeTarget.value = candidate;
  removeOpen.value = true;
}

async function submitRemove() {
  const period = detail.value?.period;
  if (!period || !removeTarget.value || removeSaving.value) return;
  const target = removeTarget.value;
  removeSaving.value = true;
  try {
    await withdrawAdminHonorCandidate(period.id, target.userId);
    toast.success(`已移除 ${target.name}`);
    removeOpen.value = false;
    await reloadDetail();
  } catch (e) {
    toast.error(errorText(e, '移除候选人失败，请稍后重试'));
  } finally {
    removeSaving.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div class="admin-tab">
    <div v-if="loading" class="adm-grid">
      <div class="adm-card">
        <div v-for="i in 4" :key="i" class="adm-skeleton-row"></div>
      </div>
      <div class="adm-card">
        <div v-for="i in 4" :key="i" class="adm-skeleton-row"></div>
      </div>
    </div>

    <div v-else-if="error" class="adm-card">
      <BaseEmpty title="荣誉评选加载失败" :desc="error" icon="info">
        <BaseButton variant="ghost" size="sm" @click="load">
          <BaseIcon name="refresh" :size="14" />重试
        </BaseButton>
      </BaseEmpty>
    </div>

    <div v-else-if="!detail || !periodSummary" class="adm-card">
      <BaseEmpty title="还没有评选期" desc="先在荣誉榜创建评选期，再回来配置标题、投票和候选人。" icon="trophy">
        <router-link class="btn btn--ghost btn--sm" to="/honor">去荣誉榜</router-link>
      </BaseEmpty>
    </div>

    <template v-else>
      <div class="adm-grid">
        <section class="adm-card">
          <h3 class="side-t">本期评选</h3>
          <form class="adm-form" @submit.prevent="saveHonorText">
            <label class="adm-field">
              <span>标题</span>
              <input
                v-model="titleInput"
                name="title"
                maxlength="24"
                :disabled="!canWrite"
              />
            </label>
            <label class="adm-field">
              <span>截止说明</span>
              <input
                v-model="deadlineInput"
                name="deadline"
                maxlength="24"
                placeholder="例如：12 月 31 日截止"
                :disabled="!canWrite"
              />
            </label>
            <div class="adm-actions">
              <BaseButton type="submit" variant="primary" :loading="configSaving" :disabled="!canWrite">
                <BaseIcon v-if="!configSaving" name="check" :size="16" />保存
              </BaseButton>
            </div>
          </form>

          <div class="cfg-row honor-vote-row">
            <div class="cfg-b">
              <b>投票开关</b>
              <span>关闭后前台显示「已结束」，已投的票保留，用于公布结果前锁票。</span>
            </div>
            <div class="cfg-ctrl">
              <AdminSwitch
                :model-value="config.votingEnabled"
                :disabled="!canWrite || configSaving"
                aria-label="投票开关"
                @update:model-value="toggleVoting"
              />
            </div>
          </div>
        </section>

        <section class="adm-card">
          <h3 class="side-t">
            候选人 <span class="pill">{{ candidates.length }}</span>
          </h3>
          <div class="cand-list">
            <div v-for="candidate in candidates" :key="candidate.userId" class="cand-row">
              <BaseAvatar
                :name="candidate.name"
                :src="candidate.avatarUrl ?? undefined"
                size="sm"
              />
              <span class="cand-b">
                <b>{{ candidate.name }}</b>
                <i>{{ candidate.dept }}<template v-if="candidate.title"> · {{ candidate.title }}</template></i>
              </span>
              <span class="cand-v">{{ candidate.voteCount }} 票</span>
              <button
                class="mini-btn danger"
                type="button"
                :disabled="!canWrite"
                @click="openRemove(candidate)"
              >
                移除
              </button>
            </div>
          </div>
          <p v-if="candidates.length === 0" class="adm-muted adm-sm">还没有候选人，先添加一位。</p>

          <button
            v-if="pool.length"
            class="btn btn--sm btn--ghost adm-mt10"
            type="button"
            :disabled="!canWrite"
            @click="openAdd"
          >
            <BaseIcon name="plus" :size="14" />添加候选人
          </button>
          <p v-else class="adm-muted adm-sm adm-mt10">全员已在名单里。</p>

          <p class="adm-note">票数 = 初始票 + 站内投票。移除候选人不会删掉已投记录，重新加回还在。</p>
        </section>
      </div>

      <section class="adm-card adm-card--mt">
        <h3 class="side-t">口径</h3>
        <p class="adm-muted adm-sm honor-rule">
          季度之星由部门提名 → 全员投票 → 管理层确认，投票只作参考，不作为考核依据。
          活跃度排行按发帖、回答、被采纳、点赞卡、报名、投票累计，个人榜与部门榜同源，口径公开在「荣誉榜」页脚。
        </p>
      </section>
    </template>

    <AdminModal
      v-model:open="addOpen"
      title="添加候选人"
      subtitle="选一个人，补一句推荐理由；理由会展示在投票页。"
      wide
      :busy="addSaving"
    >
      <form class="adm-modal-body" @submit.prevent="submitAdd">
        <label class="adm-field">
          <span>同事</span>
          <select v-model="addUserId" name="user" required>
            <option value="" disabled>选择一位同事</option>
            <option v-for="member in pool" :key="member.id" :value="member.id">
              {{ member.name }}<template v-if="member.dept"> · {{ member.dept }}</template>
            </option>
          </select>
        </label>
        <label class="adm-field">
          <span>推荐理由</span>
          <textarea
            v-model="addReason"
            name="reason"
            rows="3"
            maxlength="120"
            required
            placeholder="例如：把客户投诉闭环率做到 100%，两起升级投诉在她这里止住。"
          ></textarea>
          <span class="adm-field__hint">至少 10 字（{{ addReason.trim().length }}/120）</span>
        </label>
        <div class="adm-modal-actions">
          <button class="btn btn--ghost" type="button" @click="addOpen = false">取消</button>
          <button class="btn btn--primary" type="submit" :disabled="!addValid || addSaving">
            {{ addSaving ? '提交中…' : '加入名单' }}
          </button>
        </div>
      </form>
    </AdminModal>

    <AdminModal
      v-model:open="removeOpen"
      title="移除候选人"
      :subtitle="removeTarget ? `${removeTarget.name} 将从候选名单移除，票数不再计入。` : ''"
      :busy="removeSaving"
    >
      <div class="adm-modal-body">
        <p class="adm-muted adm-sm">移除操作会记入操作日志；如需恢复，可重新添加该候选人。</p>
        <div class="adm-modal-actions">
          <button class="btn btn--ghost" type="button" @click="removeOpen = false">取消</button>
          <button class="btn btn--primary" type="button" :disabled="removeSaving" @click="submitRemove">
            {{ removeSaving ? '移除中…' : '确认移除' }}
          </button>
        </div>
      </div>
    </AdminModal>
  </div>
</template>

<style scoped src="../admin-ui.css"></style>
<style scoped>
.honor-vote-row {
  margin-top: 6px;
}
.honor-rule {
  line-height: 1.8;
  margin: 6px 0 0;
}
</style>
