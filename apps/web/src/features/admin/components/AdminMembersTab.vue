<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ApiError } from '@/api/client';
import { useInfiniteList } from '@/composables/useInfinite';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import BaseAvatar from '@/components/base/BaseAvatar.vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import AdminModal from './AdminModal.vue';
import {
  changeAdminMemberRole,
  changeAdminMemberStatus,
  fetchAdminMembers,
  fetchAdminRoles,
  type AdminMember,
  type AdminMemberPage,
  type AdminMemberRole,
  type AdminMemberRoleFilter,
  type AdminMemberStatusFilter,
  type AdminRolesResponse,
  type AssignableRole,
} from '../api';

const toast = useToast();
const { can } = usePermission();

const canWrite = computed(() => can('admin.members.role.write'));

const ROLE_LABELS: Record<AdminMemberRole, string> = {
  employee: '员工',
  reviewer: '审核员',
  admin: '管理员',
  ceo: 'CEO',
};

const ROLE_OPTIONS = [
  { value: 'all', label: '全部角色' },
  { value: 'employee', label: '员工' },
  { value: 'reviewer', label: '审核员' },
  { value: 'admin', label: '管理员' },
  { value: 'ceo', label: 'CEO' },
];

const STATUS_OPTIONS = [
  { value: 'active', label: '在职' },
  { value: 'disabled', label: '已停用' },
  { value: 'all', label: '全部状态' },
];

const ASSIGNABLE_OPTIONS: Array<{ value: AssignableRole; label: string }> = [
  { value: 'employee', label: '员工' },
  { value: 'reviewer', label: '审核员' },
  { value: 'admin', label: '管理员' },
];

const ROLE_COLUMNS: Array<{ key: 'employee' | 'reviewer' | 'admin' | 'ceo'; label: string }> = [
  { key: 'employee', label: '员工' },
  { key: 'reviewer', label: '审核员' },
  { key: 'admin', label: '管理员' },
  { key: 'ceo', label: 'CEO' },
];

const q = ref('');
const role = ref<AdminMemberRoleFilter>('all');
const status = ref<AdminMemberStatusFilter>('active');
const deptId = ref('all');

const deptOptions = ref<Array<{ value: string; label: string }>>([{ value: 'all', label: '全部部门' }]);
const total = ref(0);
const roleCounts = ref<Record<string, number>>({});

function fetchPage(cursor?: string): Promise<AdminMemberPage> {
  return fetchAdminMembers({
    q: q.value.trim() || undefined,
    role: role.value,
    status: status.value,
    deptId: deptId.value !== 'all' ? deptId.value : undefined,
    cursor,
    limit: 20,
  }).then((page) => {
    if (!cursor) {
      const seen = new Map<string, string>();
      for (const item of page.items) {
        if (item.deptId && item.dept) seen.set(item.deptId, item.dept);
      }
      deptOptions.value = [
        { value: 'all', label: '全部部门' },
        ...[...seen.entries()].map(([value, label]) => ({ value, label })),
      ];
    }
    total.value = page.total ?? 0;
    if (page.roleCounts) roleCounts.value = page.roleCounts;
    return page;
  });
}

const list = useInfiniteList<AdminMember>(fetchPage);

function applyFilters() {
  void list.reload();
  void loadRoles();
}

function clearFilters() {
  q.value = '';
  role.value = 'all';
  status.value = 'active';
  deptId.value = 'all';
  void list.reload();
}

// ------------------------------------------------------------- 权限模型

const roles = ref<AdminRolesResponse | null>(null);
const rolesLoading = ref(true);
const rolesError = ref('');

async function loadRoles() {
  rolesLoading.value = true;
  rolesError.value = '';
  try {
    roles.value = await fetchAdminRoles();
  } catch (e) {
    rolesError.value = e instanceof ApiError ? e.message : '权限模型加载失败，请稍后重试';
  } finally {
    rolesLoading.value = false;
  }
}

const roleStats = computed(() => {
  const source = roleCounts.value;
  const byRole = new Map((roles.value?.roles ?? []).map((item) => [item.code, item.userCount]));
  const countOf = (code: AdminMemberRole) =>
    typeof byRole.get(code) === 'number' ? byRole.get(code)! : source[code] ?? 0;
  const rows = [
    { key: 'admin', label: '管理员', count: countOf('admin') },
    { key: 'reviewer', label: '审核员', count: countOf('reviewer') },
    { key: 'employee', label: '普通员工', count: countOf('employee') },
  ];
  if (countOf('ceo') > 0) rows.push({ key: 'ceo', label: 'CEO', count: countOf('ceo') });
  return rows;
});

// ------------------------------------------------------------- 角色变更弹窗

const roleTarget = ref<AdminMember | null>(null);
const roleOpen = ref(false);
const roleValue = ref<AssignableRole>('employee');
const roleReason = ref('');
const roleConfirm = ref(false);
const roleSaving = ref(false);

function onRoleSelectChange(member: AdminMember, event: Event) {
  const select = event.target as HTMLSelectElement;
  const next = select.value as AssignableRole;
  select.value = member.role;
  if (next === member.role) return;
  if (!canWrite.value) return;
  openRoleModal(member, next);
}

function openRoleModal(member: AdminMember, next?: AssignableRole) {
  roleTarget.value = member;
  roleValue.value = next ?? (member.role === 'ceo' ? 'employee' : (member.role as AssignableRole));
  roleReason.value = '';
  roleConfirm.value = false;
  roleOpen.value = true;
}

const roleValid = computed(
  () => !!roleTarget.value && roleReason.value.trim().length >= 5 && roleConfirm.value,
);

async function submitRole() {
  if (!roleTarget.value || !roleValid.value || roleSaving.value) return;
  roleSaving.value = true;
  try {
    const result = await changeAdminMemberRole(roleTarget.value.id, {
      role: roleValue.value,
      reason: roleReason.value.trim(),
      confirm: roleConfirm.value,
    });
    toast.success(`${result.name} 的角色已调整为「${ROLE_LABELS[result.role]}」`);
    roleOpen.value = false;
    await list.reload();
    await loadRoles();
  } catch (e) {
    toast.error(errorText(e, '角色修改失败，请稍后重试'));
  } finally {
    roleSaving.value = false;
  }
}

// ------------------------------------------------------------- 启用/停用弹窗

const statusTarget = ref<AdminMember | null>(null);
const statusOpen = ref(false);
const statusReason = ref('');
const statusConfirm = ref(false);
const statusSaving = ref(false);

const nextStatus = computed(() =>
  statusTarget.value?.status === 'active' ? 'disabled' : 'active',
);

const statusValid = computed(
  () => !!statusTarget.value && statusReason.value.trim().length >= 5 && statusConfirm.value,
);

function openStatusModal(member: AdminMember) {
  statusTarget.value = member;
  statusReason.value = '';
  statusConfirm.value = false;
  statusOpen.value = true;
}

async function submitStatus() {
  if (!statusTarget.value || !statusValid.value || statusSaving.value) return;
  statusSaving.value = true;
  const verb = nextStatus.value === 'disabled' ? '停用' : '启用';
  try {
    const result = await changeAdminMemberStatus(statusTarget.value.id, {
      status: nextStatus.value,
      reason: statusReason.value.trim(),
      confirm: statusConfirm.value,
    });
    toast.success(`${result.name} 已${verb}`);
    statusOpen.value = false;
    await list.reload();
    await loadRoles();
  } catch (e) {
    toast.error(errorText(e, '操作失败，请稍后重试'));
  } finally {
    statusSaving.value = false;
  }
}

function errorText(value: unknown, fallback: string): string {
  if (value instanceof ApiError) return value.message;
  return fallback;
}

watch([role, status, deptId], applyFilters);

void loadRoles();
</script>

<template>
  <div class="admin-tab">
    <div class="adm-grid">
      <section class="adm-card">
        <h3 class="side-t">
          成员 <span class="pill">{{ total }}</span>
        </h3>

        <div class="adm-filters">
          <label class="adm-field adm-field--wide">
            <span>搜索</span>
            <input
              v-model="q"
              type="search"
              placeholder="搜索姓名或工号"
              inputmode="search"
              aria-label="搜索姓名或工号"
              @keydown.enter="applyFilters"
            />
          </label>
          <label class="adm-field">
            <span>部门</span>
            <select v-model="deptId" aria-label="部门">
              <option v-for="opt in deptOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
            </select>
          </label>
          <label class="adm-field">
            <span>角色</span>
            <select v-model="role" aria-label="角色">
              <option v-for="opt in ROLE_OPTIONS" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
            </select>
          </label>
          <label class="adm-field">
            <span>状态</span>
            <select v-model="status" aria-label="状态">
              <option v-for="opt in STATUS_OPTIONS" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
            </select>
          </label>
          <div class="adm-filters__actions">
            <BaseButton variant="ghost" size="sm" @click="clearFilters">重置</BaseButton>
            <BaseButton variant="soft" size="sm" @click="applyFilters">
              <BaseIcon name="searchSmall" :size="14" />查询
            </BaseButton>
          </div>
        </div>

        <div v-if="list.loading.value" class="mem-list">
          <div v-for="i in 6" :key="i" class="adm-skeleton-row"></div>
        </div>

        <BaseEmpty v-else-if="list.error.value" title="成员加载失败" desc="请稍后重试" icon="info">
          <BaseButton variant="ghost" size="sm" @click="applyFilters">
            <BaseIcon name="refresh" :size="14" />重试
          </BaseButton>
        </BaseEmpty>

        <div v-else-if="list.items.value.length === 0" class="adm-empty-inline">
          <BaseEmpty title="没有匹配成员" desc="调整筛选条件再试试，或清空筛选。" icon="users">
            <BaseButton variant="ghost" size="sm" @click="clearFilters">清空筛选</BaseButton>
          </BaseEmpty>
        </div>

        <template v-else>
          <div class="mem-list">
            <div v-for="member in list.items.value" :key="member.id" class="mem-row">
              <BaseAvatar :name="member.name" :src="member.avatarUrl" size="sm" />
              <span class="mem-b">
                <b>
                  {{ member.name }}
                  <span v-if="member.status !== 'active'" class="pill mute">已停用</span>
                </b>
                <i>{{ member.dept ?? '—' }}<template v-if="member.title"> · {{ member.title }}</template></i>
              </span>

              <span v-if="member.role === 'ceo'" class="pill">CEO · 固定</span>
              <span v-else class="mem-actions">
                <select
                  class="role-sel"
                  :disabled="!canWrite"
                  :aria-label="`${member.name} 的角色`"
                  @change="onRoleSelectChange(member, $event)"
                >
                  <option
                    v-for="opt in ASSIGNABLE_OPTIONS"
                    :key="opt.value"
                    :value="opt.value"
                    :selected="opt.value === member.role"
                  >
                    {{ opt.label }}
                  </option>
                </select>
                <button
                  v-if="canWrite"
                  class="mini-btn"
                  :class="{ danger: member.status === 'active' }"
                  type="button"
                  @click="openStatusModal(member)"
                >
                  {{ member.status === 'active' ? '停用' : '启用' }}
                </button>
              </span>
            </div>
          </div>

          <div v-if="list.hasMore.value" class="adm-more">
            <BaseButton variant="ghost" size="sm" :loading="list.loadingMore.value" @click="list.loadMore()">
              加载更多
            </BaseButton>
          </div>
        </template>

        <p class="adm-note">
          角色改了即时生效：把一个人设为「审核员」，他刷新后就能看到后台的审核队列。
        </p>
      </section>

      <section class="adm-card">
        <h3 class="side-t">权限模型</h3>

        <div v-if="rolesLoading" class="adm-skeleton-row" style="height: 140px"></div>
        <div v-else-if="rolesError" class="strategy-error">
          <p class="adm-muted adm-sm">{{ rolesError }}</p>
          <BaseButton variant="ghost" size="sm" @click="loadRoles">
            <BaseIcon name="refresh" :size="14" />重试
          </BaseButton>
        </div>
        <template v-else-if="roles">
          <div class="perm-table" role="table" aria-label="角色权限模型">
            <div class="perm-head" role="row">
              <span role="columnheader">能力</span>
              <span v-for="col in ROLE_COLUMNS" :key="col.key" role="columnheader">{{ col.label }}</span>
            </div>
            <div v-for="row in roles.matrix" :key="row.capability" class="perm-row" role="row">
              <span role="cell">{{ row.capability }}</span>
              <span v-for="col in ROLE_COLUMNS" :key="col.key" role="cell">
                <span v-if="row[col.key]" class="perm-ico" aria-label="有权限">
                  <BaseIcon name="check" :size="13" />
                </span>
                <i v-else class="dash" aria-label="无权限">—</i>
              </span>
            </div>
          </div>

          <div class="state-list perm-stats">
            <div v-for="row in roleStats" :key="row.key" class="state-row">
              <span>{{ row.label }}</span>
              <b>{{ row.count }}</b>
            </div>
          </div>
        </template>
      </section>
    </div>

    <AdminModal
      v-model:open="roleOpen"
      title="调整成员角色"
      :subtitle="roleTarget ? `${roleTarget.name} · 当前角色「${ROLE_LABELS[roleTarget.role]}」` : ''"
      :busy="roleSaving"
    >
      <form class="adm-modal-body" @submit.prevent="submitRole">
        <label class="adm-field">
          <span>新角色</span>
          <select v-model="roleValue" name="role">
            <option v-for="opt in ASSIGNABLE_OPTIONS" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
        </label>
        <label class="adm-field">
          <span>变更原因</span>
          <textarea
            v-model="roleReason"
            rows="3"
            maxlength="100"
            placeholder="至少 5 个字，将写入审计日志"
          ></textarea>
          <span class="adm-field__hint">至少 5 字（{{ roleReason.trim().length }}/100）</span>
        </label>
        <label class="adm-confirm">
          <input v-model="roleConfirm" type="checkbox" />
          <span>我已确认角色变更，修改后该成员现有会话将失效。</span>
        </label>
        <div class="adm-modal-actions">
          <button class="btn btn--ghost" type="button" @click="roleOpen = false">取消</button>
          <button class="btn btn--primary" type="submit" :disabled="!roleValid || roleSaving">
            {{ roleSaving ? '提交中…' : '确认调整' }}
          </button>
        </div>
      </form>
    </AdminModal>

    <AdminModal
      v-model:open="statusOpen"
      :title="nextStatus === 'disabled' ? '停用成员' : '启用成员'"
      :subtitle="statusTarget
        ? `${statusTarget.name} · ${nextStatus === 'disabled' ? '停用后将撤销其全部会话' : '启用后该成员可重新登录'}`
        : ''"
      :busy="statusSaving"
    >
      <form class="adm-modal-body" @submit.prevent="submitStatus">
        <label class="adm-field">
          <span>操作原因</span>
          <textarea
            v-model="statusReason"
            rows="3"
            maxlength="100"
            placeholder="至少 5 个字，将写入审计日志"
          ></textarea>
          <span class="adm-field__hint">至少 5 字（{{ statusReason.trim().length }}/100）</span>
        </label>
        <label class="adm-confirm">
          <input v-model="statusConfirm" type="checkbox" />
          <span>我已确认执行该操作。</span>
        </label>
        <div class="adm-modal-actions">
          <button class="btn btn--ghost" type="button" @click="statusOpen = false">取消</button>
          <button class="btn btn--primary" type="submit" :disabled="!statusValid || statusSaving">
            {{ statusSaving ? '提交中…' : `确认${nextStatus === 'disabled' ? '停用' : '启用'}` }}
          </button>
        </div>
      </form>
    </AdminModal>
  </div>
</template>

<style scoped src="../admin-ui.css"></style>
<style scoped>
.mem-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
}
.mem-actions .role-sel {
  margin-left: 0;
}
.perm-stats {
  margin-top: 12px;
}
.adm-empty-inline {
  padding: 8px 0;
}
</style>
