<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import RichBody from '@/components/base/RichBody.vue';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import { ApiError } from '@/api/client';
import { useDraftStore } from '@/stores/draft';
import {
  CATEGORY_NAME,
  createPreviewToken,
  createShare,
  fetchNewsDetail,
  reportView,
  revokeShareLink,
  setLike,
  type NewsDetail,
  type NewsSummary,
  type NewsShareExternalResponse,
  type NewsShareLinkResponse,
} from '../api';
import { newsDate, newsDateTime, placeholderStyle } from '../display';

const route = useRoute();
const router = useRouter();
const toast = useToast();
const { can } = usePermission();
const draft = useDraftStore();

const news = ref<NewsDetail | null>(null);
const related = ref<NewsSummary[]>([]);
const loading = ref(true);
const error = ref('');
const notFound = ref(false);
const liking = ref(false);
const likeBusy = ref(false);
const viewReported = ref(false);
const shareOpen = ref(false);
const shareLoading = ref(false);
const shareLink = ref<NewsShareLinkResponse | null>(null);
const externalLink = ref<NewsShareExternalResponse | null>(null);
const externalDays = ref(7);
const revoking = ref(false);

const newsId = computed(() => String(route.params.id ?? ''));
const previewToken = computed(() => (typeof route.query.previewToken === 'string' ? route.query.previewToken : undefined));
const canManage = computed(() => can('news.manage'));
const canExternal = computed(() => can('news.manage') && news.value?.category !== 'notice');
const bodyEl = ref<HTMLElement | null>(null);
let observer: IntersectionObserver | null = null;
let viewTimer: number | null = null;

async function load(): Promise<void> {
  loading.value = true;
  error.value = '';
  notFound.value = false;
  viewReported.value = false;
  try {
    const data = await fetchNewsDetail(newsId.value, previewToken.value);
    news.value = data.news;
    related.value = data.related ?? [];
    await nextTick();
    setupObserver();
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound.value = true;
    else error.value = e instanceof ApiError ? e.message : '文章加载失败，请稍后重试';
  } finally {
    loading.value = false;
  }
}

function setupObserver(): void {
  observer?.disconnect();
  if (!bodyEl.value || previewToken.value) return;
  observer = new IntersectionObserver(
    (entries) => {
      const entry = entries[0];
      if (!entry?.isIntersecting) {
        if (viewTimer) window.clearTimeout(viewTimer);
        return;
      }
      if (viewReported.value || viewTimer) return;
      viewTimer = window.setTimeout(() => {
        viewTimer = null;
        if (viewReported.value) return;
        viewReported.value = true;
        void reportView(newsId.value)
          .then((res) => {
            if (news.value) news.value.viewCount = res.viewCount;
          })
          .catch(() => undefined);
      }, 1000);
    },
    { threshold: 0.5 },
  );
  observer.observe(bodyEl.value);
}

async function toggleLike(): Promise<void> {
  if (!news.value || likeBusy.value) return;
  likeBusy.value = true;
  liking.value = true;
  const target = !news.value.likedByMe;
  const before = { liked: news.value.likedByMe, count: news.value.likeCount ?? 0 };
  news.value.likedByMe = target;
  news.value.likeCount = before.count + (target ? 1 : -1);
  try {
    const res = await setLike(newsId.value, target);
    if (news.value) {
      news.value.likedByMe = res.liked;
      news.value.likeCount = res.likeCount;
    }
    toast.success(res.liked ? '已标记有用' : '已取消');
  } catch (e) {
    if (news.value) {
      news.value.likedByMe = before.liked;
      news.value.likeCount = before.count;
    }
    if (e instanceof ApiError && e.status === 429) toast.warn('操作有点快，稍后再试');
    else if (e instanceof ApiError && e.status === 404) toast.error('内容已下架');
    else toast.error('操作失败，请稍后重试');
  } finally {
    liking.value = false;
    window.setTimeout(() => (likeBusy.value = false), 300);
  }
}

async function copy(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast.success('链接已复制');
  } catch {
    toast.warn('复制失败，请手动选择链接');
  }
}

async function openShare(): Promise<void> {
  shareOpen.value = true;
  if (shareLink.value) return;
  shareLoading.value = true;
  try {
    const res = (await createShare(newsId.value, 'link')) as NewsShareLinkResponse;
    shareLink.value = res;
  } catch {
    shareLink.value = null;
  } finally {
    shareLoading.value = false;
  }
}

async function makeExternal(): Promise<void> {
  shareLoading.value = true;
  try {
    const res = (await createShare(newsId.value, 'external', externalDays.value)) as NewsShareExternalResponse;
    externalLink.value = res;
    await copy(res.shareUrl);
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '分享失败，请稍后重试');
  } finally {
    shareLoading.value = false;
  }
}

async function revokeExternal(): Promise<void> {
  if (!externalLink.value) return;
  revoking.value = true;
  try {
    await revokeShareLink(newsId.value, externalLink.value.shareId);
    externalLink.value = null;
    toast.success('外部分享链接已撤销');
  } catch {
    toast.error('撤销失败，请稍后重试');
  } finally {
    revoking.value = false;
  }
}

function shareToForum(): void {
  const link = shareLink.value?.shareUrl ?? window.location.href;
  const title = news.value?.title ?? '';
  const summary = news.value?.summary ?? '';
  draft.save('forum-share', { title: `分享 | ${title}`, body: `${summary}\n${link}` });
  toast.success('已生成分享草稿，可到论坛粘贴');
  shareOpen.value = false;
}

function goBack(): void {
  if (window.history.length > 1) router.back();
  else void router.push('/news');
}

function openRelated(id: string): void {
  void router.push(`/news/${id}`);
}

function openPreview(): void {
  void createPreview();
}

async function createPreview(): Promise<void> {
  try {
    const res = await createPreviewToken(newsId.value);
    window.open(res.previewUrl, '_blank', 'noopener');
  } catch {
    toast.error('预览链接生成失败');
  }
}

watch(newsId, () => void load());

onMounted(() => void load());

onBeforeUnmount(() => {
  observer?.disconnect();
  if (viewTimer) window.clearTimeout(viewTimer);
});
</script>

<template>
  <div class="news-detail">
    <button type="button" class="back" @click="goBack">
      <BaseIcon name="arrowLeft" :size="15" />返回新闻动态
    </button>

    <div v-if="loading" class="article card">
      <div class="stack">
        <BaseSkeleton width="32%" height="20px" />
        <BaseSkeleton width="86%" height="32px" />
        <BaseSkeleton width="46%" height="14px" />
        <BaseSkeleton width="100%" height="240px" rounded="12px" />
        <BaseSkeleton width="100%" height="16px" :count="4" />
      </div>
    </div>

    <div v-else-if="notFound" class="card card--pad">
      <BaseEmpty title="找不到这篇内容" desc="它可能已被删除，或还没有发布。" icon="news">
        <BaseButton size="sm" style="margin-top: 10px" @click="goBack">返回列表</BaseButton>
      </BaseEmpty>
    </div>

    <div v-else-if="error" class="card card--pad">
      <BaseEmpty title="文章没有加载出来" :desc="error" icon="refresh">
        <BaseButton size="sm" style="margin-top: 10px" @click="load">重新加载</BaseButton>
      </BaseEmpty>
    </div>

    <template v-else-if="news">
      <article class="article">
        <header class="article-head">
          <div class="article-tags">
            <span class="tag">{{ CATEGORY_NAME[news.category] ?? news.category }}</span>
            <span v-for="tag in news.tags" :key="tag" class="tag tag--plain">{{ tag }}</span>
          </div>
          <h1 class="article__title">{{ news.title }}</h1>
          <div class="article-meta">
            <span class="avatar">{{ news.author.name.slice(-2) }}</span>
            <span class="article-meta__text">
              <b>{{ news.author.name }}</b>
              <i>
                <template v-if="news.author.dept">{{ news.author.dept }} · </template>
                {{ newsDateTime(news.publishedAt) }} · {{ news.viewCount ?? 0 }} 次阅读
              </i>
            </span>
            <span v-if="canManage" class="article-meta__actions">
              <router-link class="btn btn--ghost btn--sm" :to="`/news/${news.id}/edit`">
                <BaseIcon name="edit" :size="14" />编辑
              </router-link>
              <BaseButton size="sm" variant="ghost" @click="openPreview">
                <BaseIcon name="eye" :size="14" />预览
              </BaseButton>
            </span>
          </div>
        </header>

        <div v-if="news.coverUrl" class="article-cover">
          <img :src="news.coverUrl" :alt="news.title" />
        </div>
        <div v-else class="article-cover article-cover--empty" :style="placeholderStyle(news.id + news.title)" />

        <div ref="bodyEl" class="article-body">
          <RichBody :body="news.body" />
        </div>

        <div class="article-foot">
          <BaseButton
            :variant="news.likedByMe ? 'primary' : 'ghost'"
            :loading="liking"
            :aria-pressed="news.likedByMe"
            @click="toggleLike"
          >
            <BaseIcon name="heart" :size="16" />
            {{ news.likedByMe ? '已赞' : '有用' }} {{ news.likeCount ?? 0 }}
          </BaseButton>
          <BaseButton variant="ghost" @click="openShare">
            <BaseIcon name="send" :size="16" />分享
          </BaseButton>
        </div>
      </article>

      <template v-if="related.length">
        <div class="sec"><h2>相关阅读</h2></div>
        <div class="grid grid--2">
          <article
            v-for="item in related"
            :key="item.id"
            class="card related"
            role="link"
            tabindex="0"
            @click="openRelated(item.id)"
            @keydown.enter="openRelated(item.id)"
          >
            <div class="related__thumb" :style="item.coverUrl ? undefined : placeholderStyle(item.id + item.title)">
              <img v-if="item.coverUrl" :src="item.coverUrl" :alt="item.title" loading="lazy" />
            </div>
            <div class="related__body">
              <strong>{{ item.title }}</strong>
              <span class="muted">{{ newsDate(item.publishedAt) }}</span>
            </div>
          </article>
        </div>
      </template>
    </template>

    <BaseModal v-model:open="shareOpen" title="分享这篇新闻" size="sm">
      <div class="stack">
        <div v-if="shareLoading && !shareLink" class="muted">正在生成分享链接…</div>
        <template v-else>
          <label class="field">
            <span class="field__label">站内链接</span>
            <input class="input" readonly :value="shareLink?.shareUrl ?? ''" @focus="($event.target as HTMLInputElement).select()" />
          </label>
          <div class="row row--wrap">
            <BaseButton size="sm" @click="shareLink && copy(shareLink.shareUrl)">
              <BaseIcon name="copy" :size="14" />复制链接
            </BaseButton>
            <BaseButton size="sm" variant="ghost" @click="shareToForum">
              <BaseIcon name="forum" :size="14" />分享到论坛
            </BaseButton>
          </div>

          <div v-if="canManage" class="share-external">
            <p class="field__label">外部分享（免登录、可撤销）</p>
            <p v-if="!canExternal" class="field__hint">该分类不可外部分享。</p>
            <template v-else>
              <div class="row">
                <select v-model.number="externalDays" class="select" style="max-width: 120px">
                  <option :value="1">1 天</option>
                  <option :value="7">7 天</option>
                  <option :value="30">30 天</option>
                </select>
                <BaseButton size="sm" :loading="shareLoading" @click="makeExternal">生成外链</BaseButton>
              </div>
              <div v-if="externalLink" class="external-link">
                <input class="input" readonly :value="externalLink.shareUrl" />
                <p class="field__hint">到期时间：{{ newsDateTime(externalLink.expiresAt) }}</p>
                <BaseButton size="sm" variant="danger" :loading="revoking" @click="revokeExternal">撤销链接</BaseButton>
              </div>
            </template>
          </div>
        </template>
      </div>
      <template #footer="{ close }">
        <BaseButton variant="ghost" @click="close">关闭</BaseButton>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.back {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12.5px;
  color: var(--ink-3);
  margin-bottom: 14px;
}

.back:hover {
  color: var(--accent);
}

.article {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 18px;
  padding: 34px 40px 30px;
  max-width: 860px;
  margin: 0 auto;
  box-shadow: var(--sh-1);
}

.article-head {
  margin-bottom: 20px;
}

.article-tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 10px;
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

.tag--plain {
  background: transparent;
  border: 1px solid var(--line);
  color: var(--ink-3);
}

.article__title {
  font-family: var(--serif);
  font-size: 28px;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 0.01em;
}

.article-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 14px;
  flex-wrap: wrap;
}

.avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--accent-soft);
  color: var(--accent-d);
  font-family: var(--serif);
  font-size: 12px;
  flex: 0 0 auto;
}

.article-meta__text {
  display: flex;
  flex-direction: column;
  line-height: 1.4;
}

.article-meta__text b {
  font-size: 12.5px;
  font-weight: 500;
}

.article-meta__text i {
  font-style: normal;
  font-size: 11.5px;
  color: var(--ink-3);
}

.article-meta__actions {
  margin-left: auto;
  display: flex;
  gap: 8px;
}

.article-cover {
  border-radius: 12px;
  overflow: hidden;
  aspect-ratio: 21 / 9;
  margin: 4px 0 22px;
  background: var(--sand);
}

.article-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.article-cover--empty {
  min-height: 200px;
}

.article-body {
  color: #3b342c;
}

.article-body :deep(.prose) {
  font-size: 14.5px;
  line-height: 1.95;
  color: #3b342c;
  letter-spacing: 0.01em;
}

.article-body :deep(.prose p) {
  margin-bottom: 16px;
}

.article-body :deep(.prose h2) {
  font-family: var(--serif);
  font-size: 20px;
  font-weight: 600;
  line-height: 1.5;
  margin: 28px 0 12px;
}

.article-body :deep(.prose h3) {
  font-size: 16px;
  font-weight: 600;
  line-height: 1.5;
  margin: 22px 0 8px;
}

.article-body :deep(.prose ul),
.article-body :deep(.prose ol) {
  margin: 0 0 16px;
  padding-left: 22px;
}

.article-body :deep(.prose li) {
  font-size: 14.5px;
  line-height: 1.95;
  color: #3b342c;
  margin-bottom: 6px;
}

.article-body :deep(.prose blockquote) {
  font-size: 13px;
  color: var(--ink-2);
  background: var(--bg);
  border-radius: 10px;
  padding: 12px 14px;
  line-height: 1.7;
  margin: 0 0 16px;
  border-left: 0;
}

.article-body :deep(.prose figure) {
  margin: 8px 0 18px;
}

.article-body :deep(.prose figure img) {
  width: 100%;
  border-radius: 12px;
}

.article-body :deep(.prose a) {
  color: var(--accent-d);
  text-decoration: none;
}

.article-body :deep(.prose a:hover) {
  text-decoration: underline;
}

.article-foot {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 26px;
  padding-top: 20px;
  border-top: 1px solid var(--line-soft);
  flex-wrap: wrap;
}

.sec {
  display: flex;
  align-items: center;
  gap: 12px;
  max-width: 860px;
  margin: 26px auto 12px;
}

.sec h2 {
  font-size: 16px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 8px;
}

.sec h2::before {
  content: '';
  width: 3px;
  height: 14px;
  border-radius: 2px;
  background: var(--accent);
}

.grid {
  max-width: 860px;
  margin: 0 auto;
}

.related {
  display: flex;
  gap: 12px;
  padding: 12px;
  border-radius: 12px;
  cursor: pointer;
  align-items: center;
  transition: box-shadow 0.18s ease, transform 0.18s ease;
}

.related:hover {
  box-shadow: var(--sh-2);
  transform: translateY(-2px);
}

.related__thumb {
  width: 84px;
  height: 64px;
  border-radius: 10px;
  overflow: hidden;
  background: var(--sand);
  flex: 0 0 auto;
}

.related__thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.related__body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.related__body strong {
  font-size: 14px;
  font-weight: 500;
  line-height: 1.5;
}

.related__body span {
  font-size: 11.5px;
}

.share-external {
  margin-top: 6px;
  padding-top: 14px;
  border-top: 1px solid var(--line-soft);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.external-link {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

@media (max-width: 980px) {
  .article {
    padding: 24px 22px;
  }

  .article__title {
    font-size: 22px;
  }
}

@media (max-width: 700px) {
  .article {
    border-radius: 14px;
  }

  .article-cover {
    aspect-ratio: 16 / 9;
  }

  .grid--2 {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
