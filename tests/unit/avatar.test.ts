import { describe, it, expect } from 'vitest';
import { initials } from '../../apps/web/src/lib/avatar';

describe('头像首字', () => {
  it('中文姓名只取首字，避免小圆内两字顶满', () => {
    expect(initials('许念')).toBe('许');
    expect(initials('顾清和')).toBe('顾');
  });

  it('忽略姓名首尾空白', () => {
    expect(initials('  许念  ')).toBe('许');
  });

  it('空姓名显示占位符', () => {
    expect(initials()).toBe('·');
    expect(initials(null)).toBe('·');
    expect(initials('   ')).toBe('·');
  });

  it('英文姓名保留首字母缩写并大写', () => {
    expect(initials('John Doe')).toBe('JD');
    expect(initials('alice')).toBe('A');
  });
});
