# 开发启动说明

本项目使用 npm workspaces。**NestJS 必须通过 `nest start`（tsc 编译）运行，不要用 `tsx`/`esbuild` 启动**：tsx 不产出 `emitDecoratorMetadata`，会导致 `ValidationPipe` 无法识别 DTO 类型、`HttpAdapterHost` 等装饰器注入失效，表现为「参数校验全部跳过」或启动期 `Cannot read properties of undefined`。

## 后端

```powershell
cd apps\api
npm run dev        # = npm run build -w @bd/shared && nest start --watch
```

- `npm run dev:fast`（tsx watch）仅用于临时排查，不作为开发入口。
- 生产构建：`npm run build -w @bd/api`（`nest build` → `dist/`），启动 `node dist/main.js`。
- 生产必须设置 `ENABLE_DEV_LOGIN=false`。

## 数据库（无 Docker 时）

便携版 PostgreSQL 16 位于 `C:\project\_tools\pg16\pgsql`，数据目录 `C:\project\_tools\pgdata`：

```powershell
& C:\project\_tools\pg16\pgsql\bin\pg_ctl.exe -D C:\project\_tools\pgdata -l C:\project\_tools\pg.log -o "-p 5432" start
```

角色 `bd` / 密码 `bd`，库 `bd_culture`（UTF8）。首次初始化：

```powershell
npm run prisma:generate
npm run prisma:migrate
npm run seed
```

> `prisma/migrations/migration_lock.toml` 必须是**无 BOM 的 UTF-8 + LF**，否则 Prisma 报 `P3019 … <PROVIDER NOT FOUND>`。

## 前端

```powershell
cd apps\web
npm run dev        # http://localhost:5173
```

## 冒烟

```powershell
powershell -ExecutionPolicy Bypass -File scripts/smoke-all.ps1
```

脚本用 `lin.zhiwei` 开发登录，逐个请求 30 个代表性 GET，输出 `OK/FAIL`，任一失败以退出码 1 结束。

## 开发登录

本地 `/login` 的「本地开发登录」使用管理员账号 `admin` / `admin123`（数据库中为 `wecom_user_id=lin.zhiwei`，显示名“管理员”，密码为 scrypt 哈希，仅开发环境可用）。

脚本/接口：`POST /api/v1/auth/dev-login`，body `{ "username": "admin", "password": "admin123" }`；也兼容 `{ "wecomUserId": "lin.zhiwei" }`。开发身份：`lin.zhiwei`（admin/管理员）、`su.wan`（reviewer）、`gu.qinghe`（employee）、`chen.yu`（ceo）。

- 前端 `/login` 的「本地开发登录」只在开发服务器（`import.meta.env.DEV`）渲染，且 `VITE_DEV_LOGIN=false` 可关闭；生产构建（`vite build`）一律不渲染，若生产模式设置了 `VITE_DEV_LOGIN=true` 构建会直接失败。
- 后端 `ENABLE_DEV_LOGIN` 在生产必须为 `false`（默认关闭）。

## AI 推荐问题配置

`admin_settings` 的 `ai.config`：`{ "starters": ["问题 1", "问题 2"] }`，最多 6 条，通过 `GET /api/v1/ai/health` 的 `starters` 下发；管理后台「AI 助手」页签（`/admin/ai`）可编辑。种子数据默认写入 4 条；为空则前端不显示推荐问题。
