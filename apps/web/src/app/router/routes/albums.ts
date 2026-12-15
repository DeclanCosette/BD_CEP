import type { RouteRecordRaw } from 'vue-router';
import AlbumsPage from '@/features/albums/pages/AlbumsPage.vue';
import AlbumDetailPage from '@/features/albums/pages/AlbumDetailPage.vue';

export const albumsRoutes: RouteRecordRaw[] = [
  { path: '/albums', name: 'albums', component: AlbumsPage, meta: { title: '相册', permission: 'albums.read' } },
  {
    path: '/albums/:id',
    name: 'album-detail',
    component: AlbumDetailPage,
    meta: { title: '相册详情', permission: 'albums.read' },
  },
];
