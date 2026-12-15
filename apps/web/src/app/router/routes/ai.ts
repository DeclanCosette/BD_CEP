import type { RouteRecordRaw } from 'vue-router';
import AiPage from '@/features/ai/pages/AiPage.vue';

export const aiRoutes: RouteRecordRaw[] = [
  { path: '/ai', name: 'ai', component: AiPage, meta: { title: 'AI 咨询', permission: 'ai.ask' } },
  {
    path: '/ai/:conversationId',
    name: 'ai-conversation',
    component: AiPage,
    meta: { title: 'AI 咨询', permission: 'ai.ask' },
  },
];
