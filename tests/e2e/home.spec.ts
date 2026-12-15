import { expect, test } from '@playwright/test';
import {
  ACCOUNTS,
  apiLogin,
  cleanupBirthdayWishesByText,
  getMe,
  loginAs,
  uniqueText,
} from './helpers';

test.describe('首页', () => {
  test('首页加载、入口与区块布局正确，且无页面异常', async ({ page }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (err) => pageErrors.push(err));

    await loginAs(page, 'employee');
    await expect(page).toHaveURL(/\/home$/);

    // 问候语 / 页面主标题 / Hero 主标题
    await expect(page.getByRole('heading', { name: '这里是半岛人自己的地方' })).toBeVisible();
    await expect(page.getByRole('heading', { name: /顾清和/ })).toBeVisible();
    await expect(
      page.getByText('这里是半岛人自己的地方，看看岛上正在发生什么。'),
    ).toBeVisible();

    // 「走进社区」链接 → /forum
    const cta = page.getByRole('link', { name: '走进社区' });
    await expect(cta).toBeVisible();
    await expect(cta).toHaveAttribute('href', '/forum');

    // 主栏区块：无重复标题，近期活动在主栏以标题呈现
    await expect(page.getByRole('heading', { name: '最近的现场' })).toHaveCount(1);
    await expect(page.getByRole('heading', { name: '近期活动' })).toBeVisible();

    // 点击后跳转到论坛
    await cta.click();
    await expect(page).toHaveURL(/\/forum$/);
    await expect(page.getByRole('heading', { name: '员工论坛' })).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('本月寿星可打开祝福弹窗、提交并删除祝福', async ({ page }) => {
    await loginAs(page, 'employee');
    await expect(page.getByRole('heading', { name: '这里是半岛人自己的地方' })).toBeVisible();

    const wishButton = page.getByRole('button', { name: '送一句祝福' });
    if ((await wishButton.count()) === 0) {
      test.skip(true, '本月没有寿星，跳过生日祝福测试');
      return;
    }
    await expect(page.getByText('本月寿星')).toBeVisible();

    const wishText = uniqueText('E2E生日祝福');
    let token = '';
    let userId = '';
    try {
      token = await apiLogin(ACCOUNTS.employee.username, ACCOUNTS.employee.password);
      userId = (await getMe(token)).user.id;

      await wishButton.click();
      const dialog = page.getByRole('dialog', { name: '生日祝福' });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByText('大家的祝福')).toBeVisible();

      await dialog.getByLabel('写一句祝福').fill(wishText);
      await dialog.getByRole('button', { name: '送出祝福' }).click();

      // 提交成功：弹窗祝福列表出现唯一文案
      await expect(dialog.getByText(wishText)).toBeVisible();

      // 通过 UI 删除自己刚发的祝福
      const row = dialog.getByRole('listitem').filter({ hasText: wishText });
      await expect(row).toBeVisible();
      await row.getByRole('button', { name: /^删除 / }).click();
      await expect(dialog.getByText(wishText)).toHaveCount(0);
    } finally {
      // 无论 UI 删除是否成功，都通过接口兜底清理唯一文案
      if (token && userId) {
        await cleanupBirthdayWishesByText(token, userId, wishText).catch(() => undefined);
      }
    }
  });
});
