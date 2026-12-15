/**
 * 权限码唯一来源（与 doc/modules/_shared.md §3.2、§11.6.1 对齐）。
 * 权限码是稳定契约：不得复用、不得改名。
 */
export const PERMISSIONS = [
  // 全局 / 管理
  'auth.session.read',
  'auth.session.revoke',
  'admin.access',
  'admin.overview.read',
  'admin.review.read',
  'admin.review.act',
  'admin.members.read',
  'admin.members.role.write',
  'admin.roles.read',
  'admin.roles.write',
  'admin.audit.read',
  'admin.settings.read',
  'admin.settings.write',
  'admin.home.write',
  'admin.care.write',
  'admin.honor.write',
  'admin.review.config.write',
  // 首页
  'home.view',
  'home.ai.ask',
  'home.config.read',
  'home.config.write',
  // 新闻
  'news.read',
  'news.publish',
  'news.manage',
  'news.delete',
  'news.stats.read',
  // 相册
  'albums.read',
  'albums.create',
  'albums.upload',
  'albums.manage',
  'albums.delete',
  // 视频
  'videos.read',
  'videos.reserve',
  'videos.manage',
  // 论坛
  'forum.read',
  'forum.post.create',
  'forum.comment.create',
  'forum.comment.delete.own',
  'forum.post.moderate',
  'forum.post.delete.own',
  'forum.post.delete.any',
  // 问答
  'qa.read',
  'qa.question.create',
  'qa.answer.create',
  'qa.answer.vote',
  'qa.answer.accept',
  'qa.question.delete.own',
  'qa.moderate',
  // 知识库
  'docs.read',
  'docs.create',
  'docs.update',
  'docs.publish',
  'docs.delete',
  'docs.feedback.write',
  // 搜索
  'search.read',
  'search.suggest',
  'search.admin.reindex',
  // 通知
  'notifications.read',
  'notifications.preference.write',
  'notifications.admin.replay',
  // 点赞卡
  'cards.read',
  'cards.issue',
  'cards.redeem',
  'cards.manage',
  // 关怀
  'care.read',
  'care.wish.create',
  'care.coffee.send',
  'care.package.claim',
  'care.manage',
  // 荣誉
  'honor.read',
  'honor.vote',
  'honor.manage',
  // 节日
  'festival.read',
  'festival.claim',
  'festival.blessing.create',
  'festival.manage',
  // 文件 / AI / 积分
  'files.upload',
  'ai.ask',
  'points.read',
  // 10 活动与俱乐部
  'clubs.read',
  'clubs.join',
  'clubs.manage',
  'clubs.activity.manage',
  'clubs.roster.read',
  'clubs.roster.export',
  'clubs.checkin',
  // 11 投票与问卷
  'polls.read',
  'polls.create',
  'polls.vote',
  'polls.manage',
  'polls.close',
  'polls.results.read',
  // 20 积分与排行榜
  'points.ledger.read.self',
  'points.ranking.read',
  'points.manage',
  'points.adjust',
  // 16 AI 助手与 RAG
  'ai.history.read',
  'ai.feedback.write',
  'ai.admin.corpus.read',
  'ai.admin.corpus.reindex',
  'ai.admin.eval',
  // 07 K 吧与雷总在线
  'kbars.read',
  'kbars.join',
  'kbars.post.create',
  'kbars.post.delete.own',
  'kbars.moderate',
  'ceo.read',
  'ceo.message.create',
  'ceo.reply',
  'ceo.moderate',
  // 05 资源 / 闯关 / 应用
  'resources.read',
  'resources.create',
  'resources.request',
  'resources.manage',
  'game.read',
  'game.play',
  'game.manage',
  'apps.read',
  'apps.manage',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ROLES = ['employee', 'reviewer', 'admin', 'ceo'] as const;
export type Role = (typeof ROLES)[number];

/** 全员默认权限（登录后即拥有）。 */
export const EMPLOYEE_PERMISSIONS: Permission[] = [
  'home.view',
  'home.ai.ask',
  'news.read',
  'albums.read',
  'videos.read',
  'videos.reserve',
  'forum.read',
  'forum.post.create',
  'forum.comment.create',
  'forum.comment.delete.own',
  'forum.post.delete.own',
  'qa.read',
  'qa.question.create',
  'qa.answer.create',
  'qa.answer.vote',
  'qa.answer.accept',
  'qa.question.delete.own',
  'docs.read',
  'docs.feedback.write',
  'search.read',
  'search.suggest',
  'notifications.read',
  'notifications.preference.write',
  'cards.read',
  'cards.issue',
  'care.read',
  'care.wish.create',
  'care.coffee.send',
  'care.package.claim',
  'honor.read',
  'honor.vote',
  'festival.read',
  'festival.claim',
  'festival.blessing.create',
  'files.upload',
  'ai.ask',
  'ai.history.read',
  'ai.feedback.write',
  'points.read',
  'points.ledger.read.self',
  'points.ranking.read',
  'clubs.read',
  'clubs.join',
  'polls.read',
  'polls.vote',
  'polls.results.read',
  'kbars.read',
  'kbars.join',
  'kbars.post.create',
  'kbars.post.delete.own',
  'ceo.read',
  'ceo.message.create',
  'resources.read',
  'resources.create',
  'resources.request',
  'game.read',
  'game.play',
  'apps.read',
  'auth.session.read',
  'auth.session.revoke',
];

export const REVIEWER_PERMISSIONS: Permission[] = [
  'admin.access',
  'admin.overview.read',
  'admin.review.read',
  'admin.review.act',
  'admin.audit.read',
  'forum.post.moderate',
  'qa.moderate',
  'kbars.moderate',
  'ceo.moderate',
  'albums.create',
  'albums.upload',
];

export const ADMIN_PERMISSIONS: Permission[] = PERMISSIONS.filter(
  (p) => !p.startsWith('ceo.') || p === 'ceo.read',
);

export const CEO_PERMISSIONS: Permission[] = [
  'ceo.read',
  'ceo.reply',
  'ceo.moderate',
  'albums.create',
  'albums.upload',
];

function uniquePermissions(list: Permission[]): Permission[] {
  return [...new Set(list)];
}

export function permissionsForRole(role: Role): Permission[] {
  switch (role) {
    case 'employee':
      return uniquePermissions([...EMPLOYEE_PERMISSIONS]);
    case 'reviewer':
      return uniquePermissions([...EMPLOYEE_PERMISSIONS, ...REVIEWER_PERMISSIONS]);
    case 'admin':
      return uniquePermissions([...EMPLOYEE_PERMISSIONS, ...REVIEWER_PERMISSIONS, ...ADMIN_PERMISSIONS]);
    case 'ceo':
      return uniquePermissions([...EMPLOYEE_PERMISSIONS, ...CEO_PERMISSIONS]);
    default:
      return uniquePermissions([...EMPLOYEE_PERMISSIONS]);
  }
}
