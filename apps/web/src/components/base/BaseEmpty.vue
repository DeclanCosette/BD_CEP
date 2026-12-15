<script setup lang="ts">
import BaseIcon from '@/components/base/BaseIcon.vue';

withDefaults(defineProps<{ title?: string; desc?: string; icon?: string }>(), {
  title: '这里还没有内容',
  icon: 'sparkles',
});
</script>

<template>
  <div class="empty">
    <span class="empty__icon"><BaseIcon :name="icon" :size="20" /></span>
    <p class="empty__title">{{ title }}</p>
    <p v-if="desc" class="empty__desc">{{ desc }}</p>
    <slot />
  </div>
</template>
