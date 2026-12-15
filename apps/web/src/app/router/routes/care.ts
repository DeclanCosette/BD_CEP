import type { RouteRecordRaw } from 'vue-router';
import CarePage from '@/features/care/pages/CarePage.vue';

export const careRoutes: RouteRecordRaw[] = [
  { path: '/care', name: 'care', component: CarePage, meta: { title: '关怀中心', permission: 'care.read' } },
];
