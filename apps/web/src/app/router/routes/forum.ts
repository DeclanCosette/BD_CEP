import type { RouteRecordRaw } from 'vue-router';
import ForumPage from '@/features/forum/pages/ForumPage.vue';
import ForumDetailPage from '@/features/forum/pages/ForumDetailPage.vue';
import ForumEditorPage from '@/features/forum/pages/ForumEditorPage.vue';
import ReviewPage from '@/features/forum/pages/ReviewPage.vue';

export const forumRoutes: RouteRecordRaw[] = [
  { path: '/forum', name: 'forum', component: ForumPage, meta: { title: '员工论坛', permission: 'forum.read' } },
  { path: '/forum/new', name: 'forum-new', component: ForumEditorPage, meta: { title: '发帖', permission: 'forum.post.create' } },
  { path: '/forum/:id', name: 'forum-detail', component: ForumDetailPage, meta: { title: '帖子详情', permission: 'forum.read' } },
  { path: '/forum/:id/edit', name: 'forum-edit', component: ForumEditorPage, meta: { title: '编辑帖子', permission: 'forum.post.create' } },
  {
    path: '/admin/review',
    name: 'admin-review',
    component: ReviewPage,
    meta: { title: '内容审核', permission: 'admin.review.read' },
  },
];
