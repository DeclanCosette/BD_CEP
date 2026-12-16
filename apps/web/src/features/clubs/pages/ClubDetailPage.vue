<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useInfiniteList } from '@/composables/useInfinite';
import { usePermission } from '@/composables/usePermission';
import { useSessionStore } from '@/stores/session';
import { useToast } from '@/composables/useToast';
import { ApiError } from '@/api/client';
import { formatDate, formatTime, monthDay, weekday } from '@/lib/date';
import { formatNumber } from '@/lib/format';
import BaseAvatar from '@/components/base/BaseAvatar.vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseProgress from '@/components/base/BaseProgress.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import {
  cancelRsvp,
  getClub,
  joinClub,
  leaveClub,
  listClubActivities,
  rsvpActivity,
  type ActivityListFilter,
  type ActivitySummary,
  type ClubDetail,
} from '../api';

type StatusFilter = 'upcoming' | 'past' | 'all' | 'draft';

const route = useRoute();
const router = useRouter();
const session = useSessionStore();
const { can } = usePermission();
const { success, error: toastError } = useToast();

const clubId = computed(() => String(route.params.id ?? ''));

const club = ref<ClubDetail | null>(null);
const loading = ref(true);
const loadError = ref<unknown>(null);

async function loadClub() {
  loading.value = true;
  loadError.value = null;
  try {
    club.value = await getClub(clubId.value);
    if (status.value === 'draft' && !canManageActivities.value) status.value = 'upcoming';
    await list.reload();
  } catch (err) {
    loadError.value = err;
  } finally {
    loading.value = false;
  }
}

const canManageActivities = computed(() => !!club.value?.canManage && can('clubs.activity.manage'));

const FILTERS = computed<Array<{ key: StatusFilter; label: string }>>(() => {
  const base: Array<{ key: StatusFilter; label: string }> = [
    { key: 'upcoming', label: '进行中' },
    { key: 'past', label: '已结束' },
  ];
  if (canManageActivities.value) {
    base.push({ key: 'draft', label: '草稿' });
    base.push({ key: 'all', label: '全部' });
  }
  return base;
});

function normalizeStatus(value: unknown): StatusFilter {
  if (value === 'past' || value === 'all' || value === 'draft') return value;
  return 'upcoming';
}

const status = ref<StatusFilter>(normalizeStatus(route.query.status));

const list = useInfiniteList<ActivitySummary>(
  (cursor) =>
    listClubActivities(clubId.value, {
      status: status.value as ActivityListFilter,
      includeArchived: !!club.value?.canManage,
      cursor,
      limit: 20,
    }),
  { immediate: false },
);

function changeStatus(next: StatusFilter) {
  if (status.value === next) return;
  status.value = next;
  void router.replace({
    query: { ...route.query, status: next === 'upcoming' ? undefined : next },
  });
  void list.reload();
}

watch(clubId, () => {
  void loadClub();
});

watch(
  () => route.query.status,
  (value) => {
    const next = normalizeStatus(value);
    if (next !== status.value) {
      status.value = next;
      void list.reload();
    }
  },
);

watch(canManageActivities, (value) => {
  if (!value && status.value === 'draft') changeStatus('upcoming');
});

void loadClub();

const joining = ref(false);

async function toggleMembership() {
  if (!club.value || joining.value || !can('clubs.join')) return;
  joining.value = true;
  try {
    if (club.value.viewerJoined) {
      if (!session.user) return;
      const res = await leaveClub(club.value.id, session.user.id);
      club.value.viewerJoined = false;
      club.value.memberCount = res.memberCount;
      club.value.stats.memberCount = res.memberCount;
    } else {
      const res = await joinClub(club.value.id);
      club.value.viewerJoined = true;
      club.value.memberCount = res.memberCount;
      club.value.stats.memberCount = res.memberCount;
    }
  } catch (err) {
    toastError(errorText(err));
  } finally {
    joining.value = false;
  }
}

const busyActivityId = ref<string | null>(null);

async function toggleRsvp(activity: ActivitySummary, event: MouseEvent) {
  event.stopPropagation();
  if (!club.value || busyActivityId.value) return;
  busyActivityId.value = activity.id;
  try {
    if (activity.viewerSignupStatus === 'joined' || activity.viewerSignupStatus === 'waitlist') {
      const res = await cancelRsvp(club.value.id, activity.id);
      activity.viewerSignupStatus = null;
      activity.waitlistPosition = null;
      activity.joinedCount = res.joinedCount;
      activity.waitlistCount = res.waitlistCount;
      activity.canRsvp = true;
      success('已取消报名');
    } else {
      const res = await rsvpActivity(club.value.id, activity.id);
      activity.viewerSignupStatus = res.status;
      activity.waitlistPosition = res.waitlistPosition;
      activity.joinedCount = res.joinedCount;
      activity.waitlistCount = res.waitlistCount;
      activity.canRsvp = false;
      success(res.status === 'waitlist' ? `已加入候补第 ${res.waitlistPosition} 位` : '报名成功');
    }
  } catch (err) {
    toastError(errorText(err));
  } finally {
    busyActivityId.value = null;
  }
}

function rsvpLabel(activity: ActivitySummary): string {
  if (activity.viewerSignupStatus === 'joined') return '已报名';
  if (activity.viewerSignupStatus === 'waitlist') return '取消候补';
  if (activity.status === 'draft') return '草稿';
  if (activity.status === 'ended' || activity.status === 'cancelled') return '已结束';
  if (activity.joinedCount >= activity.quota) {
    return activity.waitlistEnabled ? '加入候补' : '已满';
  }
  return '报名';
}

function rsvpDisabled(activity: ActivitySummary): boolean {
  if (activity.viewerSignupStatus) return false;
  if (activity.status === 'draft' || activity.status === 'ended' || activity.status === 'cancelled') {
    return true;
  }
  if (activity.archivedAt) return true;
  if (activity.joinedCount >= activity.quota && !activity.waitlistEnabled) return true;
  return !activity.canRsvp;
}

const STATUS_LABEL: Record<ActivitySummary['status'], string> = {
  draft: '草稿',
  published: '报名中',
  ongoing: '进行中',
  ended: '已结束',
  cancelled: '已取消',
};

function statusTone(activity: ActivitySummary): string {
  if (activity.status === 'ended' || activity.status === 'cancelled') return 'is-mute';
  if (activity.status === 'draft') return 'is-warn';
  if (activity.joinedCount >= activity.quota) return 'is-warn';
  return 'is-ok';
}

function openActivity(activity: ActivitySummary) {
  void router.push(`/clubs/${clubId.value}/activities/${activity.id}`);
}

function errorText(err: unknown): string {
  return err instanceof ApiError ? err.message : '加载失败，请稍后重试';
}

const memberAvatars = computed(() => {
  const members = club.value?.members ?? [];
  if (members.length) return members.slice(0, 8);
  if (club.value?.owner) {
    return [{ id: club.value.owner.id, displayName: club.value.owner.displayName, avatarUrl: null }];
  }
  return [];
});

function clubIcon(): string {
  if (!club.value) return '社';
  return club.value.icon?.trim() || club.value.name.slice(0, 1);
}
</script>

<template>
  <div class="club-detail">
    <div v-if="loadError" class="card club-detail__error">
      <BaseEmpty title="社团不存在或无权查看" desc="它可能已被移除，或链接有误。" icon="club">
        <BaseButton size="sm" variant="ghost" style="margin-top: 6px" @click="router.push('/clubs')">
          返回社团列表
        </BaseButton>
      </BaseEmpty>
    </div>

    <template v-else-if="loading || !club">
      <div class="card club-hero club-hero--skeleton">
        <BaseSkeleton width="64px" height="64px" rounded="50%" />
        <div class="club-hero__text">
          <BaseSkeleton width="40%" height="20px" />
          <BaseSkeleton width="70%" height="13px" />
        </div>
      </div>
      <div class="card" style="margin-top: 16px; padding: 20px">
        <BaseSkeleton width="100%" height="64px" />
      </div>
    </template>

    <template v-else>
      <nav class="club-crumb" aria-label="面包屑">
        <router-link to="/clubs">活动与俱乐部</router-link>
        <span aria-hidden="true">/</span>
        <span>{{ club.name }}</span>
      </nav>

      <section class="club-hero">
        <div class="club-hero__cover">
          <span class="club-hero__icon">{{ clubIcon() }}</span>
        </div>
        <div class="club-hero__text">
          <p class="eyebrow">社团 · {{ club.viewerJoined ? '已加入' : '欢迎了解' }}</p>
          <h1 class="club-hero__name">{{ club.name }}</h1>
          <p class="club-hero__desc">{{ club.description }}</p>
          <div class="club-hero__stats">
            <span><strong>{{ formatNumber(club.stats.memberCount) }}</strong> 位成员</span>
            <span><strong>{{ club.stats.activityCount }}</strong> 场活动</span>
            <span v-if="club.stats.upcomingCount"><strong>{{ club.stats.upcomingCount }}</strong> 场进行中</span>
            <span class="club-hero__owner">主理人 · {{ club.owner.displayName }}</span>
          </div>
          <div class="club-hero__members">
            <div class="avatar-stack">
              <BaseAvatar
                v-for="member in memberAvatars"
                :key="member.id"
                :name="member.displayName"
                :src="member.avatarUrl"
                :seed="member.id"
                size="sm"
              />
              <span v-if="club.memberCount > memberAvatars.length" class="avatar-stack__more">
                +{{ club.memberCount - memberAvatars.length }}
              </span>
            </div>
          </div>
        </div>
        <div class="club-hero__actions">
          <BaseButton
            v-if="can('clubs.join') && (club.viewerJoined || club.canJoin)"
            :variant="club.viewerJoined ? 'ghost' : 'primary'"
            :loading="joining"
            @click="toggleMembership"
          >
            {{ club.viewerJoined ? '退出社团' : '加入社团' }}
          </BaseButton>
          <span v-else-if="club.viewerJoined" class="club-hero__badge">
            <BaseIcon name="check" :size="14" />
            已加入
          </span>
          <span v-if="club.canManage" class="club-hero__badge club-hero__badge--soft">主理人</span>
        </div>
      </section>

      <section class="club-activities">
        <div class="club-activities__head">
          <h2 class="club-activities__title">社团活动</h2>
          <div class="club-activities__chips" role="tablist" aria-label="活动筛选">
            <button
              v-for="item in FILTERS"
              :key="item.key"
              type="button"
              class="club-chip"
              :class="{ 'is-active': status === item.key }"
              role="tab"
              :aria-selected="status === item.key"
              @click="changeStatus(item.key)"
            >
              {{ item.label }}
            </button>
          </div>
        </div>

        <div v-if="list.error.value" class="card club-activities__error" role="alert">
          <p>{{ errorText(list.error.value) }}</p>
          <BaseButton size="sm" @click="list.reload()">重试</BaseButton>
        </div>

        <div v-else-if="list.loading.value" class="act-list">
          <div v-for="i in 3" :key="i" class="card act-card act-card--skeleton">
            <BaseSkeleton width="54px" height="54px" rounded="10px" />
            <BaseSkeleton width="60%" height="16px" />
          </div>
        </div>

        <div v-else-if="list.items.value.length === 0" class="card">
          <BaseEmpty title="这个社团还没有活动" desc="主理人发布活动后，会出现在这里。" icon="calendar" />
        </div>

        <div v-else class="act-list">
          <article
            v-for="activity in list.items.value"
            :key="activity.id"
            class="card act-card"
            :class="{ 'is-past': activity.status === 'ended' || activity.status === 'cancelled' }"
            role="link"
            tabindex="0"
            @click="openActivity(activity)"
            @keydown.enter="openActivity(activity)"
          >
            <div class="act-card__date">
              <span class="act-card__day">{{ monthDay(activity.startAt).day }}</span>
              <span class="act-card__month">{{ monthDay(activity.startAt).month }}</span>
              <span class="act-card__weekday">{{ weekday(activity.startAt) }}</span>
            </div>
            <div class="act-card__body">
              <div class="act-card__title-row">
                <h3 class="act-card__title">{{ activity.title }}</h3>
                <span class="act-pill" :class="statusTone(activity)">
                  {{ STATUS_LABEL[activity.status] }}
                </span>
                <span v-if="activity.viewerSignupStatus === 'waitlist'" class="act-pill is-warn">
                  候补第 {{ activity.waitlistPosition }} 位
                </span>
                <span v-else-if="activity.viewerSignupStatus === 'joined'" class="act-pill is-ok">
                  已报名
                </span>
              </div>
              <p class="act-card__meta">
                <span><BaseIcon name="calendar" :size="13" /> {{ formatDate(activity.startAt, false) }} {{ formatTime(activity.startAt) }}–{{ formatTime(activity.endAt) }}</span>
                <span><BaseIcon name="pin" :size="13" /> {{ activity.place }}</span>
                <span><BaseIcon name="users" :size="13" /> {{ activity.joinedCount }}/{{ activity.quota }}</span>
              </p>
              <div class="act-card__quota">
                <BaseProgress :value="activity.joinedCount" :max="activity.quota" :olive="activity.joinedCount < activity.quota" />
                <span v-if="activity.waitlistCount" class="act-card__waitlist">候补 {{ activity.waitlistCount }} 人</span>
              </div>
            </div>
            <div class="act-card__actions">
              <BaseButton
                v-if="can('clubs.join')"
                size="sm"
                :variant="activity.viewerSignupStatus ? 'ghost' : 'soft'"
                :disabled="rsvpDisabled(activity)"
                :loading="busyActivityId === activity.id"
                @click="(event) => toggleRsvp(activity, event)"
              >
                {{ rsvpLabel(activity) }}
              </BaseButton>
            </div>
          </article>

          <div v-if="list.hasMore.value" class="club-activities__more">
            <BaseButton variant="ghost" :loading="list.loadingMore.value" @click="list.loadMore()">
              加载更多
            </BaseButton>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.club-crumb {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 14px;
  font-size: 12.5px;
  color: var(--ink-3);
}

.club-crumb a {
  color: var(--ink-2);
  text-decoration: none;
}

.club-crumb a:hover {
  color: var(--accent);
}

.club-hero {
  display: flex;
  gap: 22px;
  padding: 22px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r-lg);
  box-shadow: var(--sh-1);
  margin-bottom: 26px;
}

.club-hero--skeleton {
  align-items: center;
}

.club-hero__cover {
  flex: 0 0 auto;
  width: 104px;
  height: 104px;
  border-radius: var(--r);
  background: var(--sand);
  display: grid;
  place-items: center;
}

.club-hero__icon {
  width: 62px;
  height: 62px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--card);
  border: 1px solid var(--line);
  color: var(--accent);
  font-family: var(--serif);
  font-size: 26px;
}

.club-hero__text {
  flex: 1;
  min-width: 0;
}

.club-hero__name {
  font-family: var(--serif);
  font-size: clamp(22px, 2.6vw, 28px);
  font-weight: 600;
  color: var(--ink);
}

.club-hero__desc {
  margin-top: 8px;
  font-size: 13.5px;
  line-height: 1.7;
  color: var(--ink-2);
  max-width: 640px;
}

.club-hero__stats {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  margin-top: 12px;
  font-size: 12.5px;
  color: var(--ink-3);
}

.club-hero__stats strong {
  font-family: var(--serif);
  font-size: 15px;
  color: var(--ink);
}

.club-hero__owner {
  padding-left: 16px;
  border-left: 1px solid var(--line);
}

.club-hero__members {
  margin-top: 14px;
}

.avatar-stack {
  display: flex;
  align-items: center;
}

.avatar-stack :deep(.avatar) {
  margin-left: -7px;
  border: 2px solid var(--card);
}

.avatar-stack :deep(.avatar:first-child) {
  margin-left: 0;
}

.avatar-stack__more {
  margin-left: 6px;
  font-size: 12px;
  color: var(--ink-3);
}

.club-hero__actions {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  flex: 0 0 auto;
}

.club-hero__badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 12px;
  border-radius: 999px;
  background: var(--olive-soft);
  color: var(--olive);
  font-size: 12px;
}

.club-hero__badge--soft {
  background: var(--sand);
  color: var(--ink-2);
}

.club-detail__error {
  padding: 40px 20px;
}

.club-activities__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.club-activities__title {
  font-family: var(--serif);
  font-size: 19px;
  font-weight: 600;
  color: var(--ink);
}

.club-activities__chips {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.club-chip {
  height: 30px;
  padding: 0 13px;
  border-radius: 999px;
  background: var(--card);
  border: 1px solid var(--line);
  color: var(--ink-2);
  font-size: 12.5px;
}

.club-chip.is-active {
  background: var(--ink);
  border-color: var(--ink);
  color: #FBF7F1;
}

.act-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.act-card {
  display: flex;
  gap: 16px;
  padding: 16px 18px;
  cursor: pointer;
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

.act-card:hover {
  border-color: #E0CDB9;
  box-shadow: var(--sh-2);
}

.act-card.is-past {
  opacity: 0.62;
}

.act-card--skeleton {
  align-items: center;
  cursor: default;
  pointer-events: none;
}

.act-card__date {
  flex: 0 0 auto;
  width: 58px;
  padding: 8px 0;
  border-radius: 10px;
  background: var(--sand);
  display: flex;
  flex-direction: column;
  align-items: center;
  align-self: flex-start;
}

.act-card__day {
  font-family: var(--serif);
  font-size: 22px;
  font-weight: 600;
  line-height: 1.1;
  color: var(--accent);
}

.act-card__month {
  font-size: 11px;
  color: var(--ink-2);
}

.act-card__weekday {
  margin-top: 2px;
  font-size: 10.5px;
  color: var(--ink-3);
}

.act-card__body {
  flex: 1;
  min-width: 0;
}

.act-card__title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.act-card__title {
  font-size: 15.5px;
  font-weight: 500;
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.act-pill {
  padding: 1px 8px;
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

.act-card__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  margin-top: 7px;
  font-size: 12px;
  color: var(--ink-2);
}

.act-card__meta > span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
}

.act-card__quota {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 10px;
}

.act-card__quota :deep(.progress) {
  max-width: 260px;
}

.act-card__waitlist {
  font-size: 11px;
  color: var(--gold);
  white-space: nowrap;
}

.act-card__actions {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
}

.club-activities__more {
  display: flex;
  justify-content: center;
  padding: 10px 0;
}

.club-activities__error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 20px;
  color: var(--ink-2);
}

@media (max-width: 980px) {
  .club-hero {
    flex-wrap: wrap;
  }

  .club-hero__actions {
    flex-direction: row;
    align-items: center;
    width: 100%;
    justify-content: flex-end;
  }
}

@media (max-width: 700px) {
  .club-hero {
    padding: 16px;
    gap: 14px;
  }

  .club-hero__cover {
    width: 64px;
    height: 64px;
  }

  .club-hero__icon {
    width: 44px;
    height: 44px;
    font-size: 20px;
  }

  .act-card {
    flex-wrap: wrap;
    padding: 12px;
    gap: 12px;
  }

  .act-card__actions {
    width: 100%;
    justify-content: flex-end;
  }

  .act-card__meta {
    gap: 8px;
  }
}
</style>
