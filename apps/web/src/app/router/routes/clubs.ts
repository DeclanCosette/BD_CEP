import type { RouteRecordRaw } from 'vue-router';
import ClubsPage from '@/features/clubs/pages/ClubsPage.vue';
import ClubDetailPage from '@/features/clubs/pages/ClubDetailPage.vue';
import ActivityDetailPage from '@/features/clubs/pages/ActivityDetailPage.vue';

export const clubsRoutes: RouteRecordRaw[] = [
  { path: '/clubs', name: 'clubs', component: ClubsPage, meta: { title: '活动与俱乐部', permission: 'clubs.read' } },
  { path: '/clubs/:id', name: 'club-detail', component: ClubDetailPage, meta: { title: '俱乐部详情', permission: 'clubs.read' } },
  {
    path: '/clubs/:clubId/activities/:id',
    name: 'activity-detail',
    component: ActivityDetailPage,
    meta: { title: '活动详情', permission: 'clubs.read' },
  },
];
