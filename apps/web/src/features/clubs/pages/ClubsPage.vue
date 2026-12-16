<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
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
import BaseInput from '@/components/base/BaseInput.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseProgress from '@/components/base/BaseProgress.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import ActivityFormModal from '../components/ActivityFormModal.vue';
import {
  cancelRsvp,
  createActivity,
  createClub,
  getClub,
  joinClub,
  leaveClub,
  listClubActivities,
  listClubs,
  rsvpActivity,
  type ActivityListFilter,
  type ActivitySummary,
  type ClubDetail,
  type ClubSummary,
  type CreateActivityInput,
} from '../api';

type StatusFilter = 'upcoming' | 'past' | 'all' | 'draft';

const route = useRoute();
const router = useRouter();
const session = useSessionStore();
const { can } = usePermission();
const { success, error: toastError } = useToast();

const clubs = ref<ClubSummary[]>([]);
const clubsLoading = ref(true);
const clubsError = ref<unknown>(null);
const joinedOnly = ref(false);
const selectedClubId = ref(String(route.params.id ?? ''));

const club = ref<ClubDetail | null>(null);
const loading = ref(false);
const loadError = ref<unknown>(null);

const canManageActivities = computed(() => !!club.value?.canManage);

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
    listClubActivities(selectedClubId.value, {
      status: status.value as ActivityListFilter,
      includeArchived: !!club.value?.canManage,
      cursor,
      limit: 20,
    }),
  { immediate: false },
);

const visibleClubs = computed(() =>
  joinedOnly.value ? clubs.value.filter((item) => item.viewerJoined) : clubs.value,
);

function iconText(item: ClubSummary): string {
  return item.icon?.trim() || item.name.slice(0, 1);
}

function syncClubSummary(detail: ClubDetail) {
  const summary = clubs.value.find((item) => item.id === detail.id);
  if (!summary) return;
  summary.name = detail.name;
  summary.icon = detail.icon;
  summary.description = detail.description;
  summary.memberCount = detail.memberCount;
  summary.activityCount = detail.activityCount;
  summary.viewerJoined = detail.viewerJoined;
  summary.owner = detail.owner;
  summary.nextActivityAt = detail.nextActivityAt;
  summary.members = detail.members;
}

async function loadClub(id: string) {
  if (!id) {
    club.value = null;
    loading.value = false;
    return;
  }
  loading.value = true;
  loadError.value = null;
  try {
    const detail = await getClub(id);
    club.value = detail;
    syncClubSummary(detail);
    if (status.value === 'draft' && !canManageActivities.value) status.value = 'upcoming';
    await list.reload();
  } catch (err) {
    club.value = null;
    loadError.value = err;
  } finally {
    loading.value = false;
  }
}

async function loadClubs() {
  clubsLoading.value = true;
  clubsError.value = null;
  try {
    const page = await listClubs({ limit: 100 });
    clubs.value = page.items;
    const selectedExists = clubs.value.some((item) => item.id === selectedClubId.value);
    if (!selectedExists) {
      const first = visibleClubs.value[0] ?? clubs.value[0];
      selectedClubId.value = first?.id ?? '';
    }
  } catch (err) {
    clubsError.value = err;
  } finally {
    clubsLoading.value = false;
  }
}

function selectClub(id: string) {
  if (!id || id === selectedClubId.value) return;
  selectedClubId.value = id;
  void router.push({ path: `/clubs/${id}`, query: route.query });
}

watch(
  () => route.params.id,
  (value) => {
    const next = String(value ?? '');
    if (!next) {
      const first = visibleClubs.value[0] ?? clubs.value[0];
      if (first && selectedClubId.value !== first.id) selectedClubId.value = first.id;
      return;
    }
    if (next !== selectedClubId.value) selectedClubId.value = next;
  },
);

watch(
  selectedClubId,
  (id) => {
    void loadClub(id);
  },
  { immediate: true },
);

watch(joinedOnly, (value) => {
  if (!value) return;
  if (visibleClubs.value.some((item) => item.id === selectedClubId.value)) return;
  const first = visibleClubs.value[0];
  if (first) selectClub(first.id);
});

void loadClubs();

const canCreateClub = computed(() => can('clubs.manage'));
const canCreateActivity = computed(() => can('clubs.activity.create'));

function changeStatus(next: StatusFilter) {
  if (status.value === next) return;
  status.value = next;
  void router.replace({
    path: route.path,
    query: { ...route.query, status: next === 'upcoming' ? undefined : next },
  });
  void list.reload();
}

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
    syncClubSummary(club.value);
    if (joinedOnly.value && !visibleClubs.value.some((item) => item.id === selectedClubId.value)) {
      const first = visibleClubs.value[0];
      if (first) selectClub(first.id);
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
  void router.push(`/clubs/${activity.clubId}/activities/${activity.id}`);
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

const createOpen = ref(false);
const creating = ref(false);
const createForm = reactive({ name: '', icon: '', description: '' });

function openCreateClub() {
  createForm.name = '';
  createForm.icon = '';
  createForm.description = '';
  createOpen.value = true;
}

async function submitCreateClub() {
  if (creating.value) return;
  if (createForm.name.trim().length < 2) {
    toastError('社团名称至少 2 个字');
    return;
  }
  creating.value = true;
  try {
    const created = await createClub({
      name: createForm.name.trim(),
      icon: createForm.icon.trim() || undefined,
      description: createForm.description.trim() || undefined,
    });
    createOpen.value = false;
    success('社团已创建');
    await loadClubs();
    selectedClubId.value = created.id;
    await router.push({ path: `/clubs/${created.id}` });
  } catch (err) {
    toastError(errorText(err));
  } finally {
    creating.value = false;
  }
}

const activityFormOpen = ref(false);
const creatingActivity = ref(false);

function openCreateActivity() {
  if (!clubs.value.length) {
    toastError('请先创建一个社团');
    return;
  }
  activityFormOpen.value = true;
}

async function submitCreateActivity(input: CreateActivityInput & { clubId: string }) {
  if (creatingActivity.value) return;
  creatingActivity.value = true;
  const targetClubId = input.clubId || selectedClubId.value;
  try {
    const created = await createActivity(targetClubId, input);
    activityFormOpen.value = false;
    success('活动已发布');
    const target = clubs.value.find((item) => item.id === created.clubId);
    if (joinedOnly.value && !target?.viewerJoined) joinedOnly.value = false;
    if (created.clubId !== selectedClubId.value) {
      selectedClubId.value = created.clubId;
      await router.push({ path: `/clubs/${created.clubId}` });
    } else {
      await loadClub(created.clubId);
    }
  } catch (err) {
    toastError(errorText(err));
  } finally {
    creatingActivity.value = false;
  }
}

function backToClubList() {
  void router.push('/clubs');
}
</script>

<template>
  <div class="clubs-page">
    <header class="page-head">
      <div class="page-head__text">
        <h1 class="page-title">活动与俱乐部</h1>
        <p class="page-desc">下班后的一点热闹。找同好，约一场球，或者只是来坐坐。</p>
      </div>
      <div class="page-head__actions">
        <BaseButton v-if="canCreateClub" variant="ghost" @click="openCreateClub">
          <BaseIcon name="plus" :size="16" />
          创建社团
        </BaseButton>
        <BaseButton
          v-if="canCreateActivity"
          variant="primary"
          :disabled="!clubs.length"
          @click="openCreateActivity"
        >
          <BaseIcon name="plus" :size="16" />
          发布活动
        </BaseButton>
      </div>
    </header>

    <div v-if="clubsLoading" class="clubs-tabs clubs-tabs--skeleton" aria-hidden="true">
      <BaseSkeleton v-for="i in 5" :key="i" width="92px" height="38px" rounded="999px" />
    </div>
    <div v-else-if="clubsError" class="card clubs-error" role="alert">
      <p>{{ errorText(clubsError) }}</p>
      <BaseButton size="sm" @click="loadClubs()">重试</BaseButton>
    </div>
    <div v-else class="clubs-tabs-bar">
      <div class="clubs-tabs" role="tablist" aria-label="俱乐部">
        <button
          v-for="item in visibleClubs"
          :key="item.id"
          type="button"
          class="club-tab"
          :class="{ 'is-active': selectedClubId === item.id }"
          role="tab"
          :aria-selected="selectedClubId === item.id"
          @click="selectClub(item.id)"
        >
          <span class="club-tab__icon">{{ iconText(item) }}</span>
          <span class="club-tab__name">{{ item.name }}</span>
        </button>
        <span v-if="!visibleClubs.length" class="clubs-tabs__empty">暂无社团</span>
      </div>
      <label class="clubs-filter">
        <input v-model="joinedOnly" type="checkbox" />
        <span>只看我加入的</span>
      </label>
    </div>

    <div v-if="!clubsLoading && !clubsError && !visibleClubs.length" class="card clubs-empty">
      <BaseEmpty
        :title="joinedOnly ? '还没有加入社团' : '这里还没有社团'"
        :desc="joinedOnly ? '加入一个社团后，就能在这里快速找到它。' : '社团由主理人发起，欢迎毛遂自荐。'"
        icon="club"
      >
        <BaseButton v-if="joinedOnly" size="sm" variant="ghost" style="margin-top: 6px" @click="joinedOnly = false">
          看看全部社团
        </BaseButton>
        <BaseButton
          v-else-if="canCreateClub"
          size="sm"
          variant="primary"
          style="margin-top: 6px"
          @click="openCreateClub"
        >
          创建社团
        </BaseButton>
      </BaseEmpty>
    </div>

    <template v-else-if="selectedClubId">
      <div v-if="loadError" class="card club-detail__error">
        <BaseEmpty title="社团不存在或无权查看" desc="它可能已被移除，或链接有误。" icon="club">
          <BaseButton size="sm" variant="ghost" style="margin-top: 6px" @click="backToClubList">
            返回社团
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
        <section class="club-hero">
          <div class="club-hero__cover">
            <span class="club-hero__icon">{{ clubIcon() }}</span>
          </div>
          <div class="club-hero__text">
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
            <BaseEmpty title="这个社团还没有活动" desc="发起一场活动，让大家一起参与吧。" icon="calendar">
              <BaseButton
                v-if="canCreateActivity"
                size="sm"
                variant="primary"
                style="margin-top: 6px"
                @click="openCreateActivity"
              >
                发布活动
              </BaseButton>
            </BaseEmpty>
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
    </template>

    <ActivityFormModal
      v-model:open="activityFormOpen"
      :clubs="clubs"
      :default-club-id="selectedClubId"
      :loading="creatingActivity"
      @submit="submitCreateActivity"
    />

    <BaseModal v-model:open="createOpen" title="创建社团" size="sm" labelled-by="create-club-title">
      <div class="create-form">
        <BaseInput v-model="createForm.name" label="社团名称" placeholder="例如：羽毛球俱乐部" :maxlength="30" />
        <BaseInput v-model="createForm.icon" label="图标文字" hint="一个汉字或字母，留空取名称首字" :maxlength="1" />
        <BaseTextarea
          v-model="createForm.description"
          label="简介"
          placeholder="一句话介绍这个社团，写清活动频率与门槛。"
          :rows="4"
          :maxlength="200"
        />
      </div>
      <template #footer="{ close }">
        <BaseButton variant="ghost" :disabled="creating" @click="close">取消</BaseButton>
        <BaseButton variant="primary" :loading="creating" @click="submitCreateClub">创建</BaseButton>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.clubs-tabs-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 18px;
}

.clubs-tabs {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 2px;
  flex: 1;
  scrollbar-width: none;
}

.clubs-tabs::-webkit-scrollbar {
  display: none;
}

.clubs-tabs--skeleton {
  margin-bottom: 18px;
}

.clubs-tabs__empty {
  padding: 10px 4px;
  font-size: 12.5px;
  color: var(--ink-3);
}

.club-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 13px 0 5px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--ink-2);
  font-size: 13px;
  white-space: nowrap;
  flex: 0 0 auto;
  transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease;
}

.club-tab:hover {
  border-color: #E0CDB9;
}

.club-tab.is-active {
  background: var(--ink);
  border-color: var(--ink);
  color: #FBF7F1;
}

.club-tab__icon {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--sand);
  color: var(--accent);
  font-family: var(--serif);
  font-size: 13px;
  flex: 0 0 auto;
}

.club-tab.is-active .club-tab__icon {
  background: rgba(255, 255, 255, 0.14);
  color: #FBF7F1;
}

.club-tab__name {
  max-width: 110px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.clubs-filter {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
  font-size: 12.5px;
  color: var(--ink-2);
  cursor: pointer;
}

.clubs-filter input {
  accent-color: var(--accent);
}

.clubs-empty {
  padding: 36px 20px;
}

.clubs-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 20px;
  color: var(--ink-2);
  margin-bottom: 18px;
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
  font-family: var(--font);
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
  font-family: var(--font);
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
  font-family: var(--font);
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
  font-family: var(--font);
  font-size: 22px;
  font-weight: 600;
  line-height: 1.1;
  color: var(--accent);
}

.act-card__month {
  font-size: 12px;
  color: var(--ink-2);
}

.act-card__weekday {
  margin-top: 2px;
  font-size: 12px;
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
  font-size: 12px;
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
  font-size: 12px;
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

.create-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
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
  .clubs-tabs-bar {
    align-items: flex-start;
    flex-direction: column;
    gap: 8px;
  }

  .clubs-tabs {
    width: 100%;
  }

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
