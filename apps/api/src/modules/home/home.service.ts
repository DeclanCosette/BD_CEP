import { Injectable, Logger } from '@nestjs/common';
import type {
  HomeAlbumItem,
  HomeConfig,
  HomeFeedItem,
  HomeHero,
  HomeQuickItem,
  HomeSidebar,
  HomeSummary,
  HomeTodayItem,
} from '@bd/shared';
import { PrismaService } from '../../infra/prisma.service';
import { DirectoryService } from '../../infra/directory.service';

const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
const CATEGORY_LABEL: Record<string, string> = {
  company_news: '公司新闻',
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

  async summary(userId: string): Promise<HomeSummary> {
    const now = new Date();
    const degraded: string[] = [];

    const [config, hero, today, quick, feed, albums, sidebar] = await Promise.all([
      this.loadConfig().catch(() => {
        degraded.push('config');
        return this.defaultConfig();
      }),
      this.buildHero(now).catch(() => {
        degraded.push('hero');
        return fallbackHero(now);
      }),
      this.buildToday(userId, now).catch(() => {
        degraded.push('today');
        return [] as HomeTodayItem[];
      }),
      this.buildQuick(now).catch(() => {
        degraded.push('quick');
        return [] as HomeQuickItem[];
      }),
      this.buildFeed(now).catch(() => {
        degraded.push('feed');
        return [] as HomeFeedItem[];
      }),
      this.buildAlbums().catch(() => {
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
      today,
      quick,
      feed,
      polls: [],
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
      quickKeys: Array.isArray(raw.quickKeys) ? (raw.quickKeys as string[]) : undefined,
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
      ctaText: '走进社区',
      ctaTarget: '/forum',
      askPlaceholder: '问问社区里的任何事',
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

  private async buildToday(userId: string, now: Date): Promise<HomeTodayItem[]> {
    const items: HomeTodayItem[] = [];
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    const nowParts = shanghaiParts(now);
    const month = nowParts.month;
    const day = nowParts.day;

    if (user?.birthday) {
      const b = shanghaiParts(user.birthday);
      if (b.month === month && b.day === day) {
        items.push({
          key: 'my-birthday',
          icon: 'gift',
          title: '今天是你的生日',
          desc: '桃花岛祝你生日快乐，愿所愿皆成真。',
          coffeeCount: null,
        });
      }
    }

    if (user?.hireDate) {
      const h = shanghaiParts(user.hireDate);
      const years = nowParts.year - h.year;
      if (years > 0 && h.month === month && h.day === day) {
        items.push({
          key: 'my-anniversary',
          icon: 'honor',
          title: `入职 ${years} 周年`,
          desc: '谢谢你与半岛一起走过的这段路。',
          coffeeCount: null,
        });
      }
    }

    const birthdays = await this.prisma.user.findMany({
      where: { deletedAt: null, status: 'active', birthdayVisible: true, birthday: { not: null } },
      take: 200,
    });
    const todayBirthdays = birthdays.filter((u) => {
      if (!u.birthday || u.id === userId) return false;
      const b = shanghaiParts(u.birthday);
      return b.month === month && b.day === day;
    });
    if (todayBirthdays.length) {
      const names = todayBirthdays.slice(0, 3).map((u) => u.name).join('、');
      items.push({
        key: 'team-birthday',
        icon: 'festival',
        title: `${todayBirthdays.length} 位同事今天生日`,
        desc: `${names}${todayBirthdays.length > 3 ? ' 等' : ''}，记得送上一句祝福。`,
        coffeeCount: null,
      });
    }

    const festival = await this.upcomingFestival(now);
    if (festival) {
      const left = daysBetween(now, festival.date);
      if (left >= 0 && left <= 14) {
        items.push({
          key: 'festival',
          icon: 'festival',
          title: `距离${festival.name}还有 ${left} 天`,
          desc: festival.description ?? '节日关怀已备好，记得来领取。',
          coffeeCount: null,
        });
      }
    }

    return items;
  }

  private async buildQuick(now: Date): Promise<HomeQuickItem[]> {
    const config = await this.loadConfig();
    const enabled = new Set(config.quickKeys ?? []);
    const all: HomeQuickItem[] = [
      { key: 'news', icon: 'news', title: '半岛要闻', desc: '公司此刻正在发生', badge: null },
      { key: 'albums', icon: 'album', title: '光影相册', desc: '把笑声留在照片里', badge: null },
      { key: 'videos', icon: 'video', title: '视频与直播', desc: '看见彼此的声音', badge: null },
      { key: 'festival', icon: 'festival', title: '节日关怀', desc: '属于你的那份心意', badge: null },
      { key: 'docs', icon: 'docs', title: '知识库', desc: '遇到问题先来这里', badge: null },
      { key: 'forum', icon: 'forum', title: '桃花论坛', desc: '说说最近的想法', badge: null },
    ];
    if (!enabled.size) return all;
    return all.filter((item) => enabled.has(item.key));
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

  private async buildAlbums(): Promise<HomeAlbumItem[]> {
    const albums = await this.prisma.album.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 4,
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
    const month = shanghaiParts(now).month;

    const users = await this.prisma.user.findMany({
      where: { deletedAt: null, status: 'active', birthdayVisible: true, birthday: { not: null } },
      take: 500,
    });
    const deptMap = new Map(
      (await this.prisma.department.findMany()).map((d) => [d.id, d.name]),
    );
    const birthdays = users
      .filter((u) => u.birthday && shanghaiParts(u.birthday).month === month)
      .sort((a, b) => shanghaiParts(a.birthday!).day - shanghaiParts(b.birthday!).day)
      .slice(0, 6)
      .map((u) => {
        const b = shanghaiParts(u.birthday!);
        return {
          user: { id: u.id, name: u.name, avatarUrl: u.avatarKey },
          dept: u.deptId ? deptMap.get(u.deptId) ?? '' : '',
          date: `${b.month} 月 ${b.day} 日`,
        };
      });

    const tagCounts = new Map<string, number>();
    const newsRows = await this.prisma.news.findMany({
      where: { status: 'published', deletedAt: null },
      select: { tags: true },
      take: 200,
    });
    for (const row of newsRows) {
      for (const tag of row.tags) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }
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
            icon: festival.icon ?? 'festival',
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
