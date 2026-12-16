<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import { ApiError } from '@/api/client';
import { formatDate, formatDateTime, formatTime, monthDay, weekday } from '@/lib/date';
import BaseAvatar from '@/components/base/BaseAvatar.vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseProgress from '@/components/base/BaseProgress.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import RichBody from '@/components/base/RichBody.vue';
import ActivityFormModal from '../components/ActivityFormModal.vue';
import {
  cancelActivity,
  cancelRsvp,
  getActivity,
  rsvpActivity,
  updateActivity,
  type ActivityDetail,
  type ActivityStatus,
  type CreateActivityInput,
} from '../api';

const route = useRoute();
const router = useRouter();
const { can } = usePermission();
const { success, error: toastError } = useToast();

const clubId = computed(() => String(route.params.clubId ?? ''));
const activityId = computed(() => String(route.params.id ?? ''));

const activity = ref<ActivityDetail | null>(null);
const loading = ref(true);
const loadError = ref<unknown>(null);

async function load() {
  loading.value = true;
  loadError.value = null;
  try {
    activity.value = await getActivity(clubId.value, activityId.value);
  } catch (err) {
    loadError.value = err;
  } finally {
    loading.value = false;
  }
}

void load();

const STATUS_LABEL: Record<ActivityStatus, string> = {
  draft: '草稿',
  published: '报名中',
  ongoing: '进行中',
  ended: '已结束',
  cancelled: '已取消',
};

const signupStatus = computed(() => activity.value?.viewer.status ?? null);
const isFull = computed(() => {
  if (!activity.value) return false;
  return activity.value.joinedCount >= activity.value.quota;
});

const signupLabel = computed(() => {
  const act = activity.value;
  if (!act) return '';
  if (act.viewer.status === 'joined') return '取消报名';
  if (act.viewer.status === 'waitlist') return '取消候补';
  if (act.status === 'draft') return '草稿';
  if (act.status === 'ended' || act.status === 'cancelled') return '已结束';
  if (isFull.value) return act.waitlistEnabled ? '加入候补' : '名额已满';
  return '报名参加';
});

const signupDisabled = computed(() => {
  const act = activity.value;
  if (!act) return true;
  if (act.viewer.status) return !act.viewer.canCancel;
  if (act.status === 'draft' || act.status === 'ended' || act.status === 'cancelled') return true;
  if (act.archivedAt) return true;
  if (isFull.value && !act.waitlistEnabled) return true;
  return !act.canRsvp;
});

const busy = ref(false);

async function toggleRsvp() {
  const act = activity.value;
  if (!act || busy.value || signupDisabled.value) return;
  busy.value = true;
  try {
    if (act.viewer.status) {
      const res = await cancelRsvp(act.clubId, act.id);
      act.viewer.signupId = null;
      act.viewer.status = null;
      act.viewer.waitlistPosition = null;
      act.viewer.canCancel = false;
      act.joinedCount = res.joinedCount;
      act.waitlistCount = res.waitlistCount;
      act.canRsvp = true;
      success('已取消报名');
    } else {
      const res = await rsvpActivity(act.clubId, act.id);
      act.viewer.signupId = res.signupId;
      act.viewer.status = res.status;
      act.viewer.waitlistPosition = res.waitlistPosition;
      act.viewer.canCancel = true;
      act.joinedCount = res.joinedCount;
      act.waitlistCount = res.waitlistCount;
      act.canRsvp = false;
      success(res.status === 'waitlist' ? `已加入候补第 ${res.waitlistPosition} 位` : '报名成功');
    }
  } catch (err) {
    toastError(errorText(err));
  } finally {
    busy.value = false;
  }
}

const statusTone = computed(() => {
  const act = activity.value;
  if (!act) return 'is-mute';
  if (act.status === 'ended' || act.status === 'cancelled') return 'is-mute';
  if (act.status === 'draft') return 'is-warn';
  if (isFull.value) return 'is-warn';
  return 'is-ok';
});

const remaining = computed(() => {
  const act = activity.value;
  if (!act) return 0;
  return Math.max(0, act.quota - act.joinedCount);
});

const myStateText = computed(() => {
  const act = activity.value;
  if (!act) return '';
  if (act.viewer.status === 'joined') return '你已报名，届时请准时到场。';
  if (act.viewer.status === 'waitlist') {
    return `你排在候补第 ${act.viewer.waitlistPosition ?? '—'} 位，有人取消会自动转正并通知你。`;
  }
  if (act.status === 'ended') return '这场活动已经结束了。';
  if (act.status === 'cancelled') return act.cancelledReason || '活动已取消。';
  if (isFull.value && !act.waitlistEnabled) return '名额已满，本次未开放候补。';
  return `报名截止 ${formatDateTime(act.rsvpDeadlineAt)}，请提前安排时间。`;
});

const rosterItems = computed(() => activity.value?.rosterPreview.items ?? []);
const rosterTotal = computed(() => activity.value?.rosterPreview.total ?? 0);

function errorText(err: unknown): string {
  return err instanceof ApiError ? err.message : '加载失败，请稍后重试';
}

function backToClub() {
  void router.push(`/clubs/${clubId.value}`);
}

const editOpen = ref(false);
const editing = ref(false);
const cancelOpen = ref(false);
const cancelling = ref(false);
const cancelReason = ref('');
const actionError = ref('');

async function submitEdit(input: CreateActivityInput & { clubId: string }) {
  const act = activity.value;
  if (!act || editing.value) return;
  editing.value = true;
  actionError.value = '';
  try {
    await updateActivity(
      act.clubId,
      act.id,
      {
        title: input.title,
        description: input.description,
        startAt: input.startAt,
        endAt: input.endAt,
        place: input.place,
        quota: input.quota,
        waitlistEnabled: input.waitlistEnabled,
      },
      act.version,
    );
    editOpen.value = false;
    success('活动已更新');
    await load();
  } catch (err) {
    actionError.value = errorText(err);
    toastError(actionError.value);
  } finally {
    editing.value = false;
  }
}

function openCancel() {
  cancelReason.value = '';
  actionError.value = '';
  cancelOpen.value = true;
}

async function submitCancel() {
  const act = activity.value;
  if (!act || cancelling.value) return;
  const reason = cancelReason.value.trim();
  if (reason.length < 1) {
    actionError.value = '请填写取消理由';
    return;
  }
  cancelling.value = true;
  actionError.value = '';
  try {
    await cancelActivity(act.clubId, act.id, reason);
    cancelOpen.value = false;
    success('活动已取消');
    await load();
  } catch (err) {
    actionError.value = errorText(err);
    toastError(actionError.value);
  } finally {
    cancelling.value = false;
  }
}
</script>

<template>
  <div class="activity-page">
    <div v-if="loadError" class="card activity-page__error">
      <BaseEmpty title="活动不存在或无权查看" desc="它可能已被取消、归档，或链接有误。" icon="calendar">
        <BaseButton size="sm" variant="ghost" style="margin-top: 6px" @click="backToClub">
          返回社团
        </BaseButton>
      </BaseEmpty>
    </div>

    <div v-else-if="loading || !activity" class="card activity-skeleton">
      <BaseSkeleton width="46%" height="24px" />
      <BaseSkeleton width="70%" height="14px" />
      <BaseSkeleton width="100%" height="90px" />
    </div>

    <template v-else>
      <nav class="activity-crumb" aria-label="面包屑">
        <router-link to="/clubs">活动与俱乐部</router-link>
        <span aria-hidden="true">/</span>
        <router-link :to="`/clubs/${clubId}`">社团活动</router-link>
        <span aria-hidden="true">/</span>
        <span>{{ activity.title }}</span>
      </nav>

      <section class="activity-hero">
        <div class="activity-hero__date">
          <span class="activity-hero__day">{{ monthDay(activity.startAt).day }}</span>
          <span class="activity-hero__weekday">{{ weekday(activity.startAt) }}</span>
        </div>
        <div class="activity-hero__text">
          <div class="activity-hero__title-row">
            <h1 class="activity-hero__title">{{ activity.title }}</h1>
            <span class="act-pill" :class="statusTone">{{ STATUS_LABEL[activity.status] }}</span>
          </div>
          <p class="activity-hero__meta">
            <span><BaseIcon name="clock" :size="14" /> {{ formatDate(activity.startAt) }} {{ formatTime(activity.startAt) }}–{{ formatTime(activity.endAt) }}</span>
            <span><BaseIcon name="pin" :size="14" /> {{ activity.place }}</span>
            <span><BaseIcon name="user" :size="14" /> 发起人 {{ activity.createdBy.displayName }}</span>
          </p>
        </div>
        <div class="activity-hero__actions">
          <BaseButton
            v-if="activity.manager?.canEdit"
            size="sm"
            variant="soft"
            @click="editOpen = true"
          >
            编辑活动
          </BaseButton>
          <BaseButton
            v-if="activity.manager?.canCancel"
            size="sm"
            variant="ghost"
            @click="openCancel"
          >
            取消活动
          </BaseButton>
          <BaseButton
            v-if="can('clubs.join') && activity.status !== 'draft'"
            :variant="signupStatus ? 'ghost' : 'primary'"
            :disabled="signupDisabled"
            :loading="busy"
            @click="toggleRsvp"
          >
            {{ signupLabel }}
          </BaseButton>
        </div>
      </section>

      <div class="activity-layout">
        <div class="activity-main">
          <section class="card activity-quota">
            <div class="activity-quota__head">
              <h2 class="activity-section__title">名额</h2>
              <span class="activity-quota__count">
                <strong>{{ activity.joinedCount }}</strong> / {{ activity.quota }} 人
              </span>
            </div>
            <BaseProgress
              :value="activity.joinedCount"
              :max="activity.quota"
              :olive="remaining > 0"
              label="报名进度"
            />
            <div class="activity-quota__meta">
              <span v-if="remaining > 0">还剩 {{ remaining }} 个名额</span>
              <span v-else class="activity-quota__full">名额已满</span>
              <span v-if="activity.waitlistCount">候补 {{ activity.waitlistCount }} 人</span>
              <span>报名截止 {{ formatDateTime(activity.rsvpDeadlineAt) }}</span>
            </div>
            <p class="activity-quota__mine">{{ myStateText }}</p>
          </section>

          <section class="card activity-desc">
            <h2 class="activity-section__title">活动说明</h2>
            <RichBody :body="activity.description || '主理人还没有补充活动说明。'" />
          </section>
        </div>

        <aside class="activity-side">
          <section class="card activity-roster">
            <div class="activity-roster__head">
              <h2 class="activity-section__title">已报名</h2>
              <span class="activity-roster__total">{{ rosterTotal }} 人</span>
            </div>
            <div v-if="rosterItems.length" class="activity-roster__stack">
              <div
                v-for="person in rosterItems"
                :key="person.userId"
                class="activity-roster__person"
              >
                <BaseAvatar
                  :name="person.displayName"
                  :src="person.avatarUrl"
                  :seed="person.userId"
                  size="sm"
                />
                <span>{{ person.displayName }}</span>
              </div>
            </div>
            <p v-else class="activity-roster__empty">还没有人报名，来当第一个吧。</p>
            <p v-if="rosterTotal > rosterItems.length" class="activity-roster__more">
              还有 {{ rosterTotal - rosterItems.length }} 位同事也在
            </p>
          </section>

          <section class="card activity-tips">
            <h2 class="activity-section__title">温馨提示</h2>
            <ul>
              <li>活动开始前 24 小时截止报名，截止后如需变动请联系主理人。</li>
              <li>名额满后自动进入候补，有人取消会按顺序转正并通知你。</li>
              <li>活动免费，场地与费用由工会线下安排。</li>
            </ul>
          </section>
        </aside>
      </div>
    </template>

    <ActivityFormModal
      v-model:open="editOpen"
      :activity="activity"
      :loading="editing"
      @submit="submitEdit"
    />

    <BaseModal
      v-model:open="cancelOpen"
      title="取消活动"
      size="sm"
      labelled-by="cancel-activity-title"
    >
      <div class="cancel-dialog">
        <p class="cancel-dialog__copy">
          取消后，所有已报名和候补的同事都会收到通知。此操作不可撤销。
        </p>
        <BaseTextarea
          v-model="cancelReason"
          label="取消理由"
          placeholder="例如：场地临时不可用，活动改期"
          :rows="3"
          :maxlength="200"
          :error="actionError"
        />
      </div>
      <template #footer="{ close }">
        <BaseButton variant="ghost" :disabled="cancelling" @click="close">再想想</BaseButton>
        <BaseButton variant="primary" :loading="cancelling" @click="submitCancel">确认取消</BaseButton>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.activity-crumb {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
  font-size: 12.5px;
  color: var(--ink-3);
}

.activity-crumb a {
  color: var(--ink-2);
  text-decoration: none;
}

.activity-crumb a:hover {
  color: var(--accent);
}

.activity-hero {
  display: flex;
  align-items: flex-start;
  gap: 18px;
  padding: 22px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r-lg);
  box-shadow: var(--sh-1);
  margin-bottom: 20px;
}

.activity-hero__date {
  flex: 0 0 auto;
  width: 64px;
  padding: 10px 0;
  border-radius: var(--r);
  background: var(--sand);
  display: flex;
  flex-direction: column;
  align-items: center;
}

.activity-hero__day {
  font-family: var(--serif);
  font-size: 22px;
  font-weight: 600;
  color: var(--accent);
}

.activity-hero__weekday {
  margin-top: 2px;
  font-size: 11px;
  color: var(--ink-2);
}

.activity-hero__text {
  flex: 1;
  min-width: 0;
}

.activity-hero__title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.activity-hero__title {
  font-family: var(--serif);
  font-size: clamp(21px, 2.6vw, 27px);
  font-weight: 600;
  color: var(--ink);
  line-height: 1.3;
}

.activity-hero__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 10px;
  font-size: 12.5px;
  color: var(--ink-2);
}

.activity-hero__meta > span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.activity-hero__actions {
  flex: 0 0 auto;
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}

.cancel-dialog {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.cancel-dialog__copy {
  font-size: 13px;
  line-height: 1.7;
  color: var(--ink-2);
}

.act-pill {
  padding: 1px 9px;
  border-radius: 999px;
  font-size: 11px;
  white-space: nowrap;
}

.act-pill.is-ok {
  background: var(--olive-soft);
  color: var(--olive);
}

.act-pill.is-warn {
  background: var(--sand);
  color: var(--gold);
}

.act-pill.is-mute {
  background: var(--sand);
  color: var(--ink-3);
}

.activity-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 16px;
  align-items: start;
}

.activity-main,
.activity-side {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.activity-section__title {
  font-family: var(--serif);
  font-size: 16px;
  font-weight: 600;
  color: var(--ink);
}

.activity-quota,
.activity-desc,
.activity-roster,
.activity-tips {
  padding: 18px 20px;
}

.activity-quota__head,
.activity-roster__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}

.activity-quota__count {
  font-size: 12.5px;
  color: var(--ink-3);
}

.activity-quota__count strong {
  font-family: var(--serif);
  font-size: 18px;
  color: var(--accent);
}

.activity-quota__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  margin-top: 10px;
  font-size: 12px;
  color: var(--ink-2);
}

.activity-quota__full {
  color: var(--gold);
}

.activity-quota__mine {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--ink-2);
}

.activity-desc :deep(.prose) {
  margin-top: 12px;
  font-size: 13.5px;
  line-height: 1.8;
  color: var(--ink-2);
}

.activity-roster__total {
  font-size: 12px;
  color: var(--ink-3);
}

.activity-roster__stack {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.activity-roster__person {
  display: flex;
  align-items: center;
  gap: 9px;
  font-size: 12.5px;
  color: var(--ink-2);
}

.activity-roster__empty,
.activity-roster__more {
  font-size: 12px;
  color: var(--ink-3);
}

.activity-roster__more {
  margin-top: 10px;
}

.activity-tips ul {
  margin: 12px 0 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--ink-2);
}

.activity-page__error {
  padding: 40px 20px;
}

.activity-skeleton {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 24px;
}

@media (max-width: 980px) {
  .activity-layout {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 700px) {
  .activity-hero {
    flex-wrap: wrap;
    padding: 16px;
    gap: 12px;
  }

  .activity-hero__actions {
    width: 100%;
  }

  .activity-hero__actions :deep(.btn) {
    width: 100%;
  }

  .activity-hero__meta {
    gap: 8px 14px;
  }

  .activity-quota,
  .activity-desc,
  .activity-roster,
  .activity-tips {
    padding: 14px 16px;
  }
}
</style>
