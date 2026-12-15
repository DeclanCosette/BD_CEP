<script setup lang="ts">
import SidebarNav from './SidebarNav.vue';
</script>

<template>
  <aside class="sidebar">
    <router-link to="/home" class="sidebar__brand">
      <span class="sidebar__mark">桃</span>
      <span class="sidebar__brand-text">
        <span class="sidebar__title">桃花岛社区</span>
        <span class="sidebar__sub">PENINSULA · CULTURE</span>
      </span>
    </router-link>
    <SidebarNav />
    <div class="sidebar__foot">
      <p>半岛医疗 · 文化交流平台</p>
      <p>让医疗更温暖</p>
    </div>
  </aside>
</template>
