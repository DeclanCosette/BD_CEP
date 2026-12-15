<script setup lang="ts">
withDefaults(
  defineProps<{
    items: Array<{ key: string; label: string; count?: number }>;
    ariaLabel?: string;
  }>(),
  { ariaLabel: '页签' },
);

const model = defineModel<string>({ default: '' });
</script>

<template>
  <div class="tabs" role="tablist" :aria-label="ariaLabel">
    <button
      v-for="item in items"
      :key="item.key"
      type="button"
      role="tab"
      class="tab"
      :class="{ 'is-active': model === item.key }"
      :aria-selected="model === item.key"
      @click="model = item.key"
    >
      {{ item.label }}
      <span v-if="item.count !== undefined" class="tab__count">{{ item.count }}</span>
    </button>
  </div>
</template>

<style scoped>
.tab__count {
  margin-left: 6px;
  font-size: 11px;
  color: var(--ink-3);
}
</style>
