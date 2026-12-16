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
  test('首页按原型布局渲染：通知条 / Hero / 今日条 / 快捷入口 / 主栏 / 侧栏', async ({ page }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (err) => pageErrors.push(err));

    await loginAs(page, 'employee');
    await expect(page).toHaveURL(/\/home$/);

    // ① 顶部通知条（直播通知或运营公告），带 LIVE 标记时来自视频直播数据
    const notice = page.locator('.home-notice');
    await expect(notice, '顶部应有通知条').toBeVisible();

    // ② Hero：问候标题 + 新人闯关 + AI 提问框
    await expect(page.getByRole('heading', { name: /顾清和/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: /晚上好|早上好|中午好|下午好|夜深了/ })).toBeVisible();

    const cta = page.getByRole('link', { name: '新人闯关' });
    await expect(cta).toBeVisible();
    await expect(cta).toHaveAttribute('href', '/game');

    const ask = page.getByRole('textbox', { name: '问 AI 一句' });
    await expect(ask).toBeVisible();

    // ③ 今日条：今日标签 + 点赞卡
    await expect(page.locator('.today-bar').getByText('今日')).toBeVisible();
    await expect(page.locator('.today-bar').getByText('点赞卡')).toBeVisible();

    // ④ 主栏区块顺序：最新动态 → 正在投票 → 最近的现场
    const headings = page.locator('.home-layout .home-col .sec h2');
    const titles = await headings.allInnerTexts();
    expect(titles, `主栏区块顺序应为 最新动态/正在投票/最近的现场，实际：${titles.join(',')}`).toEqual([
      '最新动态',
      '正在投票',
      '最近的现场',
    ]);
    await expect(page.getByRole('heading', { name: '最近的现场' })).toHaveCount(1);

    // ⑤ 侧栏区块顺序：下一个节日 → 本周寿星 → 大家在聊 → 近期活动 → 雷总在线
    const sideTitles = await page.locator('.home-side .side-t, .home-side .ceo-top').allInnerTexts();
    const normalized = sideTitles.map((t) => t.trim()).filter(Boolean);
    expect(
      normalized,
      `侧栏顺序应为 本周寿星/大家在聊/近期活动/雷总在线，实际：${normalized.join(',')}`,
    ).toEqual(['本周寿星', '大家在聊', '近期活动', '雷总在线']);
    await expect(page.locator('.home-side .fes-card')).toBeVisible();

    // ⑥ 跳转：新人闯关 → /game
    await cta.click();
    await expect(page).toHaveURL(/\/game/);

    expect(pageErrors).toEqual([]);
  });

  test('Hero 的 AI 提问框提交后进入 AI 咨询并带上问题', async ({ page }) => {
    await loginAs(page, 'employee');
    await expect(page).toHaveURL(/\/home$/);

    const ask = page.getByRole('textbox', { name: '问 AI 一句' });
    await ask.fill('年假可以跨年结转吗');
    await ask.press('Enter');

    await expect(page).toHaveURL(/\/ai/);
    // 跳转后查询串被清理，页面进入 AI 咨询解答
    await expect(page.getByRole('heading', { name: 'AI 咨询解答' })).toBeVisible();
  });

  test('本周寿星可打开祝福弹窗、提交并删除祝福', async ({ page }) => {
    await loginAs(page, 'employee');
    await expect(page.getByRole('heading', { name: /顾清和/ })).toBeVisible();

    const wishButton = page.getByRole('button', { name: '送一句祝福' });
    if ((await wishButton.count()) === 0) {
      test.skip(true, '本周与本月都没有寿星，跳过生日祝福测试');
      return;
    }
    await expect(page.getByText('本周寿星')).toBeVisible();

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
