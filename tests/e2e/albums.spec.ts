import { expect, test } from '@playwright/test';
import { loginAs } from './helpers';

test.describe('相册权限入口', () => {
  test('普通员工看不到「新建相册」「上传照片」按钮', async ({ page }) => {
    await loginAs(page, 'employee');
    await page.goto('/albums');
    await expect(page.getByRole('heading', { name: '相册', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '新建相册' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: '上传照片' })).toHaveCount(0);
  });

  test('reviewer 可见「新建相册」「上传照片」，并可打开新建相册弹窗后取消', async ({ page }) => {
    await loginAs(page, 'reviewer');
    await page.goto('/albums');
    await expect(page.getByRole('heading', { name: '相册', exact: true })).toBeVisible();

    const createButton = page.getByRole('button', { name: '新建相册' });
    await expect(createButton).toBeVisible();
    await expect(page.getByRole('button', { name: '上传照片' })).toBeVisible();

    // 只验证弹窗出现与关闭，不提交，避免污染相册数据
    await createButton.click();
    const dialog = page.getByRole('dialog', { name: '新建相册' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('标题')).toBeVisible();
    await dialog.getByRole('button', { name: '取消' }).click();
    await expect(dialog).toHaveCount(0);
  });

  test('admin 可见「新建相册」「上传照片」按钮', async ({ page }) => {
    await loginAs(page, 'admin');
    await page.goto('/albums');
    await expect(page.getByRole('heading', { name: '相册', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '新建相册' })).toBeVisible();
    await expect(page.getByRole('button', { name: '上传照片' })).toBeVisible();
  });
});
