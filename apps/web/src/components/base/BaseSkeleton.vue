<script setup lang="ts">
withDefaults(
  defineProps<{
    width?: string;
    height?: string;
    rounded?: string;
    count?: number;
  }>(),
  { width: '100%', height: '14px', rounded: '8px', count: 1 },
);
</script>

<template>
  <span class="skeleton-wrap" aria-hidden="true">
    <span
      v-for="i in count"
      :key="i"
      class="skeleton"
      :style="{ display: 'block', width, height, borderRadius: rounded }"
    />
  </span>
</template>

<style scoped>
.skeleton-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>
