import { beforeAll, describe, expect, it } from 'vitest';
import { api, loginAs } from '../helpers/api';

interface HomeSummaryResponse {
  config: {
    ctaText?: string;
    ctaTarget?: string;
    [key: string]: unknown;
  };
  hero: {
    greeting?: string;
    dateLabel?: string;
    stats?: Record<string, unknown>;
    [key: string]: unknown;
  };
  today: unknown[];
  quick: unknown[];
  feed: unknown[];
  albums: unknown[];
  sidebar: {
    festival: unknown;
    birthdays: Array<{
      user: { id: string; name: string; avatarUrl?: string | null };
      date: string;
      [key: string]: unknown;
    }>;
    topics: unknown[];
    activities: unknown[];
    ceoMessage: unknown;
    [key: string]: unknown;
  };
  degraded: unknown[];
  [key: string]: unknown;
}

let adminToken = '';

beforeAll(async () => {
  adminToken = await loginAs('admin');
});

describe('home 首页聚合（接口）', () => {
  it('admin GET /home/summary 返回 200 与 CTA 配置', async () => {
    const res = await api<HomeSummaryResponse>('GET', '/home/summary', { token: adminToken });

    expect(res.status, `GET /home/summary 应为 200，实际 ${res.status}：${JSON.stringify(res.data)}`).toBe(200);
    expect(res.data?.config, '响应应包含 config 对象').toBeTruthy();
    expect(res.data.config.ctaText, 'config.ctaText 应为「走进社区」').toBe('走进社区');
    expect(res.data.config.ctaTarget, 'config.ctaTarget 应为 /forum').toBe('/forum');
  });

  it('返回 hero/today/quick/feed/albums/sidebar/degraded 结构', async () => {
    const res = await api<HomeSummaryResponse>('GET', '/home/summary', { token: adminToken });

    expect(res.status, `GET /home/summary 应为 200，实际 ${res.status}：${JSON.stringify(res.data)}`).toBe(200);
    const body = res.data;

    expect(body.hero, '应包含 hero 对象').toBeTruthy();
    expect(typeof body.hero.greeting, 'hero.greeting 应为字符串').toBe('string');
    expect(typeof body.hero.dateLabel, 'hero.dateLabel 应为字符串').toBe('string');
    expect(body.hero.stats, 'hero.stats 应为对象').toBeTruthy();
    expect(typeof body.hero.stats, 'hero.stats 类型应为 object').toBe('object');

    for (const key of ['today', 'quick', 'feed', 'albums'] as const) {
      expect(Array.isArray(body[key]), `${key} 应为数组，实际：${JSON.stringify(body[key])}`).toBe(true);
    }

    expect(body.sidebar, '应包含 sidebar 对象').toBeTruthy();
    expect(typeof body.sidebar, 'sidebar 类型应为 object').toBe('object');
    expect(body.sidebar).not.toBeNull();

    for (const key of ['festival', 'birthdays', 'topics', 'activities', 'ceoMessage'] as const) {
      expect(
        Object.prototype.hasOwnProperty.call(body.sidebar, key),
        `sidebar 应包含键 ${key}，实际键：${Object.keys(body.sidebar).join(',')}`,
      ).toBe(true);
    }

    expect(Array.isArray(body.sidebar.birthdays), 'sidebar.birthdays 应为数组').toBe(true);
    expect(Array.isArray(body.sidebar.topics), 'sidebar.topics 应为数组').toBe(true);
    expect(Array.isArray(body.sidebar.activities), 'sidebar.activities 应为数组').toBe(true);

    expect(Array.isArray(body.degraded), `degraded 应为数组，实际：${JSON.stringify(body.degraded)}`).toBe(true);
  });

  it('sidebar.birthdays 元素包含 user.id / user.name / date', async () => {
    const res = await api<HomeSummaryResponse>('GET', '/home/summary', { token: adminToken });

    expect(res.status, `GET /home/summary 应为 200，实际 ${res.status}：${JSON.stringify(res.data)}`).toBe(200);
    const birthdays = res.data.sidebar?.birthdays;
    expect(Array.isArray(birthdays), 'sidebar.birthdays 应为数组').toBe(true);

    for (const [index, item] of (birthdays ?? []).entries()) {
      expect(item?.user?.id, `birthdays[${index}].user.id 应存在`).toBeTruthy();
      expect(typeof item?.user?.id, `birthdays[${index}].user.id 应为字符串`).toBe('string');
      expect(item?.user?.name, `birthdays[${index}].user.name 应存在`).toBeTruthy();
      expect(typeof item?.user?.name, `birthdays[${index}].user.name 应为字符串`).toBe('string');
      expect(item?.date, `birthdays[${index}].date 应存在`).toBeTruthy();
      expect(typeof item?.date, `birthdays[${index}].date 应为字符串`).toBe('string');
    }
  });
});
