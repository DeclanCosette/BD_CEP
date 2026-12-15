<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BasePill from '@/components/base/BasePill.vue';
import BaseAvatar from '@/components/base/BaseAvatar.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import { useToast } from '@/composables/useToast';
import { ApiError } from '@/api/client';
import { formatDateTime } from '@/lib/date';
import {
  confirmResource,
  fetchResource,
  offlineResource,
  requestResource,
  type ResourceDetail,
} from '../api';
import { kindLabel, requestPillTone, requestStatusLabel, statusLabel, statusPillTone } from '../labels';

const props = defineProps<{ resourceId: string | null; canManage: boolean }>();
const emit = defineEmits<{
  close: [];
  changed: [];
  edit: [resource: ResourceDetail];
}>();

const open = computed({
  get: () => !!props.resourceId,
  set: (value: boolean) => {
    if (!value) emit('close');
  },
});

const toast = useToast();
const detail = ref<ResourceDetail | null>(null);
const loading = ref(false);
const error = ref('');
const acting = ref(false);
const message = ref('');
const showApply = ref(false);

const statusTone = computed(() =>
  detail.value ? statusPillTone(detail.value.status) : 'default',
);

async function load() {
  if (!props.resourceId) return;
  loading.value = true;
  error.value = '';
  try {
    detail.value = await fetchResource(props.resourceId);
  } catch (e) {
    detail.value = null;
    error.value = e instanceof ApiError ? e.message : '加载失败，请稍后重试';
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.resourceId,
  (id) => {
    message.value = '';
    showApply.value = false;
    if (id) void load();
    else detail.value = null;
  },
  { immediate: true },
);

const acceptedRequest = computed(
  () => detail.value?.requests.find((r) => r.status === 'accepted') ?? null,
);
const pendingRequests = computed(
  () => detail.value?.requests.filter((r) => r.status === 'pending') ?? [],
);
const decidedRequests = computed(
  () => detail.value?.requests.filter((r) => r.status !== 'pending' && r.status !== 'accepted') ?? [],
);

const canApply = computed(() => {
  const d = detail.value;
  if (!d) return false;
  return (
    d.status === 'available' &&
    !d.viewer.isOwner &&
    d.myRequestStatus !== 'pending' &&
    d.myRequestStatus !== 'accepted'
  );
});

const canComplete = computed(() => detail.value?.viewer.canComplete === true && !!completeRequestId.value);

const cancelRequestId = computed<string | null>(() => {
  const d = detail.value;
  if (!d) return null;
  if (d.viewer.isOwner) return acceptedRequest.value?.id ?? null;
  if (d.myRequestStatus === 'pending' || d.myRequestStatus === 'accepted') {
    return d.viewer.myRequestId;
  }
  return null;
});

const completeRequestId = computed<string | null>(() => {
  const d = detail.value;
  if (!d) return null;
  return d.viewer.isOwner ? acceptedRequest.value?.id ?? null : d.viewer.myRequestId;
});

async function apply() {
  const d = detail.value;
  if (!d) return;
  acting.value = true;
  try {
    await requestResource(d.id, { type: 'apply', message: message.value.trim() || undefined });
    toast.success('申请已提交，等待发布者确认');
    showApply.value = false;
    message.value = '';
    await load();
    emit('changed');
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '申请失败，请稍后重试');
  } finally {
    acting.value = false;
  }
}

async function act(requestId: string, action: 'accept' | 'reject' | 'handover' | 'complete' | 'cancel') {
  const d = detail.value;
  if (!d) return;
  acting.value = true;
  try {
    const result = await confirmResource(d.id, { requestId, action });
    const messages: Record<typeof action, string> = {
      accept: '已接受申请',
      reject: '已拒绝申请',
      handover: '已标记交接',
      complete: result.completed ? '双方已确认，资源完成交接' : '已确认，等待对方确认',
      cancel: '已取消',
    };
    toast.success(messages[action]);
    await load();
    emit('changed');
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '操作失败，请稍后重试');
  } finally {
    acting.value = false;
  }
}

async function takeOffline() {
  const d = detail.value;
  if (!d) return;
  if (!window.confirm('确定要下架这个资源吗？下架后列表中将不再显示。')) return;
  acting.value = true;
  try {
    await offlineResource(d.id);
    toast.success('资源已下架');
    emit('changed');
    emit('close');
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '下架失败，请稍后重试');
  } finally {
    acting.value = false;
  }
}
</script>

<template>
  <BaseModal v-model:open="open" size="lg" title="资源详情">
    <div v-if="loading" class="stack">
      <BaseSkeleton height="220px" rounded="14px" />
      <BaseSkeleton :count="3" height="16px" />
    </div>

    <BaseEmpty
      v-else-if="error"
      icon="info"
      title="资源加载失败"
      :desc="error"
    >
      <BaseButton size="sm" @click="load">重试</BaseButton>
    </BaseEmpty>

    <div v-else-if="detail" class="detail">
      <div class="detail__hero">
        <img
          v-if="detail.media"
          :src="detail.media.url"
          :alt="detail.media.alt || detail.title"
          class="detail__img"
        />
        <span v-else class="detail__img detail__img--empty"><BaseIcon name="image" :size="34" /></span>
      </div>

      <div class="detail__head">
        <div>
          <span class="res-kind" :class="`res-kind--${detail.kind}`">{{ kindLabel(detail.kind) }}</span>
          <h2 class="detail__title">{{ detail.title }}</h2>
        </div>
        <BasePill :tone="statusTone">
          {{ statusLabel(detail.status) }}
        </BasePill>
      </div>

      <div class="detail__owner">
        <BaseAvatar :name="detail.owner.displayName" :src="detail.owner.avatarUrl" size="sm" />
        <div>
          <p class="detail__owner-name">{{ detail.owner.displayName }}</p>
          <p class="detail__owner-meta">
            <template v-if="detail.owner.department">{{ detail.owner.department }} · </template>
            发布于 {{ formatDateTime(detail.createdAt) }}
          </p>
        </div>
      </div>

      <p class="detail__desc">{{ detail.description }}</p>
      <p v-if="detail.want" class="detail__want">期望交换：{{ detail.want }}</p>
      <p v-if="detail.completedAt" class="detail__done">完成于 {{ formatDateTime(detail.completedAt) }}</p>

      <!-- 操作区 -->
      <div class="detail__actions">
        <template v-if="canApply">
          <BaseButton v-if="!showApply" variant="primary" :loading="acting" @click="showApply = true">
            我想要
          </BaseButton>
          <div v-else class="apply-box">
            <BaseTextarea
              v-model="message"
              :rows="2"
              :maxlength="120"
              label="附言（可选）"
              placeholder="例如：今天下班可以自取，A 座 5 层。"
            />
            <div class="row">
              <BaseButton variant="primary" :loading="acting" @click="apply">提交申请</BaseButton>
              <BaseButton variant="ghost" :disabled="acting" @click="showApply = false">取消</BaseButton>
            </div>
          </div>
        </template>

        <BasePill v-else-if="detail.myRequestStatus === 'pending'">已申请，等待发布者确认</BasePill>
        <BasePill v-else-if="detail.myRequestStatus === 'accepted'" tone="olive">已接受，请与发布者交接</BasePill>
        <BasePill v-else-if="detail.viewer.isOwner" tone="accent">我发布的资源</BasePill>
        <BasePill v-else-if="detail.status === 'reserved'">已预定，暂不可申请</BasePill>
        <BasePill v-else-if="detail.status === 'completed'">该资源已完成交接</BasePill>
        <BasePill v-else-if="detail.status === 'offline'">该资源已下架</BasePill>

        <BaseButton
          v-if="canComplete && completeRequestId"
          variant="primary"
          :loading="acting"
          @click="act(completeRequestId, 'complete')"
        >
          确认完成
        </BaseButton>
        <BaseButton
          v-if="cancelRequestId"
          variant="ghost"
          :disabled="acting"
          @click="act(cancelRequestId, 'cancel')"
        >
          {{ detail.viewer.isOwner ? '取消本次交接' : '取消申请' }}
        </BaseButton>

        <template v-if="detail.viewer.isOwner && detail.status !== 'offline'">
          <BaseButton
            v-if="detail.status === 'available' || detail.status === 'reserved'"
            variant="ghost"
            :disabled="acting"
            @click="emit('edit', detail)"
          >
            编辑
          </BaseButton>
          <BaseButton variant="danger" :disabled="acting" @click="takeOffline">下架</BaseButton>
        </template>
      </div>

      <!-- 申请列表（仅物主/管理员） -->
      <section v-if="detail.viewer.isOwner || canManage" class="requests">
        <div class="requests__head">
          <h3 class="requests__title">申请列表</h3>
          <span class="requests__count">{{ detail.requestCount }} 人申请</span>
        </div>

        <BaseEmpty
          v-if="detail.requests.length === 0"
          icon="users"
          title="还没有人申请"
          desc="发布之后，感兴趣的同事会在这里申请。"
        />

        <ul v-else class="req-list">
          <li v-for="request in detail.requests" :key="request.id" class="req">
            <BaseAvatar :name="request.requester.displayName" :src="request.requester.avatarUrl" size="sm" />
            <div class="req__body">
              <div class="req__head">
                <span class="req__name">
                  {{ request.requester.displayName }}
                  <template v-if="request.requester.department"> · {{ request.requester.department }}</template>
                </span>
                <BasePill :tone="requestPillTone(request.status)">{{ requestStatusLabel(request.status) }}</BasePill>
              </div>
              <p v-if="request.message" class="req__msg">{{ request.message }}</p>
              <p class="req__time">{{ formatDateTime(request.createdAt) }}</p>
              <p v-if="request.status === 'accepted'" class="req__confirm">
                物主确认：{{ request.ownerConfirmedAt ? formatDateTime(request.ownerConfirmedAt) : '待确认' }}
                · 申请人确认：{{ request.requesterConfirmedAt ? formatDateTime(request.requesterConfirmedAt) : '待确认' }}
              </p>

              <div v-if="request.status === 'pending'" class="req__actions">
                <BaseButton size="sm" variant="primary" :loading="acting" @click="act(request.id, 'accept')">
                  同意
                </BaseButton>
                <BaseButton size="sm" variant="ghost" :disabled="acting" @click="act(request.id, 'reject')">
                  拒绝
                </BaseButton>
              </div>
              <div v-else-if="request.status === 'accepted'" class="req__actions">
                <BaseButton
                  v-if="detail.viewer.isOwner && !request.ownerConfirmedAt"
                  size="sm"
                  :disabled="acting"
                  @click="act(request.id, 'handover')"
                >
                  标记已交接
                </BaseButton>
                <span v-else-if="request.ownerConfirmedAt && !request.requesterConfirmedAt" class="req__hint">
                  等待申请人确认完成
                </span>
              </div>
            </div>
          </li>
        </ul>

        <p v-if="pendingRequests.length === 0 && decidedRequests.length > 0 && detail.requests.length > 0" class="requests__hint">
          没有待处理的申请。
        </p>
      </section>
    </div>

    <template #footer>
      <BaseButton variant="ghost" @click="emit('close')">关闭</BaseButton>
    </template>
  </BaseModal>
</template>

<style scoped>
.detail {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.detail__hero {
  border-radius: 14px;
  overflow: hidden;
  background: var(--sand);
  aspect-ratio: 16 / 7;
}

.detail__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.detail__img--empty {
  display: grid;
  place-items: center;
  color: var(--ink-3);
}

.detail__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.detail__title {
  margin-top: 6px;
  font-size: 20px;
  line-height: 1.4;
}

.detail__owner {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 11px;
  background: var(--sand);
}

.detail__owner-name {
  font-size: 13px;
  font-weight: 500;
}

.detail__owner-meta {
  font-size: 11.5px;
  color: var(--ink-3);
}

.detail__desc {
  font-size: 13.5px;
  line-height: 1.8;
  color: var(--ink-2);
  white-space: pre-wrap;
}

.detail__want {
  font-size: 12.5px;
  color: var(--accent-d);
  background: var(--accent-soft);
  border-radius: 9px;
  padding: 8px 12px;
}

.detail__done {
  font-size: 12px;
  color: var(--ok-text);
}

.detail__actions {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
  padding-top: 4px;
}

.apply-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
}

.res-kind {
  height: 21px;
  padding: 0 8px;
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  font-size: 10.5px;
  background: var(--sand);
  color: var(--ink-2);
}

.res-kind--give {
  background: var(--olive-soft);
  color: var(--ok-text);
}

.res-kind--borrow {
  background: #EAF0F4;
  color: #45606F;
}

.res-kind--swap {
  background: var(--gold-soft);
  color: var(--warn-text);
}

.requests {
  border-top: 1px solid var(--line-soft);
  padding-top: 16px;
}

.requests__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 10px;
}

.requests__title {
  font-size: 15px;
}

.requests__count {
  font-size: 12px;
  color: var(--ink-3);
}

.requests__hint {
  margin-top: 10px;
  font-size: 12px;
  color: var(--ink-3);
}

.req-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  list-style: none;
  margin: 0;
  padding: 0;
}

.req {
  display: flex;
  gap: 10px;
  padding: 12px;
  border: 1px solid var(--line-soft);
  border-radius: 11px;
  background: #FFFDFA;
}

.req__body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.req__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.req__name {
  font-size: 13px;
  font-weight: 500;
}

.req__msg {
  font-size: 12.5px;
  color: var(--ink-2);
  line-height: 1.65;
}

.req__time {
  font-size: 11px;
  color: var(--ink-3);
}

.req__confirm {
  font-size: 11px;
  color: var(--ink-3);
}

.req__actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 4px;
}

.req__hint {
  font-size: 11.5px;
  color: var(--ink-3);
}

@media (max-width: 700px) {
  .detail__hero {
    aspect-ratio: 16 / 9;
  }

  .detail__actions .btn {
    height: 44px;
  }
}
</style>
