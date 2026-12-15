# 通知手工测试用例

## 1. 文档元信息

| 项 | 内容 |
|---|---|
| 对应模块文档 | [`doc/modules/19-通知.md`](../modules/19-通知.md) |
| 页面路由 | `/notifications`（通知中心）；顶栏铃铛位于全局顶栏 `Topbar.vue`，点击跳转 `/notifications` |
| 前端代码 | `apps/web/src/features/notifications/pages/NotificationsPage.vue`、`components/NotificationPreferences.vue`、`components/NotificationRow.vue`、`meta.ts`、`types.ts`、`api.ts`；顶栏 `apps/web/src/layout/Topbar.vue`、未读徽标 `apps/web/src/stores/badge.ts` |
| 后端代码 | `apps/api/src/modules/notifications/notifications.controller.ts`、`notifications.service.ts`、`dto.ts` |
| 路由文件 | `apps/web/src/app/router/routes/notifications.ts` |
| 权限码 | `notifications.read`、`notifications.preference.write`（全员默认拥有）；`notifications.admin.replay` 已定义但未使用；`POST /notifications/process-outbox` 需 `admin.access` |
| 测试账号 | 种子账号见 [`doc/test/README.md`](README.md)。普通员工 `gqh`、`zj`（密码 `123456`）用于列表/已读/偏好与跨用户隔离；`admin` / `admin123` 用于 `process-outbox`；`sw` 可作辅助账号 |
| 前置条件 | API `http://localhost:3000/api/v1`、Web `http://localhost:5173` 已启动且已执行种子数据；**种子数据不包含任何通知**，需按 §2 生成测试通知；API 未开启 `QA_PRE_MODERATION=true`（默认关闭，提问直接发布，便于端到端触发通知）；数据库 `bd_culture`（`bd / bd`）可访问；本机 Redis 可选 |
| 测试数据约定 | SQL 造数标题统一加 `[TEST]` 前缀；端到端用例通过「问答回答」真实触发通知；写操作在用例最后一步清理，清理 SQL 见 §2 |

> 关键实现口径：
> - 通知类型共 18 种（`packages/shared/src/enums.ts` 的 `NOTIFICATION_TYPES`），前端按 9 个分组筛选；必达类型 6 种：`review.passed`、`review.rejected`、`qa.accepted`、`activity.waitlist`、`activity.cancelled`、`honor.result`。
> - 未读数 `GET /notifications/unread-count` 与列表返回的 `unreadCount` 走 Redis 缓存 `notification:unread:<userId>`（TTL 300 秒）。**通过 SQL 直接插入通知后，若本机 Redis 正在运行，需要执行 `redis-cli DEL notification:unread:<userId>`（或等待 5 分钟 / 重启 API）**；通知列表本身直接查库，不受缓存影响。
> - 顶栏徽标 `badge.unread` 只由通知页 `NotificationsPage` 拉取并写入，全局没有轮询；首次登录进入其他页面时徽标不显示，进入 `/notifications` 后才同步。

## 2. 测试数据准备与清理

### 2.1 端到端生成通知（问答回答触发）

当前后端在 `apps/api/src/modules/qa/qa.service.ts` 中直接 `prisma.notification.create` 写入通知，最容易通过 UI 稳定生成：

1. 登录 `gqh` → `/qa/new` 发布问题（标题 ≥5 字、描述 ≥10 字）。
2. 登录 `zj` → 打开该问题详情 → 在「写下你的回答」提交回答。
3. 登录 `gqh` → `/notifications` 即可看到类型 `qa.answer` 的通知（标题「你的问题有了新回答」，正文「有人回答了「<问题标题>」」，链接 `/qa/<问题ID>#answer-<回答ID>`）。
4. 若 `gqh` 采纳 `zj` 的回答，会给 `zj` 生成必达类型 `qa.accepted` 通知。

### 2.2 SQL 夹具（精确控制类型、已读态、时间）

```sql
-- 以顾清和（gqh）为例：2 条未读 + 1 条已读
WITH u AS (SELECT id FROM users WHERE username = 'gqh')
INSERT INTO notifications (id, user_id, type, title, body, link, channel, template_version, read_at, created_at)
SELECT gen_random_uuid(), u.id, v.type, v.title, v.body, v.link, 'inapp', 1,
       CASE WHEN v.is_read THEN now() - interval '10 minutes' ELSE NULL END,
       now() - (v.ord || ' minutes')::interval
FROM u
CROSS JOIN (VALUES
  (1, 'qa.answer',     '[TEST] 你的问题有了新回答', '有人回答了「测试问题」', '/home',  false),
  (2, 'forum.comment', '[TEST] 有人评论了你的帖子', '来看看新的回复',       '/docs',  false),
  (3, 'system.notice', '[TEST] 系统维护通知',       '今晚 23:00 维护',      '/home',  true)
) AS v(ord, type, title, body, link, is_read);

-- 21 条通知（分页用）
WITH u AS (SELECT id FROM users WHERE username = 'gqh')
INSERT INTO notifications (id, user_id, type, title, body, link, channel, template_version, created_at)
SELECT gen_random_uuid(), u.id, 'system.notice', '[TEST] 批量通知 ' || g, '用于分页测试', '/notifications', 'inapp', 1,
       now() - (g || ' minutes')::interval
FROM u CROSS JOIN generate_series(1, 21) AS g;

-- 100 条未读通知（99+ 徽标用）
WITH u AS (SELECT id FROM users WHERE username = 'gqh')
INSERT INTO notifications (id, user_id, type, title, body, link, channel, template_version, created_at)
SELECT gen_random_uuid(), u.id, 'system.notice', '[TEST] 未读通知 ' || g, '用于徽标边界测试', '/notifications', 'inapp', 1,
       now() - (g || ' minutes')::interval
FROM u CROSS JOIN generate_series(1, 100) AS g;
```

```sql
-- 清理 [TEST] 通知与偏好
DELETE FROM notifications WHERE title LIKE '[TEST]%';
DELETE FROM notification_preferences WHERE user_id = (SELECT id FROM users WHERE username = 'gqh');
-- 若本机 Redis 在运行，清缓存（把 <USER_ID> 替换为 gqh 的用户 ID）
-- redis-cli DEL notification:unread:<USER_ID>
```

## 3. 用例表

| 用例 ID | 优先级 | 类型 | 关联需求/权限 | 前置条件 | 操作步骤 | 预期结果 | 自动化 |
|---|---|---|---|---|---|---|---|
| NOTIFY-TC-01 | P0 | 正向 | R-14/R-05；`notifications.read` | 登录 `gqh`；清理 `gqh` 既有未读通知（或用干净账号），并清理 Redis 未读缓存 | 1. `gqh` 访问 `/qa/new`，问题标题填 `[TEST] 通知触发问题`，问题描述填 `这是一条用于验证通知生成流程的测试问题描述。`，点击「发布问题」；记录地址栏 `/qa/<QID>`。<br>2. 退出并登录 `zj`，打开 `/qa/<QID>`，在「写下你的回答」输入 `[TEST] 这是测试回答，用于触发通知。`，点击「发布回答」。<br>3. 退出并登录 `gqh`，点击顶栏铃铛（`aria-label="通知"`）进入 `/notifications`。<br>4. 观察通知列表并点击该通知行。<br>5. 返回 `/notifications` 再观察。 | 1. Toast「问题已发布」；问题详情可访问。<br>2. Toast「回答已发布」；后端 `qa.service.ts` 写入一条通知。<br>3. 请求 `GET /notifications?limit=20` 返回该条通知：`type:"qa.answer"`、`title:"你的问题有了新回答"`、`body:"有人回答了「[TEST] 通知触发问题」"`、`link:"/qa/<QID>#answer-<AID>"`、`readAt:null`；页面标题「通知」，说明「你有 1 条未读通知。」；tab「全部 1」「未读 1」；行内显示类型 pill「新回答」、相对时间、标题、正文、未读圆点与浅色底；顶栏铃铛徽标显示 `1`。<br>4. 发送 `POST /notifications/<NID>/read`（200，返回 `readAt` 与 `unreadCount`）；路由跳转 `/qa/<QID>#answer-<AID>`；页面定位到该回答。<br>5. 通知变为已读（无圆点、无浅色底），说明变为「所有通知都已读完，安心做手上的事。」，顶栏徽标消失。测试结束删除该通知（行内垃圾桶或 SQL），并删除测试问题/回答。 | 手工 |
| NOTIFY-TC-02 | P0 | 正向 | R-14；`notifications.read` | 执行 §2.2 的 3 条夹具（`gqh`：2 未读 + 1 已读），并清理 Redis 未读缓存 | 1. 登录 `gqh`，访问 `/notifications`。<br>2. 观察页头说明、tabs、列表行样式与类型 pill。<br>3. 点击「未读」tab。<br>4. 点击「全部」tab。<br>5. 用 `gqh` token 调 `GET /api/v1/notifications?limit=20` 与 `GET /api/v1/notifications/unread-count`。 | 1. 请求 `GET /notifications?limit=20` 返回 `items` 3 条（按 `createdAt DESC`）、`total:3`、`unreadCount:2`、`nextCursor:null`；说明「你有 2 条未读通知。」；tabs「全部 3」「未读 2」。<br>2. 两条未读行有浅色底（`is-unread`）、标题加粗、右侧未读圆点；已读行无圆点；类型 pill 分别为「新回答」「评论」「系统公告」；顶栏徽标显示 `2`。<br>3. 请求 `GET /notifications?unread=true&limit=20`，只返回 2 条未读；URL 变为 `/notifications?unread=1`。<br>4. 恢复 3 条；URL 移除 `unread`。<br>5. 列表接口 `total:3, unreadCount:2`；`unread-count` 返回 `{unreadCount:2, updatedAt}`。 | 手工 |
| NOTIFY-TC-03 | P0 | 正向 | R-14；`notifications.read` | 执行 §2.2 的 3 条夹具（`gqh`），清理 Redis 缓存 | 1. 登录 `gqh` 进入 `/notifications`。<br>2. 点击标题为 `[TEST] 你的问题有了新回答` 的未读行（`link=/home`）。<br>3. 再点击标题为 `[TEST] 有人评论了你的帖子` 的未读行（`link=/docs`）。<br>4. 返回 `/notifications`，点击已读行 `[TEST] 你的问题有了新回答`。 | 1. 初始未读 2，顶栏徽标 `2`。<br>2. 先发 `POST /notifications/<NID>/read` 200 `{id, readAt, unreadCount:1}`，随后路由跳转 `/home`；该行标记已读，徽标 `1`。<br>3. 发送 `POST /notifications/<NID2>/read` 200 `unreadCount:0`，路由跳转 `/docs`；徽标消失。<br>4. 返回通知页：两条均无未读圆点；点击已读行**不发送** `POST .../read`，直接跳转 `/home`。 | 手工 |
| NOTIFY-TC-04 | P0 | 正向 | R-14；`notifications.read` | 执行 §2.2 的 3 条夹具（`gqh`，均未读，可将夹具 `is_read` 全设为 `false`），清理 Redis 缓存 | 1. 登录 `gqh` 进入 `/notifications`。<br>2. 观察「全部已读」按钮与未读数。<br>3. 点击「全部已读」。<br>4. 点击「未读」tab，再点击空态「查看全部」。 | 1. 说明「你有 3 条未读通知。」；「全部已读」可用；徽标 `3`。<br>2. 发送 `POST /notifications/read-all`，body `{}`，返回 200 `{updatedCount:3, unreadCount:0, readAt}`；Toast「已全部标记为已读」。<br>3. 说明变「所有通知都已读完，安心做手上的事。」；「全部已读」变为禁用；所有行无圆点/浅色底；徽标消失。<br>4. 「未读」tab 请求 `unread=true` 返回 `items:[]`，显示空态标题「没有未读通知」，按钮「查看全部」；点击后回到「全部」tab（query 清除），显示 3 条已读通知。 | 手工 |
| NOTIFY-TC-05 | P0 | 正向 | R-14；`notifications.read` | 执行 §2.2 的 3 条夹具（2 未读 + 1 已读），清理 Redis 缓存 | 1. 登录 `gqh` 进入 `/notifications`。<br>2. 鼠标悬停在第一条未读行，点击右侧垃圾桶按钮（`aria-label="删除通知"`）。<br>3. 再删除一条已读行。<br>4. 删除剩余全部行（或切换到剩余行继续删除）。<br>5. 用 SQL 查 `notifications.deleted_at`。 | 1. 初始 3 条、未读 2、徽标 2。<br>2. 悬停显示垃圾桶；点击发送 `DELETE /notifications/<NID>` 返回 204；Toast「通知已删除」；行从列表移除；未读数变 1，徽标 `1`。<br>3. 删除已读行返回 204，Toast「通知已删除」；未读数不变（仍为 1），徽标不变。<br>4. 删除最后一条未读后未读数变 0、徽标消失；列表为空时显示空态标题「还没有通知」、说明「有新动态时会在这里提醒你。」。<br>5. 被删除记录 `deleted_at` 非空（软删除），`GET /notifications` 不再返回。 | 手工 |
| NOTIFY-TC-06 | P1 | 正向/空态 | R-14；`notifications.read` | SQL 为 `gqh` 插入 4 条不同通知：`qa.answer`（未读）、`forum.comment`（未读）、`card.received`（已读）、`system.notice`（已读），标题均以 `[TEST]` 开头；清理 Redis 缓存 | 1. 登录 `gqh` 进入 `/notifications`。<br>2. 点击类型 pill「问答」。<br>3. 点击类型 pill「评论」。<br>4. 点击「未读」tab。<br>5. 点击类型 pill「荣誉」（无数据）。<br>6. 点击空态按钮「查看全部」。<br>7. 点击「全部类型」。 | 1. 显示 4 条；类型 pill 列表为「全部类型」「审核」「评论」「问答」「卡片」「活动」「关怀」「荣誉」「知识库」「系统」。<br>2. 请求 `GET /notifications?type=qa.answer,qa.mention,qa.accepted&limit=20`；只显示 `qa.answer` 1 条；URL `?type=qa`；pill 高亮。<br>3. 请求 `type=forum.comment,forum.mention`；只显示 `forum.comment`；URL `?type=comment`。<br>4. 请求同时带 `unread=true&type=forum.comment,forum.mention`；只显示未读的 `forum.comment`；URL 同时含 `unread=1&type=comment`。<br>5. 请求 `type=honor.result` 返回空；tab 为「未读」时空态标题「没有未读通知」，说明含「「荣誉」分类下暂无通知。」，按钮「查看全部」。<br>6. 清空 tab 与类型筛选（query 无 `unread`/`type`），恢复 4 条。<br>7. 恢复全部类型列表。 | 手工 |
| NOTIFY-TC-07 | P1 | 边界 | R-14；`notifications.read` | 执行 §2.2 的 21 条夹具（`gqh`），清理 Redis 缓存 | 1. 用 `gqh` token 调 `GET /api/v1/notifications?limit=20`。<br>2. 登录 `gqh` 进入 `/notifications`。<br>3. 滚动到底部点击「加载更多」。<br>4. 再检查底部文案。 | 1. 返回 200，`items` 20 条，`nextCursor` 非空字符串，`total:21`，`unreadCount:21`。<br>2. 页面显示 20 行，底部出现「加载更多」按钮。<br>3. 发送 `GET /notifications?limit=20&cursor=<nextCursor>`，返回 1 条，`nextCursor:null`；列表追加到 21 行，「加载更多」消失。<br>4. 底部显示「没有更多了」。 | 手工 |
| NOTIFY-TC-08 | P2 | 边界 | R-14；`notifications.read` | 执行 §2.2 的 100 条未读夹具（`gqh`），清理 Redis 缓存 | 1. 用 `gqh` token 调 `GET /api/v1/notifications/unread-count`。<br>2. 登录 `gqh` 进入 `/notifications`。 | 1. 返回 `{unreadCount:100, updatedAt}`。<br>2. 页头说明「你有 100 条未读通知。」；tab「未读 100」；顶栏铃铛徽标显示 `99+`（`unreadLabel` 上限）；首屏列表 20 条。 | 手工 |
| NOTIFY-TC-09 | P0 | 正向 | R-14；`notifications.read`/`notifications.preference.write` | 登录 `gqh`；位于 `/notifications`；偏好为初始状态（无记录） | 1. 点击右侧「通知设置」卡片头部展开。<br>2. 观察分组、必达标记与开关默认值。<br>3. 将「评论」开关关闭，观察「保存设置」按钮。<br>4. 点击「保存设置」。<br>5. 刷新页面后再次展开「通知设置」。 | 1. 发送 `GET /notifications/preferences`；卡片从折叠变为展开，标题「通知设置」，说明「按类型开关，设置免打扰时段」。<br>2. 分组依次为「审核」「评论」「问答」「卡片」「活动」「关怀」「荣誉」「知识库」「系统」；共 18 个类型行；必达类型（审核通过、审核驳回、回答被采纳、候补转正、活动取消、荣誉榜）显示锁图标与「必达」，开关为开且禁用；其余默认开；免打扰时段默认开启 `22:00` 至 `08:00`，hint「22:00—08:00 仅站内信，企微消息将在 08:00 后发送」。<br>3. 开关变关，「保存设置」由禁用变为可用。<br>4. 发送 `PATCH /notifications/preferences`，header `If-Match: W/"notif-pref-<version>"`，body `{types:[{type:"forum.comment",enabled:false}],quietHours:{enabled:true,start:"22:00",end:"08:00"}}`；返回 200；Toast「通知偏好已保存」；按钮恢复禁用（dirty 为 false）。<br>5. 刷新后展开，「评论」开关仍为关；接口返回 `forum.comment.enabled:false`。清理：重新打开并保存，或执行 §2 SQL 删除偏好。 | 手工 |
| NOTIFY-TC-10 | P1 | 正向/边界 | R-14；`notifications.preference.write` | 登录 `gqh`；位于 `/notifications` 且偏好面板已展开 | 1. 将免打扰「开始」改为 `08:00`（与结束相同）。<br>2. 将「结束」改为 `09:00`，点击「保存设置」。<br>3. 刷新页面展开偏好，确认时间；关闭「免打扰时段」开关并保存。<br>4. 刷新页面展开偏好，再打开免打扰开关观察时间。<br>5. 用 `gqh` token 调 `PATCH /api/v1/notifications/preferences`，body `{"quietHours":{"enabled":true,"start":"10:00","end":"10:00"}}`；再传 `start:"25:00"`。 | 1. 面板内显示错误「免打扰起止时间不能相同」，「保存设置」禁用。<br>2. 错误消失，按钮可用；`PATCH` 返回 200，`quietHours:{enabled:true,start:"08:00",end:"09:00",timezone:"Asia/Shanghai"}`；Toast「通知偏好已保存」；刷新后仍为 `08:00—09:00`。<br>3. 开关关闭后时间输入框隐藏；保存返回 200，`PATCH` 响应 `quietHours.enabled:false`（响应中 `start/end` 仍回显提交值 `08:00/09:00`）。<br>4. 刷新后 `GET /preferences` 返回 `enabled:false`、`start:"22:00"`、`end:"08:00"`；页面开关为关、时间隐藏；重新打开开关时时间显示默认 `22:00—08:00`。<br>5. 返回 422 `{ code: "NOTIFICATION_INVALID_TIME_RANGE", message: "免打扰起止时间不能相同" }`；格式非法返回 422 `VALIDATION_FAILED`。测试结束恢复默认开启 `22:00—08:00` 或清理偏好。 | 手工 |
| NOTIFY-TC-11 | P1 | 权限/负向 | R-14；`notifications.preference.write` | 登录 `gqh`；偏好面板已展开 | 1. 找到「审核通过」行，尝试点击其开关。<br>2. 用 `gqh` token 调 `PATCH /api/v1/notifications/preferences`，body `{"types":[{"type":"review.passed","enabled":false}]}`。<br>3. 调 `PATCH`，body `{"types":[{"type":"foo.bar","enabled":true}]}`。<br>4. 调 `GET /api/v1/notifications/preferences`。 | 1. 该行显示「必达」锁图标，开关为开且 `disabled`，点击无变化；其余 5 个必达类型（审核驳回、回答被采纳、候补转正、活动取消、荣誉榜）同样不可关闭。<br>2. 返回 422 `{ code: "NOTIFICATION_TYPE_REQUIRED", message: "此类通知不可关闭" }`。<br>3. 返回 422 `{ code: "NOTIFICATION_PREFERENCE_INVALID", message: "未知的通知类型" }`。<br>4. `types` 中 `review.passed` 仍为 `{enabled:true, mandatory:true}`，其他类型未被破坏。 | 手工 |
| NOTIFY-TC-12 | P1 | 并发/边界 | R-14；`notifications.preference.write` | 登录 `gqh`；在两个浏览器标签页（或两个浏览器上下文）同时打开 `/notifications` 并展开「通知设置」 | 1. 在标签页 A 关闭「评论」开关，点击「保存设置」并等待成功。<br>2. 在标签页 B（仍持有旧版本）关闭「卡片」开关，点击「保存设置」。<br>3. 观察标签页 B 的提示与表单。 | 1. A 保存成功（`PATCH` 200，Toast「通知偏好已保存」），版本号递增。<br>2. B 发送 `PATCH /notifications/preferences` 时 `If-Match` 为旧版本，后端返回 409 `{ code: "CONFLICT_VERSION", message: "通知偏好已被修改，请刷新后重试" }`。<br>3. 前端识别 `CONFLICT_VERSION`，Toast 警告「偏好已在别处更新，已刷新为最新值」，并重新 `GET /notifications/preferences`；表单刷新为最新值（「评论」为关，「卡片」保持原值），未覆盖 A 的修改。 | 手工 |
| NOTIFY-TC-13 | P0 | 权限 | R-14；`notifications.read` | 执行 §2.2 为 `gqh` 插入至少 1 条通知，记录 ID `NID`；登录 `zj` | 1. 用 `zj` token 调 `GET /api/v1/notifications?limit=20`。<br>2. 用 `zj` token 调 `POST /api/v1/notifications/<NID>/read`。<br>3. 用 `zj` token 调 `DELETE /api/v1/notifications/<NID>`。<br>4. 用 `admin` token 调 `POST /api/v1/notifications/<NID>/read`。<br>5. 不携带 token 调 `GET /api/v1/notifications`；浏览器未登录访问 `/notifications`。 | 1. 返回 `zj` 自己的通知（不含 `NID`）。<br>2. 返回 404 `{ code: "NOTIFICATION_NOT_FOUND", message: "通知不存在或无权查看" }`。<br>3. 返回 404 `NOTIFICATION_NOT_FOUND`。<br>4. 返回 404（通知数据范围为 `self`，管理员也不能读取/操作他人通知）。<br>5. 接口返回 401 `{ code: "AUTH_UNAUTHORIZED" }`；页面重定向 `/login?redirect=/notifications`。 | 手工 |
| NOTIFY-TC-14 | P1 | 边界 | R-14；`notifications.read` | 用 §2.2 夹具为 `gqh` 插入 3 条未读通知（`created_at` 分别为 1、2、3 分钟前），记录 ID `N1`（最新）、`N2`、`N3`；清理 Redis 缓存 | 1. 用 `gqh` token 连续两次调用 `POST /api/v1/notifications/<N1>/read`。<br>2. 调 `POST /api/v1/notifications/read-all`，body `{"before":"2099-01-01T00:00:00Z"}`。<br>3. 调 `POST /api/v1/notifications/read-all`，body `{"before":"2020-01-01T00:00:00Z"}`。<br>4. 调 `POST /api/v1/notifications/read-all`，body `{"before":"<当前时间-90秒的ISO>"}`。<br>5. 调 `GET /api/v1/notifications?unread=true`。 | 1. 第一次返回 200，`readAt` 为当前时间，`unreadCount` 由 3 变 2；第二次返回相同 `readAt`，`unreadCount` 仍为 2（幂等，不重复更新）。<br>2. 返回 422 `{ code: "NOTIFICATION_INVALID_TIME_RANGE", message: "全部已读时间不合法" }`。<br>3. 返回 200 `{updatedCount:0, unreadCount:2, readAt}`。<br>4. 返回 200 `{updatedCount:2, unreadCount:0, readAt}`（只标记早于 cutoff 的 `N2`、`N3`）。<br>5. 返回 `items: []`，`unreadCount:0`（`N1` 已在步骤 1 标记，`N2`/`N3` 在步骤 4 标记）。 | 手工 |
| NOTIFY-TC-15 | P1 | 视觉/响应式 | R-15；`notifications.read` | 执行 §2.2 夹具（`gqh`），清理 Redis 缓存 | 1. 桌面 1440px 登录 `gqh` 访问 `/notifications`。<br>2. 缩小到 800px、375px 观察。<br>3. 在 375px 下观察未读行、删除按钮与偏好面板。 | 1. 两栏布局：左侧通知列表、右侧 320px 固定宽偏好面板（sticky）；未读行浅色底、加粗标题、右侧圆点；桌面删除按钮默认隐藏，悬停行时出现。<br>2. ≤980px 变单列，右侧偏好面板与提示卡移到列表下方；≤700px 工具栏吸顶（`sticky`），列表行内边距收窄；无横向滚动。<br>3. 移动端删除按钮常显（`opacity:1`）；偏好面板分组与开关不溢出，免打扰时间输入纵向排列且占满宽度。 | 手工 |
| NOTIFY-TC-16 | P1 | 错误态 | R-14；`notifications.read` | 登录 `gqh`；已进入 `/notifications` | 1. 打开浏览器 DevTools Network，屏蔽 `**/api/v1/notifications?**` 或停止 API，刷新 `/notifications`。<br>2. 恢复网络/API，点击「重新加载」。<br>3. 仅屏蔽 `**/api/v1/notifications/preferences**`，刷新页面并展开「通知设置」。<br>4. 恢复后点击偏好区「重试」。 | 1. 页面弹出 Toast「通知加载失败，请稍后重试」；列表区显示空态图标、标题「通知加载失败」、说明「网络可能暂时不可用，请稍后重试。」与按钮「重新加载」。<br>2. 列表正常加载；无错误提示。<br>3. 偏好面板显示「通知偏好加载失败」与「重试」按钮；通知列表不受影响。<br>4. 偏好分组与开关正常渲染。 | 手工 |
| NOTIFY-TC-17 | P2 | 正向/已知限制 | R-14；`notifications.read` | 执行 §2.2 的 3 条未读夹具（`gqh`），清理 Redis 缓存 | 1. 登录 `gqh` 后先进入 `/home`，观察顶栏铃铛。<br>2. 点击顶栏铃铛进入 `/notifications`，观察铃铛徽标。<br>3. 点击「全部已读」，再返回 `/home`。<br>4. 刷新 `/notifications`。 | 1. `/home` 顶栏铃铛**不显示徽标**（`badge` store 初始为 0，全局未拉取未读数）。<br>2. 进入 `/notifications` 后列表加载并同步未读数，铃铛徽标显示 `3`。<br>3. 全部已读后徽标消失；返回 `/home` 仍无徽标。<br>4. 刷新后说明「所有通知都已读完，安心做手上的事。」，铃铛无徽标。<br>**注：徽标仅在通知页内同步，属于当前实现的已知限制，见 §4。** | 手工 |
| NOTIFY-TC-18 | P2 | 权限/接口 | R-14；`admin.access` | 登录 `admin` 与 `gqh` | 1. 用 `admin` token 调 `POST /api/v1/notifications/process-outbox`，body `{"limit":"10"}`。<br>2. 用 `gqh` token 调 `POST /api/v1/notifications/process-outbox`，body `{"limit":"10"}`。<br>3. 用 `admin` token 调 `GET /api/v1/notifications/preferences`。 | 1. 返回 200 `{processed, failed, dead}`（均为数字，具体值取决于 Outbox 当前待处理事件）。<br>2. 返回 403 `{ code: "FORBIDDEN_ROLE", message: "没有访问权限" }`（需 `admin.access`）。<br>3. 返回管理员本人的偏好（18 个类型），不包含他人偏好。 | 手工 |

## 4. 备注/已知限制

1. **种子数据无通知**：`apps/api/prisma/seed.ts` 不创建任何 `notifications` 记录，也不创建 `notification_preferences`；所有通知需按 §2 通过问答回答流程或 SQL 夹具生成。SQL 直插后若 Redis 运行，未读数缓存最多滞后 300 秒，需手动 `DEL notification:unread:<userId>`。
2. **通知生成链路不完整**：
   - `qa.service.ts` 直接 `prisma.notification.create` 写入（不经过偏好检查，也不做 Outbox 重试）；`care`、`honor`、`resources`、`videos`、`kbars` 也有类似直写。
   - 其他模块多数只写 Outbox 事件，需管理员调用 `POST /notifications/process-outbox` 才会生成站内信；其中 `forum.comment` / `review.*` 事件 payload 未携带 `title`/`body`，生成的通知标题与正文为空字符串；`cards.service.ts` 发布的 `notification.requested` 使用 `template` 字段而非 `type` 字段，`consumeRequestedEvent` 会因未知类型失败并进入重试/死信。因此本文件的 UI 用例统一用问答回答或 SQL 夹具造数。
   - 活动模块只发 `activity.joined` / `activity.cancelled` 事件，通知模块未消费，候补转正/活动取消不会自动生成站内信。
3. **未读数与徽标**：
   - 顶栏铃铛徽标 `useBadgeStore().unread` 只由 `NotificationsPage` 在加载列表/刷新未读数/标记已读/删除时写入；其他页面不会主动拉取 `GET /notifications/unread-count`，因此登录后停留在首页时徽标不显示，进入通知页后才出现（NOTIFY-TC-17）。
   - 列表页切换到「未读」或类型筛选后，`total` 会被过滤后的 `total` 覆盖，导致「全部」tab 的计数暂时变为筛选结果数（NOTIFY-TC-02 仅在初始状态断言计数，未把该行为作为预期；属已知 UI 小问题）。
4. **偏好实现细节**：
   - `NotificationPreference` 表没有 `quiet_enabled` 列，后端用 `quiet_start=''` 标记免打扰关闭；关闭后 `GET /preferences` 返回 `enabled:false` 但 `start/end` 回落为默认 `22:00/08:00`。
   - 更新偏好时会为全部 18 个类型 upsert 记录，把静默时段冗余写入每一行；必达类型始终写 `enabled=true`。
   - `updatePreferences` 返回的 `version` 取事务开始前 `new Date().getTime()`，而数据库 `updated_at` 由 Prisma 在写入时生成，二者可能有毫秒级差异；连续两次立即保存可能触发一次 `CONFLICT_VERSION` 并自动刷新（NOTIFY-TC-12 使用双标签页验证冲突流程）。
   - 前端偏好面板默认折叠，首次展开才请求偏好；所有种子角色都拥有 `notifications.preference.write`，只读提示「当前为只读展示，暂无修改权限。」仅在权限被移除时可验证。
5. **其他实现范围**：
   - 模块文档中的顶栏铃铛弹层未实现，铃铛直接跳转 `/notifications`；`notifications.admin.replay` 死信重放接口未实现；`POST /notifications/process-outbox` 为管理员手动触发接口。
   - 通知链接白名单只允许站内路径（`/news`、`/forum`、`/qa`、`/docs`、`/resources`、`/videos`、`/cards`、`/care`、`/honor`、`/clubs`、`/polls`、`/festival`、`/points`、`/notifications`、`/home` 及其子路径）；`http(s)://`、`//`、`javascript:` 会被 `sanitizeLink` 丢弃，SQL 直插时也建议使用合法站内链接，否则前端点击不会跳转。
   - 列表返回 `total` 仅在无 cursor 的首次请求中返回；加载更多后页面不更新 `total`。
6. **测试清理**：通知删除为软删除；SQL 夹具用 `title LIKE '[TEST]%'` 清理。偏好测试后建议删除 `gqh` 的 `notification_preferences` 记录恢复默认。端到端用例生成的通知标题为固定文案（不含 `[TEST]`），需按 `link`（`/qa/<QID>#answer-...`）或通过页面行内删除清理。
7. **执行记录**：失败时记录环境、账号、实际请求与响应、截图，并注明是否命中上述已知限制。
