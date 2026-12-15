import type { RouteRecordRaw } from 'vue-router';
import GamePage from '@/features/game/pages/GamePage.vue';

export const gameRoutes: RouteRecordRaw[] = [
  { path: '/game', name: 'game', component: GamePage, meta: { title: '新员工闯关', permission: 'game.read' } },
];
