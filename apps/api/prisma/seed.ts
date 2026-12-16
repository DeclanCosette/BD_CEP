/**
 * 开发种子数据：npm run seed -w @bd/api
 * 幂等：按唯一键 upsert，内容类数据仅在为空时插入。
 */
import { Prisma, PrismaClient } from '@prisma/client';
import { permissionsForRole, type Role } from '@bd/shared';
import { hashPassword } from '../src/modules/auth/password';

const prisma = new PrismaClient();

const DEPARTMENTS = [
  { name: '总办', sort: 1 },
  { name: '人力资源部', sort: 2 },
  { name: '市场部', sort: 3 },
  { name: '研发中心', sort: 4 },
  { name: '设计部', sort: 5 },
  { name: '客户成功部', sort: 6 },
];

const USERS: Array<{
  wecomUserId: string;
  username?: string;
  password?: string;
  employeeNo: string;
  name: string;
  dept: string;
  title: string;
  role: Role;
  birthday?: string;
  hireDate?: string;
}> = [
  { wecomUserId: 'lin.zhiwei', username: 'admin', password: 'admin123', employeeNo: 'BD0001', name: '管理员', dept: '总办', title: '平台管理员', role: 'admin', hireDate: '2020-03-02' },
  { wecomUserId: 'chen.yu', username: 'cy', password: '123456', employeeNo: 'BD0002', name: '陈屿', dept: '总办', title: '首席执行官', role: 'ceo', hireDate: '2019-06-18' },
  { wecomUserId: 'su.wan', username: 'sw', password: '123456', employeeNo: 'BD0011', name: '苏晚', dept: '人力资源部', title: '文化运营', role: 'reviewer', birthday: '1994-05-20', hireDate: '2021-04-12' },
  { wecomUserId: 'gu.qinghe', username: 'gqh', password: '123456', employeeNo: 'BD0021', name: '顾清和', dept: '市场部', title: '品牌经理', role: 'employee', birthday: '1992-09-08', hireDate: '2022-02-21' },
  { wecomUserId: 'xu.nian', username: 'xn', password: '123456', employeeNo: 'BD0022', name: '许念', dept: '研发中心', title: '前端工程师', role: 'employee', birthday: '1996-12-03', hireDate: '2023-07-10' },
  { wecomUserId: 'zhou.jing', username: 'zj', password: '123456', employeeNo: 'BD0023', name: '周景', dept: '研发中心', title: '后端工程师', role: 'employee', hireDate: '2022-11-01' },
  { wecomUserId: 'he.wanqing', username: 'hwq', password: '123456', employeeNo: 'BD0024', name: '何晚晴', dept: '设计部', title: '视觉设计师', role: 'employee', birthday: '1995-01-16', hireDate: '2023-03-06' },
  { wecomUserId: 'song.chi', username: 'sc', password: '123456', employeeNo: 'BD0025', name: '宋迟', dept: '客户成功部', title: '客户成功经理', role: 'employee', birthday: '1993-11-25', hireDate: '2021-09-13' },
];

const CARD_THEMES = [
  { code: 'professional', name: '专业', color: '#F6C445', deep: '#7A5A10', slogan: '专业是半岛的底色', en: 'PROFESSIONAL', sort: 1 },
  { code: 'innovation', name: '创新', color: '#1F5C8B', deep: '#0E3550', slogan: '把想法变成答案', en: 'INNOVATION', sort: 2 },
  { code: 'customer', name: '客户', color: '#F49BC0', deep: '#8A2E52', slogan: '以客户之心为心', en: 'CUSTOMER', sort: 3 },
  { code: 'collaboration', name: '协同', color: '#2FA36B', deep: '#135A38', slogan: '机构交流，拓展合作网络。', en: 'Institutional Exchange: Expanding Cooperation Networks', sort: 4 },
];

const GAME_QUESTIONS = [
  { stem: '半岛医疗的使命是什么？', options: ['让医疗更温暖', '让医疗更专业', '为客户创造价值', '让每个人更健康'], answerIndex: 0, explanation: '使命：让医疗更温暖。' },
  { stem: '提交论坛帖子后，通常需要经过什么流程？', options: ['直接发布', '运营审核后发布', 'CEO 审批', '无需任何流程'], answerIndex: 1, explanation: '论坛内容采用先审后发。' },
  { stem: '点赞卡送出后，收卡人如何兑现？', options: ['自动到账', '由运营统一发放', '到指定地点出示卡码核销', '联系 HR 领取'], answerIndex: 2, explanation: '凭卡码线下核销。' },
  { stem: '知识库文档的可见范围可以设置为什么？', options: ['仅自己', '全员或指定部门', '仅管理员', '仅本部门'], answerIndex: 1, explanation: '支持全员可见或按部门授权。' },
  { stem: '活动名额已满时，报名会进入哪里？', options: ['直接失败', '候选池', '候补队列', '自动扩容'], answerIndex: 2, explanation: '开启候补时进入候补队列。' },
];

const POINTS_RULES = [
  { eventType: 'forum_post_published', points: 5, dailyCap: 20 },
  { eventType: 'forum_comment_created', points: 2, dailyCap: 20 },
  { eventType: 'qa_answer', points: 3, dailyCap: 15 },
  { eventType: 'qa_answer_accepted', points: 10, dailyCap: 30 },
  { eventType: 'qa_question_created', points: 2, dailyCap: 10 },
  { eventType: 'card_sent', points: 2, dailyCap: 20 },
  { eventType: 'card_received', points: 2, dailyCap: 20 },
  { eventType: 'activity_attended', points: 3, dailyCap: 6 },
  { eventType: 'poll_vote_cast', points: 1, dailyCap: 5 },
  { eventType: 'game_completed', points: 0, dailyCap: 30 },
  { eventType: 'manual_adjustment', points: 0, dailyCap: null },
];

/**
 * 旧版种子规则值。仅当现有行仍等于旧种子值时自动纠正为新值，
 * 已被管理员改过的行保持不动。
 */
const LEGACY_POINTS_RULES: Record<
  string,
  { points: number; dailyCap: number | null } | undefined
> = {
  forum_post_published: { points: 10, dailyCap: 30 },
  forum_comment_created: { points: 2, dailyCap: 10 },
  qa_answer: { points: 5, dailyCap: 20 },
  qa_answer_accepted: { points: 20, dailyCap: null },
  qa_question_created: { points: 2, dailyCap: 10 },
  card_sent: { points: 5, dailyCap: 25 },
  card_received: { points: 3, dailyCap: null },
  activity_attended: { points: 15, dailyCap: 30 },
  poll_vote_cast: { points: 1, dailyCap: 5 },
  game_completed: { points: 10, dailyCap: 10 },
  manual_adjustment: { points: 0, dailyCap: null },
};

type SeedPointsEvent = { eventType: string; points: number };

/** 基础 9 笔流水，合计 30 分。 */
const SEED_POINTS_BASE: SeedPointsEvent[] = [
  { eventType: 'forum_post_published', points: 5 },
  { eventType: 'qa_answer_accepted', points: 10 },
  { eventType: 'forum_comment_created', points: 2 },
  { eventType: 'qa_answer', points: 3 },
  { eventType: 'activity_attended', points: 3 },
  { eventType: 'card_sent', points: 2 },
  { eventType: 'card_received', points: 2 },
  { eventType: 'qa_question_created', points: 2 },
  { eventType: 'poll_vote_cast', points: 1 },
];

/** 额外行为分：顾清和 +20（合计 50），许念 +15（合计 45）。 */
const SEED_POINTS_EXTRA: Record<string, SeedPointsEvent[] | undefined> = {
  'gu.qinghe': [
    { eventType: 'qa_answer_accepted', points: 10 },
    { eventType: 'forum_post_published', points: 5 },
    { eventType: 'forum_post_published', points: 5 },
  ],
  'xu.nian': [
    { eventType: 'qa_answer_accepted', points: 10 },
    { eventType: 'forum_post_published', points: 5 },
  ],
};

/** 7 位种子用户的闯关次数（每次 30 分）；宋迟 sc 保持 0 分。 */
const SEED_POINTS_USERS: Array<{ wecomUserId: string; games: number }> = [
  { wecomUserId: 'gu.qinghe', games: 9 },
  { wecomUserId: 'xu.nian', games: 8 },
  { wecomUserId: 'he.wanqing', games: 7 },
  { wecomUserId: 'zhou.jing', games: 6 },
  { wecomUserId: 'su.wan', games: 5 },
  { wecomUserId: 'chen.yu', games: 4 },
  { wecomUserId: 'lin.zhiwei', games: 2 },
];

const CARE_PACKAGES = [
  {
    id: 'pkg_dinner',
    name: '晚餐券',
    type: 'dinner',
    value: '25 元',
    timeWindow: '20:00-23:59',
    icon: '餐',
    description: '食堂或合作餐厅可用，加班打卡后领取，当日有效。',
  },
  {
    id: 'pkg_taxi',
    name: '打车券',
    type: 'taxi',
    value: '40 元',
    timeWindow: '22:00-23:59',
    icon: '车',
    description: '企业微信打车直接抵扣，不限终点，当日有效。',
  },
  {
    id: 'pkg_night_snack',
    name: '夜宵套餐',
    type: 'night_snack',
    value: '食堂自取',
    timeWindow: '23:00-23:59',
    icon: '夜',
    description: '热汤 + 主食，产线夜班可直接送到工位。',
  },
];

async function seedDepartments() {
  const map = new Map<string, string>();
  for (const d of DEPARTMENTS) {
    let row = await prisma.department.findFirst({ where: { name: d.name } });
    if (!row) row = await prisma.department.create({ data: { name: d.name, sort: d.sort } });
    map.set(d.name, row.id);
  }
  return map;
}

async function seedRoles() {
  for (const code of ['employee', 'reviewer', 'admin', 'ceo'] as Role[]) {
    await prisma.role.upsert({
      where: { code },
      update: { permissions: permissionsForRole(code) as unknown as object },
      create: { code, name: code, permissions: permissionsForRole(code) as unknown as object },
    });
  }
}

async function seedUsers(deptIds: Map<string, string>) {
  const map = new Map<string, string>();
  for (const u of USERS) {
    const row = await prisma.user.upsert({
      where: { wecomUserId: u.wecomUserId },
      update: {
        name: u.name,
        deptId: deptIds.get(u.dept) ?? null,
        title: u.title,
        role: u.role,
        birthday: u.birthday ? new Date(u.birthday) : null,
        hireDate: u.hireDate ? new Date(u.hireDate) : null,
        ...(u.username
          ? { username: u.username, passwordHash: hashPassword(u.password ?? '') }
          : {}),
      },
      create: {
        wecomUserId: u.wecomUserId,
        username: u.username ?? null,
        passwordHash: u.password ? hashPassword(u.password) : null,
        employeeNo: u.employeeNo,
        name: u.name,
        deptId: deptIds.get(u.dept) ?? null,
        title: u.title,
        role: u.role,
        birthday: u.birthday ? new Date(u.birthday) : null,
        hireDate: u.hireDate ? new Date(u.hireDate) : null,
      },
    });
    map.set(u.wecomUserId, row.id);
    await prisma.userPoints.upsert({
      where: { userId: row.id },
      update: {},
      create: { userId: row.id, total: 0 },
    });
  }
  return map;
}

async function seedSettings() {
  const settings: Array<{ key: string; value: unknown }> = [
    {
      key: 'ai.config',
      value: {
        starters: [
          '报销单据丢了怎么办',
          '年假可以跨年结转吗',
          '客户要检测报告找谁',
          '最近有什么活动可以报名',
        ],
      },
    },
    { key: 'home.block.ai.enabled', value: false },
    { key: 'news.push.enabled', value: false },
    {
      key: 'home.config',
      value: {
        version: 1,
        // 严格对齐原型：Hero 主按钮「新人闯关」+ AI 提问框，今日条三项，快捷入口 8 项
        ctaText: '新人闯关',
        ctaTarget: 'game',
        askPlaceholder: '问 AI 一句：年假可以跨年结转吗？',
        todayKeys: ['cards', 'care', 'honor'],
        quickKeys: ['news', 'forum', 'albums', 'videos', 'docs', 'qa', 'polls', 'ai'],
        // 无直播/预告时，顶部通知条回退到这条运营公告
        notice: '本周五 15:00 全员会直播 · 可在「视频直播」预约提醒',
      },
    },
    {
      key: 'community.manifest',
      value: {
        name: '桃花岛社区',
        company: '半岛医疗',
        slogan: '让医疗更温暖',
        footerNote: '半岛医疗文化交流平台',
      },
    },
  ];
  for (const s of settings) {
    await prisma.adminSetting.upsert({
      where: { key: s.key },
      update: {},
      create: { key: s.key, value: s.value as object },
    });
  }
}

async function seedCardThemes() {
  for (const t of CARD_THEMES) {
    await prisma.cardTheme.upsert({
      where: { code: t.code },
      update: { name: t.name, color: t.color, deep: t.deep, slogan: t.slogan, en: t.en, sort: t.sort },
      create: t,
    });
  }
}

async function seedPointsRules() {
  for (const rule of POINTS_RULES) {
    const existing = await prisma.pointsRule.findUnique({
      where: { eventType: rule.eventType },
    });
    if (!existing) {
      await prisma.pointsRule.create({ data: rule });
      continue;
    }

    const legacy = LEGACY_POINTS_RULES[rule.eventType];
    const untouched =
      legacy !== undefined &&
      existing.points === legacy.points &&
      existing.dailyCap === legacy.dailyCap;
    if (!untouched) continue;

    await prisma.pointsRule.update({
      where: { eventType: rule.eventType },
      data: { points: rule.points, dailyCap: rule.dailyCap },
    });
  }
}

/**
 * 种子积分流水：7 位用户近 90 天数据，合计 320/285/240/210/180/150/90；
 * sc 保持 0 分。eventId 稳定，重复执行不会重复写入。
 */
async function seedPointsLedger(users: Map<string, string>) {
  const now = new Date();
  const rows: Prisma.PointsLedgerCreateManyInput[] = [];

  for (const seed of SEED_POINTS_USERS) {
    const userId = users.get(seed.wecomUserId);
    if (!userId) continue;

    const events = [...SEED_POINTS_BASE, ...(SEED_POINTS_EXTRA[seed.wecomUserId] ?? [])];
    events.forEach((event, index) => {
      rows.push({
        userId,
        eventType: event.eventType,
        eventId: `seed:points:${seed.wecomUserId}:${index}`,
        points: event.points,
        ruleVersion: 1,
        meta: { seed: true },
        createdAt: new Date(now.getTime() - (3 + index * 2) * 86400000),
      });
    });

    for (let gameIndex = 0; gameIndex < seed.games; gameIndex += 1) {
      rows.push({
        userId,
        eventType: 'game_completed',
        eventId: `seed:points:${seed.wecomUserId}:${events.length + gameIndex}`,
        points: 30,
        ruleVersion: 1,
        meta: { seed: true },
        createdAt: new Date(now.getTime() - (25 + gameIndex * 3) * 86400000),
      });
    }
  }

  if (rows.length > 0) {
    await prisma.pointsLedger.createMany({ data: rows, skipDuplicates: true });
  }

  // 以账本合计回写 user_points，保证重复 seed 后余额与排行榜一致。
  for (const userId of users.values()) {
    const sum = await prisma.pointsLedger.aggregate({
      where: { userId },
      _sum: { points: true },
    });
    const total = sum._sum.points ?? 0;
    await prisma.userPoints.upsert({
      where: { userId },
      update: { total },
      create: { userId, total },
    });
  }
}

async function seedGameQuestions() {
  if ((await prisma.gameQuestion.count()) > 0) return;
  await prisma.gameQuestion.createMany({ data: GAME_QUESTIONS.map((q, i) => ({ ...q, sort: i + 1, options: q.options })) });
}

async function seedCarePackages() {
  if ((await prisma.carePackage.count()) > 0) return;
  await prisma.carePackage.createMany({ data: CARE_PACKAGES.map((p, i) => ({ ...p, sort: i + 1 })) });
}

async function seedContent(ids: { admin: string; reviewer: string; users: Map<string, string> }) {
  const now = new Date();

  if ((await prisma.news.count()) === 0) {
    const news = [
      {
        category: 'company',
        title: '桃花岛社区正式上线：把半岛的故事，写在一起',
        summary: '从今天起，新闻、相册、视频、知识与活动，都在一个地方相遇。',
        body: [
          { type: 'paragraph', text: '经过数月的筹备，桃花岛社区今天正式与大家见面。' },
          { type: 'paragraph', text: '这里不是又一个工作系统，而是一块属于半岛人的文化自留地：记录值得记住的时刻，也让彼此被看见。' },
          { type: 'heading', text: '岛上有什么' },
          { type: 'paragraph', text: '半岛要闻、光影相册、视频与直播、节日关怀、知识库，以及正在生长的论坛与问答。' },
        ],
        authorId: ids.reviewer,
        status: 'published',
        pinned: true,
        featured: true,
        publishedAt: now,
        tags: ['上线', '社区'],
        viewCount: 128,
      },
      {
        category: 'culture',
        title: '一封写给半岛人的信：我们为什么做桃花岛',
        summary: '技术让距离变短，文化让人心靠近。',
        body: [
          { type: 'paragraph', text: '我们相信，一家公司的温度，藏在那些没有被 KPI 记录的时刻里。' },
          { type: 'paragraph', text: '桃花岛想做的，是给这些时刻一个安放的位置。' },
        ],
        authorId: ids.admin,
        status: 'published',
        featured: true,
        publishedAt: new Date(now.getTime() - 86400000),
        tags: ['文化'],
        viewCount: 86,
      },
      {
        category: 'company',
        title: '十二月员工关怀计划：冬日里的一杯热饮',
        summary: '本月起，关怀中心新增冬日热饮与加班餐。',
        body: [{ type: 'paragraph', text: '详情请前往「关怀中心」查看并领取。' }],
        authorId: ids.reviewer,
        status: 'published',
        publishedAt: new Date(now.getTime() - 2 * 86400000),
        tags: ['关怀'],
        viewCount: 54,
      },
    ];
    for (const n of news) await prisma.news.create({ data: n });
  }

  if ((await prisma.album.count()) === 0) {
    const album = await prisma.album.create({
      data: {
        title: '2026 年度团建 · 山海之间',
        description: '把笑声留在海边，把彼此留在心里。',
        date: new Date('2026-10-18'),
        visibility: 'all',
        ownerId: ids.reviewer,
        photoCount: 3,
      },
    });
    await prisma.photo.createMany({
      data: [
        { albumId: album.id, caption: '出发前的合影', sort: 1 },
        { albumId: album.id, caption: '海边的傍晚', sort: 2 },
        { albumId: album.id, caption: '篝火旁的故事', sort: 3 },
      ],
    });
  }

  if ((await prisma.video.count()) === 0) {
    await prisma.video.create({
      data: {
        kind: 'recorded',
        title: '半岛年度回顾 · 2026',
        description: '这一年，我们一起走过的路。',
        status: 'published',
        publishedAt: now,
        duration: 186,
        viewers: 240,
      },
    });
    // 首页顶部通知条的数据源：24 小时内的直播预告
    await prisma.video.create({
      data: {
        kind: 'upcoming',
        title: '2026 年度总结会 · 全员直播',
        description: '回顾这一年，也聊聊明年的方向。',
        status: 'scheduled',
        publishedAt: now,
        startAt: new Date(now.getTime() + 6 * 60 * 60 * 1000),
        endAt: new Date(now.getTime() + 8 * 60 * 60 * 1000),
      },
    });
  }

  if ((await prisma.festival.count()) === 0) {
    await prisma.festival.create({
      data: {
        name: '元旦',
        icon: 'sunrise',
        date: new Date('2027-01-01'),
        description: '新的一年，愿你所行皆坦途，所愿皆成真。',
        gift: '新年福袋',
        status: 'active',
      },
    });
  }

  // 首页「最新动态」「大家在聊」「近期活动」「雷总在线」的数据源
  await seedCommunity(ids, now);

  if ((await prisma.doc.count()) === 0) {
    await prisma.doc.createMany({
      data: [
        {
          title: '新人入职指南',
          category: 'onboarding',
          summary: '入职第一周需要知道的一切。',
          body: [
            { type: 'heading', text: '欢迎加入半岛' },
            { type: 'paragraph', text: '请先完成账号激活，并阅读《半岛文化手册》。' },
            { type: 'list', items: ['领取工位与设备', '加入部门群', '完成新人闯关'] },
          ],
          authorId: ids.reviewer,
          visibility: 'all',
          status: 'published',
          publishedAt: now,
          viewCount: 312,
        },
        {
          title: '内容发布规范',
          category: 'operation',
          summary: '论坛、新闻与相册的发布与审核约定。',
          body: [{ type: 'paragraph', text: '所有对外可见内容均需经过审核，请勿发布敏感信息。' }],
          authorId: ids.admin,
          visibility: 'all',
          status: 'published',
          publishedAt: now,
          viewCount: 97,
        },
      ],
    });
  }

  if ((await prisma.club.count()) === 0) {
    const club = await prisma.club.create({
      data: {
        name: '半岛跑步俱乐部',
        icon: 'run',
        description: '每周三傍晚，一起跑过城市的灯。',
        ownerId: ids.admin,
        memberCount: 1,
      },
    });
    await prisma.clubMember.create({ data: { clubId: club.id, userId: ids.admin, role: 'owner' } });
    await prisma.activity.create({
      data: {
        clubId: club.id,
        title: '周三夜跑 · 滨江线',
        description: '集合点：公司一楼大堂。',
        startAt: new Date(now.getTime() + 3 * 86400000),
        endAt: new Date(now.getTime() + 3 * 86400000 + 5400000),
        place: '滨江绿道',
        quota: 20,
        status: 'published',
        createdBy: ids.admin,
        publishedAt: now,
        rsvpDeadlineAt: new Date(now.getTime() + 2 * 86400000),
      },
    });
  }

  if ((await prisma.poll.count()) === 0) {
    const poll = await prisma.poll.create({
      data: {
        title: '你更喜欢哪种团建形式？',
        description: '帮助我们把下一次相聚安排得更好。',
        multi: false,
        kind: 'poll',
        // 首页「正在投票」取 status=open 且未截止的数据
        status: 'open',
        endAt: new Date(now.getTime() + 7 * 86400000),
        authorId: ids.reviewer,
      },
    });
    await prisma.pollOption.createMany({
      data: [
        { pollId: poll.id, text: '户外运动', sort: 1 },
        { pollId: poll.id, text: '手作体验', sort: 2 },
        { pollId: poll.id, text: 'City Walk', sort: 3 },
        { pollId: poll.id, text: '主题聚餐', sort: 4 },
      ],
    });
  }

  if ((await prisma.honorPeriod.count()) === 0) {
    const period = await prisma.honorPeriod.create({
      data: {
        code: 'q4_2026',
        label: '2026 Q4',
        title: '季度之星 · 评选中',
        deadline: new Date(now.getTime() + 14 * 86400000),
        status: 'open',
        rules: '每人一票，可在截止前改投；候选人不能给自己投票。',
      },
    });
    const candidates = [
      { wecomUserId: 'gu.qinghe', reason: '把品牌活动做成了一次次有温度的内部沟通，季度传播项目全部按时高质量落地。' },
      { wecomUserId: 'xu.nian', reason: '主导前端组件库重构，让三个业务模块的开发效率明显提升，并主动补全了无障碍适配。' },
      { wecomUserId: 'he.wanqing', reason: '用一组系列视觉重新梳理了社区的内容气质，几乎每个重要节点都能看到她的细致打磨。' },
    ];
    for (const c of candidates) {
      const userId = ids.users.get(c.wecomUserId);
      if (!userId) continue;
      await prisma.honorCandidate.create({
        data: { periodId: period.id, userId, reason: c.reason, status: 'active' },
      });
    }
  }
}

/** 首页右侧与主栏的数据源：论坛帖、问答、年陈事件、CEO 留言。 */
async function seedCommunity(
  ids: { admin: string; reviewer: string; users: Map<string, string> },
  now: Date,
) {
  const gqh = ids.users.get('gu.qinghe')!;
  const zj = ids.users.get('zhou.jing')!;
  const cy = ids.users.get('chen.yu')!;

  {
    const posts = [
      {
        board: 'chat',
        title: '食堂二楼新窗口的牛肉面，几点去不用排队？',
        body: '连着三天 12:10 去都排到楼梯口了，有没有摸清规律的同事？',
        tags: ['食堂', '生活'],
        publishedAt: new Date(now.getTime() - 1 * 86400000),
      },
      {
        board: 'share',
        title: '把客户拜访记录整理成了模板，需要的自取',
        body: '把这一年跑客户时反复用到的字段抽出来做成一页纸，填完直接能发给主管。',
        tags: ['工作方法', '客户'],
        publishedAt: new Date(now.getTime() - 2 * 86400000),
      },
      {
        board: 'activity',
        title: '周末想组织一次骑行，有没有人一起？',
        body: '从公司出发沿江骑到二桥，来回大概 30 公里，节奏不快，新人也跟得上。',
        tags: ['运动', '活动'],
        publishedAt: new Date(now.getTime() - 3 * 86400000),
      },
    ];
    for (const [index, post] of posts.entries()) {
      // 按标题幂等：库里已有同名帖则跳过，避免覆盖真实数据
      const exists = await prisma.forumPost.findFirst({ where: { title: post.title } });
      if (exists) continue;
      await prisma.forumPost.create({
        data: {
          ...post,
          authorId: index === 0 ? gqh : index === 1 ? ids.reviewer : zj,
          status: 'published',
          reviewedAt: post.publishedAt,
          reviewerId: ids.reviewer,
        },
      });
    }
  }

  {
    const questions = [
      {
        title: '年假可以跨年结转吗？',
        body: '今年的年假还剩 3 天，年底没休完的话会清零还是有结转规则？',
        tags: ['制度', '年假'],
      },
      {
        title: '客户要检测报告，应该找哪个部门出？',
        body: '客户临时要一份产品的检测报告，走什么流程最快？',
        tags: ['客户', '流程'],
      },
    ];
    for (const [index, q] of questions.entries()) {
      const exists = await prisma.question.findFirst({ where: { title: q.title } });
      if (exists) continue;
      await prisma.question.create({
        data: {
          ...q,
          authorId: index === 0 ? gqh : zj,
          status: 'published',
          solved: false,
        },
      });
    }
  }

  if ((await prisma.anniversaryEvent.count()) === 0) {
    // 今天的年陈事件：今日条「入司 N 年」的数据源
    const hireYear = 2022;
    await prisma.anniversaryEvent.create({
      data: {
        userId: gqh,
        year: now.getFullYear() - hireYear,
        date: new Date(now.getFullYear(), now.getMonth(), now.getDate()),
        quote: '四年里，你把半岛的故事讲给很多人听。',
        status: 'active',
      },
    });
  }

  if ((await prisma.ceoMessage.count()) === 0) {
    const message = await prisma.ceoMessage.create({
      data: {
        authorId: gqh,
        dept: '市场部',
        body: '想替夜班处理紧急工单的同事说一句：谢谢。',
        status: 'published',
        pinned: true,
        repliedAt: now,
      },
    });
    await prisma.ceoReply.create({
      data: {
        messageId: message.id,
        authorId: cy,
        body: '看到了。这个月的特别贡献奖给他们，另外夜班餐补从这个月起翻倍。',
      },
    });
  }
}

async function main() {
  console.log('Seeding 桃花岛社区 …');
  const deptIds = await seedDepartments();
  await seedRoles();
  const users = await seedUsers(deptIds);
  await seedSettings();
  await seedCardThemes();
  await seedPointsRules();
  await seedPointsLedger(users);
  await seedGameQuestions();
  await seedCarePackages();
  await seedContent({
    admin: users.get('lin.zhiwei')!,
    reviewer: users.get('su.wan')!,
    users,
  });
  console.log('Seed done. 本地管理员 admin / admin123；开发身份 wecomUserId: lin.zhiwei / su.wan / gu.qinghe / chen.yu');
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
