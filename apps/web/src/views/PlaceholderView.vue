<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';

const route = useRoute();
const title = computed(() => (route.meta.title as string | undefined) ?? '桃花岛社区');
</script>

<template>
  <div>
    <header class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">桃花岛 · 建设中</p>
        <h1 class="page-title">{{ title }}</h1>
        <p class="page-desc">这个页面正在由对应的模块实现。接口契约与视觉基线见模块设计文档。</p>
      </div>
      <div class="page-head__actions">
        <router-link class="btn btn--ghost" to="/home">回到首页</router-link>
      </div>
    </header>
    <div class="card card--pad">
      <div class="empty">
        <span class="empty__icon">桃</span>
        <p class="empty__title">页面筹备中</p>
        <p class="empty__desc">模块完成后，这里会呈现真实内容。</p>
      </div>
    </div>
  </div>
</template>
