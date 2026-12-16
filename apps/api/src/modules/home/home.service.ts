import { Injectable, Logger } from '@nestjs/common';
import type {
  HomeAlbumItem,
  HomeConfig,
  HomeFeedItem,
  HomeHero,
  HomeLiveNotice,
  HomePollItem,
  HomeQuickItem,
  HomeSidebar,
  HomeSummary,
  HomeTodayItem,
} from '@bd/shared';
import type { JwtPayload } from '../../common/request-types';
import { PrismaService } from '../../infra/prisma.service';
import { DirectoryService } from '../../infra/directory.service';

const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
const CATEGORY_LABEL: Record<string, string> = {
  company_news: '公司新闻',
  company: '公司新闻',
  notice: '通知公告',
  culture: '文化故事',
  industry: '行业动态',
};
const SHANGHAI_OFFSET = 8 * 60 * 60 * 1000;

function shanghaiParts(date: Date) {
  const d = new Date(date.getTime() + SHANGHAI_OFFSET);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  };
}

@Injectable()
export class HomeService {
  private readonly logger = new Logger('HomeService');

  constructor(
    private readonly prisma: PrismaService,
    private readonly directory: DirectoryService,
  ) {}

  async summary(user: JwtPayload): Promise<HomeSummary> {
    const userId = user.sub;
    const now = new Date();
    const degraded: string[] = [];

    // 配置先读：今日条与快捷入口都依赖它，避免重复查询
    const config = await this.loadConfig().catch(() => {
      degraded.push('config');
      return this.defaultConfig();
    });

    const [hero, liveNotice, today, quick, feed, polls, albums, sidebar] = await Promise.all([
      this.buildHero(now).catch(() => {
        degraded.push('hero');
        return fallbackHero(now);
      }),
      this.buildLiveNotice(now).catch(() => {
        degraded.push('live');
        return null as HomeLiveNotice | null;
      }),
      this.buildToday(userId, now, config).catch(() => {
        degraded.push('today');
        return [] as HomeTodayItem[];
      }),
      this.buildQuick(userId, now, config).catch(() => {
        degraded.push('quick');
        return [] as HomeQuickItem[];
      }),
      this.buildFeed(now).catch(() => {
        degraded.push('feed');
        return [] as HomeFeedItem[];
      }),
      this.buildPolls(now).catch(() => {
        degraded.push('polls');
        return [] as HomePollItem[];
      }),
      this.buildAlbums(user).catch(() => {
        degraded.push('albums');
        return [] as HomeAlbumItem[];
      }),
      this.buildSidebar(userId, now).catch(() => {
        degraded.push('sidebar');
        return { festival: null, birthdays: [], topics: [], activities: [], ceoMessage: null } as HomeSidebar;
      }),
    ]);

    return {
      serverTime: now.toISOString(),
      notificationUnread: 0,
      degraded,
      config,
      hero,
      liveNotice,
      today,
      quick,
      feed,
      polls,
      albums,
      sidebar,
    };
  }

  private async loadConfig(): Promise<HomeConfig> {
    const row = await this.prisma.adminSetting.findUnique({ where: { key: 'home.config' } });
    const raw = (row?.value ?? {}) as Record<string, unknown>;
    const sections = (raw.sections ?? {}) as HomeConfig['sections'];
    const hero = (raw.hero ?? {}) as Record<string, unknown>;

    return {
      notice: typeof raw.notice === 'string' ? raw.notice : undefined,
      ctaText:
        typeof raw.ctaText === 'string'
          ? raw.ctaText
          : typeof hero.ctaLabel === 'string'
            ? hero.ctaLabel
            : undefined,
      ctaTarget:
        typeof raw.ctaTarget === 'string'
          ? raw.ctaTarget
          : typeof hero.ctaTo === 'string'
            ? hero.ctaTo
            : undefined,
      askPlaceholder: typeof raw.askPlaceholder === 'string' ? raw.askPlaceholder : undefined,
      todayKeys: Array.isArray(raw.todayKeys) ? (raw.todayKeys as string[]) : undefined,
      quickKeys: normalizeQuickKeys(raw.quickKeys),
      sections: sections
        ? {
            main: Array.isArray(sections.main) ? sections.main : [],
            side: Array.isArray(sections.side) ? sections.side : [],
          }
        : undefined,
      version: row?.version ?? 1,
    };
  }

  private defaultConfig(): HomeConfig {
    return {
      ctaText: '新人闯关',
      ctaTarget: 'game',
      askPlaceholder: '问 AI 一句：年假可以跨年结转吗？',
      todayKeys: ['cards', 'care', 'honor'],
      quickKeys: ['news', 'forum', 'albums', 'videos', 'docs', 'qa', 'polls', 'ai'],
      version: 1,
    };
  }

  private async buildHero(now: Date): Promise<HomeHero> {
    const festival = await this.upcomingFestival(now);
    const weekStart = startOfWeek(now);
    const [activityCount, openQuestionCount, weekNewPosts, upcomingActivities, totalQuestions] =
      await Promise.all([
        this.prisma.activity
          .count({ where: { status: 'published', startAt: { gte: now }, deletedAt: null } })
          .catch(() => 0),
        this.prisma.question
          .count({ where: { solved: false, status: 'published', deletedAt: null } })
          .catch(() => 0),
        this.prisma.forumPost
          .count({ where: { status: 'published', publishedAt: { gte: weekStart }, deletedAt: null } })
          .catch(() => 0),
        this.prisma.activity
          .count({ where: { status: 'published', startAt: { gte: now }, deletedAt: null } })
          .catch(() => 0),
        this.prisma.question.count({ where: { status: 'published', deletedAt: null } }).catch(() => 0),
      ]);

    return {
      greeting: greeting(now),
      dateLabel: `${now.getFullYear()} 年 ${now.getMonth() + 1} 月 ${now.getDate()} 日`,
      weekdayLabel: WEEKDAYS[now.getDay()],
      festival: festival
        ? {
            name: festival.name,
            daysLeft: daysBetween(now, festival.date),
            ...(festival.icon ? { icon: festival.icon } : {}),
            ...(festival.description ? { description: festival.description } : {}),
          }
        : null,
      summary: { activityCount, openQuestionCount },
      stats: { weekNewPosts, upcomingActivities, totalQuestions },
    };
  }

  private async upcomingFestival(now: Date) {
    const candidates = await this.prisma.festival.findMany({
      where: { status: { in: ['active', 'published'] }, deletedAt: null, date: { gte: startOfDay(now) } },
      orderBy: { date: 'asc' },
      take: 1,
    });
    if (candidates.length) return candidates[0];
    const past = await this.prisma.festival.findMany({
      where: { status: { in: ['active', 'published'] }, deletedAt: null },
      orderBy: { date: 'desc' },
      take: 1,
    });
    return past[0] ?? null;
  }

  /**
   * 今日条：严格对齐原型三项 —— 点赞卡 / 入司日与年陈 / 季度之星。
   * 顺序按 `todayKeys` 配置；缺数据的项跳过。
   */
  private async buildToday(userId: string, now: Date, config: HomeConfig): Promise<HomeTodayItem[]> {
    const keys = config.todayKeys?.length ? config.todayKeys : ['cards', 'care', 'honor'];
    const items: HomeTodayItem[] = [];

    for (const key of keys) {
      if (key === 'cards') {
        const received = await this.prisma.card
          .count({ where: { toUserId: userId } })
          .catch(() => 0);
        items.push({
          key: 'cards',
          icon: 'heart',
          title: '点赞卡',
          desc: received > 0 ? `你收到 ${received} 张 · 去写一张` : '去写一张给同事',
          coffeeCount: null,
        });
        continue;
      }

      if (key === 'care') {
        const care = await this.buildCareToday(now);
        if (care) items.push(care);
        continue;
      }

      if (key === 'honor') {
        const honor = await this.buildHonorToday(now);
        if (honor) items.push(honor);
      }
    }

    return items.slice(0, 3);
  }

  /** 入司日与年陈：当前有效年陈事件（今天）优先，否则最近的年陈事件。 */
  private async buildCareToday(now: Date): Promise<HomeTodayItem | null> {
    const todayStart = startOfDay(now);
    const todayEnd = new Date(todayStart.getTime() + 86_400_000);
    const event =
      (await this.prisma.anniversaryEvent
        .findFirst({
          where: { date: { gte: todayStart, lt: todayEnd }, status: 'active' },
          orderBy: { year: 'desc' },
        })
        .catch(() => null)) ??
      (await this.prisma.anniversaryEvent
        .findFirst({
          where: { date: { gte: todayStart }, status: 'active' },
          orderBy: { date: 'asc' },
        })
        .catch(() => null));
    if (!event) return null;

    const [wishes, coffee, author] = await Promise.all([
      this.prisma.anniversaryWish
        .count({ where: { eventId: event.id, deletedAt: null } })
        .catch(() => 0),
      this.prisma.coffeeGift.count({ where: { eventId: event.id } }).catch(() => 0),
      this.directory.userSummary(event.userId).catch(() => null),
    ]);
    const onToday = event.date >= todayStart && event.date < todayEnd;
    const name = author?.name ?? '同事';
    const dateLabel = `${event.date.getMonth() + 1} 月 ${event.date.getDate()} 日`;
    return {
      key: 'care',
      icon: 'gift',
      title: `${name} 入司 ${event.year} 年`,
      desc: onToday
        ? `今天 · ${wishes} 条祝福 · ${coffee} 杯咖啡`
        : `${dateLabel} · ${wishes} 条祝福`,
      coffeeCount: coffee,
    };
  }

  /** 季度之星：取最早的进行中评选周期。 */
  private async buildHonorToday(now: Date): Promise<HomeTodayItem | null> {
    const period = await this.prisma.honorPeriod
      .findFirst({
        where: {
          status: 'open',
          OR: [{ deadline: null }, { deadline: { gt: now } }],
        },
        orderBy: { deadline: 'asc' },
      })
      .catch(() => null);
    if (!period) return null;
    const candidates = await this.prisma.honorCandidate
      .count({ where: { periodId: period.id } })
      .catch(() => 0);
    return {
      key: 'honor',
      icon: 'trophy',
      title: period.title,
      desc: `${candidates} 位候选人 · 去投票`,
      coffeeCount: null,
    };
  }

  /** 顶部直播通知：正在直播优先，其次即将开播（24 小时内）的预告。 */
  private async buildLiveNotice(now: Date): Promise<HomeLiveNotice | null> {
    const live = await this.prisma.video
      .findFirst({
        where: { kind: 'live', status: 'live', deletedAt: null },
        orderBy: { startAt: 'desc' },
      })
      .catch(() => null);
    if (live) {
      return {
        kind: 'live',
        title: live.title,
        startAt: live.startAt ? live.startAt.toISOString() : null,
        startsInMinutes: null,
      };
    }
    const upcoming = await this.prisma.video
      .findFirst({
        where: {
          kind: 'upcoming',
          status: { in: ['scheduled', 'published'] },
          deletedAt: null,
          startAt: { gte: now, lte: new Date(now.getTime() + 24 * 60 * 60 * 1000) },
        },
        orderBy: { startAt: 'asc' },
      })
      .catch(() => null);
    if (!upcoming) return null;
    const startAt = upcoming.startAt as Date;
    return {
      kind: 'upcoming',
      title: upcoming.title,
      startAt: startAt.toISOString(),
      startsInMinutes: Math.max(0, Math.round((startAt.getTime() - now.getTime()) / 60_000)),
    };
  }

  /** 正在投票：进行中的投票取 2 个，带总票数与截止天数。 */
  private async buildPolls(now: Date): Promise<HomePollItem[]> {
    const rows = await this.prisma.poll
      .findMany({
        where: {
          status: 'open',
          deletedAt: null,
          OR: [{ endAt: null }, { endAt: { gt: now } }],
        },
        orderBy: [{ endAt: 'asc' }, { createdAt: 'desc' }],
        take: 2,
      })
      .catch(() => []);
    if (!rows.length) return [];
    const options = await this.prisma.pollOption
      .findMany({ where: { pollId: { in: rows.map((p) => p.id) } } })
      .catch(() => []);
    const totals = new Map<string, number>();
    for (const option of options) {
      totals.set(option.pollId, (totals.get(option.pollId) ?? 0) + option.voteCount);
    }
    return rows.map((poll) => ({
      id: poll.id,
      title: poll.title,
      totalVotes: totals.get(poll.id) ?? 0,
      endAt: poll.endAt ? poll.endAt.toISOString() : null,
      daysLeft: poll.endAt ? Math.max(0, daysBetween(now, poll.endAt)) : 0,
    }));
  }

  /** 快捷入口：原型 12 个候选，按 `quickKeys` 配置筛选，默认 8 项。 */
  private async buildQuick(userId: string, now: Date, config: HomeConfig): Promise<HomeQuickItem[]> {
    const enabled = config.quickKeys?.length
      ? config.quickKeys
      : ['news', 'forum', 'albums', 'videos', 'docs', 'qa', 'polls', 'ai'];

    const [openQuestions, openPolls, receivedCards] = await Promise.all([
      this.prisma.question
        .count({ where: { solved: false, status: 'published', deletedAt: null } })
        .catch(() => 0),
      this.prisma.poll
        .count({
          where: { status: 'open', deletedAt: null, OR: [{ endAt: null }, { endAt: { gt: now } }] },
        })
        .catch(() => 0),
      this.prisma.card.count({ where: { toUserId: userId } }).catch(() => 0),
    ]);

    const all: Record<string, HomeQuickItem> = {
      news: { key: 'news', icon: 'news', title: '新闻动态', desc: '公司要闻与通知', badge: null },
      forum: { key: 'forum', icon: 'forum', title: '员工论坛', desc: '聊聊工作与生活', badge: null },
      albums: { key: 'albums', icon: 'album', title: '相册', desc: '活动现场与日常', badge: null },
      videos: { key: 'videos', icon: 'video', title: '视频直播', desc: '正在直播', badge: null },
      docs: { key: 'docs', icon: 'docs', title: '知识库', desc: '制度与产品', badge: null },
      qa: {
        key: 'qa',
        icon: 'qa',
        title: '不懂就问',
        desc: openQuestions > 0 ? `${openQuestions} 个问题待回答` : '问题待回答',
        badge: null,
      },
      polls: {
        key: 'polls',
        icon: 'poll',
        title: '投票',
        desc: openPolls > 0 ? `${openPolls} 个进行中` : '进行中的投票',
        badge: null,
      },
      ai: { key: 'ai', icon: 'ai', title: 'AI 咨询', desc: '问一句就有答案', badge: null },
      cards: {
        key: 'cards',
        icon: 'card',
        title: '点赞卡',
        desc: `你收到 ${receivedCards} 张`,
        badge: null,
      },
      care: { key: 'care', icon: 'care', title: '关怀中心', desc: '年陈与加班关怀', badge: null },
      clubs: { key: 'clubs', icon: 'club', title: '活动与俱乐部', desc: '报名进行中', badge: null },
      game: { key: 'game', icon: 'game', title: '新人闯关', desc: '6 关，5 分钟', badge: null },
    };

    return enabled.map((key) => all[key]).filter((item): item is HomeQuickItem => Boolean(item));
  }

  private async buildFeed(now: Date): Promise<HomeFeedItem[]> {
    const [news, posts] = await Promise.all([
      this.prisma.news.findMany({
        where: { status: 'published', deletedAt: null },
        orderBy: [{ pinned: 'desc' }, { publishedAt: 'desc' }],
        take: 6,
      }),
      this.prisma.forumPost
        .findMany({
          where: { status: 'published', deletedAt: null },
          orderBy: { publishedAt: 'desc' },
          take: 4,
        })
        .catch(() => []),
    ]);

    const authorIds = [...news.map((n) => n.authorId), ...posts.map((p) => p.authorId)];
    const authors = await this.directory.usersByIds(authorIds);

    const feed: HomeFeedItem[] = [
      ...news.map((n) => ({
        type: 'news' as const,
        id: n.id,
        title: n.title,
        excerpt: n.summary ?? '',
        category: CATEGORY_LABEL[n.category] ?? n.category,
        author: {
          id: n.authorId,
          name: authors.get(n.authorId)?.name ?? '半岛',
          avatarUrl: authors.get(n.authorId)?.avatarKey ?? null,
        },
        publishedAt: (n.publishedAt ?? n.createdAt).toISOString(),
        route: `/news/${n.id}`,
        coverUrl: n.coverKey,
        summary: n.summary,
        authorName: authors.get(n.authorId)?.name ?? null,
      })),
      ...posts.map((p) => ({
        type: 'forum' as const,
        id: p.id,
        title: p.title,
        excerpt: p.body.slice(0, 90),
        category: '员工论坛',
        author: {
          id: p.authorId,
          name: authors.get(p.authorId)?.name ?? '半岛',
          avatarUrl: authors.get(p.authorId)?.avatarKey ?? null,
        },
        publishedAt: (p.publishedAt ?? p.createdAt).toISOString(),
        route: `/forum/${p.id}`,
        coverUrl: null,
        summary: p.body.slice(0, 90),
        authorName: authors.get(p.authorId)?.name ?? null,
      })),
    ];

    return feed
      .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
      .slice(0, 8);
  }

  /** 最近的现场：按相册可见范围过滤（全员 / 本人 / 本部门），与相册列表口径一致。 */
  private async buildAlbums(user: JwtPayload): Promise<HomeAlbumItem[]> {
    const where: Record<string, unknown> = { deletedAt: null };
    if (user.role !== 'admin') {
      const scope = await this.directory.deptScopeIds(user.sub);
      where.OR = [
        { visibility: 'all' },
        { ownerId: user.sub },
        { visibility: 'department', departmentIds: { hasSome: scope } },
      ];
    }
    const albums = await this.prisma.album.findMany({
      where,
      orderBy: [{ date: 'desc' }],
      take: 3,
    });
    return albums.map((a) => ({
      id: a.id,
      title: a.title,
      coverUrl: a.coverKey,
      photoCount: a.photoCount,
      eventDate: (a.date ?? a.createdAt).toISOString().slice(0, 10),
    }));
  }

  private async buildSidebar(userId: string, now: Date): Promise<HomeSidebar> {
    const festival = await this.upcomingFestival(now);

    const users = await this.prisma.user.findMany({
      where: { deletedAt: null, status: 'active', birthdayVisible: true, birthday: { not: null } },
      take: 500,
    });
    const deptMap = new Map(
      (await this.prisma.department.findMany()).map((d) => [d.id, d.name]),
    );
    // 原型为「本周寿星」：优先本周（周一至周日），无数据时回退本月。
    const weekStart = startOfWeek(now);
    const weekEnd = new Date(weekStart.getTime() + 7 * 86_400_000);
    const withBirthday = users.filter((u) => Boolean(u.birthday));
    const pickBirthday = (match: (month: number, day: number) => boolean) =>
      withBirthday
        .filter((u) => {
          const b = shanghaiParts(u.birthday!);
          return match(b.month, b.day);
        })
        .sort((a, b) => shanghaiParts(a.birthday!).day - shanghaiParts(b.birthday!).day);
    const weekBirthdays = pickBirthday((month, day) => {
      const candidate = new Date(Date.UTC(now.getUTCFullYear(), month - 1, day));
      return candidate >= weekStart && candidate < weekEnd;
    });
    const month = shanghaiParts(now).month;
    const birthdayList = weekBirthdays.length
      ? weekBirthdays
      : pickBirthday((m) => m === month);
    const birthdays = birthdayList.slice(0, 6).map((u) => {
      const b = shanghaiParts(u.birthday!);
      return {
        user: { id: u.id, name: u.name, avatarUrl: u.avatarKey },
        dept: u.deptId ? deptMap.get(u.deptId) ?? '' : '',
        date: `${b.month} 月 ${b.day} 日`,
      };
    });

    // 大家在聊：论坛标签 + 问答标签（问答权重 ×2，与原型一致）。
    const tagCounts = new Map<string, number>();
    const bump = (tag: string, weight: number) =>
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + weight);
    const [posts, questions] = await Promise.all([
      this.prisma.forumPost
        .findMany({
          where: { status: 'published', deletedAt: null },
          select: { tags: true },
          orderBy: { publishedAt: 'desc' },
          take: 200,
        })
        .catch(() => []),
      this.prisma.question
        .findMany({
          where: { status: 'published', deletedAt: null },
          select: { tags: true },
          take: 200,
        })
        .catch(() => []),
    ]);
    for (const row of posts) for (const tag of row.tags) bump(tag, 1);
    for (const row of questions) for (const tag of row.tags) bump(tag, 2);
    const topics = [...tagCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([tag, count]) => ({ tag, count }));

    const activities = await this.prisma.activity.findMany({
      where: { status: 'published', startAt: { gte: now }, deletedAt: null },
      orderBy: { startAt: 'asc' },
      take: 3,
    });
    const clubs = await this.prisma.club.findMany({
      where: { id: { in: activities.map((a) => a.clubId) } },
    });
    const clubMap = new Map(clubs.map((c) => [c.id, c.name]));

    const ceoMessage = await this.prisma.ceoMessage.findFirst({
      where: { status: 'published', pinned: true, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    const ceoReply = ceoMessage
      ? await this.prisma.ceoReply.findUnique({ where: { messageId: ceoMessage.id } })
      : null;
    const ceoAuthor = ceoMessage ? await this.directory.userSummary(ceoMessage.authorId) : null;

    return {
      festival: festival
        ? {
            id: festival.id,
            name: festival.name,
            date: (festival.date ?? now).toISOString().slice(0, 10),
            daysLeft: daysBetween(now, festival.date),
            icon: festivalIconChar(festival.icon, festival.name),
            description: festival.description ?? '',
          }
        : null,
      birthdays,
      topics,
      activities: activities.map((a) => ({
        id: a.id,
        clubId: a.clubId,
        clubName: clubMap.get(a.clubId) ?? '',
        title: a.title,
        date: a.startAt.toISOString().slice(0, 10),
        place: a.place ?? '',
      })),
      ceoMessage: ceoMessage
        ? {
            id: ceoMessage.id,
            authorName: ceoAuthor?.name ?? '半岛同事',
            text: ceoMessage.body,
            reply: ceoReply?.body ?? '',
            repliedAt: (ceoReply?.createdAt ?? ceoMessage.createdAt).toISOString().slice(0, 10),
          }
        : null,
      // 未接入模块按空数组返回，不写入 degraded
      ...(userId ? {} : {}),
    };
  }
}

/** 节日图标名 → 单字，与前端 `festival/date.ts` 的 `ICON_LABELS` 保持一致。 */
const FESTIVAL_ICON_LABELS: Record<string, string> = {
  sunrise: '旦',
  moon: '月',
  lantern: '灯',
  snow: '雪',
  flower: '花',
  leaf: '秋',
  star: '星',
  heart: '心',
};

/** 侧栏节日卡左侧是 40×40 方块内的单字：中文直接用，英文图标名映射，再兜底取节日名首字。 */
function festivalIconChar(icon: string | null, name: string): string {
  const raw = (icon ?? '').trim();
  if (raw && !/^[a-z0-9_-]+$/i.test(raw)) return Array.from(raw).slice(0, 2).join('');
  if (raw && FESTIVAL_ICON_LABELS[raw.toLowerCase()]) return FESTIVAL_ICON_LABELS[raw.toLowerCase()];
  return Array.from((name ?? '').trim())[0] ?? '节';
}

function greeting(now: Date): string {
  const hour = now.getHours();
  if (hour < 6) return '夜深了';
  if (hour < 11) return '早上好';
  if (hour < 14) return '中午好';
  if (hour < 18) return '下午好';
  return '晚上好';
}

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function startOfWeek(date: Date): Date {
  const copy = startOfDay(date);
  const day = copy.getDay() || 7;
  copy.setDate(copy.getDate() - day + 1);
  return copy;
}

function daysBetween(from: Date, to: Date | null): number {
  if (!to) return 0;
  const a = startOfDay(from).getTime();
  const b = startOfDay(to).getTime();
  return Math.round((b - a) / 86_400_000);
}

function fallbackHero(now: Date): HomeHero {
  return {
    greeting: greeting(now),
    dateLabel: `${now.getFullYear()} 年 ${now.getMonth() + 1} 月 ${now.getDate()} 日`,
    weekdayLabel: WEEKDAYS[now.getDay()],
    festival: null,
    summary: { activityCount: 0, openQuestionCount: 0 },
    stats: { weekNewPosts: 0, upcomingActivities: 0, totalQuestions: 0 },
  };
}

/**
 * 兼容两种 quickKeys 配置：
 * - 字符串数组 `['news','forum',...]`
 * - 对象数组 `[{ key: 'news', label: '...', to: '...' }]`（后台保存的格式）
 */
function normalizeQuickKeys(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const keys = raw
    .map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object' && typeof (item as { key?: unknown }).key === 'string') {
        return (item as { key: string }).key;
      }
      return null;
    })
    .filter((key): key is string => Boolean(key));
  return keys.length ? keys : undefined;
}
