import type { RouteRecordRaw } from 'vue-router';
import HomePage from '@/features/home/pages/HomePage.vue';

export const homeRoutes: RouteRecordRaw[] = [
  { path: '/home', name: 'home', component: HomePage, meta: { title: '首页', permission: 'home.view' } },
];
