import { describe, it, expect } from 'vitest';
import {
  PERMISSIONS,
  EMPLOYEE_PERMISSIONS,
  REVIEWER_PERMISSIONS,
  CEO_PERMISSIONS,
  ADMIN_PERMISSIONS,
  permissionsForRole,
} from '../../packages/shared/src/permissions';

const ROLES = ['employee', 'reviewer', 'ceo', 'admin'] as const;

describe('权限码矩阵', () => {
  it('employee 拥有基础权限，但不能创建/上传/管理/删除相册，也不能进入后台', () => {
    const perms = permissionsForRole('employee');

    expect(perms).toContain('home.view');
    expect(perms).toContain('albums.read');
    expect(perms).toContain('forum.post.create');

    expect(perms).not.toContain('albums.create');
    expect(perms).not.toContain('albums.upload');
    expect(perms).not.toContain('albums.manage');
    expect(perms).not.toContain('albums.delete');
    expect(perms).not.toContain('admin.access');
  });

  it('reviewer 拥有 employee 全部权限 + 审核/相册创建上传权限，但没有删除相册与改后台设置权限', () => {
    const perms = permissionsForRole('reviewer');

    for (const p of EMPLOYEE_PERMISSIONS) {
      expect(perms).toContain(p);
    }

    expect(perms).toContain('albums.create');
    expect(perms).toContain('albums.upload');
    expect(perms).toContain('admin.access');
    expect(perms).toContain('admin.review.read');
    expect(perms).toContain('admin.review.act');
    expect(perms).toContain('admin.audit.read');

    expect(perms).not.toContain('albums.delete');
    expect(perms).not.toContain('admin.settings.write');
  });

  it('ceo 可创建/上传相册并回复雷总在线，但不能进入后台或删除相册', () => {
    const perms = permissionsForRole('ceo');

    expect(perms).toContain('albums.create');
    expect(perms).toContain('albums.upload');
    expect(perms).toContain('ceo.read');
    expect(perms).toContain('ceo.reply');

    expect(perms).not.toContain('admin.access');
    expect(perms).not.toContain('albums.delete');
  });

  it('admin 拥有相册全部管理权限与后台入口，以及全部非 ceo 权限（不含 ceo.reply）', () => {
    const perms = permissionsForRole('admin');

    expect(perms).toContain('albums.create');
    expect(perms).toContain('albums.upload');
    expect(perms).toContain('albums.manage');
    expect(perms).toContain('albums.delete');
    expect(perms).toContain('admin.access');

    for (const p of PERMISSIONS) {
      if (!p.startsWith('ceo.')) {
        expect(perms).toContain(p);
      }
    }
    expect(perms).not.toContain('ceo.reply');
  });

  it('所有角色都拥有 albums.read', () => {
    for (const role of ROLES) {
      expect(permissionsForRole(role)).toContain('albums.read');
    }
  });

  it('permissionsForRole 返回的权限列表无重复项', () => {
    for (const role of ROLES) {
      const perms = permissionsForRole(role);
      expect(new Set(perms).size).toBe(perms.length);
    }
  });

  it('导出的角色增量权限均为合法权限码', () => {
    const all = new Set<string>(PERMISSIONS);
    for (const list of [
      EMPLOYEE_PERMISSIONS,
      REVIEWER_PERMISSIONS,
      CEO_PERMISSIONS,
      ADMIN_PERMISSIONS,
    ]) {
      for (const p of list) {
        expect(all.has(p)).toBe(true);
      }
    }
  });
});
