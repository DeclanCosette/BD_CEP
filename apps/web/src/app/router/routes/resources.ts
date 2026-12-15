import type { RouteRecordRaw } from 'vue-router';

export const resourcesRoutes: RouteRecordRaw[] = [
  {
    path: '/resources',
    name: 'resources',
    component: () => import('@/features/resources/pages/ResourcesPage.vue'),
    meta: { title: '资源交换', permission: 'resources.read' },
  },
];
