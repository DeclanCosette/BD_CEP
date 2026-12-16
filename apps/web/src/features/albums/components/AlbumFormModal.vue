<script setup lang="ts">
import { computed, reactive, watch } from 'vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseInput from '@/components/base/BaseInput.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import type { AlbumDetail } from '../types';

const props = withDefaults(
  defineProps<{
    album?: AlbumDetail | null;
    loading?: boolean;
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
    },
  ];
}>();

const form = reactive({
  title: '',
  description: '',
  date: '',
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
    for (const key of Object.keys(errors)) delete errors[key];
  },
);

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
  return Object.keys(errors).length === 0;
}

function submit() {
  if (!validate()) return;
  emit('submit', {
    title: form.title.trim(),
    description: form.description.trim(),
    date: form.date,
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
</style>
