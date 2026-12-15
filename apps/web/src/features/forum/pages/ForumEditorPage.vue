<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useToast } from '@/composables/useToast';
import { ApiError } from '@/api/client';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseCard from '@/components/base/BaseCard.vue';
import BaseChip from '@/components/base/BaseChip.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseInput from '@/components/base/BaseInput.vue';
import BaseSelect from '@/components/base/BaseSelect.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import RichBody from '@/components/base/RichBody.vue';
import {
  BOARD_OPTIONS,
  createPost,
  getPost,
  updatePost,
  type ForumBoard,
  type ForumPostDetail,
} from '../api';

type PreviewBlock = { type: string; text: string; level?: number; items?: string[] };

const route = useRoute();
const router = useRouter();
const toast = useToast();

const editId = computed(() => (route.params.id ? String(route.params.id) : ''));
const isEdit = computed(() => !!editId.value);

const board = ref<string | null>(null);
const title = ref('');
const body = ref('');
const tags = ref<string[]>([]);
const tagInput = ref('');

const boardError = ref('');
const titleError = ref('');
const bodyError = ref('');
const tagError = ref('');

const loading = ref(false);
const loadError = ref('');
const submitting = ref(false);
const savingDraft = ref(false);
const previewMode = ref(false);

/** 轻量 Markdown 预览：标题 / 列表 / 引用 / 分隔线 / 段落。 */
const previewBlocks = computed<PreviewBlock[]>(() => {
  const lines = body.value.split(/\r?\n/);
  const blocks: PreviewBlock[] = [];
  let list: string[] = [];
  let paragraph: string[] = [];
  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push({ type: 'paragraph', text: paragraph.join('\n') });
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list.length) {
      blocks.push({ type: 'list', text: '', items: [...list] });
      list = [];
    }
  };
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushParagraph();
      flushList();
      continue;
    }
    if (/^###\s+/.test(trimmed)) {
      flushParagraph();
      flushList();
      blocks.push({ type: 'heading', level: 3, text: trimmed.replace(/^###\s+/, '') });
    } else if (/^##\s+/.test(trimmed)) {
      flushParagraph();
      flushList();
      blocks.push({ type: 'heading', level: 2, text: trimmed.replace(/^##\s+/, '') });
    } else if (/^#\s+/.test(trimmed)) {
      flushParagraph();
      flushList();
      blocks.push({ type: 'heading', level: 2, text: trimmed.replace(/^#\s+/, '') });
    } else if (/^[-*]\s+/.test(trimmed)) {
      flushParagraph();
      list.push(trimmed.replace(/^[-*]\s+/, ''));
    } else if (/^>\s?/.test(trimmed)) {
      flushParagraph();
      flushList();
      blocks.push({ type: 'quote', text: trimmed.replace(/^>\s?/, '') });
    } else if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      flushParagraph();
      flushList();
      blocks.push({ type: 'divider', text: '' });
    } else {
      flushList();
      paragraph.push(line);
    }
  }
  flushParagraph();
  flushList();
  return blocks;
});

function addTag() {
  const tag = tagInput.value.trim();
  tagError.value = '';
  if (!tag) return;
  if (tag.length > 10) {
    tagError.value = '标签不能超过 10 个字';
    return;
  }
  if (tags.value.includes(tag)) {
    tagInput.value = '';
    return;
  }
  if (tags.value.length >= 5) {
    tagError.value = '标签最多 5 个';
    return;
  }
  tags.value = [...tags.value, tag];
  tagInput.value = '';
}

function removeTag(tag: string) {
  tags.value = tags.value.filter((item) => item !== tag);
}

function onTagKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' || event.key === ',') {
    event.preventDefault();
    addTag();
  }
}

function fillFrom(post: ForumPostDetail) {
  board.value = post.board;
  title.value = post.title;
  body.value = post.body;
  tags.value = [...post.tags];
}

async function loadExisting() {
  if (!isEdit.value) return;
  loading.value = true;
  loadError.value = '';
  try {
    const post = await getPost(editId.value);
    fillFrom(post);
  } catch (e) {
    loadError.value = e instanceof ApiError ? e.message : '加载失败，请稍后重试';
  } finally {
    loading.value = false;
  }
}

function validate(): boolean {
  boardError.value = '';
  titleError.value = '';
  bodyError.value = '';
  if (!board.value) boardError.value = '请选择一个板块';
  const titleText = title.value.trim();
  if (titleText.length < 2) titleError.value = '标题至少 2 个字';
  else if (titleText.length > 60) titleError.value = '标题不能超过 60 个字';
  const bodyText = body.value.trim();
  if (bodyText.length < 1) bodyError.value = '正文不能为空';
  else if (bodyText.length > 1000) bodyError.value = '正文不能超过 1000 个字';
  return !boardError.value && !titleError.value && !bodyError.value;
}

function validateDraft(): boolean {
  boardError.value = '';
  if (!board.value) boardError.value = '存草稿也需要先选择板块';
  return !boardError.value;
}

async function save(submit: boolean) {
  if (submit ? !validate() : !validateDraft()) return;
  if (submit) submitting.value = true;
  else savingDraft.value = true;
  try {
    if (isEdit.value) {
      const result = await updatePost(editId.value, {
        title: title.value.trim(),
        body: body.value.trim(),
        tags: tags.value,
        submit,
      });
      if (!submit) toast.success('草稿已保存');
      else if (result.status === 'published') toast.success('帖子已更新');
      else if (result.status === 'pending') toast.success('已提交审核，24 小时内处理');
      else toast.success('已保存');
      void router.replace(`/forum/${result.id}`);
    } else {
      const result = await createPost({
        board: board.value as ForumBoard,
        title: title.value.trim(),
        body: body.value.trim(),
        tags: tags.value,
        submit,
      });
      if (!submit) toast.success('草稿已保存，可在「我的发布」继续编辑');
      else if (result.status === 'published') toast.success('帖子已发布');
      else toast.success('已提交审核，24 小时内处理');
      void router.replace(`/forum/${result.id}`);
    }
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '提交失败，请稍后重试');
  } finally {
    submitting.value = false;
    savingDraft.value = false;
  }
}

function cancel() {
  if (title.value || body.value) {
    if (!window.confirm('有未保存的内容，确定离开吗？')) return;
  }
  if (isEdit.value) void router.push(`/forum/${editId.value}`);
  else void router.push('/forum');
}

onMounted(loadExisting);
</script>

<template>
  <div class="forum-editor">
    <header class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">论坛 · {{ isEdit ? '编辑帖子' : '发帖' }}</p>
        <h1 class="page-title">{{ isEdit ? '编辑帖子' : '写点什么' }}</h1>
        <p class="page-desc">
          {{ isEdit ? '修改后会按当前状态处理；已发布的帖子会更新编辑时间。' : '求助写清背景与已试过的方法；分享多说一句对别人有用的地方。' }}
        </p>
      </div>
    </header>

    <div v-if="loading" class="card card--pad forum-editor__skeleton">
      <BaseSkeleton width="100%" height="38px" :count="4" rounded="10px" />
    </div>

    <div v-else-if="loadError" class="card forum-editor__error" role="alert">
      <p>{{ loadError }}</p>
      <BaseButton size="sm" @click="loadExisting">重试</BaseButton>
    </div>

    <div v-else class="forum-editor__grid">
      <BaseCard pad>
        <div class="forum-editor__form">
          <BaseSelect
            v-model="board"
            label="板块"
            placeholder="请选择板块"
            :options="BOARD_OPTIONS"
            :error="boardError"
            hint="选一个最贴近的板块，方便同事找到"
          />

          <BaseInput
            v-model="title"
            label="标题"
            :maxlength="60"
            :error="titleError"
            hint="2—60 字，一句话说清楚"
            placeholder="例如：A 座 3 层会议室投影仪怎么连？"
          />

          <div class="forum-editor__body">
            <div class="forum-editor__body-head">
              <label class="field__label" for="forum-body-input">正文</label>
              <div class="forum-editor__tabs">
                <button
                  type="button"
                  class="forum-editor__tab"
                  :class="{ 'is-active': !previewMode }"
                  @click="previewMode = false"
                >
                  编辑
                </button>
                <button
                  type="button"
                  class="forum-editor__tab"
                  :class="{ 'is-active': previewMode }"
                  @click="previewMode = true"
                >
                  预览
                </button>
              </div>
            </div>

            <BaseTextarea
              v-if="!previewMode"
              id="forum-body-input"
              v-model="body"
              :rows="10"
              :maxlength="1000"
              :error="bodyError"
              hint="支持简单 Markdown：# 标题、- 列表、> 引用；不支持 HTML"
              placeholder="写清楚发生了什么、你已经试过什么、希望得到怎样的帮助……"
            />
            <div v-else class="forum-editor__preview">
              <p v-if="!body.trim()" class="muted">还没有内容，切回编辑写一点吧。</p>
              <RichBody v-else :body="previewBlocks" />
            </div>
            <span v-if="previewMode && bodyError" class="field__error">{{ bodyError }}</span>
          </div>

          <div class="forum-editor__tags">
            <label class="field__label" for="forum-tag-input">标签</label>
            <div class="forum-editor__tag-row">
              <span v-for="tag in tags" :key="tag" class="forum-tag">
                {{ tag }}
                <button type="button" class="forum-tag__remove" :aria-label="`移除标签 ${tag}`" @click="removeTag(tag)">
                  <BaseIcon name="close" :size="11" />
                </button>
              </span>
              <input
                id="forum-tag-input"
                v-model="tagInput"
                class="input forum-tag-input"
                type="text"
                maxlength="10"
                placeholder="输入后回车添加"
                @keydown="onTagKeydown"
                @blur="addTag"
              />
            </div>
            <span v-if="tagError" class="field__error">{{ tagError }}</span>
            <span v-else class="field__hint">最多 5 个，每个不超过 10 字</span>
          </div>

          <div class="forum-editor__actions">
            <BaseButton variant="ghost" @click="cancel">取消</BaseButton>
            <BaseButton variant="soft" :loading="savingDraft" @click="save(false)">存草稿</BaseButton>
            <BaseButton variant="primary" :loading="submitting" @click="save(true)">
              {{ isEdit ? '保存修改' : '发布' }}
            </BaseButton>
          </div>
        </div>
      </BaseCard>

      <aside class="forum-editor__aside">
        <div class="side-card">
          <p class="side-card__title">
            <BaseIcon name="info" :size="15" />
            发帖提示
          </p>
          <ul class="forum-editor__tips">
            <li>标题写清楚场景，同事更容易点进来。</li>
            <li>正文补充背景、已尝试的方法与期望。</li>
            <li>涉及客户信息请先脱敏，这是实名论坛。</li>
            <li>帖子会经过审核，通常 24 小时内处理。</li>
          </ul>
        </div>
        <div class="side-card">
          <p class="side-card__title">
            <BaseIcon name="forum" :size="15" />
            板块说明
          </p>
          <div class="forum-editor__boards">
            <span v-for="item in BOARD_OPTIONS" :key="item.value">
              <BaseChip>{{ item.label }}</BaseChip>
            </span>
          </div>
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.forum-editor__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 24px;
  align-items: start;
}

.forum-editor__form {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.forum-editor__body {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.forum-editor__body-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.forum-editor__tabs {
  display: inline-flex;
  gap: 3px;
  padding: 2px;
  border: 1px solid var(--line);
  border-radius: 8px;
}

.forum-editor__tab {
  height: 24px;
  padding: 0 10px;
  border-radius: 6px;
  font-size: 12px;
  color: var(--ink-3);
}

.forum-editor__tab.is-active {
  background: var(--sand);
  color: var(--ink);
}

.forum-editor__preview {
  min-height: 210px;
  padding: 14px 16px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #FFFDFA;
  font-size: 14px;
  line-height: 1.9;
  color: #3B342C;
}

.forum-editor__tags {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.forum-editor__tag-row {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}

.forum-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 9px;
  border-radius: 8px;
  background: var(--sand);
  color: var(--ink-2);
  font-size: 12.5px;
}

.forum-tag__remove {
  display: grid;
  place-items: center;
  color: var(--ink-3);
}

.forum-tag__remove:hover {
  color: var(--bad-text);
}

.forum-tag-input {
  width: 160px;
  height: 32px;
  font-size: 13px;
}

.forum-editor__actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 4px;
}

.forum-editor__tips {
  margin: 0;
  padding-left: 1.15em;
  font-size: 12.5px;
  color: var(--ink-2);
  line-height: 1.9;
}

.forum-editor__boards {
  display: flex;
  gap: 7px;
  flex-wrap: wrap;
}

.forum-editor__skeleton {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.forum-editor__error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 20px;
  color: var(--bad-text);
}

@media (max-width: 980px) {
  .forum-editor__grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 700px) {
  .forum-tag-input {
    width: 100%;
  }

  .forum-editor__actions {
    flex-wrap: wrap;
  }
}
</style>
