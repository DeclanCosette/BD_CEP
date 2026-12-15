import type { RouteRecordRaw } from 'vue-router';
import AdminPage from '@/features/admin/pages/AdminPage.vue';

export const adminRoutes: RouteRecordRaw[] = [
  { path: '/admin', name: 'admin-root', redirect: '/admin/overview' },
  {
    path: '/admin/:tab?',
    name: 'admin',
    component: AdminPage,
    meta: { title: '管理后台', permission: 'admin.access' },
  },
];
