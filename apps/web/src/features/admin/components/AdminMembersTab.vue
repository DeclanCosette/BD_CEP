<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ApiError } from '@/api/client';
import { useInfiniteList } from '@/composables/useInfinite';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import { relativeTime } from '@/lib/date';
import BaseAvatar from '@/components/base/BaseAvatar.vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseCard from '@/components/base/BaseCard.vue';
import BaseChip from '@/components/base/BaseChip.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseInput from '@/components/base/BaseInput.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseSelect from '@/components/base/BaseSelect.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import {
  changeAdminMemberRole,
  changeAdminMemberStatus,
  fetchAdminMembers,
  type AdminMember,
  type AdminMemberPage,
  type AdminMemberRole,
  type AdminMemberRoleFilter,
  type AdminMemberStatusFilter,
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

const ASSIGNABLE_OPTIONS = [
  { value: 'employee', label: '员工' },
  { value: 'reviewer', label: '审核员' },
  { value: 'admin', label: '管理员' },
];

const q = ref('');
const role = ref<AdminMemberRoleFilter>('all');
const status = ref<AdminMemberStatusFilter>('active');
const deptId = ref<string | null>(null);

const deptOptions = ref<Array<{ value: string; label: string }>>([]);

function fetchPage(cursor?: string): Promise<AdminMemberPage> {
  return fetchAdminMembers({
    q: q.value.trim() || undefined,
    role: role.value,
    status: status.value,
    deptId: deptId.value ?? undefined,
    cursor,
    limit: 20,
  }).then((page) => {
    if (!cursor) {
      const seen = new Map<string, string>();
      for (const item of page.items) {
        if (item.deptId && item.dept) seen.set(item.deptId, item.dept);
      }
      deptOptions.value = [...seen.entries()].map(([value, label]) => ({ value, label }));
    }
    return page;
  });
}

const list = useInfiniteList<AdminMember>(fetchPage);

function applyFilters() {
  void list.reload();
}

function clearFilters() {
  q.value = '';
  role.value = 'all';
  status.value = 'active';
  deptId.value = null;
  void list.reload();
}

function statusTone(item: AdminMember): 'olive' | 'default' {
  return item.status === 'active' ? 'olive' : 'default';
}

// ------------------------------------------------------------- 角色变更弹窗

const roleTarget = ref<AdminMember | null>(null);
const roleOpen = ref(false);
const roleValue = ref<AssignableRole>('employee');
const roleReason = ref('');
const roleConfirm = ref(false);
const roleSaving = ref(false);

function openRoleModal(member: AdminMember) {
  roleTarget.value = member;
  roleValue.value = member.role === 'ceo' ? 'employee' : (member.role as AssignableRole);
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

function openStatusModal(member: AdminMember) {
  statusTarget.value = member;
  statusReason.value = '';
  statusConfirm.value = false;
  statusOpen.value = true;
}

const statusValid = computed(
  () => !!statusTarget.value && statusReason.value.trim().length >= 5 && statusConfirm.value,
);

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
  } catch (e) {
    toast.error(errorText(e, `操作失败，请稍后重试`));
  } finally {
    statusSaving.value = false;
  }
}

function errorText(value: unknown, fallback: string): string {
  if (value instanceof ApiError) return value.message;
  return fallback;
}

watch([role, status, deptId], applyFilters);
</script>

<template>
  <div class="admin-tab">
    <BaseCard pad>
      <div class="admin-filters">
        <div class="admin-filters__search">
          <BaseInput
            v-model="q"
            type="search"
            placeholder="搜索姓名或工号"
            inputmode="search"
            @keydown.enter="applyFilters"
          />
        </div>
        <BaseSelect v-model="deptId" :options="deptOptions" placeholder="全部部门" label="部门" />
        <BaseSelect v-model="role" :options="ROLE_OPTIONS" label="角色" />
        <BaseSelect v-model="status" :options="STATUS_OPTIONS" label="状态" />
        <div class="admin-filters__actions">
          <BaseButton variant="ghost" size="sm" @click="clearFilters">重置</BaseButton>
          <BaseButton variant="soft" size="sm" @click="applyFilters">
            <BaseIcon name="searchSmall" :size="14" />查询
          </BaseButton>
        </div>
      </div>
    </BaseCard>

    <BaseCard pad>
      <div v-if="list.loading.value" class="admin-member-skeleton">
        <BaseSkeleton v-for="i in 6" :key="i" height="44px" />
      </div>

      <BaseEmpty v-else-if="list.error.value" title="成员加载失败" desc="请稍后重试" icon="info">
        <BaseButton variant="ghost" size="sm" @click="applyFilters">
          <BaseIcon name="refresh" :size="14" />重试
        </BaseButton>
      </BaseEmpty>

      <BaseEmpty v-else-if="list.items.value.length === 0" title="没有匹配的成员" desc="调整筛选条件再试试。" icon="users" />

      <template v-else>
        <table class="table admin-members">
          <thead>
            <tr>
              <th>成员</th>
              <th>部门</th>
              <th>职位</th>
              <th>角色</th>
              <th>状态</th>
              <th>最近登录</th>
              <th class="admin-members__op">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="member in list.items.value" :key="member.id">
              <td>
                <div class="admin-member">
                  <BaseAvatar :name="member.name" :src="member.avatarUrl" size="sm" />
                  <span class="admin-member__name">{{ member.name }}</span>
                </div>
              </td>
              <td>{{ member.dept ?? '—' }}</td>
              <td>{{ member.title ?? '—' }}</td>
              <td>
                <BaseChip :tone="member.role === 'admin' ? 'accent' : 'default'">
                  {{ ROLE_LABELS[member.role] }}
                </BaseChip>
              </td>
              <td>
                <BaseChip :tone="statusTone(member)">
                  {{ member.status === 'active' ? '在职' : '已停用' }}
                </BaseChip>
              </td>
              <td class="admin-members__time">
                {{ member.lastLogin ? relativeTime(member.lastLogin) : '—' }}
              </td>
              <td class="admin-members__op">
                <div class="admin-members__actions">
                  <BaseButton
                    v-if="canWrite && member.role !== 'ceo'"
                    variant="ghost"
                    size="sm"
                    @click="openRoleModal(member)"
                  >
                    改角色
                  </BaseButton>
                  <BaseButton
                    v-if="canWrite && member.role !== 'ceo'"
                    :variant="member.status === 'active' ? 'danger' : 'soft'"
                    size="sm"
                    @click="openStatusModal(member)"
                  >
                    {{ member.status === 'active' ? '停用' : '启用' }}
                  </BaseButton>
                  <span v-if="!canWrite" class="admin-members__readonly">只读</span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        <div v-if="list.hasMore.value" class="admin-more">
          <BaseButton variant="ghost" :loading="list.loadingMore.value" @click="list.loadMore()">
            加载更多
          </BaseButton>
        </div>
      </template>
    </BaseCard>

    <BaseModal v-model:open="roleOpen" title="调整成员角色" size="sm" labelled-by="role-modal-title">
      <div v-if="roleTarget" class="admin-modal">
        <p class="admin-modal__target">
          {{ roleTarget.name }} · 当前角色「{{ ROLE_LABELS[roleTarget.role] }}」
        </p>
        <BaseSelect v-model="roleValue" :options="ASSIGNABLE_OPTIONS" label="新角色" />
        <BaseTextarea
          v-model="roleReason"
          label="变更原因"
          placeholder="至少 5 个字，将写入审计日志"
          :rows="3"
          :maxlength="100"
        />
        <label class="admin-modal__confirm">
          <input v-model="roleConfirm" type="checkbox" />
          <span>我已确认角色变更，修改后该成员现有会话将失效。</span>
        </label>
      </div>
      <template #footer="{ close }">
        <BaseButton variant="ghost" @click="close">取消</BaseButton>
        <BaseButton variant="primary" :loading="roleSaving" :disabled="!roleValid" @click="submitRole">
          确认调整
        </BaseButton>
      </template>
    </BaseModal>

    <BaseModal v-model:open="statusOpen" :title="nextStatus === 'disabled' ? '停用成员' : '启用成员'" size="sm" labelled-by="status-modal-title">
      <div v-if="statusTarget" class="admin-modal">
        <p class="admin-modal__target">
          {{ statusTarget.name }} · {{ nextStatus === 'disabled' ? '停用后将撤销其全部会话' : '启用后该成员可重新登录' }}
        </p>
        <BaseTextarea
          v-model="statusReason"
          label="操作原因"
          placeholder="至少 5 个字，将写入审计日志"
          :rows="3"
          :maxlength="100"
        />
        <label class="admin-modal__confirm">
          <input v-model="statusConfirm" type="checkbox" />
          <span>我已确认执行该操作。</span>
        </label>
      </div>
      <template #footer="{ close }">
        <BaseButton variant="ghost" @click="close">取消</BaseButton>
        <BaseButton
          :variant="nextStatus === 'disabled' ? 'danger' : 'primary'"
          :loading="statusSaving"
          :disabled="!statusValid"
          @click="submitStatus"
        >
          确认{{ nextStatus === 'disabled' ? '停用' : '启用' }}
        </BaseButton>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.admin-tab {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.admin-filters {
  display: grid;
  grid-template-columns: minmax(180px, 1.4fr) repeat(3, minmax(130px, 1fr)) auto;
  gap: 12px;
  align-items: end;
}

.admin-filters__search {
  min-width: 0;
}

.admin-filters__actions {
  display: flex;
  gap: 8px;
  padding-bottom: 2px;
}

.admin-member-skeleton {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.admin-member {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

.admin-member__name {
  font-size: 13.5px;
  color: var(--ink);
}

.admin-members__time {
  color: var(--ink-3);
  font-size: 12.5px;
  white-space: nowrap;
}

.admin-members__op {
  text-align: right;
}

.admin-members__actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  justify-content: flex-end;
}

.admin-members__readonly {
  font-size: 12px;
  color: var(--ink-3);
}

.admin-more {
  display: flex;
  justify-content: center;
  padding-top: 14px;
}

.admin-modal {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.admin-modal__target {
  font-size: 13.5px;
  color: var(--ink-2);
}

.admin-modal__confirm {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 13px;
  color: var(--ink-2);
  line-height: 1.5;
}

.admin-modal__confirm input {
  margin-top: 2px;
  accent-color: var(--accent);
}

@media (max-width: 900px) {
  .admin-filters {
    grid-template-columns: 1fr 1fr;
  }

  .admin-filters__actions {
    grid-column: 1 / -1;
  }
}
</style>
