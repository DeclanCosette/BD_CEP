import type { Permission, Role } from './permissions';
import type { Visibility } from './enums';

export interface Paginated<T> {
  items: T[];
  nextCursor: string | null;
  total?: number;
}

export interface PageQuery {
  cursor?: string;
  limit?: number;
}

export interface DepartmentSummary {
  id: string;
  name: string;
  parentId: string | null;
}

export interface UserSummary {
  id: string;
  name: string;
  deptId: string | null;
  deptName: string | null;
  title: string | null;
  avatarKey: string | null;
}

export interface SessionUser extends UserSummary {
  wecomUserId: string;
  employeeNo: string | null;
  role: Role;
  permissions: Permission[];
  hireDate: string | null;
  status: 'active' | 'disabled';
  birthdayVisible: boolean;
  deptScopeIds: string[];
}

// ---------- OpenAPI 对齐的认证结构（doc/openapi §auth） ----------

export interface ApiDept {
  id: string;
  name: string;
  path?: string | null;
}

export interface ApiUser {
  id: string;
  name: string;
  employeeNo?: string | null;
  dept?: ApiDept | null;
  title?: string | null;
  role: Role;
  status: 'active' | 'disabled';
  hireDate?: string | null;
  yearsOfService?: number | null;
  birthday?: string | null;
  avatarUrl?: string | null;
}

export interface ApiSession {
  id: string;
  issuedAt: string;
  expiresAt: string;
  current?: boolean;
  ipMasked?: string | null;
  uaSummary?: string | null;
  createdAt?: string;
  lastUsedAt?: string | null;
}

export interface AuthExchangeResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: ApiUser;
  session: ApiSession;
  redirectTo?: string;
}

export interface MeResponse {
  user: ApiUser;
  permissions: Permission[];
  permVersion: number;
  session: ApiSession;
}

export interface SessionList {
  items: ApiSession[];
  nextCursor?: string | null;
  total?: number;
}

export interface VisibilityScope {
  visibility: Visibility;
  departmentIds: string[];
}

export interface HomeConfigSection {
  key: string;
  visible: boolean;
}

export interface HomeConfig {
  notice?: string;
  ctaText?: string;
  ctaTarget?: string;
  askPlaceholder?: string;
  todayKeys?: string[];
  quickKeys?: string[];
  sections?: { main: HomeConfigSection[]; side: HomeConfigSection[] };
  version: number;
}

export interface HomeHero {
  greeting: string;
  dateLabel: string;
  weekdayLabel: string;
  festival:
    | { name: string; daysLeft: number; icon?: string; description?: string }
    | null;
  summary: { activityCount: number; openQuestionCount: number };
  stats: { weekNewPosts: number; upcomingActivities: number; totalQuestions: number };
}

export interface HomeTodayItem {
  key: string;
  icon: string;
  title: string;
  desc: string;
  coffeeCount: number | null;
}

export interface HomeQuickItem {
  key: string;
  icon: string;
  title: string;
  desc: string;
  badge: number | null;
}

export interface HomeFeedItem {
  type: 'news' | 'forum';
  id: string;
  title: string;
  excerpt: string;
  category?: string;
  author: { id: string; name: string; avatarUrl: string | null };
  publishedAt: string;
}

export interface HomePollItem {
  id: string;
  title: string;
  totalVotes: number;
  endAt: string | null;
  daysLeft: number;
}

export interface HomeAlbumItem {
  id: string;
  title: string;
  coverUrl: string | null;
  photoCount: number;
  eventDate: string;
}

export interface HomeSidebar {
  festival:
    | { id: string; name: string; date: string; daysLeft: number; icon: string; description: string }
    | null;
  birthdays: Array<{ user: { id: string; name: string; avatarUrl: string | null }; dept: string; date: string }>;
  topics: Array<{ tag: string; count: number }>;
  activities: Array<{ id: string; clubId: string; clubName: string; title: string; date: string; place: string }>;
  ceoMessage: { id: string; authorName: string; text: string; reply: string; repliedAt: string } | null;
}

/** 顶部直播通知条：有正在直播优先，其次即将开播的预告。 */
export interface HomeLiveNotice {
  kind: 'live' | 'upcoming';
  title: string;
  /** 直播：开始时间；预告：计划开播时间。ISO 字符串 */
  startAt: string | null;
  /** 预告距离开播的分钟数，直播为 null */
  startsInMinutes: number | null;
}

export interface HomeSummary {
  serverTime: string;
  notificationUnread: number;
  degraded: string[];
  config: HomeConfig;
  hero: HomeHero;
  /** 直播通知，无直播/预告时为 null（前端回退到 config.notice） */
  liveNotice?: HomeLiveNotice | null;
  today: HomeTodayItem[];
  quick: HomeQuickItem[];
  feed: HomeFeedItem[];
  polls: HomePollItem[];
  albums: HomeAlbumItem[];
  sidebar: HomeSidebar;
}
