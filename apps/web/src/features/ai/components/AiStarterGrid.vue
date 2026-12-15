<script setup lang="ts">
withDefaults(
  defineProps<{
    items: string[];
    compact?: boolean;
    disabled?: boolean;
  }>(),
  { compact: false, disabled: false },
);

const emit = defineEmits<{ pick: [question: string] }>();
</script>

<template>
  <div class="ai-start" :class="{ 'ai-start--compact': compact }" role="list" aria-label="推荐问题">
    <button
      v-for="question in items"
      :key="question"
      type="button"
      role="listitem"
      class="ai-start__item"
      :disabled="disabled"
      @click="emit('pick', question)"
    >
      {{ question }}
    </button>
  </div>
</template>

<style scoped>
.ai-start {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  width: 100%;
  max-width: 470px;
  margin: 0 auto;
}

.ai-start__item {
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--card);
  font-size: 12px;
  line-height: 1.55;
  color: var(--ink-2);
  text-align: left;
  transition: border-color 0.16s ease, background 0.16s ease;
}

.ai-start__item:hover:not(:disabled) {
  border-color: var(--accent);
}

.ai-start__item:active:not(:disabled) {
  background: var(--sand);
}

.ai-start__item:disabled {
  opacity: 0.55;
}

.ai-start--compact {
  display: flex;
  flex-wrap: wrap;
  max-width: none;
  gap: 6px;
  margin: 0;
}

.ai-start--compact .ai-start__item {
  padding: 5px 11px;
  border-radius: 999px;
  font-size: 12.5px;
  white-space: nowrap;
}

@media (max-width: 700px) {
  .ai-start {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
