<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { HomeHero } from '@bd/shared';
import { useSessionStore } from '@/stores/session';
import BaseIcon from '@/components/base/BaseIcon.vue';
import { ctaRoute } from '../routes';

const props = defineProps<{
  hero: HomeHero;
  ctaText?: string;
  ctaTarget?: string;
  askPlaceholder?: string;
}>();

const router = useRouter();
const session = useSessionStore();

const to = computed(() => ctaRoute(props.ctaTarget));
const ctaLabel = computed(() => props.ctaText || '新人闯关');
const userName = computed(() => session.user?.name ?? '半岛同事');
const greeting = computed(() => props.hero.greeting || '你好');
const placeholder = computed(
  () => props.askPlaceholder || '问 AI 一句：年假可以跨年结转吗？',
);

const askText = ref('');

const summaryLine = computed(() => {
  const { activityCount, openQuestionCount } = props.hero.summary;
  return `今天有 ${activityCount} 场活动在报名，${openQuestionCount} 个问题等人回答。`;
});

const stats = computed(() => [
  { value: props.hero.stats.weekNewPosts, label: '本周新帖' },
  { value: props.hero.stats.upcomingActivities, label: '近期活动' },
  { value: props.hero.stats.totalQuestions, label: '累计问答' },
]);

function submitAsk() {
  const q = askText.value.trim();
  if (!q) return;
  askText.value = '';
  void router.push({ path: '/ai', query: { q } });
}
</script>

<template>
  <section class="hero">
    <div class="hero-copy">
      <span class="hero-eyebrow">
        {{ hero.dateLabel }} · {{ hero.weekdayLabel }}
        <template v-if="hero.festival">
          · 距离{{ hero.festival.name }}还有 {{ hero.festival.daysLeft }} 天
        </template>
      </span>
      <h1>{{ greeting }}，{{ userName }}</h1>
      <p>{{ summaryLine }}<br />这里是半岛人自己的地方。</p>
      <div class="hero-actions">
        <router-link class="btn btn--primary" :to="to">
          <BaseIcon name="trophy" :size="16" />
          {{ ctaLabel }}
        </router-link>
        <form class="hero-ask" @submit.prevent="submitAsk">
          <span class="ha-ico"><BaseIcon name="sparkles" :size="15" /></span>
          <input
            v-model="askText"
            name="q"
            maxlength="120"
            autocomplete="off"
            required
            :placeholder="placeholder"
            aria-label="问 AI 一句"
          />
          <button class="btn btn--primary ha-btn" type="submit" aria-label="发送">
            <BaseIcon name="send" :size="14" />
          </button>
        </form>
      </div>
    </div>
    <div class="hero-side">
      <div v-for="stat in stats" :key="stat.label" class="hero-stat">
        <b>{{ stat.value }}</b><span>{{ stat.label }}</span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hero {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: stretch;
  justify-content: space-between;
  gap: 24px;
  background: var(--paper-hero);
  border: 1px solid var(--paper-hero-line);
  border-radius: 22px;
  padding: 32px 34px;
  margin-bottom: 20px;
}

.hero::before {
  content: '';
  position: absolute;
  right: -70px;
  top: -140px;
  width: 320px;
  height: 320px;
  background: rgba(196, 107, 69, 0.1);
  border-radius: 50%;
}

.hero::after {
  content: '';
  position: absolute;
  right: 120px;
  bottom: -130px;
  width: 190px;
  height: 190px;
  border: 1px solid rgba(196, 107, 69, 0.25);
  border-radius: 50%;
}

.hero-copy {
  position: relative;
  z-index: 1;
  flex: 1 1 auto;
  min-width: 0;
  max-width: 660px;
}

.hero-eyebrow {
  font-size: 11.5px;
  letter-spacing: 0.1em;
  color: #9a7b60;
}

.hero h1 {
  font-family: var(--serif);
  font-size: 33px;
  font-weight: 600;
  letter-spacing: 0.01em;
  line-height: 1.25;
  margin: 10px 0 8px;
}

.hero p {
  font-size: 13.5px;
  line-height: 1.75;
  color: #6b5b4c;
}

.hero-actions {
  display: flex;
  gap: 8px;
  margin-top: 18px;
  flex-wrap: wrap;
}

.hero-ask {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1 1 240px;
  max-width: 420px;
  min-width: 0;
  background: rgba(255, 255, 255, 0.86);
  border: 1px solid #e7d5c2;
  border-radius: 999px;
  padding: 4px 4px 4px 13px;
  box-shadow: 0 1px 2px rgba(74, 52, 32, 0.05);
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.hero-ask:focus-within {
  border-color: #d9b49e;
  box-shadow: 0 0 0 3px rgba(196, 107, 69, 0.12);
}

.ha-ico {
  display: flex;
  color: var(--accent);
  flex: 0 0 auto;
}

.hero-ask input {
  flex: 1;
  min-width: 0;
  height: 28px;
  border: none;
  background: none;
  outline: none;
  font-size: 12.5px;
  color: var(--ink);
}

.hero-ask input::placeholder {
  color: #a79383;
}

.ha-btn {
  height: 28px;
  padding: 0 12px;
  border-radius: 999px;
  flex: 0 0 auto;
}

.hero-side {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 14px;
  padding-left: 26px;
  border-left: 1px solid rgba(196, 107, 69, 0.2);
  min-width: 150px;
}

.hero-stat {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.hero-stat b {
  font-family: var(--serif);
  font-size: 26px;
  font-weight: 600;
  color: var(--accent-d);
  line-height: 1;
}

.hero-stat span {
  font-size: 12px;
  color: #7a6653;
}

@media (max-width: 700px) {
  .hero {
    flex-direction: column;
    gap: 18px;
    padding: 24px 20px;
  }

  .hero h1 {
    font-size: 26px;
  }

  .hero-ask {
    flex: 1 1 100%;
    max-width: none;
  }

  .hero-side {
    flex-direction: row;
    justify-content: space-between;
    gap: 12px;
    padding: 16px 0 0;
    border-left: none;
    border-top: 1px solid rgba(196, 107, 69, 0.2);
    min-width: 0;
  }
}
</style>
