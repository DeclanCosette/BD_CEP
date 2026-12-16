<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import BaseAvatar from '@/components/base/BaseAvatar.vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseChip from '@/components/base/BaseChip.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import { useSessionStore } from '@/stores/session';
import { useToast } from '@/composables/useToast';
import { usePermission } from '@/composables/usePermission';
import { useInfiniteList } from '@/composables/useInfinite';
import { ApiError } from '@/api/client';
import { relativeTime } from '@/lib/date';
import {
  deleteKbar,
  deletePost,
  fetchKbar,
  fetchMembers,
  fetchPosts,
  joinKbar,
  leaveKbar,
  likePost,
  patchMember,
  patchPostStatus,
  pinPost,
  createPost,
} from '../api';
import type { KbarDetail, KbarMember, KbarPost } from '../types';

const route = useRoute();
const router = useRouter();
const toast = useToast();
const session = useSessionStore();
const permission = usePermission();

const canDeleteKbar = computed(
  () =>
    permission.can('kbars.moderate') &&
    (session.user?.role === 'admin' || session.user?.role === 'reviewer'),
);

const kbarId = computed(() => String(route.params.id ?? ''));
const detail = ref<KbarDetail | null>(null);
const loading = ref(true);
const loadError = ref('');
const joining = ref(false);
const showLeaveConfirm = ref(false);
const deleteOpen = ref(false);
const deleting = ref(false);

const postFetcher = (cursor?: string) =>
  fetchPosts(kbarId.value, { status: 'published', cursor, limit: 20 });
const posts = useInfiniteList<KbarPost>(postFetcher, { immediate: false });

const memberFetcher = (cursor?: string) => fetchMembers(kbarId.value, { cursor, limit: 50 });
const members = useInfiniteList<KbarMember>(memberFetcher, { immediate: false });
const membersOpen = ref(false);
const membersLoaded = ref(false);

const composeBody = ref('');
const composing = ref(false);

const menuPostId = ref<string | null>(null);
const hideTarget = ref<KbarPost | null>(null);
const hideOpen = ref(false);
const hideReason = ref('');
const savingHide = ref(false);

async function loadDetail() {
  loading.value = true;
  loadError.value = '';
  try {
    detail.value = await fetchKbar(kbarId.value);
    if (detail.value.joined || detail.value.canModerate) void posts.load(true);
  } catch (e) {
    loadError.value = e instanceof ApiError ? e.message : '社群加载失败，请稍后重试';
  } finally {
    loading.value = false;
  }
}

async function toggleJoin() {
  if (!detail.value) return;
  if (detail.value.joined) {
    if (detail.value.myRole === 'owner') {
      toast.warn('吧主需先转让吧主身份才能退出');
      return;
    }
    showLeaveConfirm.value = true;
    return;
  }
  joining.value = true;
  try {
    const result = await joinKbar(kbarId.value);
    detail.value = { ...detail.value, joined: true, myRole: result.role, memberCount: result.memberCount, canPost: true };
    toast.success('已加入社群');
    void posts.load(true);
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '加入失败，请重试');
  } finally {
    joining.value = false;
  }
}

async function confirmLeave() {
  if (!detail.value) return;
  joining.value = true;
  try {
    await leaveKbar(kbarId.value);
    detail.value = {
      ...detail.value,
      joined: false,
      myRole: null,
      memberCount: Math.max(detail.value.memberCount - 1, 0),
      canPost: false,
    };
    posts.items.value = [];
    showLeaveConfirm.value = false;
    toast.success('已退出社群');
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '退出失败，请重试');
  } finally {
    joining.value = false;
  }
}

function openDelete() {
  if (!canDeleteKbar.value || !detail.value) return;
  deleteOpen.value = true;
}

async function confirmDelete() {
  if (!detail.value) return;
  deleting.value = true;
  try {
    await deleteKbar(kbarId.value);
    deleteOpen.value = false;
    toast.success('社群已删除');
    await router.push('/kbars');
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '删除失败，请重试');
  } finally {
    deleting.value = false;
  }
}

async function submitPost() {
  const body = composeBody.value.trim();
  if (!body) {
    toast.warn('说点什么再发布吧');
    return;
  }
  if (body.length > 400) {
    toast.warn('动态不能超过 400 字');
    return;
  }
  composing.value = true;
  try {
    const result = await createPost(kbarId.value, body);
    composeBody.value = '';
    toast.success(result.status === 'pending' ? '已提交审核' : '发布成功');
    if (result.status === 'published') await posts.load(true);
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '发布失败，请重试');
  } finally {
    composing.value = false;
  }
}

async function toggleLike(post: KbarPost) {
  const next = !post.likedByMe;
  post.likedByMe = next;
  post.likeCount = Math.max(post.likeCount + (next ? 1 : -1), 0);
  try {
    const result = await likePost(post.id, next);
    post.likeCount = result.likeCount;
  } catch (e) {
    post.likedByMe = !next;
    post.likeCount = Math.max(post.likeCount + (next ? -1 : 1), 0);
    toast.error(e instanceof ApiError ? e.message : '操作失败，请重试');
  }
}

async function removePost(post: KbarPost) {
  if (!window.confirm('确定删除这条动态？删除后不可恢复。')) return;
  try {
    await deletePost(post.id);
    posts.items.value = posts.items.value.filter((row) => row.id !== post.id);
    if (detail.value) detail.value.postCount = Math.max(detail.value.postCount - 1, 0);
    toast.success('动态已删除');
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '删除失败，请重试');
  }
}

async function togglePin(post: KbarPost) {
  try {
    const result = await pinPost(kbarId.value, post.id, !post.pinned);
    post.pinned = result.pinned;
    toast.success(result.pinned ? '已置顶' : '已取消置顶');
    await posts.load(true);
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '置顶失败，请重试');
  }
}

async function toggleHide(post: KbarPost) {
  if (post.status === 'published') {
    hideTarget.value = post;
    hideReason.value = '';
    hideOpen.value = true;
    return;
  }
  try {
    await patchPostStatus(kbarId.value, post.id, 'published');
    toast.success('已恢复');
    await posts.load(true);
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '操作失败，请重试');
  }
}

async function submitHide() {
  if (!hideTarget.value) return;
  const reason = hideReason.value.trim();
  if (reason.length < 2) {
    toast.warn('请填写至少 2 字理由');
    return;
  }
  savingHide.value = true;
  try {
    await patchPostStatus(kbarId.value, hideTarget.value.id, 'hidden', reason);
    toast.success('动态已隐藏');
    hideTarget.value = null;
    hideOpen.value = false;
    await posts.load(true);
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '操作失败，请重试');
  } finally {
    savingHide.value = false;
  }
}

async function openMembers() {
  membersOpen.value = true;
  if (!membersLoaded.value) {
    membersLoaded.value = true;
    await members.load(true);
  }
}

async function transferOwner(member: KbarMember) {
  if (!window.confirm(`确定将吧主转让给 ${member.name}？`)) return;
  try {
    await patchMember(kbarId.value, member.id, { role: 'owner' });
    toast.success('已转让吧主');
    membersOpen.value = false;
    await loadDetail();
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '操作失败，请重试');
  }
}

async function removeMember(member: KbarMember) {
  if (!window.confirm(`确定将 ${member.name} 移出社群？`)) return;
  try {
    const result = await patchMember(kbarId.value, member.id, { removed: true });
    members.items.value = members.items.value.filter((row) => row.id !== member.id);
    if (detail.value) detail.value.memberCount = result.memberCount;
    toast.success('已移除成员');
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '操作失败，请重试');
  }
}

function canDelete(post: KbarPost): boolean {
  if (detail.value?.canModerate) return true;
  return post.author.id === session.user?.id;
}

onMounted(loadDetail);
</script>

<template>
  <div>
    <router-link class="back-link" :to="{ name: 'kbars' }">
      <BaseIcon name="arrowLeft" :size="15" />
      返回社群
    </router-link>

    <div v-if="loadError" class="card card--pad">
      <BaseEmpty title="找不到这个社群" :desc="loadError" icon="info">
        <BaseButton size="sm" @click="loadDetail">重新加载</BaseButton>
      </BaseEmpty>
    </div>

    <template v-else-if="loading">
      <div class="card card--pad kbar-head">
        <BaseSkeleton width="58px" height="58px" rounded="16px" />
        <div style="flex: 1">
          <BaseSkeleton width="30%" height="22px" />
          <div style="height: 8px" />
          <BaseSkeleton width="70%" height="12px" />
        </div>
      </div>
      <div class="card card--pad" style="margin-bottom: 14px">
        <BaseSkeleton height="90px" />
      </div>
      <div class="kbar-feed">
        <div v-for="i in 3" :key="i" class="card card--pad">
          <BaseSkeleton width="40%" height="12px" />
          <div style="height: 10px" />
          <BaseSkeleton height="40px" />
        </div>
      </div>
    </template>

    <template v-else-if="detail">
      <header class="card kbar-head">
        <span class="kbar-ico kbar-ico--lg">{{ detail.icon }}</span>
        <div class="kbar-head__body">
          <h1 class="kbar-title">{{ detail.name }}</h1>
          <p class="kbar-desc">{{ detail.description }}</p>
          <p class="kbar-meta">
            {{ detail.memberCount }} 位成员 · {{ detail.postCount }} 条讨论 · 吧主 {{ detail.owner.name }}
          </p>
        </div>
        <div class="kbar-head__actions">
          <BaseButton
            v-if="detail.canModerate"
            variant="ghost"
            @click="openMembers"
          >
            <BaseIcon name="users" :size="16" />
            成员
          </BaseButton>
          <BaseButton
            v-if="canDeleteKbar"
            variant="danger"
            @click="openDelete"
          >
            <BaseIcon name="trash" :size="16" />
            删除社群
          </BaseButton>
          <BaseButton
            :variant="detail.joined ? 'ghost' : 'primary'"
            :loading="joining"
            @click="toggleJoin"
          >
            {{ detail.joined ? '已加入' : '加入社群' }}
          </BaseButton>
        </div>
      </header>

      <div v-if="detail.myRole === 'owner'" class="card card--pad owner-banner">
        <BaseIcon name="star" :size="16" />
        <span>你是这个社群的吧主，可置顶、隐藏或删除动态，并在「成员」中管理名单。</span>
      </div>

      <section v-if="detail.canPost" class="card card--pad kbar-compose">
        <BaseTextarea
          v-model="composeBody"
          :placeholder="`在 ${detail.name} 说点什么…`"
          :rows="3"
          :maxlength="400"
        />
        <div class="compose-foot">
          <span class="muted compose-hint">发帖即对社群成员可见</span>
          <BaseButton variant="primary" :loading="composing" @click="submitPost">
            <BaseIcon name="send" :size="15" />
            发布
          </BaseButton>
        </div>
      </section>

      <section v-else-if="!detail.joined && !detail.canModerate" class="card card--pad join-guide">
        <BaseIcon name="lock" :size="18" />
        <div>
          <p class="join-guide__title">加入社群后可查看动态并发布</p>
          <p class="join-guide__desc">这里的内容只对成员可见，加入后就能和同好一起聊。</p>
        </div>
        <BaseButton variant="primary" size="sm" :loading="joining" @click="toggleJoin">加入社群</BaseButton>
      </section>

      <div v-if="!detail.joined && !detail.canModerate" class="card card--pad">
        <BaseEmpty title="加入后可见社群动态" desc="成员们正在这里分享近况。" icon="kbar" />
      </div>

      <div v-else>
        <div v-if="posts.error.value" class="card card--pad">
          <BaseEmpty title="动态加载失败" desc="请稍后重试" icon="info">
            <BaseButton size="sm" @click="posts.load(true)">重新加载</BaseButton>
          </BaseEmpty>
        </div>

        <div v-else-if="posts.loading.value" class="kbar-feed">
          <div v-for="i in 3" :key="i" class="card card--pad">
            <BaseSkeleton width="35%" height="12px" />
            <div style="height: 10px" />
            <BaseSkeleton height="36px" />
          </div>
        </div>

        <BaseEmpty
          v-else-if="!posts.items.value.length"
          title="还没有讨论，来开个头"
          desc="第一条动态，就从今天开始吧。"
          icon="message"
        />

        <div v-else class="kbar-feed">
          <article
            v-for="post in posts.items.value"
            :key="post.id"
            class="card kbar-post"
            :class="{ 'kbar-post--pinned': post.pinned }"
          >
            <header class="post-head">
              <BaseAvatar :name="post.author.name" size="sm" />
              <div class="post-who">
                <b>{{ post.author.name }}</b>
                <i>{{ post.author.dept }} · {{ relativeTime(post.createdAt) }}</i>
              </div>
              <BaseChip v-if="post.pinned" tone="gold">置顶</BaseChip>
              <BaseChip v-if="post.status === 'pending'" tone="gold">待审</BaseChip>
              <div v-if="detail.canModerate" class="post-menu">
                <button class="icon-btn" aria-label="更多操作" @click="menuPostId = menuPostId === post.id ? null : post.id">
                  <BaseIcon name="more" :size="17" />
                </button>
                <div v-if="menuPostId === post.id" class="post-menu__list">
                  <button @click="togglePin(post); menuPostId = null">
                    {{ post.pinned ? '取消置顶' : '置顶' }}
                  </button>
                  <button @click="toggleHide(post); menuPostId = null">
                    {{ post.status === 'published' ? '隐藏' : '恢复' }}
                  </button>
                  <button class="danger" @click="removePost(post); menuPostId = null">删除</button>
                </div>
              </div>
            </header>

            <p class="post-body">{{ post.body }}</p>

            <footer class="post-foot">
              <button
                class="like-btn"
                :class="{ 'like-btn--on': post.likedByMe }"
                :aria-pressed="post.likedByMe"
                @click="toggleLike(post)"
              >
                <BaseIcon name="heart" :size="15" />
                {{ post.likeCount }}
              </button>
              <button
                v-if="canDelete(post)"
                class="text-btn"
                @click="removePost(post)"
              >
                删除
              </button>
            </footer>
          </article>

          <div v-if="posts.hasMore.value" class="load-more">
            <BaseButton variant="ghost" :loading="posts.loadingMore.value" @click="posts.loadMore()">
              加载更多
            </BaseButton>
          </div>
        </div>
      </div>
    </template>

    <BaseModal v-model:open="deleteOpen" title="删除社群" size="sm">
      <p class="ink2">确定删除社群「{{ detail?.name }}」？删除后将从 K 吧列表消失，且不可恢复。</p>
      <template #footer>
        <BaseButton variant="ghost" @click="deleteOpen = false">取消</BaseButton>
        <BaseButton variant="danger" :loading="deleting" @click="confirmDelete">删除</BaseButton>
      </template>
    </BaseModal>

    <BaseModal v-model:open="showLeaveConfirm" title="退出社群" size="sm">
      <p class="ink2">退出后将无法查看社群动态，确定退出「{{ detail?.name }}」吗？</p>
      <template #footer>
        <BaseButton variant="ghost" @click="showLeaveConfirm = false">再想想</BaseButton>
        <BaseButton variant="danger" :loading="joining" @click="confirmLeave">退出</BaseButton>
      </template>
    </BaseModal>

    <BaseModal v-model:open="hideOpen" title="隐藏动态" size="sm">
      <p class="ink2" style="margin-bottom: 12px">隐藏后成员将看不到这条动态，理由会写入审计。</p>
      <BaseTextarea v-model="hideReason" label="隐藏理由" placeholder="如：含推广链接" :rows="3" :maxlength="200" />
      <template #footer>
        <BaseButton variant="ghost" @click="hideOpen = false">取消</BaseButton>
        <BaseButton variant="danger" :loading="savingHide" @click="submitHide">隐藏</BaseButton>
      </template>
    </BaseModal>

    <BaseModal v-model:open="membersOpen" title="成员管理" size="md">
      <div v-if="members.loading.value" class="stack">
        <BaseSkeleton v-for="i in 4" :key="i" height="44px" />
      </div>
      <BaseEmpty
        v-else-if="!members.items.value.length"
        title="还没有成员"
        icon="users"
      />
      <ul v-else class="member-list">
        <li v-for="member in members.items.value" :key="member.id" class="member-row">
          <BaseAvatar :name="member.name" size="sm" />
          <div class="member-info">
            <b>{{ member.name }}</b>
            <i>{{ member.dept || '未分配部门' }} · {{ member.role === 'owner' ? '吧主' : '成员' }}</i>
          </div>
          <BaseChip v-if="member.role === 'owner'" tone="olive">吧主</BaseChip>
          <template v-else>
            <BaseButton size="sm" variant="ghost" @click="transferOwner(member)">转让</BaseButton>
            <BaseButton size="sm" variant="danger" @click="removeMember(member)">移除</BaseButton>
          </template>
        </li>
      </ul>
      <template #footer>
        <BaseButton variant="ghost" @click="membersOpen = false">关闭</BaseButton>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.back-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 14px;
  font-size: 12.5px;
  color: var(--ink-3);
}

.back-link:hover {
  color: var(--accent-d);
}

.kbar-head {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 22px;
  margin-bottom: 14px;
  flex-wrap: wrap;
}

.kbar-ico {
  width: 46px;
  height: 46px;
  border-radius: 13px;
  background: var(--olive-soft);
  color: var(--ok-text);
  display: grid;
  place-items: center;
  font-family: var(--serif);
  font-size: 20px;
  flex: 0 0 auto;
}

.kbar-ico--lg {
  width: 58px;
  height: 58px;
  border-radius: 16px;
  font-size: 25px;
}

.kbar-head__body {
  flex: 1;
  min-width: 0;
}

.kbar-title {
  font-family: var(--serif);
  font-size: 24px;
  font-weight: 600;
}

.kbar-desc {
  margin-top: 4px;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--ink-2);
}

.kbar-meta {
  margin-top: 6px;
  font-size: 12px;
  color: var(--ink-3);
}

.kbar-head__actions {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
}

.kbar-compose {
  margin-bottom: 14px;
}

.compose-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 10px;
  flex-wrap: wrap;
}

.compose-hint {
  font-size: 12px;
}

.join-guide {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 14px;
  color: var(--ink-2);
  flex-wrap: wrap;
}

.owner-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 14px;
  font-size: 12.5px;
  color: var(--warn-text);
  background: var(--gold-soft);
  border-color: var(--gold-soft);
}

.join-guide__title {
  font-size: 14px;
  font-weight: 600;
  color: var(--ink);
}

.join-guide__desc {
  margin-top: 3px;
  font-size: 12.5px;
  color: var(--ink-3);
}

.join-guide > div {
  flex: 1;
  min-width: 180px;
}

.kbar-feed {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.kbar-post {
  padding: 16px 18px;
}

.kbar-post--pinned {
  border-color: var(--gold-soft);
  box-shadow: inset 3px 0 0 var(--gold);
}

.post-head {
  display: flex;
  align-items: center;
  gap: 9px;
  position: relative;
}

.post-who {
  display: flex;
  flex-direction: column;
  line-height: 1.35;
  min-width: 0;
}

.post-who b {
  font-size: 12.5px;
  font-weight: 600;
}

.post-who i {
  font-style: normal;
  font-size: 11px;
  color: var(--ink-3);
}

.post-menu {
  margin-left: auto;
  position: relative;
}

.icon-btn {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  display: grid;
  place-items: center;
  color: var(--ink-3);
}

.icon-btn:hover {
  background: var(--sand);
  color: var(--ink);
}

.post-menu__list {
  position: absolute;
  right: 0;
  top: 36px;
  z-index: 5;
  min-width: 120px;
  padding: 6px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 10px;
  box-shadow: var(--sh-2);
  display: flex;
  flex-direction: column;
}

.post-menu__list button {
  padding: 8px 10px;
  border-radius: 7px;
  font-size: 13px;
  text-align: left;
  color: var(--ink-2);
}

.post-menu__list button:hover {
  background: var(--sand);
}

.post-menu__list button.danger {
  color: var(--bad-text);
}

.post-body {
  margin: 10px 0;
  font-size: 13.5px;
  line-height: 1.8;
  color: var(--ink);
  overflow-wrap: anywhere;
}

.post-foot {
  display: flex;
  align-items: center;
  gap: 16px;
}

.like-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  color: var(--ink-3);
  padding: 4px 6px;
  border-radius: 8px;
}

.like-btn:hover {
  background: var(--sand);
}

.like-btn--on {
  color: var(--accent-d);
  background: var(--accent-soft);
}

.text-btn {
  font-size: 12px;
  color: var(--ink-3);
}

.text-btn:hover {
  color: var(--bad-text);
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 12px 0;
}

.member-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}

.member-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 2px;
  border-bottom: 1px solid var(--line-soft);
}

.member-row:last-child {
  border-bottom: 0;
}

.member-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  line-height: 1.35;
}

.member-info b {
  font-size: 13px;
  font-weight: 600;
}

.member-info i {
  font-style: normal;
  font-size: 11.5px;
  color: var(--ink-3);
}

@media (max-width: 700px) {
  .kbar-head {
    padding: 16px;
  }

  .kbar-ico--lg {
    width: 46px;
    height: 46px;
    font-size: 20px;
  }

  .kbar-title {
    font-size: 22px;
  }

  .kbar-head__actions {
    width: 100%;
  }

  .kbar-head__actions :deep(.btn) {
    flex: 1;
    min-height: 44px;
  }

  .kbar-post {
    padding: 14px;
  }
}
</style>
