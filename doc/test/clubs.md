# 活动与俱乐部手工测试用例

## 1. 文档元信息

| 项 | 内容 |
|---|---|
| 对应模块文档 | [`doc/modules/10-活动与俱乐部.md`](../modules/10-活动与俱乐部.md) |
| 页面路由 | `/clubs`（列表）、`/clubs/:id`（社团详情）、`/clubs/:clubId/activities/:id`（活动详情）；**实际前端未实现创建/编辑活动、取消/归档活动、名单与签到页面** |
| 前端代码 | `apps/web/src/features/clubs/pages/ClubsPage.vue`、`ClubDetailPage.vue`、`ActivityDetailPage.vue`、`api.ts` |
| 后端代码 | `apps/api/src/modules/clubs/clubs.controller.ts`、`clubs.service.ts`、`dto.ts` |
| 路由文件 | `apps/web/src/app/router/routes/clubs.ts` |
| 权限码 | `clubs.read`、`clubs.join`（全员）、`clubs.manage`、`clubs.activity.manage`（种子账号中仅 `admin`）、`clubs.roster.read`、`clubs.roster.export`、`clubs.checkin`（仅 `admin`） |
| 测试账号 | 种子账号见 [`doc/test/README.md`](README.md)。管理员/主理人 `admin` / `admin123`；普通员工 `gqh`、`xn`、`zj`（密码 `123456`）；审核员 `sw`；CEO `cy` |
| 前置条件 | API `http://localhost:3000/api/v1`、Web `http://localhost:5173` 已启动且已执行种子数据。种子社团《半岛跑步俱乐部》：`ownerId=admin`，`memberCount=1`，`icon="run"`，`category=null`；其下种子活动《周三夜跑 · 滨江线》：`status=published`、`startAt=当前+3天`、`rsvpDeadlineAt=当前+2天`、`quota=20`、`joinedCount=0`、`place=滨江绿道` |
| 测试数据约定 | 自建社团名/活动标题统一加 `[TEST]` 前缀；报名、候补等写操作优先使用测试活动，避免污染种子活动；清理 SQL 见 §2 |

## 2. 测试数据与清理

```bash
# 管理员 token
TOKEN=$(curl -s -X POST http://localhost:3000/api/v1/auth/dev-login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}' | jq -r .accessToken)

# 取种子社团 ID
CLUB_ID=$(curl -s http://localhost:3000/api/v1/clubs -H "Authorization: Bearer $TOKEN" | jq -r '.items[0].id')

# 创建一篇测试活动（发布态，20 个名额，开启候补）
START=$(date -u -d '+3 days' +%Y-%m-%dT%H:%M:%SZ)
END=$(date -u -d '+3 days 2 hours' +%Y-%m-%dT%H:%M:%SZ)
DEADLINE=$(date -u -d '+2 days' +%Y-%m-%dT%H:%M:%SZ)
curl -s -X POST "http://localhost:3000/api/v1/clubs/$CLUB_ID/activities" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d "{\"title\":\"[TEST] 夜跑报名测试\",\"description\":\"测试活动说明\",\"startAt\":\"$START\",\"endAt\":\"$END\",\"place\":\"测试地点\",\"quota\":20,\"waitlistEnabled\":true,\"rsvpDeadlineAt\":\"$DEADLINE\",\"publish\":true}"
```

```sql
-- 清理 [TEST] 社团/活动及其报名、成员
DELETE FROM activity_signups WHERE activity_id IN (SELECT id FROM activities WHERE title LIKE '[TEST]%');
DELETE FROM activities WHERE title LIKE '[TEST]%';
DELETE FROM club_members WHERE club_id IN (SELECT id FROM clubs WHERE name LIKE '[TEST]%');
DELETE FROM clubs WHERE name LIKE '[TEST]%';
```

## 3. 用例表

| 用例 ID | 优先级 | 类型 | 关联需求/权限 | 前置条件 | 操作步骤 | 预期结果 | 自动化 |
|---|---|---|---|---|---|---|---|
| CLUB-TC-01 | P0 | 正向 | R-07；`clubs.read` | 登录 `gqh`；种子社团存在 | 1. 访问 `http://localhost:5173/clubs`（或侧栏点击「活动与俱乐部」）。<br>2. 观察页头、筛选与社团卡片。<br>3. 用 `gqh` token 调 `GET /api/v1/clubs`。 | 1. 标题「活动与俱乐部」，eyebrow「组织 · 活动与俱乐部」，说明「下班后的一点热闹。找同好，约一场球，或者只是来坐坐。」；无「创建社团」按钮（员工无 `clubs.manage`）。<br>2. 筛选 chips「全部社团」「我加入的」；卡片显示图标文字 `run`（种子 `icon="run"`）、名称「半岛跑步俱乐部」、简介「每周三傍晚，一起跑过城市的灯。」、分类标签「综合」（后端 `category:null`）、「1 人」「1 场活动」、「主理人 · 管理员」、按钮「加入」；无「已加入」角标。<br>3. 返回 `items` 含该社团，字段 `memberCount:1, activityCount:1, viewerJoined:false, owner.displayName:"管理员", category:null`。 | 手工 |
| CLUB-TC-02 | P0 | 正向 | R-07；`clubs.read`/`clubs.join` | 登录 `gqh`；位于 `/clubs`；尚未加入种子社团 | 1. 在《半岛跑步俱乐部》卡片上点击「加入」。<br>2. 观察卡片变化并切到「我加入的」tab。<br>3. 点击卡片按钮「退出」。<br>4. 再次切到「我加入的」。<br>5. 用 `gqh` token 重复调用 `POST /api/v1/clubs/<CLUB_ID>/members`（若已退出，先加入一次再调）。 | 1. 发送 `POST /clubs/<CLUB_ID>/members`，body `{}`，返回 200 `{clubId, userId, role:"member", memberCount:2, joinedAt, idempotentReplay:false}`；页面无 Toast；按钮变「退出」、卡片封面出现「已加入」角标、人数变「2 人」。<br>2. 「我加入的」调用 `GET /clubs?joined=mine`，显示该社团。<br>3. 发送 `DELETE /clubs/<CLUB_ID>/members/<gqh的userId>`，返回 200 `{removed:true, memberCount:1}`；按钮恢复「加入」、角标消失、人数「1 人」。<br>4. 「我加入的」显示空态「还没有加入社团」。<br>5. 已加入时重复 POST 返回 200 `idempotentReplay:true`，人数不再增加。 | 手工 |
| CLUB-TC-03 | P1 | 空态 | R-07；`clubs.read` | 登录 `sc`（客户成功部，未加入任何社团） | 1. 访问 `/clubs`。<br>2. 点击「我加入的」。<br>3. 点击空态按钮「看看全部社团」。 | 1. 显示种子社团卡片。<br>2. 请求 `GET /clubs?joined=mine&limit=24`，`items: []`；显示空态标题「还没有加入社团」，说明「社团由主理人发起，欢迎毛遂自荐。」，按钮「看看全部社团」。<br>3. 切回「全部社团」，恢复列表。 | 手工 |
| CLUB-TC-04 | P0 | 权限 | R-07；`clubs.manage` | 分别登录 `gqh`、`sw`、`cy`、`admin` | 1. `gqh` 访问 `/clubs`，观察页头按钮。<br>2. 用 `gqh` token 调 `POST /api/v1/clubs`，body `{"name":"[TEST] 越权社团","description":"x"}`。<br>3. `sw`、`cy` 重复步骤 1-2。<br>4. `admin` 访问 `/clubs`。 | 1. `gqh` 无「创建社团」按钮。<br>2. 返回 403 `{ code: "FORBIDDEN_ROLE", message: "没有访问权限" }`。<br>3. `sw`、`cy` 同样无按钮，API 均返回 403 `FORBIDDEN_ROLE`（种子权限矩阵中 `clubs.manage` 仅 admin）。<br>4. `admin` 页头显示「创建社团」按钮。 | 手工 |
| CLUB-TC-05 | P0 | 正向/边界 | R-07；`clubs.manage` | 登录 `admin`；位于 `/clubs` | 1. 点击「创建社团」，弹窗中不填名称直接点击「创建」。<br>2. 名称填 `[TEST] 读书会`，图标文字填 `书`，简介填 `每周五读书分享`，点击「创建」。<br>3. 在详情页观察信息。<br>4. 用 `admin` token 调 `POST /api/v1/clubs`，body `{"name":"A"}`。 | 1. 弹窗标题「创建社团」，字段「社团名称」（placeholder「例如：羽毛球俱乐部」）、「图标文字」（hint「一个汉字或字母，留空取名称首字」）、「简介」；名称不足 2 字时 Toast 错误「社团名称至少 2 个字」，不发请求。<br>2. 发送 `POST /clubs`，body `{"name":"[TEST] 读书会","icon":"书","description":"每周五读书分享"}`，返回 201 `ClubDetail`；Toast「社团已创建」；跳转 `/clubs/<新ID>`。<br>3. 详情显示名称、图标「书」、简介、「1 位成员」「0 场活动」「主理人 · 管理员」、右侧徽标「主理人」与按钮「退出社团」；创建者自动成为 owner 成员。<br>4. 返回 422 `{ code: "VALIDATION_FAILED" }`（名称 2—40 字）。 | 手工 |
| CLUB-TC-06 | P0 | 正向 | R-07；`clubs.read` | 登录 `gqh`；位于 `/clubs` | 1. 点击《半岛跑步俱乐部》卡片进入详情。<br>2. 观察头部、成员、筛选与活动卡片。<br>3. 用 `gqh` token 调 `GET /api/v1/clubs/<CLUB_ID>`。 | 1. 跳转 `/clubs/<CLUB_ID>`；面包屑「活动与俱乐部 / 半岛跑步俱乐部」。<br>2. eyebrow「社团 · 欢迎了解」；标题「半岛跑步俱乐部」；简介；统计「1 位成员」「1 场活动」「1 场进行中」「主理人 · 管理员」；成员头像区显示管理员头像；右上按钮「加入社团」；无「主理人」徽标。<br>3. 活动区标题「社团活动」；筛选仅「进行中」「已结束」（无「草稿」「全部」）；卡片显示《周三夜跑 · 滨江线》、日期块、状态 pill「报名中」、时间、地点「滨江绿道」、名额 `0/20`、按钮「报名」。<br>4. 接口返回 `viewerJoined:false, canJoin:true, canManage:false, viewerRole:null, stats:{memberCount:1,activityCount:1,upcomingCount:1}`，`upcomingActivities` 含种子活动。 | 手工 |
| CLUB-TC-07 | P0 | 正向 | R-07；`clubs.join` | 已执行 §2 创建 `[TEST] 夜跑报名测试`；登录 `gqh`；打开 `/clubs/<CLUB_ID>` | 1. 在 `[TEST] 夜跑报名测试` 卡片上点击「报名」。<br>2. 观察按钮、pill 与名额。<br>3. 点击「已报名」按钮取消报名。<br>4. 观察恢复情况。 | 1. 发送 `POST /clubs/<CLUB_ID>/activities/<AID>/rsvp`，body `{}`，返回 200 `{signupId, activityId, status:"joined", waitlistPosition:null, joinedCount:1, waitlistCount:0, quota:20, idempotentReplay:false}`；Toast「报名成功」；按钮变「已报名」，标题旁出现 pill「已报名」，名额变 `1/20`，进度条更新。<br>2. 点击卡片按钮触发 `DELETE /clubs/<CLUB_ID>/activities/<AID>/rsvp`，返回 200 `{status:"cancelled", joinedCount:0, waitlistCount:0, promoted:false, alreadyCancelled:false}`；Toast「已取消报名」；按钮恢复「报名」，pill 消失，名额 `0/20`。 | 手工 |
| CLUB-TC-08 | P0 | 正向 | R-07；`clubs.join` | 已执行 §2 创建测试活动；登录 `gqh`；位于 `/clubs/<CLUB_ID>` | 1. 点击测试活动卡片进入 `/clubs/<CLUB_ID>/activities/<AID>`。<br>2. 观察各区块。<br>3. 点击「报名参加」。<br>4. 刷新页面，观察已报名名单与按钮。<br>5. 点击「取消报名」，刷新页面。 | 1. 面包屑「活动与俱乐部 / 社团活动 / [TEST] 夜跑报名测试」；eyebrow「社团活动 · <日期>」；标题与状态 pill「报名中」；meta 含时间、地点「测试地点」、「发起人 管理员」。<br>2. 「名额」区显示 `0 / 20 人`、进度条、「还剩 20 个名额」、「报名截止 <时间>」、提示「报名截止 <时间>，请提前安排时间。」；「活动说明」显示「测试活动说明」；右侧「已报名 0 人」与「还没有人报名，来当第一个吧。」；「温馨提示」3 条。<br>3. 点击后 `POST .../rsvp` 200；Toast「报名成功」；按钮变「取消报名」，名额 `1 / 20`、还剩 19；右侧名单不即时刷新（实现未重拉详情）。<br>4. 刷新后按钮仍「取消报名」，右侧「已报名 1 人」并显示「顾清和」。<br>5. 点击「取消报名」→ `DELETE .../rsvp` 200；Toast「已取消报名」；按钮恢复「报名参加」；刷新后名额 `0 / 20`，名单恢复空态。 | 手工 |
| CLUB-TC-09 | P1 | 权限/负向 | R-07；`clubs.join` | 登录 `admin`（种子社团 owner） | 1. 打开 `/clubs/<CLUB_ID>`。<br>2. 点击「退出社团」。<br>3. 观察页面与响应。 | 1. 因 admin 已是成员且为 owner，头部显示「社团 · 已加入」、徽标「主理人」、按钮「退出社团」。<br>2. 发送 `DELETE /clubs/<CLUB_ID>/members/<admin的userId>`，返回 409 `{ code: "CLUB_OWNER_CANNOT_LEAVE", message: "负责人不能退出自己创建的社团" }`。<br>3. Toast 显示该错误文案；页面仍为「已加入」，成员数不变。 | 手工 |
| CLUB-TC-10 | P0 | 边界/并发 | R-07；`clubs.join` | 管理员已通过 API 创建测试活动：`quota=2`、`waitlistEnabled=true`、发布态、开始时间与报名截止均在未来；`gqh`、`xn`、`zj` 均未报名 | 1. `gqh` 打开活动详情点击「报名参加」。<br>2. `xn` 打开活动详情点击「报名参加」。<br>3. `zj` 打开活动详情点击「报名参加」。<br>4. `gqh` 点击「取消报名」。<br>5. `zj` 刷新活动详情。 | 1. `gqh`：200 `status:"joined", joinedCount:1, waitlistCount:0`；Toast「报名成功」。<br>2. `xn`：200 `status:"joined", joinedCount:2, waitlistCount:0`；Toast「报名成功」；名额显示 `2/2`、按钮区出现「名额已满」样式（进度条满）。<br>3. `zj`：200 `status:"waitlist", waitlistPosition:1, joinedCount:2, waitlistCount:1`；Toast「已加入候补第 1 位」；按钮「取消候补」，pill「候补第 1 位」，名额区显示「名额已满」「候补 1 人」，提示「你排在候补第 1 位，有人取消会自动转正并通知你。」。<br>4. `gqh` 取消返回 200 `{status:"cancelled", joinedCount:2, waitlistCount:0, promoted:true, alreadyCancelled:false}`；后端自动把 `zj` 转正（`activity_signups.status` 变 `joined`、`promotedAt` 写入、`promotionCount=1`）。<br>5. `zj` 详情显示 `viewer.status="joined"`、按钮「取消报名」、pill「已报名」、提示「你已报名，届时请准时到场。」；`joinedCount=2`、`waitlistCount=0`。 | 手工 |
| CLUB-TC-11 | P1 | 边界 | R-07；`clubs.join` | 管理员通过 API 创建测试活动：`quota=2`、`waitlistEnabled=false`、发布态、未开始；`gqh`、`xn` 已报名（`joinedCount=2`） | 1. 登录 `zj`，打开该活动详情。<br>2. 观察按钮与提示文案。<br>3. 用 `zj` token 调 `POST /api/v1/clubs/<CLUB_ID>/activities/<AID>/rsvp`。<br>4. 返回社团详情查看活动卡片按钮。 | 1. 页面可打开。<br>2. 按钮「名额已满」且 `disabled`；提示「名额已满，本次未开放候补。」；名额区显示「名额已满」。<br>3. 返回 409 `{ code: "ACTIVITY_FULL", message: "名额已满" }`。<br>4. 卡片按钮显示「已满」且禁用（`rsvpDisabled` 为 true）。 | 手工 |
| CLUB-TC-12 | P1 | 边界 | R-07；`clubs.join` | 管理员通过 API 创建测试活动：`rsvpDeadlineAt` 设为过去时间（如当前-1 小时）、`startAt` 在未来、`publish=true` | 1. 登录 `gqh`，打开该活动详情。<br>2. 观察按钮与提示。<br>3. 用 `gqh` token 调 `POST .../rsvp`。 | 1. 页面可打开，状态 pill「报名中」。<br>2. 按钮「报名参加」为 `disabled`（`canRsvp=false`）；提示仍为「报名截止 <过去时间>，请提前安排时间。」（前端未展示 `rsvpDisabledReason`）；名额区显示报名截止时间。<br>3. 返回 409 `{ code: "ACTIVITY_RSVP_CLOSED", message: "已过报名截止时间" }`。 | 手工 |
| CLUB-TC-13 | P1 | 边界 | R-07；`clubs.read` | 管理员通过 API 创建发布态测试活动（开始时间未来） | 1. 管理员 `PATCH /api/v1/clubs/<CLUB_ID>/activities/<AID>`，body `{"startAt":"<过去时间ISO>"}`，header `If-Match: W/"activity-<AID>-v1"`。<br>2. 用 `gqh` token 调 `POST .../rsvp`。<br>3. 执行 SQL `UPDATE activities SET status='ended', start_at=now()-interval '1 hour' WHERE id='<AID>';`。<br>4. `gqh` 打开社团详情，分别点「进行中」「已结束」。<br>5. 打开该活动详情。 | 1. 返回 200，活动 `version` +1，`startAt` 变为过去时间。<br>2. 返回 409 `{ code: "ACTIVITY_ALREADY_STARTED", message: "活动已开始，无法报名" }`。<br>3. SQL 更新成功。<br>4. 「进行中」列表不包含该活动；「已结束」包含，卡片状态 pill「已结束」、整体淡化，按钮「已结束」禁用。<br>5. 详情 pill「已结束」，提示「这场活动已经结束了。」，按钮「已结束」禁用。 | 手工 |
| CLUB-TC-14 | P1 | 接口/边界 | R-07；`clubs.activity.manage` | 登录 `admin`；已有种子社团 `CLUB_ID` | 1. 调 `POST /clubs/<CLUB_ID>/activities`，body 中 `startAt` 为过去时间、`place` 合法、`quota:10`。<br>2. 调 `POST /clubs/<CLUB_ID>/activities`，body 中 `endAt` 早于 `startAt`。<br>3. 调 `POST /clubs/<CLUB_ID>/activities`，body 中 `clubId` 填另一个 UUID。<br>4. 创建 `publish:false` 的草稿活动，记录 `AID` 与 `version:1`。<br>5. 调 `PATCH /clubs/<CLUB_ID>/activities/<AID>`，header `If-Match: W/"activity-<AID>-v1"`，body `{"status":"published"}`。<br>6. 用旧 `If-Match: W/"activity-<AID>-v1"` 调 PATCH，body `{"title":"[TEST] 冲突修改"}`。<br>7. 再用当前版本调 PATCH，body `{"status":"published"}`。<br>8. 调 PATCH `{"rsvpClosed":true}`，然后用 `gqh` token 调 `POST .../rsvp`。 | 1. 返回 422 `VALIDATION_FAILED`，message「开始时间必须晚于当前时间」。<br>2. 返回 422 `VALIDATION_FAILED`，message「结束时间必须晚于开始时间」。<br>3. 返回 422 `VALIDATION_FAILED`，message「路径社团与请求社团不一致」。<br>4. 返回 201，`status:"draft"`，`version:1`；活动详情 `manager.canEdit=true`。<br>5. 返回 200，`status:"published"`，`version:2`，`publishedAt` 非空。<br>6. 返回 409 `{ code: "CONFLICT_VERSION", message: "活动已被他人修改，请刷新后重试" }`。<br>7. 返回 409 `{ code: "ACTIVITY_INVALID_STATE", message: "只有草稿可以发布" }`。<br>8. PATCH 返回 200 且 `rsvpClosedAt` 非空；`gqh` 报名返回 409 `{ code: "ACTIVITY_RSVP_CLOSED", message: "报名已关闭" }`。 | 手工 |
| CLUB-TC-15 | P1 | 权限 | R-07；`clubs.activity.manage`/`clubs.manage`/`clubs.join` | 登录 `sw`（审核员）、`gqh`（员工）；种子社团 owner 为 `admin` | 1. 用 `sw` token 调 `POST /api/v1/clubs/<CLUB_ID>/activities`，body 为合法活动。<br>2. 用 `gqh` token 调 `PATCH /api/v1/clubs/<CLUB_ID>`，body `{"description":"越权修改"}`。<br>3. 用 `gqh` token 调 `DELETE /api/v1/clubs/<CLUB_ID>/members/<sw的userId>`。<br>4. 用 `gqh` token 对开放中的测试活动调 `POST .../rsvp`。 | 1. 返回 403 `FORBIDDEN_ROLE`（审核员无 `clubs.activity.manage`）。<br>2. 返回 403 `FORBIDDEN_ROLE`（Controller 要求 `clubs.manage`）。<br>3. 返回 403 `FORBIDDEN_ROLE`（只能退出本人，非 admin 不能移除他人）。<br>4. 返回 200（普通员工拥有 `clubs.join`，可报名）。 | 手工 |
| CLUB-TC-16 | P1 | 负向/空态 | R-07；`clubs.read` | 登录 `gqh` | 1. 访问 `/clubs/00000000-0000-0000-0000-000000000000`。<br>2. 点击「返回社团列表」。<br>3. 访问 `/clubs/<CLUB_ID>/activities/00000000-0000-0000-0000-000000000000`。<br>4. 点击「返回社团」。 | 1. 接口 404 `CLUB_NOT_FOUND`；页面空态标题「社团不存在或无权查看」，说明「它可能已被移除，或链接有误。」，按钮「返回社团列表」。<br>2. 跳转 `/clubs`。<br>3. 接口 404 `ACTIVITY_NOT_FOUND`；页面空态标题「活动不存在或无权查看」，说明「它可能已被取消、归档，或链接有误。」，按钮「返回社团」。<br>4. 跳转 `/clubs/<CLUB_ID>`。 | 手工 |
| CLUB-TC-17 | P1 | 视觉/响应式 | R-15；`clubs.read` | 登录 `gqh` | 1. 桌面宽度 1440px 访问 `/clubs`；缩小到 1100px、800px、375px 分别观察。<br>2. 375px 打开社团详情与活动详情。 | 1. ≥1181px 列表 3 列卡片；981—1180px 2 列；≤700px 1 列；无横向滚动；卡片 hover 上浮与阴影。<br>2. 社团详情 ≤980px 头部换行、操作区横向排列；≤700px 封面缩小、活动卡片换行、操作按钮占满宽度；活动详情 ≤980px 单列（右侧「已报名/温馨提示」移到正文后），≤700px 头部换行、主按钮全宽；无横向滚动。 | 手工 |
| CLUB-TC-18 | P2 | 接口/边界 | R-07；`clubs.read` | 登录 `gqh`；存在至少 1 个 `[TEST]` 草稿活动（可由 admin 创建 `publish:false`） | 1. 调 `GET /api/v1/clubs?q=跑步`。<br>2. 调 `GET /api/v1/clubs?q=zzz不存在`。<br>3. 用 `gqh` token 调 `GET /api/v1/clubs/<CLUB_ID>/activities?status=draft`。<br>4. 用 `gqh` 访问社团详情查看筛选 chips。 | 1. 返回种子社团 1 条。<br>2. 返回 `items: []`。<br>3. 返回 200，可读取草稿活动（后端仅校验 `clubs.read`，未按管理角色过滤；前端普通员工界面不展示「草稿」筛选）。<br>4. 页面只显示「进行中」「已结束」，不显示「草稿」「全部」。<br>**注：步骤 3 为已知接口越权/信息暴露风险，见 §4。** | 手工 |

## 4. 备注/已知限制

1. **实现范围与模块文档的差异（按实际代码验收）**：
   - 前端只有列表、社团详情、活动详情三页；**没有创建/编辑/取消/归档活动、名单查看/CSV 导出、签到台、`/admin/clubs` 页面**。活动管理只能通过接口 `POST /clubs/:id/activities`、`PATCH /clubs/:id/activities/:activityId` 完成。
   - Controller 只注册了 `POST/PATCH` 活动接口，**未注册**模块文档中的 `POST .../cancel`、`POST .../archive`、`GET .../roster`、`POST .../roster/export`、`POST/GET .../checkins`；`ClubsService` 中虽有 `cancelActivity`、`archiveActivity` 方法，但无路由可达。
   - 活动状态机未自动推进：没有定时任务把已开始活动置为 `ongoing`、已结束置为 `ended`；列表按 `startAt` 与 `now` 划分 `upcoming/past`，但活动自身 `status` 可能仍为 `published`。前端活动卡片对 `published` 始终显示「报名中」，即使已开始/已过报名截止，按钮仅置灰；`rsvpDisabledReason` 未在 UI 展示。
   - 活动详情的报名名单只在首次加载时获取；在详情页完成报名/取消后，顶部名额与按钮即时更新，但右侧「已报名」列表需刷新页面才更新。
   - 活动 `waitlistPosition` 在详情 `viewer.waitlistPosition` 中后端始终返回 `null`（`getActivity` 硬编码），但报名接口 `POST .../rsvp` 返回的 `waitlistPosition` 正确；列表卡片使用 `activity.waitlistPosition`（列表 `toActivitySummaries` 也固定 `null`），因此候补位次在刷新后的详情/列表中可能显示「—」或空，只有报名成功 Toast 与报名接口响应中有准确位次。用例 CLUB-TC-10 以报名接口响应和 Toast 为准。
   - 取消报名截止时间：`min(max(rsvpDeadlineAt 或开始前24h, 转正后2h), startAt)`；转正后 2 小时内取消不触发递补，只释放名额。活动取消/归档无前端入口。
   - `clubs.manage`、`clubs.activity.manage` 在种子权限矩阵中只授予 `admin`；`ceo` 通过全员默认权限实际拥有 `clubs.join`，可以加入社团/报名（与模块文档「CEO 只读」不一致）。非 admin 的「主理人」即使 `club_members.role=owner`，也会被 Controller 的 `clubs.activity.manage`/`clubs.manage` 权限码拦住，资源级 owner 授权实际只对 admin 生效。
   - 普通员工可绕过前端（隐藏「草稿」筛选）直接调用 `GET /clubs/:id/activities?status=draft` 读取草稿活动（CLUB-TC-18 步骤 3），后端 `listActivities` 未做资源级管理角色校验，建议后续修复。
   - `updateActivity` 的 `If-Match` 校验是可选的（不传则跳过），且仅用正则提取 `v(\d+)`；前端 `updateActivity` 发送 `W/"activity-{id}-v{version}"`，匹配正常。
   - 社团列表返回 `category:null`，前端回退显示「综合」；创建社团表单没有分类字段。种子社团 `icon="run"`，卡片图标直接显示字符串 `run` 而非单字。
2. **测试清理**：社团没有删除接口，`DELETE` 清理需走 SQL；测试活动优先用 `[TEST]` 前缀独立创建，避免修改种子活动《周三夜跑 · 滨江线》的报名计数。若曾用种子活动测试，需同时清理 `activity_signups` 并把 `activities.joined_count/waitlist_count` 复位为 0。
3. **通知联动**：报名/候补/取消仅写 Outbox 事件（`activity.joined`、`activity.cancelled` 等），当前通知模块未消费这些事件，测试通知不会在本模块用例中产生站内信；通知侧验证见 [`notifications.md`](notifications.md)。
4. **执行记录**：失败时记录环境、账号、请求 URL/body、响应体与截图，并注明是否命中上述已知限制。
