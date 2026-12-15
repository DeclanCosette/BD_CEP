import { beforeAll, describe, expect, it } from 'vitest';
import { api, decodeJwt, loginAs } from '../helpers/api';

interface ListBody {
  items?: unknown;
  nextCursor?: unknown;
}

interface SearchBody {
  query?: unknown;
  normalizedQuery?: unknown;
  type?: unknown;
  degraded?: unknown;
  groups?: unknown;
  nextCursor?: unknown;
  total?: unknown;
}

let employeeToken: string;

beforeAll(async () => {
  employeeToken = await loginAs('employee');
});

describe('内容浏览接口（employee 只读）', () => {
  it('登录 token 角色为 employee', () => {
    const payload = decodeJwt(employeeToken);
    expect(payload.role).toBe('employee');
    expect(payload.permissions).toContain('news.read');
    expect(payload.permissions).toContain('docs.read');
  });

  it('GET /news?limit=3 返回 200，items 为数组，非空时首项含 id/title', async () => {
    const res = await api<ListBody>('GET', '/news?limit=3', { token: employeeToken });
    expect(res.status, `GET /news?limit=3 -> ${res.status} ${JSON.stringify(res.data)}`).toBe(200);
    const body = res.data as ListBody;
    expect(Array.isArray(body.items), 'items 应为数组').toBe(true);
    const items = body.items as Array<Record<string, unknown>>;
    if (items.length > 0) {
      expect(items[0], '新闻首项应含 id').toHaveProperty('id');
      expect(items[0], '新闻首项应含 title').toHaveProperty('title');
      expect(typeof items[0].id).toBe('string');
      expect(typeof items[0].title).toBe('string');
    }
  });

  it('GET /docs?limit=3 返回 200，items 为数组', async () => {
    const res = await api<ListBody>('GET', '/docs?limit=3', { token: employeeToken });
    expect(res.status, `GET /docs?limit=3 -> ${res.status} ${JSON.stringify(res.data)}`).toBe(200);
    const body = res.data as ListBody;
    expect(Array.isArray(body.items), 'items 应为数组').toBe(true);
  });

  it('GET /search?q=半岛 返回 200 且为结构化对象（非 500）', async () => {
    const res = await api<SearchBody>(
      'GET',
      `/search?q=${encodeURIComponent('半岛')}`,
      { token: employeeToken },
    );
    expect(
      res.status,
      `GET /search?q=半岛 -> ${res.status} ${JSON.stringify(res.data)}`,
    ).toBe(200);
    const body = res.data as SearchBody;
    expect(body !== null && typeof body === 'object' && !Array.isArray(body), '响应应为对象').toBe(true);
    expect(typeof body.query, 'query 应为字符串').toBe('string');
    expect(Array.isArray(body.groups), 'groups 应为数组').toBe(true);
    expect(typeof body.total, 'total 应为数字').toBe('number');
    expect(typeof body.degraded, 'degraded 应为布尔值').toBe('boolean');
  });

  it('GET /festival/current 返回 200', async () => {
    const res = await api('GET', '/festival/current', { token: employeeToken });
    expect(
      res.status,
      `GET /festival/current -> ${res.status} ${JSON.stringify(res.data)}`,
    ).toBe(200);
    expect(res.data !== null && typeof res.data === 'object' && !Array.isArray(res.data)).toBe(true);
  });

  it('GET /videos?limit=3 返回 200', async () => {
    const res = await api<ListBody>('GET', '/videos?limit=3', { token: employeeToken });
    expect(res.status, `GET /videos?limit=3 -> ${res.status} ${JSON.stringify(res.data)}`).toBe(200);
    expect(Array.isArray((res.data as ListBody).items), 'items 应为数组').toBe(true);
  });

  it('GET /albums?limit=3 返回 200，items 为数组', async () => {
    const res = await api<ListBody>('GET', '/albums?limit=3', { token: employeeToken });
    expect(res.status, `GET /albums?limit=3 -> ${res.status} ${JSON.stringify(res.data)}`).toBe(200);
    const body = res.data as ListBody;
    expect(Array.isArray(body.items), 'items 应为数组').toBe(true);
  });
});
