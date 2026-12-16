# 桃花岛社区模块详设 · 全局共享字典

> 文档版本：v0.1  
> 日期：2026-12-13  
> 对应主文档：半岛医疗——文化交流平台.md v1.5  
> 适用范围：`doc/modules/` 下 01—20 模块详设；01 首页、02 新闻动态是既有基准文档副本，保留其原文口径，差异见 `README.md` C-05
> 状态：基线字典，模块文档只引用、不重复定义

---

## 0. 使用规则

1. 本文件是 01—20 模块详设的**唯一共享字典**。角色、状态、权限码、错误码、分页、时间、ID、可见范围、通知类型、审计事件，均以本文件为准。01、02 为既有基准副本，保留其原文口径。
2. 模块文档需要新枚举时，先在本文件登记为“扩展”，再在模块文档引用；不得在模块文档内私自定义同名不同义的枚举。
3. 本文件不重复主文档第 2 章的设计 token。颜色、字体、字号、圆角、阴影、间距只引用主文档 2.2—2.4 与 `packages/design-tokens`。
4. 本文件不定义部署、SLO、ORR、Runbook；这些属于上线前冻结项。
5. 主文档与本文件冲突时，以主文档为准，并在 `README.md` 的“范围与口径冲突”登记；模块文档不得静默选择。

---

## 1. 角色与身份

### 1.1 核心角色

| 角色 code | 名称 | 定义 | 关键能力 | 数据范围 |
|---|---|---|---|---|
| `employee` | 员工 | 所有在职员工，企业微信通讯录同步 | 浏览、发帖、提问、回答、投票、报名、发卡、领关怀 | `self` + 公开内容 |
| `reviewer` | 审核员 | 由管理员指派的审核岗位 | 审核论坛/问答/K 吧内容、查看审核日志、创建相册与上传照片（仅管理自己创建的相册） | `all`（仅内容审核域） |
| `admin` | 管理员 | 平台管理员 | 配置、成员与角色、审计、全量内容管理 | `all` |
| `ceo` | CEO | 管理层账号 | 与 `reviewer` 权限对齐（内容审核、只读审计、相册创建上传仅本人创建的相册），另可回复/修改/隐藏「雷总在线」留言 | `all`（内容审核域，同审核员）+ 雷总在线回复 |

### 1.2 扩展岗位（不新增核心角色）

主文档 4.9 允许在不改变四角色的前提下扩展岗位权限。扩展岗位通过**权限码授予**实现，不写入 `users.role` 枚举。

| 扩展岗位 | 授予方式 | 权限码 | 说明 |
|---|---|---|---|
| 内容管理员 / 宣传部 | 管理员按人授予 | `news.publish`、`news.manage` | 新闻发布；默认授予 HRBP/宣传部账号 |
| 知识库管理员 | 管理员按人授予 | `docs.create`、`docs.update`、`docs.publish` | 知识库编辑与发布 |
| 俱乐部主理人 | 按俱乐部资源级授权（`clubs.owner_id`，与 `club_members.role='owner'` 保持同步）；不新增核心角色 | 本社团活动/成员管理走资源级校验；`clubs.activity.create` 已为全员默认；`clubs.activity.manage`、`clubs.roster.*`、`clubs.checkin` 静态仍默认 admin | 10 活动与俱乐部 |
| 前台核销员 | 管理员按人授予 | `cards.redeem` | 线下点赞卡核销 |

> 角色与权限的最终解释权在主文档 4.9 与 ADR-0004。模块文档只使用本表权限码。

### 1.3 用户状态

| 状态 | 含义 | 行为 |
|---|---|---|
| `active` | 在职、可登录 | 正常使用 |
| `disabled` | 离职/停用 | 登录拒绝；历史内容保留；会话撤销；不再接收通知 |

---

## 2. 状态字典

### 2.1 内容状态 `content_status`

适用于论坛帖子、问答问题、知识库文档、新闻、K 吧动态等需要审核或发布控制的内容。

| 状态 | 含义 | 可见性 | 可迁移到 |
|---|---|---|---|
| `draft` | 草稿，仅作者可见 | 作者 | `pending`、`published`（有直接发布权） |
| `pending` | 待审核，进入审核队列 | 作者、审核员、管理员 | `published`、`rejected` |
| `published` | 已发布 | 按可见范围 | `archived` |
| `rejected` | 已驳回，附 `reject_reason` | 作者、审核员、管理员 | `pending`（作者修改重提）、`published`（管理员恢复） |
| `archived` | 已下架/归档 | 管理员 | `published`（恢复） |

**模块适用**

| 模块 | 使用状态 |
|---|---|
| 新闻 | `draft` / `published` / `archived`（不走审核队列） |
| 论坛 | `draft` / `pending` / `published` / `rejected` / `archived` |
| 问答 | `published` / `pending` / `rejected` / `archived`；`solved` 为独立布尔字段，不混入内容状态 |
| 知识库 | `draft` / `published` / `archived` |
| K 吧 | `published` / `pending` / `rejected` / `archived`；07 建议改用 `kbar_post_status`（见 2.11） |

### 2.2 审核状态 `review_status`

| 状态 | 含义 |
|---|---|
| `pending` | 待处理 |
| `approved` | 已通过（对应内容 `published`） |
| `rejected` | 已驳回（对应内容 `rejected`） |

### 2.3 活动报名状态 `activity_signup_status`

| 状态 | 含义 | 说明 |
|---|---|---|
| `joined` | 已报名/已占名额 | 计入 `joined_count` |
| `waitlist` | 候补 | 不占名额，按创建时间排序 |
| `cancelled` | 已取消 | 释放名额；保留记录用于审计 |

### 2.4 点赞卡状态 `card_status`

| 状态 | 含义 | 触发 |
|---|---|---|
| `issued` | 已发放，未兑换 | 发卡成功 |
| `redeemed` | 已核销 | 前台/咖啡吧核销成功 |
| `expired` | 已过期 | 超过 `expires_at` 或管理员批量失效 |

### 2.5 通知状态 `notification_status`

| 状态 | 含义 |
|---|---|
| `unread` | 未读（`read_at IS NULL`） |
| `read` | 已读（`read_at` 非空） |

### 2.6 视频状态

| 字段 | 枚举 | 说明 |
|---|---|---|
| `kind` | `live` / `replay` / `upcoming` | 直播 / 回放 / 预告 |
| `status` | `draft` / `scheduled` / `live` / `ended` / `archived` | 管理端生命周期 |

v1.0 只实现 `replay` 与 `upcoming` 的完整链路；`live` 的播放与聊天在 v1.2 启用，v1.0 只保留字段与入口边界。

### 2.7 荣誉评选状态 `honor_period_status`

| 状态 | 含义 |
|---|---|
| `draft` | 未发布，仅管理员可见 |
| `open` | 候选人公示、投票中 |
| `closed` | 已截止，锁票，等待结果 |
| `published` | 结果已发布 |

### 2.8 可见范围 `visibility`

| 值 | 含义 | 适用 |
|---|---|---|
| `all` | 全员可见 | 新闻、相册、公开文档、论坛、问答 |
| `department` | 指定部门可见 | 知识库文档、活动（相册自 2026-12-16 起停用部门可见，统一全员可见；活动是否启用见 10 的 Q-10-10） |
| `self` | 仅本人可见 | 草稿、个人通知、个人卡片 |

> `visibility` 为 `department` 时必须同时提供 `department_ids`（UUID 数组）；为空视为配置错误，按 `self` 处理并告警。

### 2.9 搜索类型 `search_type`

`news` / `forum` / `docs` / `qa` / `resources` / `videos` / `all`

### 2.10 扩展枚举（登记）

| 枚举 | 值 | 引入模块 | 说明 |
|---|---|---|---|
| `card_theme` | `professional` / `innovation` / `customer` / `collaboration` | 13 | 专业/创新/客户/协同；颜色由 `card_themes` 数据驱动 |
| `care_package_type` | `dinner` / `taxi` / `night_snack` | 14 | 晚餐券/打车券/夜宵 |
| `honor_tab` | `q4_2026` / `q3_2026` / `annual_2025` / `active_ranking` | 15 | 评选期与活跃排行 |
| `album_upload_source` | `web` / `wecom` | 03 | 上传来源，仅用于统计 |

### 2.11 第二批状态枚举（05/07/10/11/16/20，建议，待评审）

| 枚举 | 值 | 模块 | 说明 |
|---|---|---|---|
| `activity_status` | `draft` / `published` / `ongoing` / `ended` / `cancelled` | 10 | 活动生命周期；归档用 `archived_at`，不另加状态 |
| `poll_status` | `draft` / `open` / `closed` / `cancelled` | 11 | 投票生命周期；`closed` 后锁票 |
| `poll_kind` | `poll` / `survey` | 11 | 投票 / 问卷；问卷 v1.1 |
| `resource_status` | `available` / `reserved` / `completed` / `offline` | 05 | 资源状态；`offline` 不进入搜索 |
| `resource_request_status` | `pending` / `accepted` / `rejected` / `cancelled` | 05 | 资源申请状态 |
| `festival_status` | `draft` / `active` / `ended` | 05 | 节日生命周期 |
| `festival_blessing_status` | `published` / `hidden` | 05 | 节日祝福 |
| `kbar_post_status` | `pending` / `published` / `hidden` / `deleted` | 07 | K 吧动态；`hidden` 为审核驳回/吧主隐藏 |
| `kbar_apply_status` | `pending` / `approved` / `rejected` | 07 | 开吧申请；与 `content_reviews.status` 同口径 |
| `ceo_message_status` | `pending` / `replied` / `hidden` | 07 | 雷总留言 |
| `game_attempt_status` | `in_progress` / `submitted` / `abandoned` | 05 | 闯关尝试 |
| `game_question_status` | `draft` / `published` / `archived` | 05 | 题库题目 |
| `app_status` | `mounted` / `available` / `planned` / `offline` | 05 | 应用中心状态 |
| `points_adjustment_status` | `pending` / `approved` / `rejected` | 20 | 手工调整复核 |
| `points_event_type` | `forum_post_published` / `forum_comment_created` / `qa_answer` / `qa_answer_accepted` / `qa_question_created` / `card_sent` / `card_received` / `activity_attended` / `poll_vote_cast` / `game_completed` / `manual_adjustment` | 20 | 积分账本事件类型；`qa_question_created` 消费 08 的 `question.created` |
| `ai_message_status` | `streaming` / `completed` / `failed` / `refused` | 16 | AI 消息流状态 |

---

## 3. 权限码

### 3.1 命名规则

- 格式：`module.action`，全小写，点分隔；动作使用动词原形。
- 资源级再分层：`module.object.action`，如 `forum.post.create`。
- 权限码是稳定契约，不复用、不改名；废弃时保留并标注 `deprecated`。
- 前端只做入口显隐，后端每个接口必须再次校验。

### 3.2 权限码总表

| 权限码 | 说明 | 默认角色/授予 | 数据范围 |
|---|---|---|---|
| `auth.session.read` | 查看本人会话 | 全员 | `self` |
| `auth.session.revoke` | 撤销本人会话 | 全员 | `self` |
| `admin.access` | 进入管理后台 | reviewer、ceo、admin | `all` |
| `admin.overview.read` | 查看后台概览 | reviewer、ceo、admin | `all` |
| `admin.review.read` | 查看审核队列 | reviewer、ceo、admin | `all` |
| `admin.review.act` | 通过/驳回内容 | reviewer、ceo、admin | `all` |
| `admin.members.read` | 查看成员列表 | admin | `all` |
| `admin.members.role.write` | 调整成员角色 | admin | `all` |
| `admin.roles.read` | 查看角色与权限矩阵 | admin | `all` |
| `admin.roles.write` | 修改角色权限映射（建议，待评审） | admin | `all` |
| `admin.audit.read` | 查看审计日志 | reviewer、ceo（只读）、admin | `all` |
| `admin.settings.read` | 读取运营配置 | admin | `all` |
| `admin.settings.write` | 修改运营配置 | admin | `all` |
| `admin.home.write` | 修改首页配置 | admin | `all` |
| `admin.care.write` | 修改关怀配置 | admin | `all` |
| `admin.honor.write` | 修改荣誉配置 | admin | `all` |
| `admin.review.config.write` | 修改审核策略 | admin | `all` |
| `home.view` | 查看首页 | 全员 | `all` |
| `home.ai.ask` | 使用首页 AI 提问 | 全员 | `self` |
| `home.config.read` | 读取首页配置 | admin | `all` |
| `home.config.write` | 修改首页配置 | admin | `all` |
| `news.read` | 浏览新闻 | 全员 | `all` |
| `news.publish` | 新建/发布新闻 | admin + 按人授予 | `all` |
| `news.manage` | 编辑/置顶/下架新闻 | admin + 按人授予 | `all` |
| `news.delete` | 删除新闻 | admin | `all` |
| `news.stats.read` | 查看新闻统计 | admin + 按人授予 | `all` |
| `albums.read` | 浏览相册 | 全员 | `all` |
| `albums.create` | 创建相册 | admin、reviewer、ceo | `self` |
| `albums.upload` | 上传照片 | admin、reviewer、ceo | `all`（任意未删除相册） |
| `albums.manage` | 编辑相册、排序、删除照片、设置封面 | admin、reviewer、ceo | `all`（任意未删除相册） |
| `albums.delete` | 删除相册 | admin、reviewer、ceo | `all`（任意未删除相册） |
| `videos.read` | 浏览视频/回放/预告、观看直播 | 全员 | `all` |
| `videos.reserve` | 预约直播/预告 | 全员 | `self` |
| `videos.manage` | 管理视频、发布/下架 | admin + 按人授予 | `all` |
| `videos.live.end` | 提前结束直播并转回放（2026-12-16 新增） | reviewer、admin、ceo | `all` |
| `forum.read` | 浏览论坛 | 全员 | `all` |
| `forum.post.create` | 发帖 | 全员 | `self` |
| `forum.comment.create` | 评论 | 全员 | `self` |
| `forum.comment.delete.own` | 删除自己的评论（建议，待评审；06 提出） | 全员 | `self` |
| `forum.post.moderate` | 审核/删除任意帖子 | reviewer、admin | `all` |
| `forum.post.delete.own` | 删除自己的帖子 | 全员 | `self` |
| `forum.post.delete.any` | 删除任意帖子 | admin | `all` |
| `qa.read` | 浏览问答 | 全员 | `all` |
| `qa.question.create` | 提问 | 全员 | `self` |
| `qa.answer.create` | 回答 | 全员 | `self` |
| `qa.answer.vote` | 回答投票 | 全员 | `self` |
| `qa.answer.accept` | 采纳回答 | 提问人 | `self` |
| `qa.question.delete.own` | 删除自己的问题 | 全员 | `self` |
| `qa.moderate` | 审核/删除问答 | reviewer、admin | `all` |
| `docs.read` | 浏览知识库 | 全员 | `all` / `department` |
| `docs.create` | 新建文档草稿 | admin + 知识库管理员 | `all` |
| `docs.update` | 编辑文档 | admin + 知识库管理员 | `all` |
| `docs.publish` | 发布/归档文档 | admin + 知识库管理员 | `all` |
| `docs.delete` | 删除文档 | admin | `all` |
| `docs.feedback.write` | 文档“有用”反馈 | 全员 | `self` |
| `search.read` | 全站搜索 | 全员 | `all`（按权限过滤） |
| `search.suggest` | 搜索建议 | 全员 | `all` |
| `search.admin.reindex` | 触发搜索全量重建（建议，待评审；18 提出） | admin | `all` |
| `notifications.read` | 查看本人通知 | 全员 | `self` |
| `notifications.preference.write` | 修改通知偏好 | 全员 | `self` |
| `notifications.admin.replay` | 重放通知死信（建议，待评审；19 提出） | admin | `all` |
| `cards.read` | 查看本人卡片 | 全员 | `self` |
| `cards.issue` | 发卡 | 全员 | `self` |
| `cards.redeem` | 核销卡片 | admin + 前台核销员 | `all` |
| `cards.manage` | 主题/限额/失效管理 | admin | `all` |
| `care.read` | 查看关怀中心 | 全员 | `self` + 公开祝福 |
| `care.wish.create` | 发祝福 | 全员 | `self` |
| `care.coffee.send` | 送咖啡券 | 全员 | `self` |
| `care.package.claim` | 领取关怀包 | 全员 | `self` |
| `care.manage` | 年陈/关怀包/开关配置 | admin | `all` |
| `honor.read` | 查看荣誉榜 | 全员 | `all` |
| `honor.vote` | 投票 | 全员（按评选资格） | `self` |
| `honor.manage` | 评选期/候选人/结果管理 | admin、reviewer、ceo | `all` |
| `festival.read` | 浏览节日、祝福 | 全员 | `all` |
| `festival.claim` | 领取节日福利 | 全员 | `self` |
| `festival.blessing.create` | 发/删本人祝福 | 全员 | `self` |
| `festival.manage` | 节日状态、祝福墙只读、删除任意祝福 | admin + HR 按人授予 | `all` |
| `files.upload` | 预签名上传 | 全员 | `self` |
| `ai.ask` | 使用 AI 咨询 | 全员 | `self` |
| `points.read` | 查看本人积分 | 全员 | `self` |

> `admin.roles.write` 为任务要求的 `/admin/roles` 页面所新增的权限码，标记“建议，待评审”。若评审决定角色权限矩阵只读，则该页面只保留 `admin.roles.read`。

### 3.3 角色矩阵（摘要）

| 能力 | employee | reviewer | admin | ceo |
|---|---|---|---|---|
| 浏览公开内容 | ✓ | ✓ | ✓ | ✓ |
| 发帖/提问/回答/评论/投票 | ✓ | ✓ | ✓ | ✓ |
| 编辑/删除自己的内容 | ✓ | ✓ | ✓ | ✓ |
| 进入管理后台 | — | ✓ | ✓ | ✓ |
| 内容审核 | — | ✓ | ✓ | ✓ |
| 发起活动（任一俱乐部） | ✓ | ✓ | ✓ | ✓ |
| 编辑/取消自己发起的活动 | ✓ | ✓ | ✓ | ✓ |
| 管理本社团全部活动（主理人/管理员） | — | — | ✓ | — |
| 新闻/知识库发布 | — | — | ✓（可按人授予） | — |
| 首页/关怀/荣誉配置 | — | — | ✓ | — |
| 发起/管理荣誉评选（评选期、候选人、锁票、发布、回滚） | — | ✓ | ✓ | ✓ |
| 成员与角色管理 | — | — | ✓ | — |
| 审计日志 | — | 只读 | ✓ | 只读 |
| 回复/修改「雷总在线」留言（`ceo.reply`） | — | — | — | ✓ |
| 隐藏/恢复/置顶「雷总在线」留言（`ceo.moderate`） | — | — | ✓ | ✓ |
| 创建相册、上传/管理/删除相册（任意未删除相册） | — | ✓（任意相册） | ✓（任意相册） | ✓（任意相册） |
| 手动提前结束直播（`videos.live.end`） | — | ✓ | ✓ | ✓ |
| 点赞卡核销 | — | — | ✓（可按人授予） | — |

> **CEO 口径（2026-12-16）**：`ceo` 权限与 `reviewer` 对齐（`admin.access`/`admin.overview.read`/`admin.review.read`/`admin.review.act`/`admin.audit.read`、内容审核、荣誉评选管理、相册创建/上传/管理/删除（任意未删除相册）），并额外拥有「雷总在线」模块权限：`ceo.reply`（回复/修改回复）与 `ceo.moderate`（隐藏/恢复留言，管理员同样拥有）；`ceo.read`、`ceo.message.create` 已含全员默认权限。`ceo.reply` 仅 `ceo` 角色可用。
>
> **活动发起口径（2026-12-16）**：`clubs.activity.create` 为全员默认权限，员工可在任一俱乐部发起活动；发起人可编辑/取消自己发起且未开始的活动。`clubs.activity.manage` 仍为默认仅 `admin` 的粗粒度权限码，本社团 owner（`clubs.owner_id`，与 `club_members.role='owner'` 同步）的管理能力由 Service 做资源级校验，不依赖静态角色授权。

### 3.4 资源级校验

| 资源 | 校验点 | 失败响应 |
|---|---|---|
| 知识库文档 | `visibility=all`，或 `department_ids` 命中用户 `deptScopeIds`（本部门 + 祖先部门），或作者/管理员 | 404 `DOC_NOT_FOUND`（不泄露存在性） |
| 相册 | 相册统一全员可见（2026-12-16 起无部门可见）；仅校验未删除 | 404 `ALBUM_NOT_FOUND` |
| 论坛帖子 | `published`；`pending/rejected` 仅作者与审核员 | 404 `FORUM_POST_NOT_FOUND` |
| 问答问题 | `published`；未发布仅作者与审核员 | 404 `QA_QUESTION_NOT_FOUND` |
| 活动报名 | 报名人本人或 admin；候补/取消按 10 的状态机校验 | 404/409 |
| 俱乐部活动 | 发起人可编辑/取消自己发起且未开始的活动；本社团 owner 或 admin 可管理全部活动；草稿仅发起人/owner/admin 可见 | 403 `FORBIDDEN_ROLE` / 404 `ACTIVITY_NOT_FOUND` |
| 直播结束 | 仅 `reviewer`/`admin`/`ceo`；资源必须 `kind='live'` 且 `status='live'` | 403 `FORBIDDEN_ROLE` / 409 `VIDEO_INVALID_STATE` |
| 点赞卡 | 仅 `to_user` 可兑换；`from_user`/`to_user`/admin 可查看 | 404 `CARD_NOT_FOUND`（与「不存在」不区分，Q-33 已裁决） |
| 投票 | 有资格的在场员工；`draft/cancelled` 仅发起人与 admin 可见 | 403/409 |

> **部门可见统一谓词**：`:deptScopeIds` = 用户本部门 + 其全部祖先部门；资源侧 `department_ids && :deptScopeIds` 即命中。03 相册、09 知识库、16 RAG 检索、18 搜索共用这一谓词，由 `DeptScopeService` 提供，禁止各模块自行拼 SQL。管理员/CEO 按 `all` 范围绕过该谓词。

> **资源级 404 无例外（v1.0 起）**：点赞卡曾对「非收卡人」返回 403 `CARD_NOT_RECIPIENT`，与「资源级越权统一 404」冲突。Q-33 已裁决统一为 404 `CARD_NOT_FOUND`——非 `from_user`/`to_user`/admin 一律与「卡不存在」返回同一错误与文案，不泄露存在性；柜台核销的「码不匹配」仍走 422 `VALIDATION_FAILED`，两者不混淆。

### 3.5 401 与 403 的前端表现

| 场景 | HTTP | 前端行为 |
|---|---|---|
| 未登录 / access token 过期且刷新失败 | 401 | 跳 `/login?redirect=`；企业微信内自动走 OAuth |
| 已登录但无权限码 | 403 | 显示 403 空态（不白屏），保留返回；不暴露资源标题 |
| 资源级越权 | 404 | 统一“内容不存在或已被删除”空态 |
| 会话被撤销 | 401 `AUTH_SESSION_REVOKED` | 清理内存 token，提示“登录已失效，请重新登录” |

---

## 4. API 约定

### 4.1 基础

| 项 | 约定 |
|---|---|
| 前缀 | `/api/v1` |
| 协议 | HTTPS；JSON UTF-8；字段 `camelCase` |
| 认证 | `Authorization: Bearer <access_token>`；refresh token 走 HttpOnly Cookie |
| 请求 ID | 响应头 `X-Request-Id`；错误体含 `requestId` |
| 成功响应 | **不套 `data` 包络**；单资源直接返回对象，列表返回 `{ items, nextCursor, total? }` |
| 错误响应 | `{ code, message, details?, requestId }`；HTTP 状态码表达类别 |
| 时间 | 数据库 `timestamptz`（UTC 存储）；API 业务字段按 `Asia/Shanghai` 序列化为 `+08:00`；事件信封 `occurredAt` 用 UTC `Z` |
| ID | UUID v4；对外不暴露自增 ID。文档示例里的 `p_01J9…`、`u_01J8`、`kb_01J9` 等是**可读占位**，仅用于展示关联关系；生产响应一律 UUID v4，审核队列 ID 是唯一例外（`rev_` + base64url，见 06 的 5.10） |
| 软删除 | `deleted_at timestamptz NULL`；默认查询排除 |
| 空值 | 可选字段显式返回 `null`，不省略 |
| 版本 | URL 版本；破坏性变更升 `v2`，旧版至少保留 6 个月 |

> 主文档 7.4 只规定错误格式；`01-首页.md` 的成功响应使用了 `{code,message,requestId,data}` 包络，`02-新闻动态.md` 使用直接资源。01—20 统一采用**直接资源**，冲突登记在 `README.md`。

### 4.2 错误码

**通用段**

| code | HTTP | 含义 | 前端处理 |
|---|---|---|---|
| `AUTH_UNAUTHORIZED` | 401 | 未登录或 token 无效 | 跳登录 |
| `AUTH_TOKEN_EXPIRED` | 401 | access token 过期 | 刷新一次 |
| `AUTH_REFRESH_INVALID` | 401 | refresh 失效 | 跳登录 |
| `AUTH_SESSION_REVOKED` | 401 | 会话被撤销 | 清理并跳登录 |
| `FORBIDDEN_ROLE` | 403 | 角色无权限 | 403 空态 |
| `FORBIDDEN_SCOPE` | 403 | 数据范围不足 | 403 空态 |
| `VALIDATION_FAILED` | 422 | 字段校验失败 | 字段级错误 |
| `VALIDATION_INVALID_CURSOR` | 422 | 游标非法 | 重置列表 |
| `NOT_FOUND` | 404 | 通用资源不存在 | 空态 |
| `CONFLICT_VERSION` | 409 | 乐观锁冲突 | 提示刷新 |
| `CONFLICT_DUPLICATE` | 409 | 唯一约束冲突 | 提示已存在 |
| `CONFLICT_IDEMPOTENCY_KEY_REUSED` | 409 | 幂等键复用但请求体不同 | 提示重试 |
| `RATE_LIMITED` | 429 | 触发限流 | 展示剩余时间 |
| `UPSTREAM_UNAVAILABLE` | 502/503 | 外部依赖不可用 | 降级提示 |
| `INTERNAL_ERROR` | 500 | 未预期错误 | Toast + 上报 |

**模块错误码前缀**

| 模块 | 前缀示例 |
|---|---|
| 17 登录与权限 | `AUTH_*`、`ADMIN_MEMBER_*`、`ADMIN_ROLE_*` |
| 03 相册 | `ALBUM_*`、`PHOTO_*` |
| 04 视频 | `VIDEO_*`、`LIVE_*` |
| 06 论坛 | `FORUM_POST_*`、`FORUM_COMMENT_*` |
| 08 问答 | `QA_QUESTION_*`、`QA_ANSWER_*` |
| 09 知识库 | `DOC_*` |
| 18 搜索 | `SEARCH_*` |
| 19 通知 | `NOTIFICATION_*` |
| 13 点赞卡 | `CARD_*` |
| 14 关怀 | `CARE_*` |
| 15 荣誉 | `HONOR_*` |
| 12 管理后台 | `ADMIN_*` |

> 模块文档必须列出本模块实际使用的错误码；不得只写“见通用”。

### 4.3 分页

| 项 | 约定 |
|---|---|
| 方式 | 游标分页，不使用 `offset` |
| 参数 | `cursor`（不透明 base64url）+ `limit` |
| 默认 | `limit=20` |
| 最大 | `limit=100` |
| 返回 | `{ items, nextCursor, total? }` |
| `total` | 仅首次请求（无 cursor）返回；后续页不返回 |
| 游标内容 | 至少含排序键与 `id`；服务端签名或加密，客户端不可解析依赖 |
| 排序 | 列表默认 `created_at DESC, id DESC`；有置顶的模块按模块文档定义 |
| 非法游标 | 422 `VALIDATION_INVALID_CURSOR` |

### 4.4 幂等

- 所有有副作用的 `POST` 支持 `Idempotency-Key` 请求头；值为 UUID。
- 服务端保存 `key + userId + path + bodyHash`，TTL 24 小时。
- 同 key、同 body：返回首次结果（相同状态码与 body）。
- 同 key、不同 body：409 `CONFLICT_IDEMPOTENCY_KEY_REUSED`。
- 核销、报名、投票、发卡、发通知等关键写操作必须强制幂等。
- 幂等键不替代唯一约束；数据库唯一约束仍是最终防线。

### 4.5 限流

| 场景 | 限制 | 维度 |
|---|---|---|
| 登录 | 10 次/分钟 | IP |
| 刷新 token | 30 次/分钟 | 会话 |
| 发帖 | 20 次/小时 | 用户 |
| 评论 | 60 次/小时 | 用户 |
| 提问 | 10 次/小时 | 用户 |
| 回答 | 30 次/小时 | 用户 |
| 投票/点赞 | 120 次/小时 | 用户 |
| 发卡 | 10 次/天 | 用户 |
| 核销 | 120 次/天 | 核销员 |
| 上传 | 50 次/天 | 用户 |
| AI | 20 次/小时 | 用户 |
| 搜索 | 120 次/分钟 | 用户 |
| 管理端审核 | 300 次/小时 | 审核员 |

- 响应头：`X-RateLimit-Limit`、`X-RateLimit-Remaining`、`X-RateLimit-Reset`。
- 超限：429 `RATE_LIMITED`，`details.retryAfterSeconds`。

### 4.6 领域事件

统一信封：

```json
{
  "eventId": "evt_01J...",
  "eventType": "post.published",
  "version": 1,
  "occurredAt": "2026-12-13T02:24:00Z",
  "actorId": "uuid",
  "data": {}
}
```

- 通过 Outbox 落库后异步投递；消费者必须幂等。
- 失败指数退避，超过上限进死信并告警。
- 事件名沿用主文档 17.3：`post.submitted`、`post.published`、`post.rejected`、`comment.created`、`answer.accepted`、`card.issued`、`card.redeemed`、`activity.joined`、`activity.cancelled`、`poll.closed`、`anniversary.created`、`points.earned`、`notification.requested`、`search.reindex`。
- 本批新增事件需在模块文档登记，并在 `README.md` 开放问题中提示 AsyncAPI 更新。

### 4.7 缓存键

格式：`{module}:{scope}:{id}:{version}`。

| 示例 | 用途 |
|---|---|
| `home:t1:u1:summary` | 首页聚合 |
| `forum:list:board-all:cursor-xxx` | 论坛列表 |
| `doc:t1:docId:detail` | 文档详情 |
| `card:code:PEN-XXXX` | 兑换码查询 |
| `notification:unread:userId` | 未读数 |

- 缓存 TTL 由模块文档定义；写操作后主动失效。
- 权限相关缓存键必须带用户/部门维度，禁止跨用户复用。

---

## 5. 通知

### 5.1 通知类型与模板

| type | 场景 | 标题模板 | 正文模板 | 默认渠道 | 可关闭 |
|---|---|---|---|---|---|
| `review.passed` | 内容审核通过 | 「{title}」已发布 | 你的内容已通过审核，现已在{a}可见。 | 站内 + 企微 | 否 |
| `review.rejected` | 内容驳回 | 「{title}」未通过审核 | 驳回理由：{reason}。修改后可重新提交。 | 站内 + 企微 | 否 |
| `forum.comment` | 帖子被评论 | {actor} 评论了你的帖子 | {excerpt} | 站内 + 企微 | 是 |
| `forum.mention` | 被 @ | {actor} 在帖子中提到了你 | {excerpt} | 站内 + 企微 | 是 |
| `qa.answer` | 问题有新回答 | {actor} 回答了你的问题 | {excerpt} | 站内 + 企微 | 是 |
| `qa.mention` | 回答里被 @ | {actor} 在问题「{questionTitle}」里提到了你 | {excerpt} | 站内 + 企微 | 是 |
| `qa.accepted` | 回答被采纳 | 你的回答被采纳 | 「{questionTitle}」已采纳你的回答，获得 {points} 积分。 | 站内 + 企微 | 否 |
| `card.received` | 收到点赞卡 | 你收到一张点赞卡 | {fromName}：{messageExcerpt} | 站内 + 企微 | 是 |
| `card.redeemed` | 卡片被核销 | 点赞卡已兑换 | {toName} 已于 {time} 在 {place} 兑换。 | 站内 | 是 |
| `activity.waitlist` | 候补转正 | 你已从候补转为正式报名 | {activityTitle} · {startAt} · {place} | 站内 + 企微 | 否 |
| `activity.cancelled` | 活动取消 | 活动已取消 | {activityTitle} 已取消，名额已释放。 | 站内 + 企微 | 否 |
| `activity.deadline` | 报名即将截止 | 「{activityTitle}」报名即将截止 | {deadlineAt} 截止，还未报名的同事请尽快。 | 站内 + 企微 | 是 |
| `care.anniversary` | 入司日 | 今天是你的入司纪念日 | 入司 {years} 年，感谢一路同行。 | 站内 + 企微 | 是 |
| `care.package` | 关怀包可领 | 今日关怀包可领取 | {packageName} · {timeWindow} | 站内 + 企微 | 是 |
| `care.coffee` | 收到咖啡券 | {fromName} 请你喝咖啡 | 年陈祝福 · 请到咖啡吧出示通知领取。 | 站内 + 企微 | 是 |
| `honor.result` | 荣誉结果 | {periodLabel} 结果公布 | 恭喜 {winnerNames}；感谢 {voteCount} 人参与。 | 站内 + 企微 | 否 |
| `docs.updated` | 关注的文档更新 | 「{docTitle}」更新了 {chapterCount} 个章节 | {excerpt} | 站内 | 是 |
| `system.notice` | 系统公告 | {title} | {body} | 站内 | 是 |

### 5.2 通知规则

- 站内信必达；企微应用消息为增强渠道，失败不阻断站内信。
- 审核结果、采纳、候补转正、活动取消为**必达**，用户不可关闭。
- 同一业务事件按 `业务事件 ID + type + userId` 去重；重复消费不重复发送。
- 免打扰：22:00—08:00 仅站内信，企微消息延迟到 08:00 后发送；必达类型不受免打扰限制（仅站内即时）。
- 通知正文不写入手机号、身份证、薪酬、临床数据；摘要最多 60 字。
- 保留期 180 天；已读后可删除，删除为软删除。

### 5.3 通知状态与计数

- 未读数 = `notifications WHERE user_id = ? AND read_at IS NULL AND deleted_at IS NULL`。
- 标记已读为幂等操作；重复标记返回首次结果。
- 通知列表游标按 `created_at DESC, id DESC`。

---

## 6. 审计

### 6.1 审计事件命名

格式：`module.object.action`，全小写，过去式；例如 `forum.post.published`、`card.redemption.created`。

| 事件 | 触发 | 关键字段 |
|---|---|---|
| `auth.login.succeeded` | 登录成功 | userId、ip、ua、wecomUserId |
| `auth.login.failed` | 登录失败 | wecomUserId?、ip、reason |
| `auth.session.revoked` | 会话撤销 | userId、sessionId、actorId |
| `admin.role.changed` | 角色变更 | targetUserId、beforeRole、afterRole、actorId |
| `admin.setting.updated` | 配置修改 | key、before、after、actorId |
| `admin.review.passed` | 审核通过 | targetType、targetId、reviewerId |
| `admin.review.rejected` | 审核驳回 | targetType、targetId、reason、reviewerId |
| `news.published` | 新闻发布 | newsId、title、actorId |
| `album.created` | 相册创建 | albumId、actorId |
| `album.deleted` | 相册删除 | albumId、actorId |
| `video.published` | 视频发布 | videoId、kind、actorId |
| `video.live.started` | 直播到点自动开播 | videoId、startedAt；actorId 为 null |
| `video.live.ended` | 手动/自动结束直播 | videoId、endedAt、reason、actorId |
| `forum.post.published` | 帖子发布 | postId、authorId、reviewerId? |
| `forum.post.rejected` | 帖子驳回 | postId、reason、reviewerId |
| `forum.post.deleted` | 帖子删除 | postId、actorId |
| `qa.answer.accepted` | 回答采纳 | questionId、answerId、askerId |
| `doc.published` | 文档发布 | docId、version、actorId |
| `doc.updated` | 文档更新 | docId、beforeVersion、afterVersion、actorId |
| `card.issued` | 发卡 | cardId、fromUser、toUser、theme |
| `card.redemption.created` | 卡片核销 | cardId、operatorId、place |
| `card.expired` | 卡片过期 | cardId、expiredAt |
| `care.coffee.sent` | 送咖啡 | eventId、fromUser、toUser |
| `care.package.claimed` | 领关怀包 | packageId、userId、date |
| `honor.vote.cast` | 荣誉投票 | periodId、candidateUserId、voterId |
| `honor.period.closed` | 评选截止 | periodId、closedAt、actorId |

### 6.2 审计字段

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | UUID | 主键 |
| `actor_id` | UUID | 操作人；系统任务为 null |
| `action` | text | 见 6.1 |
| `target_type` | text | `user` / `post` / `doc` / `card` / `setting` 等 |
| `target_id` | UUID/text | 目标 ID |
| `before` | jsonb | 变更前快照；创建为 null |
| `after` | jsonb | 变更后快照；删除为 null |
| `ip` | inet | 操作 IP |
| `ua` | text | User-Agent |
| `request_id` | text | 贯穿链路 |
| `created_at` | timestamptz | 服务端时间 |

### 6.3 审计规则

- 敏感操作必须审计：审核、驳回、角色变更、配置修改、卡片核销、文档发布、删除、导出。
- 审计日志只追加，不修改、不物理删除；保留 2 年，之后归档冷存储。
- `before/after` 必须脱敏：不记录手机号、身份证、薪酬、临床数据、完整正文。
- 审计查询按 `created_at DESC`，游标分页；仅 `admin.audit.read`。
- 审计日志导出需二次确认并记录导出行为。

---

## 7. 数据与隐私

### 7.1 数据分级

| 级别 | 数据 | 可见范围 | 要求 |
|---|---|---|---|
| L1 内部公开 | 新闻、公开文档、活动 | 全员 | 登录可见 |
| L2 内部受限 | 论坛、问答、相册、点赞卡留言 | 全员/指定人群 | 实名、审核、脱敏 |
| L3 敏感 | 花名册、入职日期、部门、CEO 留言、审核记录 | 本人/HR/管理员 | 最小化、访问审计 |
| L4 严格受限 | 客户信息、临床数据、未公开参数 | 授权人员 | 禁止上传、脱敏 |

### 7.2 保留期

| 数据 | 保留 |
|---|---|
| 审计日志 | 2 年，之后归档 |
| 通知 | 180 天 |
| AI 会话 | 90 天（可配置） |
| 软删除内容 | 30 天，之后物理删除 |
| 媒体临时文件 | 24 小时 |
| 未引用媒体 | 7 天 |
| 投票/报名记录 | 活动结束后 2 年 |
| 点赞卡与核销记录 | 2 年 |

### 7.3 文件与媒体

- 上传流程：`POST /files/presign` → 直传对象存储 → `POST /files/complete`。
- 图片：≤10MB；JPEG/PNG/WebP；生成 320/640/1280 三档 + AVIF/WebP；清除 EXIF（含 GPS）；重编码。
- 视频：仅管理员/活动主理人上传；≤2GB；转码走腾讯云 VOD。
- 附件：PDF/Word/Excel；知识库附件病毒扫描；下载鉴权。
- 文件名不直接暴露；对外使用签名 URL 或 CDN 派生地址。
- 员工肖像需内部授权；客户信息、临床数据禁止上传。

---

## 8. 前端通用约定

### 8.1 页面五态

每个页面/区块必须实现以下状态，模块文档逐页说明差异：

| 状态 | 触发 | 表现 |
|---|---|---|
| `loading` | 首次请求/翻页 | 骨架屏，尺寸与真实内容一致；禁止 shimmer 渐变 |
| `empty` | 请求成功但无数据 | `.empty` 居中，42px 圆形浅底图标 + 13px 主文案 + 12px 辅助 |
| `error` | 请求失败/5xx | 错误文案 + 重试按钮；保留页面框架；Toast + Sentry |
| `no-permission` | 403 | 403 空态，说明“没有访问权限”，保留返回 |
| `mobile` | ≤700px | 单列、无横向滚动、触控热区 ≥44px；弹窗变底部抽屉 |

### 8.2 状态存放

| 类型 | 存放 |
|---|---|
| 会话/权限 | Pinia `session`，`GET /me` 初始化 |
| UI | Pinia `ui` / 组件本地 |
| 草稿 | Pinia `draft` + localStorage（按用户隔离） |
| 服务端数据 | Vue Query |
| 表单 | 组件本地，提交时校验 |

### 8.3 交互与可访问性

- 乐观更新：点赞、投票、加入、报名；失败回滚 + Toast。
- 评论、发帖、发卡：等待服务端返回，避免重复提交。
- 所有写操作带 `Idempotency-Key`。
- 焦点环 `2px solid var(--accent)`，偏移 2px；弹窗焦点陷阱、ESC 关闭、滚动锁定。
- 图标按钮必须有 `aria-label`；装饰图标 `aria-hidden="true"`。
- 尊重 `prefers-reduced-motion`。
- 不实现暗色主题；不引入 Tailwind / Element Plus / Ant Design 默认主题。

### 8.4 Mermaid

- 只使用 `flowchart`、`stateDiagram-v2`、`sequenceDiagram`。
- 不使用 `C4Context` 等实验语法。
- 节点文本含中文时用双引号包裹；避免括号、分号等解析敏感字符。
- 图必须在 GitHub / VS Code Markdown Preview 中可解析。

---

## 9. 埋点

### 9.1 命名

- 事件名：`module_action`，全小写蛇形，如 `forum_post_created`、`card_redeemed`。
- 属性：`object_id`、`object_type`、`position`、`result`、`duration_ms`、`source`、`reason_code`。
- 禁止写入：姓名、手机号、正文、留言、搜索词原文、token、兑换码。
- 隐私级别：`p0`（无个人信息）/ `p1`（含内部 ID，需权限查看）。

### 9.2 通用事件

| 事件 | 触发 | 属性 |
|---|---|---|
| `page_view` | 路由进入 | `route`、`referrer`、`device` |
| `search_submitted` | 搜索提交 | `query_length`、`type`、`result_count` |
| `notification_opened` | 打开通知 | `type`、`source` |
| `error_shown` | 错误态展示 | `code`、`route` |

---

## 10. 术语

| 术语 | 含义 |
|---|---|
| 内容 | 新闻、帖子、问答、文档、视频等可发布对象 |
| 审核队列 | 待审核内容的处理列表 |
| 驳回理由 | 审核员填写的必填说明，通知作者 |
| 资源级校验 | 在角色权限之外，对具体资源做归属/可见性判断 |
| 幂等键 | 客户端生成的唯一键，保证重复请求不重复执行 |
| Outbox | 与业务事务同库落库的事件表，异步投递 |
| 死信 | 重试超过上限的消息，进入人工处理队列 |
| 降级 | 依赖不可用时返回可用但较弱的结果 |
| PIA | 隐私影响评估 |
| L1—L4 | 数据分级 |

---

## 11. 模块扩展登记（建议，待评审）

> 以下条目由 01—20 模块文档提出，均已在各文档标注“建议/待评审”。评审通过后迁入本文件对应正式章节与 OpenAPI/AsyncAPI；未通过则从模块文档删除。未登记的新枚举不得直接在模块文档中使用。11.1—11.5 为第一批 12 篇，11.6 为第二批 6 篇。

### 11.1 权限码扩展

| 权限码 | 模块 | 说明 | 状态 |
|---|---|---|---|
| `forum.comment.delete.own` | 06 | 删除自己的评论；也可复用 `forum.comment.create` + 归属校验 | 建议 |
| `search.admin.reindex` | 18 | 触发搜索全量重建；未通过前用 `admin.access` + `admin.settings.write` 双重校验 | 建议 |
| `notifications.admin.replay` | 19 | 重放通知死信；未通过前用 `admin.access` + `admin.settings.write` 双重校验 | 建议 |

### 11.2 通知类型扩展

| type | 模块 | 场景 | 默认渠道 | 可关闭 |
|---|---|---|---|---|
| `care.coffee` | 14 | 收到咖啡券 | 站内 + 企微 | 是 |
| `qa.mention` | 08 | 回答里被 @ | 站内 + 企微 | 是 |
| `activity.deadline` | 10 | 报名即将截止 | 站内 + 企微 | 是 |
| `docs.updated` | 09 | 关注的文档更新 | 站内 | 是 |

### 11.3 审计事件扩展

| 模块 | 新增审计事件（建议） |
|---|---|
| 17 | `admin.member.status.changed`、`admin.role.permissions.changed`、`admin.audit.exported` |
| 03 | `album.updated`、`album.photo.uploaded`、`album.photo.reordered`、`album.photo.deleted`、`album.cover.changed` |
| 04 | `video.created`、`video.updated`、`video.published`、`video.live.started`、`video.live.ended`、`video.archived`、`video.reservation.created`、`video.reservation.changed`、`video.reservation.cancelled`、`video.transcode.ready` |
| 06 | `forum.post.updated`、`forum.post.deleted`、`forum.post.archived`、`forum.post.restored`、`forum.comment.deleted`、`forum.post.liked`、`forum.post.unliked`、`forum.post.pinned` |
| 08 | `qa.question.published`、`qa.question.rejected`、`qa.question.deleted`、`qa.answer.deleted`、`qa.answer.reaccepted` |
| 09 | `doc.deleted`、`doc.exported`、`doc.rolled_back` |
| 18 | `search.index.rebuilt` |
| 19 | `notification.dead_letter.replayed` |
| 13 | `card.issued`、`card.redemption.created`、`card.expired` |
| 14 | `care.wish.created`、`care.wish.deleted`、`care.package.updated`、`care.config.updated`、`care.popup.seen`、`care.coffee.sent`、`care.package.claimed` |
| 15 | `honor.period.created`、`honor.period.updated`、`honor.period.opened`、`honor.candidate.added`、`honor.candidate.changed`、`honor.candidate.withdrawn`、`honor.result.published`、`honor.result.rolled_back`、`honor.vote.revoked` |
| 12 | `admin.setting.drafted`、`admin.setting.rolled_back` |

### 11.4 领域事件扩展

| 模块 | 新增领域事件（建议） |
|---|---|
| 03 | `album.updated`、`album.photo.uploaded`、`album.photo.reordered`、`album.cover.changed` |
| 04 | `video.created`、`video.updated`、`video.published`、`video.live.started`、`video.live.ended`、`video.archived`、`video.reservation.created`、`video.reservation.changed`、`video.reservation.cancelled`、`video.transcode.ready` |
| 06 | `forum.post.updated`、`forum.post.deleted`、`forum.post.liked`、`forum.post.unliked` |
| 08 | `qa.question.published`、`qa.question.rejected`、`question.created`（提问计分事件，供 20 消费，见 `08-问答.md` 5.4） |
| 09 | `doc.updated`、`doc.archived`、`doc.deleted`、`doc.exported`、`doc.rolled_back` |
| 18 | `search.index.rebuilt` |
| 19 | `notification.dead_letter.replayed` |
| 13 | `card.expired` |
| 14 | `care.wish.created`、`care.package.claimed` |
| 15 | `honor.result.published`、`honor.result.rolled_back` |
| 12 | `admin.setting.published`、`admin.setting.rolled_back` |

### 11.5 数据模型扩展

| 模块 | 新增建议表/字段 |
|---|---|
| 17 | `user_permissions`、`directory_sync_runs`；`users.birthday`、`users.birthday_visible`、`users.last_login_at`；`roles.version` |
| 03 | `albums.photo_count`、`albums.version`、`albums.cover_photo_id`；`photos.sort`、`photos.caption`（`albums.visibility`/`department_ids` 自 2026-12-16 起停用，列保留不读） |
| 04 | `video_callback_events`；`videos.playback_status`、`videos.transcode_status`、`videos.reservation_count` |
| 06 | `content_reviews`；`forum_posts.pinned`、`forum_posts.reviewed_at`、`forum_posts.reviewer_id`、`forum_posts.edited_at`、`forum_posts.deleted_by`；`comments.deleted_by` |
| 08 | `questions.status`、`questions.reject_reason`、`questions.reviewed_at`、`questions.accepted_at`、`questions.answer_count`、`questions.last_answered_at`；`answers.deleted_at` |
| 09 | `doc_versions`、`attachments`；`docs.published_at`、`docs.updated_by`、`docs.department_ids` |
| 18 | `search_queries`（只存 hash/长度/结果数，不存原文） |
| 19 | `notification_preferences`；`notifications.dedupe_key`、`notifications.template_version`、`notifications.channel`、`notifications.deleted_at` |
| 13 | `cards.status`、`cards.expires_at`、`cards.redeemed_by`；`card_themes.active`、`card_themes.sort`；`card_redemptions` 对 `card_id` 唯一 |
| 14 | `anniversary_events.status`、`anniversary_events.popup_seen_at`；`anniversary_wishes.deleted_at`；`care_packages.sort`；`care_claims.claimed_at`、`care_claims.attendance_ref` |
| 15 | `honor_periods.published_at`、`honor_periods.rules`；`honor_candidates.status`、`honor_candidates.vote_count`；`honor_votes.created_at`；`honor_results` |
| 12 | `admin_setting_versions`、`admin_setting_approvals`、`admin_role_approvals` |

### 11.6 第二批模块扩展（活动/投票/积分/AI/K 吧/资源等，建议，待评审）

#### 11.6.1 权限码

| 模块 | 新增建议权限码 |
|---|---|
| 10 活动与俱乐部 | `clubs.read`、`clubs.join`、`clubs.activity.create`、`clubs.manage`、`clubs.activity.manage`、`clubs.roster.read`、`clubs.roster.export`、`clubs.checkin` |
| 11 投票与问卷 | `polls.read`、`polls.create`、`polls.vote`、`polls.manage`、`polls.close`、`polls.results.read` |
| 20 积分与排行榜 | `points.ledger.read.self`、`points.ranking.read`、`points.manage`、`points.adjust`；`points.read` 已在 3.2 |
| 16 AI 助手与 RAG | `ai.history.read`、`ai.feedback.write`、`ai.admin.corpus.read`、`ai.admin.corpus.reindex`、`ai.admin.eval`；`ai.ask` 已在 3.2 |
| 07 K 吧与雷总在线 | `kbars.read`、`kbars.join`、`kbars.post.create`、`kbars.post.delete.own`、`kbars.apply`、`kbars.moderate`、`ceo.read`、`ceo.message.create`、`ceo.reply`、`ceo.moderate` |
| 05 资源/闯关/应用 | `resources.read`、`resources.create`、`resources.request`、`resources.manage`、`game.read`、`game.play`、`game.manage`、`apps.read`、`apps.manage`；`festival.*` 已于 2026-12-14 评审通过，迁入 3.2 |

#### 11.6.2 通知类型

| type | 模块 | 场景 | 默认渠道 | 可关闭 | 状态 |
|---|---|---|---|---|---|
| `activity.reminder` | 10 | 活动开始前提醒 | 站内 + 企微 | 是 | 建议，v1.0 不启用 |
| `poll.closed` | 11 | 投票截止/结果可看 | 站内 + 企微 | 是 | 建议，作为 19 第 19 类候选 |
| `kbar.reply` | 07 | K 吧动态被回复 | 站内 | 是 | 建议 |
| `ceo.reply` | 07 | 雷总回复留言 | 站内 + 企微 | 是 | 建议 |
| `resource.requested` | 05 | 资源被申请 | 站内 | 是 | 建议 |
| `resource.confirmed` | 05 | 资源申请被接受/完成 | 站内 | 是 | 建议 |
| `festival.claim` | 05 | 节日福利可领/已领 | 站内 | 是 | 建议 |

#### 11.6.3 审计事件

| 模块 | 新增审计事件（建议） |
|---|---|
| 10 | `club.member.joined`、`club.member.left`、`club.member.removed`、`club.activity.created`、`club.activity.updated`、`club.activity.published`、`club.activity.cancelled`、`club.activity.archived`、`club.activity.signup.created`、`club.activity.signup.cancelled`、`club.activity.waitlist.promoted`、`club.activity.roster.viewed`、`club.activity.roster.exported`、`club.activity.checkin.created` |
| 11 | `poll.created`、`poll.updated`、`poll.vote.cast`、`poll.vote.changed`、`poll.vote.revoked`、`poll.closed`、`poll.cancelled`、`poll.results.exported` |
| 20 | `points.rule.updated`、`points.adjustment.requested`、`points.adjustment.approved`、`points.adjustment.rejected`、`points.ledger.corrected` |
| 16 | `ai.conversation.created`、`ai.conversation.deleted`、`ai.conversation.exported`、`ai.feedback.created`、`ai.corpus.reindex.requested`、`ai.corpus.reindex.completed`、`ai.admin.eval.run` |
| 07 | `kbar.member.joined`、`kbar.member.left`、`kbar.member.role.changed`、`kbar.member.removed`、`kbar.post.published`、`kbar.post.hidden`、`kbar.post.restored`、`kbar.post.deleted`、`kbar.post.pinned`、`kbar.post.unpinned`、`kbar.created`、`kbar.deleted`、`kbar.application.sumbited`、`ceo.message.created`、`ceo.message.hidden`、`ceo.message.restored`、`ceo.reply.created`、`ceo.reply.updated` |
| 05 | `resource.created`、`resource.requested`、`resource.confirmed`、`resource.completed`、`resource.offline`、`festival.claimed`、`festival.blessing.created`、`festival.blessing.deleted`、`festival.updated`、`game.started`、`game.submitted`、`game.question.changed`、`app.created`、`app.updated` |

#### 11.6.4 领域事件

| 模块 | 新增领域事件（建议） |
|---|---|
| 10 | `club.member.joined`、`club.member.left`、`club.member.removed`、`club.activity.published`、`club.activity.signup.cancelled`、`club.activity.checkin.created`；`activity.joined`、`activity.cancelled` 已见 17.3；签到成功另发 `points.earned`（`activity_attended`），报名不发积分 |
| 11 | `poll.created`、`poll.updated`、`poll.cancelled`、`poll.vote.cast`、`poll.vote.changed`、`poll.vote.revoked`；`poll.closed` 已见 17.3；首次投票另发 `points.earned`（`poll_vote_cast`） |
| 20 | `points.earned` 已见 17.3；`points.adjustment.approved`、`points.ledger.corrected`；消费 08 的 `question.created`（提问 +2）与 `points.earned`（回答/采纳）、06 的 `post.published`/`comment.created`（原始事件）、10 的 `points.earned`（签到）、11 的 `points.earned`（首次投票）、05 的 `points.earned`（闯关）、13 的 `points.earned`（发卡/收卡） |
| 16 | `ai.conversation.created`、`ai.conversation.deleted`、`ai.conversation.exported`、`ai.message.completed`、`ai.feedback.created`、`ai.corpus.reindex.requested`、`ai.corpus.reindex.completed` |
| 07 | `kbar.member.joined`、`kbar.member.left`、`kbar.post.published`、`kbar.post.hidden`、`kbar.application.sumbited`、`ceo.message.created`、`ceo.reply.created` |
| 05 | `resource.created`、`resource.requested`、`resource.confirmed`、`resource.completed`、`resource.offline`、`festival.claimed`、`festival.blessing.created`、`game.started`、`game.submitted`、`app.created`、`app.updated`；积分走 `points.earned`（`game_completed`） |

#### 11.6.5 数据模型

| 模块 | 新增建议表/字段 |
|---|---|
| 10 | `activity_checkins`；`activities.end_at/status/published_at/rsvp_deadline_at/rsvp_closed_at/waitlist_enabled/joined_count/waitlist_count/cancelled_reason/cancelled_at/cancelled_by/archived_at/updated_by/version`；`activity_signups.cancelled_at/cancelled_reason/promoted_at/source` |
| 11 | `polls.status/kind/anonymous/allow_revote/closed_at`；`poll_options.sort`；`poll_votes.created_at/updated_at` |
| 20 | `points_rules`、`points_daily_counters`、`points_adjustments`；`points_ledger.rule_version/meta` |
| 16 | `ai_citations`、`ai_feedback`、`ai_chunks`、`ai_eval_cases`、`ai_eval_runs`；`ai_conversations.message_count/last_message_at/deleted_at`；`ai_messages.status/finish_reason/partial/model/request_id/error_code` |
| 07 | `kbar_posts.status/pinned/deleted_at`；`kbars.deleted_at/deleted_by`；`kbar_applications`（开吧申请）；`ceo_messages.status/replied_at/pinned`；`ceo_replies.updated_at`；`content_reviews.target_type` 增加 `kbar_post`、`kbar_apply`；建议 `UNIQUE(ceo_replies.message_id)` |
| 05 | `game_questions`、`game_attempts`、`apps`、`app_grants`；`resources.status/media_id/completed_at/offline_at`；`resource_requests.status/message/confirmed_at/handled_at`；`festivals.status/blessing_read_only`；`festival_blessings.status/deleted_at`；`festival_claims.claimed_at` |

---

## 附录 A：共享错误码速查

| code | HTTP | 说明 |
|---|---|---|
| `AUTH_UNAUTHORIZED` | 401 | 未登录 |
| `AUTH_TOKEN_EXPIRED` | 401 | access token 过期 |
| `AUTH_REFRESH_INVALID` | 401 | refresh 无效 |
| `AUTH_SESSION_REVOKED` | 401 | 会话撤销 |
| `FORBIDDEN_ROLE` | 403 | 角色无权限 |
| `FORBIDDEN_SCOPE` | 403 | 数据范围不足 |
| `VALIDATION_FAILED` | 422 | 字段校验失败 |
| `VALIDATION_INVALID_CURSOR` | 422 | 游标非法 |
| `NOT_FOUND` | 404 | 资源不存在 |
| `CONFLICT_VERSION` | 409 | 版本冲突 |
| `CONFLICT_DUPLICATE` | 409 | 重复 |
| `CONFLICT_IDEMPOTENCY_KEY_REUSED` | 409 | 幂等键复用 |
| `RATE_LIMITED` | 429 | 限流 |
| `UPSTREAM_UNAVAILABLE` | 503 | 依赖不可用 |
| `INTERNAL_ERROR` | 500 | 内部错误 |

## 附录 B：共享权限码速查

`auth.*`、`admin.*`、`home.*`、`news.*`、`albums.*`、`videos.*`、`forum.*`、`qa.*`、`docs.*`、`search.*`、`notifications.*`、`cards.*`、`care.*`、`honor.*`、`files.*`、`ai.*`、`points.*`，完整定义见 3.2。
