<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseInput from '@/components/base/BaseInput.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import BaseSelect from '@/components/base/BaseSelect.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import { useToast } from '@/composables/useToast';
import { api, ApiError } from '@/api/client';
import { createResource, updateResource, type ResourceKind } from '../api';

interface PresignResult {
  uploadUrl: string;
  key: string;
  mediaId: string;
  publicUrl: string;
}

const props = defineProps<{
  open: boolean;
  resourceId?: string | null;
  prefill?: { title: string; kind: ResourceKind; description: string; want: string | null; mediaUrl?: string | null } | null;
}>();
const emit = defineEmits<{ close: []; saved: [id: string] }>();

const toast = useToast();
const saving = ref(false);
const uploading = ref(false);
const mediaId = ref<string | null>(null);
const mediaUrl = ref<string | null>(null);
const fileInput = ref<HTMLInputElement | null>(null);
const errors = reactive<Record<string, string>>({});

const form = reactive({
  title: '',
  kind: 'give' as ResourceKind,
  description: '',
  want: '',
});

const kindOptions = [
  { value: 'give', label: '赠送' },
  { value: 'borrow', label: '借用' },
  { value: 'swap', label: '交换' },
];

const isEdit = computed(() => !!props.resourceId);
const title = computed(() => (isEdit.value ? '编辑资源' : '发布资源'));

watch(
  () => props.open,
  (open) => {
    if (!open) return;
    for (const key of Object.keys(errors)) delete errors[key];
    form.title = props.prefill?.title ?? '';
    form.kind = props.prefill?.kind ?? 'give';
    form.description = props.prefill?.description ?? '';
    form.want = props.prefill?.want ?? '';
    mediaId.value = null;
    mediaUrl.value = props.prefill?.mediaUrl ?? null;
  },
  { immediate: true },
);

function resetErrors() {
  for (const key of Object.keys(errors)) delete errors[key];
}

function validate(): boolean {
  resetErrors();
  const titleText = form.title.trim();
  if (titleText.length < 2 || titleText.length > 50) errors.title = '标题需 2—50 字';
  const desc = form.description.trim();
  if (desc.length < 10 || desc.length > 400) errors.description = '描述需 10—400 字';
  if (form.kind === 'swap') {
    const want = form.want.trim();
    if (want.length < 2 || want.length > 50) errors.want = '请填写 2—50 字的期望交换内容';
  }
  return Object.keys(errors).length === 0;
}

async function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    toast.warn('仅支持 JPEG / PNG / WebP 图片');
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    toast.warn('图片不能超过 10MB');
    return;
  }
  uploading.value = true;
  try {
    const presign = await api<PresignResult>('/media/presign-upload', {
      method: 'POST',
      body: { filename: file.name, contentType: file.type, size: file.size, scope: 'resources' },
    });
    const put = await fetch(presign.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': file.type },
      body: file,
    });
    if (!put.ok) throw new Error('upload failed');
    const completed = await api<{ id: string; url: string }>('/media/complete', {
      method: 'POST',
      body: { mediaId: presign.mediaId },
    });
    mediaId.value = completed.id;
    mediaUrl.value = completed.url || presign.publicUrl;
    toast.success('图片已上传');
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '图片上传失败，请稍后重试');
  } finally {
    uploading.value = false;
  }
}

function clearMedia() {
  mediaId.value = null;
  mediaUrl.value = null;
}

async function submit() {
  if (!validate() || saving.value) return;
  saving.value = true;
  try {
    const payload = {
      title: form.title.trim(),
      kind: form.kind,
      description: form.description.trim(),
      want: form.kind === 'swap' ? form.want.trim() : null,
      ...(mediaId.value ? { mediaId: mediaId.value } : {}),
    };
    if (isEdit.value && props.resourceId) {
      await updateResource(props.resourceId, payload);
      toast.success('已保存修改');
      emit('saved', props.resourceId);
    } else {
      const created = await createResource(payload);
      toast.success('资源已发布');
      emit('saved', created.id);
    }
    emit('close');
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '保存失败，请稍后重试');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <BaseModal :open="open" size="md" :title="title" @update:open="(v: boolean) => !v && emit('close')">
    <div class="stack">
      <BaseInput
        v-model="form.title"
        label="资源名称"
        :maxlength="50"
        placeholder="例如：显示器支架（单臂）"
        :error="errors.title"
      />

      <BaseSelect v-model="form.kind" label="交换方式" :options="kindOptions" />

      <BaseTextarea
        v-model="form.description"
        label="描述"
        :rows="4"
        :maxlength="400"
        placeholder="状态、尺寸、配件、自取地点等。请勿填写联系方式。"
        :error="errors.description"
      />

      <BaseTextarea
        v-if="form.kind === 'swap'"
        v-model="form.want"
        label="期望交换"
        :rows="2"
        :maxlength="50"
        placeholder="想换点什么？"
        :error="errors.want"
      />

      <div class="field">
        <span class="field__label">图片（可选）</span>
        <div class="upload">
          <div v-if="mediaUrl" class="upload__preview">
            <img :src="mediaUrl" alt="资源图片预览" />
            <button type="button" class="upload__remove" aria-label="移除图片" @click="clearMedia">
              <BaseIcon name="close" :size="14" />
            </button>
          </div>
          <button
            v-else
            type="button"
            class="upload__box"
            :disabled="uploading"
            @click="fileInput?.click()"
          >
            <BaseIcon :name="uploading ? 'refresh' : 'upload'" :size="20" />
            <span>{{ uploading ? '上传中…' : '上传图片' }}</span>
            <span class="upload__hint">16:9 最佳 · JPEG/PNG/WebP · ≤10MB</span>
          </button>
          <input
            ref="fileInput"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            class="sr-only"
            @change="onFileChange"
          />
        </div>
      </div>

      <p class="form-hint">发布后状态为「可申请」，等待同事申请；赠出不收钱，借用请按时归还。</p>
    </div>

    <template #footer>
      <BaseButton variant="ghost" :disabled="saving" @click="emit('close')">取消</BaseButton>
      <BaseButton variant="primary" :loading="saving" @click="submit">
        {{ isEdit ? '保存' : '发布' }}
      </BaseButton>
    </template>
  </BaseModal>
</template>

<style scoped>
.form-hint {
  font-size: 11.5px;
  color: var(--ink-3);
  line-height: 1.7;
}

.upload {
  position: relative;
}

.upload__box {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  width: 100%;
  min-height: 118px;
  border: 1px dashed var(--line);
  border-radius: 12px;
  background: #FFFDFA;
  color: var(--ink-2);
  font-size: 13px;
  transition: border-color 0.16s ease, background 0.16s ease;
}

.upload__box:hover {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.upload__box:disabled {
  opacity: 0.6;
  cursor: wait;
}

.upload__hint {
  font-size: 11px;
  color: var(--ink-3);
}

.upload__preview {
  position: relative;
  border-radius: 12px;
  overflow: hidden;
  aspect-ratio: 16 / 9;
  background: var(--sand);
}

.upload__preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.upload__remove {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: rgba(43, 37, 32, 0.6);
  color: #fff;
}
</style>
