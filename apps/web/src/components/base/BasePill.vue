<script setup lang="ts">
withDefaults(
  defineProps<{
    active?: boolean;
    clickable?: boolean;
    tone?: 'default' | 'accent' | 'olive';
  }>(),
  { active: false, clickable: false, tone: 'default' },
);
</script>

<template>
  <span
    class="pill"
    :class="[
      active ? 'pill--active' : '',
      clickable ? 'pill--clickable' : '',
      tone === 'accent' ? 'chip--accent' : '',
      tone === 'olive' ? 'chip--olive' : '',
    ]"
  >
    <slot />
  </span>
</template>
