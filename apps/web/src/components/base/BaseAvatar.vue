<script setup lang="ts">
import { computed } from 'vue';
import { avatarStyle, initials } from '@/lib/avatar';

const props = withDefaults(
  defineProps<{
    name?: string | null;
    src?: string | null;
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
    seed?: string | null;
    alt?: string;
  }>(),
  { size: 'md' },
);

const style = computed(() => avatarStyle(props.seed ?? props.name));
const text = computed(() => initials(props.name));
</script>

<template>
  <span class="avatar" :class="`avatar--${size}`" :style="src ? undefined : style" :title="name ?? undefined">
    <img v-if="src" :src="src" :alt="alt ?? name ?? ''" loading="lazy" />
    <template v-else>{{ text }}</template>
  </span>
</template>
