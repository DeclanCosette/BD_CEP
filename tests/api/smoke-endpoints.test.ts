import { beforeAll, describe, expect, it } from 'vitest';
import { api, decodeJwt, loginAs } from '../helpers/api';

interface SmokeCheck {
  module: string;
  path: string;
}

/** 与 scripts/smoke-all.ps1 的 $checks 保持一致的 30 个 GET 路径（原样复制）。 */
const SMOKE_CHECKS: SmokeCheck[] = [
  { module: 'home', path: '/home/summary' },
  { module: 'news', path: '/news?limit=3' },
  { module: 'news', path: '/news/categories' },
  { module: 'albums', path: '/albums?limit=3' },
  { module: 'videos', path: '/videos?limit=3' },
  { module: 'festival', path: '/festival/current' },
  { module: 'docs', path: '/docs?limit=3' },
  { module: 'docs', path: '/docs/categories' },
  { module: 'search', path: '/search?q=%E5%8D%8A%E5%B2%9B' },
  { module: 'search', path: '/search/hot' },
  { module: 'forum', path: '/forum/posts?limit=3' },
  { module: 'kbars', path: '/kbars' },
  { module: 'ceo', path: '/ceo/messages' },
  { module: 'qa', path: '/qa/questions?limit=3' },
  { module: 'resources', path: '/resources?limit=3' },
  { module: 'clubs', path: '/clubs?limit=3' },
  { module: 'polls', path: '/polls?limit=3' },
  { module: 'admin', path: '/admin/metrics' },
  { module: 'admin', path: '/admin/settings/keys' },
  { module: 'admin', path: '/admin/members?limit=3' },
  { module: 'admin', path: '/admin/audit-logs?limit=3' },
  { module: 'cards', path: '/cards?box=all&limit=3' },
  { module: 'care', path: '/care/overview' },
  { module: 'honor', path: '/honor/periods' },
  { module: 'points', path: '/points/ranking?window=90' },
  { module: 'game', path: '/game/questions' },
  { module: 'apps', path: '/apps' },
  { module: 'ai', path: '/ai/conversations' },
  { module: 'notifications', path: '/notifications?limit=3' },
  { module: 'notifications', path: '/notifications/unread-count' },
];

let adminToken: string;

beforeAll(async () => {
  adminToken = await loginAs('admin');
  const payload = decodeJwt(adminToken);
  expect(payload.role).toBe('admin');
});

describe('全模块 GET 冒烟（admin）', () => {
  it('冒烟清单包含 30 个端点', () => {
    expect(SMOKE_CHECKS).toHaveLength(30);
  });

  describe.each(SMOKE_CHECKS)('[$module] $path', ({ module, path }) => {
    it(`GET ${path} 返回 200`, async () => {
      const res = await api('GET', path, { token: adminToken });
      const preview =
        typeof res.data === 'string'
          ? res.data.slice(0, 200)
          : JSON.stringify(res.data).slice(0, 200);
      expect(
        res.status,
        `模块 ${module} 路径 GET ${path} 期望 200，实际 ${res.status}，响应: ${preview}`,
      ).toBe(200);
    });
  });
});
