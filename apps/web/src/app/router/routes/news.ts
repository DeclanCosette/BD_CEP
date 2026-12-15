import type { RouteRecordRaw } from 'vue-router';
import NewsListPage from '@/features/news/pages/NewsListPage.vue';
import NewsDetailPage from '@/features/news/pages/NewsDetailPage.vue';
import NewsEditorPage from '@/features/news/pages/NewsEditorPage.vue';
import NewsManagePage from '@/features/news/pages/NewsManagePage.vue';
import SharedNewsPage from '@/features/news/pages/SharedNewsPage.vue';

export const newsRoutes: RouteRecordRaw[] = [
  { path: '/news', name: 'news', component: NewsListPage, meta: { title: '新闻动态', permission: 'news.read' } },
  { path: '/news/new', name: 'news-new', component: NewsEditorPage, meta: { title: '写新闻', permission: 'news.publish' } },
  { path: '/news/manage', name: 'news-manage', component: NewsManagePage, meta: { title: '新闻管理', permission: 'news.manage' } },
  { path: '/news/:id', name: 'news-detail', component: NewsDetailPage, meta: { title: '新闻详情', permission: 'news.read' } },
  { path: '/news/:id/edit', name: 'news-edit', component: NewsEditorPage, meta: { title: '编辑新闻', permission: 'news.manage' } },
  { path: '/s/:token', name: 'news-shared', component: SharedNewsPage, meta: { title: '分享内容', public: true, bare: true } },
];
