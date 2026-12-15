import type { RouteRecordRaw } from 'vue-router';
import SearchPage from '@/features/search/pages/SearchPage.vue';

export const searchRoutes: RouteRecordRaw[] = [
  { path: '/search', name: 'search', component: SearchPage, meta: { title: '搜索', permission: 'search.read' } },
];
