import type { RouteRecordRaw } from 'vue-router';
import PollsPage from '@/features/polls/pages/PollsPage.vue';
import PollDetailPage from '@/features/polls/pages/PollDetailPage.vue';

export const pollsRoutes: RouteRecordRaw[] = [
  {
    path: '/polls',
    name: 'polls',
    component: PollsPage,
    meta: { title: '投票与问卷', permission: 'polls.read' },
  },
  {
    path: '/polls/:id',
    name: 'poll-detail',
    component: PollDetailPage,
    meta: { title: '投票详情', permission: 'polls.read' },
  },
];
