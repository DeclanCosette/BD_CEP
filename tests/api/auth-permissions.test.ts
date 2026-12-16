import { describe, expect, it } from 'vitest';
import { ACCOUNTS, type AccountKey } from '../helpers/accounts';
import { api, decodeJwt, loginAs, loginByUsername, loginByWecom } from '../helpers/api';

const ACCOUNT_KEYS = Object.keys(ACCOUNTS) as AccountKey[];

interface DevLoginResponse {
  accessToken?: string;
  tokenType?: string;
  user?: {
    id?: string;
    name?: string;
    role?: string;
  };
}

describe('auth 登录与权限（接口）', () => {
  it('8 个种子账号均可使用 username/password 登录并返回 accessToken', async () => {
    expect(ACCOUNT_KEYS).toHaveLength(8);

    for (const key of ACCOUNT_KEYS) {
      const account = ACCOUNTS[key];
      const res = await api<DevLoginResponse>('POST', '/auth/dev-login', {
        body: { username: account.username, password: account.password },
      });

      expect(
        [200, 201],
        `${key}(${account.username}) 登录状态码应为 200/201，实际 ${res.status}：${JSON.stringify(res.data)}`,
      ).toContain(res.status);
      expect(
        typeof res.data?.accessToken,
        `${key}(${account.username}) 应返回 accessToken，实际响应：${JSON.stringify(res.data)}`,
      ).toBe('string');
      expect(res.data.accessToken!.length, `${key}(${account.username}) accessToken 不应为空`).toBeGreaterThan(0);
      expect(res.data.user?.role, `${key}(${account.username}) 返回的角色应为 ${account.role}`).toBe(account.role);
    }
  });

  it('admin 使用 admin123，其余 7 个账号使用 123456', async () => {
    expect(ACCOUNTS.admin.password).toBe('admin123');
    for (const key of ACCOUNT_KEYS) {
      if (key === 'admin') continue;
      expect(ACCOUNTS[key].password, `${key} 的种子密码应为 123456`).toBe('123456');
    }

    const token = await loginByUsername(ACCOUNTS.admin.username, 'admin123');
    expect(decodeJwt(token).role, 'admin 登录后 JWT 角色应为 admin').toBe('admin');
  });

  it('错误密码返回 401', async () => {
    const res = await api<DevLoginResponse>('POST', '/auth/dev-login', {
      body: { username: ACCOUNTS.admin.username, password: 'definitely-wrong-password' },
    });

    expect(res.status, `错误密码应返回 401，实际 ${res.status}：${JSON.stringify(res.data)}`).toBe(401);
    expect(res.data?.accessToken, '错误密码不应返回 accessToken').toBeUndefined();
  });

  it('不存在的用户名返回 401', async () => {
    const res = await api<DevLoginResponse>('POST', '/auth/dev-login', {
      body: { username: `no-such-user-${Date.now()}`, password: '123456' },
    });

    expect(res.status, `不存在的用户名应返回 401，实际 ${res.status}：${JSON.stringify(res.data)}`).toBe(401);
    expect(res.data?.accessToken, '不存在的用户名不应返回 accessToken').toBeUndefined();
  });

  it('dev-login 传 { wecomUserId: "lin.zhiwei" } 登录成功', async () => {
    const res = await api<DevLoginResponse>('POST', '/auth/dev-login', {
      body: { wecomUserId: 'lin.zhiwei' },
    });

    expect(
      [200, 201],
      `wecomUserId 登录状态码应为 200/201，实际 ${res.status}：${JSON.stringify(res.data)}`,
    ).toContain(res.status);
    expect(res.data?.accessToken, 'wecomUserId 登录应返回 accessToken').toBeTruthy();
    expect(decodeJwt(res.data!.accessToken!).role, 'lin.zhiwei 应为 admin').toBe('admin');

    // 助手函数走同一条 dev-login 路径
    const helperToken = await loginByWecom('lin.zhiwei');
    expect(decodeJwt(helperToken).role, 'loginByWecom(lin.zhiwei) 应返回 admin token').toBe('admin');
  });

  it('JWT 权限矩阵：相册创建/上传、荣誉评选管理、后台权限与删除权限', async () => {
    const [adminToken, reviewerToken, ceoToken, employeeToken] = await Promise.all([
      loginAs('admin'),
      loginAs('reviewer'),
      loginAs('ceo'),
      loginAs('employee'),
    ]);

    const admin = decodeJwt(adminToken);
    const reviewer = decodeJwt(reviewerToken);
    const ceo = decodeJwt(ceoToken);
    const employee = decodeJwt(employeeToken);

    expect(admin.role, 'admin JWT 角色').toBe('admin');
    expect(reviewer.role, 'reviewer JWT 角色').toBe('reviewer');
    expect(ceo.role, 'ceo JWT 角色').toBe('ceo');
    expect(employee.role, 'employee JWT 角色').toBe('employee');

    for (const [label, payload] of [
      ['admin', admin],
      ['reviewer', reviewer],
      ['ceo', ceo],
      ['employee', employee],
    ] as const) {
      expect(
        payload.permissions,
        `${label} 应拥有 clubs.activity.create，实际权限：${JSON.stringify(payload.permissions)}`,
      ).toContain('clubs.activity.create');
    }
    expect(
      employee.permissions,
      `employee 不应拥有静态 clubs.activity.manage，实际权限：${JSON.stringify(employee.permissions)}`,
    ).not.toContain('clubs.activity.manage');
    expect(
      admin.permissions,
      `admin 应拥有 clubs.activity.manage，实际权限：${JSON.stringify(admin.permissions)}`,
    ).toContain('clubs.activity.manage');

    for (const [label, payload] of [
      ['admin', admin],
      ['reviewer', reviewer],
      ['ceo', ceo],
    ] as const) {
      expect(
        payload.permissions,
        `${label} 应拥有 videos.live.end，实际权限：${JSON.stringify(payload.permissions)}`,
      ).toContain('videos.live.end');
    }
    expect(
      employee.permissions,
      `employee 不应拥有 videos.live.end，实际权限：${JSON.stringify(employee.permissions)}`,
    ).not.toContain('videos.live.end');

    for (const [label, payload] of [
      ['admin', admin],
      ['reviewer', reviewer],
      ['ceo', ceo],
    ] as const) {
      expect(
        payload.permissions,
        `${label} 应拥有 albums.create，实际权限：${JSON.stringify(payload.permissions)}`,
      ).toContain('albums.create');
      expect(
        payload.permissions,
        `${label} 应拥有 albums.upload，实际权限：${JSON.stringify(payload.permissions)}`,
      ).toContain('albums.upload');
      expect(
        payload.permissions,
        `${label} 应拥有 albums.manage，实际权限：${JSON.stringify(payload.permissions)}`,
      ).toContain('albums.manage');
      expect(
        payload.permissions,
        `${label} 应拥有 albums.delete，实际权限：${JSON.stringify(payload.permissions)}`,
      ).toContain('albums.delete');
    }

    expect(
      employee.permissions,
      `employee(gqh) 不应拥有 albums.create，实际权限：${JSON.stringify(employee.permissions)}`,
    ).not.toContain('albums.create');
    expect(
      employee.permissions,
      `employee(gqh) 不应拥有 albums.upload，实际权限：${JSON.stringify(employee.permissions)}`,
    ).not.toContain('albums.upload');
    expect(
      employee.permissions,
      `employee(gqh) 不应拥有 albums.manage，实际权限：${JSON.stringify(employee.permissions)}`,
    ).not.toContain('albums.manage');
    expect(
      employee.permissions,
      `employee(gqh) 不应拥有 albums.delete，实际权限：${JSON.stringify(employee.permissions)}`,
    ).not.toContain('albums.delete');

    expect(
      reviewer.permissions,
      `reviewer 应拥有 admin.review.read，实际权限：${JSON.stringify(reviewer.permissions)}`,
    ).toContain('admin.review.read');

    for (const [label, payload] of [
      ['admin', admin],
      ['reviewer', reviewer],
      ['ceo', ceo],
    ] as const) {
      expect(
        payload.permissions,
        `${label} 应拥有 honor.manage，实际权限：${JSON.stringify(payload.permissions)}`,
      ).toContain('honor.manage');
    }
    expect(
      employee.permissions,
      `employee(gqh) 不应拥有 honor.manage，实际权限：${JSON.stringify(employee.permissions)}`,
    ).not.toContain('honor.manage');
    expect(
      ceo.permissions,
      `ceo 应拥有 admin.access（与审核员对齐），实际权限：${JSON.stringify(ceo.permissions)}`,
    ).toContain('admin.access');
    expect(
      ceo.permissions,
      `ceo 应拥有 admin.review.read（与审核员对齐），实际权限：${JSON.stringify(ceo.permissions)}`,
    ).toContain('admin.review.read');
    expect(
      ceo.permissions,
      `ceo 应拥有雷总在线回复权限，实际权限：${JSON.stringify(ceo.permissions)}`,
    ).toContain('ceo.reply');
    expect(
      admin.permissions,
      `admin 应拥有 albums.delete，实际权限：${JSON.stringify(admin.permissions)}`,
    ).toContain('albums.delete');
  });
});
