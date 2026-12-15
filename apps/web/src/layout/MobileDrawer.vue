<script setup lang="ts">
import { watch } from 'vue';
import { useRoute } from 'vue-router';
import { useUiStore } from '@/stores/ui';
import SidebarNav from './SidebarNav.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';

const ui = useUiStore();
const route = useRoute();

watch(
  () => route.fullPath,
  () => ui.closeDrawer(),
);
</script>

<template>
  <Teleport to="body">
    <template v-if="ui.drawerOpen">
      <div class="drawer-mask" @click="ui.closeDrawer()" />
      <aside class="drawer" aria-label="移动端导航">
        <div class="drawer__head">
          <router-link to="/home" class="sidebar__brand" @click="ui.closeDrawer()">
            <span class="sidebar__mark">桃</span>
            <span class="sidebar__brand-text">
              <span class="sidebar__title">桃花岛社区</span>
              <span class="sidebar__sub">PENINSULA</span>
            </span>
          </router-link>
          <button class="topbar__icon-btn" type="button" aria-label="关闭导航" @click="ui.closeDrawer()">
            <BaseIcon name="close" :size="19" />
          </button>
        </div>
        <SidebarNav />
        <div class="sidebar__foot">
          <p>半岛医疗 · 文化交流平台</p>
        </div>
      </aside>
    </template>
  </Teleport>
</template>

<style scoped>
.drawer__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-right: 2px;
}

.drawer__head .sidebar__brand {
  padding-left: 4px;
}
</style>
