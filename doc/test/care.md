# 关怀中心与生日祝福手工测试用例（`/care`）

## 元信息

| 项 | 内容 |
|---|---|
| 对应模块文档 | [`doc/modules/14-关怀中心.md`](../modules/14-关怀中心.md) v0.3（§1.5 按原型重建口径；§5.1/§5.4/§5.11—5.13；§7.3/§7.4） |
| 页面路由 | `/care`（纯原型结构：页头 + Hero + 双栏主列/右栏）；首页 `/home` 侧栏「本月寿星」按钮「送一句祝福」打开生日祝福弹窗 |
| 前端实现 | `apps/web/src/features/care/`（`CarePage.vue`、`CarePackageCard.vue`、`api.ts`）；`apps/web/src/features/home/components/BirthdayBlessingModal.vue`、`HomeSidebar.vue` |
| 后端实现 | `apps/api/src/modules/care/`（`GET /care/overview`、`/care/anniversary/:id`、`POST /care/anniversary/:id/wishes`、`/coffee`、`DELETE /care/wishes/:id`（页面无入口）、`/care/packages`、`/claim`、`/care/birthday-wishes/:userId`、`/admin/care/*`（后端保留）） |
| 测试账号 | 见 [`doc/test/README.md`](README.md) §2：`admin/admin123`（admin，`care.manage`）；`gqh/123456`、`xn/123456`、`zj/123456`、`sc/123456`（employee）；`sw/123456`（reviewer）；其余 `cy/hwq` 密码 `123456` |
| 环境 | API `http://localhost:3000/api/v1`；Web `http://localhost:5173`；登录 `/login` 或 `POST /api/v1/auth/dev-login`（`{ "username": "...", "password": "..." }` 或 `{ "wecomUserId": "..." }`） |
| 关键种子数据 | 种子关怀包已修正为 `pkg_dinner`（晚餐券 / 25 元 / 20:00–23:59 / 图标「餐」/ 说明「食堂或合作餐厅可用，加班打卡后领取，当日有效。」）、`pkg_taxi`（打车券 / 40 元 / 22:00–23:59 / 「车」/ 说明「企业微信打车直接抵扣，不限终点，当日有效。」）、`pkg_night_snack`（夜宵套餐 / 食堂自取 / 23:00–23:59 / 「夜」/ 说明「热汤 + 主食，产线夜班可直接送到工位。」）；所有在职且有 `hireDate` 的用户会出现在年陈墙，`overview.hero.hireDate` 与 `anniversary.event.hireDate` 对所有登录员工返回完整日期；「本月入司纪念」按 `hireDate` 月份匹配；当前登录用户 `gqh` 的种子年陈事件仅保证种子执行当日有 Hero，其他日期由 `overview` 惰性补建当日入职周年事件 |
| 约定 | 当前上海日期以测试执行日为准；写操作清理见文末 |

## 用例表

| 用例 ID | 优先级 | 类型 | 关联需求/权限 | 前置条件 | 操作步骤 | 预期结果 | 自动化 |
|---|---|---|---|---|---|---|---|
| CARE-TC-01 | P0 | 正向/原型结构/接口 | R-09；`care.read` | 以 `gqh` 登录；种子库存在三张合法关怀包 | 1) 打开 `http://localhost:5173/care`；2) 观察页头、Hero、主列与右栏；3) 打开 Network 查看 `GET /api/v1/care/overview` | 页头标题「关怀中心」、说明「入司日、年陈、加班。关怀不是一句口号，是具体的那一天、那一杯咖啡。」，**无「新建礼包」「刷新」按钮**；页面无「今日关怀」、无任何 Tab（无「关怀礼包 / 我的领取记录 / 礼包管理」）；Hero 按原型展示（`入司纪念日 · 全员可见`、`{姓名}，入司 {N} 年`、中文双引号衬线引言、部门 · 职位 · {入职日期} 入职（完整日期，全员可见）、右侧 64px 头像/年限/`{hireYear} 年加入`、主按钮「打开祝福弹窗」、ghost 按钮「送一杯咖啡 N」，N = 已送出数量 `coffeeCount`，无档位徽章）；主列依次「今日祝福」「年陈墙」「加班关怀」；右栏宽 316px、依次「{月} 月入司纪念」「年陈礼（示例）」「最近的领取」；「今天的祝福」「年陈墙」外层、「加班关怀」三张礼包卡与右栏三张卡均为白卡（`--card #FFFFFF`、`--line` 边框、radius 14、padding 20），年陈墙人员卡背景 `--bg #FAF6F0`、内容竖向居中、网格 `minmax(112px,1fr)`，档位 Chip 不带人数，徽章白底 + 档位色描边；`overview` 返回 `hero` 含 `eventId / hireDate / hireYear / coffeeCount / sentByMe`，`wall` 基于全员 `hireDate`，`packages.items` 含 `icon / description`，`sidebar.recentClaims` 仅本人 | 手工 |
| CARE-TC-02 | P0 | 正向/今日祝福 | `care.read`、`care.wish.create` | 以 `zj`（非主角）登录；当日有 Hero 事件（可在本日有入职周年员工时执行；种子执行当日为 `gqh`） | 1) 打开 `/care`，在主列「今日祝福」输入「谢谢你在开放日讲的那些「人话」。」；2) 点击「发布祝福」；3) 观察列表与计数；4) 以 `admin` 登录，确认列表同样没有删除按钮；5) 用 `zj` token 调用 `POST /api/v1/care/anniversary/<eventId>/wishes` `{ "text": "重复内容" }` 一次再重复一次 | 输入框 placeholder「写一句给 {主角姓名} 的话…」、`maxlength=100`；底部「以 周景 的身份发布 · 全员可见」与按钮「发布祝福」；提交发出 `POST /api/v1/care/anniversary/<eventId>/wishes`（带 `Idempotency-Key`），返回 201，Toast 成功、列表新增一条（头像、姓名「周景」、日期、正文），计数 +1；页面与弹窗均**不渲染删除按钮**；第 5 步重复同文返回 409 `CARE_WISH_DUPLICATE`；只读开关开启时输入区替换为「祝福墙暂时只读，仍可查看大家的祝福。」 | 手工 |
| CARE-TC-03 | P0 | 正向/年陈墙 | `care.read` | 以 `gqh` 登录；种子在职员工含 `hireDate` | 1) 打开 `/care`，观察「年陈墙」Chip 与人员卡；2) 依次点击「新芽 1 年」「成长 3 年」「同行 5 年」「十年 10 年」「全部」；3) 刷新页面并打开 Network 观察 `GET /api/v1/care/overview?tier=...` | 档位 Chip 为「全部 / 新芽 1 年 / 成长 3 年 / 同行 5 年 / 十年 10 年」，**Chip 不带人数**；人员卡显示头像、姓名、部门、徽章「{档位} · {年限} 年」，卡片背景 `--bg #FAF6F0`、内容竖向居中、网格 `minmax(112px,1fr)`，徽章为白底 + 档位色描边（非浅色填充）；卡片按年限倒序；所有在职且有 `hireDate` 的用户（含本人与同事）出现在对应档位；空档显示「这个年陈段还没有人」；切换档位发出 `overview?tier=...` 并更新墙；卡片不显示完整入职日期（只显示部门 + 档位徽章）；超过 20 条时出现「加载更多」 | 手工 |
| CARE-TC-04 | P0 | 正向/入司日弹窗/祝福/咖啡 | `care.read`、`care.wish.create`、`care.coffee.send` | 以 `zj` 登录；当日有 Hero 且主角不是 `zj` | 1) 点击 Hero「打开祝福弹窗」；2) 观察弹窗头部、祝福 top3、输入与按钮；3) 在弹窗输入「第六年快乐，谢谢你一直带着大家。」并点击「送出」；4) 观察弹窗与页面列表；5) 点击弹窗「送一杯咖啡 · N」并在确认弹窗确认；6) 再次打开 Hero/弹窗观察按钮状态；7) 用 `zj` token 再次调用 `POST /api/v1/care/anniversary/<id>/coffee` | 打开弹窗发出 `GET /api/v1/care/anniversary/<eventId>`；弹窗宽 452px、无白色标题栏、右上角圆形关闭按钮、顶部整块渐变；头部「ANNIVERSARY · 入司纪念日」、64px 头像、标题「{姓名}，第 {N} 年」、部门 · 职位 · {入职日期} 加入半岛（完整日期，全员可见）、中文双引号引言；下方 top3 祝福为朴素行（姓名 + 正文，无卡片容器）、输入框「写一句祝福，会出现在这里…」+「送出」、两个等宽按钮「送一杯咖啡 · {coffeeCount}」「去关怀中心」、footer「全公司可见 · 祝福与咖啡都会记在 TA 的年陈档案里」；发布祝福成功并刷新列表；送咖啡先弹确认框（不可撤回提示），确认后返回 201、Toast「咖啡券已送出」，Hero 与弹窗按钮变「已送咖啡」且禁用，N（= 已送出数量 `coffeeCount`）增加 1；主角本人查看时不可送（按钮禁用），额度用尽显示「已送完」并禁用；第 7 步返回 409 `CARE_COFFEE_ALREADY_SENT` | 手工 |
| CARE-TC-05 | P0 | 正向/加班关怀/领取 | `care.read`、`care.package.claim` | 以 `gqh` 登录；种子三张关怀包；当前时间在某包时间窗内（否则通过 API 调整时间窗或选择当前可领包） | 1) 打开 `/care`，观察「加班关怀」区块标题/统计/三张卡；2) 点击可领包的「领取」；3) 观察卡片、统计与提示行；4) 切换到另一张未到时间或不可用的包观察按钮状态；5) 重复调用同一包领取接口 | 区块标题「加班关怀」，右侧「{月} 已发放 晚餐 N · 打车 N · 夜宵 N」；三张关怀包卡为白卡（`--card #FFFFFF`、`--line` 边框、radius 14、padding 20）并内容居中：42px 米色圆形图标（餐/车/夜）、名称「晚餐券 / 打车券 / 夜宵套餐」、面值与开始时间「25 元 · 20:00 后」（打车「40 元 · 22:00 后」、夜宵「食堂自取 · 23:00 后」）、原型原文说明（晚餐「食堂或合作餐厅可用，加班打卡后领取，当日有效。」、打车「企业微信打车直接抵扣，不限终点，当日有效。」、夜宵「热汤 + 主食，产线夜班可直接送到工位。」），无额外状态胶囊；可领取按钮为 soft 样式「领取」，已领取按钮为 ghost 样式「今日已领取」且禁用；底部为米色圆角提示条带时钟图标，文案「关怀包以当日加班打卡为准，未打卡不计入；调休申请仍在 OA 办理。」；领取发出 `POST /api/v1/care/packages/<id>/claim`，返回 201，Toast「已领取「{礼包名}」」，按钮变「今日已领取」且禁用，统计对应类型 +1；未到时间/不可用显示对应原因且按钮禁用（不增加状态胶囊）；重复领取返回 409 `CARE_PACKAGE_ALREADY_CLAIMED` | 手工 |
| CARE-TC-06 | P1 | 正向/右栏 | `care.read` | 以 `gqh` 登录；已有一条本人领取记录 | 1) 打开 `/care` 观察右栏三张卡；2) 展开「{月} 月入司纪念」；3) 观察「年陈礼（示例）」；4) 观察「最近的领取」 | 右栏宽 316px、三张卡纵向间距 14px，均为白卡（`--card #FFFFFF`、`--line` 边框、radius 14、padding 20）；本月入司纪念列出当月入职周年的在职员工（小头像、姓名、`{日} 日 · {年限} 年`，按日升序），当前 Hero 主角行以浅主色（`--accent-soft`）高亮；年陈礼四档文案为 1 年「新芽徽章 + 手写卡」、3 年「定制马克杯 + 徽章」、5 年「额外 1 天年陈假 + 礼物」、10 年「十年纪念金 + 家庭日」，脚注「具体方案以 HR 公布为准。」；最近的领取只显示当前登录用户最近 5 条（不出现其他同事的领取记录），行结构为本人小头像 + 礼包名 + 日期 | 手工 |
| CARE-TC-07 | P0 | 权限/负向/入职日期公开 | `care.read`、`care.manage` | 以 `zj` 登录；以 `admin` 登录；当日有 Hero 事件且 `eventId` 已知 | 1) `zj` 打开 `/care`，观察 Hero 元信息、入司日弹窗与年陈墙人员卡（均为他人员工）；2) 调用 `GET /api/v1/care/overview` 检查 `hero.hireDate` 与 `hero.hireYear`，并调用 `GET /api/v1/care/anniversary/<eventId>` 检查 `event.hireDate`；3) 以 `admin` 调用同接口对照 `hireDate`；4) `zj` 调用 `GET /api/v1/admin/care/packages` 与 `POST /api/v1/admin/care/packages`；5) `admin` 调用 `GET/POST /api/v1/admin/care/packages`（新增一个测试包后清理）；6) 打开 `/care` 页头确认无管理入口 | `zj` 的 Hero 元信息显示「部门 · 职位 · {M 月 D 日} 入职」（如「2 月 21 日 入职」，完整月日，不带年份），入司日弹窗显示「部门 · 职位 · {M 月 D 日} 加入半岛」；`overview.hero.hireDate` 与 `anniversary.event.hireDate` 对所有登录员工均返回完整日期（`YYYY-MM-DD`，非 `null`、非仅年份），`hireYear` 为数字；`admin` 返回与 `zj` 一致，日期不再按角色/本人脱敏；年陈墙人员卡仍只显示部门 + 档位徽章（白底 + 档位色描边），不显示入职日期；`zj` 调用管理接口返回 403 `FORBIDDEN_ROLE`；`admin` 管理接口可用（后端保留），但 `/care` 页面不提供「新建礼包 / 编辑礼包 / 停用」入口 | 手工 |
| CARE-TC-08 | P1 | 负向/边界/祝福校验 | `care.wish.create` | 以 `zj` 登录；当日有 Hero；`eventId` 已知 | 1) 提交空串、纯空格、101 字、含链接、含手机号、4 段文本；2) 10 秒内重复提交相同文本；3) 同一事件当日第 4 条不同文本；4) 只读开关 `PATCH /api/v1/admin/care/config` 后提交 | 空串/纯空格/101 字/链接/手机号/4 段均返回 422 `VALIDATION_FAILED`（具体 message 同后端校验）；重复同文 409 `CARE_WISH_DUPLICATE`；第 4 条 429 `CARE_WISH_LIMIT_EXCEEDED`；只读时 403 `CARE_WISH_WALL_READONLY`，页面输入区显示只读提示；测试结束恢复配置并清理测试祝福（DELETE 接口保留可用） | 手工 |
| CARE-TC-09 | P1 | 边界/事件惰性补建 | `care.read` | 允许测试 SQL；有一个测试账号或员工，其 `hire_date` 的月日不在今天且已有事件可清理 | 1) 执行 SQL 将某在职测试员工 `hire_date` 改为当天月日（保留年份，如 `2021-12-16`）；2) 删除该员工当天可能存在的 `anniversary_events` 行；3) 调用 `GET /api/v1/care/overview` 两次；4) 查询 `anniversary_events` 中该员工当天记录数；5) 恢复原 `hire_date` 并清理测试事件 | 第 3 步两次请求均 200；第 4 步当天仅 1 条事件，`year = 当前年 - 入职年`，`status` 为可见状态；重复请求不重复生成（唯一约束兜底）；若该员工为当天主角，Hero/今日祝福/弹窗可正常使用该事件；2 月 29 日入职者在非闰年 2 月 28 日可生成 | 手工 |
| CARE-TC-10 | P1 | 正向/生日祝福（首页弹窗） | `care.read`、`care.wish.create` | 以 `zj` 登录；当前为 2026 年 12 月；许念 `birthdayVisible=true`、生日 12-03 | 1) 打开 `/home` 找到「本月寿星」；2) 点击「送一句祝福」；3) 在弹窗选择许念并输入「生日快乐，愿新的一岁所愿皆成真。」；4) 点击「送出祝福」；5) 刷新首页重新打开弹窗 | 首页侧栏显示许念与「研发中心 · 12 月 3 日」；弹窗标题「生日祝福」，顶部寿星选择含许念；`GET /care/birthday-wishes/<许念id>` 200；提交 `POST /care/birthday-wishes/<许念id>` 返回 201、`eventId: "birthday:<许念id>:2026-12"`；Toast「祝福已送达」，列表新增且刷新后仍在；无 `care.wish.create` 不显示输入框；删除接口保留可用（页面按设计另有删除按钮可验证） | 手工 |
| CARE-TC-11 | P1 | 正向/权限/管理端保留能力 | `care.manage` | 以 `admin` 登录；以 `gqh` 登录对照 | 1) `admin` 调用 `GET /api/v1/admin/care/config`；2) `admin` 调用 `PATCH /api/v1/admin/care/config` 修改 `wishWallReadOnly` 再恢复；3) `admin` 调用 `GET /api/v1/admin/care/anniversaries` 与 `GET /api/v1/admin/care/claims`；4) `gqh` 调用上述管理接口 | 第 1 步 200；第 2 步 200 且 `/care` 刷新后祝福区按开关切换只读/可写；第 3 步 200 返回年陈/领取记录数据；第 4 步全部 403 `FORBIDDEN_ROLE`；`/care` 页面无管理按钮 | 手工 |
| CARE-TC-12 | P1 | 视觉/响应式/可访问性 | R-15；`care.read` | 以 `gqh` 登录；存在 Hero（或空态）与关怀包 | 1) 视口 1440×900 打开 `/care`；2) 改为 1024×768；3) 改为 390×844；4) 390 宽下横向滚动；5) 键盘 Tab 检查 Hero 按钮、年陈墙 Chip、礼包按钮与弹窗关闭按钮 | 1440：Hero 两列（右侧 190px），下方主列 + 右栏 316px、右栏卡片间距 14px；1024（≤1180）：Hero 右列 160px、主列 + 右栏 280px、右栏卡片间距 14px；980 以下 Hero 单列且右侧横排、主列与右栏上下排布；390/375：单列、无横向滚动、右栏单列；390 下 Hero 标题 24px；Hero 头像 64px；关怀包单列；年陈墙网格 `minmax(112px,1fr)` 自适应；主卡片白卡（`--card #FFFFFF`、`--line` 边框、radius 14、padding 20），年陈墙人员卡 `--bg #FAF6F0`、徽章白底 + 档位色描边；弹窗 452px、可滚动、无白色标题栏、右上角圆形关闭、顶部整块渐变、关闭热区 44px 可点；Chip/按钮可键盘聚焦 | 手工 |
| CARE-TC-13 | P1 | 权限/负向/状态机 | `care.read`、`care.package.claim` | 以 `gqh` 登录；存在不可用/已过期/已领的关怀包 | 1) 调用 `GET /api/v1/care/packages`；2) 调用 `GET /api/v1/care/packages?date=<昨天>`；3) 调用 `GET /api/v1/care/packages/not-exist`；4) 调用 `POST /api/v1/care/packages/<不可用包>/claim` | 第 1 步 200，`items` 含三张包与状态/`icon`/`description`/`monthStats`；第 2 步 422 `VALIDATION_FAILED`；第 3 步 404 `CARE_PACKAGE_NOT_FOUND`；第 4 步按包状态返回 409 `CARE_PACKAGE_WINDOW_CLOSED` / `CARE_PACKAGE_DISABLED` 或 403 `CARE_ATTENDANCE_REQUIRED`；页面不渲染管理入口，`/care` 刷新后状态与接口一致 | 手工 |
| CARE-TC-14 | P2 | 接口/空态/负向 | `care.read` | 以 `gqh` 登录；已知当前日期与随机游标 | 1) 调用 `GET /api/v1/care/overview?tier=bad`；2) 调用 `GET /api/v1/care/overview?cursor=bad`；3) 调用 `GET /api/v1/care/anniversary/not-exist`；4) 不带 token 调用 `GET /api/v1/care/overview` | 第 1 步 422 `VALIDATION_FAILED`；第 2 步 422 `VALIDATION_INVALID_CURSOR`；第 3 步 404 `CARE_ANNIVERSARY_NOT_FOUND`；第 4 步 401 `AUTH_UNAUTHORIZED`；当日无 Hero 时页面 Hero 显示「今天没有入司纪念」+ `nextAnniversary`（若有），今日祝福区块隐藏，年陈墙与右栏仍正常显示 | 手工 |

## 测试数据清理

1. 祝福（可走接口，无需 SQL）：`DELETE /api/v1/care/wishes/:id`（作者本人或 admin，返回 204，幂等）。
2. 关怀包与领取记录（当前无删除接口，需 SQL）：

```sql
-- 把占位符替换为实际测试礼包 id / 用户 id
DELETE FROM care_claims WHERE package_id IN ('pkg_dinner', 'pkg_taxi', 'pkg_night_snack', 'pkg_test_dinner');
DELETE FROM care_packages WHERE id IN ('pkg_test_dinner');
-- 恢复测试配置与员工入职日期
UPDATE admin_settings SET value = jsonb_set(jsonb_set(value, '{wishWallReadOnly}', 'false'), '{overtimeCareEnabled}', 'true') WHERE key = 'care.config';
```

3. 测试过程中新建的关怀包、领取记录、审计日志与 Outbox 事件不会自动清理；若只关心页面数据，至少清理 `care_claims`、`care_packages` 中测试行，并恢复被修改的 `users.hire_date`。

## 备注/已知限制

1. **页面范围**：`/care` 为纯原型结构（2026-12-16 起）；「今日关怀」、三个 Tab、页头新建/刷新、礼包管理 UI 已移除。生日祝福仍在首页「本月寿星」弹窗；后端 `GET /care/cards`、`GET /care/claims` 与管理端关怀包接口保留但页面不再调用/提供入口。
2. **年陈墙口径**：基于全体在职且有 `hireDate` 的用户计算年限（周年未到减 1，最低 0）与档位；不依赖 `anniversary_events`；档位 Chip 不带人数；人员卡背景 `--bg #FAF6F0`、内容竖向居中、网格 `minmax(112px,1fr)`，只显示部门 + 白底档位色描边徽章；分页与右栏本月纪念使用同一员工数据。
3. **年陈事件惰性补建**：`overview` 读取时按当天入职周年员工补建缺失事件；失败不阻断首屏；未实现独立 00:10 定时任务与 Outbox/通知（后端后续补）。种子仅在执行当天创建 gqh 事件，其他日期由惰性补建决定 Hero；无当日主角时 Hero 空态、今日祝福隐藏。
4. **入职日期公开**：`GET /care/overview` 的 `hero.hireDate` 与 `GET /care/anniversary/:id` 的 `event.hireDate` 对所有登录员工返回完整日期，不再区分本人/HR/admin；Hero 元信息显示「部门 · 职位 · {入职日期} 入职」，入司日弹窗显示「部门 · 职位 · {入职日期} 加入半岛」；年陈墙人员卡仍只显示部门 + 档位徽章，不显示入职日期；「最近的领取」仅返回本人最近 5 条，行结构为本人小头像 + 礼包名 + 日期。
5. **今日祝福删除**：按原型页面不显示删除按钮；`DELETE /care/wishes/:id` 后端保留，清理测试可用接口或 SQL。
6. **送咖啡**：`送一杯咖啡 N` 的 N 为已送出咖啡数量 `coffeeCount`（原型口径），不是剩余额度；确认弹窗提交后不可撤回；已送本人显示「已送咖啡」并禁用；额度用尽显示「已送完」并禁用；总上限默认 20（admin 可配）；不可送自己（本人查看自己 Hero 时按钮禁用）。
7. **弹窗自动弹出**：本期仅 Hero「打开祝福弹窗」手动打开；`popupSeen` 仅主角本人可写，不用于跨设备自动弹。
8. **管理端礼包维护**：当前 `/care` 无管理入口；后端 `/admin/care/packages` 接口保留，后续归入 `/admin` 关怀页签。测试建包需直接调 API，注意幂等键与 ETag。
9. **种子数据**：种子关怀包已改为 `dinner / taxi / night_snack` 合法类型与字符图标，说明分别为「食堂或合作餐厅可用，加班打卡后领取，当日有效。」「企业微信打车直接抵扣，不限终点，当日有效。」「热汤 + 主食，产线夜班可直接送到工位。」；已有开发库若仍保留旧 `drink/meal/gift` 行，需手动更新或重建库才能看到三张卡。
10. **考勤**：`attendanceVerified` 默认 true；仅当 `CARE_REQUIRE_ATTENDANCE=true` 时返回不可用；时间窗按 Asia/Shanghai 比较，`now < start` 或 `now > end` 返回 409。
