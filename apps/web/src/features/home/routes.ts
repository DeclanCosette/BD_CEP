/** key → 站内路由（对齐原型 QUICK_DEF 的 12 项）。 */
export const QUICK_ROUTES: Record<string, string> = {
  news: '/news',
  forum: '/forum',
  albums: '/albums',
  videos: '/videos',
  docs: '/docs',
  qa: '/qa',
  polls: '/polls',
  ai: '/ai',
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

/** Hero CTA：配置可能存枚举 key 或站内路径；缺失/未知按原型兜底「新人闯关」→ /game。 */
export function ctaRoute(target?: string | null): string {
  if (!target) return '/game';
  if (target.startsWith('/')) return target;
  const map: Record<string, string> = {
    game: '/game',
    forum: '/forum',
    festival: '/festival',
    care: '/care',
    polls: '/polls',
    clubs: '/clubs',
    ai: '/ai',
  };
  return map[target] ?? '/game';
}
