import { describe, it, expect } from 'vitest';
import {
  QUICK_ROUTES,
  quickRoute,
  todayRoute,
  ctaRoute,
} from '../../apps/web/src/features/home/routes';

describe('首页路由映射', () => {
  describe('ctaRoute', () => {
    it('缺失或空目标兜底到 /forum', () => {
      expect(ctaRoute(undefined)).toBe('/forum');
      expect(ctaRoute(null)).toBe('/forum');
      expect(ctaRoute('')).toBe('/forum');
    });

    it('枚举 key 映射到对应站内路径', () => {
      expect(ctaRoute('festival')).toBe('/festival');
      expect(ctaRoute('care')).toBe('/care');
    });

    it('站内路径原样返回', () => {
      expect(ctaRoute('/news')).toBe('/news');
    });

    it('未知 key 兜底到 /forum', () => {
      expect(ctaRoute('not-exist')).toBe('/forum');
    });
  });

  describe('todayRoute', () => {
    it('生日/纪念日相关项跳转 /care', () => {
      expect(todayRoute('my-birthday')).toBe('/care');
      expect(todayRoute('team-birthday')).toBe('/care');
      expect(todayRoute('my-anniversary')).toBe('/care');
    });

    it('点赞卡项跳转 /cards', () => {
      expect(todayRoute('cards')).toBe('/cards');
    });

    it('未知 key 兜底到 /home', () => {
      expect(todayRoute('not-exist')).toBe('/home');
    });
  });

  describe('quickRoute', () => {
    it('相册与论坛入口映射正确', () => {
      expect(quickRoute('albums')).toBe('/albums');
      expect(quickRoute('forum')).toBe('/forum');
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
