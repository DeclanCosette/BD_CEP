import type { RouteRecordRaw } from 'vue-router';
import HonorPage from '@/features/honor/pages/HonorPage.vue';

export const honorRoutes: RouteRecordRaw[] = [
  { path: '/honor', name: 'honor', component: HonorPage, meta: { title: '荣誉榜', permission: 'honor.read' } },
];
