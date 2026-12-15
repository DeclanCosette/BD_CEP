import type { RouteRecordRaw } from 'vue-router';

export const notificationsRoutes: RouteRecordRaw[] = [
  {
    path: '/notifications',
    name: 'notifications',
    component: () => import('@/features/notifications/pages/NotificationsPage.vue'),
    meta: { title: '通知中心', permission: 'notifications.read' },
  },
];
