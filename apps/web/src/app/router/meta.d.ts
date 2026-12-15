import type { Permission } from '@bd/shared';

declare module 'vue-router' {
  interface RouteMeta {
    title?: string;
    permission?: Permission;
    /** 不套 AppShell（登录等整屏页面） */
    bare?: boolean;
    /** 无需登录 */
    public?: boolean;
  }
}

export {};
