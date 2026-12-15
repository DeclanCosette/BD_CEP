import type { RouteRecordRaw } from 'vue-router';
import KbarsPage from '@/features/kbars/pages/KbarsPage.vue';
import KbarDetailPage from '@/features/kbars/pages/KbarDetailPage.vue';
import CeoPage from '@/features/kbars/pages/CeoPage.vue';

export const kbarsRoutes: RouteRecordRaw[] = [
  { path: '/kbars', name: 'kbars', component: KbarsPage, meta: { title: '社群 K 吧', permission: 'kbars.read' } },
  { path: '/kbars/:id', name: 'kbar-detail', component: KbarDetailPage, meta: { title: 'K 吧详情', permission: 'kbars.read' } },
  { path: '/ceo', name: 'ceo', component: CeoPage, meta: { title: '雷总在线', permission: 'ceo.read' } },
];
