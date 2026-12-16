# M1 API OpenAPI 骨架说明

> 文件：`doc/openapi/openapi.yaml`  
> 版本：0.2.3-m1  
> 生成日期：2026-12-14  
> 状态：M1 契约冻结候选，待产品/架构/前端评审签字；范围见 `../M1-scope-freeze.md`

---

## 1. M1 范围与依据

### 1.1 权威依据

M1 的模块级范围以**主文档** `../半岛医疗——文化交流平台.md` **§12.1 阶段计划**为准（约第 1906 行）：

| 阶段 | 周期 | 交付 | 退出标准 |
|---|---|---|---|
| M1 内容门户 | 3 周 | 登录、首页、新闻、相册、视频、节日、知识库、搜索 | 内容可发布/浏览/搜索；移动端可用 |

据此，M1 对应以下模块与 OpenAPI tag：

| M1 交付项 | 模块文档 | OpenAPI tag | 纳入说明 | 端点数 |
|---|---|---|---|---:|
| 登录 | `17-登录与权限.md` | `auth` | 仅认证与会话；成员/角色/审计后台属 M2 | 8 |
| 首页 | `01-首页.md` | `home` | 仅 `GET /home/summary` 聚合；通知/AI/运维开关不纳入 | 1 |
| 新闻 | `02-新闻动态.md` | `news` | 浏览 + 发布/管理（M1 退出标准含“内容可发布”） | 19 |
| 相册 | `03-相册.md` | `albums` | 列表/详情/照片/创建/编辑/删除/排序/封面 | 10 |
| 视频 | `04-视频与直播.md` | `videos` | v1.0 回放与预告；v1.1 直播观看与结束转回放 | 10 |
| 节日 | `05-资源交换与节日关怀等.md` | `festival` | **仅 B 节日关怀子模块**；资源/闯关/应用属 M2/M3 | 6 |
| 知识库 | `09-知识库.md` | `docs` | 浏览 + 创建/编辑/发布/版本/导入导出 | 15 |
| 搜索 | `18-搜索.md` | `search` | 搜索/建议/热门；管理员重建接口不纳入 | 3 |
| **合计** | | | | **72** |

> 01、02 的权威版为 `../首页.md`、`../新闻动态.md`；上表列模块文档路径便于追溯，开发与验收以权威版为准（冲突处理见 `../modules/README.md` §8）。

### 1.2 与“建议基线”的取舍

任务给出的回退基线是 `17/01/02/06/12/19`，但**仅在文档没有明确到模块级时**使用。主文档 §12.1 已明确到页面/模块级，且明确把“论坛、K 吧、问答、CEO、发布弹窗、审核后台、通知”放在 **M2 社区与审核**。因此本骨架**没有**采用该回退基线：

- **06 论坛与审核、12 管理后台、19 通知**：按 §12.1 属 M2，不纳入 M1。
- **03 相册、04 视频、05 节日、09 知识库、18 搜索**：按 §12.1 属 M1，纳入。
- **13 点赞卡、14 关怀中心**：按 §12.1 属 M3 组织与文化，不纳入 M1。

### 1.3 跨模块裁决与约定

- `README.md` **Q-27**：K 吧/CEO、资源/闯关/应用按 12.1 的 M2/M3 排期；因此 05 只取节日子模块，不取资源/闯关/应用。
- `README.md` **Q-28**：第二批模块的管理入口默认“模块自带页挂后台外壳”，不扩 12 的 7 页签；不影响 M1。
- `_shared.md` §3.2 API 口径：前缀 `/api/v1`、camelCase、成功响应不套 `data` 包络、cursor 分页、错误体 `{code,message,details?,requestId}`、`Idempotency-Key`、`If-Match`、UUID v4、软删除。
- 鉴权：根级 `security: [{bearerAuth: []}]` 适用于全部受保护端点；公开端点（`POST /auth/wecom/authorize`、`POST /auth/wecom/exchange`、`POST /auth/refresh`、`GET /news/shared/{token}`）显式设置 `security: []`。`Idempotency-Key` 在契约中建模为可选请求头，是否强制由各模块文档与后端守卫决定。
- `README.md` **C-13**：数据库 UTC；API 业务字段序列化为 `+08:00`；事件信封 UTC `Z`。本骨架日期时间使用 `format: date-time`，不限定偏移。
- `README.md` **C-05**：01 首页原文使用 `{code,message,requestId,data}` 包络；M1 统一为直接资源。`HomeSummary` 描述的是原 `data` 内层对象。
- `README.md` **Q-31**：管理员角色变更 v1.0 不需要双人复核，12 的 `approvalId`/202 仅作 v1.1 预留；本骨架不纳入 12，也未定义 `approvalId` 或 202 审批流。
- `README.md` **Q-32**：`birthday_visible` 默认 `true`（opt-out）；`User.birthday` 允许 `null`，不返回年份/年龄的规则由实现保证。
- `README.md` **Q-33**：点赞卡非收卡人统一 404；13 不在 M1，本骨架未定义 `CARD_*`。

---

## 2. 端点总数与分布

- **操作总数：71**
- **路径模板数：57**
- **tag 分布：**

| tag | 模块 | operationId 数 |
|---|---|---:|
| `auth` | 17 登录与权限（仅认证） | 8 |
| `home` | 01 首页 | 1 |
| `news` | 02 新闻动态 | 19 |
| `albums` | 03 相册 | 10 |
| `videos` | 04 视频与直播 | 10 |
| `festival` | 05 节日关怀（B 子模块） | 6 |
| `docs` | 09 知识库 | 15 |
| `search` | 18 搜索 | 3 |
| **合计** | | **72** |

`operationId` 命名规则为 `模块_动作`（如 `auth_exchangeWecomCode`、`home_getSummary`），全部唯一。

**M1 字段边界**：`HomeSummary` 只保证八模块可产出的字段；`polls` 为空数组且不算降级，`notificationUnread` 固定 0，AI 入口关闭，M2/M3 统计为 0/null。完整裁决见 `../M1-scope-freeze.md` §3，schema 内已写入字段说明。

---

## 3. 已生成端点

### 3.1 auth（8）

`POST /auth/wecom/authorize`、`POST /auth/wecom/exchange`、`POST /auth/refresh`、`POST /auth/logout`、`GET /me`、`GET /auth/sessions`、`POST /auth/sessions/{id}/revoke`、`POST /auth/sessions/revoke-all`。

### 3.2 home（1）

`GET /home/summary`。

### 3.3 news（19）

浏览：`GET /news`、`GET /news/categories`、`GET /news/{id}`、`POST /news/{id}/views`、`POST /news/{id}/like`、`POST /news/{id}/share`、`GET /news/shared/{token}`、`DELETE /news/{id}/share-links/{shareId}`。  
管理：`GET /news/manage`、`POST /news`、`PATCH /news/{id}`、`POST /news/{id}/publish`、`POST /news/{id}/cancel-schedule`、`POST /news/{id}/archive`、`POST /news/{id}/restore`、`POST /news/{id}/pin`、`POST /news/{id}/preview-token`、`POST /news/import`、`DELETE /news/{id}`。

### 3.4 albums（10）

`GET /albums`、`POST /albums`、`GET /albums/{id}`、`PATCH /albums/{id}`、`DELETE /albums/{id}`、`GET /albums/{id}/photos`、`POST /albums/{id}/photos`、`DELETE /albums/{id}/photos/{photoId}`、`POST /albums/{id}/photos/reorder`、`POST /albums/{id}/cover`。

### 3.5 videos（10）

`GET /videos`、`POST /videos`、`GET /videos/{id}`、`PATCH /videos/{id}`、`POST /videos/{id}/reserve`、`DELETE /videos/{id}/reserve`、`POST /videos/{id}/playback-ticket`、`POST /videos/{id}/publish`、`POST /videos/{id}/live/end`、`POST /videos/{id}/archive`。

### 3.6 festival（6）

`GET /festival/current`、`POST /festival/{id}/claim`、`GET /festival/{id}/blessings`、`POST /festival/{id}/blessings`、`DELETE /festival/blessings/{id}`、`PATCH /admin/festivals/{id}`。

### 3.7 docs（15）

`GET /docs`、`POST /docs`、`GET /docs/categories`、`GET /docs/manage`、`GET /docs/{id}`、`PATCH /docs/{id}`、`DELETE /docs/{id}`、`POST /docs/{id}/feedback`、`POST /docs/{id}/publish`、`POST /docs/{id}/archive`、`GET /docs/{id}/versions`、`GET /docs/{id}/versions/{version}`、`POST /docs/{id}/versions/{version}/rollback`、`POST /docs/import`、`GET /docs/{id}/export`。

### 3.8 search（3）

`GET /search`、`GET /search/suggest`、`GET /search/hot`。

---

## 4. 明确排除

### 4.1 非 M1 模块（按主文档 §12.1）

| 模块 | 阶段 | 排除原因 | 端点规模（文档 §4.2/§5） |
|---|---|---|---|
| 06 论坛与审核 | M2 | 12.1 明列“论坛、审核后台”在 M2 | 14（含 `/analytics/events`） |
| 07 K 吧与雷总在线 | M2 | 12.1 明列 K 吧/CEO 在 M2 | 未逐条纳入 |
| 08 问答 | M2 | 12.1 明列问答在 M2 | 未逐条纳入 |
| 10 活动与俱乐部 | M3 | 12.1 明列俱乐部在 M3 | 未逐条纳入 |
| 11 投票与问卷 | M3 | 12.1 明列投票在 M3；问卷 v1.1 | 未逐条纳入 |
| 12 管理后台 | M2 | 12.1 明列“审核后台”在 M2；7 页签跨阶段 | 17 |
| 13 点赞卡 | M3 | 12.1 明列点赞卡在 M3 | 未逐条纳入 |
| 14 关怀中心 | M3 | 12.1 明列关怀在 M3 | 未逐条纳入 |
| 15 荣誉榜 | M3 | 12.1 明列荣誉在 M3 | 未逐条纳入 |
| 16 AI 助手与 RAG | M4 | 12.1 明列 RAG/AI 会话在 M4 | 未逐条纳入 |
| 19 通知 | M2 | 12.1 明列通知在 M2 | 8 |
| 20 积分与排行榜 | M3/M4 | 随荣誉/积分排期；不在 M1 | 未逐条纳入 |
| 05 资源/闯关/应用 | M2/M3 | 12.1 的 M1 只列“节日”；Q-27 按 M2/M3 排期 | 17（A/C/D 子模块） |

### 4.2 M1 模块内排除的端点

| 端点 | 所属 | 排除原因 |
|---|---|---|
| `GET /admin/members`、`PATCH /admin/members/{id}/role`、`GET /admin/roles`、`GET /admin/audit-logs`、`POST /admin/audit-logs/export` | 17 | 成员/角色/审计后台属 M2；M1 只需登录与会话 |
| `GET /notifications`、`POST /notifications/{id}/read` | 01 | 通知属 19/M2；首页只通过 `summary.notificationUnread` 返回未读数 |
| `GET /ops/flags`、`PATCH /ops/flags/{key}` | 01 | 运维开关不在 M1 端点表；未在 `_modules` 中单列 |
| `POST /ai/conversations`、`POST /ai/conversations/{id}/messages` | 01 | AI 属 16/M4 |
| `GET /admin/settings?key=home`、`PATCH /admin/settings` | 01 | 管理后台配置属 12/M2；M1 不生成配置写端点 |
| `POST /analytics/events` | 01/02/04/06 | 通用埋点上报，不是领域 API；未纳入 M1 骨架 |
| `GET /news/{id}/stats` | 02 | 文档标注“可选，二期” |
| `POST /admin/search/reindex`、`GET /admin/search/reindex/{jobId}` | 18 | 管理员运维接口，且 `search.admin.reindex` 为“建议，待评审” |

### 4.3 v1.1/v1.2 预留与建议待评审

- 12 的 `approvalId`/202 审批流：v1.1 预留，v1.0 不返回 202（Q-31），未纳入。
- 04 直播观看：v1.1 已纳入，新增 `POST /videos/{id}/live/end`；直播源通过播放票据签发，聊天/弹幕仍为 v1.2 预留、不提供接口。
- 11 问卷多题：v1.1；11 不在 M1。
- 16 AI 全量语料与评测闭环：v1.1；16 不在 M1。
- 标为“建议路由，待评审”的端点（04 `/videos/{id}`、09 `/docs/manage`）已纳入，但在 operation 上用 `x-todo` 标注。
- 标为“建议纳入 v1.0，待评审”的 09 导入/导出已纳入，并用 `x-todo` 标注。

---

## 5. 已知缺口（含已关闭项）

1. **首页跨模块聚合（M1 已收窄）**：`HomeSummary` 在 M1 只保证八个 M1 模块可产出的字段；`polls` 为空数组且不写入 `degraded`，`notificationUnread` 固定 0，AI 入口关闭，M2/M3 统计为 0/null。M2—M4 接入后复用同一 schema，不新增 M1 字段。
2. **05 节日权限码（已关闭，2026-12-14）**：`festival.read`、`festival.claim`、`festival.blessing.create`、`festival.manage` 已评审通过，迁入 `_shared.md` §3.2；相关 operation 的 `x-todo` 已移除。
3. **18 管理员重建接口未纳入**：`POST /admin/search/reindex` 与 `GET /admin/search/reindex/{jobId}` 依赖 `search.admin.reindex`（建议待评审），且属管理员运维，不在 M1。
4. **02 两个端点响应体（已关闭，2026-12-14）**：`PATCH /news/{id}` 已在 02 §5.7.3 给出 200 示例，OpenAPI 使用 `NewsUpdateResponse`；`DELETE /news/{id}/share-links/{shareId}` 已在 02 §5.6.2 明确 204（幂等）与 404 语义，OpenAPI `x-todo` 已移除。
5. **建议路由待评审**：04 `GET /videos/{id}`、09 `GET /docs/manage` 是 `README.md` §3.3 的“建议路由”，已用 `x-todo` 标注；若评审不通过，需回退到文档基线路由。
6. **02 分享响应为多态**：`POST /news/{id}/share` 按 `channel=link/forum/external` 返回不同结构，schema 使用 `oneOf` 但无 discriminator 字段；客户端需按请求 channel 分支。
7. **05 节日回顾结构未展开**：`FestivalCurrent.past[]` 的 `type`/`url` 枚举与 `yearList[]` 的完整字段在文档示例中只出现部分值；schema 按示例最小化，未编造枚举。
8. **09 导入/导出待评审**：两个端点标注“建议纳入 v1.0，待评审”，已纳入并加 `x-todo`；导入的 `visibility`/`tags` 以 JSON 字符串传递，未定义更细的表单校验。
9. **降级语义仅保留 key**：`HomeSummary.degraded` 只列区块 key；具体降级原因按 01 §5.1 只写服务端日志，不在 API 暴露。
10. **路径歧义 warning**：Redocly 报 8 条 `no-ambiguous-paths`，源于文档既有路径 `/news/shared/{token}` 与 `/news/{id}/*`、`/festival/blessings/{id}` 与 `/festival/{id}/claim` 的静态段/参数段歧义；未改路径名，运行时需保证静态段优先匹配。

---

## 6. 校验方法与结果

### 6.1 首选：Redocly CLI

```powershell
npx --yes @redocly/cli@latest lint "C:\project\BD_CEP\doc\openapi\openapi.yaml" --format=stylish
```

本次结果：

- **valid**：`Woohoo! Your API description is valid.`
- **8 warnings**：全部为 `no-ambiguous-paths`（见缺口 10）；无 error。
- Redocly recommended 规则包含 `operation-operationId-unique`、`path-parameters-defined` 等；校验通过说明：
  - `operationId` 唯一；
  - 每个 path 模板中的 `{param}` 都有对应 `parameters` 声明；
  - `$ref` 可解析。

### 6.2 环境与回退

- 本机 `python` 不可用（Windows Store 别名未安装）；`node v26.15.0`、`npx 11.21.3` 可用。
- 已执行的结构检查：
  - `operationId:` 计数：**72**；
  - tag 计数：auth 8 / home 1 / news 19 / albums 10 / videos 10 / festival 6 / docs 15 / search 3；
  - 文件行数：5265；
  - tab 字符：**0**；
  - 奇数缩进行：**0**（所有非空行缩进均为 2 的倍数）；
  - `x-todo`：**8**（建议路由、导入导出、公开端点鉴权说明等非阻塞项）。
- 若无网络、无法运行 Redocly，可用以下方式做最小校验：
  - Python：`python -I -c "import yaml,sys; d=yaml.safe_load(open(sys.argv[1],encoding='utf-8')); print(d['openapi'])" openapi.yaml`（需 PyYAML）。
  - Node：安装/使用 `js-yaml` 或 `yaml` 解析；再检查 `operationId` 唯一、path 参数覆盖。
  - 至少确认：无 tab、缩进一致、`operationId` 无重复、每个 `{param}` 有 `parameters`。

### 6.3 注意

- 本骨架不替代各模块详设；字段级校验、业务状态机、错误码与限流仍以 `doc/modules/` 为准。
- `x-permission` 直接取自模块文档权限表；无权限码的公开/仅登录端点留空并加 `x-todo`。
- `festival.*` 已于 2026-12-14 评审通过并迁入 `_shared.md` §3.2；其余标为“建议，待评审”的权限码、路由与端点保留原文口径，不用评审假设覆盖。

---

## 7. 文件

| 文件 | 说明 |
|---|---|
| `doc/openapi/openapi.yaml` | OpenAPI 3.1.0 骨架，71 个 operation，57 个 path |
| `doc/openapi/README.md` | 本说明 |

---

## 8. 修订记录

| 日期 | 版本 | 变更 | 依据 |
|---|---|---|---|
| 2026-12-16 | 0.2.1-m1 | 相册去掉「指定部门可见」：`GET /albums` 的 `visibility` 仅保留 `all`/`mine`；`AlbumSummary`/`AlbumCreateResponse`/`AlbumUpdateResponse` 去掉 `visibility`，`AlbumDetail`/`AlbumCreateRequest`/`AlbumUpdateRequest`/`AlbumUpdateResponse` 去掉 `departmentIds`；相关 `ALBUM_VISIBILITY_*`/`ALBUM_DEPARTMENT_*` 错误说明移除（相册统一全员可见） | `doc/M1-scope-freeze.md` §8；`doc/modules/README.md` §6.5 |
| 2026-12-16 | 0.2.2-m1 | 相册列表去掉筛选与排序：`GET /albums` 取消 `visibility`、`sort` 查询参数（仅保留 `cursor`、`limit`），固定返回全部未删除相册并按相册日期倒序（`date DESC, id DESC`） | `doc/M1-scope-freeze.md` §8；`doc/modules/README.md` §6.5 |
| 2026-12-16 | 0.2.3-m1 | 相册权限对齐：admin、reviewer、CEO 三种角色同权，可对任意未删除相册上传、编辑、排序、设封面、删除照片并删除相册（不再按 owner 限制）；更新 `albums_update`、`albums_delete`、`albums_addPhoto` 操作描述 | `doc/M1-scope-freeze.md` §8；`doc/modules/README.md` §6.5 |
