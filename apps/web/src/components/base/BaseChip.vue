<script setup lang="ts">
withDefaults(defineProps<{ tone?: 'default' | 'accent' | 'olive' | 'gold' | 'bad' }>(), { tone: 'default' });
</script>

<template>
  <span class="chip" :class="tone !== 'default' ? `chip--${tone}` : ''"><slot /></span>
</template>
