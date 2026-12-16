# 活动与俱乐部手工测试用例

## 1. 文档元信息

| 项 | 内容 |
|---|---|
| 对应模块文档 | [`doc/modules/10-活动与俱乐部.md`](../modules/10-活动与俱乐部.md)；2026-12-16 活动发起与 owner 资源级授权口径以 [`_shared.md`](../modules/_shared.md) §3.3 为准 |
| 页面路由 | `/clubs`（原型式单页工作区，默认选中第一个俱乐部）、`/clubs/:id`（同一工作区的深链接）、`/clubs/:clubId/activities/:id`（活动详情页保留）；**未实现：名单查看、CSV 导出、签到台、`/admin/clubs` 管理端** |
| 前端代码 | `apps/web/src/features/clubs/pages/ClubsPage.vue`（`/clubs` 与 `/clubs/:id` 共用单页工作区）、`ActivityDetailPage.vue`、`components/ActivityFormModal.vue`、`api.ts` |
| 后端代码 | `apps/api/src/modules/clubs/clubs.controller.ts`、`clubs.service.ts`、`dto.ts` |
| 路由文件 | `apps/web/src/app/router/routes/clubs.ts` |
| 权限码 | `clubs.read`、`clubs.join`（全员）；`clubs.activity.create`（全员默认，employee/reviewer/ceo/admin 均可发布活动）；`clubs.manage`、`clubs.activity.manage`（静态仅 `admin`；本社团 owner 由 Service 按 `clubs.owner_id`（与 `club_members.role='owner'` 同步）做资源级校验）；`clubs.roster.read`、`clubs.roster.export`、`clubs.checkin`（静态仅 `admin`；owner 同样走资源级校验；本次无前端入口） |
| 测试账号 | 种子账号见 [`doc/test/README.md`](README.md)。管理员/主理人 `admin` / `admin123`；普通员工 `gqh`、`xn`、`zj`（密码 `123456`）；审核员 `sw`；CEO `cy` |
| 前置条件 | API `http://localhost:3000/api/v1`、Web `http://localhost:5173` 已启动且已执行种子数据。种子社团《半岛跑步俱乐部》：`ownerId=admin`，`memberCount=1`，`icon="run"`，`category=null`；其下种子活动《周三夜跑 · 滨江线》：`status=published`、`startAt=当前+3天`、`rsvpDeadlineAt=当前+2天`、`quota=20`、`joinedCount=0`、`place=滨江绿道`。`/clubs` 默认展示第一个俱乐部，`/clubs/:id` 直接打开对应工作区 |
| 测试数据约定 | 自建社团名/活动标题统一加 `[TEST]` 前缀；发布活动统一使用普通员工 `gqh` 的 token，验证 `clubs.activity.create` 为全员默认权限；报名、候补等写操作优先使用测试活动，避免污染种子活动；清理 SQL 见 §2 |

## 2. 测试数据与清理

```bash
# 普通员工 gqh token（clubs.activity.create 为全员默认权限，员工可在任意社团发布活动）
TOKEN=$(curl -s -X POST http://localhost:3000/api/v1/auth/dev-login \
  -H "Content-Type: application/json" \
  -d '{"username":"gqh","password":"123456"}' | jq -r .accessToken)

# 取种子社团 ID（按名称精确定位，避免 [TEST] 社团干扰）
CLUB_ID=$(curl -s -G "http://localhost:3000/api/v1/clubs" \
  --data-urlencode "q=半岛跑步" -H "Authorization: Bearer $TOKEN" \
  | jq -r '.items[] | select(.name == "半岛跑步俱乐部") | .id' | head -n 1)

# 员工在未加入的种子社团发布测试活动（发布态，20 个名额，开启候补）
START=$(date -u -d '+3 days' +%Y-%m-%dT%H:%M:%SZ)
END=$(date -u -d '+3 days 2 hours' +%Y-%m-%dT%H:%M:%SZ)
DEADLINE=$(date -u -d '+2 days' +%Y-%m-%dT%H:%M:%SZ)
curl -s -X POST "http://localhost:3000/api/v1/clubs/$CLUB_ID/activities" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d "{\"title\":\"[TEST] 夜跑报名测试\",\"description\":\"测试活动说明\",\"startAt\":\"$START\",\"endAt\":\"$END\",\"place\":\"测试地点\",\"quota\":20,\"waitlistEnabled\":true,\"rsvpDeadlineAt\":\"$DEADLINE\",\"publish\":true}"
```

```bash
# 可选：创建 owner 非 admin 的 [TEST] 社团，用于资源级授权用例
GQH_ID=$(curl -s http://localhost:3000/api/v1/me \
  -H "Authorization: Bearer $TOKEN" | jq -r '.user.id')
ADMIN_TOKEN=$(curl -s -X POST http://localhost:3000/api/v1/auth/dev-login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}' | jq -r .accessToken)
OWNER_CLUB_ID=$(curl -s -X POST http://localhost:3000/api/v1/clubs \
  -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d "{\"name\":\"[TEST] 读书会\",\"icon\":\"书\",\"description\":\"owner 资源级测试\",\"ownerId\":\"$GQH_ID\"}" \
  | jq -r .id)
```

```sql
-- 清理 [TEST] 社团/活动及其报名、成员
DELETE FROM activity_signups WHERE activity_id IN (SELECT id FROM activities WHERE title LIKE '[TEST]%');
DELETE FROM activities WHERE title LIKE '[TEST]%';
DELETE FROM club_members WHERE club_id IN (SELECT id FROM clubs WHERE name LIKE '[TEST]%');
DELETE FROM clubs WHERE name LIKE '[TEST]%';
```

> 若测试过程中加入/退出了种子社团，结束时应确认 `gqh` 已退出；若曾用种子活动测试报名，需同时清理 `activity_signups` 并把 `activities.joined_count/waitlist_count` 复位为 0。

## 3. 用例表

| 用例 ID | 优先级 | 类型 | 关联需求/权限 | 前置条件 | 操作步骤 | 预期结果 | 自动化 |
|---|---|---|---|---|---|---|---|
| CLUB-TC-01 | P0 | 正向/视觉 | R-07；`clubs.read` | 执行 §2 清理后仅保留种子社团；登录 `gqh`；视口 1440×900 | 1. 访问 `http://localhost:5173/clubs`（或侧栏点击「活动与俱乐部」）。<br>2. 观察页头、俱乐部 Tabs、当前俱乐部头部与活动列表。<br>3. 用 `gqh` token 调 `GET /api/v1/clubs`。 | 1. 页头标题「活动与俱乐部」，说明文案存在；右上「发布活动」按钮可见（不再按角色隐藏）。<br>2. 页面为原型式单页：横向俱乐部小框 Tabs（圆形图标 + 名称，当前项深色底、其余白底）→ 当前俱乐部头部（图标、名称、简介、成员数/活动数、主理人、加入按钮）→ 当前俱乐部活动列表；活动为单列卡片，含日期块、标题、状态 pill「报名中」、时间、地点「滨江绿道」、名额 `0/20`、进度条、右侧报名按钮（如实现头像堆叠，种子活动 0 人时为空）；**不存在三列大卡片主列表**。<br>3. 返回 `items` 含种子社团，字段 `memberCount:1, activityCount:1, viewerJoined:false, owner.displayName:"管理员", category:null`。 | 手工 |
| CLUB-TC-02 | P0 | 正向/深链接 | R-07；`clubs.read` | 已执行 §2 创建 `[TEST] 读书会`；登录 `gqh`；种子社团与其下种子活动存在 | 1. 直接访问 `/clubs/<CLUB_ID>` 并刷新。<br>2. 点击顶部 `[TEST] 读书会` Tab。<br>3. 浏览器后退。<br>4. 直接访问 `/clubs/<CLUB_ID>/activities/<种子活动ID>` 并刷新。 | 1. 同一工作区正常加载，当前 Tab 为《半岛跑步俱乐部》，深链接可分享、可刷新。<br>2. URL 变为 `/clubs/<读书会ID>`；俱乐部头部与活动列表切换为该社团，当前 Tab 高亮；不整页刷新。<br>3. 返回 `/clubs/<CLUB_ID>`，恢复《半岛跑步俱乐部》。<br>4. 活动详情页正常加载；面包屑从「活动与俱乐部」逐级到活动标题（中间层为社团/俱乐部活动）；标题、状态、时间、地点、发起人、名额、说明、右侧已报名预览均存在。 | 手工 |
| CLUB-TC-03 | P1 | 正向 | R-07；`clubs.read`/`clubs.join` | 登录 `gqh`；位于 `/clubs/<CLUB_ID>`；`gqh` 尚未加入种子社团；`admin` 为 owner | 1. 在俱乐部头部点击当前未加入状态的加入按钮。<br>2. 观察头部与成员数，点击退出按钮。<br>3. 用 `admin` 打开同一社团点击退出按钮。<br>4. 用 `gqh` token 重复调用 `POST /api/v1/clubs/<CLUB_ID>/members`（已退出时先加入一次再调）。 | 1. 发送 `POST /clubs/<CLUB_ID>/members`，body `{}`，返回 200 `{role:"member", memberCount:2, idempotentReplay:false}`；按钮变为已加入/退出状态，成员数「2 位成员」。<br>2. 发送 `DELETE /clubs/<CLUB_ID>/members/<gqh的userId>`，返回 200 `{removed:true, memberCount:1}`；按钮恢复加入状态，成员数「1 位成员」。<br>3. 返回 409 `CLUB_OWNER_CANNOT_LEAVE`，Toast 显示「负责人不能退出自己创建的社团」，页面仍为已加入。<br>4. 已加入时重复 POST 返回 200 `idempotentReplay:true`，成员数不再增加。 | 手工 |
| CLUB-TC-04 | P0 | 权限/正向 | R-07；`clubs.activity.create`/`clubs.join` | 种子社团存在；分别登录 `gqh`、`sw`、`cy`、`admin` | 1. 四个账号分别访问 `/clubs`，观察页头「发布活动」按钮。<br>2. 分别用各账号 token 调 `POST /api/v1/clubs/<CLUB_ID>/activities`，body 为合法活动（标题加 `[TEST] 角色发布-<username>`，`publish:true`）。<br>3. 用 `sw`、`cy` token 对任一已发布测试活动调 `POST .../rsvp`，再调 `DELETE .../rsvp`。<br>4. 用各账号 token 调 `GET /api/v1/me`，查看 `permissions`。 | 1. `gqh`、`sw`、`cy`、`admin` 均可见「发布活动」，四个角色均可发布，不返回 403。<br>2. 四个账号均返回 201，活动 `createdBy.displayName` 分别为「顾清和」「苏晚」「陈屿」「管理员」；活动出现在对应社团列表。<br>3. `sw`、`cy` 报名与取消报名均返回 200，不返回 403（全员拥有 `clubs.join`）。<br>4. 四个账号 `permissions` 均含 `clubs.activity.create`；`clubs.activity.manage` 仅 `admin` 含，其他账号不含。 | 手工 |
| CLUB-TC-05 | P0 | 正向/权限 | R-07；`clubs.activity.create` | 登录 `gqh`；`gqh` 未加入种子社团；位于 `/clubs/<CLUB_ID>` | 1. 确认头部显示「加入社团」（未加入），点击页头「发布活动」。<br>2. 观察表单字段，确认「所属俱乐部」默认选中当前社团。<br>3. 填写：活动名称 `[TEST] 未加入发布`、名额 `12`、日期明天、开始 `19:00`、结束 `21:00`、地点 `[TEST] 体育馆`、活动说明 `[TEST] 不需要先加入社团`；提交。<br>4. 在当前社团活动列表（默认「进行中」筛选）顶部观察新活动，并打开活动详情。<br>5. 用 `gqh` token 调 `GET /api/v1/clubs/<CLUB_ID>`。 | 1. 未加入社团也能看到并使用「发布活动」。<br>2. 表单含「活动名称」「所属俱乐部」「名额」「日期」「开始时间」「结束时间」「地点」「活动说明」；所属俱乐部为下拉且预选《半岛跑步俱乐部》。<br>3. 发送 `POST /clubs/<CLUB_ID>/activities`，body 含上述字段且 `publish:true`，返回 201；Toast 成功提示；弹窗关闭。<br>4. 新活动出现在当前社团活动列表顶部，状态「报名中」、名额 `0/12`、地点「[TEST] 体育馆」；详情「发起人 顾清和」。<br>5. 返回 `viewerJoined:false`、`memberCount:1`，即发布活动不要求先加入社团，也不改变成员数。 | 手工 |
| CLUB-TC-06 | P1 | 边界/负向 | R-07；`clubs.activity.create` | 登录 `gqh`；位于 `/clubs`；已打开「发布活动」表单 | 1. 不填任何字段直接提交。<br>2. 填写活动名称、俱乐部、名额、地点、日期，结束时间早于或等于开始时间后提交。<br>3. 将开始时间设为过去时间后提交。<br>4. 名额填 `1` 后提交。<br>5. 活动说明填 401 个字符后提交。 | 1. 表单阻止提交，必填字段出现提示；不发送请求、不创建活动。<br>2. 前端提示或接口返回 422 `VALIDATION_FAILED`，message「结束时间必须晚于开始时间」；弹窗保留已填内容。<br>3. 返回 422 `VALIDATION_FAILED`，message「开始时间必须晚于当前时间」。<br>4. 前端提示名额范围或返回 422 `VALIDATION_FAILED`（名额范围 2—200），不创建活动。<br>5. 前端 `maxlength` 截断或返回 422 `VALIDATION_FAILED`（说明 ≤400 字）；不创建活动。 | 手工 |
| CLUB-TC-07 | P0 | 正向 | R-07；`clubs.activity.create` | 已执行 §2 创建 `[TEST] 读书会`；登录 `gqh`；位于 `/clubs` | 1. 点击页头「发布活动」，将「所属俱乐部」下拉切换到 `[TEST] 读书会`。<br>2. 填写活动名称 `[TEST] 跨社团发布`、名额 `10`、日期明天、开始 `18:30`、结束 `20:00`、地点 `[TEST] 阅读室`、说明 `[TEST] 指定社团发布`；提交。<br>3. 切回《半岛跑步俱乐部》Tab，观察列表。<br>4. 切换到 `[TEST] 读书会` Tab，在「进行中」（或默认）列表顶部观察该活动并打开活动详情。 | 1. 下拉列出全部社团，可切换目标社团；不再限制 owner 只能选自己管理的社团。<br>2. 请求发往 `/clubs/<读书会ID>/activities`，返回 201；Toast 成功提示。<br>3. 《半岛跑步俱乐部》活动列表不出现该活动。<br>4. `[TEST] 读书会` 活动列表顶部出现该活动，状态「报名中」；详情发起人「顾清和」，路由与接口 `clubId` 指向 `[TEST] 读书会`。 | 手工 |
| CLUB-TC-08 | P0 | 正向/权限 | R-07；发起人资源级校验 | 已执行 §2 创建 `[TEST] 夜跑报名测试`（发起人 `gqh`，`gqh` 不是种子社团 owner/admin）；登录 `gqh` | 1. 打开该活动详情，观察操作区。<br>2. 点击「编辑」，确认表单已回填名称、名额、日期、开始/结束时间、地点、说明。<br>3. 将名称改为 `[TEST] 夜跑报名测试（已编辑）`、名额改为 `16`、地点改为 `[TEST] 新地点`；保存。<br>4. 观察列表与详情，调 `GET /api/v1/clubs/<CLUB_ID>/activities/<AID>` 检查 `version`。 | 1. 发起人 `gqh` 虽无 `clubs.activity.manage`，仍看到「编辑」「取消活动」入口；普通报名按钮不替代管理入口。<br>2. 表单字段完整回填，未回填字段保持原值。<br>3. 发送 `PATCH /clubs/<CLUB_ID>/activities/<AID>`，带 `If-Match: W/"activity-<AID>-v1"` 与修改字段，返回 200；Toast 成功提示；不新增重复活动。<br>4. 列表与详情显示新名称/名额/地点；`version` 变为 2；已报名人数等其他字段不受影响。 | 手工 |
| CLUB-TC-09 | P0 | 正向/权限 | R-07；发起人资源级校验 | 已执行 §2 创建测试活动；`xn` 已报名；发起人 `gqh` 不是种子社团 owner/admin；活动尚未开始 | 1. `gqh` 打开该活动详情，点击「取消活动」。<br>2. 在确认弹窗确认；若页面要求填写取消理由，填写 `[TEST] 发起人取消`。<br>3. 观察列表与活动详情。<br>4. `xn` 刷新活动详情或查询 `activity_signups`。 | 1. 发起人可取消自己发起且未开始的活动，不要求 owner/admin 身份。<br>2. 发送取消请求（模块文档定义的 `POST /clubs/<CLUB_ID>/activities/<AID>/cancel`，body 含 `reason`）；返回 200，`status:"cancelled"`、`affectedSignups:1`、`alreadyCancelled:false`、`version` +1。<br>3. 活动从「进行中」列表消失；活动详情状态 pill「已取消」，显示取消原因（若填写）；报名入口禁用或隐藏。<br>4. `xn` 的报名记录变为 `cancelled`，`joinedCount` 归 0，候补计数归 0。 | 手工 |
| CLUB-TC-10 | P0 | 权限/负向 | R-07；非发起人权限拒绝/`clubs.join` | 已执行 §2 创建测试活动（发起人 `gqh`，未来开始）；登录 `xn`（普通员工，非发起人、非 owner/admin）；`sw`（审核员）可作对照 | 1. `xn` 打开该活动详情，观察操作区。<br>2. 用 `xn` token 调 `PATCH /api/v1/clubs/<CLUB_ID>/activities/<AID>`，带 `If-Match: W/"activity-<AID>-v1"`，body `{"title":"[TEST] 越权修改"}`。<br>3. 用 `xn` token 调 `POST /api/v1/clubs/<CLUB_ID>/activities/<AID>/cancel`，body `{"reason":"[TEST] 越权取消"}`。<br>4. 用 `xn` token 调 `POST .../rsvp`。<br>5. 用 `sw` token 重复步骤 2。 | 1. `xn` 看不到「编辑」「取消活动」；仍能看到并点击「报名参加」。<br>2. 返回 403 `FORBIDDEN_ROLE`；活动标题不变，`version` 不变。<br>3. 返回 403（`FORBIDDEN_ROLE`；若取消接口复用 `CLUB_NOT_HOST`，同为 403，记录实际 code）；活动状态不变。<br>4. 返回 200，普通员工仍可报名（`clubs.join` 不受管理权限影响）。<br>5. `sw` 同样返回 403 `FORBIDDEN_ROLE`；审核员没有活动管理能力。 | 手工 |
| CLUB-TC-11 | P0 | 权限/资源级 | R-07；owner 资源级校验（`clubs.activity.manage` 静态不含） | 已按 §2 由 `admin` 创建 `[TEST] 读书会`，`ownerId=gqh`；`xn` 已在该社团发布一场未来活动；`gqh` 不是 admin，静态权限不含 `clubs.activity.manage` | 1. `gqh` 打开 `[TEST] 读书会` 中 `xn` 发起的活动详情，观察操作区。<br>2. `gqh` 点击「编辑」，修改标题后保存。<br>3. `xn` 再发布一场活动，`gqh` 点击「取消活动」并确认。<br>4. 用 `gqh` token 调 `GET /api/v1/me` 核对权限。 | 1. `gqh` 作为本社团 owner 看到「编辑」「取消活动」，可管理他人发起的活动。<br>2. 发送 `PATCH`，带当前 `If-Match`，返回 200；标题更新、`version` +1。<br>3. 取消返回 200 `status:"cancelled"`；该活动从「进行中」消失，详情显示「已取消」。<br>4. `permissions` 含 `clubs.activity.create`，不含 `clubs.activity.manage`；说明 owner 的管理能力来自 Service 资源级校验，不依赖静态权限码。 | 手工 |
| CLUB-TC-12 | P1 | 权限/正向 | R-07；`clubs.manage`/`clubs.activity.manage` | 登录 `admin`（种子社团 owner，且拥有 `clubs.activity.manage`）；`gqh` 已在种子社团发布测试活动 | 1. `admin` 打开 `gqh` 发起的活动详情。<br>2. 点击「编辑」，修改地点后保存（PATCH 带当前 `If-Match`）。<br>3. `gqh` 再发布一场活动，`admin` 点击「取消活动」并确认。<br>4. `admin` 在任意社团发布活动。 | 1. `admin` 看到「编辑」「取消活动」，可管理本社团全部活动。<br>2. PATCH 返回 200，地点更新、`version` +1。<br>3. 取消返回 200 `status:"cancelled"`；活动从「进行中」消失，详情显示「已取消」。<br>4. `POST` 返回 201，体现 admin 的 `clubs.activity.manage` 与 `clubs.activity.create` 均生效。 | 手工 |
| CLUB-TC-13 | P0 | 正向 | R-07；`clubs.join` | 已执行 §2 创建测试活动（`quota=20`、发布态、未开始）；登录 `xn`；`xn` 未报名 | 1. 打开测试活动详情，观察各区块。<br>2. 点击「报名参加」。<br>3. 刷新页面，观察右侧已报名列表与按钮。<br>4. 点击「取消报名」，再次刷新。 | 1. 面包屑、标题、状态 pill「报名中」、时间、地点、发起人「顾清和」；名额 `0 / 20 人`、进度条、「还剩 20 个名额」、报名截止；「活动说明」显示测试说明；右侧「已报名 0 人」空态。<br>2. 发送 `POST .../rsvp` 200 `{status:"joined", joinedCount:1, waitlistCount:0, idempotentReplay:false}`；Toast「报名成功」；按钮变「取消报名」，名额 `1 / 20`、还剩 19；右侧名单不即时刷新（见 §4）。<br>3. 刷新后按钮仍「取消报名」，右侧「已报名 1 人」并显示「许念」。<br>4. `DELETE .../rsvp` 返回 200 `{status:"cancelled", joinedCount:0, waitlistCount:0, promoted:false}`；Toast「已取消报名」；按钮恢复「报名参加」；刷新后名额 `0 / 20`，右侧恢复空态。 | 手工 |
| CLUB-TC-14 | P0 | 边界/并发 | R-07；`clubs.join` | 已执行 §2 风格的测试活动：`quota=2`、`waitlistEnabled=true`、发布态、未开始、报名截止在未来；`xn`、`zj`、`sw` 均未报名 | 1. `xn` 打开活动详情点击「报名参加」。<br>2. `zj` 打开活动详情点击「报名参加」。<br>3. `sw` 打开活动详情点击「报名参加」。<br>4. `xn` 点击「取消报名」。<br>5. `sw` 刷新活动详情。 | 1. `xn`：200 `status:"joined", joinedCount:1, waitlistCount:0`；Toast「报名成功」。<br>2. `zj`：200 `status:"joined", joinedCount:2, waitlistCount:0`；名额显示 `2/2`，报名按钮区出现「名额已满」样式。<br>3. `sw`：200 `status:"waitlist", waitlistPosition:1, joinedCount:2, waitlistCount:1`；Toast「已加入候补第 1 位」；按钮「取消候补」，显示「候补 1 人」与候补提示。<br>4. `xn` 取消返回 200 `{status:"cancelled", joinedCount:2, waitlistCount:0, promoted:true}`；后端自动把 `sw` 转正（`activity_signups.status` 变 `joined`、`promotedAt` 写入、`promotionCount=1`）。<br>5. `sw` 详情显示 `viewer.status="joined"`、按钮「取消报名」、pill「已报名」；`joinedCount=2`、`waitlistCount=0`。候补位次以报名接口响应/Toast 为准，刷新后详情可能为 `null`（见 §4）。 | 手工 |
| CLUB-TC-15 | P1 | 边界 | R-07；`clubs.join` | 测试活动：`quota=2`、`waitlistEnabled=false`、发布态、未开始；`xn`、`zj` 已报名（`joinedCount=2`） | 1. 登录 `sw`，打开该活动详情。<br>2. 观察按钮与提示文案。<br>3. 用 `sw` token 调 `POST /api/v1/clubs/<CLUB_ID>/activities/<AID>/rsvp`。<br>4. 返回社团活动列表查看卡片按钮。 | 1. 页面可打开。<br>2. 按钮「名额已满」且 `disabled`；提示「名额已满，本次未开放候补。」；名额区显示「名额已满」。<br>3. 返回 409 `{ code: "ACTIVITY_FULL", message: "名额已满" }`。<br>4. 卡片按钮显示「已满」且禁用。 | 手工 |
| CLUB-TC-16 | P1 | 边界 | R-07；`clubs.join` | 已创建发布态测试活动（开始时间在未来，创建时未传 `rsvpDeadlineAt`）；`xn` 未报名 | 1. 登录 `xn`，打开该活动详情，核对报名截止时间。<br>2. 执行 SQL `UPDATE activities SET rsvp_deadline_at = now() - interval '1 hour' WHERE id='<AID>';`，刷新详情。<br>3. 观察按钮与截止文案。<br>4. 用 `xn` token 调 `POST .../rsvp`。 | 1. 未传 `rsvpDeadlineAt` 时，报名截止默认为开始前 24 小时，详情显示该时间。<br>2. SQL 更新成功，页面显示报名已截止。<br>3. 按钮「报名参加」为 `disabled`；名额区显示报名截止时间；若前端展示禁用原因，应为「报名已截止」。<br>4. 返回 409 `{ code: "ACTIVITY_RSVP_CLOSED", message: "已过报名截止时间" }`。 | 手工 |
| CLUB-TC-17 | P1 | 已知限制/边界 | R-07；`clubs.read`/`clubs.join` | 已创建发布态测试活动（开始时间在未来）；执行 SQL `UPDATE activities SET start_at = now() - interval '1 hour', end_at = now() + interval '1 hour' WHERE id='<AID>';`，`status` 保持 `published` | 1. 刷新活动详情，观察状态 pill 与报名按钮。<br>2. 用 `xn` token 调 `POST .../rsvp`。<br>3. 用发起人 `gqh` 打开详情，观察编辑/取消入口。<br>4. 收集列表筛选结果。 | 1. 状态 pill 仍为「报名中」——活动状态不会自动从 `published` 推进到 `ongoing`/`ended`（见 §4）；报名按钮因已开始而禁用。<br>2. 返回 409 `{ code: "ACTIVITY_ALREADY_STARTED", message: "活动已开始，无法报名" }`。<br>3. 发起人的「编辑」「取消活动」入口不显示或禁用；若绕过前端直接调接口，预期 409 `ACTIVITY_INVALID_STATE`。<br>4. 列表按开始/结束时间划分进行中/已结束，不依赖 `status` 字段；记录实际表现，不作为本用例失败。 | 手工 |
| CLUB-TC-18 | P1 | 空态 | R-07；`clubs.activity.create` | 由 `admin` 通过 API 创建一个不带活动的 `[TEST] 空社团`；登录 `gqh` | 1. 直接访问 `/clubs/<空社团ID>`。<br>2. 观察当前俱乐部头部与活动区。<br>3. 点击页头「发布活动」，确认所属俱乐部预选空社团。<br>4. 填写并发布 `[TEST] 空态后首个活动`。<br>5. 在活动列表（默认「进行中」筛选）观察活动区。 | 1. 工作区正常加载，顶部 Tabs 含该空社团且当前项高亮。<br>2. 头部显示空社团信息；活动区显示空态提示（如「这个俱乐部还没有活动」）；页头「发布活动」仍可见。<br>3. 发布表单「所属俱乐部」预选《[TEST] 空社团》。<br>4. `POST` 返回 201，Toast 成功提示。<br>5. 空态消失，新活动出现在活动列表顶部。 | 手工 |
| CLUB-TC-19 | P1 | 负向/空态 | R-07；`clubs.read` | 登录 `gqh` | 1. 访问 `/clubs/00000000-0000-0000-0000-000000000000`。<br>2. 点击空态返回按钮。<br>3. 访问 `/clubs/<CLUB_ID>/activities/00000000-0000-0000-0000-000000000000`。<br>4. 点击空态返回按钮。 | 1. 接口 404 `CLUB_NOT_FOUND`；页面空态提示社团/俱乐部不存在或无权查看（如「社团不存在或无权查看」），说明链接可能已失效，并提供返回按钮。<br>2. 跳转 `/clubs`，单页工作区恢复默认第一个俱乐部。<br>3. 接口 404 `ACTIVITY_NOT_FOUND`；页面空态提示活动不存在或无权查看，说明活动可能已被取消、归档，并提供返回按钮。<br>4. 跳转 `/clubs/<CLUB_ID>`，恢复对应社团工作区。 | 手工 |
| CLUB-TC-20 | P1 | 视觉/响应式 | R-15；`clubs.read` | 登录 `gqh`；至少存在种子社团与 `[TEST] 读书会`；活动详情含较长标题/地点 | 1. 视口 1440×900 访问 `/clubs`，观察 Tabs、俱乐部头部与活动列表。<br>2. 缩到 1024×768 再观察。<br>3. 缩到 390×844 与 375×667，观察 Tabs、头部、活动卡、发布弹窗。<br>4. 在 375px 打开活动详情。 | 1. 1440：Tabs 单行，俱乐部头部操作区右对齐，活动卡单列；**不是三列大卡片网格**。<br>2. 1024：Tabs 过宽时在自身容器横向滚动；页面无横向滚动；活动卡单列。<br>3. 390/375：俱乐部头部纵向排列，俱乐部头部的加入按钮全宽且触控热区 ≥44px；页头「发布活动」按钮可见、可点击；Tabs 横向滚动不换行；活动卡“日期块 + 正文”换行，底部操作区两端对齐；发布弹窗适应视口、可滚动；页面无横向滚动。<br>4. 活动详情 ≤980px 单列，右侧「已报名」区移到正文后；≤700px 头部换行、主按钮全宽；无横向滚动。 | 手工 |
| CLUB-TC-21 | P1 | 权限/接口 | R-07；`clubs.read`/`clubs.activity.create` | 用 `gqh` token 通过 API 创建 `publish:false` 的 `[TEST] 草稿可见性`，记录 `AID`；登录 `gqh`、`xn`、`admin` | 1. 用 `gqh` token 调 `GET /api/v1/clubs/<CLUB_ID>/activities?status=draft`。<br>2. 用 `xn` token 调同一接口。<br>3. 用 `admin` token 调同一接口。<br>4. 用 `gqh` token 调 `GET /api/v1/clubs/<CLUB_ID>/activities/<AID>`。 | 1. 返回 200，`items` 含自己发起的草稿。<br>2. 返回 200 且 `items` 不含该草稿（若实现选择拒绝，则为 403 `FORBIDDEN_ROLE`）；**不得返回他人草稿**，这是本次修复口径。<br>3. 返回 200，`items` 含该草稿（admin 可管理全部；owner 同 admin，资源级校验见 CLUB-TC-11）。<br>4. 返回 200，发起人可读自己的草稿；草稿详情对非发起人的可见性不在本次修复口径内，若仍可读见 §4 记录。 | 手工 |
| CLUB-TC-22 | P2 | 范围/负向 | R-07；`clubs.read` | 登录 `gqh`；打开任一活动详情 | 1. 检查活动详情操作区与页面导航。<br>2. 检查 `/clubs` 与全局导航是否有名单、导出、签到、活动管理后台入口。<br>3. 直接访问 `/admin/clubs`。 | 1. 活动详情只有报名/取消报名；发起人/owner/admin 额外有编辑/取消活动；**没有**「名单」「导出 CSV」「签到台」按钮。<br>2. 不出现名单查看、CSV 导出、签到台、`/admin/clubs` 入口。<br>3. 不渲染管理端页面（404/未找到）；以上均为本次未实现范围，不作为缺陷（见 §4）。 | 手工 |

## 4. 备注/已知限制

1. **实现范围与新模型（按本次验收口径）**：
   - 前端为原型式单页工作区（`/clubs` 与 `/clubs/:id` 共用）+ 活动详情页；**没有名单查看、CSV 导出、签到台、`/admin/clubs` 管理端**，活动详情也不提供这些按钮或入口。不要再按旧用例寻找三列社团大卡片、独立「社团详情」列表页或后台活动管理页。
   - 活动发布、编辑、取消已在前端提供：页头「发布活动」对所有登录角色可见；发起人可编辑/取消自己发起且未开始的活动；本社团 owner/admin 可编辑/取消本社团全部活动。归档、名单、导出、签到、管理端仍未实现，也不应在文档中写成已有按钮或接口。
   - 活动状态机未自动推进：没有定时任务把已开始活动置为 `ongoing`、已结束置为 `ended`；列表按 `startAt`/`endAt` 与 `now` 划分 `upcoming/past`，但活动自身 `status` 可能仍为 `published`。前端活动卡对 `published` 可能继续显示「报名中」，即使已开始/已过报名截止，按钮仅置灰；`rsvpDisabledReason` 未必在 UI 展示（CLUB-TC-17、CLUB-TC-16）。
   - 活动详情的报名名单只在首次加载时获取；在详情页完成报名/取消后，顶部名额与按钮即时更新，但右侧「已报名」列表需刷新页面才更新（CLUB-TC-13）。
   - 活动 `waitlistPosition` 在详情 `viewer.waitlistPosition` 中后端始终返回 `null`（`getActivity` 硬编码），但报名接口 `POST .../rsvp` 返回的 `waitlistPosition` 正确；列表卡片使用的 `activity.waitlistPosition` 也可能为 `null`。因此候补位次在刷新后的详情/列表中可能显示「—」或空，只有报名成功 Toast 与报名接口响应中有准确位次。用例 CLUB-TC-14 以报名接口响应和 Toast 为准。
   - 取消报名截止时间：`min(max(rsvpDeadlineAt 或开始前24h, 转正后2h), startAt)`；转正后 2 小时内取消不触发递补，只释放名额。活动开始后发起人/owner/admin 的编辑/取消入口不可用，服务端以 `ACTIVITY_INVALID_STATE` 拒绝（CLUB-TC-17）。
   - `clubs.activity.create` 为全员默认权限，employee/reviewer/ceo/admin 均可在任意社团发起活动，不要求先加入；`clubs.activity.manage` 仍只静态授予 `admin`，本社团 owner 的管理能力由 Service 按 `clubs.owner_id`（与 `club_members.role='owner'` 同步）做资源级校验，不依赖静态角色授权。前端不能只用 `usePermission().can('clubs.activity.manage')` 判断编辑/取消入口，应结合活动发起人 `createdBy.id` 与社团 `canManage`/owner 信息（CLUB-TC-04、CLUB-TC-08、CLUB-TC-11）。
   - 草稿可见性本次按修复口径验收：`GET /clubs/:id/activities?status=draft` 仅发起人/owner/admin 可见；普通员工不得读到他人草稿（返回空列表或 403，CLUB-TC-21）。若仍能读取他人草稿，记为缺陷而不是已知限制。草稿详情对非发起人的过滤不在本次明确修复口径内，测试时单独记录实际表现。
   - `updateActivity` 的 `If-Match` 校验是可选的（不传则跳过），且仅用正则提取 `v(\d+)`；前端编辑活动时发送 `W/"activity-{id}-v{version}"`，正常匹配。并发修改仍需按 CLUB-TC-08/CLUB-TC-11 的版本号验证。
   - 社团列表返回 `category:null`，前端如展示分类则回退「综合」；种子社团 `icon="run"`，Tabs/头部图标直接显示字符串 `run` 而非单字，属于种子数据表现。
2. **测试清理**：社团没有删除接口，`DELETE` 清理需走 SQL；测试活动优先用 `[TEST]` 前缀独立创建，避免修改种子活动《周三夜跑 · 滨江线》的报名计数。若曾用种子活动测试，需同时清理 `activity_signups` 并把 `activities.joined_count/waitlist_count` 复位为 0；若曾加入种子社团，确认 `gqh` 已退出或重新执行种子。
3. **通知联动**：报名/候补/取消仅写 Outbox 事件（`activity.joined`、`activity.cancelled` 等），当前通知模块未消费这些事件，测试通知不会在本模块用例中产生站内信；通知侧验证见 [`notifications.md`](notifications.md)。
4. **积分联动**：v1.0 临时口径为报名成功 +3、候补中 0、候补转正 +3、取消不扣回，由积分 Worker 消费 `activity.joined`（`status=joined`）映射为 `activity_attended`；不要求签到，前端也没有签到入口。用例见 [`points.md`](points.md) POINTS-TC-18/19。
5. **执行记录**：失败时记录环境、账号、请求 URL/body、响应体与截图，并注明是否命中上述已知限制。
