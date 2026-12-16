<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseInput from '@/components/base/BaseInput.vue';
import BaseSelect from '@/components/base/BaseSelect.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import { useDraftStore } from '@/stores/draft';
import { useToast } from '@/composables/useToast';
import { ApiError } from '@/api/client';
import {
  CATEGORY_OPTIONS,
  createNews,
  createPreviewToken,
  fetchNewsDetail,
  ifMatchOf,
  publishNews,
  updateNews,
  type NewsBlock,
  type NewsCategoryCode,
} from '../api';

interface EditBlock {
  type: string;
  text?: string;
  level?: number;
  items?: string[];
  ordered?: boolean;
  mediaId?: string;
  url?: string;
  alt?: string;
  caption?: string;
  href?: string;
}

const route = useRoute();
const router = useRouter();
const toast = useToast();
const drafts = useDraftStore();

const isEdit = computed(() => route.name === 'news-edit');
const newsId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''));
const draftKey = computed(() => `news-editor-${isEdit.value ? newsId.value : 'new'}`);

const title = ref('');
const summary = ref('');
const category = ref<NewsCategoryCode>('company_news');
const tagsText = ref('');
const coverKey = ref('');
const blocks = ref<EditBlock[]>([{ type: 'paragraph', text: '' }]);
const publishMode = ref<'draft' | 'now' | 'schedule'>('draft');
const scheduleAt = ref('');
const loading = ref(false);
const saving = ref(false);
const dirty = ref(false);
const loaded = ref(false);
const errors = ref<Record<string, string>>({});
let leaveConfirmed = false;

const categoryOptions = CATEGORY_OPTIONS.map((item) => ({ value: item.code, label: item.name }));
const blockTypes = [
  { value: 'paragraph', label: '正文段落' },
  { value: 'heading', label: '小标题' },
  { value: 'image', label: '图片' },
  { value: 'quote', label: '引用' },
  { value: 'list', label: '列表' },
  { value: 'link', label: '链接' },
];

const tags = computed(() =>
  tagsText.value
    .split(/[、,，;；\s]+/)
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 5),
);

function snapshot(): Record<string, unknown> {
  return {
    title: title.value,
    summary: summary.value,
    category: category.value,
    tags: tagsText.value,
    coverKey: coverKey.value,
    blocks: blocks.value,
    publishMode: publishMode.value,
    scheduleAt: scheduleAt.value,
  };
}

function apply(value: Record<string, unknown>): void {
  title.value = String(value.title ?? '');
  summary.value = String(value.summary ?? '');
  category.value = (value.category as NewsCategoryCode) ?? 'company_news';
  tagsText.value = String(value.tags ?? '');
  coverKey.value = String(value.coverKey ?? '');
  if (Array.isArray(value.blocks) && value.blocks.length) blocks.value = value.blocks as EditBlock[];
  publishMode.value = (value.publishMode as typeof publishMode.value) ?? 'draft';
  scheduleAt.value = String(value.scheduleAt ?? '');
}

function toPayloadBody(): NewsBlock[] {
  return blocks.value
    .filter((block) => {
      if (block.type === 'paragraph' || block.type === 'heading' || block.type === 'quote') return !!block.text?.trim();
      if (block.type === 'image') return !!block.mediaId?.trim();
      if (block.type === 'list') return (block.items ?? []).some((item) => item.trim());
      if (block.type === 'link') return !!block.href?.trim();
      return false;
    })
    .map((block) => {
      if (block.type === 'list') {
        return { type: 'list', ordered: !!block.ordered, items: (block.items ?? []).filter(Boolean) } as unknown as NewsBlock;
      }
      return { ...block } as unknown as NewsBlock;
    });
}

function validate(publish = false): boolean {
  const next: Record<string, string> = {};
  const length = title.value.trim().length;
  if (length < 5 || length > 80) next.title = '标题需为 5—80 字';
  if (summary.value.length > 120) next.summary = '摘要不超过 120 字';
  if (!toPayloadBody().length) next.body = '请至少填写一段正文';
  if (tags.value.length > 5) next.tags = '标签最多 5 个';
  if (publish && publishMode.value === 'schedule') {
    if (!scheduleAt.value) next.scheduleAt = '请选择发布时间';
    else if (new Date(scheduleAt.value).getTime() < Date.now() + 5 * 60_000) next.scheduleAt = '定时发布需在 5 分钟后';
  }
  errors.value = next;
  return Object.keys(next).length === 0;
}

async function loadEditable(id: string): Promise<{ news: Awaited<ReturnType<typeof fetchNewsDetail>>['news']; token: string }> {
  const preview = await createPreviewToken(id);
  const token = preview.previewUrl.split('previewToken=')[1] ?? '';
  const data = await fetchNewsDetail(id, token);
  return { news: data.news, token };
}

async function load(): Promise<void> {
  const local = drafts.load<Record<string, unknown>>(draftKey.value);
  if (local) {
    apply(local.value);
    dirty.value = true;
    loaded.value = true;
    toast.warn('已恢复上次未保存的本地草稿');
  }
  if (!isEdit.value) return;
  loading.value = true;
  try {
    const { news } = await loadEditable(newsId.value);
    title.value = news.title;
    summary.value = news.summary ?? '';
    category.value = news.category;
    tagsText.value = (news.tags ?? []).join('、');
    blocks.value = (news.body as NewsBlock[]).map((block) => ({ ...block }));
    publishMode.value = 'draft';
    loaded.value = true;
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '新闻加载失败');
  } finally {
    loading.value = false;
  }
}

function addBlock(type = 'paragraph'): void {
  blocks.value.push({ type, text: '', items: type === 'list' ? [''] : undefined, level: 2 });
  dirty.value = true;
}

function removeBlock(index: number): void {
  if (blocks.value.length <= 1) return;
  blocks.value.splice(index, 1);
  dirty.value = true;
}

function moveBlock(index: number, delta: number): void {
  const target = index + delta;
  if (target < 0 || target >= blocks.value.length) return;
  const [item] = blocks.value.splice(index, 1);
  blocks.value.splice(target, 0, item);
  dirty.value = true;
}

function addListItem(block: EditBlock): void {
  block.items = [...(block.items ?? []), ''];
}

async function save(publish: boolean): Promise<void> {
  if (!validate(publish)) {
    toast.error('请先修正表单中的问题');
    return;
  }
  saving.value = true;
  try {
    const body = toPayloadBody();
    const payload = {
      title: title.value.trim(),
      summary: summary.value.trim() || null,
      category: category.value,
      tags: tags.value,
      coverKey: coverKey.value.trim() || null,
      body,
    };
    if (isEdit.value) {
      const { news: current } = await loadEditable(newsId.value);
      await updateNews(newsId.value, payload, ifMatchOf(newsId.value, current.updatedAt));
      if (publish) {
        const at = publishMode.value === 'schedule' ? new Date(scheduleAt.value).toISOString() : null;
        await publishNews(newsId.value, at);
      }
      drafts.remove(draftKey.value);
      dirty.value = false;
      leaveConfirmed = true;
      toast.success(publish ? '已发布' : '已保存');
      await router.push('/news/manage');
    } else {
      const created = await createNews({
        ...payload,
        status: 'draft',
        publishedAt: null,
      });
      if (publish) {
        const at = publishMode.value === 'schedule' ? new Date(scheduleAt.value).toISOString() : null;
        await publishNews(created.id, at);
      }
      drafts.remove(draftKey.value);
      dirty.value = false;
      leaveConfirmed = true;
      toast.success(publish ? '已发布' : '草稿已保存');
      await router.push('/news/manage');
    }
  } catch (e) {
    if (e instanceof ApiError && e.code === 'CONFLICT_VERSION') {
      toast.error('内容已被他人修改，请刷新后重试');
    } else if (e instanceof ApiError && e.status === 422) {
      const details = e.details as { errors?: unknown } | undefined;
      toast.error(e.message || '字段校验失败');
      if (details?.errors) errors.value = { body: '请检查字段内容' };
    } else {
      toast.error(e instanceof ApiError ? e.message : '保存失败，请稍后重试');
    }
  } finally {
    saving.value = false;
  }
}

async function preview(): Promise<void> {
  if (!isEdit.value) {
    toast.warn('请先保存草稿后再预览');
    return;
  }
  try {
    const res = await createPreviewToken(newsId.value);
    window.open(res.previewUrl, '_blank', 'noopener');
  } catch {
    toast.error('预览链接生成失败');
  }
}

function saveLocal(): void {
  drafts.save(draftKey.value, snapshot());
  toast.success('本地草稿已保存');
}

watch(
  [title, summary, category, tagsText, coverKey, blocks, publishMode, scheduleAt],
  () => {
    if (loaded.value) dirty.value = true;
  },
  { deep: true },
);

onBeforeRouteLeave(() => {
  if (leaveConfirmed || !dirty.value) return true;
  return window.confirm('有未保存的修改，确定离开吗？');
});

onMounted(() => void load());
</script>

<template>
  <div class="editor-page">
    <header class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">NEWS · {{ isEdit ? 'EDIT' : 'NEW' }}</p>
        <h1 class="page-title">{{ isEdit ? '编辑新闻' : '写一篇新闻' }}</h1>
        <p class="page-desc">标题、分类与正文为必填；保存草稿后可随时回来继续。</p>
      </div>
      <div class="page-head__actions">
        <BaseButton variant="ghost" @click="router.push('/news/manage')">返回管理</BaseButton>
        <BaseButton variant="ghost" :disabled="saving" @click="saveLocal">存本地草稿</BaseButton>
        <BaseButton v-if="isEdit" variant="ghost" :disabled="saving" @click="preview">
          <BaseIcon name="eye" :size="15" />预览
        </BaseButton>
        <BaseButton :loading="saving" @click="save(false)">保存草稿</BaseButton>
        <BaseButton variant="primary" :loading="saving" @click="save(true)">发布</BaseButton>
      </div>
    </header>

    <div v-if="loading" class="card card--pad muted">正在加载新闻…</div>

    <div v-else class="editor-grid">
      <section class="card card--pad editor-main">
        <div class="stack">
          <BaseInput
            v-model="title"
            label="标题"
            placeholder="5—80 字，写清楚这篇新闻讲了什么"
            :maxlength="80"
            :error="errors.title"
          />
          <div class="editor-row">
            <BaseSelect v-model="category" label="分类" :options="categoryOptions" />
            <BaseInput v-model="tagsText" label="标签" hint="最多 5 个，用顿号或逗号分隔" placeholder="校招、内推" />
          </div>
          <BaseTextarea
            v-model="summary"
            label="摘要"
            :rows="3"
            :maxlength="120"
            hint="留空时自动取正文首段"
            :error="errors.summary"
          />
          <BaseInput v-model="coverKey" label="封面 Key" hint="由文件服务预签名上传后填入" placeholder="news/cover/xxx.webp" />

          <div class="field">
            <span class="field__label">正文</span>
            <p v-if="errors.body" class="field__error">{{ errors.body }}</p>
            <div class="blocks">
              <div v-for="(block, index) in blocks" :key="index" class="block">
                <div class="block__head">
                  <select v-model="block.type" class="select block__type">
                    <option v-for="type in blockTypes" :key="type.value" :value="type.value">{{ type.label }}</option>
                  </select>
                  <div class="block__ops">
                    <button type="button" class="icon-btn" aria-label="上移" @click="moveBlock(index, -1)">↑</button>
                    <button type="button" class="icon-btn" aria-label="下移" @click="moveBlock(index, 1)">↓</button>
                    <button type="button" class="icon-btn" aria-label="删除" @click="removeBlock(index)">✕</button>
                  </div>
                </div>

                <BaseTextarea
                  v-if="block.type === 'paragraph' || block.type === 'quote'"
                  v-model="block.text"
                  :rows="block.type === 'paragraph' ? 4 : 2"
                  :placeholder="block.type === 'paragraph' ? '写一段正文…' : '引用一句话…'"
                />
                <div v-else-if="block.type === 'heading'" class="editor-row">
                  <BaseInput v-model="block.text" placeholder="小标题" :maxlength="80" />
                  <label class="field">
                    <span class="field__label">层级</span>
                    <select v-model.number="block.level" class="select">
                      <option :value="2">二级标题</option>
                      <option :value="3">三级标题</option>
                    </select>
                  </label>
                </div>
                <div v-else-if="block.type === 'image'" class="stack">
                  <BaseInput v-model="block.mediaId" placeholder="图片 mediaId" />
                  <BaseInput v-model="block.alt" placeholder="图片说明（alt，必填）" />
                  <BaseInput v-model="block.caption" placeholder="图注（可选）" />
                </div>
                <div v-else-if="block.type === 'list'" class="stack">
                  <label class="checkbox">
                    <input v-model="block.ordered" type="checkbox" />有序列表
                  </label>
                  <div v-for="(_item, itemIndex) in block.items ?? []" :key="itemIndex" class="row">
                    <BaseInput v-model="block.items![itemIndex]" placeholder="列表项" />
                    <button type="button" class="icon-btn" @click="block.items!.splice(itemIndex, 1)">✕</button>
                  </div>
                  <BaseButton size="sm" variant="ghost" @click="addListItem(block)">添加一项</BaseButton>
                </div>
                <div v-else-if="block.type === 'link'" class="editor-row">
                  <BaseInput v-model="block.text" placeholder="链接文字" />
                  <BaseInput v-model="block.href" placeholder="https:// 或 / 开头" />
                </div>
              </div>
            </div>
            <div class="row row--wrap" style="margin-top: 10px">
              <BaseButton size="sm" variant="ghost" @click="addBlock('paragraph')">
                <BaseIcon name="plus" :size="14" />段落
              </BaseButton>
              <BaseButton size="sm" variant="ghost" @click="addBlock('heading')">标题</BaseButton>
              <BaseButton size="sm" variant="ghost" @click="addBlock('image')">图片</BaseButton>
              <BaseButton size="sm" variant="ghost" @click="addBlock('quote')">引用</BaseButton>
              <BaseButton size="sm" variant="ghost" @click="addBlock('list')">列表</BaseButton>
              <BaseButton size="sm" variant="ghost" @click="addBlock('link')">链接</BaseButton>
            </div>
          </div>
        </div>
      </section>

      <aside class="card card--pad editor-side">
        <h3 class="side-title">发布设置</h3>
        <div class="stack">
          <label class="radio">
            <input v-model="publishMode" type="radio" value="draft" />
            <span><b>仅保存草稿</b><i>不对外可见，可继续编辑</i></span>
          </label>
          <label class="radio">
            <input v-model="publishMode" type="radio" value="now" />
            <span><b>立即发布</b><i>保存后对全员可见</i></span>
          </label>
          <label class="radio">
            <input v-model="publishMode" type="radio" value="schedule" />
            <span><b>定时发布</b><i>到点后自动进入列表</i></span>
          </label>
          <BaseInput
            v-if="publishMode === 'schedule'"
            v-model="scheduleAt"
            type="datetime-local"
            label="发布时间"
            :error="errors.scheduleAt"
          />
        </div>
        <div class="side-note">
          <BaseIcon name="info" :size="15" />
          <span>新闻发布即生效，不进审核队列；请确认标题、分类与正文无误。</span>
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.editor-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 20px;
  align-items: start;
}

.editor-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.blocks {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 8px;
}

.block {
  border: 1px solid var(--line-soft);
  border-radius: 12px;
  padding: 12px;
  background: var(--bg);
}

.block__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.block__type {
  max-width: 160px;
  height: 32px;
  font-size: 12.5px;
}

.block__ops {
  display: flex;
  gap: 4px;
}

.icon-btn {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  color: var(--ink-3);
  background: var(--card);
  border: 1px solid var(--line);
}

.icon-btn:hover {
  color: var(--ink);
  background: var(--sand);
}

.side-title {
  font-size: 15px;
  margin-bottom: 12px;
}

.radio {
  display: flex;
  gap: 9px;
  align-items: flex-start;
  font-size: 13px;
  color: var(--ink-2);
  cursor: pointer;
}

.radio input {
  margin-top: 3px;
  accent-color: var(--accent);
}

.radio span {
  display: flex;
  flex-direction: column;
  line-height: 1.5;
}

.radio b {
  font-weight: 500;
  color: var(--ink);
}

.radio i {
  font-style: normal;
  font-size: 11.5px;
  color: var(--ink-3);
}

.side-note {
  display: flex;
  gap: 8px;
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px solid var(--line-soft);
  font-size: 12px;
  color: var(--ink-3);
  line-height: 1.7;
}

@media (max-width: 980px) {
  .editor-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 700px) {
  .editor-row {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
