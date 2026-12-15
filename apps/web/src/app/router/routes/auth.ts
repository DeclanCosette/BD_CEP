import type { RouteRecordRaw } from 'vue-router';
import LoginPage from '@/features/auth/pages/LoginPage.vue';

export const authRoutes: RouteRecordRaw[] = [
  { path: '/login', name: 'login', component: LoginPage, meta: { title: '登录', bare: true, public: true } },
];
