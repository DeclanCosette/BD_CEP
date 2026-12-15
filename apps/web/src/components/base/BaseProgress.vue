<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{ value: number; max?: number; olive?: boolean; label?: string }>(),
  { max: 100, olive: false },
);

const percent = computed(() => {
  if (!props.max) return 0;
  return Math.min(100, Math.max(0, Math.round((props.value / props.max) * 100)));
});
</script>

<template>
  <div
    class="progress"
    :class="{ 'progress--olive': olive }"
    role="progressbar"
    :aria-valuenow="value"
    aria-valuemin="0"
    :aria-valuemax="max"
    :aria-label="label"
  >
    <div class="progress__bar" :style="{ width: `${percent}%` }" />
  </div>
</template>
