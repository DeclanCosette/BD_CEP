<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseInput from '@/components/base/BaseInput.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseSelect from '@/components/base/BaseSelect.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import {
  createApp,
  fetchGrantOptions,
  updateApp,
  type AppAdminItem,
  type AppFormPayload,
  type AppMountType,
  type AppScopeType,
  type AppStatus,
  type GrantOptions,
} from '../api';

const props = defineProps<{ app: AppAdminItem | null }>();
const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{ saved: [app: AppAdminItem] }>();

const STATUS_OPTIONS = [
  { value: 'mounted', label: '已搭载' },
  { value: 'available', label: '可搭载' },
  { value: 'planned', label: '计划中' },
  { value: 'offline', label: '已下线' },
];

const MOUNT_OPTIONS = [
  { value: 'internal', label: '站内页面' },
  { value: 'iframe', label: '内嵌 iframe' },
  { value: 'external', label: '外部链接' },
];

const SCOPE_OPTIONS: Array<{ value: AppScopeType; label: string }> = [
  { value: 'all', label: '全员' },
  { value: 'department', label: '部门' },
  { value: 'role', label: '角色' },
  { value: 'user', label: '指定用户' },
];

interface GrantDraft {
  scopeType: AppScopeType;
  scopeId: string;
}

interface AppFormState {
  name: string;
  type: string;
  description: string;
  status: AppStatus;
  mountType: AppMountType;
  entryUrl: string;
  meta: string;
  slug: string;
  offlineNotice: string;
}

const form = ref<AppFormState>({
  name: '',
  type: '',
  description: '',
  status: 'planned',
  mountType: 'internal',
  entryUrl: '',
  meta: '',
  slug: '',
  offlineNotice: '',
});

const grants = ref<GrantDraft[]>([{ scopeType: 'all', scopeId: '*' }]);
const options = ref<GrantOptions | null>(null);
const saving = ref(false);
const error = ref('');
const fieldErrors = ref<Record<string, string>>({});

const isEdit = computed(() => !!props.app);
const title = computed(() => (isEdit.value ? '编辑应用' : '登记新应用'));
const requiresEntry = computed(() => form.value.status === 'mounted');

const scopeValueOptions = computed(() => {
  if (!options.value) return [];
  return options.value.departments.map((d) => ({ value: d.id, label: d.name }));
});

watch(
  () => open.value,
  async (value) => {
    if (!value) return;
    error.value = '';
    fieldErrors.value = {};
    resetForm();
    if (!options.value) {
      try {
        options.value = await fetchGrantOptions();
      } catch {
        options.value = null;
      }
    }
  },
);

function resetForm() {
  const app = props.app;
  form.value = {
    name: app?.name ?? '',
    type: app?.type ?? '',
    description: app?.description ?? '',
    status: (app?.status as AppStatus) ?? 'planned',
    mountType: (app?.mountType as AppMountType) ?? 'internal',
    entryUrl: app?.entryUrl ?? '',
    meta: app?.meta ?? '',
    slug: app?.slug ?? '',
    offlineNotice: app?.offlineNotice ?? '',
  };
  grants.value =
    app?.grants?.length
      ? app.grants.map((g) => ({ scopeType: g.scopeType, scopeId: g.scopeId }))
      : [{ scopeType: 'all', scopeId: '*' }];
}

function addGrant() {
  if (grants.value.length >= 20) return;
  // 全员授权与具体维度互斥：新增具体维度时替换掉「全员」。
  if (grants.value.length === 1 && grants.value[0].scopeType === 'all') {
    grants.value = [{ scopeType: 'department', scopeId: '' }];
    return;
  }
  grants.value.push({ scopeType: 'department', scopeId: '' });
}

function removeGrant(index: number) {
  if (grants.value.length <= 1) return;
  grants.value.splice(index, 1);
}

function onScopeTypeChange(grant: GrantDraft, value: string) {
  grant.scopeType = value as AppScopeType;
  grant.scopeId = value === 'all' ? '*' : '';
}

function validate(): boolean {
  const errors: Record<string, string> = {};
  const name = form.value.name.trim();
  const type = form.value.type.trim();
  const description = form.value.description.trim();
  if (name.length < 2 || name.length > 30) errors.name = '名称需 2—30 字';
  if (type.length < 2 || type.length > 20) errors.type = '类型需 2—20 字';
  if (description.length < 10 || description.length > 300) errors.description = '描述需 10—300 字';
  if (requiresEntry.value && !form.value.entryUrl.trim()) errors.entryUrl = '已搭载应用必须填写入口';
  if (form.value.entryUrl.trim()) {
    const url = form.value.entryUrl.trim();
    const ok = (url.startsWith('/') && !url.startsWith('//')) || /^https:\/\//i.test(url);
    if (!ok) errors.entryUrl = '入口必须是站内路径或 HTTPS 链接';
  }
  if (!isEdit.value) {
    if (!/^[a-z0-9-]{3,40}$/.test(form.value.slug.trim())) {
      errors.slug = 'slug 为 3—40 位小写字母、数字或连字符';
    }
  }
  for (const grant of grants.value) {
    if (grant.scopeType !== 'all' && !grant.scopeId) {
      errors.grants = '请为每条授权选择对象';
      break;
    }
  }
  fieldErrors.value = errors;
  return Object.keys(errors).length === 0;
}

async function submit() {
  error.value = '';
  if (!validate()) return;
  saving.value = true;
  try {
    const payload: AppFormPayload = {
      name: form.value.name.trim(),
      type: form.value.type.trim(),
      description: form.value.description.trim(),
      status: form.value.status,
      mountType: form.value.mountType,
      entryUrl: form.value.entryUrl.trim() || null,
      meta: form.value.meta.trim() || null,
      offlineNotice: form.value.offlineNotice.trim() || null,
      grants: grants.value.map((g) => ({
        scopeType: g.scopeType,
        scopeId: g.scopeType === 'all' ? '*' : g.scopeId,
      })),
    };
    if (!isEdit.value) payload.slug = form.value.slug.trim();

    const saved = props.app
      ? await updateApp(props.app.id, payload, props.app.etag)
      : await createApp(payload);
    emit('saved', saved);
    open.value = false;
  } catch (e) {
    error.value = e instanceof Error ? e.message : '保存失败，请稍后重试';
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <BaseModal v-model:open="open" :title="title" size="lg" labelled-by="app-form-title">
    <form class="app-form" @submit.prevent="submit">
      <div v-if="error" class="app-form__error" role="alert">
        <BaseIcon name="info" :size="15" />
        <span>{{ error }}</span>
      </div>

      <div class="app-form__grid">
        <BaseInput v-model="form.name" label="名称" placeholder="例如：新员工入职闯关" :error="fieldErrors.name" :maxlength="30" />
        <BaseInput v-model="form.type" label="类型" placeholder="例如：互动游戏" :error="fieldErrors.type" :maxlength="20" />
      </div>

      <BaseTextarea
        v-model="form.description"
        label="说明"
        placeholder="一句话说明这个应用解决什么问题"
        :rows="3"
        :maxlength="300"
        :error="fieldErrors.description"
      />

      <div class="app-form__grid">
        <BaseSelect v-model="form.status" label="状态" :options="STATUS_OPTIONS" />
        <BaseSelect v-model="form.mountType" label="挂载方式" :options="MOUNT_OPTIONS" />
      </div>

      <BaseInput
        v-model="form.entryUrl"
        label="入口地址"
        placeholder="站内路径 /game 或 https://…"
        :hint="requiresEntry ? '已搭载应用必填；iframe 与外链必须是 HTTPS' : '可稍后填写'"
        :error="fieldErrors.entryUrl"
      />

      <div class="app-form__grid">
        <BaseInput v-model="form.meta" label="元信息" placeholder="例如：6 关 · 约 5 分钟" :maxlength="80" />
        <BaseInput
          v-if="!isEdit"
          v-model="form.slug"
          label="slug"
          placeholder="onboarding-game"
          :error="fieldErrors.slug"
          hint="3—40 位小写字母、数字、连字符；创建后不可修改"
        />
      </div>

      <BaseInput
        v-if="form.status === 'offline'"
        v-model="form.offlineNotice"
        label="归档说明"
        placeholder="项目已结束，回顾内容已归档到…"
        :maxlength="120"
      />

      <section class="app-form__grants">
        <div class="app-form__grants-head">
          <div>
            <p class="app-form__grants-title">授权范围</p>
            <p class="app-form__grants-hint">未授权的应用不会出现在员工列表；全员授权只能单独一条。</p>
          </div>
          <BaseButton size="sm" variant="ghost" @click="addGrant">
            <BaseIcon name="plus" :size="14" />
            添加
          </BaseButton>
        </div>

        <div v-for="(grant, index) in grants" :key="index" class="app-form__grant-row">
          <select
            class="select app-form__scope"
            :value="grant.scopeType"
            aria-label="授权维度"
            @change="onScopeTypeChange(grant, ($event.target as HTMLSelectElement).value)"
          >
            <option v-for="opt in SCOPE_OPTIONS" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
          </select>

          <select
            v-if="grant.scopeType === 'department'"
            v-model="grant.scopeId"
            class="select"
            aria-label="授权部门"
          >
            <option value="">选择部门</option>
            <option v-for="opt in scopeValueOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
          </select>
          <select v-else-if="grant.scopeType === 'role'" v-model="grant.scopeId" class="select" aria-label="授权角色">
            <option value="">选择角色</option>
            <option v-for="role in options?.roles ?? []" :key="role.value" :value="role.value">{{ role.label }}</option>
          </select>
          <BaseInput
            v-else-if="grant.scopeType === 'user'"
            v-model="grant.scopeId"
            placeholder="用户 ID"
            aria-label="授权用户"
          />
          <span v-else class="app-form__all">全部在职员工</span>

          <button
            type="button"
            class="app-form__remove"
            :disabled="grants.length <= 1"
            aria-label="移除该授权"
            @click="removeGrant(index)"
          >
            <BaseIcon name="close" :size="15" />
          </button>
        </div>
        <p v-if="fieldErrors.grants" class="field__error">{{ fieldErrors.grants }}</p>
      </section>

      <button type="submit" class="sr-only" tabindex="-1" aria-hidden="true">保存</button>
    </form>

    <template #footer>
      <BaseButton variant="ghost" @click="open = false">取消</BaseButton>
      <BaseButton variant="primary" :loading="saving" @click="submit">
        {{ isEdit ? '保存修改' : '创建应用' }}
      </BaseButton>
    </template>
  </BaseModal>
</template>

<style scoped>
.app-form {
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.app-form__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.app-form__error {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 10px 12px;
  border-radius: 9px;
  background: #FBEAE4;
  color: var(--bad-text);
  font-size: 12.5px;
}

.app-form__grants {
  border-top: 1px dashed var(--line);
  padding-top: 15px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.app-form__grants-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.app-form__grants-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--ink-2);
}

.app-form__grants-hint {
  margin-top: 3px;
  font-size: 11.5px;
  color: var(--ink-3);
}

.app-form__grant-row {
  display: grid;
  grid-template-columns: 130px minmax(0, 1fr) 32px;
  gap: 9px;
  align-items: center;
}

.app-form__all {
  font-size: 12.5px;
  color: var(--ink-3);
  padding-left: 2px;
}

.app-form__remove {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  display: grid;
  place-items: center;
  color: var(--ink-3);
}

.app-form__remove:hover:not(:disabled) {
  background: var(--sand);
  color: var(--bad-text);
}

.app-form__remove:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

@media (max-width: 700px) {
  .app-form__grid,
  .app-form__grant-row {
    grid-template-columns: minmax(0, 1fr);
  }

  .app-form__remove {
    justify-self: end;
  }
}
</style>
