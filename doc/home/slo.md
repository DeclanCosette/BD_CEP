# 首页模块可观测性与 SLO

> **模块**：首页（Home）
> **版本**：v1.0
> **日期**：2026-12-13
> **Owner**：后端 Lead / SRE
> **评审**：前端 Lead、运维、AI Lead
> **关联**：`../首页.md` 10.1、15.4；`runbook.md`；`threat-model.md`
> **归属**：SLO 初值由开发/架构给出；阈值调优、看板、值班与错误预算运营由 SRE 接手。

---

## 1. 目标

用可计算的 SLI 回答三个问题：

1. 用户现在能不能正常打开首页？
2. 慢不慢，慢在哪一段？
3. 出问题时，谁在什么阈值下被通知？

原则：**只对用户可感知的行为定 SLO**，不为每个内部函数定目标；指标基数可控，不把 `userId` 放进标签。

---

## 2. SLI / SLO

统计窗口：自然月；数据来源：API 指标 + 前端 RUM + 合成探测。

| # | SLI | 定义 | SLO | 错误预算（月） |
|---|---|---|---|---|
| S1 | 首页可用性 | 非 5xx 的 `/home/summary` 请求 / 全部有效请求（排除 401/403/429） | ≥ 99.9% | 43m 12s |
| S2 | 首页延迟 | 缓存命中与回源合计的 P95 | < 300ms（命中 < 100ms） | 5% 请求可超 |
| S3 | 缓存命中率 | 命中 /（命中 + 回源） | ≥ 85% | 15% 可回源 |
| S4 | 配置生效延迟 | `admin.settings.updated` 到缓存失效完成 | P99 ≤ 5s | 1% 可超 |
| S5 | 聚合降级率 | `degraded=true` 的区块数 / 总区块数 | < 2%（5 分钟窗口） | 2% |
| S6 | AI 首字延迟 | 请求到首个 `delta` 的 P95 | < 1.5s | 5% |
| S7 | AI 成功率 | `done` 且非错误的流 / 总流 | ≥ 99% | 1% |
| S11 | 流式档位分布 | `stream_mode=buffered` 占 AI 流比例 | ≤ 5% | 超阈值触发传输层复审 |
| S8 | 前端 LCP | RUM P75（4G，首屏） | < 2.5s | 25% 会话可超 |
| S9 | 前端 INP | RUM P75 | < 200ms | 25% |
| S10 | 前端 CLS | RUM P75 | < 0.1 | 25% |

**可用性口径说明**

- 401/403/429 是客户端或权限结果，不计入可用性失败，但单独监控。
- 单区块降级不算 S1 失败；若降级导致主栏全空，按事故处理（见 S5）。
- 304 计入成功，且不计入延迟分母的“回源”。

---

## 3. 指标清单

### 3.1 后端

| 指标 | 类型 | 标签 | 用途 |
|---|---|---|---|
| `home_summary_total` | counter | `status`, `cache`, `degraded`, `tenant` | 可用性、降级率 |
| `home_summary_duration_ms` | histogram | `cache`, `block` | P50/P95/P99 |
| `home_block_duration_ms` | histogram | `block`, `result` | 定位慢区块 |
| `home_block_degraded_total` | counter | `block`, `reason` | 降级原因 |
| `home_cache_hits_total` / `home_cache_misses_total` | counter | `tenant` | 命中率 |
| `home_cache_singleflight_wait_ms` | histogram | — | 击穿与排队 |
| `home_config_version` | gauge | `tenant` | 配置版本 |
| `home_config_propagation_ms` | histogram | — | 配置生效延迟 |
| `home_payload_bytes` | histogram | `variant` | 响应体积预算 |
| `home_ai_first_token_ms` | histogram | `model`, `stream_mode` | 首字延迟；按传输档位区分 |
| `home_ai_stream_total` | counter | `finish_reason`, `stream_mode` | 完成/中断/限流；`stream_mode=fetch/xhr/buffered` |
| `home_ai_active_streams` | gauge | — | 并发连接 |
| `home_ratelimit_hits_total` | counter | `route` | 限流 |

标签约束：`tenant` 仅用于多租户排查，生产通常单租户；禁止 `userId`、`requestId` 作为标签。

### 3.2 前端 RUM

| 指标 | 类型 | 说明 |
|---|---|---|
| `web_vitals` | event | `lcp`, `inp`, `cls`, `ttfb`，按页面 `/home` |
| `home_render_duration_ms` | histogram | 首屏渲染完成 |
| `home_api_error_total` | counter | 按 `code` 分类 |
| `home_sse_error_total` | counter | 断流、超时、解析失败 |
| `home_skeleton_shown_total` | counter | 骨架屏出现次数 |

采样：RUM 10%（低流量时 100%）；不采集问题正文与任何个人信息。

### 3.3 合成探测

- 每 1 分钟从内网探测 `GET /home/summary`（服务账号），校验 200、关键字段、耗时。
- 每 5 分钟跑一次浏览器级探测：首页可渲染、Hero 可见、无 console error。
- 探测失败连续 3 次触发 P1。

---

## 4. 告警

采用多窗口燃烧率，避免瞬时抖动误报。

| 告警 | 条件 | 级别 | 路由 | 首要动作 |
|---|---|---|---|---|
| 首页不可用 | S1 燃烧率 5m > 14.4× 且 1h > 14.4× | P1 | 电话 + 群 | runbook 4.1 |
| 首页严重变慢 | S2 P95 > 800ms 持续 10m | P1 | 电话 + 群 | runbook 4.2 |
| 首页变慢 | S2 P95 > 500ms 持续 15m | P2 | 群 | 查区块耗时 |
| 缓存命中率低 | S3 < 70% 持续 15m | P2 | 群 | 查 Redis/发布 |
| 配置不生效 | S4 P99 > 30s | P2 | 群 | runbook 4.3 |
| 大面积降级 | S5 > 10% 持续 10m | P1 | 电话 + 群 | 查依赖 |
| 单区块持续降级 | 同区块 10m 降级率 > 20% | P3 | 工单 | 通知领域 Owner |
| AI 首字慢 | S6 P95 > 2s 持续 10m | P2 | 群 | runbook 4.4 |
| AI 错误率高 | S7 < 95% 持续 10m | P2 | 群 | 查上游/限流 |
| SSE 断流 | 断流率 > 10% 持续 10m | P2 | 群 | runbook 4.5 |
| 前端 LCP 劣化 | S8 P75 > 3s 持续 30m | P3 | 工单 | 查发布/资源 |
| 限流激增 | `home_ratelimit_hits_total` 5m 环比 > 5× | P3 | 工单 | 查滥用/攻击 |

**静默与升级**

- 发布窗口内可静默 P2/P3 15 分钟，P1 不静默。
- P1 15 分钟未响应升级到后端 Lead；30 分钟升级到技术负责人。
- 告警必须带 runbook 链接与仪表盘链接，否则视为无效告警。

---

## 5. 日志

**格式**：JSON 单行，字段固定。

| 字段 | 必填 | 说明 |
|---|---|---|
| `ts` | 是 | ISO 8601，`Asia/Shanghai` |
| `level` | 是 | `debug/info/warn/error` |
| `service` | 是 | `api` / `web` / `ai` |
| `env` | 是 | `prod/staging` |
| `traceId` / `spanId` | 是 | 链路关联 |
| `requestId` | 是 | 响应体中的 `requestId` |
| `route` | 是 | 模板化路由，如 `/api/v1/home/summary` |
| `status` | 是 | HTTP 状态 |
| `code` | 是 | 业务错误码 |
| `durationMs` | 是 | 耗时 |
| `cache` | 否 | `hit/miss/bypass` |
| `degraded` | 否 | 是否降级及区块 |
| `tenantId` | 是 | 租户 |
| `userId` | 否 | 内部 ID；不记录姓名/工号 |

**禁止记录**：访问令牌、刷新令牌、AI 问题正文、AI 回答正文、公告全文、生日、手机号、邮箱。

**级别**

- `error`：5xx、未捕获异常、依赖不可用。
- `warn`：降级、限流触发、配置冲突、SSE 异常中断。
- `info`：请求完成、配置变更、开关变更。
- `debug`：仅 staging，生产关闭。

**保留**：应用日志 30 天；审计日志 2 年；访问日志 90 天。

---

## 6. 链路追踪

**根 span**：`GET /api/v1/home/summary`，属性：`tenantId`、`cache`、`degradedBlocks`、`configVersion`。

**子 span**

```text
home.summary
├─ home.config.load          (redis / db)
├─ home.cache.get
├─ home.hero.assemble
├─ home.today.assemble
├─ home.quick.assemble
├─ home.feed.assemble
│  ├─ domain.news.list
│  └─ domain.forum.list
├─ home.polls.assemble
├─ home.albums.assemble
├─ home.sidebar.assemble
│  ├─ domain.festival.get
│  ├─ domain.hr.birthdays
│  ├─ domain.forum.topics
│  ├─ domain.club.activities
│  └─ domain.ceo.latest
└─ home.cache.set
```

**AI**：`home.ai.message` → `ai.rag.retrieve` → `ai.llm.stream`；记录首字时间、token 用量、结束原因，不记录正文。

**采样**：正常 10%；错误 100%；慢请求（> 1s）100%。保留 7 天。

---

## 7. 仪表盘

1. **Home Overview**：QPS、S1/S2、缓存命中、降级区块、Top 错误码、配置版本。
2. **Home Dependencies**：各领域耗时与错误率、Redis 延迟、DB 慢查询。
3. **Home AI**：首字 P50/P95、流完成率、断流率、并发数、限流次数、token 用量。
4. **Home Web Vitals**：LCP/INP/CLS 按版本与设备分布。

每个仪表盘顶部放 SLO 当前值与剩余错误预算。

---

## 8. 错误预算策略

- 月预算消耗 < 50%：正常发布。
- 50%–80%：发布需后端 Lead 知会，暂停非必要变更。
- 80%–100%：冻结非修复类发布，优先稳定性。
- 超支：事故复盘，产出改进项并进入 `raid.md`；下月复核。

---

## 9. 落地检查

- [ ] 指标已接入 Prometheus，标签基数经过评估。
- [ ] 告警规则有对应 runbook 链接。
- [ ] 日志抽样通过 PII 检查。
- [ ] trace 能串起前端请求、API、领域与 AI。
- [ ] 仪表盘对值班可见，无需额外权限。
- [ ] 合成探测覆盖登录态与未登录态。
- [ ] 每月复盘 SLO 达成与预算消耗。

| 日期 | 版本 | 变更 |
|---|---|---|
| 2026-12-13 | v1.0 | 初版 |
