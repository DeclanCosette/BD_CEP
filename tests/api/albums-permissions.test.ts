import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { api, decodeJwt, loginAs, uniqueText } from '../helpers/api';

interface AlbumCreateResponse {
  id: string;
  title: string;
  photoCount: number;
  owner: { id: string; name: string };
  version: number;
  createdAt: string;
}

interface AlbumDetailResponse {
  id: string;
  title: string;
  owner: { id: string; name: string };
  version: number;
  canManage: boolean;
  canDelete: boolean;
  [key: string]: unknown;
}

interface AlbumUpdateResponse {
  id: string;
  title: string;
  version: number;
  updatedAt: string;
}

interface AlbumListItem {
  id: string;
  title: string;
  owner: { id: string; name: string };
  version: number;
  [key: string]: unknown;
}

interface AlbumListResponse {
  items: AlbumListItem[];
  nextCursor: string | null;
  total: number;
  [key: string]: unknown;
}

const CREATE_PAYLOAD = {
  title: uniqueText('测试相册'),
  description: '自动化测试',
  date: '2026-12-15',
};

let adminToken = '';
let reviewerToken = '';
let ceoToken = '';
let employeeToken = '';

const createdAlbums: Array<{ id: string; version: number }> = [];

function trackAlbum(album: { id: string; version: number }): void {
  createdAlbums.push({ id: album.id, version: album.version });
}

function removeTrackedAlbum(id: string): void {
  const index = createdAlbums.findIndex((item) => item.id === id);
  if (index >= 0) createdAlbums.splice(index, 1);
}

async function deleteAlbumAs(token: string, album: { id: string; version: number }) {
  return api('DELETE', `/albums/${album.id}`, {
    token,
    // DELETE 不传 body / Content-Type，仅带 If-Match 与幂等键
    headers: {
      'If-Match': `W/"album-${album.id}-${album.version}"`,
      'Idempotency-Key': `test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    },
  });
}

async function deleteAlbumAsAdmin(album: { id: string; version: number }) {
  return deleteAlbumAs(adminToken, album);
}

beforeAll(async () => {
  [adminToken, reviewerToken, ceoToken, employeeToken] = await Promise.all([
    loginAs('admin'),
    loginAs('reviewer'),
    loginAs('ceo'),
    loginAs('employee'),
  ]);
});

afterEach(async () => {
  const pending = createdAlbums.splice(0, createdAlbums.length);
  for (const album of pending) {
    const res = await deleteAlbumAsAdmin(album);
    expect(
      [204, 404],
      `清理测试相册 ${album.id} 应返回 204/404，实际 ${res.status}：${JSON.stringify(res.data)}`,
    ).toContain(res.status);
  }
});

describe('albums 相册权限（接口）', () => {
  it('四个角色 GET /albums 均返回 200', async () => {
    const roles: Array<[string, string]> = [
      ['employee', employeeToken],
      ['reviewer', reviewerToken],
      ['ceo', ceoToken],
      ['admin', adminToken],
    ];

    for (const [label, token] of roles) {
      const res = await api<AlbumListResponse>('GET', '/albums', { token });
      expect(
        res.status,
        `${label} GET /albums 应为 200，实际 ${res.status}：${JSON.stringify(res.data)}`,
      ).toBe(200);
      expect(Array.isArray(res.data?.items), `${label} GET /albums 应返回 items 数组`).toBe(true);
    }
  });

  it('employee(gqh) POST /albums 返回 403', async () => {
    const res = await api<AlbumCreateResponse>('POST', '/albums', {
      token: employeeToken,
      body: CREATE_PAYLOAD,
    });

    expect(
      res.status,
      `employee 创建相册应返回 403，实际 ${res.status}：${JSON.stringify(res.data)}`,
    ).toBe(403);
    expect(res.data?.id, 'employee 创建被拒时不应返回相册 id').toBeUndefined();
  });

  it('reviewer 创建相册 201，admin/reviewer/CEO 均可管理与删除，employee 只读', async () => {
    const reviewerId = decodeJwt(reviewerToken).sub;

    const createRes = await api<AlbumCreateResponse>('POST', '/albums', {
      token: reviewerToken,
      body: CREATE_PAYLOAD,
    });

    expect(
      createRes.status,
      `reviewer 创建相册应返回 201，实际 ${createRes.status}：${JSON.stringify(createRes.data)}`,
    ).toBe(201);
    expect(createRes.data?.id, '创建响应应包含相册 id').toBeTruthy();
    expect(createRes.data.title, '创建响应标题应一致').toBe(CREATE_PAYLOAD.title);
    expect(createRes.data.owner?.id, '创建响应 owner.id 应为 reviewer 本人').toBe(reviewerId);
    expect(typeof createRes.data.version, '创建响应应包含 version').toBe('number');

    const album = { id: createRes.data.id, version: createRes.data.version };
    trackAlbum(album);

    const detailChecks: Array<[string, string, boolean]> = [
      ['reviewer', reviewerToken, true],
      ['ceo', ceoToken, true],
      ['admin', adminToken, true],
      ['employee', employeeToken, false],
    ];

    for (const [label, token, expected] of detailChecks) {
      const detail = await api<AlbumDetailResponse>('GET', `/albums/${album.id}`, { token });
      expect(
        detail.status,
        `${label} GET /albums/:id 应为 200，实际 ${detail.status}：${JSON.stringify(detail.data)}`,
      ).toBe(200);
      expect(
        detail.data.canManage,
        `${label} 对该相册 canManage 应为 ${expected}，实际：${JSON.stringify(detail.data)}`,
      ).toBe(expected);
      expect(
        detail.data.canDelete,
        `${label} 对该相册 canDelete 应为 ${expected}，实际：${JSON.stringify(detail.data)}`,
      ).toBe(expected);
    }

    // employee 只读：DELETE / PATCH / 上传照片均 403
    const employeeDelete = await deleteAlbumAs(employeeToken, album);
    expect(
      employeeDelete.status,
      `employee DELETE /albums/:id 应返回 403，实际 ${employeeDelete.status}：${JSON.stringify(employeeDelete.data)}`,
    ).toBe(403);
    expect(employeeDelete.data?.code, 'employee DELETE 错误码应为 FORBIDDEN_ROLE').toBe(
      'FORBIDDEN_ROLE',
    );

    const employeePatch = await api('PATCH', `/albums/${album.id}`, {
      token: employeeToken,
      body: { title: uniqueText('员工改名'), version: album.version },
    });
    expect(
      employeePatch.status,
      `employee PATCH /albums/:id 应返回 403，实际 ${employeePatch.status}：${JSON.stringify(employeePatch.data)}`,
    ).toBe(403);

    const employeeAddPhoto = await api('POST', `/albums/${album.id}/photos`, {
      token: employeeToken,
      body: { mediaId: 'not-allowed-media' },
    });
    expect(
      employeeAddPhoto.status,
      `employee POST /albums/:id/photos 应返回 403，实际 ${employeeAddPhoto.status}：${JSON.stringify(employeeAddPhoto.data)}`,
    ).toBe(403);

    // reviewer 现在拥有相册删除权限：DELETE 应成功 204，重复删除仍 204
    const reviewerDelete = await deleteAlbumAs(reviewerToken, album);
    expect(
      reviewerDelete.status,
      `reviewer DELETE /albums/:id 应返回 204，实际 ${reviewerDelete.status}：${JSON.stringify(reviewerDelete.data)}`,
    ).toBe(204);

    const reviewerDeleteAgain = await deleteAlbumAs(reviewerToken, album);
    expect(
      reviewerDeleteAgain.status,
      `reviewer 重复 DELETE /albums/:id 应返回 204，实际 ${reviewerDeleteAgain.status}：${JSON.stringify(reviewerDeleteAgain.data)}`,
    ).toBe(204);

    // 已删除，从 afterEach 清理队列移除
    removeTrackedAlbum(album.id);
  });

  it('ceo 创建相册返回 201，reviewer 可编辑、admin 可删除', async () => {
    const ceoId = decodeJwt(ceoToken).sub;
    const res = await api<AlbumCreateResponse>('POST', '/albums', {
      token: ceoToken,
      body: CREATE_PAYLOAD,
    });

    expect(
      res.status,
      `ceo 创建相册应返回 201，实际 ${res.status}：${JSON.stringify(res.data)}`,
    ).toBe(201);
    expect(res.data?.id, '创建响应应包含相册 id').toBeTruthy();
    expect(res.data.owner?.id, '创建响应 owner.id 应为 ceo 本人').toBe(ceoId);

    // reviewer 可编辑 CEO 创建的相册
    const patchRes = await api<AlbumUpdateResponse>('PATCH', `/albums/${res.data.id}`, {
      token: reviewerToken,
      body: { title: uniqueText('审核员编辑相册'), version: res.data.version },
    });
    expect(
      patchRes.status,
      `reviewer PATCH CEO 创建的相册应返回 200，实际 ${patchRes.status}：${JSON.stringify(patchRes.data)}`,
    ).toBe(200);
    expect(patchRes.data?.version, 'PATCH 响应应返回递增后的 version').toBe(
      res.data.version + 1,
    );

    // admin 可删除 CEO/reviewer 修改过的相册
    const deleteRes = await deleteAlbumAsAdmin({
      id: res.data.id,
      version: patchRes.data.version,
    });
    expect(
      deleteRes.status,
      `admin DELETE /albums/:id 应返回 204，实际 ${deleteRes.status}：${JSON.stringify(deleteRes.data)}`,
    ).toBe(204);
  });

  it('admin 创建相册返回 201', async () => {
    const adminId = decodeJwt(adminToken).sub;
    const res = await api<AlbumCreateResponse>('POST', '/albums', {
      token: adminToken,
      body: CREATE_PAYLOAD,
    });

    expect(
      res.status,
      `admin 创建相册应返回 201，实际 ${res.status}：${JSON.stringify(res.data)}`,
    ).toBe(201);
    expect(res.data?.id, '创建响应应包含相册 id').toBeTruthy();
    expect(res.data.owner?.id, '创建响应 owner.id 应为 admin 本人').toBe(adminId);
    trackAlbum({ id: res.data.id, version: res.data.version });
  });

  it('reviewer 对种子相册 canManage/canDelete 为 true', async () => {
    const reviewerId = decodeJwt(reviewerToken).sub;
    const listRes = await api<AlbumListResponse>('GET', '/albums?limit=100', {
      token: reviewerToken,
    });

    expect(
      listRes.status,
      `reviewer GET /albums 应为 200，实际 ${listRes.status}：${JSON.stringify(listRes.data)}`,
    ).toBe(200);
    expect(Array.isArray(listRes.data?.items), 'GET /albums 应返回 items 数组').toBe(true);

    const ownedSeedAlbum = listRes.data.items.find((item) => item.owner?.id === reviewerId);
    if (!ownedSeedAlbum) {
      // 种子相册可能已被清理：按任务要求保持健壮，跳过该断言
      return;
    }

    const detail = await api<AlbumDetailResponse>('GET', `/albums/${ownedSeedAlbum.id}`, {
      token: reviewerToken,
    });
    expect(
      detail.status,
      `reviewer GET 种子相册详情应为 200，实际 ${detail.status}：${JSON.stringify(detail.data)}`,
    ).toBe(200);
    expect(
      detail.data.canManage,
      `reviewer 对种子相册 canManage 应为 true，实际：${JSON.stringify(detail.data)}`,
    ).toBe(true);
    expect(
      detail.data.canDelete,
      `reviewer 对种子相册 canDelete 应为 true，实际：${JSON.stringify(detail.data)}`,
    ).toBe(true);

    // 再验证 reviewer 对他人（非自己）种子相册同样具有管理与删除标记
    const otherSeedAlbum = listRes.data.items.find((item) => item.owner?.id !== reviewerId);
    if (!otherSeedAlbum) return;

    const otherDetail = await api<AlbumDetailResponse>('GET', `/albums/${otherSeedAlbum.id}`, {
      token: reviewerToken,
    });
    expect(
      otherDetail.status,
      `reviewer GET 他人种子相册详情应为 200，实际 ${otherDetail.status}：${JSON.stringify(otherDetail.data)}`,
    ).toBe(200);
    expect(
      otherDetail.data.canManage,
      `reviewer 对他人种子相册 canManage 应为 true，实际：${JSON.stringify(otherDetail.data)}`,
    ).toBe(true);
    expect(
      otherDetail.data.canDelete,
      `reviewer 对他人种子相册 canDelete 应为 true，实际：${JSON.stringify(otherDetail.data)}`,
    ).toBe(true);
  });
});
