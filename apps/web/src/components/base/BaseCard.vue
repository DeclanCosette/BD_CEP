<script setup lang="ts">
withDefaults(
  defineProps<{
    pad?: boolean;
    hover?: boolean;
    title?: string;
    subtitle?: string;
  }>(),
  { pad: false, hover: false },
);
</script>

<template>
  <div class="card" :class="{ 'card--pad': pad, 'card--hover': hover }">
    <header v-if="title || $slots.header" class="card-head">
      <slot name="header">
        <h3 class="card__title">{{ title }}</h3>
        <p v-if="subtitle" class="card__sub">{{ subtitle }}</p>
      </slot>
    </header>
    <slot />
    <footer v-if="$slots.footer" class="card-foot"><slot name="footer" /></footer>
  </div>
</template>

<style scoped>
.card-head {
  margin-bottom: 14px;
}

.card-foot {
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid var(--line-soft);
}
</style>
