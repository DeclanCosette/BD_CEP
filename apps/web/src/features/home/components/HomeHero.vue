<script setup lang="ts">
import { computed } from 'vue';
import type { HomeHero } from '@bd/shared';
import BaseIcon from '@/components/base/BaseIcon.vue';
import { ctaRoute } from '../routes';

const props = defineProps<{
  hero: HomeHero;
  ctaText?: string;
  ctaTarget?: string;
}>();

const to = computed(() => ctaRoute(props.ctaTarget));
const ctaLabel = computed(() => props.ctaText || '走进社区');
const summaryLine = computed(() => {
  const { activityCount, openQuestionCount } = props.hero.summary;
  if (!activityCount && !openQuestionCount) return '今天岛上很安静，慢慢逛。';
  const parts: string[] = [];
  if (activityCount) parts.push(`${activityCount} 场活动在报名`);
  if (openQuestionCount) parts.push(`${openQuestionCount} 个问题等人回答`);
  return `今天有 ${parts.join('，')}。`;
});
const stats = computed(() => [
  { value: props.hero.stats.weekNewPosts, label: '本周新帖' },
  { value: props.hero.stats.upcomingActivities, label: '近期活动' },
  { value: props.hero.stats.totalQuestions, label: '累计问答' },
]);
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
      <h1>这里是半岛人自己的地方</h1>
      <p>{{ summaryLine }}<br />把公司的此刻，和彼此的故事，都放在这里。</p>
      <div class="hero-actions">
        <router-link class="btn btn--primary" :to="to">
          <BaseIcon name="game" :size="16" />
          {{ ctaLabel }}
        </router-link>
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

@media (max-width: 980px) {
  .hero {
    flex-direction: column;
    padding: 26px;
  }

  .hero-side {
    flex-direction: row;
    gap: 26px;
    padding: 16px 0 0;
    border-left: none;
    border-top: 1px solid rgba(196, 107, 69, 0.2);
  }
}

@media (max-width: 700px) {
  .hero {
    padding: 22px 20px;
    border-radius: 18px;
  }

  .hero h1 {
    font-size: 25px;
  }

  .hero-side {
    gap: 16px;
  }

  .hero-stat b {
    font-size: 21px;
  }
}
</style>
