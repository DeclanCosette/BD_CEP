# ADR-0008：首页「问 AI 一句」采用 SSE 流式输出

- **状态**：已接受
- **日期**：2026-12-13
- **决策人**：架构组、前端 Lead、AI Lead
- **相关**：`首页.md` 5.2、6.2；ADR-0004；架构文档 9.2–9.4

## 背景

- 首页 Hero 提供「问 AI 一句」，答案来自 RAG 知识库，需要逐字输出并展示引用。
- 体验目标是首字 < 1.5s、总时长 < 15s；弱网与企微 WebView 下不能长时间白屏。
- 交互是**一问一答的单向流**：客户端提交问题后只接收 token、引用和结束事件，不需要在流中再上行消息。
- 鉴权使用内存中的 access token（ADR-0004），请求需带 `Authorization` 头。
- 已有 Python FastAPI RAG 服务，通过内部 HTTP 调用，LLM 网关支持流式。

## 备选方案

| 方案 | 说明 |
|---|---|
| A. SSE（`text/event-stream`） | 基于 HTTP 的单向流，逐事件推送 |
| B. WebSocket | 全双工长连接 |
| C. 长轮询 | 客户端反复拉取增量 |
| D. 一次性 JSON | 等待完整答案后返回 |
| E. `fetch` + `ReadableStream` 裸流 | 自己切分 chunk |

## 评估

| 维度 | A SSE | B WebSocket | C 长轮询 | D 一次性 | E 裸流 |
|---|---|---|---|---|---|
| 单向流契合度 | 高 | 过高 | 低 | 无 | 高 |
| 首字延迟 | 低 | 低 | 高 | 最高 | 低 |
| 代理/网关兼容 | 好（需关缓冲） | 需升级协议 | 好 | 好 | 好 |
| 断线重连 | 浏览器原生 | 需自建 | 天然 | — | 需自建 |
| 携带 Authorization | 需 fetch 实现 | 支持 | 支持 | 支持 | 支持 |
| 服务端资源 | 低 | 较高（长连接管理） | 中 | 低 | 低 |
| 实现成本 | 低 | 高 | 中 | 最低 | 中 |

## 决定

采用 **A：SSE**，并明确以下实现约束：

1. **事件类型**：`meta`（会话/消息 ID）、`delta`（增量文本）、`citation`（引用）、`done`（结束原因与用量）、`error`（错误码）。
2. **客户端**：不用原生 `EventSource`（无法设置 `Authorization` 头），默认使用 `fetch` + `ReadableStream` 解析 SSE 帧；封装在 `useAskAi.ts`。企业微信 WebView 能力不一，按 `首页.md` 10.3 探测后分三档：Tier A `fetch`、Tier B `XHR onprogress`、Tier C 完整返回 + 打字机动画。三档共用同一套事件格式，服务端不为档位单开接口。
3. **协议头**：`Content-Type: text/event-stream; charset=utf-8`、`Cache-Control: no-cache, no-transform`、`X-Accel-Buffering: no`；Nginx 关闭 `proxy_buffering`，读超时 ≥ 60s。
4. **心跳**：每 15s 发送注释帧 `: ping`，防止中间设备断连。
5. **取消**：客户端 `AbortController` 中断；服务端检测断连后停止上游 LLM 调用并计费截断。
6. **重连**：不自动重放已生成内容；断流后前端提示「重新生成」，新请求使用新的 `Idempotency-Key`。
7. **并发**：单用户最多 3 条并发流；超出返回 `RATE_LIMITED`。全局限流 20 次/小时/人（见 `首页.md` 5.2）。
8. **幂等**：创建消息用 `Idempotency-Key`，重复提交返回同一 `messageId`，不重复扣减额度。

## 后果

**正面**

- 首字快，弱网下用户能立即看到反馈。
- 复用现有 HTTP 鉴权、限流、日志与链路追踪，不需要维护 WebSocket 网关。
- 浏览器与服务端实现都简单，13 周内可稳定交付。

**负面 / 风险**

- SSE 是单向的；若未来需要“边生成边追问/打断并改写”，需评估升级 WebSocket，另立 ADR。
- 代理缓冲配置错误会导致“看起来不流式”；部署检查单必须包含 `X-Accel-Buffering` 与 Nginx 配置验证。
- 移动网络切换会断流；前端必须有明确的失败态与重试入口，不能静默卡住。
- 长连接占用 worker；需限制并发并设置 60s 上限，防止连接耗尽。

## 后续行动

- [ ] 在 staging 验证 Nginx/网关不缓冲，首字延迟达标。
- [ ] 企微 WebView 真机实测（iOS/Android/Windows 各 ≥3 台），按 `首页.md` 10.3 记录档位分布；Tier C > 5% 触发方案复审。
- [ ] 埋点记录 `firstTokenMs`、`finishReason`、`aborted`。
- [ ] 断流、限流、拒答、无答案四类异常纳入 E2E。
- [ ] 评估 `Last-Event-ID` 续传的必要性，MVP 不做。

## 关联

- `首页.md`：5.2 AI 契约、6.2 时序、9 异常降级、10.1 性能。
- 相关决策：ADR-0004 企微登录与令牌；架构文档 9.2–9.4 RAG。
