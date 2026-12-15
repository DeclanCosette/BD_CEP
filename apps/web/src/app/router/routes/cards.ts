import type { RouteRecordRaw } from 'vue-router';
import CardsPage from '@/features/cards/pages/CardsPage.vue';

export const cardsRoutes: RouteRecordRaw[] = [
  {
    path: '/cards',
    name: 'cards',
    component: CardsPage,
    meta: { title: '点赞卡', permission: 'cards.read' },
  },
];
