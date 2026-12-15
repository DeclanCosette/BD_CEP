<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseInput from '@/components/base/BaseInput.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseSelect from '@/components/base/BaseSelect.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseTabs from '@/components/base/BaseTabs.vue';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import { ApiError } from '@/api/client';
import {
  CATEGORY_NAME,
  CATEGORY_OPTIONS,
  STATUS_NAME,
  archiveNews,
  cancelSchedule,
  deleteNews,
  fetchManageList,
  importNews,
  restoreNews,
  setPinned,
  type NewsManageItem,
} from '../api';
import { manageDate } from '../display';

interface ImportErrorRow {
  row: number;
  field: string;
  message: string;
}

interface ImportView {
  created: number;
  skipped: number;
  errors: ImportErrorRow[];
  preview: Array<Record<string, unknown>>;
}

const router = useRouter();
const toast = useToast();
const { can } = usePermission();

const items = ref<NewsManageItem[]>([]);
const nextCursor = ref<string | null>(null);
const total = ref(0);
const statusCounts = ref<Record<string, number>>({});
const status = ref('all');
const category = ref('all');
const q = ref('');
const loading = ref(true);
const loadingMore = ref(false);
const error = ref('');
const busyId = ref('');
const confirmOpen = ref(false);
const confirmAction = ref<{ label: string; run: () => Promise<void> } | null>(null);
const importOpen = ref(false);
const importFile = ref<File | null>(null);
const importDry = ref(true);
const importLoading = ref(false);
const importResult = ref<ImportView | null>(null);
let seq = 0;
let searchTimer: number | null = null;

const canDelete = computed(() => can('news.delete'));
const canPublish = computed(() => can('news.publish'));
const tabs = computed(() => [
  { key: 'all', label: '全部', count: statusCounts.value.all },
  { key: 'draft', label: '草稿', count: statusCounts.value.draft },
  { key: 'scheduled', label: '定时', count: statusCounts.value.scheduled },
  { key: 'published', label: '已发布', count: statusCounts.value.published },
  { key: 'archived', label: '已下架', count: statusCounts.value.archived },
  ...(canDelete.value ? [{ key: 'deleted', label: '已删除', count: statusCounts.value.deleted }] : []),
]);

async function load(reset: boolean): Promise<void> {
  if (loadingMore.value) return;
  if (!reset && !nextCursor.value) return;
  const mine = ++seq;
  if (reset) {
    loading.value = true;
    items.value = [];
    nextCursor.value = null;
  } else loadingMore.value = true;
  error.value = '';
  try {
    const page = await fetchManageList({
      status: status.value,
      category: category.value,
      q: q.value || undefined,
      cursor: reset ? undefined : nextCursor.value ?? undefined,
      limit: 20,
    });
    if (mine !== seq) return;
    items.value = reset ? page.items ?? [] : [...items.value, ...(page.items ?? [])];
    nextCursor.value = page.nextCursor ?? null;
    if (page.statusCounts) {
      statusCounts.value = { ...page.statusCounts };
      statusCounts.value.all = Object.values(page.statusCounts).reduce((sum, n) => sum + (n ?? 0), 0) - (page.statusCounts.deleted ?? 0);
    }
    if (reset) total.value = page.total ?? items.value.length;
  } catch (e) {
    if (mine !== seq) return;
    error.value = e instanceof ApiError ? e.message : '管理列表加载失败';
  } finally {
    if (mine === seq) {
      loading.value = false;
      loadingMore.value = false;
    }
  }
}

function reload(): void {
  void load(true);
}

function onSearch(): void {
  if (searchTimer) window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => void load(true), 320);
}

function ask(label: string, run: () => Promise<void>): void {
  confirmAction.value = { label, run };
  confirmOpen.value = true;
}

async function runConfirmed(): Promise<void> {
  if (!confirmAction.value) return;
  const action = confirmAction.value;
  confirmOpen.value = false;
  await action.run();
}

async function act(id: string, fn: () => Promise<unknown>, success: string): Promise<void> {
  busyId.value = id;
  try {
    await fn();
    toast.success(success);
    reload();
  } catch (e) {
    if (e instanceof ApiError && e.code === 'CONFLICT_VERSION') {
      toast.error(e.message || '当前状态不允许该操作');
    } else {
      toast.error(e instanceof ApiError ? e.message : '操作失败，请稍后重试');
    }
  } finally {
    busyId.value = '';
  }
}

function togglePin(item: NewsManageItem): void {
  void act(item.id, () => setPinned(item.id, !item.pinned), item.pinned ? '已取消置顶' : '已置顶');
}

function archive(item: NewsManageItem): void {
  void act(item.id, () => archiveNews(item.id), '已下架');
}

function restore(item: NewsManageItem): void {
  void act(item.id, () => restoreNews(item.id), '已恢复为草稿');
}

function cancel(item: NewsManageItem): void {
  void act(item.id, () => cancelSchedule(item.id), '已取消定时');
}

function remove(item: NewsManageItem): void {
  ask(`删除《${item.title}》后可在 30 天内恢复，确定删除吗？`, async () => {
    await act(item.id, () => deleteNews(item.id), '已删除');
  });
}

async function runImport(): Promise<void> {
  if (!importFile.value) {
    toast.warn('请选择 xlsx 文件');
    return;
  }
  importLoading.value = true;
  try {
    const res = (await importNews(importFile.value, importDry.value)) ?? {};
    const view: ImportView = {
      created: res.created ?? 0,
      skipped: res.skipped ?? 0,
      errors: (res.errors ?? []).map((err) => ({
        row: err.row ?? 0,
        field: err.field ?? '',
        message: err.message ?? '',
      })),
      preview: (res.preview ?? []) as Array<Record<string, unknown>>,
    };
    importResult.value = view;
    if (!importDry.value) {
      toast.success(`导入完成，新增 ${view.created} 篇草稿`);
      reload();
    }
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '导入失败，请检查模板');
  } finally {
    importLoading.value = false;
  }
}

function onFile(event: Event): void {
  const input = event.target as HTMLInputElement;
  importFile.value = input.files?.[0] ?? null;
  importResult.value = null;
}

function openImport(): void {
  importOpen.value = true;
  importDry.value = true;
  importFile.value = null;
  importResult.value = null;
}

watch([status, category], () => void load(true));
watch(q, onSearch);

onMounted(() => void load(true));
</script>

<template>
  <div class="manage-page">
    <header class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">NEWS · MANAGE</p>
        <h1 class="page-title">新闻管理</h1>
        <p class="page-desc">草稿、定时、发布、下架与删除都在这里；头条由阅读量自动计算，不在此设置。</p>
      </div>
      <div class="page-head__actions">
        <BaseButton variant="ghost" @click="openImport"><BaseIcon name="upload" :size="15" />导入</BaseButton>
        <BaseButton v-if="canPublish" variant="primary" @click="router.push('/news/new')"><BaseIcon name="plus" :size="15" />写新闻</BaseButton>
      </div>
    </header>

    <div class="toolbar">
      <div class="toolbar__left">
        <BaseTabs v-model="status" :items="tabs" aria-label="状态筛选" />
      </div>
      <div class="toolbar__right">
        <BaseSelect
          v-model="category"
          :options="[{ value: 'all', label: '全部分类' }, ...CATEGORY_OPTIONS.map((c) => ({ value: c.code, label: c.name }))]"
          style="min-width: 132px"
        />
        <BaseInput v-model="q" placeholder="搜索标题或摘要" inputmode="search" :maxlength="30" style="min-width: 200px" />
        <span class="count">{{ total }} 条</span>
      </div>
    </div>

    <div v-if="loading" class="stack">
      <BaseSkeleton v-for="i in 6" :key="i" width="100%" height="76px" rounded="14px" />
    </div>

    <div v-else-if="error" class="card card--pad">
      <BaseEmpty title="管理列表没有加载出来" :desc="error" icon="refresh">
        <BaseButton size="sm" style="margin-top: 10px" @click="reload">重新加载</BaseButton>
      </BaseEmpty>
    </div>

    <BaseEmpty v-else-if="items.length === 0" title="这里还没有内容" desc="换个筛选条件，或先写一篇新闻。" icon="news" />

    <div v-else class="manage-list">
      <article v-for="item in items" :key="item.id" class="manage-row card">
        <div class="manage-row__main">
          <div class="manage-row__top">
            <span class="tag" :class="`tag--${item.status}`">{{ STATUS_NAME[item.status ?? 'draft'] }}</span>
            <span v-if="item.scheduled" class="tag tag--scheduled">定时</span>
            <span v-if="item.pinned" class="tag tag--pinned">置顶</span>
            <span class="tag tag--plain">{{ CATEGORY_NAME[item.category] ?? item.category }}</span>
            <span v-if="item.featured" class="tag tag--feature">本期头条</span>
          </div>
          <router-link class="manage-row__title" :to="`/news/${item.id}`">{{ item.title }}</router-link>
          <p class="manage-row__meta">
            {{ item.author.name }} · {{ item.status === 'draft' ? '创建于' : '发布于' }}
            {{ manageDate(item.status === 'draft' ? item.createdAt : item.publishedAt) }}
            · {{ item.viewCount ?? 0 }} 次阅读 · {{ item.likeCount ?? 0 }} 有用
          </p>
        </div>

        <div class="manage-row__ops">
          <BaseButton size="sm" variant="ghost" @click="router.push(`/news/${item.id}/edit`)">
            <BaseIcon name="edit" :size="14" />编辑
          </BaseButton>
          <BaseButton
            v-if="(item.status as string) === 'published' && !item.scheduled"
            size="sm"
            variant="ghost"
            :loading="busyId === item.id"
            @click="togglePin(item)"
          >
            <BaseIcon name="pin" :size="14" />{{ item.pinned ? '取消置顶' : '置顶' }}
          </BaseButton>
          <BaseButton
            v-if="item.scheduled"
            size="sm"
            variant="ghost"
            :loading="busyId === item.id"
            @click="cancel(item)"
          >
            取消定时
          </BaseButton>
          <BaseButton
            v-if="(item.status as string) === 'published'"
            size="sm"
            variant="ghost"
            :loading="busyId === item.id"
            @click="archive(item)"
          >
            下架
          </BaseButton>
          <BaseButton
            v-if="(item.status as string) === 'archived' || (status === 'deleted' && canDelete)"
            size="sm"
            variant="ghost"
            :loading="busyId === item.id"
            @click="restore(item)"
          >
            恢复
          </BaseButton>
          <BaseButton
            v-if="canDelete && status !== 'deleted'"
            size="sm"
            variant="danger"
            :loading="busyId === item.id"
            @click="remove(item)"
          >
            <BaseIcon name="trash" :size="14" />删除
          </BaseButton>
        </div>
      </article>

      <div v-if="nextCursor" class="load-more">
        <BaseButton variant="ghost" :loading="loadingMore" @click="load(false)">加载更多</BaseButton>
      </div>
    </div>

    <BaseModal v-model:open="confirmOpen" title="请确认" size="sm">
      <p class="muted" style="line-height: 1.8">{{ confirmAction?.label }}</p>
      <template #footer="{ close }">
        <BaseButton variant="ghost" @click="close">取消</BaseButton>
        <BaseButton variant="danger" @click="runConfirmed">确定</BaseButton>
      </template>
    </BaseModal>

    <BaseModal v-model:open="importOpen" title="导入《半岛半月谈》" size="md">
      <div class="stack">
        <p class="field__hint">
          模板列：标题、分类、摘要、正文、标签、期号、封面 Key、发布日期、置顶。仅创建草稿，不自动发布。
        </p>
        <input type="file" accept=".xlsx" @change="onFile" />
        <label class="checkbox">
          <input v-model="importDry" type="checkbox" />仅校验（dry-run），不落库
        </label>
        <BaseButton :loading="importLoading" @click="runImport">
          {{ importDry ? '校验文件' : '确认导入' }}
        </BaseButton>

        <div v-if="importResult" class="import-result">
          <p class="muted">
            新增 {{ importResult.created ?? 0 }} 篇 · 跳过 {{ importResult.skipped ?? 0 }} 行
          </p>
          <ul v-if="importResult.errors?.length" class="import-errors">
            <li v-for="(err, index) in importResult.errors" :key="index">
              第 {{ err.row }} 行 · {{ err.field }}：{{ err.message }}
            </li>
          </ul>
          <ul v-if="importResult.preview?.length" class="import-preview">
            <li v-for="(row, index) in importResult.preview" :key="index">
              第 {{ row.row }} 行 · {{ row.title }}（{{ row.category }}）
            </li>
          </ul>
        </div>
      </div>
      <template #footer="{ close }">
        <BaseButton variant="ghost" @click="close">关闭</BaseButton>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.toolbar__left {
  min-width: 0;
  overflow-x: auto;
}

.toolbar__right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.count {
  font-size: 12px;
  color: var(--ink-3);
}

.manage-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.manage-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 18px;
  border-radius: 14px;
  flex-wrap: wrap;
}

.manage-row__main {
  min-width: 0;
  flex: 1;
}

.manage-row__top {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 6px;
}

.manage-row__title {
  display: block;
  font-size: 14px;
  font-weight: 500;
  color: var(--ink);
  line-height: 1.5;
}

.manage-row__title:hover {
  color: var(--accent-d);
}

.manage-row__meta {
  margin-top: 5px;
  font-size: 11.5px;
  color: var(--ink-3);
}

.manage-row__ops {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.tag {
  display: inline-flex;
  align-items: center;
  height: 21px;
  padding: 0 8px;
  border-radius: 6px;
  background: var(--sand);
  color: var(--ink-2);
  font-size: 11px;
  letter-spacing: 0.02em;
}

.tag--published {
  background: var(--olive-soft);
  color: var(--ok-text);
}

.tag--draft {
  background: var(--sand);
  color: var(--ink-2);
}

.tag--scheduled {
  background: var(--accent-soft);
  color: var(--accent-d);
}

.tag--archived,
.tag--deleted {
  background: var(--sand-2);
  color: var(--ink-3);
}

.tag--pinned {
  background: var(--gold-soft);
  color: var(--warn-text);
}

.tag--feature {
  background: var(--accent-soft);
  color: var(--accent-d);
}

.tag--plain {
  background: transparent;
  border: 1px solid var(--line);
  color: var(--ink-3);
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 16px 0;
}

.import-result {
  padding-top: 12px;
  border-top: 1px solid var(--line-soft);
  font-size: 12.5px;
}

.import-errors {
  margin: 8px 0 0;
  padding-left: 18px;
  color: var(--bad-text);
  line-height: 1.8;
}

.import-preview {
  margin: 8px 0 0;
  padding-left: 18px;
  color: var(--ink-2);
  line-height: 1.8;
}

@media (max-width: 700px) {
  .manage-row {
    align-items: flex-start;
  }

  .manage-row__ops {
    width: 100%;
  }
}
</style>
