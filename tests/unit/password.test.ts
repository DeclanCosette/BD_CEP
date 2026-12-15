import { describe, it, expect } from 'vitest';
import {
  hashPassword,
  verifyPassword,
} from '../../apps/api/src/modules/auth/password';

describe('密码 scrypt 哈希与校验', () => {
  it('hashPassword 输出 scrypt$<salt>$<hash> 格式', () => {
    const hash = hashPassword('123456');
    const parts = hash.split('$');

    expect(parts).toHaveLength(3);
    expect(parts[0]).toBe('scrypt');
    expect(parts[1]).toMatch(/^[0-9a-f]{32}$/);
    expect(parts[2]).toMatch(/^[0-9a-f]{128}$/);
  });

  it('同一密码两次哈希结果不同（随机盐）', () => {
    const a = hashPassword('123456');
    const b = hashPassword('123456');

    expect(a).not.toBe(b);
  });

  it('正确密码校验通过', () => {
    const hash = hashPassword('123456');

    expect(verifyPassword('123456', hash)).toBe(true);
  });

  it('错误密码校验失败', () => {
    const hash = hashPassword('123456');

    expect(verifyPassword('wrong', hash)).toBe(false);
  });

  it('空密码搭配空存储值校验失败', () => {
    expect(verifyPassword('', null)).toBe(false);
    expect(verifyPassword('', undefined)).toBe(false);
    expect(verifyPassword('', '')).toBe(false);
  });

  it('非法格式的存储值校验失败', () => {
    expect(verifyPassword('123456', 'not-a-hash')).toBe(false);
    expect(verifyPassword('123456', 'bcrypt$salt$hash')).toBe(false);
    expect(verifyPassword('123456', 'scrypt$salt')).toBe(false);
    expect(verifyPassword('123456', 'scrypt$$hash')).toBe(false);
    expect(verifyPassword('123456', 'scrypt$salt$')).toBe(false);
    expect(verifyPassword('123456', 'scrypt$aa$zz')).toBe(false);
  });
});
