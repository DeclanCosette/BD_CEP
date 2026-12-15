import type { RouteRecordRaw } from 'vue-router';
import VideosPage from '@/features/videos/pages/VideosPage.vue';

export const videosRoutes: RouteRecordRaw[] = [
  { path: '/videos', name: 'videos', component: VideosPage, meta: { title: '视频与直播', permission: 'videos.read' } },
];
