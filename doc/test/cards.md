# 点赞卡手工测试用例（`/cards`）

## 元信息

| 项 | 内容 |
|---|---|
| 对应模块文档 | [`doc/modules/13-点赞卡.md`](../modules/13-点赞卡.md) |
| 页面路由 | `/cards`（无 `/cards/:id`、`/cards/redeem` 独立路由；详情翻卡与核销台均为页内弹窗，箱体通过 `?box=` 同步） |
| 前端实现 | `apps/web/src/features/cards/`（`CardsPage.vue`、`CardFace.vue`、`CardFlip.vue`） |
| 后端实现 | `apps/api/src/modules/cards/`（`GET/POST /api/v1/cards`、`/cards/:id`、`/cards/:id/redeem`、`/cards/verify`、`/cards/themes`、`/cards/recipients`、`/admin/cards*`） |
| 测试账号 | 见 [`doc/test/README.md`](README.md) §2：`admin/admin123`（admin，具备 `cards.redeem`、`cards.manage`）；`gqh/123456`（顾清和，employee）；`xn/123456`（许念，employee）；`zj/123456`（周景，employee）；其余 `cy/sw/hwq/sc` 密码均为 `123456` |
| 环境 | API 基址 `http://localhost:3000/api/v1`；Web 基址 `http://localhost:5173`；登录可用 `/login` 页面或 `POST /api/v1/auth/dev-login`，body `{ "username": "...", "password": "..." }` 或 `{ "wecomUserId": "..." }` |
| 前置约定 | 种子库默认无点赞卡；所有 `POST /api/v1/cards` 写操作都会产生卡片数据，当前无删除卡片接口，清理方式见文末「测试数据清理」。用例中 `gqh`、`xn`、`zj` 的 userId 可从 `POST /auth/dev-login` 响应或 `GET /api/v1/me` 获取 |

## 用例表

| 用例 ID | 优先级 | 类型 | 关联需求/权限 | 前置条件 | 操作步骤 | 预期结果 | 自动化 |
|---|---|---|---|---|---|---|---|
| CARD-TC-01 | P0 | 正向/空态 | R-06；`cards.read`、`cards.issue` | 以 `gqh` 登录；账号当前无收/发卡记录（全新种子库） | 1) 打开 `http://localhost:5173/cards`；2) 观察页头、Hero、箱体与空态；3) 打开浏览器 Network，确认首屏请求 `GET /api/v1/cards?box=received&limit=20` | 页面标题「点赞卡」，眉题「文化 · 点赞卡」，说明「把一句具体的感谢写在卡上。线上送出，线下到前台或咖啡吧换实体卡。」；页头右侧仅「送出一张卡」按钮（无「核销」按钮，因 `gqh` 无 `cards.redeem`）；Hero 眉题「线上送出 · 线下交换」、标题「一句具体的感谢，比十句「辛苦了」有用。」、说明四主题文案、主按钮「写一张卡」与 ghost 链接「去关怀中心」（指向 `/care`）；四个统计「本月送出 / 我收到的 / 待兑换 / 已兑换」均为 0；箱体 Tabs「收到的 / 发出的 / 全部 / 待兑换」默认选中「收到的」，右侧显示「0 张」；卡墙空态标题「这里还没有卡」+ 辅助文案「这里还没有卡。写一张给同事，或者在「收到的」里等等。」+ 按钮「写一张卡」；辅助两栏显示「收到最多的人 / 还没有排行数据」与「线下怎么换」三步及营业时间「前台 工作日 9:00—18:00 · 咖啡吧 10:00—20:00」；接口返回 200，`items: []`、`stats` 四项均为 0、`topRecipients: []` | 手工 |
| CARD-TC-02 | P0 | 正向/接口 | R-06；`cards.read`、`cards.issue` | 以 `gqh` 登录；已有主题（专业/创新/客户/协同）与收卡人许念（`xn`） | 1) 打开 `/cards`，点击「写一张卡」；2) 在弹窗「写一张点赞卡」中点击「创新」卡面（`aria-label="选择创新卡"`）；3) 在「收卡人」输入框输入「许念」，等待 300ms 下拉出现后点击「许念 · 研发中心」；4) 在「想对 TA 说」输入「周三晚上帮我一起排查了报警，还把步骤写进知识库。」；5) 在「这张卡关于」点击「协同」；6) 点击底部「送出」 | 发出 `POST /api/v1/cards`，请求头带 `Idempotency-Key`，body 为 `{ "themeId": "<创新主题id>", "toUserId": "<许念id>", "message": "周三晚上帮我一起排查了报警，还把步骤写进知识库。", "tag": "collaboration" }`，返回 201；响应 `status` 为 `issued`、`code` 形如 `PEN-XXXXXXXX`（8 位 Crockford Base32，不含 I/L/O/U）、`from.name` 为「顾清和」、`to.name` 为「许念」、`expiresAt` 约 90 天后；页面 Toast「已送出，兑换码已生成」，弹窗关闭；Hero「本月送出」变为 1；当前仍在「收到的」箱体，卡墙保持空态；点击「发出的」后 URL 变为 `/cards?box=sent`，卡墙出现该卡：左上主题标「创新」、`TO 许念`、日期、两行留言、`FROM 顾清和`；`GET /api/v1/cards?box=sent` 200，`items[0].code` 为完整兑换码 | 手工 |
| CARD-TC-03 | P0 | 正向/翻卡/核销 | R-06；`cards.read` | 以 `xn` 登录；CARD-TC-02 中 `gqh` 发给许念的卡存在且为 `issued` | 1) 打开 `/cards`；2) 确认「收到的」箱体出现该卡与统计；3) 点击该卡按钮（`aria-label="打开 创新 卡，来自 顾清和，发给 许念"`）；4) 在弹窗「这张卡」中点击卡面或底部「翻面」；5) 观察背面信息与下方状态；6) 点击底部「标记已兑换」；7) 再次打开该卡或观察卡墙 | 打开前 `GET /api/v1/cards/:id` 200，`isRecipient: true`、`canRedeem: true`、`code` 为完整兑换码；正面显示「创新」主题标、无印章；翻面后背面显示「使命 心系大众，普及尖端科技」「价值观 平等、勤俭、创新、善行」「TO：许念」「FROM：顾清和」、留言、标签「协同」、完整兑换码、状态「待兑换 · 凭码到前台」；弹窗下方显示「状态 待兑换 · 凭码到前台或咖啡吧」「标签 协同」「有效期至 <日期>」；点击「标记已兑换」发出 `POST /api/v1/cards/:id/redeem`，body `{ "channel": "self", "place": "self" }`，返回 200，`card.status: "redeemed"`、`redemption.place: "self"`；Toast「已标记兑换，卡面留给你，兑换码作废」；详情刷新为「已兑换」，出现「核销 <时间> · 自助」，「标记已兑换」按钮消失；卡墙卡片右上出现「已兑换」印章；Hero「待兑换」减 1、「已兑换」加 1；「待兑换」箱体不再包含该卡 | 手工 |
| CARD-TC-04 | P0 | 权限/正向/核销台 | R-06；`cards.redeem`、`cards.read` | 以 `admin` 登录；存在一张 `gqh` 发给 `xn` 的 `issued` 卡，记录其完整兑换码（可从发卡人详情背面或 `GET /api/v1/cards/:id` 获取） | 1) 打开 `/cards`，确认页头显示「核销」按钮；2) 点击「核销」打开弹窗「核销点赞卡」；3) 在输入框输入兑换码（可故意输入小写并夹杂空格，如 ` pen-xxxx `，前端会去空格转大写）；4) 点击「校验」或按回车；5) 观察校验结果与「核销地点」；6) 选择「咖啡吧」，点击「确认核销」；7) 再次打开核销弹窗输入同一兑换码并点击「校验」；8) 直接调用 `POST /api/v1/cards/:id/redeem`，body `{ "channel": "counter", "place": "coffee_bar", "code": "<兑换码>" }` | 校验请求 `POST /api/v1/cards/verify`，body `{ "code": "PEN-XXXXXXXX" }` 返回 200，`valid: true`、`reason: "ok"`、`card.toName: "许念"`、`card.toDept: "研发中心"`、`card.themeName: "创新"`、`card.status: "issued"`；弹窗展示「TO 许念 · 研发中心」「卡面：创新」「状态：待兑换」与「核销地点」下拉（前台/咖啡吧）；确认核销请求 `POST /api/v1/cards/:id/redeem` 返回 200，`redemption.channel: "counter"`、`redemption.place: "coffee_bar"`、`card.to.name: "许念"`；Toast「已标记兑换 · 许念（研发中心）」，弹窗关闭；再次校验返回 200 但 `valid: false`、`reason: "already_redeemed"`，页面行内提示「这张卡已经兑换过了」，「确认核销」按钮禁用；再次核销接口返回 409 `CARD_ALREADY_REDEEMED`，`details.cardId` 为该卡 id | 手工 |
| CARD-TC-05 | P0 | 权限 | `cards.redeem`、`cards.manage` | 以 `gqh`（employee）登录；另以 `admin` 登录对照；存在一张任意卡片 id | 1) `gqh` 打开 `/cards`，观察页头按钮；2) 用 `gqh` 的 access token 调用 `POST /api/v1/cards/verify`，body `{ "code": "PEN-00000000" }`；3) 调用 `GET /api/v1/admin/cards`；4) 调用 `POST /api/v1/admin/cards/<cardId>/expire`，body `{ "reason": "测试权限校验" }`；5) 切换 `admin` 打开 `/cards` | `gqh` 页头不渲染「核销」按钮；第 2/3/4 步均返回 403，`code: "FORBIDDEN_ROLE"`；`admin` 打开 `/cards` 时页头显示「核销」与「送出一张卡」两个按钮 | 手工 |
| CARD-TC-06 | P1 | 负向/边界 | R-06；`cards.issue` | 以 `gqh` 登录；已知 `gqh` 自身 id 与一个不存在的 UUID | 1) 打开 `/cards`，点击「写一张卡」，不选收卡人、不填留言，直接点击「送出」；2) 选择收卡人「许念」，留言只输入空格，点击「送出」；3) 留言输入 120 个汉字（可通过粘贴，输入框 `maxlength=120` 会截断为 120），点击「送出」观察是否通过前端校验；4) 用 API `POST /api/v1/cards` 依次提交：`toUserId` 为 `gqh` 自身 id；`toUserId` 为随机 UUID；`message` 为 121 个字符；`tag` 为 `bad`；`message` 为纯空白 | 第 1 步：表单内联提示「请选择收卡人」与「写一件具体的事，比写十个形容词更有用」，不发起请求；第 2 步：留言内联提示「写一件具体的事，比写十个形容词更有用」，不发起请求；第 3 步：120 字通过前端校验并正常提交；第 4 步：发给自己返回 422 `CARD_SELF_NOT_ALLOWED`；不存在收卡人返回 422 `CARD_RECIPIENT_INVALID`；121 字、非法标签、纯空白均返回 422 `VALIDATION_FAILED`（`details.errors` 含校验信息） | 手工 |
| CARD-TC-07 | P1 | 并发/幂等 | R-06；`cards.issue` | 以 `gqh` 登录；存在可用的创新主题与许念 userId | 1) 用同一 `Idempotency-Key: card-test-idem-001` 连续两次调用 `POST /api/v1/cards`，body 均为 `{ "themeId": "<创新id>", "toUserId": "<许念id>", "message": "幂等测试留言", "tag": "innovation" }`；2) 用同一 key 但把 `message` 改为「幂等测试留言-改」再调用一次；3) 在 UI 写卡弹窗快速双击「送出」；4) 查询 `GET /api/v1/cards?box=sent&limit=100` 统计该留言的卡片数 | 第 1 次返回 201，第 2 次返回同一 `id` 与同一 `code`（不新增卡片）；第 2 步返回 409 `CONFLICT_IDEMPOTENCY_KEY_REUSED`；UI 双击时「送出」按钮进入 loading 并禁用，只产生一张卡；第 4 步该留言对应卡片仅 1 张 | 手工 |
| CARD-TC-08 | P1 | 权限/负向 | `cards.read`、`cards.manage` | 存在一张 `gqh` 发给 `xn` 的卡；分别以 `zj`、`gqh`、`admin` 登录 | 1) `zj` 调用 `GET /api/v1/cards/<cardId>`；2) `zj` 调用 `POST /api/v1/cards/<cardId>/redeem`，body `{ "channel": "self" }`；3) `gqh` 调用 `GET /api/v1/cards/<cardId>`；4) `admin` 调用 `GET /api/v1/cards/<cardId>` | 第 1 步返回 404 `CARD_NOT_FOUND`（不区分「不存在」与「无权」）；第 2 步返回 404 `CARD_NOT_FOUND`；第 3 步返回 200，`viewerRole: "sender"`、`code` 为完整兑换码、`isRecipient: false`、`canRedeem: false`；第 4 步返回 200，`viewerRole: "admin"`、`code: "PEN-****"`、`canRedeem: false` | 手工 |
| CARD-TC-09 | P1 | 权限/负向/状态机 | `cards.manage`、`cards.read` | 以 `admin` 登录；存在一张 `issued` 卡与一张已 `redeemed` 卡 | 1) 调用 `POST /api/v1/admin/cards/<issuedId>/expire`，body `{ "reason": "收卡人填写错误，测试失效" }`；2) 以收卡人登录查看该卡详情；3) 收卡人调用 `POST /api/v1/cards/<issuedId>/redeem`，body `{ "channel": "self" }`；4) `admin` 对已核销卡调用同一 expire 接口；5) `admin` 对已过期卡再次调用 expire 接口；6) `admin` 调用 `GET /api/v1/admin/cards?status=expired` | 第 1 步返回 200，`expired: 1`、`skipped: 0`、`items[0].status: "expired"`、`items[0].expiredAt` 非空；第 2 步详情 `status: "expired"`，卡墙出现「已过期」印章；第 3 步返回 410 `CARD_EXPIRED`；第 4 步返回 409 `CARD_INVALID_STATE`（已核销不可失效）；第 5 步返回 200，`expired: 0`、`skipped: 1`、`items[0].expiredAt: null`；第 6 步返回 200，`items` 含该卡，`codeMasked: "PEN-****"`，`statusCounts` 含 `expired` 计数 | 手工 |
| CARD-TC-10 | P1 | 正向/边界/接口 | `cards.read` | 以 `gqh` 登录；存在至少 1 张发出的卡与 1 张收到的卡（可由 CARD-TC-02 提供） | 1) 打开 `/cards`，依次点击箱体「发出的」「全部」「待兑换」「收到的」；2) 每次切换后刷新页面，并用浏览器后退；3) 调用 `GET /api/v1/cards?box=foo`；4) 调用 `GET /api/v1/cards?box=all&limit=1`，再用响应 `nextCursor` 请求下一页；5) 调用 `GET /api/v1/cards?box=all&limit=101` | 切换箱体时 URL 依次变为 `?box=sent`、`?box=all`、`?box=pending`，回到「收到的」时移除 `box` 参数；刷新后保持当前箱体，后退可回到上一箱体；非法 `box` 返回 422 `VALIDATION_FAILED`；`limit=1` 时第一页最多 1 条且 `nextCursor` 非空，带游标第二页返回后续数据；`limit=101` 返回 422 `VALIDATION_FAILED` | 手工 |
| CARD-TC-11 | P1 | 空态/权限/未登录 | `cards.read` | 以 `sc`（无任何卡片）登录；另开无痕窗口不登录 | 1) `sc` 打开 `/cards`，依次切换四个箱体，记录空态文案；2) 不登录直接访问 `http://localhost:5173/cards`；3) 不登录调用 `GET /api/v1/cards` | 四个箱体均显示标题「这里还没有卡」：发出的文案「还没有发出的卡。写一张给同事，把具体的感谢说出来。」；全部「这里还没有卡。写一张给同事，或者去「收到的」里等等。」；待兑换「没有待兑换的卡。收到的卡都在这里等你到前台或咖啡吧兑换。」；未登录访问页面被重定向到 `/login?redirect=/cards`；无 token 调用接口返回 401 `AUTH_UNAUTHORIZED` | 手工 |
| CARD-TC-12 | P1 | 视觉/响应式/可访问性 | R-15；`cards.read` | 以 `xn` 登录；存在一张可打开的卡片 | 1) 视口设为 1440×900 打开 `/cards`，观察 Hero 与卡墙；2) 改为 1024×768；3) 改为 390×844；4) 在 390 宽下横向滚动页面；5) 用键盘 Tab 聚焦卡墙卡片并回车打开，再 Tab 聚焦翻卡区域按 Enter/Space 翻面，按 Esc 关闭弹窗 | 1440：Hero 两列（左文案右四张扇形卡），卡墙 `minmax(172px, 1fr)` 多列；1024：Hero 右列收窄为 260px、扇形高约 250px，卡墙自适应；390：Hero 单列、扇形隐藏、辅助两栏单列，卡墙固定 2 列、gap 约 12px，留言最多 3 行；375px 无横向滚动条；键盘可打开卡片、Enter/Space 可翻面且 `aria-pressed` 切换，Esc 可关闭弹窗 | 手工 |
| CARD-TC-13 | P2 | 接口/负向 | `cards.read`、`cards.manage` | 以 `admin` 登录；记录主题 id 与 code | 1) 调用 `GET /api/v1/cards/themes`；2) 调用 `GET /api/v1/admin/card-themes`；3) 调用 `PATCH /api/v1/admin/card-themes/<innovationId>`，body `{ "active": false }`；4) 用该主题 id 调用 `POST /api/v1/cards` 发卡；5) 再次调用 `GET /api/v1/cards/themes`；6) 调用 `PATCH /api/v1/admin/card-themes/<innovationId>`，body `{ "active": true }`；7) 调用 `PATCH` 修改 `code` 为 `other`；8) 调用 `PATCH` 将 `deep` 改为 `#FFFFFF` | 第 1 步返回 200，`items` 4 个，code 为 `professional/innovation/customer/collaboration`，name 为「专业/创新/客户/协同」，`frontUrl` 当前为 null；第 2 步返回全部主题，含 `frontKey`、`active`、`cardCount`；第 3 步返回 200 且 `active: false`；第 4 步返回 409 `CARD_THEME_INACTIVE`；第 5 步不再返回创新主题；第 6 步恢复启用；第 7 步返回 422 `CARD_THEME_CODE_IMMUTABLE`；第 8 步返回 422 `CARD_THEME_COLOR_INVALID` | 手工 |
| CARD-TC-14 | P2 | 边界/配额 | R-06；`cards.issue` | 以 `sc`（当日尚未发卡）登录；以 `zj` 为收卡人 | 1) 用 `sc` token 连续调用 `POST /api/v1/cards` 10 次（每次不同留言、不同 `Idempotency-Key`，主题任选启用主题，收卡人为 `zj`）；2) 第 11 次再调用一次；3) 在 UI 打开写卡弹窗再提交一次 | 前 10 次均返回 201；第 11 次返回 429 `CARD_DAILY_LIMIT_REACHED`，`message: "今天已经写了 10 张，明天再来"`，`details.limit: 10` 且 `details.resetAt` 为次日 00:00（Asia/Shanghai）；UI 对应留言字段内联提示「今天已经写了 10 张，明天再来」并 Toast 错误；`GET /api/v1/cards?box=sent` 对 `sc` 共 10 张 | 手工 |

## 测试数据清理

点赞卡当前没有删除接口，写操作完成后按下述方式清理（把占位符替换为测试记录的 id）：

```sql
-- 先删核销记录，再删卡
DELETE FROM card_redemptions WHERE card_id IN ('<cardId1>', '<cardId2>');
DELETE FROM cards WHERE id IN ('<cardId1>', '<cardId2>');
-- 若曾修改主题，恢复 active=true（CARD-TC-13 第 6 步已通过接口恢复）
UPDATE card_themes SET active = true WHERE code = 'innovation';
```

- 发卡产生的 Outbox 事件（`card.issued`、`points.earned`、`notification.requested`）与审计日志保留，无需删除；若同时测试积分模块，清理方式见 `points.md`。
- CARD-TC-07/14 的幂等键仅保存在 API 内存中，重启 API 或自然过期即清除，无需手工清理。

## 备注/已知限制

1. **路由差异**：实际只注册了 `/cards` 一个路由；设计文档中的 `/cards/:id` 深链与 `/cards/redeem` 核销台未实现，翻卡与核销均为 `/cards` 页内弹窗，箱体用 `?box=` 同步。
2. **无前端管理页**：`GET /admin/cards`、`POST /admin/cards/:id/expire`、`GET/PATCH /admin/card-themes` 仅后端提供，前端没有 `/admin/cards` 或主题配置页面；相关用例通过 API 执行。
3. **收卡人状态校验缺口**：后端 `createCard` 通过 `DirectoryService.userSummary` 只校验用户存在且未软删除，未校验 `status='active'`；停用（未删除）用户仍可作为收卡人，与设计文档的 `CARD_RECIPIENT_INVALID` 口径不一致。
4. **无删除接口**：卡片创建后只能核销或失效，不能通过 API 删除；测试清理需 SQL。
5. **卡面图**：接口 `frontUrl` 当前恒为 `null`，前端回退到 `apps/web/public/card-themes/{professional,innovation,customer,collaboration}.jpg`；缺图再回退主题色底。
6. **核销校验能力**：`POST /cards/verify` 当前只做兑换码查卡与状态判断，未实现设计中的连续失败锁定（`CARD_VERIFY_LOCKED`）与全局限流；`POST /cards/:id/redeem` 的并发行锁/唯一约束由数据库事务保证，但未在本文档做压测用例。
7. **管理端失效/主题更新**：后端未校验 `If-Match`（主题更新），但全局 `IdempotencyInterceptor` 对带 `Idempotency-Key` 的写请求仍生效；卡片失效的 `cardIds` 批量入参可用，前端未暴露入口。
8. **每日限额**：按 Asia/Shanghai 自然日统计 `fromUserId=me` 的卡片创建数，上限 10；`resetAt` 为次日 00:00。
9. **非参与者访问**：`GET /cards/:id` 对非收发双方且非 admin 统一返回 404 `CARD_NOT_FOUND`；admin 查看返回掩码 `PEN-****`。
