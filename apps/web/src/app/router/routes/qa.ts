import type { RouteRecordRaw } from 'vue-router';
import QaPage from '@/features/qa/pages/QaPage.vue';
import QaDetailPage from '@/features/qa/pages/QaDetailPage.vue';
import QaAskPage from '@/features/qa/pages/QaAskPage.vue';

export const qaRoutes: RouteRecordRaw[] = [
  { path: '/qa', name: 'qa', component: QaPage, meta: { title: '不懂就问', permission: 'qa.read' } },
  { path: '/qa/new', name: 'qa-new', component: QaAskPage, meta: { title: '提问', permission: 'qa.question.create' } },
  { path: '/qa/:id', name: 'qa-detail', component: QaDetailPage, meta: { title: '问题详情', permission: 'qa.read' } },
];
