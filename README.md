# 桃花岛社区 · 半岛医疗文化交流平台

NestJS + Fastify API 与 Vue 3 前端的 npm workspaces 单仓。模块设计见 `doc/modules/`，架构基线见 `doc/半岛医疗——文化交流平台.md`，开发约定见 `AGENTS.md`。

## 结构

```
apps/api        NestJS API（/api/v1）
apps/web        Vue 3 + Vite 前端
packages/shared 权限码、错误码、枚举、共享类型（CommonJS dist）
packages/design-tokens 设计 token（CSS 变量 + TS）
doc/            需求与契约文档
```

## 本地启动

1. 启动依赖（PostgreSQL 16；Redis / Meilisearch / MinIO 可选；相册/视频上传需要 MinIO）：

```bash
docker compose up -d
```

`minio-init` 会自动创建 `bd-culture` bucket 并写入本地开发 CORS（允许 `http://localhost:5173` / `http://127.0.0.1:5173` 的直传）。MinIO 控制台：`http://localhost:9001`（`minioadmin` / `minioadmin`）。

无 Docker 时，需自备 PostgreSQL 16，并修改 `.env` 的 `DATABASE_URL`。Redis/Meili 不可用时服务会降级：搜索回退数据库、缓存直读数据库。**S3 未配置**（`S3_BUCKET` 为空）时 presign 返回 503；**S3 已配置但 MinIO/S3 未启动**时 presign 仍会本地签名成功，浏览器直传 `PUT` 会失败（上传面板显示 `Failed to fetch`）。无 Docker 的完整启动步骤（含便携版 PostgreSQL、BOM/换行坑）见 `doc/dev-runbook.md`。

> 后端必须用 `nest start`（tsc）运行；`tsx`/esbuild 不产出装饰器元数据，会导致 DTO 校验与依赖注入失效。

2. 安装与初始化：

```bash
npm install
cp .env.example .env
npm run prisma:generate
npm run prisma:migrate   # 或 prisma db push
npm run seed
```

3. 启动：

```bash
npm run dev:api   # http://localhost:3000/api/v1
npm run dev:web   # http://localhost:5173
```

开发登录：本地 `/login` 页的「本地开发登录」提供管理员账号 `admin` / `admin123`（仅开发服务器渲染，生产构建不渲染）；接口 `POST /api/v1/auth/dev-login` 仍接受 `{ "wecomUserId": "lin.zhiwei" }` 供脚本使用。可用身份：`lin.zhiwei`（admin，显示名“管理员”）、`su.wan`（reviewer）、`gu.qinghe`（employee）、`chen.yu`（ceo）。生产环境必须 `ENABLE_DEV_LOGIN=false`。

## 脚本

| 命令 | 说明 |
|---|---|
| `npm run dev:api` / `npm run dev:web` | 开发服务 |
| `npm run build` | 构建 shared + api + web |
| `npm run typecheck` | 全仓类型检查 |
| `npm run prisma:generate` | 生成 Prisma Client |
| `npm run prisma:migrate` | 创建/应用迁移 |
| `npm run seed` | 开发种子数据 |
| `npm run gen:api-types` | 由 OpenAPI 生成前端类型 |

## 约定

- API 前缀 `/api/v1`；成功响应不套 `data`；错误体 `{ code, message, details?, requestId }`。
- 列表统一游标分页 `{ items, nextCursor, total? }`；写操作支持 `Idempotency-Key`；乐观锁用 `If-Match`。
- 认证：JWT access token（15m，`Authorization: Bearer`）+ refresh token（7d，HttpOnly Cookie，路径 `/api/v1/auth`，轮换并检测重放）。
- 权限：`@bd/shared` 的 `PERMISSIONS` 权限码，全局 `JwtAuthGuard` + `PermissionsGuard`。
- 数据模型无 Prisma relation，跨模块只存 ID；用户/部门通过 `DirectoryService` 读取。
- 设计 token 只用 CSS 变量（`packages/design-tokens/tokens.css`），不写死颜色。
