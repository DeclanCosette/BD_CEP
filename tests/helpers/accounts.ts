/** 种子账号（与 apps/api/prisma/seed.ts 保持一致）。 */
export interface TestAccount {
  key: string;
  name: string;
  username: string;
  password: string;
  wecomUserId: string;
  role: 'admin' | 'ceo' | 'reviewer' | 'employee';
}

export const ACCOUNTS = {
  admin: {
    key: 'admin',
    name: '管理员',
    username: 'admin',
    password: 'admin123',
    wecomUserId: 'lin.zhiwei',
    role: 'admin',
  },
  ceo: {
    key: 'ceo',
    name: '陈屿',
    username: 'cy',
    password: '123456',
    wecomUserId: 'chen.yu',
    role: 'ceo',
  },
  reviewer: {
    key: 'reviewer',
    name: '苏晚',
    username: 'sw',
    password: '123456',
    wecomUserId: 'su.wan',
    role: 'reviewer',
  },
  employee: {
    key: 'employee',
    name: '顾清和',
    username: 'gqh',
    password: '123456',
    wecomUserId: 'gu.qinghe',
    role: 'employee',
  },
  xu: {
    key: 'xu',
    name: '许念',
    username: 'xn',
    password: '123456',
    wecomUserId: 'xu.nian',
    role: 'employee',
  },
  zhou: {
    key: 'zhou',
    name: '周景',
    username: 'zj',
    password: '123456',
    wecomUserId: 'zhou.jing',
    role: 'employee',
  },
  he: {
    key: 'he',
    name: '何晚晴',
    username: 'hwq',
    password: '123456',
    wecomUserId: 'he.wanqing',
    role: 'employee',
  },
  song: {
    key: 'song',
    name: '宋迟',
    username: 'sc',
    password: '123456',
    wecomUserId: 'song.chi',
    role: 'employee',
  },
} as const satisfies Record<string, TestAccount>;

export type AccountKey = keyof typeof ACCOUNTS;
