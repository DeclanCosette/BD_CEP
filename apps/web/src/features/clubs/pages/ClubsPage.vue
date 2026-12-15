<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useInfiniteList } from '@/composables/useInfinite';
import { usePermission } from '@/composables/usePermission';
import { useSessionStore } from '@/stores/session';
import { useToast } from '@/composables/useToast';
import { ApiError } from '@/api/client';
import { formatNumber } from '@/lib/format';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseInput from '@/components/base/BaseInput.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import {
  createClub,
  joinClub,
  leaveClub,
  listClubs,
  type ClubSummary,
} from '../api';

type JoinedFilter = 'all' | 'mine';

const router = useRouter();
const session = useSessionStore();
const { can } = usePermission();
const { success, error: toastError } = useToast();

const FILTERS: Array<{ key: JoinedFilter; label: string }> = [
  { key: 'all', label: '全部社团' },
  { key: 'mine', label: '我加入的' },
];

const filter = ref<JoinedFilter>('all');

function fetchPage(cursor?: string) {
  return listClubs({ joined: filter.value, cursor, limit: 24 });
}

const list = useInfiniteList<ClubSummary>(fetchPage);

function changeFilter(next: JoinedFilter) {
  if (filter.value === next) return;
  filter.value = next;
  void list.reload();
}

function errorText(err: unknown): string {
  return err instanceof ApiError ? err.message : '加载失败，请稍后重试';
}

function openClub(club: ClubSummary) {
  void router.push(`/clubs/${club.id}`);
}

function stop(event: MouseEvent) {
  event.stopPropagation();
}

const busyId = ref<string | null>(null);

async function toggleJoin(club: ClubSummary, event: MouseEvent) {
  stop(event);
  if (!can('clubs.join') || busyId.value) return;
  busyId.value = club.id;
  try {
    if (club.viewerJoined) {
      if (!session.user) return;
      const res = await leaveClub(club.id, session.user.id);
      club.viewerJoined = false;
      club.memberCount = res.memberCount;
    } else {
      const res = await joinClub(club.id);
      club.viewerJoined = true;
      club.memberCount = res.memberCount;
    }
  } catch (err) {
    toastError(errorText(err));
  } finally {
    busyId.value = null;
  }
}

const canManage = computed(() => can('clubs.manage'));

const createOpen = ref(false);
const creating = ref(false);
const form = ref({ name: '', icon: '', description: '' });

function openCreate() {
  form.value = { name: '', icon: '', description: '' };
  createOpen.value = true;
}

async function submitCreate() {
  if (creating.value) return;
  if (form.value.name.trim().length < 2) {
    toastError('社团名称至少 2 个字');
    return;
  }
  creating.value = true;
  try {
    const club = await createClub({
      name: form.value.name.trim(),
      icon: form.value.icon.trim() || undefined,
      description: form.value.description.trim() || undefined,
    });
    createOpen.value = false;
    success('社团已创建');
    void router.push(`/clubs/${club.id}`);
  } catch (err) {
    toastError(errorText(err));
  } finally {
    creating.value = false;
  }
}

function categoryLabel(club: ClubSummary): string {
  return club.category?.trim() || '综合';
}

function iconText(club: ClubSummary): string {
  return club.icon?.trim() || club.name.slice(0, 1);
}
</script>

<template>
  <div class="clubs-page">
    <header class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">组织 · 活动与俱乐部</p>
        <h1 class="page-title">活动与俱乐部</h1>
        <p class="page-desc">下班后的一点热闹。找同好，约一场球，或者只是来坐坐。</p>
      </div>
      <div class="page-head__actions">
        <BaseButton v-if="canManage" variant="primary" @click="openCreate">
          <BaseIcon name="plus" :size="16" />
          创建社团
        </BaseButton>
      </div>
    </header>

    <div class="clubs-chips" role="tablist" aria-label="社团筛选">
      <button
        v-for="item in FILTERS"
        :key="item.key"
        type="button"
        class="clubs-chip"
        :class="{ 'is-active': filter === item.key }"
        role="tab"
        :aria-selected="filter === item.key"
        @click="changeFilter(item.key)"
      >
        {{ item.label }}
      </button>
    </div>

    <div v-if="list.error.value" class="card clubs-error" role="alert">
      <p>{{ errorText(list.error.value) }}</p>
      <BaseButton size="sm" @click="list.reload()">重试</BaseButton>
    </div>

    <div v-else-if="list.loading.value" class="clubs-grid">
      <div v-for="i in 6" :key="i" class="club-card club-card--skeleton">
        <BaseSkeleton height="86px" rounded="12px" />
        <BaseSkeleton width="55%" height="15px" />
        <BaseSkeleton width="80%" height="12px" />
      </div>
    </div>

    <div v-else-if="list.items.value.length === 0" class="card">
      <BaseEmpty
        :title="filter === 'mine' ? '还没有加入社团' : '这里还没有社团'"
        desc="社团由主理人发起，欢迎毛遂自荐。"
        icon="club"
      >
        <BaseButton
          v-if="filter === 'mine'"
          size="sm"
          variant="ghost"
          style="margin-top: 6px"
          @click="changeFilter('all')"
        >
          看看全部社团
        </BaseButton>
        <BaseButton
          v-else-if="canManage"
          size="sm"
          variant="primary"
          style="margin-top: 6px"
          @click="openCreate"
        >
          创建社团
        </BaseButton>
      </BaseEmpty>
    </div>

    <div v-else class="clubs-grid">
      <article
        v-for="club in list.items.value"
        :key="club.id"
        class="club-card"
        role="link"
        tabindex="0"
        @click="openClub(club)"
        @keydown.enter="openClub(club)"
      >
        <div class="club-card__cover">
          <span class="club-card__icon">{{ iconText(club) }}</span>
          <span v-if="club.viewerJoined" class="club-card__joined">
            <BaseIcon name="check" :size="12" />
            已加入
          </span>
        </div>
        <div class="club-card__body">
          <h2 class="club-card__name">{{ club.name }}</h2>
          <p class="club-card__desc">{{ club.description }}</p>
          <div class="club-card__meta">
            <span class="club-card__cat">{{ categoryLabel(club) }}</span>
            <span><BaseIcon name="users" :size="13" /> {{ formatNumber(club.memberCount) }} 人</span>
            <span><BaseIcon name="calendar" :size="13" /> {{ club.activityCount }} 场活动</span>
          </div>
        </div>
        <div class="club-card__foot">
          <span class="club-card__owner">主理人 · {{ club.owner.displayName }}</span>
          <BaseButton
            v-if="can('clubs.join')"
            size="sm"
            :variant="club.viewerJoined ? 'ghost' : 'soft'"
            :loading="busyId === club.id"
            @click="(event) => toggleJoin(club, event)"
          >
            {{ club.viewerJoined ? '退出' : '加入' }}
          </BaseButton>
        </div>
      </article>

      <div v-if="list.hasMore.value" class="clubs-more">
        <BaseButton variant="ghost" :loading="list.loadingMore.value" @click="list.loadMore()">
          加载更多
        </BaseButton>
      </div>
    </div>

    <BaseModal v-model:open="createOpen" title="创建社团" size="sm" labelled-by="create-club-title">
      <div class="create-form">
        <BaseInput v-model="form.name" label="社团名称" placeholder="例如：羽毛球俱乐部" :maxlength="30" />
        <BaseInput v-model="form.icon" label="图标文字" hint="一个汉字或字母，留空取名称首字" :maxlength="1" />
        <BaseTextarea
          v-model="form.description"
          label="简介"
          placeholder="一句话介绍这个社团，写清活动频率与门槛。"
          :rows="4"
          :maxlength="200"
        />
      </div>
      <template #footer="{ close }">
        <BaseButton variant="ghost" :disabled="creating" @click="close">取消</BaseButton>
        <BaseButton variant="primary" :loading="creating" @click="submitCreate">创建</BaseButton>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.clubs-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 18px;
}

.clubs-chip {
  height: 30px;
  padding: 0 14px;
  border-radius: 999px;
  background: var(--card);
  border: 1px solid var(--line);
  color: var(--ink-2);
  font-size: 12.5px;
}

.clubs-chip.is-active {
  background: var(--ink);
  border-color: var(--ink);
  color: #FBF7F1;
}

.clubs-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.club-card {
  display: flex;
  flex-direction: column;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r);
  overflow: hidden;
  cursor: pointer;
  transition: border-color 0.16s ease, box-shadow 0.16s ease, transform 0.16s ease;
}

.club-card:hover {
  border-color: #E0CDB9;
  box-shadow: var(--sh-2);
  transform: translateY(-1px);
}

.club-card--skeleton {
  padding: 14px;
  gap: 10px;
  cursor: default;
  pointer-events: none;
}

.club-card__cover {
  position: relative;
  display: flex;
  align-items: center;
  padding: 18px 18px 14px;
  background: var(--sand);
}

.club-card__icon {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--card);
  border: 1px solid var(--line);
  color: var(--accent);
  font-family: var(--serif);
  font-size: 22px;
}

.club-card__joined {
  position: absolute;
  top: 14px;
  right: 16px;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--olive-soft);
  color: var(--olive);
  font-size: 11px;
}

.club-card__body {
  flex: 1;
  padding: 14px 18px 4px;
}

.club-card__name {
  font-family: var(--serif);
  font-size: 17px;
  font-weight: 600;
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.club-card__desc {
  margin-top: 6px;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--ink-3);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 40px;
}

.club-card__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 10px;
  font-size: 12px;
  color: var(--ink-2);
}

.club-card__meta > span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.club-card__cat {
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--sand);
  color: var(--ink-2);
  font-size: 11px;
}

.club-card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 18px 16px;
}

.club-card__owner {
  font-size: 11.5px;
  color: var(--ink-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.clubs-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 20px;
  color: var(--ink-2);
}

.clubs-more {
  grid-column: 1 / -1;
  display: flex;
  justify-content: center;
  padding: 10px 0;
}

.create-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

@media (max-width: 1180px) {
  .clubs-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 700px) {
  .clubs-grid {
    grid-template-columns: 1fr;
  }

  .club-card__cover {
    padding: 14px 14px 10px;
  }

  .club-card__body {
    padding: 12px 14px 2px;
  }

  .club-card__foot {
    padding: 10px 14px 14px;
  }
}
</style>
