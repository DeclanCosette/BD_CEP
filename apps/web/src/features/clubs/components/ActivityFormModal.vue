<script setup lang="ts">
import { computed, reactive, watch } from 'vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseInput from '@/components/base/BaseInput.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseSelect from '@/components/base/BaseSelect.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import type { ActivityDetail, ClubSummary, CreateActivityInput } from '../api';

const props = withDefaults(
  defineProps<{
    clubs?: ClubSummary[];
    activity?: ActivityDetail | null;
    defaultClubId?: string;
    loading?: boolean;
  }>(),
  { clubs: () => [], activity: null, defaultClubId: '', loading: false },
);

const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{
  submit: [payload: CreateActivityInput & { clubId: string }];
}>();

const form = reactive({
  clubId: '',
  title: '',
  date: '',
  startTime: '19:00',
  endTime: '21:00',
  place: '',
  quota: '20',
  description: '',
});

const errors = reactive<Record<string, string>>({});

const isEdit = computed(() => !!props.activity);

const clubOptions = computed(() =>
  props.clubs.map((club) => ({ value: club.id, label: club.name })),
);

const activityClubName = computed(() => {
  const id = props.activity?.clubId;
  return props.clubs.find((club) => club.id === id)?.name ?? '当前社团';
});

const today = computed(() => {
  const now = new Date();
  const month = `${now.getMonth() + 1}`.padStart(2, '0');
  const day = `${now.getDate()}`.padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
});

function localDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function localTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const hours = `${date.getHours()}`.padStart(2, '0');
  const minutes = `${date.getMinutes()}`.padStart(2, '0');
  return `${hours}:${minutes}`;
}

function defaultEndTime(activity: ActivityDetail): string {
  const start = new Date(activity.startAt);
  const end = new Date(activity.endAt);
  if (!Number.isNaN(end.getTime()) && end.getTime() > start.getTime()) {
    return localTime(activity.endAt);
  }
  const fallback = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  return localTime(fallback.toISOString());
}

function tomorrow(): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

watch(
  () => [open.value, props.activity?.id, props.defaultClubId] as const,
  ([value]) => {
    if (!value) return;
    for (const key of Object.keys(errors)) delete errors[key];
    const activity = props.activity;
    if (activity) {
      form.clubId = activity.clubId;
      form.title = activity.title;
      form.date = localDate(activity.startAt);
      form.startTime = localTime(activity.startAt);
      form.endTime = defaultEndTime(activity);
      form.place = activity.place;
      form.quota = String(activity.quota);
      form.description = activity.description;
      return;
    }
    form.clubId = props.defaultClubId || props.clubs[0]?.id || '';
    form.title = '';
    form.date = tomorrow();
    form.startTime = '19:00';
    form.endTime = '21:00';
    form.place = '';
    form.quota = '20';
    form.description = '';
  },
);

function combine(date: string, time: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const value = new Date(`${date}T${time}:00`);
  return Number.isNaN(value.getTime()) ? null : value;
}

function validate(): boolean {
  for (const key of Object.keys(errors)) delete errors[key];
  if (!form.clubId) errors.clubId = '请选择所属俱乐部';
  const title = form.title.trim();
  if (title.length < 2 || title.length > 60) errors.title = '活动名称需为 2—60 个字';
  const place = form.place.trim();
  if (place.length < 2 || place.length > 60) errors.place = '地点需为 2—60 个字';
  const quota = Number(form.quota);
  if (!Number.isInteger(quota) || quota < 2 || quota > 200) {
    errors.quota = '名额需为 2—200 的整数';
  }
  if (form.description.trim().length > 400) errors.description = '活动说明最多 400 个字';

  const start = combine(form.date, form.startTime);
  if (!start) errors.startTime = '请选择开始日期与时间';
  else if (start.getTime() <= Date.now()) errors.startTime = '开始时间必须晚于当前时间';

  if (form.endTime) {
    const end = combine(form.date, form.endTime);
    if (!end) errors.endTime = '请选择结束时间';
    else if (start && end.getTime() <= start.getTime()) errors.endTime = '结束时间必须晚于开始时间';
  }

  return Object.keys(errors).length === 0;
}

function submit() {
  if (!validate()) return;
  const start = combine(form.date, form.startTime);
  const end = form.endTime ? combine(form.date, form.endTime) : null;
  if (!start) return;
  emit('submit', {
    clubId: form.clubId,
    title: form.title.trim(),
    description: form.description.trim(),
    startAt: start.toISOString(),
    endAt: end ? end.toISOString() : undefined,
    place: form.place.trim(),
    quota: Number(form.quota),
    publish: true,
  });
}
</script>

<template>
  <BaseModal
    v-model:open="open"
    :title="isEdit ? '编辑活动' : '发布活动'"
    size="md"
    labelled-by="activity-form-title"
  >
    <form class="activity-form" @submit.prevent="submit">
      <BaseInput
        v-model="form.title"
        label="活动名称"
        placeholder="例如：周三晚间羽毛球"
        :maxlength="60"
        :error="errors.title"
      />

      <BaseSelect
        v-if="!isEdit"
        v-model="form.clubId"
        label="所属俱乐部"
        :options="clubOptions"
        :error="errors.clubId"
      />
      <BaseInput v-else :model-value="activityClubName" label="所属俱乐部" disabled />

      <div class="activity-form__row activity-form__row--three">
        <BaseInput v-model="form.quota" label="名额" type="number" inputmode="numeric" :error="errors.quota" />
        <BaseInput v-model="form.date" label="日期" type="date" :min="today" :error="errors.startTime || errors.endTime" />
        <div class="activity-form__times">
          <BaseInput v-model="form.startTime" label="开始时间" type="time" :error="errors.startTime" />
          <BaseInput v-model="form.endTime" label="结束时间" type="time" :error="errors.endTime" />
        </div>
      </div>

      <BaseInput
        v-model="form.place"
        label="地点"
        placeholder="例如：园区羽毛球馆 2 号场"
        :maxlength="60"
        :error="errors.place"
      />

      <BaseTextarea
        v-model="form.description"
        label="活动说明"
        placeholder="写清集合方式、装备要求或费用说明（选填）"
        :rows="4"
        :maxlength="400"
        :error="errors.description"
      />
    </form>

    <template #footer="{ close }">
      <BaseButton variant="ghost" :disabled="loading" @click="close">取消</BaseButton>
      <BaseButton variant="primary" :loading="loading" @click="submit">
        {{ isEdit ? '保存修改' : '发布活动' }}
      </BaseButton>
    </template>
  </BaseModal>
</template>

<style scoped>
.activity-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.activity-form__row {
  display: grid;
  gap: 12px;
}

.activity-form__row--three {
  grid-template-columns: 90px 150px minmax(0, 1fr);
  align-items: start;
}

.activity-form__times {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

@media (max-width: 620px) {
  .activity-form__row--three {
    grid-template-columns: 1fr;
  }
}
</style>
