import { expect, test } from '@playwright/test';
import { loginAs, logout } from './helpers';

test.describe('登录与登出', () => {
  test('管理员账号密码登录成功进入首页', async ({ page }) => {
    await loginAs(page, 'admin');
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.locator('.topbar__user-name')).toHaveText('管理员');
    // 管理员侧栏应出现「管理后台」入口（同时验证权限已加载）
    await expect(page.getByRole('link', { name: '管理后台' })).toBeVisible();
  });

  test('CEO 账号密码登录成功进入首页', async ({ page }) => {
    await loginAs(page, 'ceo');
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.locator('.topbar__user-name')).toHaveText('陈屿');
    await expect(page.getByRole('heading', { name: '这里是半岛人自己的地方' })).toBeVisible();
  });

  test('错误密码显示错误提示并停留在登录页', async ({ page }) => {
    await page.goto('/login');
    const dev = page.locator('.login-dev');
    await expect(dev.getByText('本地开发登录')).toBeVisible();

    await dev.getByLabel('账号').fill('cy');
    await dev.getByLabel('密码').fill('wrong');
    await dev.getByRole('button', { name: '登录', exact: true }).click();

    const alert = page.getByRole('alert');
    await expect(alert).toBeVisible();
    await expect(alert).toContainText('账号或密码不正确');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('顶栏用户菜单可退出登录', async ({ page }) => {
    await loginAs(page, 'admin');
    await logout(page);
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByText('本地开发登录')).toBeVisible();
  });
});
