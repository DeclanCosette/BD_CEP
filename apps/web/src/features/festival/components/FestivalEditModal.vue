<script setup lang="ts">
import { reactive, watch } from 'vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseInput from '@/components/base/BaseInput.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseSelect from '@/components/base/BaseSelect.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import type { FestivalInfo } from '../types';
import type { FestivalUpdateInput } from '../api';

const props = defineProps<{
  festival: FestivalInfo | null;
  saving?: boolean;
}>();

const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{ save: [payload: FestivalUpdateInput] }>();

const form = reactive({
  name: '',
  date: '',
  description: '',
  gift: '',
  status: 'active' as 'draft' | 'active' | 'ended',
  blessingReadOnly: false,
});

const statusOptions = [
  { value: 'draft', label: '未发布（不展示）' },
  { value: 'active', label: '进行中（可领取）' },
  { value: 'ended', label: '已结束（只读回顾）' },
];

watch(
  () => props.festival,
  (value) => {
    if (!value) return;
    form.name = value.name ?? '';
    form.date = value.date ?? '';
    form.description = value.description ?? '';
    form.gift = value.gift ?? '';
    form.status = value.status;
    form.blessingReadOnly = !!value.blessingReadOnly;
  },
  { immediate: true },
);

function submit() {
  if (!props.festival) return;
  emit('save', {
    name: form.name.trim() || undefined,
    date: form.date || undefined,
    description: form.description.trim() || undefined,
    gift: form.gift.trim() || undefined,
    status: form.status,
    blessingReadOnly: form.blessingReadOnly,
  });
}
</script>

<template>
  <BaseModal v-model:open="open" title="编辑节日信息" size="md" labelled-by="festival-edit-title">
    <div class="fes-edit">
      <BaseInput v-model="form.name" label="节日名称" :maxlength="20" placeholder="如：冬至" />
      <BaseInput v-model="form.date" label="节日日期" type="date" />
      <BaseTextarea v-model="form.description" label="节日描述" :rows="3" :maxlength="400" />
      <BaseInput v-model="form.gift" label="福利文案" :maxlength="80" placeholder="如：汤圆券 ×2" />
      <BaseSelect v-model="form.status" label="节日状态" :options="statusOptions" />
      <label class="checkbox">
        <input v-model="form.blessingReadOnly" type="checkbox" />
        祝福墙只读（只影响新增，历史祝福仍可查看）
      </label>
    </div>

    <template #footer>
      <BaseButton variant="ghost" @click="open = false">取消</BaseButton>
      <BaseButton variant="primary" :loading="saving" :disabled="!festival" @click="submit">保存</BaseButton>
    </template>
  </BaseModal>
</template>

<style scoped>
.fes-edit {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
</style>
