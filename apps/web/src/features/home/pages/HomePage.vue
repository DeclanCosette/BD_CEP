<script setup lang="ts">
import { computed, watch } from 'vue';
import { useQuery } from '@tanstack/vue-query';
import type { HomeSummary } from '@bd/shared';
import { useSessionStore } from '@/stores/session';
import { useToast } from '@/composables/useToast';
import { ApiError } from '@/api/client';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import { fetchHomeSummary } from '../api';
import HomeHero from '../components/HomeHero.vue';
import TodayBar from '../components/TodayBar.vue';
import QuickGrid from '../components/QuickGrid.vue';
import FeedList from '../components/FeedList.vue';
import HomeSidebar from '../components/HomeSidebar.vue';

const session = useSessionStore();
const toast = useToast();

const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
  queryKey: ['home', 'summary'],
  queryFn: fetchHomeSummary,
  staleTime: 30_000,
});

const summary = computed<HomeSummary | undefined>(() => data.value);
const degraded = computed(() => summary.value?.degraded ?? []);

/** 顶部通知条：优先直播（正在直播 / 即将开播），回退运营公告。 */
const liveNotice = computed(() => summary.value?.liveNotice ?? null);
const noticeText = computed(() => {
  const live = liveNotice.value;
  if (live) {
    if (live.kind === 'live') return `正在直播：${live.title}`;
    const minutes = live.startsInMinutes;
    return minutes === null ? `直播预告：${live.title}` : `直播预告：${live.title} · ${minutes} 分钟后开播`;
  }
  return summary.value?.config.notice ?? '';
});
const noticeTo = computed(() => (liveNotice.value ? '/videos' : null));

watch(isError, (bad) => {
  if (!bad) return;
  const message = error.value instanceof ApiError ? error.value.message : '首页加载失败，请稍后重试';
  toast.error(message);
});

function reload() {
  void refetch();
}

/** 投票卡进度：沿用原型 `progress(total, 400)` 的视觉口径。 */
function pollProgress(totalVotes: number): number {
  return Math.min(100, Math.round((totalVotes / 400) * 100));
}
</script>

<template>
  <div class="home">
    <template v-if="isLoading">
      <section class="card home-skel">
        <BaseSkeleton width="220px" height="12px" />
        <BaseSkeleton width="60%" height="30px" rounded="10px" />
        <BaseSkeleton width="80%" height="14px" />
        <BaseSkeleton width="46%" height="14px" />
        <BaseSkeleton width="140px" height="36px" rounded="10px" />
      </section>
      <div class="home-skel-card">
        <BaseSkeleton :count="3" height="16px" />
      </div>
      <div class="quick-grid-skel">
        <BaseSkeleton v-for="i in 8" :key="i" height="78px" rounded="13px" />
      </div>
      <div class="home-layout">
        <div class="home-col">
          <div class="home-skel-card">
            <BaseSkeleton :count="5" height="18px" />
          </div>
        </div>
        <div class="home-col home-side-skel">
          <div class="home-skel-card"><BaseSkeleton :count="3" height="16px" /></div>
          <div class="home-skel-card"><BaseSkeleton :count="3" height="16px" /></div>
        </div>
      </div>
    </template>

    <div v-else-if="isError" class="card card--pad home-error">
      <BaseEmpty title="首页暂时没有加载出来" desc="网络或服务可能开小差了，稍后再试一次。" icon="info">
        <button class="btn btn--primary btn--sm" type="button" @click="reload">重新加载</button>
      </BaseEmpty>
    </div>

    <template v-else-if="summary">
      <div class="home-topbar" :class="{ 'home-topbar--bare': !noticeText }">
        <component
          :is="noticeTo ? 'router-link' : 'div'"
          v-if="noticeText"
          class="home-notice"
          :to="noticeTo || undefined"
        >
          <BaseIcon :name="liveNotice ? 'video' : 'bell'" :size="14" />
          <span>{{ noticeText }}</span>
          <span v-if="liveNotice" class="home-notice-live">LIVE</span>
        </component>
        <button class="home-refresh" type="button" :disabled="isFetching" title="刷新首页" @click="reload">
          <BaseIcon name="refresh" :size="15" />
        </button>
      </div>

      <HomeHero
        :hero="summary.hero"
        :cta-text="summary.config.ctaText"
        :cta-target="summary.config.ctaTarget"
        :ask-placeholder="summary.config.askPlaceholder"
      />

      <TodayBar :items="summary.today" />
      <QuickGrid :items="summary.quick" />

      <div class="home-layout">
        <div class="home-col">
          <div class="sec">
            <h2>最新动态</h2>
            <router-link class="more" to="/news">全部 <BaseIcon name="chevronRight" :size="14" /></router-link>
          </div>
          <FeedList :items="summary.feed" :server-time="summary.serverTime" />

          <template v-if="summary.polls.length">
            <div class="sec">
              <h2>正在投票</h2>
              <router-link class="more" to="/polls">全部 <BaseIcon name="chevronRight" :size="14" /></router-link>
            </div>
            <div class="poll-grid">
              <router-link
                v-for="poll in summary.polls.slice(0, 2)"
                :key="poll.id"
                class="card poll-mini"
                :to="`/polls/${poll.id}`"
              >
                <span class="poll-mini-t">{{ poll.title }}</span>
                <span class="poll-mini-m">{{ poll.totalVotes }} 票 · {{ poll.daysLeft }} 天后截止</span>
                <span class="bar"><i :style="{ width: `${pollProgress(poll.totalVotes)}%` }" /></span>
              </router-link>
            </div>
          </template>

          <template v-if="summary.albums.length">
            <div class="sec">
              <h2>最近的现场</h2>
              <router-link class="more" to="/albums">全部 <BaseIcon name="chevronRight" :size="14" /></router-link>
            </div>
            <div class="album-grid">
              <router-link
                v-for="album in summary.albums.slice(0, 3)"
                :key="album.id"
                class="album-mini card"
                :to="`/albums/${album.id}`"
              >
                <span class="album-mini-art">
                  <img v-if="album.coverUrl" :src="album.coverUrl" :alt="album.title" loading="lazy" />
                  <BaseIcon v-else name="album" :size="20" />
                </span>
                <span class="album-mini-t">{{ album.title }}</span>
                <span class="album-mini-m">{{ album.photoCount }} 张 · {{ album.eventDate }}</span>
              </router-link>
            </div>
          </template>
        </div>

        <HomeSidebar :sidebar="summary.sidebar" />
      </div>

      <p v-if="degraded.length" class="home-degraded">
        部分内容暂时未能加载（{{ degraded.join('、') }}），其余内容不受影响。
      </p>
    </template>
  </div>
</template>

<style scoped>
.home-topbar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.home-topbar--bare {
  justify-content: flex-end;
  margin-bottom: 8px;
}

.home-notice {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--accent-soft);
  border: 1px solid #f0d8c6;
  border-radius: 12px;
  padding: 9px 14px;
  font-size: 12.5px;
  color: var(--accent-d);
}

.home-notice svg {
  flex: 0 0 auto;
}

.home-notice span:not(.home-notice-live) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.home-notice-live {
  flex: 0 0 auto;
  font-size: 10px;
  letter-spacing: 0.1em;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--live);
  color: #fff;
}

.home-refresh {
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  color: var(--ink-3);
  transition: background 0.15s, color 0.15s;
}

.home-refresh:hover:not(:disabled) {
  background: var(--sand);
  color: var(--ink);
}

.home-refresh:disabled {
  opacity: 0.5;
  cursor: default;
}

.home-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 316px;
  gap: 26px;
  align-items: start;
}

.home-col {
  min-width: 0;
}

.sec {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 26px 0 12px;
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

.more {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 12.5px;
  color: var(--ink-2);
}

.more:hover {
  color: var(--accent);
}

.album-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}

.poll-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.poll-mini {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px;
  transition: box-shadow 0.18s, transform 0.18s;
}

.poll-mini:hover {
  box-shadow: var(--sh-2);
  transform: translateY(-2px);
}

.poll-mini-t {
  font-size: 13px;
  font-weight: 500;
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.poll-mini-m {
  font-size: 11.5px;
  color: var(--ink-3);
  margin-bottom: 8px;
}

.bar {
  display: block;
  height: 6px;
  border-radius: 999px;
  background: var(--line-soft);
  overflow: hidden;
}

.bar i {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: var(--accent);
  transition: width 0.5s ease;
}

.album-mini {
  overflow: hidden;
  transition: transform 0.18s, box-shadow 0.18s;
}

.album-mini:hover {
  transform: translateY(-2px);
  box-shadow: var(--sh-2);
}

.album-mini-art {
  display: grid;
  place-items: center;
  aspect-ratio: 16 / 10;
  overflow: hidden;
  background: var(--sand);
  color: var(--ink-3);
}

.album-mini-art img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.album-mini-t {
  display: block;
  padding: 10px 12px 0;
  font-size: 12.5px;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.album-mini-m {
  display: block;
  padding: 2px 12px 12px;
  font-size: 11px;
  color: var(--ink-3);
}

.home-skel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 32px 34px;
  margin-bottom: 20px;
  border-radius: 22px;
  background: var(--paper-hero);
  border-color: var(--paper-hero-line);
}

.home-skel-card {
  background: var(--card);
  border: 1px solid var(--line-soft);
  border-radius: var(--r);
  padding: 20px;
  margin-bottom: 16px;
}

.quick-grid-skel {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 6px;
}

.home-error {
  padding: 8px;
}

.home-degraded {
  margin-top: 22px;
  font-size: 12px;
  color: var(--ink-3);
}

@media (max-width: 1180px) {
  .home-layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .home-side-skel,
  .home-layout > .home-side {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
  }

  .quick-grid-skel {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

@media (max-width: 980px) {
  .album-grid,
  .poll-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 700px) {
  .home-layout {
    gap: 18px;
  }

  .home-side-skel,
  .home-layout > .home-side {
    display: flex;
    flex-direction: column;
  }

  .album-grid,
  .poll-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .quick-grid-skel {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .sec {
    margin: 20px 0 10px;
  }
}
</style>
