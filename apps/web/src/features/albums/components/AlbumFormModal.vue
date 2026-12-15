<script setup lang="ts">
import { computed, reactive, watch } from 'vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseInput from '@/components/base/BaseInput.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import type { AlbumDetail, AlbumVisibility } from '../types';

const props = withDefaults(
  defineProps<{
    album?: AlbumDetail | null;
    loading?: boolean;
    defaultDepartmentId?: string | null;
    defaultDepartmentName?: string | null;
  }>(),
  { album: null, loading: false },
);

const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{
  submit: [
    payload: {
      title: string;
      description: string;
      date: string;
      visibility: AlbumVisibility;
      departmentIds: string[];
    },
  ];
}>();

const form = reactive({
  title: '',
  description: '',
  date: '',
  visibility: 'all' as AlbumVisibility,
  departmentIds: [] as string[],
  extraDepartment: '',
});

const errors = reactive<Record<string, string>>({});

const isEdit = computed(() => !!props.album);

function today(): string {
  const now = new Date();
  const m = `${now.getMonth() + 1}`.padStart(2, '0');
  const d = `${now.getDate()}`.padStart(2, '0');
  return `${now.getFullYear()}-${m}-${d}`;
}

watch(
  () => [open.value, props.album?.id] as const,
  ([value]) => {
    if (!value) return;
    const album = props.album;
    form.title = album?.title ?? '';
    form.description = album?.description ?? '';
    form.date = album?.date ?? today();
    form.visibility = album?.visibility ?? 'all';
    form.departmentIds = album?.departmentIds ? [...album.departmentIds] : [];
    form.extraDepartment = '';
    for (const key of Object.keys(errors)) delete errors[key];
  },
);

function toggleDepartment(id: string) {
  const index = form.departmentIds.indexOf(id);
  if (index >= 0) form.departmentIds.splice(index, 1);
  else form.departmentIds.push(id);
}

function addExtraDepartment() {
  const ids = form.extraDepartment
    .split(/[,，\s]+/)
    .map((id) => id.trim())
    .filter(Boolean);
  for (const id of ids) if (!form.departmentIds.includes(id)) form.departmentIds.push(id);
  form.extraDepartment = '';
}

function validate(): boolean {
  for (const key of Object.keys(errors)) delete errors[key];
  const title = form.title.trim();
  if (title.length < 2 || title.length > 40) errors.title = '标题需为 2—40 个字';
  if (form.description.trim().length > 300) errors.description = '说明最多 300 个字';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date)) errors.date = '请选择日期';
  else {
    const target = new Date(`${form.date}T00:00:00`);
    const limit = new Date();
    limit.setDate(limit.getDate() + 1);
    limit.setHours(23, 59, 59, 999);
    if (target.getTime() > limit.getTime()) errors.date = '日期不能晚于明天';
  }
  if (form.visibility === 'department' && form.departmentIds.length === 0) {
    errors.departmentIds = '请至少选择一个部门';
  }
  if (form.departmentIds.length > 20) errors.departmentIds = '最多选择 20 个部门';
  return Object.keys(errors).length === 0;
}

function submit() {
  if (!validate()) return;
  emit('submit', {
    title: form.title.trim(),
    description: form.description.trim(),
    date: form.date,
    visibility: form.visibility,
    departmentIds: form.visibility === 'department' ? [...form.departmentIds] : [],
  });
}
</script>

<template>
  <BaseModal v-model:open="open" :title="isEdit ? '编辑相册' : '新建相册'" size="sm" labelled-by="album-form-title">
    <form class="album-form" @submit.prevent="submit">
      <BaseInput v-model="form.title" label="标题" placeholder="例如：秋季团建现场" :maxlength="40" :error="errors.title" />
      <BaseTextarea
        v-model="form.description"
        label="说明"
        placeholder="写一点这次记录的故事（选填）"
        :rows="3"
        :maxlength="300"
        :error="errors.description"
      />
      <BaseInput v-model="form.date" label="日期" type="date" :error="errors.date" />

      <div class="field">
        <span class="field__label">可见范围</span>
        <div class="segmented" role="group" aria-label="可见范围">
          <button
            type="button"
            class="segmented__item"
            :class="{ 'is-active': form.visibility === 'all' }"
            @click="form.visibility = 'all'"
          >
            全员可见
          </button>
          <button
            type="button"
            class="segmented__item"
            :class="{ 'is-active': form.visibility === 'department' }"
            @click="form.visibility = 'department'"
          >
            指定部门可见
          </button>
        </div>
      </div>

      <div v-if="form.visibility === 'department'" class="field">
        <span class="field__label">可见部门</span>
        <div class="album-form__depts">
          <button
            v-if="defaultDepartmentId"
            type="button"
            class="pill pill--clickable"
            :class="{ 'pill--active': form.departmentIds.includes(defaultDepartmentId) }"
            @click="toggleDepartment(defaultDepartmentId)"
          >
            {{ defaultDepartmentName || '本部门' }}
          </button>
          <span
            v-for="deptId in form.departmentIds.filter((id) => id !== defaultDepartmentId)"
            :key="deptId"
            class="pill pill--active"
          >
            {{ deptId.slice(0, 8) }}
            <button type="button" class="album-form__remove" aria-label="移除部门" @click="toggleDepartment(deptId)">×</button>
          </span>
        </div>
        <div class="album-form__extra">
          <BaseInput v-model="form.extraDepartment" placeholder="其他部门 ID，逗号分隔" @keyup.enter="addExtraDepartment" />
          <BaseButton size="sm" variant="ghost" @click="addExtraDepartment">添加</BaseButton>
        </div>
        <span v-if="errors.departmentIds" class="field__error">{{ errors.departmentIds }}</span>
        <span class="field__hint">指定部门可见时，子部门同样可以浏览。</span>
      </div>
    </form>

    <template #footer="{ close }">
      <BaseButton variant="ghost" @click="close">取消</BaseButton>
      <BaseButton variant="primary" :loading="loading" @click="submit">{{ isEdit ? '保存' : '创建相册' }}</BaseButton>
    </template>
  </BaseModal>
</template>

<style scoped>
.album-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.album-form__depts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.album-form__extra {
  display: flex;
  align-items: flex-end;
  gap: 8px;
}

.album-form__extra :deep(.field) {
  flex: 1;
}

.album-form__remove {
  font-size: 14px;
  line-height: 1;
  opacity: 0.7;
  color: inherit;
}

.album-form__remove:hover {
  opacity: 1;
}
</style>
