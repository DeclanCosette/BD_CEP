import { beforeAll, describe, expect, it } from 'vitest';
import { api, loginAs } from '../helpers/api';

interface HomeSummaryResponse {
  config: {
    ctaText?: string;
    ctaTarget?: string;
    askPlaceholder?: string;
    todayKeys?: string[];
    quickKeys?: string[];
    [key: string]: unknown;
  };
  hero: {
    greeting?: string;
    dateLabel?: string;
    stats?: Record<string, unknown>;
    [key: string]: unknown;
  };
  liveNotice?: { kind: 'live' | 'upcoming'; title: string } | null;
  today: Array<{ key: string; title: string; desc: string }>;
  quick: Array<{ key: string; title: string }>;
  feed: unknown[];
  polls: Array<{ id: string; title: string; totalVotes: number; daysLeft: number }>;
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
  it('admin GET /home/summary 返回 200 与原型 CTA 配置', async () => {
    const res = await api<HomeSummaryResponse>('GET', '/home/summary', { token: adminToken });

    expect(res.status, `GET /home/summary 应为 200，实际 ${res.status}：${JSON.stringify(res.data)}`).toBe(200);
    expect(res.data?.config, '响应应包含 config 对象').toBeTruthy();
    // 原型：Hero 主按钮为「新人闯关」→ /game
    expect(res.data.config.ctaText, 'config.ctaText 应为「新人闯关」').toBe('新人闯关');
    expect(res.data.config.ctaTarget, 'config.ctaTarget 应为 game').toBe('game');
    expect(typeof res.data.config.askPlaceholder, 'config.askPlaceholder 应为字符串').toBe('string');
  });

  it('返回 hero/today/quick/feed/polls/albums/sidebar/degraded 结构', async () => {
    const res = await api<HomeSummaryResponse>('GET', '/home/summary', { token: adminToken });

    expect(res.status, `GET /home/summary 应为 200，实际 ${res.status}：${JSON.stringify(res.data)}`).toBe(200);
    const body = res.data;

    expect(body.hero, '应包含 hero 对象').toBeTruthy();
    expect(typeof body.hero.greeting, 'hero.greeting 应为字符串').toBe('string');
    expect(typeof body.hero.dateLabel, 'hero.dateLabel 应为字符串').toBe('string');
    expect(body.hero.stats, 'hero.stats 应为对象').toBeTruthy();
    expect(typeof body.hero.stats, 'hero.stats 类型应为 object').toBe('object');

    for (const key of ['today', 'quick', 'feed', 'polls', 'albums'] as const) {
      expect(Array.isArray(body[key]), `${key} 应为数组，实际：${JSON.stringify(body[key])}`).toBe(true);
    }

    // liveNotice：无直播/预告时为 null，有则为对象（前端回退到 config.notice）
    expect('liveNotice' in body, '响应应包含 liveNotice 字段（可为 null）').toBe(true);
    if (body.liveNotice) {
      expect(['live', 'upcoming']).toContain(body.liveNotice.kind);
      expect(typeof body.liveNotice.title).toBe('string');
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

  it('今日条按原型三项顺序：点赞卡 / 入司日与年陈 / 季度之星', async () => {
    const res = await api<HomeSummaryResponse>('GET', '/home/summary', { token: adminToken });

    expect(res.status, `GET /home/summary 应为 200，实际 ${res.status}：${JSON.stringify(res.data)}`).toBe(200);
    const today = res.data.today;
    expect(Array.isArray(today)).toBe(true);
    expect(today.length, '今日条最多 3 项').toBeLessThanOrEqual(3);

    const keys = today.map((item) => item.key);
    expect(keys, '今日条首项应为点赞卡').toContain('cards');
    // 数据缺失的项按设计跳过，因此只断言「出现的 key 属于原型集合且顺序正确」
    const order = ['cards', 'care', 'honor'];
    const indexes = keys.map((key) => order.indexOf(key));
    expect(indexes.every((index) => index >= 0), `今日条 key 应属于 ${order.join('/')}，实际：${keys.join(',')}`).toBe(true);
    expect([...indexes].sort((a, b) => a - b), '今日条顺序应与原型一致').toEqual(indexes);
  });

  it('正在投票字段完整（id / title / totalVotes / daysLeft）', async () => {
    const res = await api<HomeSummaryResponse>('GET', '/home/summary', { token: adminToken });

    expect(res.status, `GET /home/summary 应为 200，实际 ${res.status}：${JSON.stringify(res.data)}`).toBe(200);
    const polls = res.data.polls;
    expect(Array.isArray(polls)).toBe(true);
    expect(polls.length, '主栏最多展示 2 个投票').toBeLessThanOrEqual(2);

    for (const [index, poll] of polls.entries()) {
      expect(poll.id, `polls[${index}].id 应存在`).toBeTruthy();
      expect(typeof poll.title, `polls[${index}].title 应为字符串`).toBe('string');
      expect(typeof poll.totalVotes, `polls[${index}].totalVotes 应为数字`).toBe('number');
      expect(typeof poll.daysLeft, `polls[${index}].daysLeft 应为数字`).toBe('number');
    }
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

  it('快捷入口为原型 8 项（默认配置）', async () => {
    const res = await api<HomeSummaryResponse>('GET', '/home/summary', { token: adminToken });

    expect(res.status, `GET /home/summary 应为 200，实际 ${res.status}：${JSON.stringify(res.data)}`).toBe(200);
    const quick = res.data.quick;
    expect(Array.isArray(quick)).toBe(true);
    const keys = quick.map((item) => item.key);
    expect(keys, '默认快捷入口应为原型 8 项').toEqual([
      'news',
      'forum',
      'albums',
      'videos',
      'docs',
      'qa',
      'polls',
      'ai',
    ]);
  });
});
