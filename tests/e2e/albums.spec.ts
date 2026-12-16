import { expect, test, type Page } from '@playwright/test';
import { loginAs } from './helpers';

async function openFirstAlbum(page: Page): Promise<void> {
  const firstAlbum = page.getByRole('link', { name: /打开相册/ }).first();
  await expect(firstAlbum).toBeVisible();
  await firstAlbum.click();
  await expect(page).toHaveURL(/\/albums\/[^/?#]+/);
  await expect(page.getByRole('button', { name: '编辑相册' })).toBeVisible();
}

test.describe('相册权限入口', () => {
  test('普通员工看不到「新建相册」按钮', async ({ page }) => {
    await loginAs(page, 'employee');
    await page.goto('/albums');
    await expect(page.getByRole('heading', { name: '相册', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '新建相册' })).toHaveCount(0);
  });

  test('reviewer 可见「新建相册」，可打开新建相册弹窗后取消，并在相册详情页看到管理按钮', async ({ page }) => {
    await loginAs(page, 'reviewer');
    await page.goto('/albums');
    await expect(page.getByRole('heading', { name: '相册', exact: true })).toBeVisible();

    const createButton = page.getByRole('button', { name: '新建相册' });
    await expect(createButton).toBeVisible();

    // 只验证弹窗出现与关闭，不提交，避免污染相册数据
    await createButton.click();
    const dialog = page.getByRole('dialog', { name: '新建相册' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('标题')).toBeVisible();
    await dialog.getByRole('button', { name: '取消' }).click();
    await expect(dialog).toHaveCount(0);

    // 打开列表第一个相册详情页：reviewer 对任意未删除相册均可管理
    await openFirstAlbum(page);
    await expect(page.getByRole('button', { name: '补充照片' })).toBeVisible();
    await expect(page.getByRole('button', { name: '编辑相册' })).toBeVisible();
    await expect(page.getByRole('button', { name: '删除相册' })).toBeVisible();
  });

  test('admin 可见「新建相册」，并在相册详情页看到管理按钮', async ({ page }) => {
    await loginAs(page, 'admin');
    await page.goto('/albums');
    await expect(page.getByRole('heading', { name: '相册', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '新建相册' })).toBeVisible();

    await openFirstAlbum(page);
    await expect(page.getByRole('button', { name: '补充照片' })).toBeVisible();
    await expect(page.getByRole('button', { name: '编辑相册' })).toBeVisible();
    await expect(page.getByRole('button', { name: '删除相册' })).toBeVisible();
  });
});
