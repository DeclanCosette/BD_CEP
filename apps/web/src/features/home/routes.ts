/** key → 站内路由；AI 入口 M1 关闭，不映射。 */
export const QUICK_ROUTES: Record<string, string> = {
  news: '/news',
  forum: '/forum',
  albums: '/albums',
  videos: '/videos',
  docs: '/docs',
  qa: '/qa',
  polls: '/polls',
  cards: '/cards',
  care: '/care',
  clubs: '/clubs',
  festival: '/festival',
  game: '/game',
};

const TODAY_ROUTES: Record<string, string> = {
  cards: '/cards',
  care: '/care',
  honor: '/honor',
  festival: '/festival',
  'my-birthday': '/care',
  'my-anniversary': '/care',
  'team-birthday': '/care',
};

export function quickRoute(key: string): string {
  return QUICK_ROUTES[key] ?? '/home';
}

export function todayRoute(key: string): string {
  return TODAY_ROUTES[key] ?? '/home';
}

/** Hero CTA：M1 配置可能存枚举 key 或站内路径；缺失/未知兜底「走进社区」/forum。 */
export function ctaRoute(target?: string | null): string {
  if (!target) return '/forum';
  if (target.startsWith('/')) return target;
  const map: Record<string, string> = {
    game: '/game',
    festival: '/festival',
    care: '/care',
    polls: '/polls',
    clubs: '/clubs',
  };
  return map[target] ?? '/forum';
}
