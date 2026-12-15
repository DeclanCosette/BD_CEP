<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useSessionStore } from '@/stores/session';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import { relativeTime, formatDateTime } from '@/lib/date';
import { formatNumber } from '@/lib/format';
import { ApiError } from '@/api/client';
import BaseAvatar from '@/components/base/BaseAvatar.vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseChip from '@/components/base/BaseChip.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import RichBody from '@/components/base/RichBody.vue';
import {
  BOARD_LABELS,
  createComment,
  deleteComment,
  deletePost,
  getPost,
  listComments,
  pinPost,
  setLike,
  type CommentListResponse,
  type ForumComment,
  type ForumPostDetail,
} from '../api';

interface FlatComment {
  comment: ForumComment;
  depth: number;
}

const route = useRoute();
const router = useRouter();
const session = useSessionStore();
const { can } = usePermission();
const toast = useToast();

const postId = computed(() => String(route.params.id ?? ''));
const post = ref<ForumPostDetail | null>(null);
const loading = ref(true);
const error = ref('');
const notFound = ref(false);

const comments = ref<ForumComment[]>([]);
const commentsLoading = ref(false);
const commentsError = ref('');
const commentsCursor = ref<string | null>(null);
const commentsLoadingMore = ref(false);

const liking = ref(false);
const replyBody = ref('');
const replyParentId = ref<string | null>(null);
const replyError = ref('');
const submittingReply = ref(false);

const deletingCommentId = ref<string | null>(null);

const canComment = computed(
  () => can('forum.comment.create') && post.value?.status === 'published',
);

/** 平铺评论：一级评论后紧跟其子回复；子回复缩进一级。 */
const flatComments = computed<FlatComment[]>(() => {
  const items = comments.value;
  const roots = items.filter((item) => !item.parentId);
  const childrenByParent = new Map<string, ForumComment[]>();
  for (const item of items) {
    if (!item.parentId) continue;
    const list = childrenByParent.get(item.parentId) ?? [];
    list.push(item);
    childrenByParent.set(item.parentId, list);
  }
  const result: FlatComment[] = [];
  const seen = new Set<string>();
  for (const root of roots) {
    result.push({ comment: root, depth: 0 });
    seen.add(root.id);
    for (const child of childrenByParent.get(root.id) ?? []) {
      result.push({ comment: child, depth: 1 });
      seen.add(child.id);
    }
  }
  for (const item of items) {
    if (!seen.has(item.id)) result.push({ comment: item, depth: 1 });
  }
  return result;
});

function goBack() {
  if (window.history.length > 1) router.back();
  else void router.push('/forum');
}

async function loadPost() {
  loading.value = true;
  error.value = '';
  notFound.value = false;
  try {
    post.value = await getPost(postId.value);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound.value = true;
    else error.value = e instanceof ApiError ? e.message : '加载失败，请稍后重试';
  } finally {
    loading.value = false;
  }
}

async function loadComments(reset = true) {
  if (!post.value) return;
  if (reset) {
    commentsLoading.value = true;
    commentsCursor.value = null;
    commentsError.value = '';
  } else {
    commentsLoadingMore.value = true;
  }
  try {
    const page: CommentListResponse = await listComments(postId.value, commentsCursor.value ?? undefined, 50);
    comments.value = reset ? page.items : [...comments.value, ...page.items];
    commentsCursor.value = page.nextCursor;
  } catch (e) {
    commentsError.value = e instanceof ApiError ? e.message : '评论加载失败';
  } finally {
    commentsLoading.value = false;
    commentsLoadingMore.value = false;
  }
}

async function refresh() {
  await loadPost();
  await loadComments(true);
}

async function toggleLike() {
  if (!post.value || liking.value) return;
  liking.value = true;
  const target = !post.value.likedByMe;
  try {
    const result = await setLike(post.value.id, target);
    post.value.likedByMe = result.liked;
    post.value.likeCount = result.likeCount;
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '操作失败，请稍后重试');
  } finally {
    liking.value = false;
  }
}

function startReply(target?: ForumComment) {
  if (!canComment.value) return;
  if (target) {
    replyParentId.value = target.parentId ?? target.id;
    replyBody.value = `@${target.author.name} `;
  } else {
    replyParentId.value = null;
    replyBody.value = '';
  }
  replyError.value = '';
  document.getElementById('forum-reply-box')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  document.getElementById('forum-reply-input')?.focus();
}

async function submitReply() {
  if (!post.value) return;
  const body = replyBody.value.trim();
  replyError.value = '';
  if (!body) {
    replyError.value = '说点什么再发送吧';
    return;
  }
  if (body.length > 500) {
    replyError.value = '回复不能超过 500 字';
    return;
  }
  submittingReply.value = true;
  try {
    const created = await createComment(post.value.id, { body, parentId: replyParentId.value });
    comments.value = [...comments.value, created];
    post.value.commentCount = created.commentCount;
    replyBody.value = '';
    replyParentId.value = null;
    toast.success('回复已发送');
  } catch (e) {
    replyError.value = e instanceof ApiError ? e.message : '发送失败，请重试';
  } finally {
    submittingReply.value = false;
  }
}

async function removePost() {
  if (!post.value) return;
  if (!window.confirm('删除后不可恢复，确定删除？')) return;
  try {
    await deletePost(post.value.id);
    toast.success('帖子已删除');
    void router.replace('/forum');
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '删除失败，请稍后重试');
  }
}

async function removeComment(comment: ForumComment) {
  if (!window.confirm('确定删除这条回复吗？')) return;
  deletingCommentId.value = comment.id;
  try {
    await deleteComment(comment.id);
    if (comment.deleted) {
      comments.value = comments.value.filter((item) => item.id !== comment.id);
    } else {
      comment.deleted = true;
      comment.body = '';
    }
    if (post.value) post.value.commentCount = Math.max(0, post.value.commentCount - 1);
    toast.success('回复已删除');
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '删除失败，请稍后重试');
  } finally {
    deletingCommentId.value = null;
  }
}

function canDeleteComment(comment: ForumComment): boolean {
  if (comment.deleted) return false;
  return comment.author.id === session.user?.id || can('forum.post.moderate');
}

async function togglePin() {
  if (!post.value) return;
  try {
    const result = await pinPost(post.value.id, !post.value.pinned);
    post.value.pinned = result.pinned;
    toast.success(result.pinned ? '已置顶' : '已取消置顶');
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '操作失败，请稍后重试');
  }
}

onMounted(refresh);

watch(postId, () => {
  comments.value = [];
  replyBody.value = '';
  replyParentId.value = null;
  void refresh();
});
</script>

<template>
  <div class="forum-detail">
    <button type="button" class="forum-back" @click="goBack">
      <BaseIcon name="arrowLeft" :size="15" />
      返回论坛
    </button>

    <div v-if="loading" class="card card--pad forum-skeleton">
      <BaseSkeleton width="46%" height="26px" />
      <BaseSkeleton width="100%" height="14px" :count="5" />
    </div>

    <div v-else-if="notFound" class="card">
      <BaseEmpty title="找不到这个帖子" desc="它可能已被删除，或你没有查看权限。" icon="forum">
        <BaseButton variant="ghost" size="sm" style="margin-top: 6px" @click="router.push('/forum')">
          返回论坛
        </BaseButton>
      </BaseEmpty>
    </div>

    <div v-else-if="error" class="card forum-error" role="alert">
      <p>{{ error }}</p>
      <BaseButton size="sm" @click="refresh">重试</BaseButton>
    </div>

    <template v-else-if="post">
      <article class="forum-article">
        <div v-if="post.status === 'rejected' && post.rejectReason" class="forum-reject">
          驳回理由：{{ post.rejectReason }}
        </div>

        <div class="forum-article__tags">
          <BaseChip tone="accent">{{ BOARD_LABELS[post.board] }}</BaseChip>
          <BaseChip v-for="tag in post.tags" :key="tag">{{ tag }}</BaseChip>
          <span v-if="post.pinned" class="forum-pill forum-pill--gold">置顶</span>
          <span v-else-if="post.status === 'pending'" class="forum-pill forum-pill--gold">待审核</span>
          <span v-else-if="post.status === 'draft'" class="forum-pill">草稿</span>
        </div>

        <h1 class="forum-article__title">{{ post.title }}</h1>

        <div class="forum-article__meta">
          <BaseAvatar :name="post.author.name" :src="post.author.avatarUrl" size="md" />
          <div class="forum-article__byline">
            <p class="forum-article__author">
              {{ post.author.name }}
              <span v-if="post.author.dept" class="muted">· {{ post.author.dept }}</span>
            </p>
            <p class="forum-article__time">
              {{ relativeTime(post.publishedAt ?? post.createdAt) }}
              <span v-if="post.editedAt" class="muted"> · 编辑于 {{ formatDateTime(post.editedAt) }}</span>
            </p>
          </div>
          <div class="forum-article__actions">
            <BaseButton
              v-if="post.canEdit"
              size="sm"
              variant="ghost"
              @click="router.push(`/forum/${post.id}/edit`)"
            >
              编辑
            </BaseButton>
            <BaseButton v-if="can('forum.post.moderate')" size="sm" variant="ghost" @click="togglePin">
              {{ post.pinned ? '取消置顶' : '置顶' }}
            </BaseButton>
            <BaseButton v-if="post.canDelete" size="sm" variant="danger" @click="removePost">删除</BaseButton>
          </div>
        </div>

        <div class="forum-article__body">
          <RichBody :body="post.body" />
        </div>

        <div class="forum-article__foot">
          <button
            type="button"
            class="forum-action"
            :class="{ 'is-liked': post.likedByMe }"
            :aria-pressed="post.likedByMe"
            :disabled="liking"
            @click="toggleLike"
          >
            <BaseIcon name="heart" :size="16" />
            点赞 {{ formatNumber(post.likeCount) }}
          </button>
          <span class="forum-action forum-action--static">
            <BaseIcon name="message" :size="16" />
            回复 {{ formatNumber(post.commentCount) }}
          </span>
        </div>
      </article>

      <section class="forum-comments">
        <h2 class="forum-comments__title">{{ post.commentCount }} 条回复</h2>

        <div v-if="commentsLoading" class="forum-comment-skeleton">
          <BaseSkeleton width="100%" height="72px" :count="3" rounded="12px" />
        </div>

        <div v-else-if="commentsError" class="card forum-error" role="alert">
          <p>{{ commentsError }}</p>
          <BaseButton size="sm" @click="loadComments(true)">重试</BaseButton>
        </div>

        <BaseEmpty v-else-if="flatComments.length === 0" title="还没有人回复，来说第一句" icon="message" />

        <div v-else class="forum-comment-list">
          <div
            v-for="{ comment, depth } in flatComments"
            :id="`comment-${comment.id}`"
            :key="comment.id"
            class="forum-comment"
            :class="{ 'forum-comment--child': depth > 0 }"
          >
            <BaseAvatar :name="comment.author.name" :src="comment.author.avatarUrl" size="sm" />
            <div class="forum-comment__main">
              <div class="forum-comment__head">
                <span class="forum-comment__author">{{ comment.author.name }}</span>
                <span v-if="comment.author.dept" class="muted">{{ comment.author.dept }}</span>
                <span class="muted">{{ relativeTime(comment.createdAt) }}</span>
              </div>
              <p v-if="comment.deleted" class="forum-comment__deleted">该评论已删除</p>
              <p v-else class="forum-comment__body">{{ comment.body }}</p>
              <div class="forum-comment__foot">
                <button
                  v-if="canComment && !comment.deleted && depth === 0"
                  type="button"
                  class="forum-comment__link"
                  @click="startReply(comment)"
                >
                  回复
                </button>
                <button
                  v-if="canDeleteComment(comment)"
                  type="button"
                  class="forum-comment__link forum-comment__link--danger"
                  :disabled="deletingCommentId === comment.id"
                  @click="removeComment(comment)"
                >
                  删除
                </button>
              </div>
            </div>
          </div>

          <div v-if="commentsCursor" class="forum-more">
            <BaseButton variant="ghost" :loading="commentsLoadingMore" @click="loadComments(false)">
              查看更多回复
            </BaseButton>
          </div>
        </div>

        <div id="forum-reply-box" class="forum-reply">
          <div class="forum-reply__head">
            <BaseAvatar :name="session.user?.name ?? '我'" :src="session.user?.avatarUrl" size="sm" />
            <span class="forum-reply__identity">
              {{ session.user?.name ?? '当前用户' }}
              <span v-if="replyParentId" class="muted">· 回复中</span>
            </span>
          </div>
          <BaseTextarea
            v-if="canComment"
            id="forum-reply-input"
            v-model="replyBody"
            :rows="3"
            :maxlength="500"
            :error="replyError"
            placeholder="友善地说出你的想法，@ 同事名字可以提醒对方…"
          />
          <p v-else class="forum-reply__readonly">当前账号无评论权限，或帖子暂不可评论。</p>
          <div v-if="canComment" class="forum-reply__foot">
            <button
              v-if="replyParentId"
              type="button"
              class="forum-comment__link"
              @click="startReply()"
            >
              取消回复
            </button>
            <span v-else class="forum-reply__hint">回复会通知作者，请保持温和。</span>
            <BaseButton variant="primary" :loading="submittingReply" @click="submitReply">发送</BaseButton>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.forum-back {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-bottom: 16px;
  font-size: 13px;
  color: var(--ink-3);
}

.forum-back:hover {
  color: var(--accent-d);
}

.forum-article {
  max-width: 860px;
  margin: 0 auto;
  padding: 34px 40px 30px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 18px;
  box-shadow: var(--sh-1);
}

.forum-reject {
  margin-bottom: 16px;
  padding: 10px 14px;
  border-radius: 12px;
  background: #FBE7E1;
  color: #A8391F;
  font-size: 12.5px;
  line-height: 1.65;
}

.forum-article__tags {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.forum-pill {
  height: 22px;
  display: inline-flex;
  align-items: center;
  padding: 0 8px;
  border-radius: 999px;
  background: var(--sand);
  color: var(--ink-3);
  font-size: 11px;
}

.forum-pill--gold {
  background: var(--gold-soft);
  color: var(--warn-text);
}

.forum-article__title {
  font-family: var(--serif);
  font-size: 26px;
  font-weight: 600;
  line-height: 1.45;
  color: var(--ink);
}

.forum-article__meta {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 16px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line);
}

.forum-article__byline {
  min-width: 0;
}

.forum-article__author {
  font-size: 13.5px;
  color: var(--ink);
}

.forum-article__time {
  margin-top: 2px;
  font-size: 12px;
  color: var(--ink-3);
}

.forum-article__actions {
  margin-left: auto;
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.forum-article__body {
  margin-top: 20px;
  font-size: 14.5px;
  line-height: 1.95;
  color: #3B342C;
  overflow-wrap: anywhere;
}

.forum-article__foot {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 26px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
}

.forum-action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border-radius: 9px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--ink-2);
  font-size: 12.5px;
}

.forum-action:hover {
  border-color: #E0CDB9;
}

.forum-action.is-liked {
  background: var(--accent-soft);
  border-color: #F0D5C4;
  color: var(--accent-d);
}

.forum-action--static {
  cursor: default;
  border-color: transparent;
  background: transparent;
}

.forum-comments {
  max-width: 860px;
  margin: 26px auto 0;
}

.forum-comments__title {
  font-size: 18px;
  margin-bottom: 12px;
}

.forum-comment-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.forum-comment {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.forum-comment--child {
  margin-left: 44px;
}

.forum-comment__main {
  flex: 1;
  min-width: 0;
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--card);
}

.forum-comment--child .forum-comment__main {
  background: var(--sand);
  border-color: transparent;
}

.forum-comment__head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--ink-3);
}

.forum-comment__author {
  font-size: 13px;
  color: var(--ink);
}

.forum-comment__body {
  margin-top: 6px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--ink-2);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.forum-comment__deleted {
  margin-top: 6px;
  font-size: 13px;
  color: var(--ink-3);
  font-style: italic;
}

.forum-comment__foot {
  display: flex;
  gap: 12px;
  margin-top: 8px;
}

.forum-comment__link {
  font-size: 12px;
  color: var(--ink-3);
}

.forum-comment__link:hover {
  color: var(--accent-d);
}

.forum-comment__link--danger:hover {
  color: var(--bad-text);
}

.forum-reply {
  margin-top: 18px;
  padding: 20px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r);
}

.forum-reply__head {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-bottom: 10px;
}

.forum-reply__identity {
  font-size: 13px;
  color: var(--ink-2);
}

.forum-reply__readonly {
  font-size: 13px;
  color: var(--ink-3);
}

.forum-reply__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 10px;
}

.forum-reply__hint {
  font-size: 12px;
  color: var(--ink-3);
}

.forum-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 20px;
  color: var(--bad-text);
}

.forum-skeleton {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 860px;
  margin: 0 auto;
}

.forum-comment-skeleton {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.forum-more {
  display: flex;
  justify-content: center;
  padding: 8px 0;
}

@media (max-width: 700px) {
  .forum-article {
    padding: 24px 22px;
  }

  .forum-article__title {
    font-size: 22px;
  }

  .forum-article__meta {
    flex-wrap: wrap;
  }

  .forum-article__actions {
    margin-left: 0;
    width: 100%;
  }

  .forum-comment--child {
    margin-left: 16px;
  }
}
</style>
