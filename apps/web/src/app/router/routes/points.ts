import type { RouteRecordRaw } from 'vue-router';
import PointsPage from '@/features/points/pages/PointsPage.vue';

export const pointsRoutes: RouteRecordRaw[] = [
  { path: '/points', name: 'points', component: PointsPage, meta: { title: '我的积分', permission: 'points.read' } },
];
