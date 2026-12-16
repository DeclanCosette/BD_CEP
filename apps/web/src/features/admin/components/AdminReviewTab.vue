<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { ApiError } from '@/api/client';
import { usePermission } from '@/composables/usePermission';
import { useSessionStore } from '@/stores/session';
import { useToast } from '@/composables/useToast';
import { relativeTime, formatDate } from '@/lib/date';
import BaseAvatar from '@/components/base/BaseAvatar.vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import AdminModal from './AdminModal.vue';
import AdminSwitch from './AdminSwitch.vue';
import {
  asRecord,
  boardLabel,
  boolFrom,
  contentEditLink,
  contentLink,
  errorText,
  numFrom,
  REVIEW_TAB_DEFS,
  targetTypeLabel,
  type ReviewTabKey,
} from '../constants';
import {
  deleteAdminDraft,
  fetchAdminReviews,
  fetchAdminSetting,
  passAdminReview,
  rejectAdminReview,
  updateAdminSetting,
  type AdminReviewItem,
  type AdminReviewListResponse,
  type AdminReviewStatusCounts,
} from '../api';

const emit = defineEmits<{ (e: 'pending-count', count: number): void }>();

const toast = useToast();
const { can, isAdmin } = usePermission();
const session = useSessionStore();

const canAct = computed(() => can('admin.review.act'));
const canReadStrategy = computed(() => can('admin.settings.read'));
const canConfig = computed(() => can('admin.review.config.write'));

// ------------------------------------------------------------- 审核策略

const strategyLoading = ref(true);
const strategyError = ref('');
const strategySaving = ref(false);
const settingVersion = ref(0);
const rawValue = ref<Record<string, unknown>>({});
const strategy = reactive({
  preScreen: true,
  slaHours: 24,
  reminderEnabled: true,
  rejectReasonMinLength: 5,
});
const slaInput = ref<number | string>(24);
const minLengthInput = ref<number | string>(5);

function applyStrategy(value: Record<string, unknown>) {
  strategy.preScreen = boolFrom(value, 'preScreen', boolFrom(value, 'enabled', true));
  const sla = Math.max(1, Math.min(48, Math.round(numFrom(value, 'slaHours', 24))));
  strategy.slaHours = sla;
  slaInput.value = sla;
  strategy.reminderEnabled = boolFrom(value, 'reminderEnabled', true);
  const minLen = Math.max(5, Math.min(50, Math.round(numFrom(value, 'rejectReasonMinLength', 5))));
  strategy.rejectReasonMinLength = minLen;
  minLengthInput.value = minLen;
}

async function loadStrategy() {
  strategyLoading.value = true;
  strategyError.value = '';
  try {
    const setting = await fetchAdminSetting('review.config');
    settingVersion.value = setting.version;
    rawValue.value = asRecord(setting.value) ?? {};
    applyStrategy(rawValue.value);
  } catch (e) {
    strategyError.value = e instanceof ApiError ? e.message : errorText(e, '审核策略加载失败，请稍后重试');
  } finally {
    strategyLoading.value = false;
  }
}

async function patchStrategy(patch: Record<string, unknown>): Promise<boolean> {
  if (!canConfig.value || strategySaving.value) return false;
  strategySaving.value = true;
  try {
    const value = {
      ...rawValue.value,
      preScreen: strategy.preScreen,
      slaHours: strategy.slaHours,
      reminderEnabled: strategy.reminderEnabled,
      rejectReasonMinLength: strategy.rejectReasonMinLength,
      ...patch,
    };
    const result = await updateAdminSetting('review.config', {
      value,
      baseVersion: settingVersion.value,
    });
    settingVersion.value = result.version;
    rawValue.value = asRecord(result.value) ?? value;
    applyStrategy(rawValue.value);
    return true;
  } catch (e) {
    toast.error(errorText(e, '保存失败，请稍后重试'));
    return false;
  } finally {
    strategySaving.value = false;
  }
}

async function toggleStrategy(key: 'preScreen' | 'reminderEnabled', next: boolean) {
  if (!canConfig.value) return;
  const ok = await patchStrategy({ [key]: next });
  if (ok) toast.success(key === 'preScreen' ? (next ? '已切换为先审后发' : '已切换为先发后审') : next ? '已开启超时提醒' : '已关闭超时提醒');
}

async function saveSla() {
  const value = Number(slaInput.value);
  if (!Number.isInteger(value) || value < 1 || value > 48) {
    toast.warn('审核时限需为 1—48 的整数');
    slaInput.value = strategy.slaHours;
    return;
  }
  const ok = await patchStrategy({ slaHours: value });
  if (ok) toast.success(`审核时限已保存为 ${value} 小时`);
}

async function saveMinLength() {
  const value = Number(minLengthInput.value);
  if (!Number.isInteger(value) || value < 5 || value > 50) {
    toast.warn('驳回理由最少字数需为 5—50 的整数');
    minLengthInput.value = strategy.rejectReasonMinLength;
    return;
  }
  const ok = await patchStrategy({ rejectReasonMinLength: value });
  if (ok) toast.success(`驳回理由最少字数已保存为 ${value} 字`);
}

// ------------------------------------------------------------- 审核队列

const activeReviewTab = ref<ReviewTabKey>('pending');
const items = ref<AdminReviewItem[]>([]);
const nextCursor = ref<string | null>(null);
const loading = ref(true);
const loadingMore = ref(false);
const listError = ref('');
const counts = ref<AdminReviewStatusCounts>({ pending: 0, approved: 0, rejected: 0, drafts: 0 });
let requestSeq = 0;

const countLabel = computed(() => (activeReviewTab.value === 'draft' ? '草稿仅自己可见' : '按提交时间排序'));

const emptyCopy = computed(() => {
  switch (activeReviewTab.value) {
    case 'rejected':
      return { title: '没有被驳回的内容', desc: '' };
    case 'approved':
      return { title: '还没有已发布的内容', desc: '通过审核的内容会出现在这里' };
    case 'draft':
      return { title: '草稿箱是空的', desc: '发布时点「存草稿」，写一半的内容会留在这里' };
    default:
      return { title: '队列清空了', desc: '新帖提交审核后会出现在这里' };
  }
});

async function loadCounts() {
  try {
    const page = await fetchAdminReviews({ status: 'all', mine: true, limit: 1 });
    const next = page.statusCounts;
    if (next) {
      counts.value = {
        pending: next.pending ?? 0,
        approved: next.approved ?? 0,
        rejected: next.rejected ?? 0,
        drafts: next.drafts ?? 0,
      };
    }
    emit('pending-count', counts.value.pending);
  } catch {
    // 统计失败不阻塞队列。
  }
}

async function loadList(reset: boolean) {
  if (!reset && (loadingMore.value || loading.value || !nextCursor.value)) return;
  const seq = ++requestSeq;
  if (reset) {
    loading.value = true;
    listError.value = '';
  } else {
    loadingMore.value = true;
  }
  try {
    const page: AdminReviewListResponse = await fetchAdminReviews({
      status: activeReviewTab.value,
      mine: activeReviewTab.value === 'draft' ? true : undefined,
      cursor: reset ? undefined : nextCursor.value ?? undefined,
      limit: 20,
    });
    if (seq !== requestSeq) return;
    if (reset) {
      items.value = page.items;
    } else {
      const known = new Set(items.value.map((item) => item.id));
      items.value = [...items.value, ...page.items.filter((item) => !known.has(item.id))];
    }
    nextCursor.value = page.nextCursor;
  } catch (e) {
    if (seq !== requestSeq) return;
    if (reset) {
      items.value = [];
      nextCursor.value = null;
      listError.value = e instanceof ApiError ? e.message : errorText(e, '审核队列加载失败，请稍后重试');
    } else {
      toast.error(errorText(e, '加载更多失败，请稍后重试'));
    }
  } finally {
    if (seq === requestSeq) {
      loading.value = false;
      loadingMore.value = false;
    }
  }
}

function reloadAll() {
  void loadList(true);
  void loadCounts();
}

function switchReviewTab(key: ReviewTabKey) {
  if (activeReviewTab.value === key) return;
  activeReviewTab.value = key;
  items.value = [];
  nextCursor.value = null;
  void loadList(true);
}

function isMine(item: AdminReviewItem): boolean {
  return !!session.user && item.author?.id === session.user.id;
}

function draftKind(item: AdminReviewItem): string {
  switch (item.targetType) {
    case 'qa_question':
      return '提问';
    case 'kbar_post':
      return '动态';
    default:
      return '帖子';
  }
}

function statusPill(item: AdminReviewItem): { label: string; cls: string } {
  if (item.targetType === 'kbar_apply' && item.status === 'approved') {
    return { label: '已通过', cls: 'ok' };
  }
  switch (item.status) {
    case 'pending':
      return { label: '待审核', cls: 'warn' };
    case 'rejected':
      return { label: '已驳回', cls: 'bad' };
    case 'draft':
      return { label: draftKind(item), cls: '' };
    default:
      return { label: '已发布', cls: 'ok' };
  }
}

function excerptOf(item: AdminReviewItem): string {
  const text = (item.excerpt ?? '').trim();
  return text.length > 96 ? `${text.slice(0, 96)}…` : text;
}

// 通过 / 恢复发布

const actingId = ref<string | null>(null);

async function onPass(item: AdminReviewItem) {
  if (!canAct.value || actingId.value) return;
  actingId.value = item.id;
  try {
    await passAdminReview(item.id);
    const label =
      item.targetType === 'kbar_apply'
        ? '已通过，社群已创建'
        : item.status === 'rejected'
          ? '已恢复发布'
          : '已通过，内容现在全员可见';
    toast.success(label);
    reloadAll();
  } catch (e) {
    toast.error(errorText(e, '操作失败，请稍后重试'));
    reloadAll();
  } finally {
    actingId.value = null;
  }
}

// 驳回弹窗

const rejectOpen = ref(false);
const rejectTarget = ref<AdminReviewItem | null>(null);
const rejectReason = ref('');
const rejectSaving = ref(false);

const rejectTrimmed = computed(() => rejectReason.value.trim());
const rejectMin = computed(() => Math.max(5, strategy.rejectReasonMinLength));
const rejectValid = computed(() => rejectTrimmed.value.length >= rejectMin.value);

function openReject(item: AdminReviewItem) {
  rejectTarget.value = item;
  rejectReason.value = '';
  rejectOpen.value = true;
}

async function submitReject() {
  if (!rejectTarget.value || !rejectValid.value || rejectSaving.value) return;
  rejectSaving.value = true;
  try {
    await rejectAdminReview(rejectTarget.value.id, rejectTrimmed.value);
    toast.success('已驳回，理由会展示给作者');
    rejectOpen.value = false;
    reloadAll();
  } catch (e) {
    toast.error(errorText(e, '驳回失败，请稍后重试'));
  } finally {
    rejectSaving.value = false;
  }
}

// 删除草稿

const dropOpen = ref(false);
const dropTarget = ref<AdminReviewItem | null>(null);
const dropSaving = ref(false);

function openDrop(item: AdminReviewItem) {
  if (item.targetType !== 'forum_post') {
    toast.warn('当前仅支持删除论坛帖子草稿');
    return;
  }
  dropTarget.value = item;
  dropOpen.value = true;
}

async function submitDrop() {
  if (!dropTarget.value || dropSaving.value) return;
  dropSaving.value = true;
  try {
    await deleteAdminDraft(dropTarget.value.targetId);
    toast.success('草稿已删除');
    dropOpen.value = false;
    reloadAll();
  } catch (e) {
    toast.error(errorText(e, '删除失败，请稍后重试'));
  } finally {
    dropSaving.value = false;
  }
}

onMounted(() => {
  if (canReadStrategy.value) void loadStrategy();
  else strategyLoading.value = false;
  void loadList(true);
  void loadCounts();
});
</script>

<template>
  <div class="admin-tab">
    <div class="adm-grid">
      <section class="adm-card">
        <h3 class="side-t">审核策略</h3>
        <p v-if="!canReadStrategy" class="adm-muted adm-sm">审核策略由管理员维护，审核员只处理队列。</p>
        <div v-else-if="strategyLoading" class="adm-skeleton-row"></div>
        <div v-else-if="strategyError" class="strategy-error">
          <p class="adm-muted adm-sm">{{ strategyError }}</p>
          <BaseButton variant="ghost" size="sm" @click="loadStrategy">
            <BaseIcon name="refresh" :size="14" />重试
          </BaseButton>
        </div>
        <template v-else>
          <div class="cfg-row">
            <div class="cfg-b">
              <b>先审后发</b>
              <span>员工发的帖子先进队列，通过后全员可见；管理员发帖直接生效。</span>
            </div>
            <div class="cfg-ctrl">
              <AdminSwitch
                :model-value="strategy.preScreen"
                :disabled="strategySaving || !canConfig"
                aria-label="先审后发"
                @update:model-value="(value) => toggleStrategy('preScreen', value)"
              />
            </div>
          </div>

          <div class="cfg-row">
            <div class="cfg-b">
              <b>超时提醒</b>
              <span>进队列超过审核时限仍未处理，给审核人发一条提醒。</span>
            </div>
            <div class="cfg-ctrl">
              <AdminSwitch
                :model-value="strategy.reminderEnabled"
                :disabled="strategySaving || !canConfig"
                aria-label="超时提醒"
                @update:model-value="(value) => toggleStrategy('reminderEnabled', value)"
              />
            </div>
          </div>

          <div class="cfg-row">
            <div class="cfg-b">
              <b>审核时限</b>
              <span>进队列超过这个小时数还没处理，给审核人发一条提醒。</span>
            </div>
            <form class="cfg-ctrl" @submit.prevent="saveSla">
              <input
                v-model.number="slaInput"
                class="inp-num"
                type="number"
                name="sla"
                min="1"
                max="48"
                step="1"
                aria-label="审核时限（小时）"
                :disabled="!canConfig"
              />
              <span class="unit">小时</span>
              <button class="btn btn--sm btn--ghost" type="submit" :disabled="strategySaving || !canConfig">保存</button>
            </form>
          </div>

          <div class="cfg-row">
            <div class="cfg-b">
              <b>驳回理由最少字数</b>
              <span>少于这个字数的驳回理由提交不了，帮作者看清问题。</span>
            </div>
            <form class="cfg-ctrl" @submit.prevent="saveMinLength">
              <input
                v-model.number="minLengthInput"
                class="inp-num"
                type="number"
                name="minLength"
                min="5"
                max="50"
                step="1"
                aria-label="驳回理由最少字数"
                :disabled="!canConfig"
              />
              <span class="unit">字</span>
              <button class="btn btn--sm btn--ghost" type="submit" :disabled="strategySaving || !canConfig">保存</button>
            </form>
          </div>

          <p class="adm-note">
            新闻与问答不走这条队列：新闻由宣传部发布即生效，问答是先发后审、事后抽查。
          </p>
        </template>
      </section>

      <section class="adm-card">
        <h3 class="side-t">队列情况</h3>
        <div class="rv-stats tight">
          <div class="rv-stat"><b>{{ counts.pending }}</b><span>待审核</span></div>
          <div class="rv-stat"><b>{{ counts.rejected }}</b><span>已驳回</span></div>
          <div class="rv-stat"><b>{{ counts.approved }}</b><span>已发布</span></div>
          <div class="rv-stat"><b>{{ counts.drafts }}</b><span>草稿</span></div>
        </div>
        <p class="adm-note">驳回必须填理由，理由会同时通知作者并记入操作日志。</p>
      </section>
    </div>

    <div class="list-head">
      <div class="chips" role="tablist" aria-label="审核队列子页签">
        <button
          v-for="tab in REVIEW_TAB_DEFS"
          :key="tab.key"
          type="button"
          class="chip"
          :class="{ on: activeReviewTab === tab.key }"
          role="tab"
          :aria-selected="activeReviewTab === tab.key"
          @click="switchReviewTab(tab.key)"
        >
          {{ tab.label }}{{ counts[tab.key === 'draft' ? 'drafts' : tab.key] ? ' ' + counts[tab.key === 'draft' ? 'drafts' : tab.key] : '' }}
        </button>
      </div>
      <span class="count">{{ countLabel }}</span>
    </div>

    <div v-if="loading" class="rv-list">
      <div v-for="i in 3" :key="i" class="rv-row">
        <div class="rv-main">
          <div class="adm-skeleton-row" style="width: 46%"></div>
          <div class="adm-skeleton-row" style="width: 70%; margin-bottom: 0"></div>
        </div>
        <div class="rv-acts">
          <div class="adm-skeleton-row" style="margin-bottom: 0"></div>
          <div class="adm-skeleton-row" style="margin-bottom: 0"></div>
        </div>
      </div>
    </div>

    <div v-else-if="listError" class="adm-card">
      <BaseEmpty title="审核队列加载失败" :desc="listError" icon="info">
        <BaseButton variant="ghost" size="sm" @click="reloadAll">
          <BaseIcon name="refresh" :size="14" />重试
        </BaseButton>
      </BaseEmpty>
    </div>

    <div v-else-if="items.length === 0" class="adm-card">
      <BaseEmpty :title="emptyCopy.title" :desc="emptyCopy.desc || undefined" icon="check" />
    </div>

    <template v-else>
      <div class="rv-list">
        <article v-for="item in items" :key="item.id" class="rv-row">
          <div class="rv-main">
            <div class="rv-head">
              <router-link
                v-if="item.status !== 'draft' && item.targetType !== 'kbar_apply'"
                class="rv-title"
                :to="contentLink(item)"
              >
                {{ item.title }}
              </router-link>
              <b v-else-if="item.status !== 'draft' && item.targetType === 'kbar_apply'" class="rv-title">{{ item.title }}</b>
              <b v-else class="rv-title">{{ item.title || '未命名草稿' }}</b>
              <span class="pill" :class="statusPill(item).cls">{{ statusPill(item).label }}</span>
              <span v-if="item.overdue" class="pill bad">已超时</span>
            </div>

            <div v-if="item.status === 'draft'" class="rv-meta">
              <span>{{ formatDate(item.submittedAt) }} 保存</span>
              <template v-if="item.board">
                <span>·</span>
                <span class="tag">{{ boardLabel(item.board) }}</span>
              </template>
            </div>
            <div v-else class="rv-meta">
              <BaseAvatar
                :name="item.author?.name ?? '未知成员'"
                :src="item.author?.avatarUrl ?? undefined"
                size="xs"
              />
              <b>{{ item.author?.name ?? '未知成员' }}</b>
              <span>·</span>
              <span>{{ relativeTime(item.submittedAt) }}</span>
              <span>·</span>
              <span class="tag">{{ boardLabel(item.board) }}</span>
              <span v-if="item.targetType === 'kbar_apply'" class="tag">{{ targetTypeLabel(item.targetType) }}</span>
              <span v-if="isMine(item)" class="rv-own">我发的</span>
            </div>

            <p v-if="excerptOf(item)" class="rv-body">{{ excerptOf(item) }}</p>

            <div v-if="item.status === 'rejected' && item.reason" class="rv-why">
              <BaseIcon name="info" :size="13" />
              <span>{{ item.reason }}</span>
            </div>
          </div>

          <div class="rv-acts">
            <template v-if="item.status === 'pending'">
              <BaseButton
                v-if="canAct"
                variant="primary"
                size="sm"
                :loading="actingId === item.id"
                @click="onPass(item)"
              >
                <BaseIcon v-if="actingId !== item.id" name="check" :size="14" />通过
              </BaseButton>
              <BaseButton v-if="canAct" variant="ghost" size="sm" @click="openReject(item)">驳回</BaseButton>
            </template>
            <template v-else-if="item.status === 'rejected'">
              <BaseButton
                v-if="canAct && isAdmin"
                variant="ghost"
                size="sm"
                :loading="actingId === item.id"
                @click="onPass(item)"
              >
                {{ item.targetType === 'kbar_apply' ? '通过' : '恢复发布' }}
              </BaseButton>
            </template>
            <template v-else-if="item.status === 'approved'">
              <router-link
                v-if="item.targetType === 'kbar_apply'"
                class="btn btn--ghost btn--sm"
                to="/kbars"
              >
                去 K 吧
              </router-link>
              <router-link v-else class="btn btn--ghost btn--sm" :to="contentLink(item)">查看</router-link>
            </template>
            <template v-else-if="item.status === 'draft'">
              <router-link
                v-if="item.targetType === 'forum_post'"
                class="btn btn--primary btn--sm"
                :to="contentEditLink(item)"
              >
                继续编辑
              </router-link>
              <BaseButton
                v-if="canAct"
                variant="ghost"
                size="sm"
                @click="openDrop(item)"
              >
                删除
              </BaseButton>
            </template>
            <span v-if="!canAct && item.status === 'pending'" class="adm-muted adm-sm">只读</span>
          </div>
        </article>
      </div>

      <div v-if="nextCursor" class="adm-more">
        <BaseButton variant="ghost" :loading="loadingMore" @click="loadList(false)">加载更多</BaseButton>
      </div>
    </template>

    <AdminModal
      v-model:open="rejectOpen"
      title="驳回"
      subtitle="理由会展示给作者，也会记录在审核日志里。"
      wide
      :busy="rejectSaving"
    >
      <form class="adm-modal-body" @submit.prevent="submitReject">
        <label class="adm-field">
          <span>理由</span>
          <textarea
            v-model="rejectReason"
            name="reason"
            rows="3"
            maxlength="120"
            required
            placeholder="例如：涉及客户名称，请脱敏后再发"
          ></textarea>
          <span class="adm-field__hint">至少 {{ rejectMin }} 字（{{ rejectTrimmed.length }}/120）</span>
        </label>
        <div class="adm-modal-actions">
          <button class="btn btn--ghost" type="button" @click="rejectOpen = false">取消</button>
          <button
            class="btn btn--primary"
            type="submit"
            :disabled="!rejectValid || rejectSaving"
          >
            {{ rejectSaving ? '提交中…' : '确认驳回' }}
          </button>
        </div>
      </form>
    </AdminModal>

    <AdminModal
      v-model:open="dropOpen"
      title="删除草稿"
      :subtitle="dropTarget ? `「${dropTarget.title || '未命名草稿'}」删除后不可恢复。` : ''"
      :busy="dropSaving"
    >
      <div class="adm-modal-body">
        <p class="adm-muted adm-sm">只删除这篇草稿，不影响已发布的内容。</p>
        <div class="adm-modal-actions">
          <button class="btn btn--ghost" type="button" @click="dropOpen = false">取消</button>
          <button class="btn btn--primary" type="button" :disabled="dropSaving" @click="submitDrop">
            {{ dropSaving ? '删除中…' : '确认删除' }}
          </button>
        </div>
      </div>
    </AdminModal>
  </div>
</template>

<style scoped src="../admin-ui.css"></style>
