<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import { formatDate, relativeTime } from '@/lib/date';
import { formatNumber } from '@/lib/format';
import { ApiError } from '@/api/client';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseCard from '@/components/base/BaseCard.vue';
import BaseChip from '@/components/base/BaseChip.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import RichBody from '@/components/base/RichBody.vue';
import { normalizeDocBody } from '../markdown';
import {
  archiveDoc,
  deleteDoc,
  exportDoc,
  getDoc,
  listDocVersions,
  publishDoc,
  rollbackDocVersion,
  submitDocFeedback,
  type DocDetail,
  type DocVersionItem,
  type DocVisibility,
} from '../api';

const route = useRoute();
const router = useRouter();
const { can } = usePermission();
const toast = useToast();

const doc = ref<DocDetail | null>(null);
const loading = ref(true);
const error = ref<unknown>(null);

const feedbackBusy = ref(false);
const actionBusy = ref(false);

const versionsOpen = ref(false);
const versions = ref<DocVersionItem[]>([]);
const versionsLoading = ref(false);
const versionsError = ref<string | null>(null);
const versionCursor = ref<string | null>(null);

const archiveOpen = ref(false);
const archiveReason = ref('');
const deleteOpen = ref(false);

const docId = computed(() => String(route.params.id ?? ''));

const body = computed(() => (doc.value ? normalizeDocBody(doc.value.body) : []));

const visibilityLabel = computed(() => {
  const map: Record<DocVisibility, string> = {
    all: '全员可见',
    department: '指定部门可见',
    admin: '管理员可见',
  };
  return doc.value ? map[doc.value.visibility] ?? '全员可见' : '';
});

const statusLabel = computed(() => {
  if (!doc.value) return '';
  if (doc.value.status === 'draft') return '草稿';
  if (doc.value.status === 'archived') return '已归档';
  return '已发布';
});

async function load() {
  if (!docId.value) return;
  loading.value = true;
  error.value = null;
  try {
    doc.value = await getDoc(docId.value);
  } catch (e) {
    error.value = e;
  } finally {
    loading.value = false;
  }
}

watch(docId, () => void load(), { immediate: true });

function errorText(e: unknown): string {
  return e instanceof ApiError ? e.message : '加载失败，请稍后重试';
}

async function feedback(helpful: boolean) {
  if (!doc.value || feedbackBusy.value) return;
  feedbackBusy.value = true;
  try {
    const result = await submitDocFeedback(doc.value.id, helpful);
    doc.value.feedback = {
      helpfulCount: result.helpfulCount,
      notHelpfulCount: result.notHelpfulCount,
      myHelpful: result.myHelpful,
    };
    toast.success(helpful ? '谢谢你，我们会继续保持' : '收到，我们会继续改进');
  } catch (e) {
    toast.error(errorText(e));
  } finally {
    feedbackBusy.value = false;
  }
}

async function loadVersions(reset = true) {
  if (!doc.value) return;
  if (reset) {
    versions.value = [];
    versionCursor.value = null;
  }
  versionsLoading.value = true;
  versionsError.value = null;
  try {
    const page = await listDocVersions(doc.value.id, versionCursor.value ?? undefined);
    versions.value = [...versions.value, ...page.items];
    versionCursor.value = page.nextCursor;
  } catch (e) {
    versionsError.value = errorText(e);
  } finally {
    versionsLoading.value = false;
  }
}

function openVersions() {
  versionsOpen.value = true;
  if (versions.value.length === 0) void loadVersions(true);
}

async function rollback(item: DocVersionItem) {
  if (!doc.value || actionBusy.value || item.current) return;
  actionBusy.value = true;
  try {
    doc.value = await rollbackDocVersion(doc.value.id, item.version);
    toast.success(`已回滚到 v${item.version}`);
    versionsOpen.value = false;
    versions.value = [];
  } catch (e) {
    toast.error(errorText(e));
  } finally {
    actionBusy.value = false;
  }
}

async function downloadMarkdown() {
  if (!doc.value) return;
  try {
    const result = await exportDoc(doc.value.id);
    const blob = new Blob([result.content], { type: result.contentType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = result.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success('已导出 Markdown');
  } catch (e) {
    toast.error(errorText(e));
  }
}

function goEdit() {
  if (!doc.value) return;
  void router.push(`/docs/${doc.value.id}/edit`);
}

async function publish() {
  if (!doc.value || actionBusy.value) return;
  actionBusy.value = true;
  try {
    doc.value = await publishDoc(doc.value.id);
    toast.success('文档已发布');
  } catch (e) {
    toast.error(errorText(e));
  } finally {
    actionBusy.value = false;
  }
}

async function confirmArchive() {
  if (!doc.value || actionBusy.value) return;
  actionBusy.value = true;
  try {
    doc.value = await archiveDoc(doc.value.id, {
      reason: archiveReason.value.trim() || undefined,
    });
    archiveOpen.value = false;
    archiveReason.value = '';
    toast.success('文档已归档');
  } catch (e) {
    toast.error(errorText(e));
  } finally {
    actionBusy.value = false;
  }
}

async function confirmDelete() {
  if (!doc.value || actionBusy.value) return;
  actionBusy.value = true;
  try {
    await deleteDoc(doc.value.id);
    deleteOpen.value = false;
    toast.success('文档已删除');
    void router.replace('/docs');
  } catch (e) {
    toast.error(errorText(e));
  } finally {
    actionBusy.value = false;
  }
}

const canEdit = computed(() => !!doc.value?.canEdit && doc.value.status !== 'archived');
const canPublish = computed(() => !!doc.value?.canPublish && can('docs.publish'));
const canArchive = computed(() => !!doc.value?.canArchive && can('docs.publish'));
const canDelete = computed(() => !!doc.value?.canDelete && can('docs.delete'));
</script>

<template>
  <div class="doc-detail">
    <div v-if="loading" class="doc-loading">
      <BaseSkeleton width="52%" height="26px" />
      <BaseSkeleton width="34%" height="12px" />
      <BaseSkeleton height="220px" rounded="14px" />
    </div>

    <div v-else-if="error" class="card doc-error" role="alert">
      <p>{{ errorText(error) }}</p>
      <div class="doc-error__actions">
        <BaseButton size="sm" @click="load">重试</BaseButton>
        <BaseButton size="sm" variant="ghost" @click="router.push('/docs')">返回知识库</BaseButton>
      </div>
    </div>

    <template v-else-if="doc">
      <header class="page-head doc-head">
        <div class="page-head__text">
          <p class="eyebrow">知识库 · {{ doc.category }}</p>
          <h1 class="page-title">{{ doc.title }}</h1>
          <div class="doc-meta">
            <span class="doc-status" :class="`doc-status--${doc.status}`">{{ statusLabel }}</span>
            <span>{{ doc.author.name }}</span>
            <span v-if="doc.author.dept" class="muted">{{ doc.author.dept }}</span>
            <span class="muted">{{ visibilityLabel }}</span>
            <span class="muted">更新于 {{ relativeTime(doc.updatedAt) }}</span>
            <span class="muted">v{{ doc.version }}</span>
            <span class="muted">{{ formatNumber(doc.viewCount) }} 次阅读</span>
          </div>
        </div>
        <div class="page-head__actions">
          <BaseButton size="sm" variant="ghost" @click="downloadMarkdown">
            <BaseIcon name="upload" :size="15" />
            导出
          </BaseButton>
          <BaseButton size="sm" variant="ghost" @click="openVersions">
            <BaseIcon name="clock" :size="15" />
            版本
          </BaseButton>
          <BaseButton v-if="canEdit" size="sm" @click="goEdit">
            <BaseIcon name="edit" :size="15" />
            编辑
          </BaseButton>
          <BaseButton v-if="canPublish" size="sm" variant="primary" :loading="actionBusy" @click="publish">
            发布
          </BaseButton>
          <BaseButton v-if="canArchive" size="sm" variant="ghost" @click="archiveOpen = true">
            归档
          </BaseButton>
          <BaseButton v-if="canDelete" size="sm" variant="danger" @click="deleteOpen = true">
            <BaseIcon name="trash" :size="15" />
            删除
          </BaseButton>
        </div>
      </header>

      <div class="doc-layout">
        <BaseCard class="doc-body-card">
          <p v-if="doc.summary" class="doc-summary">{{ doc.summary }}</p>
          <RichBody :body="body" />

          <footer class="doc-feedback">
            <p class="doc-feedback__question">这篇文档对你有帮助吗？</p>
            <div class="doc-feedback__actions">
              <button
                type="button"
                class="doc-feedback__btn"
                :class="{ 'is-active': doc.feedback.myHelpful === true }"
                :disabled="feedbackBusy"
                @click="feedback(true)"
              >
                <BaseIcon name="heart" :size="15" />
                有用
                <span class="doc-feedback__count">{{ doc.feedback.helpfulCount }}</span>
              </button>
              <button
                type="button"
                class="doc-feedback__btn"
                :class="{ 'is-active': doc.feedback.myHelpful === false }"
                :disabled="feedbackBusy"
                @click="feedback(false)"
              >
                没用
                <span class="doc-feedback__count">{{ doc.feedback.notHelpfulCount }}</span>
              </button>
            </div>
          </footer>
        </BaseCard>

        <aside class="doc-side">
          <BaseCard pad>
            <h3 class="doc-side__title">文档信息</h3>
            <dl class="doc-side__list">
              <div><dt>分类</dt><dd>{{ doc.category }}</dd></div>
              <div><dt>可见范围</dt><dd>{{ visibilityLabel }}</dd></div>
              <div><dt>作者</dt><dd>{{ doc.author.name }}</dd></div>
              <div v-if="doc.updatedBy"><dt>最近编辑</dt><dd>{{ doc.updatedBy.name }}</dd></div>
              <div><dt>发布于</dt><dd>{{ doc.publishedAt ? formatDate(doc.publishedAt) : '尚未发布' }}</dd></div>
              <div><dt>版本</dt><dd>v{{ doc.version }} · 共 {{ doc.versionsCount }} 版</dd></div>
            </dl>
            <div class="doc-side__actions">
              <BaseButton size="sm" variant="ghost" block @click="openVersions">查看版本记录</BaseButton>
              <BaseButton size="sm" variant="ghost" block @click="downloadMarkdown">下载 Markdown</BaseButton>
            </div>
          </BaseCard>
        </aside>
      </div>
    </template>

    <BaseModal v-model:open="versionsOpen" title="版本记录" size="md" labelled-by="doc-versions-title">
      <div class="doc-versions">
        <div v-if="versionsLoading && versions.length === 0" class="doc-versions__skeleton">
          <BaseSkeleton v-for="i in 4" :key="i" height="38px" rounded="10px" />
        </div>
        <p v-else-if="versionsError" class="doc-versions__error">{{ versionsError }}</p>
        <p v-else-if="versions.length === 0" class="muted">还没有版本记录。</p>
        <ul v-else class="doc-versions__list">
          <li v-for="item in versions" :key="item.version" class="doc-versions__item">
            <div class="doc-versions__main">
              <p class="doc-versions__title">
                v{{ item.version }}
                <BaseChip v-if="item.current" tone="olive">当前</BaseChip>
              </p>
              <p class="doc-versions__meta">
                {{ item.createdBy?.name ?? '未知' }} · {{ relativeTime(item.createdAt) }}
              </p>
            </div>
            <BaseButton
              v-if="!item.current && can('docs.publish')"
              size="sm"
              variant="ghost"
              :loading="actionBusy"
              @click="rollback(item)"
            >
              回滚
            </BaseButton>
          </li>
        </ul>
        <div v-if="versionCursor" class="doc-versions__more">
          <BaseButton size="sm" variant="ghost" :loading="versionsLoading" @click="loadVersions(false)">
            加载更多
          </BaseButton>
        </div>
      </div>
    </BaseModal>

    <BaseModal v-model:open="archiveOpen" title="归档文档" size="sm" labelled-by="doc-archive-title">
      <p class="doc-modal__desc">归档后文档不再出现在知识库列表中，但内容仍会保留。</p>
      <BaseTextarea v-model="archiveReason" label="归档原因（可选）" :rows="3" :maxlength="200" />
      <template #footer>
        <BaseButton variant="ghost" @click="archiveOpen = false">取消</BaseButton>
        <BaseButton variant="primary" :loading="actionBusy" @click="confirmArchive">确认归档</BaseButton>
      </template>
    </BaseModal>

    <BaseModal v-model:open="deleteOpen" title="删除文档" size="sm" labelled-by="doc-delete-title">
      <p class="doc-modal__desc">删除后无法恢复，确定要删除「{{ doc?.title }}」吗？</p>
      <template #footer>
        <BaseButton variant="ghost" @click="deleteOpen = false">取消</BaseButton>
        <BaseButton variant="danger" :loading="actionBusy" @click="confirmDelete">删除</BaseButton>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.doc-loading {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-top: 8px;
}

.doc-head {
  align-items: flex-start;
}

.doc-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 10px;
  font-size: 12.5px;
  color: var(--ink-2);
}

.doc-status {
  display: inline-flex;
  align-items: center;
  height: 21px;
  padding: 0 9px;
  border-radius: 999px;
  font-size: 11px;
}

.doc-status--published {
  background: var(--olive-soft);
  color: var(--ok-text);
}

.doc-status--draft {
  background: var(--gold-soft);
  color: var(--warn-text);
}

.doc-status--archived {
  background: var(--sand);
  color: var(--ink-3);
}

.doc-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 268px;
  gap: 18px;
  align-items: start;
}

.doc-body-card {
  padding: 30px 34px;
}

.doc-summary {
  margin-bottom: 18px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--line);
  font-size: 14px;
  color: var(--ink-2);
  line-height: 1.75;
}

.doc-feedback {
  margin-top: 34px;
  padding-top: 20px;
  border-top: 1px solid var(--line);
}

.doc-feedback__question {
  font-size: 13px;
  color: var(--ink-2);
}

.doc-feedback__actions {
  display: flex;
  gap: 10px;
  margin-top: 12px;
}

.doc-feedback__btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 34px;
  padding: 0 15px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--ink-2);
  font-size: 12.5px;
}

.doc-feedback__btn:hover {
  border-color: var(--sand-3);
  color: var(--ink);
}

.doc-feedback__btn.is-active {
  background: var(--sand);
  border-color: var(--sand-3);
  color: var(--ink);
}

.doc-feedback__count {
  font-size: 11px;
  color: var(--ink-3);
}

.doc-side {
  position: sticky;
  top: 18px;
}

.doc-side__title {
  font-family: var(--serif);
  font-size: 15px;
  font-weight: 600;
  color: var(--ink);
  margin-bottom: 14px;
}

.doc-side__list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.doc-side__list > div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 12.5px;
}

.doc-side__list dt {
  color: var(--ink-3);
  flex: 0 0 auto;
}

.doc-side__list dd {
  color: var(--ink-2);
  text-align: right;
  min-width: 0;
}

.doc-side__actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
}

.doc-versions__skeleton {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.doc-versions__error {
  color: var(--bad-text);
  font-size: 13px;
}

.doc-versions__list {
  display: flex;
  flex-direction: column;
}

.doc-versions__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 2px;
  border-bottom: 1px solid var(--line);
}

.doc-versions__item:last-child {
  border-bottom: 0;
}

.doc-versions__title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13.5px;
  font-weight: 500;
  color: var(--ink);
}

.doc-versions__meta {
  margin-top: 3px;
  font-size: 11.5px;
  color: var(--ink-3);
}

.doc-versions__more {
  display: flex;
  justify-content: center;
  padding-top: 12px;
}

.doc-modal__desc {
  margin-bottom: 14px;
  font-size: 13px;
  color: var(--ink-2);
  line-height: 1.7;
}

.doc-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 20px;
  color: var(--bad-text);
}

.doc-error__actions {
  display: flex;
  gap: 8px;
}

@media (max-width: 980px) {
  .doc-layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .doc-side {
    position: static;
  }
}

@media (max-width: 700px) {
  .doc-body-card {
    padding: 22px 18px;
  }
}
</style>
