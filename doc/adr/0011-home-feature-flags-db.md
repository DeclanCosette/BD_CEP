# ADR-0011：首页运维开关采用数据库表 + 5 秒进程内缓存

- **状态**：已接受
- **日期**：2026-12-13
- **决策人**：架构组、后端 Lead、运维
- **相关**：`首页.md` 13.2、15.3；ADR-0010；`home/runbook.md`
- **归属**：表、service、接口、默认值与失败兜底由开发交付；管理页操作流程与日常开关由运维接手。

## 背景

- 公司目前没有内部配置中心（Nacos / Apollo / Consul / etcd / 统一开关平台），也不希望为首页单独引入一套。
- 首页需要 6 个运维开关（见 ADR-0010）：AI、动态、投票、相册、侧栏、强制降级。
- 目标是故障时**秒级止损**，不能等发版或滚动重启。
- 系统为公司内部使用，约 2000 人、2–3 个 API 实例，运维压力低；方案要尽量少组件、少运维。
- PostgreSQL 已是首页的硬依赖，Redis 是可选加速层；不应为开关再增加一个“配置服务挂了首页就不可用”的依赖。
- `admin_settings` 是租户级业务配置，缓存 60 秒、权限属于业务管理员，不适合承载应急开关（ADR-0010）。

## 备选方案

| 方案 | 说明 |
|---|---|
| A. 环境变量 + 滚动重启 | 改部署配置，重启实例 |
| B. `admin_settings` 增加 `ops_home` 键 | 复用现有表与接口 |
| C. 新增 `feature_flags` 表 + 5s 进程内缓存 | 专用表，定时重载 |
| D. Redis 作为开关存储 | 读写 Redis，pub/sub 或轮询 |
| E. 第三方开关平台（Unleash 等） | 引入外部服务 |

## 评估

| 维度 | A 环境变量 | B admin_settings | C feature_flags | D Redis | E 第三方 |
|---|---|---|---|---|---|
| 生效速度 | 分钟级 | 5–60s，需改缓存语义 | ≤5s | ≤5s | 秒级 |
| 新增组件 | 无 | 无 | 无（复用 DB） | 依赖 Redis | 新服务 |
| 持久与审计 | 依赖发布系统 | 有，但语义混用 | 有，独立审计 | 需额外持久化 | 有 |
| 权限隔离 | 部署权限 | 与业务配置混用 | 独立权限码 | 需自建 | 有 |
| 实现成本 | 最低 | 低 | 低（约 3–4 人日） | 中 | 高 |
| 故障时可靠性 | 需重启，最差 | DB 可用即可 | DB 可用即可 | Redis 故障需兜底 | 依赖外部 |
| 适合低运维团队 | 否 | 勉强 | **是** | 中 | 否 |

## 决定

采用 **C：`feature_flags` 表 + 5 秒进程内缓存**。

### 数据表

```sql
feature_flags (
  id          uuid primary key,
  env         varchar(16) not null,      -- prod / staging
  key         varchar(64) not null,      -- home.block.ai.enabled
  enabled     boolean     not null,
  scope       varchar(32) not null default 'home',
  owner       varchar(64),
  reason      text,
  expires_at  timestamptz,
  version     int         not null default 1,
  updated_by  uuid,
  updated_at  timestamptz not null default now(),
  unique (env, key)
)
```

- 开关按**环境**隔离，不按租户；当前系统单租户，`env` 足够。
- `reason` 与 `expires_at` 用于临时止损，避免开关永久化。
- `version` 用于乐观锁，防止两个管理员互相覆盖。

### 读取

```text
isEnabled(key, defaultValue):
  1. 进程内 Map 未过期（5s）→ 直接返回
  2. 过期 → SELECT * FROM feature_flags WHERE env = $1
  3. 成功 → 整体替换 Map，刷新 loadedAt
  4. 失败 → 保留上一次 Map；从未加载成功则用代码默认值
  5. 命中行但 expires_at < now → 返回 defaultValue，并记一条 warn
```

- 每次只查全表（约 10 行），2–3 个实例每 5 秒一次，数据库压力可忽略。
- **不引入 Redis pub/sub**：少一个故障点；5 秒的收敛时间对止损足够。
- 写入实例更新成功后立即刷新本地 Map，其他实例最迟 5 秒收敛。

### 写入

```http
GET   /api/v1/ops/flags?scope=home
PATCH /api/v1/ops/flags/{key}
Authorization: Bearer <access_token>
Content-Type: application/json

{ "enabled": false, "reason": "AI 上游超时，先关闭入口", "expiresAt": "2026-12-13T18:00:00+08:00", "version": 3 }
```

- 权限：`ops.flags.read` / `ops.flags.write`；默认只授予 `admin`，后续可单独授予运维角色。
- 校验：`reason` 必填；`expiresAt` 可选但建议填写；`version` 不匹配返回 409。
- 审计：写 `audit_logs`，`action=ops.flag.update`，记录前后值、原因、操作人、IP。
- 审计与业务配置分开，排障时能明确区分“运营改的”与“运维关的”。

### 默认值与失败方向

| 开关 | 代码默认 |
|---|---|
| `home.block.ai.enabled` | `true` |
| `home.block.feed.enabled` | `true` |
| `home.block.polls.enabled` | `true` |
| `home.block.albums.enabled` | `true` |
| `home.block.sidebar.enabled` | `true` |
| `home.degrade.force` | `false` |

- 配置读取失败时用默认值，**不能**因为读不到开关而整体关闭首页。
- `home.degrade.force` 绝不能默认为 `true`。
- 开关只能“减功能”，不能绕过权限或开启未发布功能（ADR-0010）。

### 管理入口

- 复用现有管理后台，新增一个「运维开关」页：开关、原因、过期时间、最后操作人。
- 不单独做运维平台；页面仅 `admin` 可见。
- 页面顶部提示：“临时关闭请填写原因与预计恢复时间，恢复后关闭开关。”

## 后果

**正面**

- 不引入新组件，不依赖配置中心；数据库已是必需依赖，不增加新的全局故障点。
- 5 秒内生效，满足首页止损；持久化与审计天然具备。
- 实现小：1 张表、1 个 service、2 个接口、1 个简单页面。
- 后续若公司上线配置中心，可平滑替换读取实现，接口与开关语义不变。

**负面 / 风险**

- 最坏 5 秒收敛，不是“点击即生效”；对首页可接受。
- 每个实例每 5 秒查一次表；若未来实例数大幅增加，可改为 Redis 缓存或配置中心。
- `expires_at` 采用读取时惰性判断，没有定时任务主动告警；管理页需展示“已过期”状态。
- 开关长期不清理会积累；用 `owner`、`reason`、`expires_at` 和季度复盘约束。

## 后续行动

- [ ] 新增 `feature_flags` 迁移与种子数据（6 个开关，默认值）。
- [ ] 实现 `FeatureFlagService`（5s 缓存、失败保留旧值、过期回默认）。
- [ ] 实现 `/api/v1/ops/flags` 读写接口与权限码。
- [ ] 管理后台增加「运维开关」页。
- [ ] 指标：`home_feature_flag{key,enabled}`；变更写审计。
- [ ] 测试：默认值、覆盖、过期、数据库失败保留旧值、5 秒内生效。
- [ ] runbook 增加开关操作与恢复步骤。

## 关联

- `首页.md`：13.2、15.2、15.3；ADR-0010 开关语义。
- `home/runbook.md` 3.1 开关操作；`home/test-plan.md` 开关用例。
