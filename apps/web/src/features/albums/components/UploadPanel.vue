<script setup lang="ts">
import { ref } from 'vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseProgress from '@/components/base/BaseProgress.vue';
import { fileSize } from '@/lib/format';
import { addPhoto, completeUpload, presignUpload, uploadToStorage } from '../api';

export type UploadStatus = 'queued' | 'uploading' | 'processing' | 'done' | 'failed' | 'canceled';

interface UploadTask {
  localId: string;
  file: File;
  status: UploadStatus;
  progress: number;
  mediaId?: string;
  error?: string;
  preview: string;
}

const props = defineProps<{ albumId: string; remaining: number }>();
const emit = defineEmits<{ uploaded: [count: number] }>();

const MAX_FILES = 9;
const MAX_SIZE = 20 * 1024 * 1024;
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

const tasks = ref<UploadTask[]>([]);
const dragging = ref(false);
const busy = ref(false);
const inputRef = ref<HTMLInputElement | null>(null);
let seq = 0;

function pick() {
  inputRef.value?.click();
}

function onFiles(files: FileList | null) {
  if (!files) return;
  const incoming = [...files];
  const room = Math.max(0, Math.min(MAX_FILES - tasks.value.length, props.remaining));
  for (const file of incoming.slice(0, room)) {
    const error = validate(file);
    tasks.value.push({
      localId: `t_${++seq}`,
      file,
      status: error ? 'failed' : 'queued',
      progress: 0,
      error: error ?? undefined,
      preview: URL.createObjectURL(file),
    });
  }
  if (incoming.length > room) {
    tasks.value.push({
      localId: `t_${++seq}`,
      file: new File([], '超出限制'),
      status: 'failed',
      progress: 0,
      error: `一次最多 ${MAX_FILES} 张，相册最多 ${props.remaining} 张余量`,
      preview: '',
    });
  }
  void start();
}

function validate(file: File): string | null {
  if (!ALLOWED.includes(file.type)) return '仅支持 JPG/PNG/WebP/AVIF';
  if (file.size > MAX_SIZE) return '单张不超过 20MB';
  return null;
}

function onDrop(event: DragEvent) {
  dragging.value = false;
  onFiles(event.dataTransfer?.files ?? null);
}

function remove(task: UploadTask) {
  if (task.status === 'uploading') task.status = 'canceled';
  tasks.value = tasks.value.filter((item) => item.localId !== task.localId);
  URL.revokeObjectURL(task.preview);
}

function retry(task: UploadTask) {
  task.status = 'queued';
  task.error = undefined;
  task.progress = 0;
  void start();
}

async function start() {
  if (busy.value) return;
  busy.value = true;
  let uploaded = 0;
  try {
    for (;;) {
      const task = tasks.value.find((item) => item.status === 'queued');
      if (!task) break;
      task.status = 'uploading';
      task.progress = 10;
      try {
        const presign = await presignUpload(task.file);
        task.mediaId = presign.mediaId;
        task.progress = 35;
        await uploadToStorage(presign.uploadUrl, task.file);
        task.progress = 70;
        task.status = 'processing';
        await completeUpload(presign.mediaId);
        task.progress = 88;
        await addPhoto(props.albumId, { mediaId: presign.mediaId });
        task.progress = 100;
        task.status = 'done';
        uploaded += 1;
      } catch (error) {
        task.status = 'failed';
        task.error = error instanceof Error ? error.message : '上传失败，请重试';
      }
    }
  } finally {
    busy.value = false;
  }
  if (uploaded > 0) emit('uploaded', uploaded);
}

function statusText(task: UploadTask): string {
  switch (task.status) {
    case 'queued':
      return '等待上传';
    case 'uploading':
      return '正在上传…';
    case 'processing':
      return '处理中';
    case 'done':
      return '已完成';
    case 'canceled':
      return '已取消';
    default:
      return task.error ?? '上传失败，点击重试';
  }
}
</script>

<template>
  <div class="upload">
    <div
      class="upload__drop"
      :class="{ 'is-dragging': dragging }"
      role="button"
      tabindex="0"
      @click="pick"
      @keydown.enter.prevent="pick"
      @keydown.space.prevent="pick"
      @dragover.prevent="dragging = true"
      @dragleave.prevent="dragging = false"
      @drop.prevent="onDrop"
    >
      <BaseIcon name="upload" :size="22" />
      <p class="upload__title">拖拽照片到这里，或点击选择</p>
      <p class="upload__hint">支持 JPG/PNG/WebP，单张不超过 20MB，一次最多 9 张</p>
      <input ref="inputRef" class="sr-only" type="file" accept="image/*" multiple @change="onFiles(($event.target as HTMLInputElement).files)" />
    </div>

    <p v-if="remaining <= 0" class="field__error">相册已满 500 张，无法继续上传。</p>

    <ul v-if="tasks.length" class="upload__list">
      <li v-for="task in tasks" :key="task.localId" class="upload__item">
        <img v-if="task.preview" class="upload__thumb" :src="task.preview" :alt="task.file.name" />
        <span v-else class="upload__thumb upload__thumb--empty" aria-hidden="true"><BaseIcon name="image" :size="18" /></span>
        <div class="upload__body">
          <div class="upload__row">
            <span class="upload__name">{{ task.file.name }}</span>
            <span class="upload__size">{{ fileSize(task.file.size) }}</span>
          </div>
          <BaseProgress :value="task.progress" :label="`${task.file.name} 上传进度`" />
          <div class="upload__row">
            <span class="upload__status" :class="`is-${task.status}`">
              {{ statusText(task) }}
            </span>
            <span class="upload__actions">
              <BaseButton v-if="task.status === 'failed'" size="sm" variant="ghost" @click="retry(task)">重试</BaseButton>
              <BaseButton
                v-if="task.status !== 'done'"
                size="sm"
                variant="ghost"
                @click="remove(task)"
              >
                取消
              </BaseButton>
            </span>
          </div>
        </div>
      </li>
    </ul>
    <p v-else class="upload__empty">还没有选择照片。</p>
  </div>
</template>

<style scoped>
.upload {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.upload__drop {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 150px;
  padding: 18px;
  border: 1.5px dashed var(--line);
  border-radius: 14px;
  background: var(--sand);
  color: var(--ink-2);
  text-align: center;
  cursor: pointer;
  transition: border-color 0.16s ease, background 0.16s ease;
}

.upload__drop:hover,
.upload__drop.is-dragging {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.upload__title {
  font-size: 13.5px;
  color: var(--ink);
}

.upload__hint {
  font-size: 12px;
  color: var(--ink-3);
}

.upload__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.upload__item {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}

.upload__thumb {
  width: 54px;
  height: 54px;
  border-radius: 10px;
  object-fit: cover;
  background: var(--sand);
  flex: 0 0 auto;
}

.upload__thumb--empty {
  display: grid;
  place-items: center;
  color: var(--ink-3);
}

.upload__body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.upload__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 12px;
}

.upload__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--ink);
}

.upload__size {
  color: var(--ink-3);
  flex: 0 0 auto;
}

.upload__status {
  color: var(--ink-3);
}

.upload__status.is-done {
  color: var(--ok-text);
}

.upload__status.is-failed {
  color: var(--bad-text);
}

.upload__actions {
  display: flex;
  gap: 6px;
}

.upload__empty {
  font-size: 12.5px;
  color: var(--ink-3);
}
</style>
