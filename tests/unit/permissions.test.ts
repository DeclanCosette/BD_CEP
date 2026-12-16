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
  it('employee 拥有基础权限，但不能创建/上传/管理/删除相册、不能管理荣誉评选，也不能进入后台', () => {
    const perms = permissionsForRole('employee');

    expect(perms).toContain('home.view');
    expect(perms).toContain('albums.read');
    expect(perms).toContain('forum.post.create');
    expect(perms).toContain('kbars.apply');

    expect(perms).not.toContain('albums.create');
    expect(perms).not.toContain('albums.upload');
    expect(perms).not.toContain('albums.manage');
    expect(perms).not.toContain('albums.delete');
    expect(perms).not.toContain('honor.manage');
    expect(perms).not.toContain('admin.access');
    expect(perms).not.toContain('kbars.moderate');
  });

  it('reviewer 拥有 employee 全部权限 + 审核/相册创建上传管理删除/荣誉评选管理权限，但没有改后台设置权限', () => {
    const perms = permissionsForRole('reviewer');

    for (const p of EMPLOYEE_PERMISSIONS) {
      expect(perms).toContain(p);
    }

    expect(perms).toContain('albums.create');
    expect(perms).toContain('albums.upload');
    expect(perms).toContain('albums.manage');
    expect(perms).toContain('albums.delete');
    expect(perms).toContain('honor.manage');
    expect(perms).toContain('admin.access');
    expect(perms).toContain('admin.review.read');
    expect(perms).toContain('admin.review.act');
    expect(perms).toContain('admin.audit.read');
    expect(perms).toContain('kbars.apply');
    expect(perms).toContain('kbars.moderate');

    expect(perms).not.toContain('admin.settings.write');
  });

  it('ceo 权限对齐审核员，并额外拥有雷总在线专属权限（可回复/修改/隐藏留言），同样拥有相册管理/删除与荣誉评选管理权限', () => {
    const ceo = permissionsForRole('ceo');
    const reviewer = permissionsForRole('reviewer');

    for (const p of reviewer) {
      expect(ceo).toContain(p);
    }
    expect(ceo).toContain('albums.manage');
    expect(ceo).toContain('albums.delete');
    expect(ceo).toContain('honor.manage');
    expect(ceo).toContain('ceo.read');
    expect(ceo).toContain('ceo.message.create');
    expect(ceo).toContain('ceo.reply');
    expect(ceo).toContain('ceo.moderate');
    expect(ceo).toContain('admin.access');
    expect(ceo).toContain('admin.review.read');
    expect(ceo).toContain('admin.audit.read');

    expect(ceo).not.toContain('admin.settings.write');
    expect(ceo).not.toContain('admin.members.read');
  });

  it('reviewer 不拥有雷总在线专属权限（ceo.reply / ceo.moderate）', () => {
    const perms = permissionsForRole('reviewer');

    expect(perms).not.toContain('ceo.reply');
    expect(perms).not.toContain('ceo.moderate');
  });

  it('admin 拥有相册全部管理权限、后台入口与 ceco.moderate，但不含 ceco.reply', () => {
    const perms = permissionsForRole('admin');

    expect(perms).toContain('albums.create');
    expect(perms).toContain('albums.upload');
    expect(perms).toContain('albums.manage');
    expect(perms).toContain('albums.delete');
    expect(perms).toContain('honor.manage');
    expect(perms).toContain('admin.access');
    expect(perms).toContain('ceo.moderate');

    for (const p of PERMISSIONS) {
      if (!p.startsWith('ceo.')) {
        expect(perms).toContain(p);
      }
    }
    expect(perms).not.toContain('ceo.reply');
  });

  it('所有角色都可以在任一俱乐部发起活动，但只有管理员拥有静态活动管理权限', () => {
    for (const role of ROLES) {
      const perms = permissionsForRole(role);
      expect(perms, `${role} 应拥有 clubs.activity.create`).toContain('clubs.activity.create');
      if (role === 'admin') {
        expect(perms).toContain('clubs.activity.manage');
      } else {
        expect(perms, `${role} 不应拥有 clubs.activity.manage`).not.toContain('clubs.activity.manage');
      }
    }
  });

  it('仅 reviewer/admin/ceo 可手动结束直播，employee 不可', () => {
    for (const role of ['reviewer', 'admin', 'ceo'] as const) {
      expect(permissionsForRole(role), `${role} 应拥有 videos.live.end`).toContain('videos.live.end');
    }
    expect(permissionsForRole('employee')).not.toContain('videos.live.end');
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
