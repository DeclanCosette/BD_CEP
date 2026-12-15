<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseInput from '@/components/base/BaseInput.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseSelect from '@/components/base/BaseSelect.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import { ApiError } from '@/api/client';
import { useToast } from '@/composables/useToast';
import { createVideo, updateVideo } from '../api';
import type { VideoEditorPayload, VideoSummary } from '../types';

const props = defineProps<{ video: VideoSummary | null; updatedAt?: string | null }>();
const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{ saved: [id: string] }>();

const toast = useToast();
const saving = ref(false);
const error = ref('');

const kind = ref<'replay' | 'upcoming' | 'live'>('replay');
const title = ref('');
const description = ref('');
const hostId = ref('');
const coverKey = ref('');
const playbackUrl = ref('');
const startAt = ref('');
const durationMinutes = ref('');

const isEdit = computed(() => !!props.video);
const kindOptions = computed<Array<{ value: string; label: string }>>(() => {
  const options = [
    { value: 'replay', label: '回放' },
    { value: 'upcoming', label: '预告' },
  ];
  // v1.0 不提供直播创建入口；仅编辑既有直播内容时展示其真实类型。
  if (props.video?.kind === 'live') options.push({ value: 'live', label: '直播' });
  return options;
});

function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => `${n}`.padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

watch(open, (value) => {
  if (!value) return;
  error.value = '';
  const video = props.video;
  kind.value = video?.kind ?? 'replay';
  title.value = video?.title ?? '';
  description.value = video?.description ?? '';
  hostId.value = video?.host.id ?? '';
  coverKey.value = '';
  playbackUrl.value = '';
  startAt.value = toLocalInput(video?.startAt ?? null);
  durationMinutes.value = video?.durationSeconds ? String(Math.round(video.durationSeconds / 60)) : '';
});

function validate(): string {
  const trimmed = title.value.trim();
  if (trimmed.length < 2 || trimmed.length > 80) return '标题需要 2—80 个字';
  if (description.value.length > 500) return '简介不能超过 500 字';
  if (kind.value === 'upcoming') {
    if (!startAt.value) return '预告需要填写开播时间';
    if (new Date(startAt.value).getTime() <= Date.now()) return '开播时间需要晚于当前时间';
  }
  if (kind.value === 'replay' && !isEdit.value && !playbackUrl.value.trim()) {
    return '回放需要填写播放地址';
  }
  const minutes = durationMinutes.value ? Number(durationMinutes.value) : null;
  if (minutes !== null && (!Number.isFinite(minutes) || minutes < 0 || minutes > 1440)) {
    return '时长需要在 0—1440 分钟之间';
  }
  return '';
}

async function submit() {
  const message = validate();
  if (message) {
    error.value = message;
    return;
  }
  saving.value = true;
  error.value = '';
  try {
    const payload: VideoEditorPayload = {
      kind: kind.value,
      title: title.value.trim(),
      description: description.value.trim(),
      hostId: hostId.value.trim() || undefined,
      startAt: startAt.value ? new Date(startAt.value).toISOString() : null,
      durationSeconds: durationMinutes.value ? Number(durationMinutes.value) * 60 : null,
    };
    if (!isEdit.value || coverKey.value.trim()) {
      payload.coverKey = coverKey.value.trim() || null;
    }
    if (!isEdit.value || playbackUrl.value.trim()) {
      payload.playbackUrl = playbackUrl.value.trim() || null;
    }
    if (props.video) {
      await updateVideo(props.video.id, payload, props.updatedAt);
      toast.success('视频已更新');
      emit('saved', props.video.id);
    } else {
      const created = await createVideo(payload);
      toast.success('视频草稿已创建');
      emit('saved', created.id);
    }
    open.value = false;
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : '保存失败，请稍后重试';
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <BaseModal v-model:open="open" :title="isEdit ? '编辑视频' : '新建视频'" size="lg">
    <form class="video-form" @submit.prevent="submit">
      <BaseSelect v-model="kind" label="类型" :options="kindOptions" :disabled="isEdit" />
      <BaseInput v-model="title" label="标题" placeholder="例如：质量月闭幕分享会" :maxlength="80" />
      <BaseTextarea
        v-model="description"
        label="简介"
        placeholder="用两三句话说明这场分享的内容"
        :rows="4"
        :maxlength="500"
      />
      <div class="video-form__row">
        <BaseInput v-model="hostId" label="主播 ID" placeholder="可选，填写员工 ID" />
        <BaseInput v-model="durationMinutes" label="时长（分钟）" placeholder="例如 45" inputmode="numeric" />
      </div>
      <BaseInput
        v-if="kind !== 'replay'"
        v-model="startAt"
        label="开播时间"
        type="datetime-local"
        hint="预告必须填写未来的开播时间"
      />
      <BaseInput
        v-model="playbackUrl"
        label="播放地址"
        placeholder="https://... 或对象存储 key"
        :hint="isEdit ? '留空则保持不变' : '回放必填；预告可留空'"
      />
      <BaseInput v-model="coverKey" label="封面 key" placeholder="可选，来自文件上传" />

      <p v-if="error" class="video-form__error" role="alert">{{ error }}</p>

      <div class="video-form__foot">
        <BaseButton variant="ghost" type="button" @click="open = false">取消</BaseButton>
        <BaseButton variant="primary" type="submit" :loading="saving">
          {{ isEdit ? '保存修改' : '创建草稿' }}
        </BaseButton>
      </div>
    </form>
  </BaseModal>
</template>

<style scoped>
.video-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.video-form__row {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 12px;
}

.video-form__error {
  padding: 9px 12px;
  border-radius: 9px;
  background: #fbeae4;
  color: var(--bad-text);
  font-size: 12.5px;
}

.video-form__foot {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 4px;
}

@media (max-width: 700px) {
  .video-form__row {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
