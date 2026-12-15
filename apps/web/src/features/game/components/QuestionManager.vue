<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseInput from '@/components/base/BaseInput.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import BaseSelect from '@/components/base/BaseSelect.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseChip from '@/components/base/BaseChip.vue';
import { useToast } from '@/composables/useToast';
import { ApiError } from '@/api/client';
import {
  archiveQuestion,
  createQuestion,
  listQuestions,
  optionLetter,
  updateQuestion,
  type AdminQuestion,
  type QuestionInput,
} from '../api';

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ 'update:open': [value: boolean] }>();

const toast = useToast();
const items = ref<AdminQuestion[]>([]);
const loading = ref(false);
const saving = ref(false);
const error = ref('');
const editing = ref<AdminQuestion | null>(null);
const editorOpen = ref(false);
const confirmArchive = ref<AdminQuestion | null>(null);

const form = reactive({
  stem: '',
  options: ['', '', '', ''],
  answerIndex: 0,
  explanation: '',
  status: 'published' as 'draft' | 'published' | 'archived',
  sort: 1,
  sortText: '1',
});

const formError = computed(() => {
  if (form.stem.trim().length < 1) return '请填写题干';
  if (form.options.some((o) => !o.trim())) return '四个选项都要填写';
  if (form.answerIndex < 0 || form.answerIndex > 3) return '请选择正确答案';
  return '';
});

const statusOptions = [
  { value: 'published', label: '已发布' },
  { value: 'draft', label: '草稿' },
  { value: 'archived', label: '已归档' },
];

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const result = await listQuestions('all');
    items.value = result.items;
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : '题库加载失败';
  } finally {
    loading.value = false;
  }
}

function openCreate() {
  editing.value = null;
  form.stem = '';
  form.options = ['', '', '', ''];
  form.answerIndex = 0;
  form.explanation = '';
  form.status = 'published';
  form.sort = (items.value.reduce((max, q) => Math.max(max, q.sort), 0) || 0) + 1;
  form.sortText = String(form.sort);
  editorOpen.value = true;
}

function openEdit(question: AdminQuestion) {
  editing.value = question;
  form.stem = question.prompt;
  form.options = [0, 1, 2, 3].map((i) => question.options[i] ?? '');
  form.answerIndex = question.answerIndex;
  form.explanation = question.explanation ?? '';
  form.status = (question.status as 'draft' | 'published' | 'archived') ?? 'published';
  form.sort = question.sort;
  form.sortText = String(question.sort);
  editorOpen.value = true;
}

async function save() {
  if (formError.value) {
    toast.warn(formError.value);
    return;
  }
  saving.value = true;
  const sort = Number.parseInt(form.sortText, 10);
  const payload: QuestionInput = {
    stem: form.stem.trim(),
    options: form.options.map((o) => o.trim()),
    answerIndex: form.answerIndex,
    explanation: form.explanation.trim(),
    status: form.status,
    sort: Number.isFinite(sort) && sort > 0 ? sort : form.sort,
  };
  try {
    if (editing.value) {
      await updateQuestion(editing.value.id, payload);
      toast.success('题目已更新');
    } else {
      await createQuestion(payload);
      toast.success('题目已添加');
    }
    editorOpen.value = false;
    await load();
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '保存失败，请稍后重试');
  } finally {
    saving.value = false;
  }
}

async function doArchive() {
  if (!confirmArchive.value) return;
  const target = confirmArchive.value;
  confirmArchive.value = null;
  try {
    await archiveQuestion(target.id);
    toast.success('题目已归档');
    await load();
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '归档失败');
  }
}

watch(
  () => props.open,
  (value) => {
    if (value) void load();
  },
);

onMounted(() => {
  if (props.open) void load();
});
</script>

<template>
  <BaseModal :open="open" size="lg" title="题库管理" @update:open="emit('update:open', $event)">
    <div class="qm">
      <div class="qm__bar">
        <p class="qm__hint">
          共 {{ items.length }} 道题。发布状态的题目会按排序进入闯关，建议保持 6 题。
        </p>
        <BaseButton variant="primary" size="sm" @click="openCreate">
          <BaseIcon name="plus" :size="14" /> 新增题目
        </BaseButton>
      </div>

      <BaseSkeleton v-if="loading" height="52px" :count="4" rounded="10px" />

      <BaseEmpty
        v-else-if="error"
        title="题库加载失败"
        :desc="error"
        icon="info"
      >
        <BaseButton size="sm" @click="load">重试</BaseButton>
      </BaseEmpty>

      <BaseEmpty
        v-else-if="items.length === 0"
        title="还没有题目"
        desc="先添加 6 道入职常见问题。"
        icon="game"
      />

      <ol v-else class="qm-list">
        <li v-for="question in items" :key="question.id" class="qm-item">
          <div class="qm-item__body">
            <div class="qm-item__meta">
              <span class="qm-item__level">第 {{ question.sort }} 关</span>
              <BaseChip
                :tone="question.status === 'published' ? 'olive' : question.status === 'draft' ? 'gold' : 'default'"
              >
                {{ question.status === 'published' ? '已发布' : question.status === 'draft' ? '草稿' : '已归档' }}
              </BaseChip>
            </div>
            <p class="qm-item__prompt">{{ question.prompt }}</p>
            <div class="qm-item__options">
              <span
                v-for="(option, i) in question.options"
                :key="i"
                class="qm-item__option"
                :class="{ 'is-answer': i === question.answerIndex }"
              >
                {{ optionLetter(i) }}. {{ option }}
              </span>
            </div>
            <p v-if="question.explanation" class="qm-item__tip">{{ question.explanation }}</p>
          </div>
          <div class="qm-item__actions">
            <BaseButton size="sm" variant="ghost" @click="openEdit(question)">编辑</BaseButton>
            <BaseButton
              v-if="question.status !== 'archived'"
              size="sm"
              variant="danger"
              @click="confirmArchive = question"
            >
              归档
            </BaseButton>
          </div>
        </li>
      </ol>
    </div>
  </BaseModal>

  <BaseModal v-model:open="editorOpen" :title="editing ? '编辑题目' : '新增题目'" size="md">
    <div class="stack">
      <BaseTextarea v-model="form.stem" label="题干" :rows="3" :maxlength="200" placeholder="例如：入职第一天，电脑还没连上内网，应该先找谁？" />
      <div class="qm-editor__options">
        <div v-for="(_, i) in form.options" :key="i" class="qm-editor__option">
          <BaseInput v-model="form.options[i]" :label="`选项 ${optionLetter(i)}`" :maxlength="120" />
          <label class="qm-editor__radio">
            <input v-model.number="form.answerIndex" type="radio" :value="i" />
            正确答案
          </label>
        </div>
      </div>
      <BaseTextarea v-model="form.explanation" label="解析" :rows="3" :maxlength="300" placeholder="答错时给同事一句解释。" />
      <div class="qm-editor__row">
        <BaseSelect v-model="form.status" label="状态" :options="statusOptions" />
        <BaseInput v-model="form.sortText" label="排序（第几关）" inputmode="numeric" />
      </div>
      <p v-if="formError" class="qm-editor__error">{{ formError }}</p>
    </div>
    <template #footer="{ close: closeEditor }">
      <BaseButton variant="ghost" @click="closeEditor">取消</BaseButton>
      <BaseButton variant="primary" :loading="saving" @click="save">保存</BaseButton>
    </template>
  </BaseModal>

  <BaseModal
    :open="!!confirmArchive"
    title="归档这道题？"
    size="sm"
    @update:open="(value) => { if (!value) confirmArchive = null; }"
  >
    <p class="qm__confirm">归档后题目不再出现在闯关里，历史成绩不受影响。</p>
    <template #footer="{ close: closeConfirm }">
      <BaseButton variant="ghost" @click="closeConfirm">取消</BaseButton>
      <BaseButton variant="danger" @click="doArchive">归档</BaseButton>
    </template>
  </BaseModal>
</template>

<style scoped>
.qm__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.qm__hint {
  font-size: 12px;
  color: var(--ink-3);
}

.qm-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.qm-item {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 14px 16px;
  border: 1px solid var(--line-soft);
  border-radius: 12px;
  background: #fffdfa;
}

.qm-item__body {
  flex: 1;
  min-width: 0;
}

.qm-item__meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.qm-item__level {
  font-size: 11px;
  color: var(--ink-3);
  letter-spacing: 0.05em;
}

.qm-item__prompt {
  font-family: var(--serif);
  font-size: 14.5px;
  line-height: 1.6;
  margin-bottom: 8px;
}

.qm-item__options {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.qm-item__option {
  font-size: 12px;
  color: var(--ink-3);
}

.qm-item__option.is-answer {
  color: var(--ok-text);
  font-weight: 500;
}

.qm-item__tip {
  margin-top: 8px;
  font-size: 11.5px;
  color: var(--ink-3);
  line-height: 1.7;
}

.qm-item__actions {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 0 0 auto;
}

.qm-editor__options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.qm-editor__option {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.qm-editor__radio {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--ink-2);
  cursor: pointer;
}

.qm-editor__radio input {
  accent-color: var(--accent);
}

.qm-editor__row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.qm-editor__error {
  font-size: 12px;
  color: var(--bad-text);
}

.qm__confirm {
  font-size: 13.5px;
  color: var(--ink-2);
  line-height: 1.75;
}

@media (max-width: 700px) {
  .qm-item {
    flex-direction: column;
  }

  .qm-item__actions {
    flex-direction: row;
    width: 100%;
  }

  .qm-editor__options,
  .qm-editor__row {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
