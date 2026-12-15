<script setup lang="ts">
import Sidebar from './Sidebar.vue';
import Topbar from './Topbar.vue';
import SiteFooter from './SiteFooter.vue';
import MobileDrawer from './MobileDrawer.vue';
import BaseToast from '@/components/base/BaseToast.vue';
</script>

<template>
  <div class="app-shell">
    <Sidebar class="app-sidebar" />
    <div class="app-body">
      <Topbar class="app-topbar" />
      <main class="app-main">
        <div class="view">
          <router-view v-slot="{ Component }">
            <transition name="page-fade" mode="out-in">
              <component :is="Component" />
            </transition>
          </router-view>
        </div>
      </main>
      <SiteFooter />
    </div>
    <MobileDrawer />
    <BaseToast />
  </div>
</template>
