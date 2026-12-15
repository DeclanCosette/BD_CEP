import type { RouteRecordRaw } from 'vue-router';
import AppsPage from '@/features/apps/pages/AppsPage.vue';

export const appsRoutes: RouteRecordRaw[] = [
  {
    path: '/apps',
    name: 'apps',
    component: AppsPage,
    meta: { title: '应用中心', permission: 'apps.read' },
  },
  {
    path: '/apps/:id',
    name: 'app-detail',
    component: AppsPage,
    meta: { title: '应用详情', permission: 'apps.read' },
  },
];
