import type { RouteRecordRaw } from 'vue-router';
import DocsPage from '@/features/docs/pages/DocsPage.vue';
import DocDetailPage from '@/features/docs/pages/DocDetailPage.vue';
import DocEditorPage from '@/features/docs/pages/DocEditorPage.vue';

export const docsRoutes: RouteRecordRaw[] = [
  { path: '/docs', name: 'docs', component: DocsPage, meta: { title: '知识库', permission: 'docs.read' } },
  { path: '/docs/new', name: 'doc-new', component: DocEditorPage, meta: { title: '新建文档', permission: 'docs.create' } },
  { path: '/docs/:id', name: 'doc-detail', component: DocDetailPage, meta: { title: '文档详情', permission: 'docs.read' } },
  { path: '/docs/:id/edit', name: 'doc-edit', component: DocEditorPage, meta: { title: '编辑文档', permission: 'docs.update' } },
];
