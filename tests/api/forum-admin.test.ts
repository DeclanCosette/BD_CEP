import { beforeAll, describe, expect, it } from 'vitest';
import { ACCOUNTS, type AccountKey } from '../helpers/accounts';
import { api, decodeJwt, loginAs } from '../helpers/api';

interface ListBody {
  items?: unknown;
  nextCursor?: unknown;
}

interface ReviewSummaryBody {
  statusCounts?: Record<string, number>;
  pending?: unknown;
}

interface ReviewListBody {
  items?: unknown;
}

const tokens = {} as Record<AccountKey, string>;

beforeAll(async () => {
  const [admin, reviewer, employee, ceo] = await Promise.all([
    loginAs('admin'),
    loginAs('reviewer'),
    loginAs('employee'),
    loginAs('ceo'),
  ]);
  tokens.admin = admin;
  tokens.reviewer = reviewer;
  tokens.employee = employee;
  tokens.ceo = ceo;
});

describe('论坛列表（员工只读）', () => {
  it('GET /forum/posts?limit=3 返回 200，items 为数组且含 nextCursor 字段', async () => {
    const res = await api<ListBody>('GET', '/forum/posts?limit=3', {
      token: tokens.employee,
    });
    expect(res.status, `forum list -> ${res.status} ${JSON.stringify(res.data)}`).toBe(200);
    const body = res.data as ListBody;
    expect(Array.isArray(body.items), 'items 应为数组').toBe(true);
    expect(Object.prototype.hasOwnProperty.call(body, 'nextCursor'), '应含 nextCursor 字段').toBe(true);
    expect(body.nextCursor === null || typeof body.nextCursor === 'string').toBe(true);
  });
});

describe('审核队列权限（GET /admin/reviews）', () => {
  const path = '/admin/reviews?status=pending&targetType=all&limit=20';
  const cases: Array<{ key: AccountKey; expected: number; allowed: boolean }> = [
    { key: 'admin', expected: 200, allowed: true },
    { key: 'reviewer', expected: 200, allowed: true },
    { key: 'employee', expected: 403, allowed: false },
    { key: 'ceo', expected: 403, allowed: false },
  ];

  describe.each(cases)(
    '$key → $expected',
    ({ key, expected, allowed }) => {
      it(`${ACCOUNTS[key].name} GET ${path} 返回 ${expected}`, async () => {
        const res = await api<ReviewListBody>('GET', path, { token: tokens[key] });
        expect(
          res.status,
          `${key} GET ${path} -> ${res.status} ${JSON.stringify(res.data)}`,
        ).toBe(expected);
        if (allowed) {
          const body = res.data as ReviewListBody;
          expect(Array.isArray(body.items), 'items 应为数组').toBe(true);
        }
      });
    },
  );
});

describe('审核汇总（GET /admin/reviews/summary）', () => {
  const cases: Array<{ key: AccountKey; expected: number }> = [
    { key: 'admin', expected: 200 },
    { key: 'reviewer', expected: 200 },
    { key: 'employee', expected: 403 },
  ];

  describe.each(cases)('$key → $expected', ({ key, expected }) => {
    it(`${ACCOUNTS[key].name} GET /admin/reviews/summary 返回 ${expected}`, async () => {
      const res = await api<ReviewSummaryBody>('GET', '/admin/reviews/summary', {
        token: tokens[key],
      });
      expect(
        res.status,
        `${key} GET /admin/reviews/summary -> ${res.status} ${JSON.stringify(res.data)}`,
      ).toBe(expected);
      if (expected === 200) {
        const body = res.data as ReviewSummaryBody;
        expect(body.statusCounts, '应含 statusCounts').toBeTruthy();
        expect(typeof body.statusCounts, 'statusCounts 应为对象').toBe('object');
        expect(Array.isArray(body.pending), 'pending 应为数组').toBe(true);
      }
    });
  });
});

describe('后台概览（GET /admin/metrics）', () => {
  it('admin 返回 200', async () => {
    const res = await api('GET', '/admin/metrics', { token: tokens.admin });
    expect(res.status, `admin GET /admin/metrics -> ${res.status} ${JSON.stringify(res.data)}`).toBe(200);
  });

  it('employee 返回 403', async () => {
    const res = await api('GET', '/admin/metrics', { token: tokens.employee });
    expect(
      res.status,
      `employee GET /admin/metrics -> ${res.status} ${JSON.stringify(res.data)}`,
    ).toBe(403);
  });
});

describe('reviewer 权限范围（审计日志 vs 运营配置）', () => {
  it('reviewer JWT 含 admin.audit.read、不含 admin.settings.read（与守卫 AND 语义一致）', () => {
    const payload = decodeJwt(tokens.reviewer);
    expect(payload.role).toBe('reviewer');
    expect(payload.permissions).toContain('admin.access');
    expect(payload.permissions).toContain('admin.review.read');
    expect(payload.permissions).toContain('admin.audit.read');
    expect(payload.permissions).not.toContain('admin.settings.read');
  });

  it('reviewer GET /admin/audit-logs?limit=3 返回 200', async () => {
    const res = await api('GET', '/admin/audit-logs?limit=3', { token: tokens.reviewer });
    expect(
      res.status,
      `reviewer GET /admin/audit-logs?limit=3 -> ${res.status} ${JSON.stringify(res.data)}`,
    ).toBe(200);
  });

  it('admin GET /admin/audit-logs?limit=3 返回 200', async () => {
    const res = await api('GET', '/admin/audit-logs?limit=3', { token: tokens.admin });
    expect(
      res.status,
      `admin GET /admin/audit-logs?limit=3 -> ${res.status} ${JSON.stringify(res.data)}`,
    ).toBe(200);
  });

  it('reviewer GET /admin/settings/keys 返回 403', async () => {
    const res = await api('GET', '/admin/settings/keys', { token: tokens.reviewer });
    expect(
      res.status,
      `reviewer GET /admin/settings/keys -> ${res.status} ${JSON.stringify(res.data)}`,
    ).toBe(403);
  });

  it('admin GET /admin/settings/keys 返回 200', async () => {
    const res = await api('GET', '/admin/settings/keys', { token: tokens.admin });
    expect(
      res.status,
      `admin GET /admin/settings/keys -> ${res.status} ${JSON.stringify(res.data)}`,
    ).toBe(200);
  });
});
