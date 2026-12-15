import { beforeAll, describe, expect, it } from 'vitest';
import { api, decodeJwt, idempotencyKey, loginAs, uniqueText } from '../helpers/api';

interface HomeSummaryResponse {
  sidebar?: {
    birthdays?: Array<{
      user?: { id?: string; name?: string };
      date?: string;
    }>;
  };
}

interface WishAuthor {
  id: string;
  displayName: string;
  avatarUrl: string | null;
}

interface WishItem {
  id: string;
  eventId: string;
  author: WishAuthor;
  text: string;
  createdAt: string;
  canDelete?: boolean;
}

interface BirthdayWishListResponse {
  items: WishItem[];
  total: number;
  readOnly: boolean;
  canCreate: boolean;
}

interface CreateWishResponse extends WishItem {}

let adminToken = '';
let employeeToken = '';
let employeeId = '';
let targetUserId: string | null = null;

beforeAll(async () => {
  [adminToken, employeeToken] = await Promise.all([loginAs('admin'), loginAs('employee')]);
  employeeId = decodeJwt(employeeToken).sub;

  const homeRes = await api<HomeSummaryResponse>('GET', '/home/summary', { token: adminToken });
  expect(
    homeRes.status,
    `admin GET /home/summary 应为 200，实际 ${homeRes.status}：${JSON.stringify(homeRes.data)}`,
  ).toBe(200);
  targetUserId = homeRes.data?.sidebar?.birthdays?.[0]?.user?.id ?? null;
});

async function deleteWishAsEmployee(wishId: string) {
  return api('DELETE', `/care/wishes/${wishId}`, { token: employeeToken });
}

describe('care 生日祝福（接口）', () => {
  it('employee(gqh) GET /care/birthday-wishes/:userId 返回列表结构且 canCreate 为 true', async (ctx) => {
    if (!targetUserId) {
      ctx.skip();
      return;
    }

    const res = await api<BirthdayWishListResponse>(
      'GET',
      `/care/birthday-wishes/${targetUserId}`,
      { token: employeeToken },
    );

    expect(
      res.status,
      `GET /care/birthday-wishes/:userId 应为 200，实际 ${res.status}：${JSON.stringify(res.data)}`,
    ).toBe(200);
    expect(Array.isArray(res.data?.items), 'items 应为数组').toBe(true);
    expect(typeof res.data?.total, 'total 应为数字').toBe('number');
    expect(typeof res.data?.readOnly, 'readOnly 应为布尔值').toBe('boolean');
    expect(typeof res.data?.canCreate, 'canCreate 应为布尔值').toBe('boolean');
    expect(res.data.canCreate, 'employee 的 canCreate 应为 true').toBe(true);
  });

  it('创建生日祝福 201 → 列表包含 → 删除 204 → 列表不再包含', async (ctx) => {
    if (!targetUserId) {
      ctx.skip();
      return;
    }

    const wishText = uniqueText('生日快乐');
    let wishId: string | null = null;

    try {
      const before = await api<BirthdayWishListResponse>(
        'GET',
        `/care/birthday-wishes/${targetUserId}`,
        { token: employeeToken },
      );
      expect(
        before.status,
        `创建前 GET 列表应为 200，实际 ${before.status}：${JSON.stringify(before.data)}`,
      ).toBe(200);
      const baselineTotal = before.data.total;

      const createRes = await api<CreateWishResponse>(
        'POST',
        `/care/birthday-wishes/${targetUserId}`,
        {
          token: employeeToken,
          body: { text: wishText },
          headers: { 'Idempotency-Key': idempotencyKey() },
        },
      );

      expect(
        createRes.status,
        `POST /care/birthday-wishes/:userId 应为 201，实际 ${createRes.status}：${JSON.stringify(createRes.data)}`,
      ).toBe(201);
      expect(createRes.data?.id, '创建响应应包含 id').toBeTruthy();
      expect(createRes.data?.eventId, '创建响应应包含 eventId').toBeTruthy();
      expect(createRes.data?.author, '创建响应应包含 author').toBeTruthy();
      expect(createRes.data?.text, '创建响应应包含 text').toBeTruthy();
      expect(createRes.data?.createdAt, '创建响应应包含 createdAt').toBeTruthy();
      expect(typeof createRes.data.createdAt, 'createdAt 应为字符串').toBe('string');

      wishId = createRes.data.id;

      expect(
        createRes.data.eventId.startsWith('birthday:'),
        `eventId 应以 birthday: 开头，实际：${createRes.data.eventId}`,
      ).toBe(true);
      expect(
        createRes.data.eventId.includes(targetUserId),
        `eventId 应包含目标 userId ${targetUserId}，实际：${createRes.data.eventId}`,
      ).toBe(true);
      expect(createRes.data.text, '返回的祝福文案应与提交一致').toBe(wishText);
      expect(createRes.data.author?.id, 'author.id 应为当前 employee').toBe(employeeId);

      const after = await api<BirthdayWishListResponse>(
        'GET',
        `/care/birthday-wishes/${targetUserId}`,
        { token: employeeToken },
      );
      expect(
        after.status,
        `创建后 GET 列表应为 200，实际 ${after.status}：${JSON.stringify(after.data)}`,
      ).toBe(200);
      expect(
        after.data.total,
        `列表 total 应增加（创建前 ${baselineTotal}，创建后 ${after.data.total}）`,
      ).toBeGreaterThan(baselineTotal);
      expect(
        after.data.items.some((item) => item.id === wishId),
        `新祝福 ${wishId} 应出现在列表中`,
      ).toBe(true);
      expect(
        after.data.items.find((item) => item.id === wishId)?.text,
        '列表中新祝福的文案应与提交一致',
      ).toBe(wishText);

      const deleteRes = await deleteWishAsEmployee(wishId);
      expect(
        deleteRes.status,
        `employee DELETE /care/wishes/:id 应为 204，实际 ${deleteRes.status}：${JSON.stringify(deleteRes.data)}`,
      ).toBe(204);
      wishId = null;

      const finalList = await api<BirthdayWishListResponse>(
        'GET',
        `/care/birthday-wishes/${targetUserId}`,
        { token: employeeToken },
      );
      expect(
        finalList.status,
        `删除后 GET 列表应为 200，实际 ${finalList.status}：${JSON.stringify(finalList.data)}`,
      ).toBe(200);
      expect(
        finalList.data.items.some((item) => item.id === createRes.data.id),
        `已删除的祝福 ${createRes.data.id} 不应再出现在列表中`,
      ).toBe(false);
      expect(
        finalList.data.items.length,
        `删除后列表应比删除前少 1 条（删除前 ${after.data.items.length}，删除后 ${finalList.data.items.length}）`,
      ).toBe(after.data.items.length - 1);
    } finally {
      if (wishId) {
        // 测试中途失败也尝试清理自建祝福；删除接口幂等
        await deleteWishAsEmployee(wishId).catch(() => undefined);
      }
    }
  });

  it('POST 到不存在的 userId 返回 404', async () => {
    const res = await api(
      'POST',
      '/care/birthday-wishes/00000000-0000-0000-0000-000000000000',
      {
        token: employeeToken,
        body: { text: uniqueText('生日快乐') },
        headers: { 'Idempotency-Key': idempotencyKey() },
      },
    );

    expect(
      res.status,
      `向不存在的 userId 发祝福应返回 404，实际 ${res.status}：${JSON.stringify(res.data)}`,
    ).toBe(404);
  });
});
