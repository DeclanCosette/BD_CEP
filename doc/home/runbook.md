# 首页模块运维手册（Runbook）

> **模块**：首页（Home）
> **版本**：v1.0
> **日期**：2026-12-13
> **Owner**：运维负责人
> **评审**：后端 Lead、前端 Lead、安全
> **适用环境**：生产（prod）；预发（staging）参照执行
> **关联**：`../首页.md` 第 9、10、15 章；`../raid.md`；`../runbook.md`（平台级）；`slo.md`；`threat-model.md`
> **归属**：运维接手维护；开发只保证开关、日志、健康检查与错误码可用。

---

## 0. 使用说明

这是首页模块的**处置手册**，不是架构说明。平台级通用操作（数据库主从切换、Redis 扩容、证书更换）见 `runbook.md`，本文只写首页特有部分。

- 每条故障按「症状 → 确认 → 止损 → 恢复 → 验证 → 复盘」组织。
- 命令中的 `<...>` 是占位符；不同环境以 IaC 与发布平台为准。
- **先止损，再找根因**；能关区块就不回滚整页，能回滚配置就不回滚版本。
- 所有时间点、操作人、请求 ID 记入事件群。
- 直接改库、权限变更、数据修复必须双人确认；通过管理后台保存首页配置不设双人复核，但需保留审计并准备回滚。

---

## 1. 首页相关拓扑

| 组件 | 首页中的作用 | 入口 / 标识 | Owner |
|---|---|---|---|
| CDN + Nginx | 静态资源、TLS、SSE 反代 | `https://<domain>` | 运维 |
| Web（Vue 3） | 首页渲染 | CDN 桶 / Nginx 静态目录 | 前端 |
| API（NestJS） | `/api/v1/home/summary`、配置、通知 | `https://<domain>/api/v1` | 后端 |
| Redis | 首页聚合缓存、配置缓存、限流 | `<redis>:6379` | 运维 |
| PostgreSQL | 各领域数据、`admin_settings`、审计 | `<pg-primary>:5432` | 运维 |
| AI 服务（FastAPI） | RAG 检索与生成 | `http://<ai-service>:8000` | AI |
| LLM 网关 | 模型调用与流式输出 | 内部服务名 `<llm-gateway>` | AI |
| 事件总线 / BullMQ | 领域事件、缓存失效 | `<redis>` / `<worker>` | 后端 |

**关键依赖链**

```text
浏览器/企微 → Nginx → API → { Redis, PostgreSQL, 领域 service, AI 服务 → LLM }
```

首页对依赖的容忍度：Redis 可绕过；单个领域可降级；AI 可整体关闭；PostgreSQL 不可用则首页不可用。

---

## 2. 发布前检查单

- [ ] `GET /api/v1/home/summary` 在 staging 返回 200，字段通过 OpenAPI 校验。
- [ ] 冷缓存与热缓存两种路径都测过；ETag 二次请求返回 304。
- [ ] 单领域超时/异常时，响应仍为 200，且对应区块 `degraded=true`。
- [ ] 配置保存后 5 秒内首页生效；版本冲突返回 409。
- [ ] AI 在 staging 逐字输出，首字 < 1.5s；Nginx 未缓冲（`X-Accel-Buffering: no`）。
- [ ] SSE 断流后前端有明确失败态与重试入口。
- [ ] 三档视口（1440×900、1024×768、390×844）视觉回归通过。
- [ ] 运维开关可正常关闭 AI/投票/相册/动态，且关闭后不查询对应领域。
- [ ] 新增配置字段为可选，旧配置可被新代码正常读取。
- [ ] 回滚脚本/镜像已就绪；数据库迁移支持回退或前向兼容。

---

## 3. 常用操作

### 3.1 关闭 / 恢复首页区块（≤5 秒，无需发版）

1. 在管理后台「运维开关」页修改，或调用 `PATCH /api/v1/ops/flags/{key}`（见 ADR-0010、ADR-0011）：

   | 开关 | 关闭效果 |
   |---|---|
   | `home.block.ai.enabled=false` | Hero 隐藏 AI 输入，`/ai/*` 入口置灰 |
   | `home.block.feed.enabled=false` | 主栏隐藏最新动态 |
   | `home.block.polls.enabled=false` | 主栏隐藏投票 |
   | `home.block.albums.enabled=false` | 主栏隐藏相册 |
   | `home.block.sidebar.enabled=false` | 隐藏整个侧栏，内容区单栏 |
   | `home.degrade.force=true` | 返回缓存/静态骨架数据 |

2. 修改后 5 秒内观察：`home_summary_total{degraded="true"}`、`home_feature_flag` 与前端错误率。
3. 在管理后台填写原因与预计恢复时间（写入审计），并在事件群同步操作人。
4. 恢复时反向操作，并确认 `degraded` 指标回落。

> 开关存 `feature_flags` 表，5 秒进程内缓存；数据库读取失败保留上次值，冷启动用默认值。运维开关只做减功能，不能绕过权限；不得用来替代产品配置。

### 3.2 清理首页缓存

```bash
# 单用户（谨慎，确认 tenantId / userId）
redis-cli -h <redis> DEL "home:<tenantId>:<userId>:summary"

# 单租户全部首页缓存（发布或配置异常时）
redis-cli -h <redis> --scan --pattern "home:<tenantId>:*" | xargs -r redis-cli -h <redis> DEL

# 配置缓存
redis-cli -h <redis> DEL "admin:settings:home:<tenantId>"
```

- 大批量删除后会有回源尖峰，先确认数据库与领域服务余量。
- 禁止使用 `FLUSHDB` / `FLUSHALL`。

### 3.3 回滚首页配置

1. 打开 `audit_logs`，筛选 `resource=admin_settings`、`key=home`，找到上一个正常版本。
2. 在管理后台使用「恢复上一版本」，或调用保存接口写回旧 `value`（会产生新版本号）。
3. 不要直接改数据库；否则绕过审计与缓存失效。
4. 验证：首页 5 秒内恢复，`config.version` 递增，页面无报错。

### 3.4 回滚版本

1. 优先回滚**后端**：首页聚合逻辑问题通常只影响 `/home/summary`。
2. 前端为静态资源，回滚 CDN 版本即可；确认 `index.html` 与 chunk 版本一致，避免缓存错配。
3. 回滚后清一次租户首页缓存，避免旧响应继续命中。
4. 若涉及数据库迁移，先确认迁移是前向兼容（expand-contract），否则禁止直接回滚。

---

## 4. 故障处置

### 4.1 首页 5xx 或整体白屏

**症状**：`/home/summary` 5xx；前端骨架后进入错误页；Sentry 错误激增。

**确认**

1. 看 `home_summary_total{status=~"5.."}` 与 API 日志 `requestId`。
2. 区分：API 进程异常 / PostgreSQL 不可用 / 配置读取异常 / 代码缺陷。
3. 检查最近 30 分钟是否有发布、迁移、配置变更。

**止损**

- PostgreSQL 故障：按平台 runbook 切主；首页无法单独降级到无数据。
- 配置异常：清 `admin:settings:home:<tenantId>`，回滚配置。
- 代码缺陷：回滚后端版本；必要时 `home.degrade.force=true` 返回静态骨架。

**验证**：连续 5 分钟 5xx < 0.1%，首页可正常渲染。

### 4.2 首页变慢（P95 超 300ms）

**确认**

1. 看缓存命中率：`home_cache_hits / (hits + misses)`，目标 ≥ 85%。
2. 看单领域耗时：`home_block_duration_ms{block=...}`，定位是 feed、polls 还是 sidebar。
3. 看 Redis 延迟与连接数；看数据库慢查询。
4. 是否刚清过缓存或发布导致集中回源。

**止损**

- 单领域慢：关闭对应区块开关，或依赖其自身超时降级。
- 缓存击穿：确认 singleflight 生效；必要时临时延长 TTL（需评估新鲜度）。
- Redis 故障：确认已自动回源，且数据库余量足够；否则关闭非核心区块。

### 4.3 配置保存后不生效

**确认**

1. 保存接口是否 200；`config.version` 是否递增。
2. `admin.settings.updated` 事件是否投递；消费者是否报错。
3. Redis 中 `admin:settings:home:<tenantId>` 是否仍为旧值。
4. 是否有多个实例缓存不一致。

**止损**

- 手动删除配置缓存与租户首页缓存（3.2）。
- 事件消费者故障：重启 worker；确认幂等，不会重复处理出错。

### 4.4 AI 不可用 / 首字超时

**症状**：`AI_UNAVAILABLE`、SSE 无 `delta`、首字 > 1.5s、大量断流。

**确认**

1. AI 服务健康检查与 LLM 网关错误率。
2. 是否触发全局限流或额度耗尽。
3. Nginx 是否缓冲、读超时是否被截断。
4. 单用户并发是否超过 3 条。

**止损**

- 关闭 `home.block.ai.enabled`，Hero 保留静态提示，避免用户反复失败。
- 上游模型故障：切备用模型/降级为检索摘要（若已实现）。
- 限流误伤：核对限流键与额度，必要时临时调整（需记录）。

**恢复**：先小流量验证首字与引用，再打开开关。

### 4.5 SSE 断流 / 一直转圈

1. 确认 `Content-Type`、`Cache-Control: no-transform`、`X-Accel-Buffering: no`。
2. 检查中间代理（企微、CDN、WAF）是否缓冲或超时。
3. 前端应有 60s 上限与「重新生成」按钮；确认 `AbortController` 生效。
4. 服务端确认断连后停止上游调用，避免继续计费。
5. **判断是否容器能力问题**：看 `home_ai_stream_total{stream_mode}` 分布。
   - `buffered` 占比突然上升且集中在某一 UA/版本 → 企微容器或前端探测判定变化，转前端确认（`首页.md` 10.3）。
   - 全部档位同时断流 → 链路问题，按第 1–2 步查代理。
6. 应急：可临时关闭 AI 区块（`home.block.ai.enabled=false`），首页其余不受影响。

### 4.6 首页数据错误（统计、生日、年陈）

1. 先判断是**数据源**还是**聚合口径**：
   - 统计类：核对 `首页.md` 7.2 口径与 SQL。
   - 生日/年陈：核对 HR 数据同步时间与隐私开关。
   - 排序：核对置顶、时间字段与时区（`Asia/Shanghai`）。
2. 不直接改缓存；修数据源后失效对应缓存。
3. 涉及个人信息展示错误，按安全事件上报，不截图传播。

---

## 5. 告警响应

| 告警 | 阈值（建议） | 级别 | 首要动作 |
|---|---|---|---|
| 首页 5xx 比例 | 5 分钟 > 1% | P1 | 4.1 |
| 首页 P95 | 10 分钟 > 500ms | P1 | 4.2 |
| 缓存命中率 | 15 分钟 < 70% | P2 | 查 Redis、回源、发布 |
| 配置生效延迟 | 事件后 > 30s 未失效 | P2 | 4.3 |
| AI 首字 P95 | 10 分钟 > 2s | P2 | 4.4 |
| SSE 断流率 | 10 分钟 > 10% | P2 | 4.5 |
| 流式降档率（`stream_mode=buffered`） | 24h > 5% | P3 | 4.5 第 5 步；通知前端复核探测逻辑与企微版本 |
| 聚合降级区块数 | 持续 10 分钟 > 2 | P3 | 查对应领域 |

告警路由与静默规则见 `slo.md`；P1 同时通知后端值班与运维。

---

## 6. 演练与变更记录

- 每季度演练一次：关闭 AI、关闭侧栏、清缓存、回滚配置。
- 演练后更新本文，确保“写的和做的一致”。
- 每次故障复盘产出：时间线、根因、影响面、改进项、Owner、截止日期；P1 改进项进入 `raid.md`。

| 日期 | 变更 | 操作人 | 验证 |
|---|---|---|---|
| 2026-12-13 | 初版建立 | 架构组 | 与 `首页.md` v1.3 对齐 |
