import type { RouteRecordRaw } from 'vue-router';
import FestivalPage from '@/features/festival/pages/FestivalPage.vue';

export const festivalRoutes: RouteRecordRaw[] = [
  { path: '/festival', name: 'festival', component: FestivalPage, meta: { title: '节日关怀', permission: 'festival.read' } },
];
