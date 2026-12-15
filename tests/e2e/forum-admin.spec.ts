import { expect, test } from '@playwright/test';
import { loginAs } from './helpers';

test.describe('论坛与管理后台', () => {
  test('员工访问论坛：发帖按钮可见、页面无「发第一帖」文案', async ({ page }) => {
    await loginAs(page, 'employee');
    await page.goto('/forum');
    await expect(page.getByRole('heading', { name: '员工论坛' })).toBeVisible();

    await expect(page.getByRole('button', { name: '发帖' })).toBeVisible();
    await expect(page.getByText('发第一帖')).toHaveCount(0);

    // 列表加载完成后：若为空态，应展示正确的空态引导文案；否则至少有帖子卡片
    const emptyTitle = page.getByText('这个板块还没有帖子');
    const firstCard = page.locator('article.forum-card').first();
    await expect(emptyTitle.or(firstCard)).toBeVisible();
    if (await emptyTitle.isVisible()) {
      await expect(page.getByText('不妨由你开个头')).toBeVisible();
    } else {
      await expect(firstCard).toBeVisible();
    }
  });

  test('管理员在内容审核页签内切换首页运营并返回审核队列', async ({ page }) => {
    await loginAs(page, 'admin');
    await page.goto('/admin/review');
    await expect(page).toHaveURL(/\/admin\/review$/);

    const adminTabs = page.getByRole('tablist', { name: '管理后台页签' });
    await expect(adminTabs).toBeVisible();
    await expect(adminTabs.getByRole('tab', { name: '概览' })).toBeVisible();
    await expect(adminTabs.getByRole('tab', { name: '首页运营' })).toBeVisible();
    const reviewTab = adminTabs.getByRole('tab', { name: '内容审核' });
    await expect(reviewTab).toBeVisible();
    await expect(reviewTab).toHaveAttribute('aria-selected', 'true');

    // 审核队列概览与统计/筛选
    await expect(page.getByRole('heading', { name: '审核队列概览' })).toBeVisible();
    await expect(page.getByRole('region', { name: '审核统计' })).toBeVisible();
    const statusTabs = page.getByRole('tablist', { name: '审核状态筛选' });
    await expect(statusTabs).toBeVisible();
    await expect(statusTabs.getByRole('tab', { name: /^待审核/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(statusTabs.getByRole('tab', { name: '已发布' })).toBeVisible();
    await expect(statusTabs.getByRole('tab', { name: '已驳回' })).toBeVisible();

    // 切换到「首页运营」：仍在后台壳内，URL 变为 /admin/home
    await adminTabs.getByRole('tab', { name: '首页运营' }).click();
    await expect(page).toHaveURL(/\/admin\/home$/);
    await expect(adminTabs).toBeVisible();
    await expect(page.getByRole('heading', { name: '首页运营' })).toBeVisible();
    await expect(page.getByLabel('配置值（JSON）')).toBeVisible();

    // 切回「内容审核」：URL 回到 /admin/review，审核队列内容仍显示
    await adminTabs.getByRole('tab', { name: '内容审核' }).click();
    await expect(page).toHaveURL(/\/admin\/review$/);
    await expect(adminTabs).toBeVisible();
    await expect(adminTabs.getByRole('tab', { name: '内容审核' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(page.getByRole('heading', { name: '审核队列概览' })).toBeVisible();
    await expect(page.getByRole('region', { name: '审核统计' })).toBeVisible();
  });

  test('reviewer 可进入管理后台并访问内容审核队列', async ({ page }) => {
    await loginAs(page, 'reviewer');
    await page.goto('/admin/review');
    await expect(page).toHaveURL(/\/admin\/review$/);

    const adminTabs = page.getByRole('tablist', { name: '管理后台页签' });
    await expect(adminTabs).toBeVisible();
    await expect(adminTabs.getByRole('tab', { name: '概览' })).toBeVisible();
    const reviewTab = adminTabs.getByRole('tab', { name: '内容审核' });
    await expect(reviewTab).toBeVisible();
    await expect(reviewTab).toHaveAttribute('aria-selected', 'true');

    await expect(page.getByRole('heading', { name: '审核队列概览' })).toBeVisible();
    await expect(page.getByRole('region', { name: '审核统计' })).toBeVisible();
    await expect(page.getByRole('tablist', { name: '审核状态筛选' })).toBeVisible();
  });
});
