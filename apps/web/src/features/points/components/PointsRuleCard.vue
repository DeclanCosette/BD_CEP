<script setup lang="ts">
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';

withDefaults(
  defineProps<{
    rules: Array<{ action: string; points: string }>;
    loading?: boolean;
    title?: string;
    footer?: string;
    emptyTitle?: string;
  }>(),
  {
    loading: false,
    title: '积分怎么来',
    footer: '仅用于内部激励，不作为考核依据。',
    emptyTitle: '暂无计分规则',
  },
);
</script>

<template>
  <section class="card rule-card" :aria-label="title">
    <header class="rule-card__head">
      <h2 class="rule-card__title">{{ title }}</h2>
    </header>

    <div v-if="loading" class="rule-list" aria-hidden="true">
      <div v-for="i in 9" :key="i" class="rule-row">
        <BaseSkeleton width="4px" height="4px" rounded="50%" />
        <BaseSkeleton height="14px" />
        <BaseSkeleton width="42px" height="14px" />
      </div>
    </div>

    <ul v-else-if="rules.length" class="rule-list">
      <li v-for="(rule, index) in rules" :key="`${rule.action}-${index}`" class="rule-row">
        <span class="rule-row__dot" aria-hidden="true" />
        <span class="rule-row__action">{{ rule.action }}</span>
        <span class="rule-row__points">{{ rule.points }}</span>
      </li>
    </ul>

    <BaseEmpty v-else :title="emptyTitle" icon="book" />

    <p v-if="footer" class="rule-card__foot">{{ footer }}</p>
  </section>
</template>

<style scoped>
.rule-card {
  padding: 18px 20px;
  min-width: 0;
}

.rule-card__head {
  margin-bottom: 10px;
}

.rule-card__title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  line-height: 1.4;
  color: var(--ink);
}

.rule-card__title::before {
  content: '';
  width: 3px;
  height: 14px;
  border-radius: 2px;
  background: var(--accent);
}

.rule-list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.rule-row {
  display: grid;
  grid-template-columns: 4px minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  padding: 3px 0;
  border-radius: 6px;
  font-size: 12.5px;
  line-height: 1.8;
  color: var(--ink-2);
  transition: background 0.16s ease;
}

.rule-row:hover {
  background: var(--sand);
}

.rule-row__dot {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--accent);
}

.rule-row__action {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rule-row__points {
  font-family: var(--font);
  font-weight: 600;
  color: var(--accent-d);
  text-align: right;
  white-space: nowrap;
}

.rule-card__foot {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px dashed var(--line);
  font-size: 12px;
  line-height: 1.6;
  color: var(--ink-3);
}

@media (max-width: 700px) {
  .rule-card {
    padding: 16px 14px;
  }
}
</style>
