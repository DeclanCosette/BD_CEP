import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { api, decodeJwt, loginAs, uniqueText } from '../helpers/api';

interface AlbumCreateResponse {
  id: string;
  title: string;
  visibility: string;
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
  visibility: 'all' as const,
};

let adminToken = '';
let reviewerToken = '';
let ceoToken = '';
let employeeToken = '';

const createdAlbums: Array<{ id: string; version: number }> = [];

function trackAlbum(album: { id: string; version: number }): void {
  createdAlbums.push({ id: album.id, version: album.version });
}

async function deleteAlbumAsAdmin(album: { id: string; version: number }) {
  return api('DELETE', `/albums/${album.id}`, {
    token: adminToken,
    // DELETE 不传 body / Content-Type，仅带 If-Match
    headers: { 'If-Match': String(album.version) },
  });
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

  it('reviewer 创建相册 201，owner 可管理但不可删除；employee 只读', async () => {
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

    trackAlbum({ id: createRes.data.id, version: createRes.data.version });

    const reviewerDetail = await api<AlbumDetailResponse>('GET', `/albums/${createRes.data.id}`, {
      token: reviewerToken,
    });
    expect(
      reviewerDetail.status,
      `reviewer GET /albums/:id 应为 200，实际 ${reviewerDetail.status}：${JSON.stringify(reviewerDetail.data)}`,
    ).toBe(200);
    expect(
      reviewerDetail.data.canManage,
      `reviewer 对自己创建的相册 canManage 应为 true，实际：${JSON.stringify(reviewerDetail.data)}`,
    ).toBe(true);
    expect(
      reviewerDetail.data.canDelete,
      `reviewer 对相册 canDelete 应为 false，实际：${JSON.stringify(reviewerDetail.data)}`,
    ).toBe(false);

    const employeeDetail = await api<AlbumDetailResponse>('GET', `/albums/${createRes.data.id}`, {
      token: employeeToken,
    });
    expect(
      employeeDetail.status,
      `employee GET /albums/:id 应为 200，实际 ${employeeDetail.status}：${JSON.stringify(employeeDetail.data)}`,
    ).toBe(200);
    expect(
      employeeDetail.data.canManage,
      `employee 对他人相册 canManage 应为 false，实际：${JSON.stringify(employeeDetail.data)}`,
    ).toBe(false);
    expect(
      employeeDetail.data.canDelete,
      `employee 对相册 canDelete 应为 false，实际：${JSON.stringify(employeeDetail.data)}`,
    ).toBe(false);

    // reviewer 无 albums.delete 权限：DELETE 应 403
    const forbiddenDelete = await api('DELETE', `/albums/${createRes.data.id}`, {
      token: reviewerToken,
      headers: { 'If-Match': String(createRes.data.version) },
    });
    expect(
      forbiddenDelete.status,
      `reviewer DELETE /albums/:id 应返回 403，实际 ${forbiddenDelete.status}：${JSON.stringify(forbiddenDelete.data)}`,
    ).toBe(403);

    // 随后 admin 清理应成功 204
    const adminDelete = await deleteAlbumAsAdmin({
      id: createRes.data.id,
      version: createRes.data.version,
    });
    expect(
      adminDelete.status,
      `admin DELETE /albums/:id 应返回 204，实际 ${adminDelete.status}：${JSON.stringify(adminDelete.data)}`,
    ).toBe(204);

    // 已删除，从 afterEach 清理队列移除
    const index = createdAlbums.findIndex((item) => item.id === createRes.data.id);
    if (index >= 0) createdAlbums.splice(index, 1);
  });

  it('ceo 创建相册返回 201', async () => {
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
    trackAlbum({ id: res.data.id, version: res.data.version });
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

  it('reviewer 对 owner 为自己的种子相册 canManage 为 true', async () => {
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
      `reviewer 对自己拥有的相册 canManage 应为 true，实际：${JSON.stringify(detail.data)}`,
    ).toBe(true);
    expect(
      detail.data.canDelete,
      `reviewer 对相册 canDelete 应为 false，实际：${JSON.stringify(detail.data)}`,
    ).toBe(false);
  });
});
