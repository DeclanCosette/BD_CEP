import { describe, it, expect } from 'vitest';
import {
  QUICK_ROUTES,
  quickRoute,
  todayRoute,
  ctaRoute,
} from '../../apps/web/src/features/home/routes';

describe('首页路由映射', () => {
  describe('ctaRoute（原型：Hero 主按钮「新人闯关」）', () => {
    it('缺失或空目标兜底到 /game', () => {
      expect(ctaRoute(undefined)).toBe('/game');
      expect(ctaRoute(null)).toBe('/game');
      expect(ctaRoute('')).toBe('/game');
    });

    it('枚举 key 映射到对应站内路径', () => {
      expect(ctaRoute('game')).toBe('/game');
      expect(ctaRoute('festival')).toBe('/festival');
      expect(ctaRoute('care')).toBe('/care');
    });

    it('站内路径原样返回', () => {
      expect(ctaRoute('/news')).toBe('/news');
      expect(ctaRoute('/forum')).toBe('/forum');
    });

    it('未知 key 兜底到 /game（与原型一致）', () => {
      expect(ctaRoute('not-exist')).toBe('/game');
    });
  });

  describe('todayRoute（今日条：点赞卡 / 入司日与年陈 / 季度之星）', () => {
    it('三项分别跳转 /cards、/care、/honor', () => {
      expect(todayRoute('cards')).toBe('/cards');
      expect(todayRoute('care')).toBe('/care');
      expect(todayRoute('honor')).toBe('/honor');
    });

    it('生日/纪念日相关项跳转 /care', () => {
      expect(todayRoute('my-birthday')).toBe('/care');
      expect(todayRoute('team-birthday')).toBe('/care');
      expect(todayRoute('my-anniversary')).toBe('/care');
    });

    it('未知 key 兜底到 /home', () => {
      expect(todayRoute('not-exist')).toBe('/home');
    });
  });

  describe('quickRoute（原型 12 个候选，默认展示 8 个）', () => {
    it('相册与论坛入口映射正确', () => {
      expect(quickRoute('albums')).toBe('/albums');
      expect(quickRoute('forum')).toBe('/forum');
    });

    it('默认 8 项入口全部有映射', () => {
      for (const key of ['news', 'forum', 'albums', 'videos', 'docs', 'qa', 'polls', 'ai']) {
        expect(QUICK_ROUTES[key]).toBeTruthy();
      }
    });

    it('AI 咨询入口映射到 /ai', () => {
      expect(quickRoute('ai')).toBe('/ai');
    });

    it('未知 key 兜底到 /home', () => {
      expect(quickRoute('not-exist')).toBe('/home');
    });

    it('QUICK_ROUTES 中的入口均可解析到自身路径', () => {
      for (const [key, path] of Object.entries(QUICK_ROUTES)) {
        expect(quickRoute(key)).toBe(path);
      }
    });
  });
});
