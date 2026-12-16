<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import BaseAvatar from '@/components/base/BaseAvatar.vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseChip from '@/components/base/BaseChip.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseTabs from '@/components/base/BaseTabs.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import { useToast } from '@/composables/useToast';
import { usePermission } from '@/composables/usePermission';
import { useInfiniteList } from '@/composables/useInfinite';
import { ApiError } from '@/api/client';
import { formatDate, relativeTime } from '@/lib/date';
import {
  createCeoMessage,
  fetchCeoMessages,
  likeCeoMessage,
  patchCeoMessage,
  pinCeoMessage,
  replyCeoMessage,
  updateCeoReply,
} from '../api';
import type { CeoMessage, CeoMessagePage, CeoSummary } from '../types';

const toast = useToast();
const permission = usePermission();
const isCeo = computed(() => permission.isCeo.value);
const canModerate = computed(() => isCeo.value || permission.isAdmin.value);

const status = ref<'all' | 'pending' | 'replied' | 'hidden'>('all');
const sort = ref<'recommended' | 'latest' | 'likes'>('recommended');
const summary = ref<CeoSummary | null>(null);

const fetcher = (cursor?: string) =>
  fetchCeoMessages({ status: status.value, sort: sort.value, cursor, limit: 20 }).then(
    (page: CeoMessagePage) => {
      summary.value = page.summary;
      return page;
    },
  );
const list = useInfiniteList<CeoMessage>(fetcher, { immediate: false });

const tabs = computed(() => [
  { key: 'all', label: '全部' },
  { key: 'pending', label: '待回复' },
  { key: 'replied', label: '已回复' },
  ...(canModerate.value ? [{ key: 'hidden', label: '已隐藏' }] : []),
]);

const sortOptions: Array<{ key: 'recommended' | 'latest' | 'likes'; label: string }> = [
  { key: 'recommended', label: '推荐' },
  { key: 'latest', label: '最新' },
  { key: 'likes', label: '最多点赞' },
];

function reload() {
  void list.load(true);
}

function switchStatus(key: string) {
  status.value = key as typeof status.value;
  reload();
}

function switchSort(key: 'recommended' | 'latest' | 'likes') {
  sort.value = key;
  reload();
}

// ---- 留言 ----
const composeOpen = ref(false);
const composeBody = ref('');
const submitting = ref(false);
const guidance = ref<string | null>(null);

async function submitMessage() {
  const body = composeBody.value.trim();
  if (!body) {
    toast.warn('写下你的问题或建议吧');
    return;
  }
  submitting.value = true;
  guidance.value = null;
  try {
    const result = await createCeoMessage(body);
    guidance.value = result.guidance;
    composeBody.value = '';
    composeOpen.value = false;
    toast.success('留言已提交，等待雷总回复');
    reload();
  } catch (e) {
    if (e instanceof ApiError && e.details && (e.details as Record<string, unknown>).channel === 'hr_one_on_one') {
      guidance.value = '涉及薪酬、人事个案的内容，请走 HR 一对一通道。';
      toast.warn('请通过 HR 一对一通道反馈');
    } else {
      toast.error(e instanceof ApiError ? e.message : '提交失败，请重试');
    }
  } finally {
    submitting.value = false;
  }
}

// ---- 点赞 ----
async function toggleLike(message: CeoMessage) {
  const next = !message.likedByMe;
  message.likedByMe = next;
  message.likeCount = Math.max(message.likeCount + (next ? 1 : -1), 0);
  try {
    const result = await likeCeoMessage(message.id, next);
    message.likeCount = result.likeCount;
  } catch (e) {
    message.likedByMe = !next;
    message.likeCount = Math.max(message.likeCount + (next ? -1 : 1), 0);
    toast.error(e instanceof ApiError ? e.message : '操作失败，请重试');
  }
}

// ---- 回复 ----
const replyOpen = ref(false);
const replyTarget = ref<CeoMessage | null>(null);
const replyBody = ref('');
const replySaving = ref(false);

function openReply(message: CeoMessage) {
  replyTarget.value = message;
  replyBody.value = message.reply?.body ?? '';
  replyOpen.value = true;
}

async function submitReply() {
  if (!replyTarget.value) return;
  const body = replyBody.value.trim();
  if (!body) {
    toast.warn('回复内容不能为空');
    return;
  }
  replySaving.value = true;
  try {
    if (replyTarget.value.reply) {
      await updateCeoReply(replyTarget.value.id, body);
      toast.success('回复已更新');
    } else {
      await replyCeoMessage(replyTarget.value.id, body);
      toast.success('回复已发布');
    }
    replyOpen.value = false;
    replyTarget.value = null;
    reload();
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '回复失败，请重试');
  } finally {
    replySaving.value = false;
  }
}

// ---- 隐藏 / 置顶 ----
const hideOpen = ref(false);
const hideTarget = ref<CeoMessage | null>(null);
const hideReason = ref('');
const hiding = ref(false);

function openHide(message: CeoMessage) {
  hideTarget.value = message;
  hideReason.value = '';
  hideOpen.value = true;
}

async function submitHide() {
  if (!hideTarget.value) return;
  const reason = hideReason.value.trim();
  if (reason.length < 2) {
    toast.warn('请填写至少 2 字理由');
    return;
  }
  hiding.value = true;
  try {
    await patchCeoMessage(hideTarget.value.id, true, reason);
    toast.success('留言已隐藏');
    hideOpen.value = false;
    hideTarget.value = null;
    reload();
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '操作失败，请重试');
  } finally {
    hiding.value = false;
  }
}

async function restore(message: CeoMessage) {
  try {
    await patchCeoMessage(message.id, false);
    toast.success('留言已恢复');
    reload();
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '操作失败，请重试');
  }
}

async function togglePin(message: CeoMessage) {
  try {
    const result = await pinCeoMessage(message.id, !message.pinned);
    message.pinned = result.pinned;
    toast.success(result.pinned ? '已置顶' : '已取消置顶');
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '操作失败，请重试');
  }
}

onMounted(reload);
</script>

<template>
  <div class="ceo-page">
    <header class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">CEO · OPEN LINE</p>
        <h1 class="page-title">雷总在线</h1>
        <p class="page-desc">不经过层层转达的问题，和尽量直说的回答。涉及个人隐私的内容不会公开。</p>
      </div>
      <div class="page-head__actions">
        <BaseButton variant="primary" @click="composeOpen = true">
          <BaseIcon name="edit" :size="16" />
          我要留言
        </BaseButton>
      </div>
    </header>

    <section class="ceo-banner">
      <BaseAvatar class="ceo-banner__avatar" name="雷总" size="xl" />
      <div class="ceo-banner__body">
        <h2 class="ceo-banner__name">雷总 · 创始人 / CEO</h2>
        <p class="ceo-banner__desc">
          每月固定两小时集中回复，其余时间不定期上线。
          <template v-if="summary">
            目前 {{ summary.total }} 条留言，{{ summary.replied }} 条已回复。
          </template>
        </p>
        <div class="ceo-chips">
          <span v-if="summary">
            <BaseIcon name="clock" :size="13" />
            在线时间 {{ summary.onlineSchedule }}
          </span>
          <span v-if="summary">
            <BaseIcon name="check" :size="13" />
            回复率 {{ summary.replyRate }}%
          </span>
        </div>
      </div>
      <blockquote class="ceo-sign">
        “{{ summary?.signature ?? '把问题摆到桌面上，比在走廊里说三遍有用。' }}”
      </blockquote>
    </section>

    <div class="ceo-toolbar">
      <BaseTabs :items="tabs" :model-value="status" aria-label="留言筛选" @update:model-value="switchStatus" />
      <div class="segmented" role="group" aria-label="排序">
        <button
          v-for="option in sortOptions"
          :key="option.key"
          class="segmented__item"
          :class="{ 'is-active': sort === option.key }"
          @click="switchSort(option.key)"
        >
          {{ option.label }}
        </button>
      </div>
    </div>

    <div v-if="guidance" class="ceo-guidance" role="status">
      <BaseIcon name="info" :size="15" />
      <span>{{ guidance }}</span>
    </div>

    <div v-if="list.error.value" class="card card--pad">
      <BaseEmpty title="留言加载失败" desc="请稍后重试" icon="info">
        <BaseButton size="sm" @click="reload">重新加载</BaseButton>
      </BaseEmpty>
    </div>

    <div v-else-if="list.loading.value" class="ceo-list">
      <div v-for="i in 4" :key="i" class="card card--pad">
        <BaseSkeleton width="32%" height="12px" />
        <div style="height: 10px" />
        <BaseSkeleton height="40px" />
      </div>
    </div>

    <BaseEmpty
      v-else-if="!list.items.value.length"
      title="还没有留言，来说第一句"
      desc="你的问题，也许正是大家想问的。"
      icon="message"
    />

    <div v-else class="ceo-list">
      <article
        v-for="message in list.items.value"
        :id="`message-${message.id}`"
        :key="message.id"
        class="card ceo-msg"
        :class="{ 'ceo-msg--pinned': message.pinned }"
      >
        <header class="ceo-msg__head">
          <BaseAvatar :name="message.author.name" size="sm" />
          <div class="ceo-msg__who">
            <b>{{ message.author.name }}</b>
            <i>{{ message.dept || '未分配部门' }} · {{ formatDate(message.createdAt) }}</i>
          </div>
          <BaseChip v-if="message.pinned" tone="gold">置顶</BaseChip>
          <button
            class="like-btn"
            :class="{ 'like-btn--on': message.likedByMe }"
            :aria-pressed="message.likedByMe"
            @click="toggleLike(message)"
          >
            <BaseIcon name="heart" :size="14" />
            {{ message.likeCount }}
          </button>
        </header>

        <p class="ceo-msg__body">{{ message.body }}</p>

        <div v-if="message.reply" class="ceo-reply">
          <div class="ceo-reply__head">
            <BaseIcon name="star" :size="13" />
            <span>雷总回复</span>
            <i>{{ relativeTime(message.reply.createdAt) }}</i>
            <span v-if="message.reply.edited" class="ceo-reply__edited">已修改</span>
          </div>
          <p class="ceo-reply__body">{{ message.reply.body }}</p>
          <div v-if="isCeo" class="ceo-msg__actions">
            <button class="text-btn" @click="openReply(message)">修改回复</button>
          </div>
        </div>

        <div v-else class="ceo-waiting">
          <BaseIcon name="clock" :size="13" />
          <span>已收到，等待回复</span>
          <span v-if="message.waitingDays !== null" class="ceo-waiting__days">
            已等待 {{ message.waitingDays }} 天
          </span>
          <button v-if="isCeo" class="text-btn" @click="openReply(message)">现在回复</button>
        </div>

        <footer v-if="canModerate" class="ceo-msg__moderate">
          <button class="text-btn" @click="togglePin(message)">
            {{ message.pinned ? '取消置顶' : '置顶' }}
          </button>
          <button
            v-if="message.status !== 'hidden'"
            class="text-btn"
            @click="openHide(message)"
          >
            隐藏
          </button>
          <button v-else class="text-btn" @click="restore(message)">恢复</button>
        </footer>
      </article>

      <div v-if="list.hasMore.value" class="load-more">
        <BaseButton variant="ghost" :loading="list.loadingMore.value" @click="list.loadMore()">
          加载更多
        </BaseButton>
      </div>
    </div>

    <p class="ceo-privacy">
      <BaseIcon name="lock" :size="14" />
      留言默认公开。涉及薪酬、人事个案等隐私内容，请走 HR 一对一通道。
    </p>

    <BaseModal v-model:open="composeOpen" title="给雷总留言" size="sm">
      <div class="stack">
        <BaseTextarea
          v-model="composeBody"
          placeholder="说清楚背景、你的建议，以及希望怎么解决"
          :rows="6"
          :maxlength="500"
        />
        <p class="ceo-privacy" style="margin: 0">
          <BaseIcon name="lock" :size="14" />
          留言默认公开。涉及薪酬、人事个案等隐私内容，请走 HR 一对一通道。
        </p>
      </div>
      <template #footer>
        <BaseButton variant="ghost" @click="composeOpen = false">取消</BaseButton>
        <BaseButton variant="primary" :loading="submitting" @click="submitMessage">提交留言</BaseButton>
      </template>
    </BaseModal>

    <BaseModal
      v-model:open="replyOpen"
      :title="replyTarget?.reply ? '修改回复' : '回复留言'"
      size="md"
    >
      <p v-if="replyTarget" class="reply-quote">“{{ replyTarget.body }}”</p>
      <BaseTextarea
        v-model="replyBody"
        label="回复内容"
        placeholder="直说你的判断和后续安排"
        :rows="5"
        :maxlength="600"
      />
      <template #footer>
        <BaseButton variant="ghost" @click="replyOpen = false">取消</BaseButton>
        <BaseButton variant="primary" :loading="replySaving" @click="submitReply">
          {{ replyTarget?.reply ? '保存修改' : '发布回复' }}
        </BaseButton>
      </template>
    </BaseModal>

    <BaseModal v-model:open="hideOpen" title="隐藏留言" size="sm">
      <p class="ink2" style="margin-bottom: 12px">隐藏后公开列表将不再展示这条留言，理由会写入审计。</p>
      <BaseTextarea v-model="hideReason" label="隐藏理由" placeholder="如：包含个人薪酬信息" :rows="3" :maxlength="200" />
      <template #footer>
        <BaseButton variant="ghost" @click="hideOpen = false">取消</BaseButton>
        <BaseButton variant="danger" :loading="hiding" @click="submitHide">隐藏</BaseButton>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.ceo-banner {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 22px 26px;
  margin-bottom: 18px;
  background: var(--sand);
  border: 1px solid var(--line);
  border-radius: 18px;
  flex-wrap: wrap;
}

.ceo-banner__avatar {
  flex: 0 0 auto;
}

.ceo-banner__body {
  flex: 1;
  min-width: 220px;
}

.ceo-banner__name {
  font-family: var(--serif);
  font-size: 20px;
  font-weight: 600;
}

.ceo-banner__desc {
  margin-top: 4px;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--ink-2);
}

.ceo-chips {
  display: flex;
  gap: 14px;
  margin-top: 8px;
  flex-wrap: wrap;
}

.ceo-chips span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11.5px;
  color: var(--ink-3);
}

.ceo-sign {
  margin: 0;
  padding-left: 20px;
  border-left: 1px solid var(--sand-3);
  font-family: var(--serif);
  font-size: 14px;
  line-height: 1.9;
  color: var(--warn-text);
}

.ceo-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.ceo-toolbar :deep(.tabs) {
  border-bottom: 0;
  flex: 1;
  min-width: 200px;
}

.ceo-guidance {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 14px;
  padding: 10px 14px;
  border-radius: 10px;
  background: var(--gold-soft);
  color: var(--warn-text);
  font-size: 12.5px;
}

.ceo-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ceo-msg {
  padding: 16px 18px;
}

.ceo-msg--pinned {
  box-shadow: inset 3px 0 0 var(--gold);
}

.ceo-msg__head {
  display: flex;
  align-items: center;
  gap: 9px;
}

.ceo-msg__who {
  display: flex;
  flex-direction: column;
  line-height: 1.35;
  min-width: 0;
}

.ceo-msg__who b {
  font-size: 12.5px;
  font-weight: 600;
}

.ceo-msg__who i {
  font-style: normal;
  font-size: 11px;
  color: var(--ink-3);
}

.like-btn {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 6px;
  border-radius: 8px;
  font-size: 11.5px;
  color: var(--ink-3);
}

.like-btn:hover {
  background: var(--sand);
}

.like-btn--on {
  color: var(--accent-d);
  background: var(--accent-soft);
}

.ceo-msg__body {
  margin: 9px 0;
  font-size: 14px;
  line-height: 1.8;
  color: var(--ink);
  overflow-wrap: anywhere;
}

.ceo-reply {
  padding: 12px 14px;
  background: var(--gold-soft);
  border-left: 3px solid var(--gold);
  border-radius: 10px;
}

.ceo-reply__head {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-bottom: 4px;
  font-size: 11px;
  color: var(--warn-text);
}

.ceo-reply__head i {
  font-style: normal;
  color: var(--ink-3);
  margin-left: 4px;
}

.ceo-reply__edited {
  margin-left: auto;
  color: var(--ink-3);
  font-size: 10.5px;
}

.ceo-reply__body {
  font-size: 13px;
  line-height: 1.8;
  color: var(--ink-2);
  overflow-wrap: anywhere;
}

.ceo-waiting {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 9px 12px;
  background: var(--bg);
  border-radius: 9px;
  font-size: 11.5px;
  color: var(--ink-3);
  flex-wrap: wrap;
}

.ceo-waiting__days {
  color: var(--ink-3);
}

.ceo-msg__actions,
.ceo-msg__moderate {
  display: flex;
  gap: 16px;
  margin-top: 8px;
}

.ceo-msg__moderate {
  padding-top: 8px;
  border-top: 1px solid var(--line-soft);
}

.text-btn {
  font-size: 12px;
  color: var(--ink-3);
}

.text-btn:hover {
  color: var(--accent-d);
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 12px 0;
}

.ceo-privacy {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 20px;
  padding: 12px 14px;
  border: 1px dashed var(--line);
  border-radius: 10px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--ink-3);
}

.reply-quote {
  margin-bottom: 12px;
  padding: 10px 12px;
  background: var(--sand);
  border-radius: 8px;
  font-family: var(--serif);
  font-size: 13px;
  line-height: 1.7;
  color: var(--ink-2);
}

@media (max-width: 980px) {
  .ceo-banner {
    padding: 18px;
  }
}

@media (max-width: 700px) {
  .ceo-sign {
    display: none;
  }

  .ceo-msg {
    padding: 14px;
  }

  .ceo-reply {
    padding: 10px 12px;
  }
}
</style>
