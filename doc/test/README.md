# 测试用例文档（doc/test）

本目录按模块存放**可逐条照做的手工测试用例**，并标注对应的自动化测试文件。

> 需求与接口契约以 `doc/modules/*.md` 为准；本目录只写「怎么测、期望什么」。
> 历史背景：`doc/home/test-plan.md` 是首页的深度测试计划（部分口径已过时），实际执行以本目录为准。

## 1. 文档结构

| 文件 | 模块 | 主要路由 |
|---|---|---|
| [home.md](home.md) | 首页 | `/home` |
| [news.md](news.md) | 新闻动态 | `/news`、`/news/:id` |
| [albums.md](albums.md) | 相册 | `/albums`、`/albums/:id` |
| [videos.md](videos.md) | 视频与直播 | `/videos` |
| [festival.md](festival.md) | 节日关怀 | `/festival` |
| [forum.md](forum.md) | 员工论坛 | `/forum`、`/forum/:id` |
| [kbars.md](kbars.md) | 社群 K 吧 / 雷总在线 | `/kbars`、`/kbars/:id`、`/ceo` |
| [qa.md](qa.md) | 不懂就问 | `/qa`、`/qa/:id` |
| [docs.md](docs.md) | 知识库 | `/docs`、`/docs/:id` |
| [clubs.md](clubs.md) | 活动与俱乐部 | `/clubs`、`/clubs/:id` |
| [polls.md](polls.md) | 投票与问卷 | `/polls`、`/polls/:id` |
| [admin.md](admin.md) | 管理后台（含内容审核） | `/admin/:tab` |
| [cards.md](cards.md) | 点赞卡 | `/cards` |
| [care.md](care.md) | 关怀中心（含生日祝福接口） | `/care` |
| [honor.md](honor.md) | 荣誉榜 | `/honor` |
| [ai.md](ai.md) | AI 咨询解答 | `/ai` |
| [auth.md](auth.md) | 登录与权限 | `/login` |
| [search.md](search.md) | 搜索 | `/search?q=` |
| [notifications.md](notifications.md) | 通知 | `/notifications` |
| [points.md](points.md) | 积分与排行榜 | `/points` |
| [resources.md](resources.md) | 资源交换 | `/resources` |
| [game.md](game.md) | 新员工闯关 | `/game` |
| [apps.md](apps.md) | 应用中心 | `/apps` |

## 2. 环境与启动

```powershell
# 远程/本机开发环境（Windows 便携版 PostgreSQL）
& C:\project\_tools\pg16\pgsql\bin\pg_ctl.exe -D C:\project\_tools\pgdata -l C:\project\_tools\pg.log -o "-p 5432" start
# API：http://localhost:3000/api/v1
# Web：http://localhost:5173
```

- API 基址：`http://localhost:3000/api/v1`
- Web 基址：`http://localhost:5173`
- 数据库：PostgreSQL 16，库 `bd_culture`（`bd / bd`）
- 本地开发登录：`/login` 页面底部「本地开发登录」，输入下表的账号/密码；也可直接调用 `POST /api/v1/auth/dev-login`，body `{ "username": "...", "password": "..." }` 或 `{ "wecomUserId": "..." }`。

### 种子账号（8 个，均来自 `apps/api/prisma/seed.ts`）

| 姓名 | 登录名 | 密码 | wecomUserId | 角色 | 说明 |
|---|---|---|---|---|---|
| 管理员 | `admin` | `admin123` | `lin.zhiwei` | admin | 全部后台权限 |
| 陈屿 | `cy` | `123456` | `chen.yu` | ceo | 与审核员权限对齐（后台概览/内容审核/审计只读；可创建/上传相册，仅管理自己创建的），另可回复/修改/隐藏「雷总在线」留言 |
| 苏晚 | `sw` | `123456` | `su.wan` | reviewer | 审核员；可进后台概览/内容审核/审计只读；可创建/上传相册（仅管理自己创建的） |
| 顾清和 | `gqh` | `123456` | `gu.qinghe` | employee | 普通员工；相册只读 |
| 许念 | `xn` | `123456` | `xu.nian` | employee | 生日 12-03（本月寿星数据源） |
| 周景 | `zj` | `123456` | `zhou.jing` | employee | — |
| 何晚晴 | `hwq` | `123456` | `he.wanqing` | employee | — |
| 宋迟 | `sc` | `123456` | `song.chi` | employee | — |

> 种子相册「2026 年度团建 · 山海之间」的 owner 是苏晚（reviewer）。

## 3. 用例编写约定

### 用例 ID

`<MODULE>-TC-<两位序号>`，模块前缀：

`HOME`、`NEWS`、`ALBUM`、`VIDEO`、`FEST`、`FORUM`、`KBAR`、`QA`、`DOC`、`CLUB`、`POLL`、`ADMIN`、`CARD`、`CARE`、`HONOR`、`AI`、`AUTH`、`SEARCH`、`NOTIFY`、`POINTS`、`RES`、`GAME`、`APP`

### 用例表字段

| 列 | 说明 |
|---|---|
| 用例 ID | 如 `HOME-TC-01` |
| 优先级 | P0（核心/权限/最近改动）、P1（重要边界/降级）、P2（低频/兼容） |
| 类型 | 正向 / 负向 / 权限 / 边界 / 并发 / 空态 / 视觉 / 接口 |
| 关联需求/权限 | 需求编号（如 `R-02`）或权限码（如 `albums.create`） |
| 前置条件 | 登录角色、种子数据、需自建的数据 |
| 操作步骤 | 编号步骤，写到可直接照做：URL、点击元素文案、输入值、接口路径与请求体 |
| 预期结果 | 页面可见文案/跳转地址/接口状态码与关键字段/审计或数据变化 |
| 自动化 | `手工` 或对应 spec 路径（如 `tests/api/albums-permissions.test.ts`） |

### 手工执行规则

1. 用例相互独立；涉及写数据的用例在最后一步清理（或用独立测试数据），不要污染种子数据。
2. 测试数据使用种子账号与自建数据，不写入真实员工信息。
3. 一条用例失败时记录：环境、账号、实际结果、截图/响应体。

## 4. 自动化测试

### 目录

```
tests/
  helpers/accounts.ts   # 种子账号表
  helpers/api.ts        # API 请求 / 登录 / JWT 解析助手
  unit/                 # Vitest 单元测试（纯逻辑）
  api/                  # Vitest 接口测试（需 API 运行在 localhost:3000）
  e2e/                  # Playwright 端到端测试（需 API + Web 运行，使用系统 Edge）
```

### 运行

```bash
npm install                # 首次
npm run test:unit          # 单元测试
npm run test:api           # 接口测试（需 API 已启动 + 种子数据）
npm run test:e2e           # E2E（需 API:3000 + Web:5173 已启动；Playwright 使用系统 Edge）
npm test                   # test:unit + test:api
```

- `API_BASE` 可覆盖接口基址（默认 `http://localhost:3000/api/v1`）。
- `E2E_BASE_URL` 可覆盖 Web 基址（默认 `http://localhost:5173`）。
- 报告输出：`test-results/junit.xml`、`playwright-report/`（已加入 `.gitignore`）。

### 当前自动化覆盖

| 文件 | 覆盖内容 |
|---|---|
| `tests/unit/permissions.test.ts` | 四角色权限码矩阵（含相册创建/上传/删除） |
| `tests/unit/home-routes.test.ts` | 首页快捷入口 / 今日条 / CTA 路由映射（默认「新人闯关」→ `/game`、生日项 → `/care`） |
| `tests/unit/password.test.ts` | 密码 scrypt 哈希与校验 |
| `tests/api/auth-permissions.test.ts` | 8 个账号登录、错误密码、JWT 角色权限 |
| `tests/api/home.test.ts` | 首页聚合字段、原型 CTA 配置、今日条三项顺序、正在投票、快捷入口 8 项、降级标记 |
| `tests/api/albums-permissions.test.ts` | 相册创建权限矩阵、owner 管理、admin 删除、员工只读 |
| `tests/api/birthday-wishes.test.ts` | 生日祝福列表/创建/删除与非法目标校验 |
| `tests/api/forum-admin.test.ts` | 论坛列表、管理后台审核队列权限与审核汇总 |
| `tests/api/content-browse.test.ts` | 新闻/知识库/搜索/节日/视频/相册列表只读接口 |
| `tests/api/videos-live.test.ts` | 直播发布、开播票据、结束权限与同记录转回放 |
| `tests/api/smoke-endpoints.test.ts` | 30 个代表性命中 GET 端点冒烟（对应 `scripts/smoke-all.ps1`） |
| `tests/e2e/login.spec.ts` | 账号密码登录、错误密码提示、登出 |
| `tests/e2e/home.spec.ts` | 首页原型布局（通知条/Hero/今日条/主栏三段/侧栏五卡）、新人闯关 → 游戏、AI 提问框、本周寿星祝福弹窗 |
| `tests/e2e/albums.spec.ts` | 员工只读、reviewer/CEO/admin 可见新建/上传入口 |
| `tests/e2e/forum-admin.spec.ts` | 论坛空态无「发第一帖」、管理后台内容审核页签内嵌与切换 |

> 注：自动化测试需要本地 API/Web 服务与种子数据运行中；测试写操作会自动清理自建数据。

## 5. 最近一次执行结果（2026-12-16）

- `npm run test:unit`：3 个文件，28 个用例全部通过
- `npm run test:api`：8 个文件，75 个用例全部通过（含 `videos-live` 1 条）
- `npm run typecheck` / `npm run build`：通过
- `npm run test:e2e`：本次直播变更未重跑（上次记录 12 个用例通过）
- 手工用例文档：23 个模块，共 414 条用例（P0/P1/P2 分级，均可在本地按步骤执行）
