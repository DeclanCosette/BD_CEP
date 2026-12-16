# 开发约定（所有模块 Agent 必读）

> 本文件是并行开发的唯一技术契约。模块需求以 `doc/modules/*.md` 为准；本文件只规定**代码放哪、怎么写、不许动什么**。
> 架构基线：`doc/半岛医疗——文化交流平台.md`。M1 范围：`doc/M1-scope-freeze.md`。

## 1. 目录与所有权

| 层 | 路径 | 归属 |
|---|---|---|
| 后端模块 | `apps/api/src/modules/<name>/` | 该模块 Agent 独占 |
| 前端功能 | `apps/web/src/features/<name>/` | 该模块 Agent 独占 |
| 前端路由 | `apps/web/src/app/router/routes/<name>.ts` | 该模块 Agent 独占 |
| 生成类型 | `apps/web/src/api/types/openapi.ts` | 只读（M1 由 openapi.yaml 生成） |

**禁止修改**（共享文件，主 Agent 统一维护）：

- `apps/api/src/app.module.ts`、`apps/api/prisma/schema.prisma`、`apps/api/prisma/seed.ts`
- `apps/api/src/common/**`、`apps/api/src/infra/**`、`apps/api/src/main.ts`
- `packages/shared/**`、`packages/design-tokens/**`
- `apps/web/src/app/router/index.ts`、`apps/web/src/styles/**`、`apps/web/src/layout/**`
- `apps/web/src/components/base/**`、`apps/web/src/stores/session.ts|ui.ts|badge.ts`、`apps/web/src/api/client.ts`
- 其他模块的目录与路由文件

若发现数据模型缺字段/缺表：**不要改 schema**，在最终报告中写 `SCHEMA_GAPS:` 列出所需字段与理由。

## 2. 后端写法

- NestJS 12 + Fastify。控制器返回**裸资源**，不要 `{ data: ... }` 包络。
- 模块文件必须导出 `app.module.ts` 已引用的类名，例如 `export class NewsModule {}`。控制器/服务由模块 `controllers`/`providers` 注册。
- 统一前缀 `/api/v1` 已在 `main.ts` 设置，控制器路径**不要再写 `/api/v1`**。
- 鉴权：全局 `JwtAuthGuard` + `PermissionsGuard`。公开端点用 `@Public()`；需要权限码用 `@Permissions('news.manage')`（权限码取自 `@bd/shared` 的 `PERMISSIONS`）。
- 取当前用户：`@CurrentUser() user: JwtPayload`（`user.sub` 是 userId）。
- 错误：抛 `DomainError`（`apps/api/src/common/errors.ts`），错误码必须存在于 `@bd/shared` 的 `ERROR_CODES`；缺码时用全局码并在报告里注明。
- 分页：`parseLimit`、`encodeCursor`、`decodeCursor`、`pageResult`（`apps/api/src/common/pagination.ts`）。列表返回 `{ items, nextCursor }`；游标 payload 自定，但必须可逆。
- 幂等：写操作读 `Idempotency-Key` 由全局拦截器处理，业务侧无需实现。
- 数据库：`PrismaService`（`infra/prisma.service.ts`）。**模型之间没有 Prisma relation**，只存 ID；跨模块取用户/部门用 `DirectoryService`（`usersByIds`/`userSummary`/`deptScopeIds`），不要直接查 `users` 表。
- 审计：`AuditService.record({ actorId, action, targetType, targetId, before, after, ip, ua, requestId })`；管理类写操作必须记。
- 事件：`OutboxService.publish(eventType, data, actorId?)`；跨模块通知/积分用事件，不直接调别的模块 Service。
- 搜索索引：`MeiliService`（不可用时返回 `null`，调用方回退数据库）。
- 文件：`StorageService.presignPut/presignGet/publicUrl`。上传流程统一为「预签名直传 + 提交 key」。
- 通知：写 `notifications` 表即可（`NotificationService` 属 19 模块；其他模块通过 Outbox 事件 `notification.requested` 或直接 `prisma.notification.create`，二选一，推荐后者以保证 M1 可用）。
- 参数校验：class-validator DTO，`whitelist: true` 已全局开启；DTO 放模块内 `dto.ts`。
- 日期：数据库 UTC；接口输出 ISO 字符串。
- 状态字符串取值见 `packages/shared/src/enums.ts`；不要自造。

## 3. 前端写法

- Vue 3 `<script setup lang="ts">` + TypeScript。**不要引入 UI 框架、Tailwind、CSS-in-JS**；用全局样式类（见 `apps/web/src/styles/*.css`）与 `<style scoped>`。
- 设计 token 只用 CSS 变量：`--bg --card --sand --ink --ink-2 --ink-3 --line --line-soft --accent --accent-d --accent-soft --olive --gold --r --r-lg --sh-1 --sh-2 --serif` 等。颜色不得写死（头像调色板除外）。
- 请求：`import { api } from '@/api/client'`，`api<T>(path, { method, body, query })`；SSE 用 `openSse`。路径不含 `/api/v1`。
- 会话：`useSessionStore()`；权限：`usePermission().can('news.manage')`。
- 轻提示：`useToast()`（`success/warn/error`）。
- 列表分页：`useInfiniteList`（`@/composables/useInfinite`）。
- 日期/数字：`@/lib/date`、`@/lib/format`；头像：`@/lib/avatar`；图标：`<BaseIcon name="..." />`，可用名见 `@/lib/icons`。
- 基础组件：`BaseButton/BaseCard/BaseChip/BasePill/BaseAvatar/BaseInput/BaseTextarea/BaseSelect/BaseModal/BaseToast/BaseEmpty/BaseProgress/BaseTabs/BaseSkeleton/BaseIcon/RichBody`（`@/components/base/...`）。
- 页面文件名固定，路由文件按下面的映射替换 `PlaceholderView`：
  - `home` → `features/home/pages/HomePage.vue`
  - `news` → `NewsListPage.vue`、`NewsDetailPage.vue`、`NewsEditorPage.vue`（新建/编辑共用）、`NewsManagePage.vue`
  - `albums` → `AlbumsPage.vue`、`AlbumDetailPage.vue`
  - `videos` → `VideosPage.vue`
  - `festival` → `FestivalPage.vue`
  - `docs` → `DocsPage.vue`、`DocDetailPage.vue`、`DocEditorPage.vue`
  - `search` → `SearchPage.vue`
  - `forum` → `ForumPage.vue`、`ForumDetailPage.vue`、`ForumEditorPage.vue`
  - `kbars` → `KbarsPage.vue`、`KbarDetailPage.vue`、`CeoPage.vue`
  - `qa` → `QaPage.vue`、`QaDetailPage.vue`、`QaAskPage.vue`
  - `resources` → `ResourcesPage.vue`
  - `clubs` → `ClubsPage.vue`（`/clubs` 与 `/clubs/:id` 共用）、`ActivityDetailPage.vue`
  - `polls` → `PollsPage.vue`、`PollDetailPage.vue`
  - `admin` → `AdminPage.vue`（内部按 `:tab` 切换 7 个页签）
  - `cards` → `CardsPage.vue`
  - `care` → `CarePage.vue`
  - `honor` → `HonorPage.vue`
  - `game` → `GamePage.vue`
  - `apps` → `AppsPage.vue`
  - `ai` → `AiPage.vue`
  - `notifications` → `NotificationsPage.vue`
  - `points` → `PointsPage.vue`
- 页面顶部统一使用 `.page-head`（`.page-title` + `.page-desc` + `.page-head__actions`）；页头不带眉题小字（eyebrow），原型页头只有标题与说明。
- 移动端：≤980px 侧栏收起；内容用 `.grid--2/3/4`、`.split` 自适应；不要写固定宽度。
- 空态用 `<BaseEmpty>`；加载用 `<BaseSkeleton>`；错误提示用 `useToast().error`。
- 中文文案，语气克制、有温度；不要英文占位。

## 4. 接口契约

- M1 模块（home/news/albums/videos/festival/docs/search/auth）**必须**严格按 `doc/openapi/openapi.yaml` 与 `doc/openapi/README.md` 的路径、参数、响应字段实现。
- 非 M1 模块按各自模块文档 §5 的路径与字段实现；与 `_shared.md` §3.2 冲突时以 `_shared.md` 为准。
- 列表统一 `{ items, nextCursor, total? }`；详情直接返回资源。
- 写操作返回 200/201 + 资源；删除返回 204。
- 乐观锁：需要 `If-Match` 的端点用 `version` 字段，不匹配抛 `CONFLICT_VERSION`。

## 5. 交付要求

1. 后端：模块可编译、路由注册、权限与错误码正确、关键业务规则（状态机、可见范围、一人一票等）实现。
2. 前端：页面可渲染、接真实接口、加载/空/错误态齐全、权限按钮按 `usePermission` 隐藏。
3. 不写测试文件（主 Agent 统一补）；不跑全仓构建（会与其他 Agent 冲突），只做静态检查。
4. 最终报告格式：

```
MODULE: <name>
BACKEND: <文件列表>
FRONTEND: <文件列表>
ROUTES: <改动的路由文件>
ENDPOINTS: <实现的端点>
SCHEMA_GAPS: <无则写 none>
NOTES: <与其他模块的假设/冲突>
```
