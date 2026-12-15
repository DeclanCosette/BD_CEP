# <模块名> 模块详细设计

> 文档版本：v0.1  
> 日期：2026-12-13  
> 对应主文档：半岛医疗——文化交流平台.md v1.5  
> 对应路由：<路由>  
> 范围版本：v1.0 / v1.1 / v1.2  
> Owner：<产品 / 技术>  
> 状态：初稿

> **对齐说明**：本文受《半岛医疗 · 文化交流平台（桃花岛社区）开发架构说明书》v1.5 约束。技术栈、API 规范、数据表、权限模型以主文档为准；与主文档冲突时，以主文档为准，并在 `README.md` 登记。新增字段、状态、接口、权限码必须标注“建议，待评审”。

---

## 0. 架构对齐摘要

| 基线约束 | 本模块落地方式 |
|---|---|
| 前端 Vue 3 + TypeScript + Vite | SFC 页面放在 `apps/web/src/features/<feature>/`；不引入 React/Tailwind/UI 组件库主题 |
| 路由 Vue Router 4，History 模式 | `<路由>`；企微内嵌无法回退时切 Hash，路由表不变 |
| 状态 Pinia + Vue Query | 会话/UI/草稿用 Pinia；服务端数据用 Vue Query |
| 样式原生 CSS + tokens + SCSS | 复用原型类名与主文档 2.2—2.4 token；断点 1180/980/700 |
| 后端 NestJS 模块化单体 | `apps/api/src/modules/<domain>/<module>/`；Controller → Service → Repository |
| Prisma + PostgreSQL 16 | 使用主文档 8.2 表；新增字段标“新增建议” |
| Redis | 缓存、计数、限流、幂等键、队列 |
| Meilisearch | 发布/更新/删除发领域事件，Worker 同步索引 |
| MinIO / S3 | 预签名直传；只存 `media_id` / `*_key` |
| API `/api/v1` + 游标分页 | `?cursor=&limit=`；返回 `{ items, nextCursor, total? }` |
| 错误格式 `{ code, message, details?, requestId }` | 字符串错误码；不使用数字码 |
| 写操作 `Idempotency-Key` | 所有有副作用的 POST 带幂等键 |
| 企业微信 OAuth + RBAC | access token 内存，refresh HttpOnly Cookie |
| 共享字典 | 角色、状态、权限码、通知、审计一律引用 `_shared.md` |

**依赖的 ADR**

| ADR | 与本文关系 |
|---|---|
| ADR-0001 | 前端 Vue 3 与视觉实现方式 |
| ADR-0002 | 模块化单体、事务与事件边界 |
| ADR-0003 | PostgreSQL / pgvector / Meilisearch |
| ADR-0004 | 企微 OAuth、会话、角色与数据范围 |

**本模块范围**

| 版本 | 范围 |
|---|---|
| v1.0 | <本批必须交付> |
| v1.1 | <增强项；无则写“无”> |
| v1.2 | <后置项；无则写“无”> |

**与其他模块的依赖**

| 模块 | 依赖内容 | 方向 |
|---|---|---|
| <模块> | <接口/事件/数据> | 本模块 → 对方 / 对方 → 本模块 |

---

## 1. 模块定位

<一段话说清模块存在的理由，不写空话。>

### 1.1 模块边界

| 归属 | 内容 |
|---|---|
| 本模块负责 | <页面、接口、数据、配置、埋点> |
| 依赖但不负责 | <登录、文件、搜索、通知、审计等> |
| 共用外壳 | 侧栏、顶栏、页脚、全局发布弹窗（由布局模块负责） |

### 1.2 明确不做

- <不做 A，原因>
- <不做 B，原因>
- <原型演示逻辑不进入生产；静态说明条、营销/占位文案（“上线后/后续版本开放/敬请期待”）、未上线入口一律移除或不渲染，并在 2.1 写清处置>

### 1.3 典型使用场景

| 角色 | 场景 | 模块要满足 |
|---|---|---|
| 员工 | <场景> | <结果> |
| 审核员 | <场景> | <结果> |
| 管理员 | <场景> | <结果> |
| CEO | <场景> | <结果> |

### 1.4 角色与权限概览

| 角色 | 可做 | 不可做 |
|---|---|---|
| employee | <…> | <…> |
| reviewer | <…> | <…> |
| admin | <…> | <…> |
| ceo | <…> | <…> |

---

## 2. 原型走查与前端样式基线

### 2.1 页面基本信息

| 项 | 内容 |
|---|---|
| 路由 | `<路由>` |
| 页面标题 | <标题> |
| 入口 | <导航/首页/搜索/通知> |
| 权限 | <权限码> |
| 原型位置 | `page.html` 中 <视图/样式段> |
| 生产差异 | <localStorage/演示身份/假数据 → 生产方案；每个原型展示项的处置：保留 / 改造 / 移除> |

> 原型走查中的静态说明、营销或占位文案、未上线入口不是需求（见 `README.md`「原型展示项处置规则」）：必须给出处置结论，未实现的功能不渲染入口，也不保留“上线后 / 后续版本开放”等占位提示。

### 2.2 信息架构

| 顺序 | 区域 | 内容 | 交互 |
|---|---|---|---|
| 1 | 页头 | <标题、说明、主操作> | <…> |
| 2 | <区域> | <内容> | <…> |
| 3 | <区域> | <内容> | <…> |

### 2.3 布局与响应式

| 视口 | 规则 |
|---|---|
| 1440×900 | <列宽、间距、卡片尺寸> |
| 1024×768 | <断点变化> |
| 390×844 | <单列、触控、弹窗> |

- 外壳：侧栏 238px、顶栏 64px、内容区 1180px、内边距 26/30/70。
- 断点：≤1180 / ≤980 / ≤700，具体变化按主文档 2.7。
- 375px 无横向滚动；触控热区 ≥44×44px。

### 2.4 设计 token

> 只引用主文档 2.2—2.4 与 `packages/design-tokens`，不重新定义颜色/字体/圆角/阴影。

| Token | 用途 |
|---|---|
| `--bg` `--card` `--sand` | 页面/卡片/浅块 |
| `--ink` `--ink-2` `--ink-3` | 主/次/辅助文字 |
| `--line` `--line-soft` | 边框/分隔线 |
| `--accent` `--accent-d` `--accent-soft` | 主色/强调/浅底 |
| `--olive` `--olive-soft` | 成功/已解决 |
| `--gold` `--gold-soft` | 荣誉/待处理 |
| `--r` `--r-lg` `--sh-1` `--sh-2` | 圆角/阴影 |

### 2.5 逐元素样式

| 元素 | 规格 |
|---|---|
| 页头标题 | <字号/字重/行高/颜色> |
| 区块标题 | 16px/600，前置 3×14px 主色竖条 |
| 卡片 | 白底、1px `--line`、14px 圆角、`--sh-1` |
| 主按钮 | 36px 高、10px 圆角、13px/500 |
| Chip | 30px 高、999 圆角、12.5px |
| Pill | 21—22px 高、11px |
| 输入框 | 36—40px 高、9—11px 圆角、聚焦光环 |
| 空态 | 42px 圆形浅底图标 + 13px 主文案 |

> 所有数值必须来自原型或主文档；没有依据的像素值不写。

### 2.6 组件与状态

| 组件 | default | hover | active | disabled | loading | empty | error | no-permission |
|---|---|---|---|---|---|---|---|---|
| <组件> | <…> | <…> | <…> | <…> | <…> | <…> | <…> | <…> |

### 2.7 视觉验收清单（PR 必过）

- [ ] 外壳尺寸与主文档一致：238 / 64 / 1180 / 26-30-70。
- [ ] 颜色、圆角、阴影全部来自 token；无未登记硬编码。
- [ ] <模块关键元素 1> 尺寸/字号/间距与原型一致。
- [ ] <模块关键元素 2> 状态完整：default/hover/active/disabled/loading/empty/error。
- [ ] 1440 / 1024 / 390 三档截图对比，关键页差异 <0.5%，其他 <1%。
- [ ] 375px 无横向滚动；键盘可达；焦点环可见；图片有 alt。
- [ ] 无 Tailwind / 组件库主题 / Web Font / 暗色主题。

---

## 3. 前端架构与数据模型

### 3.1 状态划分

| 类型 | 内容 | 存放 |
|---|---|---|
| 会话/权限 | 当前用户、角色、权限码 | Pinia `session` |
| UI | 筛选、弹窗、Toast、抽屉 | Pinia `ui` / 组件本地 |
| 草稿 | <草稿> | Pinia `draft` + localStorage |
| 服务端数据 | <列表/详情/统计> | Vue Query |
| 表单 | <表单> | 组件本地 |

### 3.2 TypeScript 类型定义（建议由 OpenAPI 生成）

```ts
// 只写本模块核心类型；字段名与 API 契约一致
interface <Entity> {
  id: string;
  // ...
}

interface <Entity>ListResponse {
  items: <Entity>[];
  nextCursor: string | null;
  total?: number;
}
```

### 3.3 字典与枚举

| 枚举 | 值 | 来源 |
|---|---|---|
| <枚举> | <值> | `packages/shared` / `_shared.md` |

### 3.4 路由、查询参数、深链接

| 路由/参数 | 说明 |
|---|---|
| `<路由>` | <页面> |
| `<路由>/:id` | <详情> |
| `?cursor=&limit=` | 分页 |
| `?<filter>=` | 筛选 |

- 详情页可刷新、可分享；未登录跳 `/login?redirect=`。
- 404 使用统一空态，不跳回首页。

### 3.5 Vue Query 缓存键与失效

| 数据 | queryKey | staleTime | 失效时机 |
|---|---|---|---|
| <列表> | `['<module>','list',filters]` | 30s | 创建/更新/删除 |
| <详情> | `['<module>','detail',id]` | 60s | 更新/删除 |

### 3.6 组件分层

| 层 | 组件 | 职责 |
|---|---|---|
| page | `<Module>Page.vue` | 查询、分页、筛选、权限、空态/错误态 |
| feature | `<ModuleList>` / `<ModuleDetail>` | 业务组合 |
| ui | `BaseButton` / `BaseCard` / `BaseModal` / `BaseEmpty` | 无业务语义 |

### 3.7 表单校验、弹窗、Toast、草稿

- 校验：必填、长度、格式、范围；错误文案贴近字段。
- 弹窗：焦点陷阱、ESC、遮罩关闭、滚动锁定；移动端底部抽屉。
- Toast：成功/失败/信息；3 秒自动消失；同一消息去重。
- 草稿：按用户隔离；关闭前提示未保存；存草稿不校验完整正文。

---

## 4. 前后端交互总览

### 4.1 交互原则

1. **服务端筛选与分页**：前端不在全量数组上过滤。
2. **身份服务端解析**：前端不传可信 `userId`。
3. **读缓存、写幂等**：GET 带 ETag；写操作带 `Idempotency-Key`。
4. **权限前置**：不可见内容在服务端过滤，不返回标题/正文。
5. **可降级**：单区块失败不拖垮整页；降级原因只写日志。
6. **事件驱动**：跨模块通过 Outbox/领域事件，不直接查表。

### 4.2 接口清单

> 路径省略前缀 `/api/v1`；所有接口默认要求登录。

| 方法 | 路径 | 用途 | 权限 | 缓存 |
|---|---|---|---|---|
| GET | `/<resource>` | 列表 | `<module>.read` | 私有 30s + ETag |
| GET | `/<resource>/{id}` | 详情 | `<module>.read` | 私有 60s + ETag |
| POST | `/<resource>` | 创建 | `<module>.create` | 不缓存 |
| PATCH | `/<resource>/{id}` | 更新 | `<module>.update` | 写后失效 |
| DELETE | `/<resource>/{id}` | 删除 | `<module>.delete` | 写后失效 |

### 4.3 统一响应与错误码

**成功**

```json
{
  "id": "uuid",
  "createdAt": "2026-12-13T10:24:00+08:00"
}
```

**失败**

```json
{
  "code": "<MODULE>_<REASON>",
  "message": "可直接展示的中文说明",
  "details": { "field": "reason" },
  "requestId": "req_20261213_102400_7f3a"
}
```

| code | HTTP | 场景 |
|---|---|---|
| `<MODULE>_NOT_FOUND` | 404 | 资源不存在/无权查看 |
| `<MODULE>_INVALID_STATE` | 409 | 状态不允许 |
| `<MODULE>_VALIDATION` | 422 | 字段校验失败 |
| `RATE_LIMITED` | 429 | 限流 |
| `INTERNAL_ERROR` | 500 | 未预期错误 |

### 4.4 分页、排序、筛选、游标

- `cursor` 不透明 base64url；`limit` 默认 20，最大 100。
- 排序：`<field> DESC, id DESC`；置顶/精选规则按模块定义。
- 筛选：服务端白名单；非法值 422。
- `total` 仅首次请求返回。

### 4.5 幂等、并发、重试

- 写操作带 `Idempotency-Key`；同 key 同 body 返回首次结果。
- 乐观锁：`If-Match: W/"<resource>-{id}-{updatedAtEpoch}"`；冲突 409。
- 并发写：数据库行锁/唯一约束；Redis 仅做预扣，失败补偿。
- 客户端重试：GET 指数退避；POST 仅在幂等键相同下重试。

---

## 5. 核心接口契约

> 每个接口必须写全：method + path、用途、认证与角色、请求头/路径/查询/body、成功响应 schema + 示例、错误码、分页/幂等/限流、领域事件。不得用 `...` 省略关键字段。

### 5.1 `GET /api/v1/<resource>` — 列表

**用途**：<…>  
**认证与角色**：`Authorization: Bearer`；`<module>.read`；数据范围 `<all/department/self>`。

**请求**

```http
GET /api/v1/<resource>?cursor=<cursor>&limit=20
Authorization: Bearer <access_token>
If-None-Match: W/"<resource>-v1-..."
```

| 参数 | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|
| `cursor` | string | 否 | — | 不透明游标 |
| `limit` | int | 否 | 20 | 1—100 |
| `<filter>` | enum | 否 | `all` | <…> |

**响应 200**

```json
{
  "items": [
    {
      "id": "uuid",
      "title": "示例标题",
      "createdAt": "2026-12-13T10:24:00+08:00"
    }
  ],
  "nextCursor": "eyJ0IjoiMjAyNi0xMi0xM1QxMDoyNDowMCswODowMCIsImlkIjoidXVpZCJ9",
  "total": 128
}
```

**错误**

| HTTP | code | 场景 |
|---|---|---|
| 401 | `AUTH_UNAUTHORIZED` | 未登录 |
| 403 | `FORBIDDEN_SCOPE` | 数据范围不足 |
| 422 | `VALIDATION_INVALID_CURSOR` | 游标非法 |

**分页/缓存**：默认 20，最大 100；私有 30s + ETag。  
**领域事件**：无（只读）。

### 5.2 `GET /api/v1/<resource>/{id}` — 详情

**用途**：<…>  
**认证与角色**：`<module>.read`；资源级校验 `<…>`。

**请求**

```http
GET /api/v1/<resource>/<uuid>
Authorization: Bearer <access_token>
```

**响应 200**

```json
{
  "id": "uuid",
  "title": "示例标题",
  "body": [],
  "createdAt": "2026-12-13T10:24:00+08:00",
  "updatedAt": "2026-12-13T10:24:00+08:00"
}
```

**错误**：401 `AUTH_UNAUTHORIZED`；404 `<MODULE>_NOT_FOUND`（不泄露存在性）。  
**缓存**：私有 60s + ETag。

### 5.3 `POST /api/v1/<resource>` — 创建

**用途**：<…>  
**认证与角色**：`<module>.create`；数据范围 `self`。

**请求**

```http
POST /api/v1/<resource>
Authorization: Bearer <access_token>
Idempotency-Key: 7c1e9f2a-...
Content-Type: application/json

{
  "title": "示例标题",
  "body": "示例正文"
}
```

**响应 201**

```json
{
  "id": "uuid",
  "status": "pending",
  "createdAt": "2026-12-13T10:24:00+08:00"
}
```

**错误**

| HTTP | code | 场景 |
|---|---|---|
| 401 | `AUTH_UNAUTHORIZED` | 未登录 |
| 403 | `FORBIDDEN_ROLE` | 无权限 |
| 409 | `CONFLICT_DUPLICATE` | 重复提交 |
| 422 | `VALIDATION_FAILED` | 字段校验失败 |
| 429 | `RATE_LIMITED` | 超出频率 |

**分页/幂等/限流**：强制 `Idempotency-Key`；限流按 `_shared.md` 4.5。  
**领域事件**：`<module>.created`。

### 5.4 `PATCH /api/v1/<resource>/{id}` — 更新

**用途**：<…>  
**认证与角色**：`<module>.update`；资源级校验 `<owner/admin>`。

**请求**

```http
PATCH /api/v1/<resource>/<uuid>
Authorization: Bearer <access_token>
Idempotency-Key: 7c1e9f2a-...
If-Match: W/"<resource>-<uuid>-1765583040"

{
  "title": "更新后的标题"
}
```

**响应 200**

```json
{
  "id": "uuid",
  "updatedAt": "2026-12-13T10:30:00+08:00"
}
```

**错误**：401 / 403 / 404 / 409 `CONFLICT_VERSION` / 422 / 429。  
**领域事件**：`<module>.updated`。

### 5.5 `DELETE /api/v1/<resource>/{id}` — 删除

**用途**：<…>  
**认证与角色**：`<module>.delete`；资源级校验 `<owner/admin>`。

**请求**

```http
DELETE /api/v1/<resource>/<uuid>
Authorization: Bearer <access_token>
Idempotency-Key: 7c1e9f2a-...
```

**响应 204**：无 body。  
**错误**：401 / 403 / 404 / 409 `<MODULE>_INVALID_STATE`。  
**领域事件**：`<module>.deleted`。

> 按模块需要继续增加接口（审核、投票、核销、预约等），保持同样字段完整度。

---

## 6. 交互流程

### 6.1 首屏加载

```mermaid
sequenceDiagram
    participant U as 用户
    participant W as Web SPA
    participant A as API
    participant D as PostgreSQL
    U->>W: 打开 <路由>
    W->>A: GET /api/v1/<resource>
    A->>A: 校验 JWT + 权限码 + 数据范围
    A->>D: 查询列表
    D-->>A: rows
    A-->>W: { items, nextCursor }
    W-->>U: 渲染列表 / 空态 / 错误态
```

### 6.2 主流程

<逐步描述；至少 1 张 Mermaid 状态机或时序图。>

```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> pending: 提交
    pending --> published: 通过
    pending --> rejected: 驳回
    rejected --> pending: 修改重提
    published --> archived: 下架
```

### 6.3 异常、空态、无权限、网络失败

| 场景 | 表现 | 处理 |
|---|---|---|
| 空列表 | 空态文案 + 主操作 | 不塌陷 |
| 403 | 403 空态 | 保留返回 |
| 404 | 资源不存在 | 不泄露标题 |
| 5xx | 错误态 + 重试 | Toast + Sentry |
| 弱网 | 骨架屏 + 超时 15s | 重试；图片占位 |

### 6.4 移动端差异

- ≤980px：侧栏抽屉；主区全宽。
- ≤700px：单列；弹窗底部抽屉；触控热区 ≥44px。
- 375px 无横向滚动。

---

## 7. 业务规则与口径

### 7.1 状态机与状态迁移

| 当前 | 事件 | 下一状态 | 触发者 | 校验 |
|---|---|---|---|---|
| `draft` | 提交 | `pending` | 作者 | 必填完整 |
| `pending` | 通过 | `published` | 审核员/管理员 | 有权限 |
| `pending` | 驳回 | `rejected` | 审核员/管理员 | 理由必填 |
| `rejected` | 重提 | `pending` | 作者 | 已修改 |
| `published` | 下架 | `archived` | 管理员 | 二次确认 |

### 7.2 校验规则、长度、频率、配额

| 字段/动作 | 规则 |
|---|---|
| 标题 | 5—80 字 |
| 正文 | 1—<N> 字 |
| 标签 | ≤5 个，每个 ≤10 字 |
| 图片 | ≤9 张，单张 ≤10MB |
| 频率 | 按 `_shared.md` 4.5 |

### 7.3 计数口径、排序规则、可见性

| 项 | 口径 |
|---|---|
| 计数 | 以数据库为准；Redis 仅缓存 |
| 排序 | `<field> DESC, id DESC` |
| 可见性 | `visibility` + 资源级校验 |
| 计数去重 | 同一用户同一目标只计一次 |

### 7.4 SLA、超时、重试、补偿

| 项 | 规则 |
|---|---|
| 审核 SLA | 24 小时；95% 达标 |
| 接口超时 | 15s；外部依赖 5s |
| 重试 | GET 指数退避；POST 同幂等键 |
| 补偿 | Outbox + Worker；失败进死信 |

### 7.5 防刷、反作弊、幂等

- 自赞/自投票不计分；同 IP/同设备频控。
- 唯一约束兜底；重复请求返回首次结果。
- 异常行为告警；管理员可冻结/回滚。

---

## 8. 权限与数据范围

### 8.1 权限码

| 权限码 | 说明 | 默认角色 | 数据范围 |
|---|---|---|---|
| `<module>.read` | 查看 | 全员 | `all/department` |
| `<module>.create` | 创建 | 全员 | `self` |
| `<module>.update` | 更新 | owner/admin | `self/all` |
| `<module>.delete` | 删除 | admin | `all` |
| `<module>.moderate` | 审核 | reviewer/admin | `all` |

### 8.2 角色矩阵

| 能力 | employee | reviewer | admin | ceo |
|---|---|---|---|---|
| 查看 | ✓ | ✓ | ✓ | ✓ |
| 创建 | ✓ | ✓ | ✓ | ✓ |
| 审核 | — | ✓ | ✓ | — |
| 配置 | — | — | ✓ | — |

### 8.3 数据范围

| 范围 | 规则 |
|---|---|
| `all` | 全部可见内容 |
| `department` | `department_ids` 包含用户部门 |
| `self` | `author_id = 当前用户` |

### 8.4 资源级校验

| 资源 | 校验 |
|---|---|
| <资源> | <归属/可见性/状态> |

### 8.5 审计事件

| 事件 | 触发 | 记录 |
|---|---|---|
| `<module>.<object>.<action>` | <…> | actor、target、before/after、ip、ua |

### 8.6 401/403 前端表现

- 401：跳 `/login?redirect=`；企微内自动 OAuth。
- 403：403 空态，不白屏，不泄露资源标题。
- 资源越权：404 统一空态。

---

## 9. 数据模型

### 9.1 表清单

| 表 | 用途 | 主文档映射 |
|---|---|---|
| `<table>` | <…> | 8.2 `<table>` |

### 9.2 字段

**`<table>`**

| 字段 | 类型 | 可空 | 默认 | 说明 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `created_at` | timestamptz | 否 | `now()` | 创建时间 |
| `updated_at` | timestamptz | 否 | `now()` | 更新时间 |
| `deleted_at` | timestamptz | 是 | `null` | 软删除 |
| `<field>` | <type> | <是/否> | <default> | <…> |

### 9.3 索引、唯一约束、检查约束

| 类型 | 定义 | 目的 |
|---|---|---|
| 索引 | `(<field>, created_at DESC)` | 列表 |
| 唯一 | `(a, b)` | 防重 |
| 检查 | `status IN (...)` | 状态合法 |

### 9.4 保留、软删除、PII

| 项 | 规则 |
|---|---|
| 保留 | <…> |
| 软删除 | `deleted_at`；默认查询排除；30 天后物理删除 |
| PII | <L1—L4> |

### 9.5 迁移与种子

- Prisma Migrate；每次变更附迁移与回滚说明。
- `seed:dev` 复刻原型数据；`seed:prod` 只建管理员/部门/默认配置。
- 生产禁止 `seed:dev`；CI 校验环境变量。
- 新增字段标“新增建议”，先向后兼容，再切读写。

---

## 10. 非功能

### 10.1 性能目标

| 指标 | 目标 |
|---|---|
| 列表 P95 | < 250ms |
| 详情 P95 | < 200ms |
| 写操作 P95 | < 400ms |
| 首屏 LCP（4G） | < 2.5s |
| 搜索 P95 | < 150ms |

### 10.2 缓存与失效

| 资源 | 键 | TTL | 失效 |
|---|---|---|---|
| <列表> | `<module>:list:...` | 30s | 写操作 |
| <详情> | `<module>:detail:{id}` | 60s | 更新/删除 |

### 10.3 可访问性

- 键盘可达；焦点环 2px；弹窗焦点陷阱；ESC 关闭。
- 图标按钮 `aria-label`；图片 `alt`；表格有表头。
- 对比度 ≥4.5:1；尊重 `prefers-reduced-motion`。

### 10.4 安全

- 输入校验、输出转义；富文本白名单清洗；禁止 `v-html`。
- 上传类型/大小/内容校验；图片重编码；EXIF 清除；病毒扫描。
- 越权测试入 CI；UUID 不泄露顺序；签名 URL 短时效。
- 敏感字段日志脱敏；密钥不落库、不进日志。

### 10.5 可观测性

- 结构化日志，含 `requestId`、`userId`、`route`、`latency`。
- 指标：QPS、P95、错误率、队列积压、缓存命中。
- 告警：5xx >1%、P95 >1s、队列 >1000。
- 前端 Sentry 采样 10%。

---

## 11. 验收与测试

### 11.1 验收清单

- [ ] 路由与主文档 3.2 一致；新增路由标“建议”。
- [ ] 列表/详情/创建/更新/删除主流程可用。
- [ ] loading / empty / error / no-permission / mobile 五态完整。
- [ ] 权限码、角色、数据范围、资源级校验生效。
- [ ] 分页、排序、筛选、幂等、限流符合契约。
- [ ] 审计事件写入；通知按模板发送。
- [ ] 三档视觉回归通过。

### 11.2 关联需求与测试

| 需求 | 测试 |
|---|---|
| `R-xx` | `E2E-xx` / `API-xx` / `SEC-xx` |

### 11.3 用例类型

| 类型 | 覆盖 |
|---|---|
| 正向 | 主流程 |
| 负向 | 无权限、非法参数、重复提交 |
| 边界 | 长度、分页、截止时间、并发 |
| 并发 | 重复核销、重复报名、重复投票 |
| 弱网 | 超时、重试、占位 |
| 空态 | 无数据、筛选无结果 |
| 无权限 | 403/404 |
| 视觉 | 1440/1024/390 |

### 11.4 接口契约与幂等测试

- OpenAPI Schema 校验；示例与实现同源。
- 同 `Idempotency-Key` 重复请求返回首次结果。
- 同 key 不同 body 返回 409。
- 并发 10 次核销/报名/投票，仅 1 次成功。
- 越权读/写返回 403/404，不泄露标题。

---

## 12. 埋点

| 事件 | 触发 | 属性 | 目的 | 隐私 |
|---|---|---|---|---|
| `<module>_viewed` | 页面进入 | `route`、`source` | 入口效果 | p0 |
| `<module>_created` | 创建成功 | `object_id`、`type` | 供给 | p1 |
| `<module>_failed` | 操作失败 | `code`、`route` | 体验 | p0 |

- 不写入姓名、手机号、正文、留言、搜索词、token、兑换码。
- 批量上报 `POST /analytics/events`；失败不阻断主流程。

---

## 13. 开放问题与假设

### 13.1 未决问题

| ID | 问题 | 影响 | 建议 | Owner | 截止 |
|---|---|---|---|---|---|
| Q-01 | <…> | <…> | <…> | <…> | <…> |

### 13.2 假设

| ID | 假设 | 不成立的影响 | 验证 |
|---|---|---|---|
| A-xx | <…> | <…> | <…> |

### 13.3 依赖

| 依赖 | 内容 | Owner | 截止 |
|---|---|---|---|
| <…> | <…> | <…> | <…> |

---

## 附录 A：原型文案

| 位置 | 文案 |
|---|---|
| <…> | <…> |

## 附录 B：枚举字典

| 枚举 | 值 | 说明 |
|---|---|---|
| <…> | <…> | <…> |

## 附录 C：字段字典

| 字段 | 类型 | 说明 |
|---|---|---|
| <…> | <…> | <…> |

## 附录 D：相关链接

| 文档 | 路径 |
|---|---|
| 主文档 | `../半岛医疗——文化交流平台.md` |
| 共享字典 | `_shared.md` |
| 追溯矩阵 | `../traceability.yaml` |
| 原型 | <https://www.workbuddy.link/p/8Db1ThW8gauWrCSrVuiaeO> |
