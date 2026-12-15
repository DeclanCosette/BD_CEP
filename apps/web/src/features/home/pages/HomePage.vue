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
const greeting = computed(() => summary.value?.hero.greeting ?? '你好');
const userName = computed(() => session.user?.name ?? '半岛同事');
const notice = computed(() => summary.value?.config.notice ?? '');
const degraded = computed(() => summary.value?.degraded ?? []);

watch(isError, (bad) => {
  if (!bad) return;
  const message = error.value instanceof ApiError ? error.value.message : '首页加载失败，请稍后重试';
  toast.error(message);
});

function reload() {
  void refetch();
}
</script>

<template>
  <div class="home">
    <header class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">桃花岛 · 今日</p>
        <h1 class="page-title">{{ greeting }}，{{ userName }}</h1>
        <p class="page-desc">这里是半岛人自己的地方，看看岛上正在发生什么。</p>
      </div>
      <div class="page-head__actions">
        <button class="btn btn--ghost btn--sm" type="button" :disabled="isFetching" @click="reload">
          <BaseIcon name="refresh" :size="15" /> 刷新
        </button>
      </div>
    </header>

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
      <div v-if="notice" class="home-notice">
        <BaseIcon name="bell" :size="14" />
        <span>{{ notice }}</span>
      </div>

      <HomeHero
        :hero="summary.hero"
        :cta-text="summary.config.ctaText"
        :cta-target="summary.config.ctaTarget"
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

        <HomeSidebar :albums="summary.albums" :sidebar="summary.sidebar" />
      </div>

      <p v-if="degraded.length" class="home-degraded">
        部分内容暂时未能加载（{{ degraded.join('、') }}），其余内容不受影响。
      </p>
    </template>
  </div>
</template>

<style scoped>
.home-notice {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--accent-soft);
  border: 1px solid #f0d8c6;
  border-radius: 12px;
  padding: 9px 14px;
  margin-bottom: 12px;
  font-size: 12.5px;
  color: var(--accent-d);
}

.home-notice .ico,
.home-notice svg {
  flex: 0 0 auto;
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
  font-size: 12.5px;
  color: var(--ink-2);
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.more:hover {
  color: var(--accent);
}

.album-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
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
  display: block;
  aspect-ratio: 16 / 10;
  overflow: hidden;
  background: var(--sand);
  display: grid;
  place-items: center;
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
  .album-grid {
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

  .album-grid {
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
