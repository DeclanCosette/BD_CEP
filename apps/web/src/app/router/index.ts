import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import { installGuards } from './guards';
import { authRoutes } from './routes/auth';
import { homeRoutes } from './routes/home';
import { newsRoutes } from './routes/news';
import { albumsRoutes } from './routes/albums';
import { videosRoutes } from './routes/videos';
import { festivalRoutes } from './routes/festival';
import { docsRoutes } from './routes/docs';
import { searchRoutes } from './routes/search';
import { forumRoutes } from './routes/forum';
import { kbarsRoutes } from './routes/kbars';
import { qaRoutes } from './routes/qa';
import { resourcesRoutes } from './routes/resources';
import { clubsRoutes } from './routes/clubs';
import { pollsRoutes } from './routes/polls';
import { adminRoutes } from './routes/admin';
import { cardsRoutes } from './routes/cards';
import { careRoutes } from './routes/care';
import { honorRoutes } from './routes/honor';
import { gameRoutes } from './routes/game';
import { appsRoutes } from './routes/apps';
import { aiRoutes } from './routes/ai';
import { notificationsRoutes } from './routes/notifications';
import { pointsRoutes } from './routes/points';
import NotFoundView from '@/views/NotFoundView.vue';

const routes: RouteRecordRaw[] = [
  { path: '/', redirect: '/home' },
  ...authRoutes,
  ...homeRoutes,
  ...newsRoutes,
  ...albumsRoutes,
  ...videosRoutes,
  ...festivalRoutes,
  ...docsRoutes,
  ...searchRoutes,
  ...forumRoutes,
  ...kbarsRoutes,
  ...qaRoutes,
  ...resourcesRoutes,
  ...clubsRoutes,
  ...pollsRoutes,
  ...adminRoutes,
  ...cardsRoutes,
  ...careRoutes,
  ...honorRoutes,
  ...gameRoutes,
  ...appsRoutes,
  ...aiRoutes,
  ...notificationsRoutes,
  ...pointsRoutes,
  { path: '/:pathMatch(.*)*', name: 'not-found', component: NotFoundView, meta: { title: '页面不存在' } },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(_to, _from, saved) {
    return saved ?? { top: 0 };
  },
});

installGuards(router);

export default router;
