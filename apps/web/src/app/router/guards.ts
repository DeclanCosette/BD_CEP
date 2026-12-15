import type { Router } from 'vue-router';
import { getAccessToken } from '@/api/client';
import { useSessionStore } from '@/stores/session';

const SITE = '桃花岛社区 · 半岛医疗';

export function installGuards(router: Router): void {
  router.beforeEach(async (to) => {
    const session = useSessionStore();

    if (session.status === 'unknown') {
      if (getAccessToken()) await session.fetchMe();
      else session.clear();
    }

    document.title = to.meta.title ? `${to.meta.title} · ${SITE}` : SITE;

    if (to.meta.public) {
      if (to.name === 'login' && session.isAuthenticated) {
        const redirect = typeof to.query.redirect === 'string' ? to.query.redirect : '/home';
        return redirect.startsWith('/') ? redirect : '/home';
      }
      return true;
    }

    if (!session.isAuthenticated) {
      return { name: 'login', query: { redirect: to.fullPath } };
    }

    if (to.meta.permission && !session.can(to.meta.permission)) {
      return { path: '/home', query: { forbidden: '1' } };
    }

    return true;
  });

  router.afterEach(() => {
    window.scrollTo(0, 0);
  });
}
