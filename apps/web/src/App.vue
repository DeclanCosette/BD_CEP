<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import AppShell from '@/layout/AppShell.vue';

const route = useRoute();
const bare = computed(() => route.meta.bare === true);
</script>

<template>
  <AppShell v-if="!bare" />
  <router-view v-else />
</template>
