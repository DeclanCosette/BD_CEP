import { expect, type Page } from '@playwright/test';
import { ACCOUNTS, type AccountKey } from '../helpers/accounts';
import { API_BASE, api, loginByUsername, uniqueText } from '../helpers/api';

export { ACCOUNTS, API_BASE, uniqueText };
export type { AccountKey };

/**
 * UI 登录：走 /login 底部「本地开发登录」，等待离开 /login（通常进入 /home）。
 * 每个 Playwright 测试默认使用独立 BrowserContext，不复用登录态。
 */
export async function loginAs(page: Page, accountKey: AccountKey): Promise<void> {
  const account = ACCOUNTS[accountKey];

  await page.goto('/login');
  // 若同一上下文里已有登录态，/login 会被守卫重定向；先清干净再回到登录页。
  if (!new URL(page.url()).pathname.startsWith('/login')) {
    await page.evaluate(() => localStorage.clear());
    await page.context().clearCookies();
    await page.goto('/login');
  }

  const dev = page.locator('.login-dev');
  await expect(dev.getByText('本地开发登录')).toBeVisible();
  await dev.getByLabel('账号').fill(account.username);
  await dev.getByLabel('密码').fill(account.password);
  await dev.getByRole('button', { name: '登录', exact: true }).click();

  await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 15_000 });
}

/** UI 登出：优先走顶栏用户菜单「退出登录」，失败时兜底清理本地态并回登录页。 */
export async function logout(page: Page): Promise<void> {
  const userButton = page.locator('.topbar__user');
  if (await userButton.isVisible().catch(() => false)) {
    await userButton.click();
    const logoutItem = page.getByRole('menuitem', { name: '退出登录' });
    if (await logoutItem.isVisible().catch(() => false)) {
      await logoutItem.click();
      try {
        await page.waitForURL((url) => url.pathname.startsWith('/login'), { timeout: 8_000 });
        return;
      } catch {
        // 继续走兜底清理
      }
    }
  }

  await page.context().clearCookies();
  await page.evaluate(() => localStorage.clear()).catch(() => undefined);
  await page.goto('/login');
}

/** 通过接口登录，拿到 accessToken 供测试数据清理使用。 */
export async function apiLogin(username: string, password: string): Promise<string> {
  return loginByUsername(username, password);
}

export interface E2EMeResponse {
  user: { id: string; name: string; role: string };
}

export async function getMe(token: string): Promise<E2EMeResponse> {
  const res = await api<E2EMeResponse>('GET', '/me', { token });
  if (res.status !== 200) {
    throw new Error(`GET /me failed: ${res.status} ${JSON.stringify(res.data)}`);
  }
  return res.data;
}

export interface BirthdayWishItem {
  id: string;
  text: string;
  author?: { id: string; displayName: string };
}

export interface BirthdayWishListResponse {
  items: BirthdayWishItem[];
  total: number;
}

export async function listBirthdayWishes(
  token: string,
  userId: string,
): Promise<BirthdayWishListResponse> {
  const res = await api<BirthdayWishListResponse>(
    'GET',
    `/care/birthday-wishes/${encodeURIComponent(userId)}`,
    { token },
  );
  if (res.status !== 200) {
    throw new Error(`GET birthday wishes failed: ${res.status} ${JSON.stringify(res.data)}`);
  }
  return res.data;
}

/** 删除一条生日祝福（DELETE 不带 JSON body）。 */
export async function deleteBirthdayWish(token: string, wishId: string): Promise<number> {
  const res = await api('DELETE', `/care/wishes/${encodeURIComponent(wishId)}`, { token });
  return res.status;
}

/** 按唯一文案清理生日祝福，用于测试 finally/afterEach 兜底。 */
export async function cleanupBirthdayWishesByText(
  token: string,
  userId: string,
  text: string,
): Promise<number> {
  const page = await listBirthdayWishes(token, userId);
  const matches = page.items.filter((wish) => wish.text === text);
  let deleted = 0;
  for (const wish of matches) {
    const status = await deleteBirthdayWish(token, wish.id);
    if (status === 204 || status === 200 || status === 404) deleted += 1;
  }
  return deleted;
}

/**
 * 删除自建相册（DELETE 不带 JSON body，使用 If-Match 乐观锁）。
 * 注意：仅管理员可删除相册，清理 reviewer/CEO 自建相册时请传入 admin token。
 */
export async function deleteAlbum(
  token: string,
  albumId: string,
  version: number,
): Promise<number> {
  const res = await api('DELETE', `/albums/${encodeURIComponent(albumId)}`, {
    token,
    headers: {
      'If-Match': `W/"album-${albumId}-${version}"`,
      'Idempotency-Key': `e2e-delete-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    },
  });
  return res.status;
}
