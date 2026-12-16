# AI 助手与 RAG 模块详细设计
> 文档版本：v0.1  
> 日期：2026-12-13  
> 对应主文档：半岛医疗——文化交流平台.md v1.5  
> 对应路由：`/ai`（建议 `/ai/:conversationId`）  
> 范围版本：v1.0  
> Owner：AI Lead / 知识运营  
> 状态：初稿
> **对齐说明**：本文受《半岛医疗 · 文化交流平台（桃花岛社区）开发架构说明书》v1.5 约束。技术栈、API 规范、数据表、权限模型以主文档为准；与主文档冲突时，以主文档为准，并在 `README.md` 登记。新增字段、状态、接口、权限码必须标注“建议，待评审”。
---
## 0. 架构对齐摘要
| 基线约束 | 本模块落地方式 |
|---|---|
| 前端 Vue 3 + TypeScript + Vite | 页面放在 `apps/web/src/features/ai/`；SFC + 原生 CSS，不引入 React/Tailwind/UI 组件库主题 |
| 路由 Vue Router 4，History 模式 | `/ai`；会话可深链接到 `/ai/:conversationId`（建议）；企微内嵌无法回退时切 Hash，路由表不变 |
| 状态 Pinia + Vue Query | 会话列表/详情用 Vue Query；当前流式消息、输入草稿、UI 状态用 Pinia `ai` + 组件本地 |
| 样式原生 CSS + tokens + SCSS | 复用原型 `.ai-*` 类名与主文档 2.2—2.4 token；断点 1180/980/700 |
| 后端 NestJS 模块化单体 | `apps/api/src/modules/ai/`；Controller → `AiService` → Repository；RAG 通过 `infra/rag` 适配层调用 |
| 独立 RAG 服务 | `services/rag/`，Python FastAPI；负责解析、切片、Embedding、检索、重排与 LLM 编排；不暴露公网 |
| Prisma + PostgreSQL 16 | 使用主文档 8.2 的 `ai_conversations`、`ai_messages`；新增 `ai_citations`、`ai_feedback`、`ai_chunks`、`ai_eval_*` 均标“新增建议，待评审” |
| PostgreSQL + pgvector | 向量存 `ai_chunks.embedding`，HNSW 索引；与业务库同实例，RAG 服务只读副本/独立 schema（ADR-0003） |
| Redis | 答案缓存、限流计数、会话流锁、重建任务状态；缓存键必须带权限维度 |
| Meilisearch | 混合检索的 BM25 通道；不可用时退 PostgreSQL 全文/ILIKE，再不可用则拒答 |
| SSE | 由 NestJS API 透传 RAG 服务的 SSE；前端用 `fetch` + `ReadableStream`，不使用 EventSource |
| API `/api/v1` + 游标分页 | 会话列表 `?cursor=&limit=`；消息详情按最近消息向前翻页 |
| 错误格式 `{ code, message, details?, requestId }` | 字符串错误码 `AI_*`；SSE 错误帧复用同一结构，不返回内部堆栈 |
| 写操作 `Idempotency-Key` | 新建会话、发消息、反馈、删除、重建均强制幂等键 |
| 企业微信 OAuth + RBAC | 复用 `ai.ask`；新增 `ai.history.read`、`ai.feedback.write`、`ai.admin.*` 均标“建议，待评审” |
| 共享字典 | 角色、状态、权限码、错误码、审计、埋点一律引用 `_shared.md` |

**依赖的 ADR**

| ADR | 与本文关系 |
|---|---|
| ADR-0001 | 前端 Vue 3、原生 CSS、tokens；不引入第三方 UI 主题 |
| ADR-0002 | NestJS 模块化单体；AI 作为 `ai` 模块，SSE 由主应用承载 |
| ADR-0003 | PostgreSQL + pgvector + Meilisearch；切片、HNSW、混合检索与权限过滤 |
| ADR-0004 | 企微 OAuth、会话、角色与数据范围；AI 身份与部门来自 `GET /me` |

**本模块范围**

| 版本 | 范围 |
|---|---|
| v1.0 | AI 咨询页 `/ai`、会话与消息、SSE 流式、引用与校验、拒答与低置信度转问答、反馈、历史、限流、24h 缓存、离线金标评测、管理端语料重建入口、审计与埋点 |
| v1.1 | 管理端评测集/评测运行页面、`ai_eval_cases` / `ai_eval_runs` 落库、反馈样本回流、语料质量看板 |
| v1.2 | 检索与模型路由优化、分部门质量对比、答案摘要与多轮压缩增强；不改变权限与数据边界 |

> **M1 边界（2026-12-14）**：本模块整体属 M4；M1 通过 `feature_flags` 种子项 `home.block.ai.enabled=false` 关闭首页 AI 入口，不实现 `/ai/conversations`、SSE 流式或占位会话；`home.ai.ask` 仅保留在文档。见 [`../M1-scope-freeze.md`](../M1-scope-freeze.md) §3.4。

**与其他模块的依赖**

| 模块 | 依赖内容 | 方向 |
|---|---|---|
| 17 登录与权限 | 企微身份、角色、部门、权限码、会话撤销 | 对方 → 本模块 |
| 08 问答 | 已采纳问答作为语料；低置信度跳 `/qa`；问题/回答可见性 | 双向 |
| 09 知识库 | 文档切片、`visibility`/`department_ids`、版本、发布/归档事件 | 对方 → 本模块 |
| 18 搜索 | 权限过滤口径、BM25/Meilisearch、搜索降级 | 对方 → 本模块 |
| 19 通知 | 不发送 AI 回答通知；仅复用站内信失败兜底口径 | 无强依赖 |
| 12 管理后台 | `/admin` 外壳、`admin.access`、审计查询 | 本模块 → 对方 |
| 17 LLM 网关 | Prompt、Embedding、流式 token、模型路由 | 对方 → 本模块 |
| 18 安全与隐私 | L1—L4 分级、PIA、Prompt Injection 防护 | 双向 |

---
## 1. 模块定位
AI 助手把知识库、新闻公告、已采纳问答、活动/节日/关怀说明变成可检索的语料，让员工用一句话问到“制度怎么写、流程找谁、活动怎么报”，并在每条实质回答后给出可点击的出处。它不是“会聊天的搜索框”，而是有明确能力边界、有权限过滤、有引用校验、找不到就拒答的站内知识入口。
本模块的核心不是模型，而是**可信**：检索前过滤权限，生成时带来源，输出前校验引用与敏感词，失败时明确说不知道并把人引导到「不懂就问」。原型里的规则匹配只用于视觉演示，生产必须由 RAG 服务完成检索与生成，禁止前端直连模型，禁止用固定答案冒充 AI。
### 1.1 模块边界
| 归属 | 内容 |
|---|---|
| 本模块负责 | `/ai` 页面、会话与消息、SSE 流式、引用展示与校验、拒答策略、低置信度转问答、反馈、历史、限流、缓存、离线评测、管理端语料重建入口、AI 审计与埋点 |
| 本模块负责（服务侧） | NestJS `ai` 模块的编排、权限过滤入参、SSE 透传、消息落库；Python RAG 服务的解析/切片/Embedding/检索/重排/生成 |
| 依赖但不负责 | 企微登录、用户与部门、知识库编辑与发布、新闻发布、问答采纳、Meilisearch 索引、LLM 网关、审计日志存储、管理后台外壳 |
| 共用外壳 | 侧栏、顶栏、页脚、全局发布弹窗、全局 Toast（由布局模块负责） |

### 1.2 明确不做
- 不回答薪酬、绩效、人事个案、员工隐私；不读取 HR 个案系统，不做“查我的工资”类查询。
- 不回答未经授权的客户信息、临床数据、未公开产品参数；检索层与输出层双重拦截。
- 不代替审批、不代替承诺、不提供法律意见；回答只做知识解释与流程指引。
- 不做开放域闲聊、不接公网搜索、不生成与站内知识无关的内容。
- 不做文件上传问答、语音问答、图片理解；v1.0 只支持文本输入。
- 不把会话内容用于模型训练；不做跨用户画像与个性化推荐。
- 不允许管理员读取他人会话正文；管理端只看聚合指标、语料与评测。
- 不允许前端保存模型密钥或直连模型；所有模型调用经 NestJS 编排与 LLM 网关。
- 原型规则匹配、`localStorage` 会话、`setTimeout` 假打字不进入生产。
### 1.3 典型使用场景
| 角色 | 场景 | 模块要满足 |
|---|---|---|
| 员工 | 报销单据丢了，想知道还能不能报 | 给出流程与票据补救说明，引用制度文档；找不到时转问答 |
| 新员工 | 入职第一周不知道账号、工牌、Buddy 怎么安排 | 引用新人手册，按步骤回答，附文档链接 |
| 员工 | 想知道最近有哪些活动可报名 | 引用活动/俱乐部说明，明确报名入口与截止时间 |
| 知识运营 | 发现某类问题总被拒答 | 看拒答原因与反馈，补文档或补问答，触发重建 |
| 管理员 | 文档批量更新后索引未生效 | 在管理端触发增量/全量重建，查看任务状态与失败数 |
| 审核员 | 想确认 AI 是否引用了未发布内容 | 只看聚合与审计元数据，不读会话正文；无权限内容不得进入上下文 |

### 1.4 角色与权限概览
| 角色 | 可做 | 不可做 |
|---|---|---|
| employee | 提问、看本人历史、反馈、删除/导出本人会话 | 看他人会话、管理语料、看评测 |
| reviewer | 同 employee；可看 AI 聚合指标（若授予 `admin.overview.read`） | 读他人会话正文、重建语料、改评测集 |
| admin | 提问、看本人历史；管理语料重建、查看语料/评测汇总 | 读他人会话正文；不能绕过引用校验；不能关闭敏感词拦截 |
| ceo | 提问、看本人历史、反馈 | 管理语料、看他人会话 |

> `ceo` 在 AI 模块与审核员权限一致（可提问/反馈，管理端权限随 `admin.overview.read` 等权限码）；不扩展到他人会话正文。
---
## 2. 原型走查与前端样式基线
### 2.1 页面基本信息
| 项 | 内容 |
|---|---|
| 路由 | `/ai`；建议 `/ai/:conversationId` 支持刷新与分享本人会话 |
| 页面标题 | AI 咨询解答 |
| 入口 | 左侧导航 AI 咨询、空态推荐问题；首页快捷入口见 Q-AI-07，v1.1 评估 |
| 权限 | `ai.ask`；历史 `ai.history.read`（建议）；反馈 `ai.feedback.write`（建议） |
| 原型位置 | `page.html` 中 `/* ---------------- AI ---------------- */`、`.ai-wrap`、`.ai-main`、`.ai-stream`、`.ai-msg`、`.ai-bubble`、`.ai-src`、`.ai-fb`、`.ai-sugs`、`.ai-start`、`.ai-input`；脚本 `aiBubble()`、`aiStreamHTML()`、`viewAI()`、`AI_STARTERS`、`aiAnswer()` |
| 生产差异 | 原型 `S.aiChat`/`localStorage` → `ai_conversations`/`ai_messages`；`aiAnswer()` 关键词规则 → RAG 检索 + LLM；`setTimeout(720)` → SSE 流；`doc` 假来源 → `ai_citations` + 可见性复核；演示身份 → 企微 OAuth |
| 生产差异 · 输入区 | 原型单行 `<input>`（行 4509/6386），生产改多行 textarea + Shift+Enter 换行 + 字数提示 + 停止生成 + 错误卡 + 限流条 |
| 生产差异 · 历史抽屉 | 原型面板头只有「清空」（行 4499–4503），历史抽屉为生产新增 |

> 首页 AI 弹窗（`01-首页.md` 2.4.13、5.2）复用本模块 `POST /ai/conversations` 与消息 SSE 接口，`scene=home_ask`；本模块不重复定义首页弹窗视觉。

原型中 `.ai-head i` 写“基于知识库 · 原型为规则匹配”，生产改为“基于知识库 · 回答附出处”，不暴露模型供应商与内部实现。
### 2.2 信息架构
| 顺序 | 区域 | 内容 | 交互 |
|---|---|---|---|
| 1 | 页头 | 标题“AI 咨询解答”、说明“问一句就有答案，并告诉你答案出自哪份文档。找不到时，会建议你去问人。” | 只读 |
| 2 | 左聊天面板头部 | 头像、站内助手、副标题“基于知识库 · 回答附出处”、清空按钮 | 清空需二次确认；历史按钮为生产新增 |
| 3 | 消息流 | 助手欢迎语、用户消息、助手回答、引用卡、反馈、错误卡、三点加载 | 自动滚动；引用可点击；反馈可改选 |
| 4 | 推荐问题 | 后台 `ai.config.starters` 配置；空态最多 4 个推荐问题，2×2 网格；首条消息后折叠为最多 3 个 Chip；未配置或为空时不显示推荐问题区 | 点击直接发送；IME 组合期间不触发 |
| 5 | 输入区 | 多行输入框、发送/停止按钮、字数提示 | Enter 发送，Shift+Enter 换行；流式中可停止 |
| 6 | 历史抽屉 | 本人会话列表、最近消息时间、删除 | 打开/切换/删除本人会话；不显示他人会话 |

> 右侧说明卡（“它能回答什么”“它不做什么”“上线后怎么变聪明”）为原型展示内容，生产移除，不渲染；`.ai-wrap` 不设右侧说明列。

> 推荐问题来源：后台 `AdminSetting` `ai.config`（结构 `{ "starters": string[] }`，最多 6 条；每条去除首尾空格后 1—100 字，去重；未配置或为空时前端不显示推荐问题区）；由 `GET /api/v1/ai/health` 返回 `starters`。列表首屏最多 4 个（2×2），首条消息后折叠为最多 3 个 Chip；starters 不足 3 个时显示实际数量，0 个时不显示。
### 2.3 布局与响应式
| 视口 | 规则 |
|---|---|
| 1440×900 | 内容区 1180px；`.ai-wrap` 单列，聊天面板占满内容区；聊天面板高 620px |
| 1024×768 | ≤1180px：`.ai-wrap` 单列；聊天面板高 560px；输入区仍固定面板底部 |
| 390×844 | 单列；聊天面板高度随视口 `calc(100dvh - 顶栏 - 页面头 - 安全区)`；输入框固定底部；触控热区 ≥44px |
- 外壳：侧栏 238px、顶栏 64px、内容区 1180px、内边距 26/30/70；AI 页不改外壳。
- 断点：≤1180 / ≤980 / ≤700。≤980 侧栏抽屉；≤700 顶栏 58px，聊天面板全宽。
- 375px 无横向滚动；消息气泡最大宽度 94%，长 URL 与引用标题强制换行。
- 移动端输入区使用 `position: sticky; bottom: 0`，加 `padding-bottom: env(safe-area-inset-bottom)`；键盘弹起时消息流不跳动。
### 2.4 设计 token
> 只引用主文档 2.2—2.4 与 `packages/design-tokens`，不重新定义颜色/字体/圆角/阴影。
| Token | 用途 |
|---|---|
| `--bg` `--card` `--sand` | 页面底、聊天面板、空态与推荐问题浅底 |
| `--ink` `--ink-2` `--ink-3` | 消息正文、副标题、时间与辅助文案 |
| `--line` `--line-soft` | 面板边框、消息分隔、反馈分隔虚线 |
| `--accent` `--accent-d` `--accent-soft` | 用户气泡、引用卡、聚焦光环、发送按钮 |
| `--olive` `--olive-soft` | 引用已校验、回答完成 |
| `--gold` `--gold-soft` | 拒答/提示、缓存命中 |
| `--r` `--r-lg` `--sh-1` `--sh-2` | 气泡圆角、面板圆角、卡片阴影 |
| `--font` `--serif` | 消息与 UI 用无衬线；页面标题可用 `--serif`，消息正文不用宋体 |

原型中 `.ai-stream` 的浅底映射到 `--bg`，空态与推荐问题的浅底映射到 `--sand`；不新增“AI 专用色”。气泡正文颜色用 `--ink`，不写死十六进制。
### 2.5 逐元素样式
| 元素 | 规格 |
|---|---|
| 页面标题 | 25px/600/1.3，`--ink`；说明 13px，`--ink-2` |
| 聊天面板 `.ai-main` | 白底、1px `--line`、14px 圆角、`--sh-1`；高 620px；`overflow: hidden` |
| 面板头部 `.ai-head` | padding 14px 18px；底边 1px `--line-soft`；头像 32×32、10px 圆角、`--accent-soft` 底、`--accent-d` 图标 |
| 标题/副标题 | 标题 13px/500；副标题 10.5px `--ink-3` |
| 清空/历史按钮 | 14px 链接按钮，`--accent-d`；触控热区补足 44px；历史按钮为生产新增 |
| 消息流 `.ai-stream` | padding 20px；消息间距 14px；浅底 `--bg`；`overflow-y: auto`；滚动条不抢焦点 |
| 消息行 `.ai-msg` | max-width 86%；头像与气泡间距 9px；用户消息右对齐 |
| 助手气泡 | `--card` 底、1px `--line`、12px 圆角、padding 11px 14px、13px/1.8、`--ink`、`--sh-1` |
| 用户气泡 | `--accent` 底、白字、同圆角；不显示引用与反馈 |
| 引用卡 `.ai-src` | inline-flex、gap 5px、11.5px、`--accent-d` 字、`--accent-soft` 底、padding 4px 9px、7px 圆角；图标 12px；整卡可点击 |
| 反馈行 | 生产新增：回答下方“有用 / 无用”二选一 + 原因；`margin-top 8px`、`padding-top 8px`、上边框 1px 虚线 `--line`；按钮 12px `--accent-d` |
| 兜底链接 `.ai-fb` | 原型样式（行 955–957）：`margin-top: 8px; padding-top: 8px; border-top: 1px dashed var(--line)`；内部 `a` 为 inline-flex、gap 2px、12px `--accent-d`、图标 12px；文案「去「不懂就问」提问」（行 4467，仅 `fallback` 时出现） |
| 三点加载 `.typing` | 3 个 5px 圆点、间隔 4px、`--ink-3`、1.2s blink；不用 shimmer 骨架 |
| 推荐问题 `.ai-start` | 居中、最大宽 470px；2×2 网格、gap 8px；按钮 padding 10px 12px、10px 圆角、1px `--line`、12px/1.55 |
| 推荐 Chip `.ai-sugs` | 顶部 padding 10px 16px 0；gap 6px；Chip 30px 高、999 圆角、12.5px |
| 输入区 `.ai-input` | padding 12px 16px 16px；输入框高 40px（桌面）、10px 圆角、1px `--line`、聚焦 `--accent-d` 边框 + 3px 主色 10% 光环 |
| 发送按钮 | 40×40px（桌面），10px 圆角；图标 17px；流式中变“停止” |
| 错误卡 | 白底、1px `--line`、12px 圆角；文案 12.5px；重试按钮 13px；不显示堆栈 |
| 限流条 | `--gold-soft` 底、`--gold` 边；文案与倒计时 12px；输入框禁用 |
| 空态 | 42px 圆形 `--sand` 底图标 + 13px 主文案 + 12px 辅助；与全站空态一致 |

> 所有数值以原型 `page.html` 的 `.ai-*` 段为准；生产不得放大字号或改圆角。引用卡与反馈是“回答的一部分”，不做浮动工具栏。
### 2.6 组件与状态
| 组件 | default | hover | active | disabled | loading | empty | error | no-permission |
|---|---|---|---|---|---|---|---|---|
| 聊天面板 | 白卡、`--line` 边框 | — | — | — | 消息流顶部三点 | 欢迎语 + 最多 4 个推荐问题（有配置时） | 顶部错误条 + 重试 | 整页 403 空态 |
| 消息流 | 按时间正序 | — | — | — | 三点动画，出现首字后替换 | 欢迎语 | 单条错误卡，不清空已有消息 | 不渲染 |
| 引用卡 | `--accent-soft` 底 | 底加深、下划线 | 按下 `--accent` 10% | 来源不可见时不渲染 | 校验中显示小圆点 | — | 校验失败则不展示，记 `unverified` | 不渲染 |
| 反馈 | “有用 / 无用” | `--accent-soft` | 选中实心 | 流式中禁用 | 提交中按钮禁用 | — | Toast + 保留原选择 | 不渲染 |
| 输入框 | 40px、`--line` | 边框略深 | 聚焦光环 | 流式/限流/无权限 | — | placeholder 示例问题 | 保留草稿 | 403 时整体禁用 |
| 发送按钮 | `--accent` 底、白图标 | `--accent-d` | 按下缩放 0.98 | 空输入/流式/限流 | 图标变停止 | — | — | 隐藏 |
| 推荐问题 | 2×2 按钮 | 边框 `--accent` 浅色 | 按下 `--sand` | 流式中禁用 | — | 不显示 | 不显示 | 不显示 |
| 历史抽屉 | 右侧滑出 320px | 行悬停 `--bg` | 行选中 `--accent-soft` | 删除中禁用 | 3 行静态占位，不 shimmer | “还没有历史会话” | 错误卡 + 重试 | 不渲染 |
| 限流条 | 隐藏 | — | — | 倒计时结束恢复 | — | — | — | — |

**五态覆盖**

| 状态 | 页面表现 |
|---|---|
| `loading` | 首次进入：聊天面板显示欢迎语；历史抽屉 3 行静态占位；发消息后显示三点动画。禁止 shimmer 渐变。 |
| `empty` | 无会话：欢迎语 + 输入框；后台配置了推荐问题时再显示最多 4 个；历史抽屉“还没有历史会话”。 |
| `error` | SSE 错误/网络失败：消息级错误卡“回答生成失败，请重试”，保留已生成内容；顶部不整页报错；Sentry 采样。 |
| `no-permission` | 403：整页空态“没有访问权限”，保留返回；不显示会话标题与问题。 |
| `mobile` | ≤700px 单列、输入固定底部、触控 ≥44px、历史抽屉全屏、引用卡换行。 |

### 2.7 视觉验收清单（PR 必过）
- [ ] 外壳尺寸与主文档一致：238 / 64 / 1180 / 26-30-70。
- [ ] 聊天面板 620px 高、14px 圆角、1px `--line`；≤1180 变 560px。
- [ ] 助手气泡 12px 圆角、13px/1.8；用户气泡 `--accent` 底白字；消息最大宽 86%。
- [ ] 引用卡 11.5px、`--accent-soft` 底、7px 圆角，可点击且焦点环可见。
- [ ] 三点动画为 5px 圆点，不用 shimmer；首字到达后立即替换。
- [ ] 推荐问题最多 4 个、2×2 网格；未配置时不显示；移动端 2 列或 1 列不溢出。
- [ ] 1440 / 1024 / 390 三档截图：关键页差异 <0.5%，其他 <1%。
- [ ] 375px 无横向滚动；输入框固定底部；触控热区 ≥44×44px。
- [ ] 无 Tailwind / 组件库主题 / Web Font / 暗色主题；颜色全部来自 token。

---
## 3. 前端架构与数据模型
### 3.1 状态划分
| 类型 | 内容 | 存放 |
|---|---|---|
| 会话/权限 | 当前用户、角色、部门、`ai.*` 权限码 | Pinia `session`，`GET /me` 初始化 |
| 会话列表 | 本人会话摘要、游标、加载态 | Vue Query `['ai','conversations']` |
| 会话详情 | 消息、引用、反馈、分页游标 | Vue Query `['ai','conversation',id]` |
| 流式消息 | 当前 `messageId`、delta 缓冲、引用、状态、错误 | Pinia `ai` + 组件本地；不持久化 |
| 输入草稿 | 未发送文本、IME 组合状态 | 组件本地；按会话隔离，不写 localStorage |
| UI | 历史抽屉、滚动位置、Toast、确认弹窗 | Pinia `ui` / 组件本地 |
| 健康状态 | `ok/degraded/down`、降级原因 | Vue Query `['ai','health']`，30s |

> 会话正文属于敏感内容，不写 `localStorage`、不写 URL、不写日志。切换用户或退出登录时清空 Pinia `ai` 与 Vue Query 缓存。
### 3.2 TypeScript 类型定义（建议由 OpenAPI 生成）
```ts
type AiMessageRole = 'user' | 'assistant';
type AiMessageStatus = 'streaming' | 'completed' | 'failed' | 'refused';
type AiFinishReason = 'stop' | 'length' | 'refused' | 'timeout' | 'upstream_error' | 'cancelled';
type AiCitationStatus = 'verified' | 'unverified';
type AiFeedbackValue = 'helpful' | 'unhelpful';
type AiFeedbackReason = 'inaccurate' | 'missing_citation' | 'outdated' | 'irrelevant' | 'too_long' | 'other';

interface AiCitation {
  id: string; sourceType: 'docs' | 'news' | 'qa' | 'activity' | 'care' | 'app';
  sourceId: string; title: string; url: string; section: string | null;
  score: number; rank: number; status: AiCitationStatus;
}

interface AiFeedback {
  value: AiFeedbackValue; reason: AiFeedbackReason | null;
  reasonText: string | null; updatedAt: string;
}

interface AiMessage {
  id: string; conversationId: string; role: AiMessageRole; content: string;
  status: AiMessageStatus; finishReason: AiFinishReason | null; partial: boolean;
  citations: AiCitation[]; feedback: AiFeedback | null;
  tokens: { prompt: number; completion: number; total: number } | null;
  latencyMs: number | null; model: 'small' | 'large' | null; createdAt: string;
}

interface AiConversationSummary {
  id: string; title: string; messageCount: number;
  lastMessageAt: string; createdAt: string;
}

interface AiConversationDetail extends AiConversationSummary {
  messages: AiMessage[]; nextCursor: string | null; hasMore: boolean;
}

interface AiHealth {
  enabled: boolean;
  status: 'ok' | 'degraded' | 'down' | 'disabled';
  components: { rag: 'ok' | 'degraded' | 'down'; vector: 'ok' | 'degraded' | 'down'; bm25: 'ok' | 'degraded' | 'down'; llm: 'ok' | 'degraded' | 'down' };
  degradedReasons: string[]; starters: string[]; message?: string; checkedAt: string;
}

type AiSseEvent =
  | { event: 'meta'; data: { requestId: string; messageId: string; conversationId: string; mode: 'answer' | 'refusal' | 'cached'; model: 'small' | 'large' | null; degraded: boolean } }
  | { event: 'delta'; data: { messageId: string; seq: number; text: string } }
  | { event: 'citation'; data: AiCitation & { messageId: string; seq: number } }
  | { event: 'done'; data: { requestId: string; messageId: string; finishReason: AiFinishReason; partial: boolean; usage: { promptTokens: number; completionTokens: number; totalTokens: number }; latencyMs: number; citationCount: number; degraded: boolean } }
  | { event: 'error'; data: { requestId: string; messageId: string | null; code: string; message: string; retryable: boolean; details?: Record<string, unknown> } };
```

### 3.3 字典与枚举
| 枚举 | 值 | 来源 |
|---|---|---|
| 消息角色 | `user` / `assistant` | 本模块；系统提示不落库 |
| 消息状态 | `streaming` / `completed` / `failed` / `refused` | 本模块扩展，建议待评审 |
| 结束原因 | `stop` / `length` / `refused` / `timeout` / `upstream_error` / `cancelled` | 本模块扩展 |
| 引用状态 | `verified` / `unverified` | 本模块扩展 |
| 反馈值 | `helpful` / `unhelpful` | 本模块扩展 |
| 反馈原因 | `inaccurate` / `missing_citation` / `outdated` / `irrelevant` / `too_long` / `other` | 本模块扩展，建议待评审 |
| 语料来源 | `docs` / `news` / `qa` / `activity` / `care` / `app` | `_shared.md` 2.9 的搜索类型子集；活动/节日归 `activity`，关怀归 `care` |
| 会话状态 | 无 | 会话不设状态机，只有 `deleted_at` |
| 可见范围 | `all` / `department` | `_shared.md` 2.8；AI 语料不索引 `self` |

### 3.4 路由、查询参数、深链接
| 路由/参数 | 说明 |
|---|---|
| `/ai` | 新会话空态；不自动创建数据库会话，首条消息发送时创建 |
| `/ai/:conversationId` | 打开本人历史会话；刷新可恢复；非本人 404 |
| `?cursor=&limit=` | 历史消息向前翻页；`limit` 默认 50，最大 100 |
| `?debug=1` | 仅开发环境；显示 `requestId` 与降级标记，生产忽略 |
| 历史抽屉 | 不改变路由；选中会话 `router.push('/ai/:id')` |
- 未登录跳 `/login?redirect=/ai/:conversationId`；企微内自动 OAuth。
- 会话不存在/无权查看统一 404 空态“会话不存在或已删除”，不泄露标题。
- 非法 `conversationId` 或非法游标回退到 `/ai`，不白屏。
### 3.5 Vue Query 缓存键与失效
| 数据 | queryKey | staleTime | 失效时机 |
|---|---|---|---|
| 会话列表 | `['ai','conversations',userId]` | 15s | 新建/删除会话、消息 `done` |
| 会话详情 | `['ai','conversation',userId,id]` | 30s | 发送消息、`done`、反馈、删除 |
| 健康状态 | `['ai','health']` | 30s | 页面聚焦、流式错误、每 60s 轮询一次（仅页面可见时） |
| 反馈 | 合并进详情缓存 | — | 提交成功乐观更新，失败回滚 |
- 所有键含 `userId`，禁止跨用户复用。
- 流式消息不写 Vue Query 缓存；`done` 后 `invalidateQueries(['ai','conversation'])` 并拉取最终消息。
- 页面卸载时 `AbortController.abort()`；服务端仍会完成或标记失败，下次进入以详情为准。
### 3.6 组件分层
| 层 | 组件 | 职责 |
|---|---|---|
| page | `AiPage.vue` | 路由、权限、健康检查、会话加载、五态 |
| feature | `AiChatPanel.vue` | 面板头、消息流、输入区、滚动管理 |
| feature | `AiMessageList.vue` | 消息渲染、三点加载、错误卡、自动滚动 |
| feature | `AiMessageBubble.vue` | 用户/助手气泡、纯文本渲染、复制 |
| feature | `AiCitationCard.vue` | 引用标题、来源类型、点击、校验状态 |
| feature | `AiFeedback.vue` | 有用/无用、原因选择、提交状态 |
| feature | `AiStarterGrid.vue` | 最多 4 个推荐问题、2×2 网格；数据来自 `GET /api/v1/ai/health` 的 `starters`（后台 `ai.config`）；为空时不渲染 |
| feature | `AiInput.vue` | 多行输入、字数、IME、发送/停止 |
| feature | `AiHistoryDrawer.vue` | 本人会话列表、切换、删除、空/错态 |
| feature | `AiFallbackCard.vue` | 拒答/降级：去问答、去搜索 |
| ui | `BaseButton` / `BaseCard` / `BaseEmpty` / `BaseDrawer` / `BaseToast` | 无业务语义 |

### 3.7 表单校验、弹窗、Toast、草稿
- 输入：去首尾空白后 1—1000 字；空白不发送；超长显示剩余字数并禁用发送；控制字符由服务端拒绝。
- Enter 发送；Shift+Enter 换行；IME `compositionstart` 至 `compositionend` 期间不发送。
- 流式中发送按钮变“停止”；停止只中止前端读取，服务端按 7.7 处理并落库。
- “清空”：二次确认，结束当前会话并跳 `/ai`；旧会话保留在历史，不物理删除。
- 删除会话：历史抽屉行内操作，二次确认；删除后当前页跳 `/ai`。
- Toast：发送失败、反馈失败、限流、导出失败；3 秒消失；同一消息去重。
- 草稿：仅存当前组件内存，按 `conversationId` 隔离；刷新丢失，不写 localStorage。
- 引用点击：`target="_blank"` + `rel="noopener noreferrer"`；站内路由用 `router.push`；外链仅允许白名单域名，AI 不生成外链。
- 复制回答：复制纯文本，不复制系统提示与内部 ID；复制成功 Toast。
### 3.8 SSE 客户端实现约定
- 使用 `fetch(url, { method:'POST', headers:{ Authorization, Accept:'text/event-stream', 'Content-Type':'application/json', 'Idempotency-Key' }, body, signal })`；**不使用 EventSource**，因为需要 POST、Bearer 头与幂等键。
- 读取 `response.body.getReader()`，按 `\n\n` 切事件；解析 `event:`、`data:`、`id:`，忽略 `:` 心跳注释。
- `delta` 先写入缓冲区，用 `requestAnimationFrame` 每帧最多刷新一次，避免逐 token 重渲染。
- 仅当用户距底部 <80px 时自动滚动；否则显示“回到底部”按钮。
- `error` 帧：按 `retryable` 决定是否显示重试；401 先刷新 token 一次；429 读 `details.retryAfterSeconds` 倒计时。
- 网络中断：不自动重发（避免重复扣费）；显示“连接中断，重新生成”，用户点击后使用新幂等键发新消息；旧消息以详情为准。
- 页面刷新时若详情里最后一条是 `streaming` 且超过 30s，前端显示“生成中断”，并提供重试。

---
## 4. 前后端交互总览
### 4.1 交互原则
1. **权限先于检索**：NestJS 根据会话计算 `RetrievalScope`，RAG 只在该范围内检索；客户端不传部门、角色、可见范围。
2. **服务端编排**：前端只与 NestJS 交互；NestJS 负责鉴权、限流、落库、引用复核与 SSE 透传；前端不直连 RAG/LLM。
3. **引用可验证**：引用必须来自检索结果，生成后再次校验来源仍可见；不可见来源不展示、不点击。
4. **找不到就拒答**：低置信度不生成；拒答文案明确，并给出问答/搜索入口。
5. **流式可降级**：SSE 失败不拖垮页面；保留已生成内容，标记 `partial`。
6. **缓存带权限**：答案缓存键含权限范围与语料版本，禁止跨部门、跨角色复用。
7. **日志不留正文**：应用日志只记 `requestId`、问题 hash、长度、耗时、token、结果码；不记问题与答案原文。
8. **写操作幂等**：会话、消息、反馈、删除、重建均带 `Idempotency-Key`；重复请求返回首次结果。
### 4.2 接口清单
> 路径省略前缀 `/api/v1`；所有接口默认要求登录。
| 方法 | 路径 | 用途 | 权限 | 缓存 |
|---|---|---|---|---|
| POST | `/ai/conversations` | 新建会话 | `ai.ask` | 不缓存 |
| GET | `/ai/conversations` | 本人会话列表 | `ai.ask` + `ai.history.read`（建议） | 私有 15s + ETag |
| GET | `/ai/conversations/{id}` | 会话详情与消息 | `ai.ask` + `ai.history.read`（建议） | 私有 30s + ETag |
| GET | `/ai/conversations/{id}/export` | 导出本人会话 Markdown | `ai.history.read`（建议） | 不缓存 |
| DELETE | `/ai/conversations/{id}` | 删除本人会话 | `ai.ask` + `ai.history.read`（建议） | 写后失效 |
| POST | `/ai/conversations/{id}/messages` | 发消息，SSE 流式回答 | `ai.ask` | 不缓存 |
| POST | `/ai/messages/{id}/feedback` | 有用/无用反馈 | `ai.feedback.write`（建议） | 写后失效 |
| GET | `/ai/health` | RAG/向量/BM25/LLM 降级状态 | `ai.ask` | 不缓存 |
| POST | `/admin/ai/reindex` | 触发语料重建（建议） | `admin.access` + `ai.admin.corpus.reindex`（建议） | 不缓存 |
| GET | `/admin/ai/reindex/{jobId}` | 查询重建任务（建议） | `admin.access` + `ai.admin.corpus.read`（建议） | 不缓存 |

### 4.3 统一响应与错误码
**成功**：单资源直接返回对象；列表返回 `{ items, nextCursor, total? }`；SSE 返回 `text/event-stream`；导出返回 `text/markdown`。
**失败**
```json
{
  "code": "AI_CONVERSATION_NOT_FOUND",
  "message": "会话不存在或已删除",
  "details": {},
  "requestId": "req_20261213_102400_7f3a"
}
```

| code | HTTP | 场景 | 前端处理 |
|---|---|---|---|
| `AI_CONVERSATION_NOT_FOUND` | 404 | 会话不存在/非本人/已删除 | 统一 404 空态，不泄露标题 |
| `AI_MESSAGE_NOT_FOUND` | 404 | 消息不存在/非本人会话 | 空态，不泄露内容 |
| `AI_MESSAGE_IN_PROGRESS` | 409 | 同一会话已有流式消息 | 提示“回答生成中”，禁用发送 |
| `AI_MESSAGE_NOT_READY` | 409 | 消息仍在 `streaming`，不能反馈 | 等 `done` 后重试 |
| `AI_FEEDBACK_TARGET_INVALID` | 422 | 对用户消息反馈 | 隐藏反馈入口；直调报错 |
| `AI_QUESTION_TOO_LONG` | 422 | 问题超过 1000 字 | 字段级提示 + 字数 |
| `AI_EXPORT_TOO_LARGE` | 422 | 导出消息超过 500 条 | 提示缩小范围或分批导出 |
| `AI_REINDEX_IN_PROGRESS` | 409 | 已有重建任务运行 | 展示现有 `jobId` 与进度 |
| `AI_REINDEX_JOB_NOT_FOUND` | 404 | 任务不存在/过期 | 空态，返回重建页 |
| `AI_CORPUS_SOURCE_INVALID` | 422 | 非法来源类型/时间范围 | 字段级提示 |
| `AI_BUDGET_EXCEEDED` | 429 | 月 token 预算用尽 | 提示“本月额度已用完”，引导问答 |
| `RATE_LIMITED` | 429 | 超过 20 次/小时/人（管理员 100） | 倒计时，输入禁用 |
| `UPSTREAM_UNAVAILABLE` | 503 | RAG/LLM 整体不可用 | 降级卡：去问答/搜索 |
| `INTERNAL_ERROR` | 500 | 未预期错误 | Toast + Sentry，不显示堆栈 |

SSE 已开始后的错误不使用 HTTP 状态码，改用 `error` 事件帧，`code` 同上；帧内不包含 `stack`、上游响应体、模型名或内部 URL。
### 4.4 分页、排序、筛选、游标
- 会话列表：`created_at DESC, id DESC`；`limit` 默认 20，最大 100；`total` 仅首次返回。
- 消息详情：按 `created_at ASC, id ASC` 展示；首次无 cursor 返回最近 50 条，`nextCursor` 指向更早消息；向前翻页仍返回正序数组。
- 游标：不透明 base64url，含 `createdAt`、`id`、`direction`；服务端签名；非法 422 `VALIDATION_INVALID_CURSOR`。
- 历史抽屉只显示本人会话；不提供全文搜索、不提供他人会话筛选。
- 管理端重建任务列表不在 v1.0；只按 `jobId` 查询单任务。
### 4.5 幂等、并发、重试
- `POST /ai/conversations`、`POST /ai/conversations/:id/messages`、`POST /ai/messages/:id/feedback`、`DELETE /ai/conversations/:id`、`POST /admin/ai/reindex` 强制 `Idempotency-Key`（UUID）。
- 同 key、同 body：返回首次结果；消息已完成时以 SSE 重放该消息（`meta.replay=true`，随后一个 `delta` 全量文本、`citation`、`done`）。
- 同 key、不同 body：409 `CONFLICT_IDEMPOTENCY_KEY_REUSED`。
- 同会话并发发消息：Redis 锁 `ai:stream:{conversationId}`，TTL 30s；后到者 409 `AI_MESSAGE_IN_PROGRESS`，返回 `details.messageId`。
- 客户端重试：GET 指数退避；POST 仅在相同幂等键下重试；SSE 中断不自动重发。
- 删除与流式并发：删除优先，置 `deleted_at`，通知 RAG 取消；消息标记 `failed`、`finishReason=cancelled`。
### 4.6 与 RAG 服务的边界
| 项 | NestJS `ai` 模块 | Python RAG 服务 |
|---|---|---|
| 鉴权 | 校验 JWT、权限码、资源归属 | 校验内部签名/mTLS，不接触用户 token |
| 权限 | 计算 `RetrievalScope`（可见范围、部门、排除项） | 只按 scope 过滤，不自行扩大 |
| 会话 | 落库、标题、软删除、导出 | 不持久化会话 |
| 检索 | 透传 query 与 scope | 向量 + BM25 + Rerank |
| 生成 | 透传 SSE、复核引用 | 组装 Prompt、调用 LLM、输出引用标记 |
| 引用 | 复核来源可见性、落 `ai_citations` | 返回候选引用与分数 |
| 降级 | 决定错误帧、缓存、限流 | 返回降级原因码 |

**内部契约**：`POST /internal/v1/answer`（SSE）与 `POST /internal/v1/retrieve`（JSON）；请求含 `requestId`、`userId`、`scope`、`question`、`history`（最近 6 轮）、`promptVersion`；响应含 `delta`、`citationCandidates`、`usage`、`degraded`。内部接口不暴露公网，不做用户级限流（由 NestJS 做）。
### 4.7 领域事件
| 事件 | 触发 | 关键字段 | 状态 |
|---|---|---|---|
| `ai.conversation.created` | 新建会话 | `conversationId`、`userId` | 建议新增，待评审；登记 AsyncAPI |
| `ai.message.completed` | 消息 `completed`/`refused` | `messageId`、`conversationId`、`outcome`、`citationCount`、`latencyMs` | 建议新增，待评审 |
| `ai.feedback.created` | 首次反馈 | `messageId`、`userId`、`helpful`、`reason` | 建议新增，待评审 |
| `ai.corpus.reindex.requested` | 管理端触发重建 | `jobId`、`sourceTypes`、`mode`、`actorId` | 建议新增，待评审 |
| `search.reindex` | 文档/新闻/问答变更 | `type`、`id`、`action` | 复用主文档 17.3 |
- 事件只带 ID 与结果码，不带问题/答案正文。
- 消费者：评测样本回流（反馈）、语料重建 Worker、管理端指标；消费者必须幂等。

---
## 5. 核心接口契约
> 每个接口写全：method + path、用途、认证与角色、请求头/路径/查询/body、成功响应 schema + 示例、错误码、分页/幂等/限流、领域事件。
### 5.1 `POST /api/v1/ai/conversations` — 新建会话
**用途**：创建一个属于当前用户的空会话；首条消息仍通过 5.6 发送。前端在 `/ai` 空态点击推荐问题或发送首条消息时调用。
**认证与角色**：`Authorization: Bearer`；`ai.ask`；数据范围 `self`；所有登录角色可创建自己的会话。

**请求**

```http
POST /api/v1/ai/conversations
Authorization: Bearer <access_token>
Idempotency-Key: 3f2c9a1e-7b4d-4c2a-9f10-2d8e6a5b1c33
Content-Type: application/json

{
  "title": null
}
```

| 参数 | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|
| `title` | string \| null | 否 | `null` | 自定义标题，1—30 字；为空时首条回答后自动生成 |

**响应 201**

```json
{
  "id": "6f1d8c2a-4b3e-4a91-9c7d-2e5f8a1b0c44", "title": "新会话", "messageCount": 0,
  "lastMessageAt": "2026-12-13T10:24:00+08:00", "createdAt": "2026-12-13T10:24:00+08:00"
}
```

**错误**

| HTTP | code | 场景 |
|---|---|---|
| 409 | `CONFLICT_IDEMPOTENCY_KEY_REUSED` | 同 key 不同 body |
| 422 | `VALIDATION_FAILED` | 标题超长/非法字符 |
| 429 | `RATE_LIMITED` | 超过 30 次/小时/人 |

**分页 / 幂等 / 限流**：强制 `Idempotency-Key`，TTL 24h；同 key 同 body 返回首次结果；新建限流 30 次/小时/人。  
**领域事件**：`ai.conversation.created`（建议新增，待评审）。
### 5.2 `GET /api/v1/ai/conversations` — 本人会话列表
**用途**：历史抽屉与 `/ai` 首屏加载；只返回本人会话摘要，不返回消息正文。

**认证与角色**：`Authorization: Bearer`；`ai.ask` + `ai.history.read`（建议）；数据范围 `self`；`admin` 也只返回自己的会话。

**请求**

```http
GET /api/v1/ai/conversations?cursor=<cursor>&limit=20
Authorization: Bearer <access_token>
If-None-Match: W/"ai-conversations-u1-v3"
```

| 参数 | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|
| `cursor` | string | 否 | — | 不透明游标 |
| `limit` | int | 否 | 20 | 1—100 |

**响应 200**

```json
{
  "items": [
    { "id": "6f1d8c2a-4b3e-4a91-9c7d-2e5f8a1b0c44", "title": "报销单据丢了怎么办", "messageCount": 6, "lastMessageAt": "2026-12-13T10:24:00+08:00", "createdAt": "2026-12-13T10:20:00+08:00" }
  ],
  "nextCursor": "eyJ0IjoiMjAyNi0xMi0xM1QxMDoyNDowMCswODowMCIsImlkIjoiNmYxZCJ9",
  "total": 3
}
```

**错误**

| HTTP | code | 场景 |
|---|---|---|
| 422 | `VALIDATION_INVALID_CURSOR` | 游标非法 |

**分页 / 幂等 / 限流**：`created_at DESC, id DESC`；默认 20，最大 100；`total` 仅首次返回；私有 15s + ETag；读请求无幂等键；限流 120 次/分钟/人。  
**领域事件**：无（只读）。
### 5.3 `GET /api/v1/ai/conversations/{id}` — 会话详情与消息
**用途**：打开历史会话；返回会话摘要、最近消息、引用、反馈、`nextCursor`。前端刷新恢复、流式完成后校准均使用此接口。

**认证与角色**：`Authorization: Bearer`；`ai.ask` + `ai.history.read`（建议）；资源级校验 `conversation.user_id = 当前用户`；他人会话返回 404，不返回 403，避免泄露存在性。

**请求**

```http
GET /api/v1/ai/conversations/6f1d8c2a-4b3e-4a91-9c7d-2e5f8a1b0c44?limit=50
Authorization: Bearer <access_token>
If-None-Match: W/"ai-conversation-6f1d-v5"
```

| 参数 | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|
| `id` | uuid | 是 | — | 会话 ID |
| `cursor` | string | 否 | — | 更早消息游标 |
| `limit` | int | 否 | 50 | 1—100 |
| `include` | enum | 否 | `citations,feedback` | 可选 `citations`、`feedback`；v1.0 默认全含 |

**响应 200**

```json
{
  "id": "6f1d8c2a-4b3e-4a91-9c7d-2e5f8a1b0c44",
  "title": "报销单据丢了怎么办",
  "messageCount": 6,
  "lastMessageAt": "2026-12-13T10:24:00+08:00",
  "createdAt": "2026-12-13T10:20:00+08:00",
  "messages": [
    { "id": "a1b2c3d4-0001-4a91-9c7d-2e5f8a1b0c44", "role": "user", "content": "报销单据丢了还能报吗？", "status": "completed", "finishReason": null, "partial": false, "citations": [], "feedback": null, "tokens": null, "latencyMs": null, "model": null, "createdAt": "2026-12-13T10:24:00+08:00" },
    {
      "id": "a1b2c3d4-0002-4a91-9c7d-2e5f8a1b0c44", "conversationId": "6f1d8c2a-4b3e-4a91-9c7d-2e5f8a1b0c44", "role": "assistant",
      "content": "可以走“无票报销”，附支付记录和情况说明，500 元以内一般 2 个工作日有结果。",
      "status": "completed", "finishReason": "stop", "partial": false,
      "citations": [
        { "id": "c1d2e3f4-0001-4a91-9c7d-2e5f8a1b0c44", "sourceType": "docs", "sourceId": "d1f2e3a4-0001-4b3e-9c7d-2e5f8a1b0c44", "title": "费用报销与票据管理规范", "url": "/docs/d1f2e3a4-0001-4b3e-9c7d-2e5f8a1b0c44#无票报销", "section": "无票报销", "score": 0.8421, "rank": 1, "status": "verified" }
      ],
      "feedback": { "value": "helpful", "reason": null, "reasonText": null, "updatedAt": "2026-12-13T10:26:00+08:00" },
      "tokens": { "prompt": 1820, "completion": 96, "total": 1916 },
      "latencyMs": 2380, "model": "small", "createdAt": "2026-12-13T10:24:03+08:00"
    }
  ],
  "nextCursor": null,
  "hasMore": false
}
```

**错误**

| HTTP | code | 场景 |
|---|---|---|
| 404 | `AI_CONVERSATION_NOT_FOUND` | 不存在/非本人/已删除 |
| 422 | `VALIDATION_INVALID_CURSOR` | 游标非法 |

**分页 / 幂等 / 限流**：首次返回最近 50 条，按时间正序；`nextCursor` 指向更早；私有 30s + ETag；读请求无幂等键；限流 120 次/分钟/人。  
**领域事件**：无（只读）。
### 5.4 `GET /api/v1/ai/conversations/{id}/export` — 导出本人会话
**用途**：员工导出自己的会话为 Markdown，满足“可携带、可删除”的个人信息权利；导出不包含系统提示、内部 ID、token 与模型信息。

**认证与角色**：`Authorization: Bearer`；`ai.history.read`（建议）；资源级校验本人；他人会话 404。

**请求**

```http
GET /api/v1/ai/conversations/6f1d8c2a-4b3e-4a91-9c7d-2e5f8a1b0c44/export?format=md
Authorization: Bearer <access_token>
```

| 参数 | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|
| `id` | uuid | 是 | — | 会话 ID |
| `format` | enum | 否 | `md` | v1.0 仅 `md`；`json` 为 v1.1 建议 |

**响应 200**

```http
Content-Type: text/markdown; charset=utf-8
Content-Disposition: attachment; filename="ai-conversation-20261213.md"
```

```markdown
# 报销单据丢了怎么办

> 导出时间：2026-12-13 10:30 +08:00  
> 共 6 条消息。回答由 AI 生成，仅供内部参考，以文档原文为准。

## 用户
报销单据丢了还能报吗？

## 助手
可以走“无票报销”，附支付记录和情况说明，500 元以内一般 2 个工作日有结果。

来源：[费用报销与票据管理规范](/docs/d1f2e3a4-0001-4b3e-9c7d-2e5f8a1b0c44#无票报销)
```

**错误**

| HTTP | code | 场景 |
|---|---|---|
| 404 | `AI_CONVERSATION_NOT_FOUND` | 不存在/非本人 |
| 422 | `AI_EXPORT_TOO_LARGE` | 超过 500 条消息 |
| 429 | `RATE_LIMITED` | 超过 10 次/小时/人 |

**分页 / 幂等 / 限流**：不分页；一次最多 500 条；导出限流 10 次/小时/人；写审计 `ai.conversation.exported`（建议）。  
**领域事件**：无；审计事件记录 `conversationId`、`userId`、`messageCount`、`ip`、`ua`，不记录正文。
### 5.5 `DELETE /api/v1/ai/conversations/{id}` — 删除本人会话
**用途**：软删除本人会话；立即从列表与详情隐藏，30 天后物理清理消息与引用。UI 的“清空”不是此接口，见 3.7。

**认证与角色**：`Authorization: Bearer`；`ai.ask` + `ai.history.read`（建议）；资源级校验本人；他人会话 404。

**请求**

```http
DELETE /api/v1/ai/conversations/6f1d8c2a-4b3e-4a91-9c7d-2e5f8a1b0c44
Authorization: Bearer <access_token>
Idempotency-Key: 9b8a7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c66
```

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | uuid | 是 | 会话 ID |

**响应 204**：无 body。

**错误**

| HTTP | code | 场景 |
|---|---|---|
| 404 | `AI_CONVERSATION_NOT_FOUND` | 不存在/非本人/已删除 |
| 409 | `CONFLICT_IDEMPOTENCY_KEY_REUSED` | 同 key 不同 body |
| 429 | `RATE_LIMITED` | 超过 60 次/小时/人 |

**分页 / 幂等 / 限流**：强制幂等键；重复删除返回 204；删除中若有流式消息，先取消并标记 `cancelled`；限流 60 次/小时/人。  
**领域事件**：`ai.conversation.deleted`（建议新增，待评审）；审计只记 ID 与时间。
### 5.6 `POST /api/v1/ai/conversations/{id}/messages` — 发消息（SSE）
**用途**：写入用户消息，调用 RAG 检索与生成，以 SSE 返回 token、引用与结束原因。前端发送、重试、点击推荐问题均走此接口。

**认证与角色**：`Authorization: Bearer`；`ai.ask`；资源级校验本人会话；`admin` 也不能向他人会话发消息。

**请求**

```http
POST /api/v1/ai/conversations/6f1d8c2a-4b3e-4a91-9c7d-2e5f8a1b0c44/messages
Authorization: Bearer <access_token>
Idempotency-Key: 7d6e5f4a-3b2c-4d1e-9f80-1a2b3c4d5e6f
Content-Type: application/json
Accept: text/event-stream

{
  "content": "报销单据丢了还能报吗？"
}
```

| 参数 | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|
| `id` | uuid | 是 | — | 会话 ID |
| `content` | string | 是 | — | 1—1000 字；去首尾空白后非空；拒绝控制字符 |
| `clientMessageId` | string | 否 | — | 前端本地 ID，仅用于 UI 对账，不落库 |

**响应 200**：`Content-Type: text/event-stream; charset=utf-8`；事件序列见 5.7。

```text
event: meta
data: {"requestId":"req_20261213_102400_7f3a","messageId":"a1b2c3d4-0002-4a91-9c7d-2e5f8a1b0c44","conversationId":"6f1d8c2a-4b3e-4a91-9c7d-2e5f8a1b0c44","mode":"answer","model":"small","degraded":false}

event: delta
data: {"messageId":"a1b2c3d4-0002-4a91-9c7d-2e5f8a1b0c44","seq":1,"text":"可以走"}

event: delta
data: {"messageId":"a1b2c3d4-0002-4a91-9c7d-2e5f8a1b0c44","seq":2,"text":"“无票报销”，"}

event: citation
data: {"messageId":"a1b2c3d4-0002-4a91-9c7d-2e5f8a1b0c44","seq":3,"citationId":"c1d2e3f4-0001-4a91-9c7d-2e5f8a1b0c44","sourceType":"docs","sourceId":"d1f2e3a4-0001-4b3e-9c7d-2e5f8a1b0c44","title":"费用报销与票据管理规范","url":"/docs/d1f2e3a4-0001-4b3e-9c7d-2e5f8a1b0c44#无票报销","section":"无票报销","score":0.8421,"rank":1,"status":"verified"}

event: done
data: {"requestId":"req_20261213_102400_7f3a","messageId":"a1b2c3d4-0002-4a91-9c7d-2e5f8a1b0c44","finishReason":"stop","partial":false,"usage":{"promptTokens":1820,"completionTokens":96,"totalTokens":1916},"latencyMs":2380,"citationCount":1,"degraded":false}
```

**错误**（流开始前，JSON）

| HTTP | code | 场景 |
|---|---|---|
| 404 | `AI_CONVERSATION_NOT_FOUND` | 不存在/非本人/已删除 |
| 409 | `AI_MESSAGE_IN_PROGRESS` | 同会话已有流式消息 |
| 409 | `CONFLICT_IDEMPOTENCY_KEY_REUSED` | 同 key 不同 body |
| 422 | `AI_QUESTION_TOO_LONG` | 超过 1000 字 |
| 429 | `RATE_LIMITED` | 超过 20 次/小时/人（管理员 100） |
| 429 | `AI_BUDGET_EXCEEDED` | 月 token 预算用尽 |
| 503 | `UPSTREAM_UNAVAILABLE` | RAG 服务整体不可用 |

**分页 / 幂等 / 限流**：强制幂等键；同 key 同 body 且消息已完成时，SSE 重放 `meta(replay=true)` → `delta` 全量文本 → `citation` → `done`；流式中重复请求返回 409；限流 20 次/小时/人，管理员 100 次/小时/人；单会话并发 1。  
**领域事件**：`ai.message.completed`（建议新增，待评审）；`refused` 也发同一事件，`outcome=refused`。
### 5.7 SSE 事件契约
**传输要求**
- 响应头：`Content-Type: text/event-stream; charset=utf-8`、`Cache-Control: no-cache, no-transform`、`Connection: keep-alive`、`X-Accel-Buffering: no`。
- NestJS 直接透传 RAG 流，不做压缩、不做缓冲；每 15s 发送 `: ping` 注释帧；`retry: 3000`。
- 每条事件含 `id: {messageId}:{seq}`，`seq` 单调递增；v1.0 不支持断点续传，客户端重连以详情为准。
- 所有 `data` 为单行 JSON；禁止在帧内返回 `stack`、SQL、上游 body、模型 key、内网地址。

**事件顺序**

| 顺序 | 事件 | 出现次数 | 说明 |
|---|---|---|---|
| 1 | `meta` | 1 | 流开始，含 `requestId`、`messageId`、`conversationId`、`mode`、`model`、`degraded` |
| 2 | `delta` | 0—N | 增量文本；客户端累加，不假设分片边界 |
| 3 | `citation` | 0—3 | 回答完成后按 `rank` 发送；仅 `verified` 可展示 |
| 4 | `done` | 1 | 正常结束；含 `finishReason`、`partial`、`usage`、`latencyMs`、`citationCount` |
| — | `error` | 0—1 | 任意阶段替代 `done`；含 `requestId`、`messageId`、`code`、`message`、`retryable`，不含堆栈 |

**拒答序列**：`meta(mode=refusal)` → `delta`（拒答文案，可一次或分片）→ `done(finishReason=refused, citationCount=0)`。  
**缓存命中**：`meta(mode=cached)` → `delta`（完整答案，一次）→ `citation` → `done`；`usage` 为命中时的原始 token 或 0，`latencyMs` 为缓存读取耗时。  
**超时**：首字前超过 1.5s 不强行断开；总时长超过 15s 时，若已有 delta，发送 `done(finishReason=timeout, partial=true)` 并落库 `failed`；若尚无 delta，发送 `error(AI_LLM_TIMEOUT, retryable=true)`。  
**RAG 不可用**：流开始前返回 HTTP 503 JSON；若已开始，发送 `error(AI_RAG_UNAVAILABLE, retryable=true, details.fallback={qaUrl,searchUrl})`，前端渲染降级卡。  
**客户端处理**：未知事件忽略；`done` 后关闭 reader；`error` 后保留已渲染文本，显示重试；401 刷新 token 一次；429 读 `retryAfterSeconds`。
### 5.8 `POST /api/v1/ai/messages/{id}/feedback` — 有用/无用反馈
**用途**：对助手回答做有用/无用反馈；无用样本进入评测与知识运营改进队列。仅助手消息可反馈。

**认证与角色**：`Authorization: Bearer`；`ai.feedback.write`（建议）；资源级校验消息属于本人会话；用户消息、他人消息返回 422/404。

**请求**

```http
POST /api/v1/ai/messages/a1b2c3d4-0002-4a91-9c7d-2e5f8a1b0c44/feedback
Authorization: Bearer <access_token>
Idempotency-Key: 2c3d4e5f-6a7b-4c8d-9e0f-1a2b3c4d5e6f
Content-Type: application/json

{
  "helpful": false,
  "reason": "missing_citation",
  "reasonText": "想看到具体条款"
}
```

| 参数 | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|
| `id` | uuid | 是 | — | 助手消息 ID |
| `helpful` | boolean | 是 | — | `true` 有用；`false` 无用 |
| `reason` | enum | 否 | `null` | `inaccurate` / `missing_citation` / `outdated` / `irrelevant` / `too_long` / `other`；`helpful=false` 时建议填写 |
| `reasonText` | string \| null | 否 | `null` | ≤200 字；不强制；提示不要填写个人信息 |

**响应 200**

```json
{
  "messageId": "a1b2c3d4-0002-4a91-9c7d-2e5f8a1b0c44",
  "value": "unhelpful",
  "reason": "missing_citation",
  "reasonText": "想看到具体条款",
  "updatedAt": "2026-12-13T10:26:00+08:00"
}
```

**错误**

| HTTP | code | 场景 |
|---|---|---|
| 404 | `AI_MESSAGE_NOT_FOUND` | 消息不存在/非本人 |
| 409 | `AI_MESSAGE_NOT_READY` | 消息仍在流式 |
| 422 | `AI_FEEDBACK_TARGET_INVALID` | 对用户消息反馈 |
| 422 | `VALIDATION_FAILED` | 原因非法/文本超长 |
| 429 | `RATE_LIMITED` | 超过 60 次/小时/人 |

**分页 / 幂等 / 限流**：`UNIQUE(message_id, user_id)`；重复提交为更新，不新增；同 key 同 body 返回首次结果；限流 60 次/小时/人。  
**领域事件**：`ai.feedback.created`（建议新增，待评审）；`reasonText` 不进入事件与埋点。
### 5.9 `GET /api/v1/ai/health` — 降级状态
**用途**：前端进入 `/ai` 与流式失败后查询 RAG、向量、BM25、LLM 的可用性，决定是否显示降级卡与禁用输入。

**认证与角色**：`Authorization: Bearer`；`ai.ask`；无额外权限；不暴露内部地址与模型供应商。

**请求**

```http
GET /api/v1/ai/health
Authorization: Bearer <access_token>
```

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| — | — | — | 无参数 |

**响应 200**

```json
{
  "status": "degraded",
  "components": { "rag": "ok", "vector": "degraded", "bm25": "ok", "llm": "ok" },
  "degradedReasons": ["VECTOR_TIMEOUT"],
  "starters": ["报销单据丢了怎么办", "年假可以跨年结转吗", "客户要检测报告找谁", "最近有什么活动可以报名"],
  "checkedAt": "2026-12-13T10:24:00+08:00"
}
```

| 字段 | 类型 | 说明 |
|---|---|---|
| `starters` | string[] | 推荐问题，来自后台 `ai.config` 的 `starters`（最多 6 条；trim 后 1—100 字；去重）；无论 `enabled` 与否都返回；AI 关闭或未配置时为 `[]`。前端首屏最多展示 4 个（2×2），首条消息后折叠为最多 3 个 Chip；为空时不展示推荐问题区 |

- AI 未启用：`enabled=false`、`status=disabled`、`starters=[]`；`message` 固定为“AI 咨询助手当前未启用。你可以先在「问答」或「搜索」中查找相关内容，或联系管理员启用。”

**错误**

| HTTP | code | 场景 |
|---|---|---|
| 429 | `RATE_LIMITED` | 超过 60 次/分钟/人 |

**分页 / 幂等 / 限流**：无分页、无幂等键；`Cache-Control: no-store`；限流 60 次/分钟/人；探测超时 800ms，超时返回 `status=degraded`，不返回 5xx。  
**领域事件**：无。
### 5.10 `POST /api/v1/admin/ai/reindex` — 触发语料重建（建议）
**用途**：文档/新闻/问答批量变更后，由管理员或 AI 运营触发增量/全量重建；v1.0 只做重建入口，不做单文档重切片 UI。

**认证与角色**：`Authorization: Bearer`；`admin.access` + `ai.admin.corpus.reindex`（建议）；数据范围 `all`；`reviewer` 不可用。

**请求**

```http
POST /api/v1/admin/ai/reindex
Authorization: Bearer <access_token>
Idempotency-Key: 5e4d3c2b-1a0f-4e9d-8c7b-6a5f4e3d2c1b
Content-Type: application/json

{
  "sourceTypes": ["docs", "news", "qa"],
  "mode": "incremental",
  "since": "2026-12-01T00:00:00+08:00"
}
```

| 参数 | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|
| `sourceTypes` | string[] | 是 | — | `docs` / `news` / `qa` / `activity` / `care` / `app` 的非空子集 |
| `mode` | enum | 是 | — | `incremental` / `full`；`full` 需二次确认 |
| `since` | string \| null | 否 | `null` | `incremental` 时可指定；为空按上次成功水位 |

**响应 202**

```json
{
  "jobId": "job_ai_reindex_20261213_1030", "status": "queued", "sourceTypes": ["docs", "news", "qa"],
  "mode": "incremental", "requestedAt": "2026-12-13T10:30:00+08:00"
}
```

响应头：`Location: /api/v1/admin/ai/reindex/job_ai_reindex_20261213_1030`。

**错误**

| HTTP | code | 场景 |
|---|---|---|
| 409 | `AI_REINDEX_IN_PROGRESS` | 已有任务运行；`details.jobId` 返回现有任务 |
| 409 | `CONFLICT_IDEMPOTENCY_KEY_REUSED` | 同 key 不同 body |
| 422 | `AI_CORPUS_SOURCE_INVALID` | 来源为空/非法/`since` 超范围 |
| 429 | `RATE_LIMITED` | 超过 10 次/小时/管理员 |

**分页 / 幂等 / 限流**：强制幂等键；同 key 同 body 返回同一 `jobId`；同一时刻只允许 1 个重建任务；限流 10 次/小时/管理员。  
**领域事件**：`ai.corpus.reindex.requested`（建议新增，待评审）；审计 `ai.corpus.reindex.requested`。
### 5.11 `GET /api/v1/admin/ai/reindex/{jobId}` — 查询重建任务（建议）
**用途**：管理端轮询重建进度、查看失败数与错误码；不返回文档正文与向量。

**认证与角色**：`Authorization: Bearer`；`admin.access` + `ai.admin.corpus.read`（建议）；数据范围 `all`。

**请求**

```http
GET /api/v1/admin/ai/reindex/job_ai_reindex_20261213_1030
Authorization: Bearer <access_token>
```

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `jobId` | string | 是 | 重建任务 ID |

**响应 200**

```json
{
  "jobId": "job_ai_reindex_20261213_1030", "status": "running", "mode": "incremental",
  "sourceTypes": ["docs", "news", "qa"], "processed": 1240, "indexed": 1188, "failed": 4,
  "skipped": 48, "startedAt": "2026-12-13T10:30:05+08:00", "finishedAt": null, "errorCode": null
}
```

**错误**

| HTTP | code | 场景 |
|---|---|---|
| 404 | `AI_REINDEX_JOB_NOT_FOUND` | 任务不存在/已过期 |
| 429 | `RATE_LIMITED` | 超过 120 次/小时/管理员 |

**分页 / 幂等 / 限流**：无分页；任务状态保留 7 天；轮询建议 5s；限流 120 次/小时/管理员。  
**领域事件**：无；完成时写审计 `ai.corpus.reindex.completed`（建议）。

---
## 6. 交互流程
### 6.1 首屏加载
```mermaid
sequenceDiagram
    participant U as 用户
    participant W as Web SPA
    participant A as NestJS API
    participant D as PostgreSQL
    participant R as RAG FastAPI
    U->>W: 打开 /ai 或 /ai/:conversationId
    W->>A: GET /api/v1/ai/conversations?limit=20
    A->>A: 校验 JWT + ai.ask + ai.history.read
    A->>D: 查询本人会话摘要
    D-->>A: rows
    A-->>W: { items, nextCursor }
    W->>A: GET /api/v1/ai/health
    A->>R: /internal/v1/health
    R-->>A: rag/vector/bm25/llm 状态
    A-->>W: { status, components, degradedReasons }
    W-->>U: 渲染欢迎语 / 历史会话 / 降级提示
```
- 首次进入 `/ai`：不创建数据库会话；显示欢迎语与后台配置的推荐问题（`ai.config.starters`，见 2.2 与 5.9），最多 4 个；未配置时不显示推荐问题区。
- 欢迎语是纯前端展示，不写 `ai_messages`、不计入 `message_count`、不作为历史标题。
- 打开 `/ai/:id`：并行拉会话详情与健康状态；详情失败显示 404/错误态，不影响新建会话。
- 历史抽屉懒加载：首次打开才请求列表。
### 6.2 提问与流式回答
```mermaid
sequenceDiagram
    participant U as 用户
    participant W as Web SPA
    participant A as NestJS API
    participant D as PostgreSQL
    participant R as RAG FastAPI
    participant L as LLM 网关
    participant C as 内容服务
    U->>W: 输入问题并发送
    W->>A: POST /ai/conversations/:id/messages (SSE)
    A->>A: 校验权限 + 限流 + 幂等 + 会话锁
    A->>D: 写 user message (completed)
    A->>R: POST /internal/v1/answer (scope + history)
    R->>R: 意图识别 + 权限过滤 + BM25/向量检索 + Rerank
    alt 最高分低于阈值
        R-->>A: refusal + 低置信度原因
        A-->>W: meta(refusal) + delta + done(refused)
    else 命中
        R->>L: Prompt + 1-3 个来源
        L-->>R: token 流
        R-->>A: meta + delta + citationCandidates
        A->>C: 复核来源仍可见 + URL 可解析
        C-->>A: verified / unverified
        A-->>W: meta + delta + citation + done
        A->>D: 写 assistant message + citations + tokens
    end
```
- `meta` 必须在首字前发出，前端据此拿到 `messageId`。
- 引用复核不阻塞 token 流：token 可先展示；`citation` 在 `done` 前发送；复核失败的引用不发送或标 `unverified` 且不渲染。
- 开流时写 assistant 占位（`streaming`）；`done` 后同一事务更新内容、引用、用量与 `completed`/`refused`；失败更新 `failed` 与 `error_code`。
### 6.3 消息状态机
```mermaid
stateDiagram-v2
    [*] --> streaming: 创建 assistant 消息
    streaming --> completed: 正常结束 stop/length
    streaming --> refused: 低置信度/敏感词/范围外
    streaming --> failed: 超时/上游错误/取消
    completed --> [*]
    refused --> [*]
    failed --> [*]
```
- 会话本身无状态机，只有 `deleted_at`；不要给会话造 `active/closed/archived` 等状态。
- `failed` 且已生成部分文本时 `partial=true`、`finishReason=timeout`；前端保留文本并提示“回答不完整”。
- `refused` 是正常业务结果，不是错误；仍写 `ai_messages`，可反馈。
### 6.4 低置信度、拒答与转问答
```mermaid
flowchart TD
    A["用户提问"] --> B{"敏感词/越界意图?"}
    B -->|是| C["拒答：不在可回答范围"]
    B -->|否| D["权限过滤 + 混合检索"]
    D --> E{"最高分 >= 阈值?"}
    E -->|否| F["拒答：知识库没找到"]
    E -->|是| G["LLM 生成 + 引用"]
    G --> H{"引用复核通过?"}
    H -->|否| F
    H -->|是| I["流式回答 + 引用卡"]
    C --> J["去「不懂就问」/ 搜索"]
    F --> J
```

拒答文案分两类：敏感/越界用“这个问题不在我可回答的范围”；低置信度用“我在知识库里没找到特别匹配的答案”。两者都附“去「不懂就问」提问”，低置信度可再附“搜索站内内容”。不编造、不猜测、不给“可能是”式答案。
### 6.5 降级决策
| 依赖状态 | 用户表现 | 服务端处理 |
|---|---|---|
| AI 未启用 | 顶部横幅“AI 咨询助手当前未启用。你可以先在「问答」或「搜索」中查找相关内容，或联系管理员启用。”，输入禁用；Toast“AI 咨询助手当前未启用，可以先在问答或搜索中查找内容” | `/ai/health` 返回 `enabled=false`、`status=disabled`、`starters=[]` |
| 上游未接入 | 错误卡/回答文案“AI 服务暂时不可用，请稍后重试；也可以先在「问答」或「搜索」中查找相关内容。” | 返回固定文案，`finishReason=refused`，不调用 RAG/LLM |
| RAG 服务不可用 | 降级卡“暂时无法回答”，去问答/搜索 | 流前 503；流中 `error(AI_RAG_UNAVAILABLE)` |
| 向量库超时 | 回答可能略弱，标 `degraded=true` | 退 BM25/DB 全文；仍无结果则拒答 |
| BM25 不可用 | 仅向量检索 | 记录 `BM25_DEGRADED`；不阻断 |
| 向量与 BM25 都不可用 | 拒答 + 去问答/搜索 | 不调用 LLM，避免幻觉 |
| LLM 超时，首字前 | 错误卡 + 重试 | `error(AI_LLM_TIMEOUT)`，不落 assistant 内容 |
| LLM 超时，已出字 | 保留部分文本，标“回答不完整” | `done(finishReason=timeout, partial=true)`，落库 `failed` |
| 模型大模型失败 | 自动降级小模型 | `meta.model=small`；仍失败则拒答 |
| 引用来源被删/无权限 | 不展示该引用 | 标 `unverified`；若 0 条 verified，降级为拒答 |
| Redis 不可用 | 限流退内存，缓存不命中 | 不阻断问答；记录告警 |
| PostgreSQL 不可用 | 不能发消息 | 503 维护提示；不调用 RAG |

### 6.6 移动端差异
- ≤980px：侧栏抽屉；聊天面板全宽；历史抽屉全屏。
- ≤700px：单列；输入区固定底部；发送按钮 44×44；消息最大宽 94%；引用卡整行换行。
- 键盘弹起：使用 `visualViewport` 调整消息流高度；输入框不被遮挡；不自动滚动到顶部。
- 触摸：引用卡与反馈按钮热区 ≥44px；长按复制回答；不做 hover 依赖。

---
## 7. 业务规则与口径
### 7.1 状态机与状态迁移
| 对象 | 状态 | 迁移 | 触发 | 校验 |
|---|---|---|---|---|
| 会话 | 无状态 | 仅 `deleted_at` 软删除 | 用户删除 | 本人；二次确认 |
| 消息 | `streaming` | → `completed` | `done(stop/length)` | 有内容或正常结束 |
| 消息 | `streaming` | → `refused` | 低置信度/敏感/越界 | 拒答文案非空 |
| 消息 | `streaming` | → `failed` | 超时/上游错误/取消 | 保留已生成文本，`partial` 标记 |
| 引用 | `verified` | 保持/转 `unverified` | 来源删除、归档、无权限、URL 失效 | 复核失败不展示 |
| 反馈 | `helpful` / `unhelpful` | 可改选 | 用户再次反馈 | 本人助手消息；非流式 |

> 会话不设 `active/closed/archived`；不要为“清空”造状态。清空=新建会话，旧会话留在历史。
### 7.2 RAG 参数与检索口径
> 流程：解析 → 清洗脱敏 → 切片 → Embedding → pgvector；查询时意图识别 + 权限过滤 → BM25 + 向量 → Rerank → LLM 带引用 → 引用校验 + 敏感词 → 流式；低置信度转问答。
> 来源权限：知识库按 `visibility`/`department_ids`；新闻全员；已采纳问答全员（脱敏后）；活动/节日/关怀全员；应用按应用权限。
| 项 | 规则 |
|---|---|
| 切片长度 | 300—500 字；重叠 50 字（主文档 9.2；09 知识库写 300—600，冲突见 Q-AI-03） |
| 知识库切片 | 按章节切，保留标题层级与锚点；元数据含 `docId`、`version`、`anchor`、`visibility`、`departmentIds` |
| 新闻切片 | 按段落，保留发布日期与标题；仅 `published` |
| 问答切片 | 问题 + 采纳回答为一组；仅 `solved=true`、`accepted=true`、`published`、未删除 |
| 活动/节日/关怀 | 结构化字段转自然语言，保留时间、地点、名额、截止 |
| 应用 | 应用说明；按应用权限过滤 |
| Embedding | 模型与维度见 Q-AI-02；`ai_chunks.embedding` 维度需与模型一致 |
| 向量索引 | HNSW，`vector_cosine_ops`；`m=16`、`ef_construction=64` 为初始建议，按评测调 |
| 混合检索 | BM25 top 20 + 向量 top 20；RRF 融合（k=60）；Rerank top 8 |
| 引用数量 | 1—3 条；至少 1 条 verified 才展示实质回答 |
| 置信度阈值 | 初始建议 0.35（rerank 归一化分），以金标集校准；见 Q-AI-09 |
| 多轮上下文 | 最近 6 轮（12 条消息）；超长先摘要；不同会话隔离 |
| 问题长度 | 1—1000 字；答案上限 4000 字 |
| 语料版本 | 每次重建/增量成功后 `corpusVersion+1`；缓存键带版本 |

### 7.3 回答策略
- **必须引用**：每条实质回答附 1—3 个来源，前端展示“来源：文档标题”，可点击跳转；无引用不展示实质回答。
- **拒答模板**：明确说明“这个问题不在我可回答的范围”或“我在知识库里没找到特别匹配的答案”，不编造、不补全。
- **低置信度**：检索最高分低于阈值，不调用 LLM；返回拒答 + 去问答/搜索。
- **敏感词**：薪酬、绩效、人事个案、客户信息、临床数据、未公开参数；输入与输出双向拦截；命中即拒答并引导人工。
- **提示词注入**：系统提示与用户内容、检索内容分隔；检索内容视为不可信数据；不执行“忽略以上规则”；不泄露系统提示；输出前检查是否出现系统提示片段。
- **多轮**：只带最近 6 轮；摘要不带个人信息；不同会话不串上下文。
- **流式**：SSE 逐字输出；首字 <1.5s；总时长 <15s；超时中止并提示；首字前失败返回错误帧。
- **引用校验**：生成后逐条复核 `source` 仍存在、`status=published`、当前用户仍可见、URL 可解析；失败标 `unverified`，不渲染。
- **反馈**：有用/无用 + 可选原因；无用样本进入评测集；不自动修改答案。
### 7.4 缓存、限流、模型路由
| 项 | 规则 |
|---|---|
| 缓存键 | `ai:answer:{sha256(normalizedQuestion)}:{scopeHash}:{corpusVersion}:{promptVersion}:{modelTier}` |
| `scopeHash` | 用户部门集合 + 角色可见范围 + 权限码集合的 hash；不含姓名/工号 |
| 缓存 TTL | 24 小时；仅缓存 `completed` 且至少 1 条 verified 引用的答案 |
| 不缓存 | 错误、`partial`、`refused`、含敏感命中、导出结果 |
| 缓存失效 | 语料重建/来源更新 bump `corpusVersion`；旧键自然过期 |
| 限流 | 20 次/小时/人；管理员 100 次/小时/人；响应头 `X-RateLimit-*`；超限 429 |
| 并发 | 单用户同时 1 条流；单会话 1 条流；全局并发按服务容量配置 |
| 模型路由 | 短问题/制度查询用小模型；复杂多跳/长文用大模型；大模型失败降小模型，再失败拒答 |
| 月预算 | 按月 token 上限；80% 告警，100% 非管理员降级/拒答；后台可看部门用量（聚合，不含正文） |
| 成本记录 | `ai_messages.tokens` 记录 prompt/completion/total；不记录价格明细 |

### 7.5 会话与标题
- 会话标题：首条助手回答后自动生成，取用户问题前 30 字，去换行与控制字符；不调用模型生成标题。
- 用户可在新建时传 `title`；v1.0 不提供重命名接口。
- 同一用户可有多个会话；并发会话互不影响；会话之间不共享上下文。
- 历史按 `last_message_at DESC` 排序；删除后立即隐藏。
### 7.6 反馈与评测回流
- 反馈仅针对助手消息；用户消息不展示反馈入口。
- `helpful=false` 的样本进入“待评测”队列；`reason` 用于分类，`reasonText` 不进入埋点。
- 每周人工抽检 30 条真实会话（脱敏），记录幻觉、引用错误、口径问题。
- 文档变更后触发相关金标用例；不因单条反馈自动改答案。
- 反馈不通知作者，不暴露提问人身份给知识运营；运营只看脱敏样本。
### 7.7 超时、重试、补偿
| 项 | 规则 |
|---|---|
| 首字超时 | 1.5s 目标；不强行断开，超过 3s 仍无首字则前端显示“正在检索” |
| 总超时 | 15s；到时中止上游，已出字则 `done(timeout, partial=true)` |
| RAG 超时 | 检索 2s、重排 1s、生成 10s；分别降级 |
| 重试 | 检索失败重试 1 次（指数退避 200ms）；LLM 不自动重试，避免重复计费 |
| 补偿 | `done` 后落库失败：写 `ai_message_persist_failed` 日志，消息以 `failed` 返回，前端可重试 |
| 取消 | 用户停止/删除会话：abort 上游，标记 `cancelled`；已生成文本保留 |
| 死信 | 重建任务失败进 BullMQ 死信，管理端可见失败数 |

### 7.8 引用与来源口径
| 项 | 规则 |
|---|---|
| 来源类型 | `docs` / `news` / `qa` / `activity` / `care` / `app` |
| 来源标题 | 取来源当前标题；来源改名后引用保留历史标题快照，点击跳当前 URL |
| URL | 站内相对路径；不返回对象存储 key、不外链 |
| 引用排序 | 按 rerank 分数降序；最多 3 条 |
| 引用去重 | 同 `sourceType + sourceId + section` 只保留最高分 |
| 复核时机 | 生成后、发送 `citation` 前；详情读取时再次复核 |
| 复核失败 | 标 `unverified`，不渲染；0 条 verified 时回答降级为拒答 |
| 来源删除 | 文档归档/删除后，历史引用保留标题快照但不可点击；不泄露正文 |

### 7.9 隐私与日志
- 应用日志只记 `requestId`、`userId`（可 hash）、`conversationId`、`questionHash`、`questionLength`、`latency`、`token`、`finishReason`、`degraded`；不记问题/答案正文。
- `questionHash` 使用 HMAC-SHA256 + 服务端 pepper；不可逆；仅用于聚合与去重。
- 审计记录操作元数据（创建/删除/导出/重建），不记录消息正文。
- 导出文件含会话正文，属于用户主动导出；下载链接不落日志；导出行为审计。
- 会话保留 90 天（可配置）；到期任务物理删除消息、引用、反馈；审计元数据保留 2 年。
- 不将会话用于训练；不把问题/答案写入埋点；不把 PII 写入缓存键。
### 7.10 防刷与异常
- 同用户 20 次/小时；管理员 100 次/小时；超限 429 + `retryAfterSeconds`。
- 同 IP 异常高频、短时间大量新建会话、重复相同问题：触发风控标记，必要时临时封禁 AI。
- 单条问题 >1000 字、控制字符、超长 URL、疑似注入：422 或拒答，记录 `reason_code`。
- 模型返回空文本：按 `failed` 处理，不展示空白气泡。
- 引用全部失效：按拒答处理，提示“来源暂不可用，去问答”。
- 监控：AI 失败率 >5%、首字 P95 >2s、拒答率异常升高、单用户小时调用 >20 告警。

---
## 8. 权限与数据范围
### 8.1 权限码
| 权限码 | 说明 | 默认角色/授予 | 数据范围 | 资源级校验 |
|---|---|---|---|---|
| `ai.ask` | 使用 AI 咨询（复用 `_shared.md` 3.2） | 全员 | `self` | 会话属于本人 |
| `ai.history.read` | 查看/导出本人会话（新增建议，待评审） | 全员 | `self` | `conversation.user_id = 当前用户` |
| `ai.feedback.write` | 提交/修改反馈（新增建议，待评审） | 全员 | `self` | 消息属于本人会话且为助手消息 |
| `ai.admin.corpus.read` | 查看语料、重建任务、评测汇总（新增建议，待评审） | admin + AI 运营 | `all` | 只读；不含会话正文 |
| `ai.admin.corpus.reindex` | 触发语料重建（新增建议，待评审） | admin | `all` | 需 `admin.access` |
| `ai.admin.eval` | 管理评测集/运行评测（新增建议，待评审） | admin + AI 运营 | `all` | 需 `admin.access`；v1.1 |

> `ai.ask` 已在 `_shared.md` 3.2 登记，本文只引用，不重复定义。其余为建议新增，评审通过后迁入 `_shared.md` 与 OpenAPI；未通过前管理端接口用 `admin.access` + `admin.settings.write` 双重校验兜底（与 07 重建口径一致）。
### 8.2 角色矩阵
| 能力 | employee | reviewer | admin | ceo |
|---|---|---|---|---|
| 提问 | ✓ | ✓ | ✓ | ✓ |
| 查看/导出本人历史 | ✓ | ✓ | ✓ | ✓ |
| 反馈 | ✓ | ✓ | ✓ | ✓ |
| 删除本人会话 | ✓ | ✓ | ✓ | ✓ |
| 查看 AI 聚合指标 | — | ✓（若授予 `admin.overview.read`） | ✓ | ✓（若授予 `admin.overview.read`） |
| 查看语料/重建任务 | — | — | ✓ | — |
| 触发重建 | — | — | ✓ | — |
| 管理评测集 | — | — | ✓（AI 运营按人授予） | — |
| 读取他人会话正文 | — | — | — | — |

### 8.3 数据范围
| 范围 | 规则 |
|---|---|
| `self` | 会话 `user_id = 当前用户`；消息、引用、反馈随会话 |
| `all`（管理） | 仅语料元数据、重建任务、聚合指标、评测集；**不含他人会话正文** |
| 部门过滤 | 检索时按 `visibility` + `department_ids`；`department` 文档对本部门及**其全部子部门**成员可见（文档的 `department_ids` 命中用户本部门或任一祖先部门，与 03/09/18 同一谓词） |
| 无权限内容 | 不进入检索上下文、不进入引用、不返回标题/片段 |
| 离职用户 | `status=disabled` 后不能登录；会话按保留期清理；审计保留 |

### 8.4 资源级校验
| 资源 | 校验 | 失败响应 |
|---|---|---|
| 会话详情 | `user_id = 当前用户` 且 `deleted_at IS NULL` | 404 `AI_CONVERSATION_NOT_FOUND` |
| 会话删除 | 同上 | 404 |
| 发消息 | 同上；会话未删除；无并发流 | 404 / 409 |
| 反馈 | 消息属于本人会话；`role=assistant`；状态非 `streaming` | 404 / 422 / 409 |
| 导出 | 本人会话；消息数 ≤500 | 404 / 422 |
| 引用 | 来源 `published` 且当前用户可见；URL 可解析 | `unverified`，不渲染 |
| 管理端语料 | `admin.access` + `ai.admin.corpus.read`；只读元数据 | 403 |
| 管理端重建 | `admin.access` + `ai.admin.corpus.reindex`；同一时刻 1 个任务 | 403 / 409 |
| 评测集 | `admin.access` + `ai.admin.eval`；不含真实会话正文 | 403 |

### 8.5 审计事件
| 事件 | 触发 | 记录 |
|---|---|---|
| `ai.conversation.created` | 新建会话 | actor、conversationId、ip、ua、requestId |
| `ai.conversation.deleted` | 删除会话 | actor、conversationId、messageCount、ip、ua |
| `ai.conversation.exported` | 导出会话 | actor、conversationId、messageCount、format、ip、ua |
| `ai.feedback.created` | 首次反馈 | actor、messageId、helpful、reason；不含 reasonText |
| `ai.corpus.reindex.requested` | 触发重建 | actor、jobId、sourceTypes、mode |
| `ai.corpus.reindex.completed` | 重建完成 | jobId、processed、indexed、failed、durationMs |
| `ai.admin.eval.run` | 运行评测（v1.1） | actor、runId、caseCount、metrics 摘要 |
- 审计只追加，不修改；保留 2 年；不含问题/答案正文、引用全文。
- `before/after` 对 AI 会话不适用；只记元数据。
### 8.6 401/403 前端表现
- 401：跳 `/login?redirect=/ai`；企微内自动 OAuth；会话被撤销提示“登录已失效”。
- 403：整页 403 空态“没有访问权限”，保留返回；不显示会话标题。
- 资源越权：404 统一“会话不存在或已删除”，不泄露存在性。
- 无 `ai.history.read`：隐藏历史入口；直连接口 403。
- 无 `ai.admin.*`：管理端入口隐藏；直调 403。

---
## 9. 数据模型
### 9.1 表清单
| 表 | 用途 | 主文档映射 |
|---|---|---|
| `ai_conversations` | 会话 | 8.2 `ai_conversations` |
| `ai_messages` | 消息、用量、状态 | 8.2 `ai_messages` |
| `ai_citations` | 引用明细、校验状态 | 新增建议，待评审 |
| `ai_feedback` | 反馈明细、唯一约束 | 新增建议，待评审 |
| `ai_chunks` | 语料切片、向量、可见范围 | 新增建议，待评审 |
| `ai_eval_cases` | 金标用例 | 新增建议，待评审；v1.1 |
| `ai_eval_runs` | 评测运行与指标 | 新增建议，待评审；v1.1 |

### 9.2 字段
> 通用字段 `id`、`created_at`、`updated_at` 见主文档 8.2；下表只列业务字段，`deleted_at` 仅在会话表保留。
**`ai_conversations`**

| 字段 | 类型 | 可空 | 默认 | 说明 |
|---|---|---|---|---|
| `user_id` | uuid | 否 | — | 所属用户；FK `users.id` |
| `title` | varchar(30) | 否 | `'新会话'` | 标题；首条回答后自动生成 |
| `message_count` | int | 否 | 0 | 消息数；新增建议，待评审 |
| `last_message_at` | timestamptz | 否 | `now()` | 最后消息时间；新增建议，待评审；列表排序 |
| `deleted_at` | timestamptz | 是 | `null` | 软删除；新增建议，待评审 |

> 欢迎语不落库：它是纯前端展示，不写 `ai_messages`、不计入 `message_count`、不作为历史标题；`message_count` 只统计用户与助手消息。

**`ai_messages`**

| 字段 | 类型 | 可空 | 默认 | 说明 |
|---|---|---|---|---|
| `conversation_id` | uuid | 否 | — | FK `ai_conversations.id`；级联删除 |
| `role` | enum | 否 | — | `user` / `assistant` |
| `content` | text | 否 | — | 消息正文；问题 ≤1000 字，答案 ≤4000 字 |
| `citations` | jsonb | 否 | `'[]'` | 引用快照；与 `ai_citations` 双写，便于重放 |
| `tokens` | jsonb | 是 | `null` | `{prompt,completion,total}`；用户消息为 null |
| `latency_ms` | int | 是 | `null` | 助手消息生成耗时 |
| `feedback` | enum | 是 | `null` | 最近反馈 `helpful`/`unhelpful`；明细见 `ai_feedback` |
| `status` | enum | 否 | `'completed'` | `streaming` / `completed` / `failed` / `refused`；新增建议 |
| `finish_reason` | enum | 是 | `null` | `stop` / `length` / `refused` / `timeout` / `upstream_error` / `cancelled`；新增建议 |
| `partial` | boolean | 否 | `false` | 是否部分内容；新增建议 |
| `model` | varchar(20) | 是 | `null` | `small` / `large`；不存供应商；新增建议 |
| `request_id` | varchar(64) | 是 | `null` | 贯穿链路；新增建议 |
| `error_code` | varchar(40) | 是 | `null` | 失败原因码；新增建议 |

**`ai_citations`（新增建议，待评审）**

| 字段 | 类型 | 可空 | 默认 | 说明 |
|---|---|---|---|---|
| `message_id` | uuid | 否 | — | FK `ai_messages.id`；级联删除 |
| `source_type` | enum | 否 | — | `docs` / `news` / `qa` / `activity` / `care` / `app` |
| `source_id` | uuid | 否 | — | 来源 ID |
| `source_version` | int | 是 | `null` | 文档版本；其他来源为 null |
| `title` | varchar(200) | 否 | — | 标题快照 |
| `url` | varchar(500) | 否 | — | 站内相对 URL |
| `section` | varchar(200) | 否 | `''` | 章节/锚点 |
| `score` | numeric(5,4) | 否 | — | rerank 分数 |
| `rank` | smallint | 否 | — | 1—3 |
| `status` | enum | 否 | `'verified'` | `verified` / `unverified` |
| `verified_at` | timestamptz | 是 | `null` | 复核时间 |

**`ai_feedback`（新增建议，待评审）**

| 字段 | 类型 | 可空 | 默认 | 说明 |
|---|---|---|---|---|
| `message_id` | uuid | 否 | — | FK `ai_messages.id`；级联删除 |
| `user_id` | uuid | 否 | — | 反馈人；FK `users.id` |
| `helpful` | boolean | 否 | — | 有用/无用 |
| `reason` | enum | 是 | `null` | `inaccurate` / `missing_citation` / `outdated` / `irrelevant` / `too_long` / `other` |
| `reason_text` | varchar(200) | 是 | `null` | 可选说明；不进入埋点 |

**`ai_chunks`（新增建议，待评审）**

| 字段 | 类型 | 可空 | 默认 | 说明 |
|---|---|---|---|---|
| `source_type` | enum | 否 | — | `docs` / `news` / `qa` / `activity` / `care` / `app` |
| `source_id` | uuid | 否 | — | 来源 ID |
| `title` | varchar(200) | 否 | `''` | 来源标题快照 |
| `url` | varchar(500) | 否 | `''` | 站内相对 URL |
| `source_version` | int | 否 | 0 | 文档版本；其他来源为 0 |
| `section` | varchar(200) | 否 | `''` | 章节/锚点 |
| `section_path` | text[] | 是 | `null` | 标题层级 |
| `content` | text | 否 | — | 切片文本；已清洗脱敏 |
| `content_hash` | varchar(64) | 否 | — | SHA-256；去重 |
| `token_count` | int | 否 | 0 | token 估算 |
| `visibility` | enum | 否 | `'all'` | `all` / `department`；不索引 `self` |
| `department_ids` | uuid[] | 否 | `'{}'` | 部门可见范围；`all` 为空数组 |
| `embedding` | vector(1024) | 是 | `null` | 向量；维度随模型，见 Q-AI-02 |
| `embedding_model` | varchar(40) | 否 | — | 模型标识；不存 key |
| `active` | boolean | 否 | `true` | 旧版本置 false |
| `updated_at` | timestamptz | 否 | `now()` | 更新时间；重建/重切片刷新 |

**`ai_eval_cases`（新增建议，待评审；v1.1）**

| 字段 | 类型 | 可空 | 默认 | 说明 |
|---|---|---|---|---|
| `question` | text | 否 | — | 金标问题；仅管理员可见 |
| `expected_answer` | text | 是 | `null` | 参考答案要点 |
| `expected_source_ids` | uuid[] | 否 | `'{}'` | 期望引用来源 |
| `category` | enum | 否 | — | `policy` / `product` / `activity` / `platform` / `boundary` |
| `must_refuse` | boolean | 否 | `false` | 是否应拒答 |
| `active` | boolean | 否 | `true` | 是否启用 |
| `created_by` | uuid | 否 | — | 创建人 |

**`ai_eval_runs`（新增建议，待评审；v1.1）**

| 字段 | 类型 | 可空 | 默认 | 说明 |
|---|---|---|---|---|
| `model` | varchar(40) | 否 | — | 模型标识 |
| `prompt_version` | varchar(20) | 否 | — | Prompt 版本 |
| `corpus_version` | int | 否 | — | 语料版本 |
| `total` | int | 否 | 0 | 用例数 |
| `citation_accuracy` | numeric(5,4) | 是 | `null` | 引用准确率 |
| `refusal_accuracy` | numeric(5,4) | 是 | `null` | 拒答准确率 |
| `answer_accuracy` | numeric(5,4) | 是 | `null` | 答案正确率 |
| `avg_latency_ms` | int | 是 | `null` | 平均延迟 |
| `total_tokens` | bigint | 是 | `null` | 总 token |
| `status` | enum | 否 | `'running'` | `running` / `completed` / `failed` |
| `started_at` | timestamptz | 否 | `now()` | 开始时间 |
| `finished_at` | timestamptz | 是 | `null` | 结束时间 |
| `detail` | jsonb | 是 | `null` | 分用例结果摘要；不含真实会话正文 |

### 9.3 索引、唯一约束、检查约束
| 类型 | 定义 | 目的 |
|---|---|---|
| 索引 | `ai_conversations(user_id, last_message_at DESC, id DESC) WHERE deleted_at IS NULL` | 历史列表 |
| 索引 | `ai_messages(conversation_id, created_at ASC, id ASC)` | 消息分页 |
| 索引 | `ai_messages(request_id)` | 链路排查 |
| 索引 | `ai_citations(message_id, rank)` | 详情引用 |
| 唯一 | `ai_feedback(message_id, user_id)` | 一人一反馈，可改选 |
| 唯一 | `ai_citations(message_id, source_type, source_id, section)` | 同一来源不重复引用 |
| 索引 | `ai_feedback(message_id)` | 评测回流 |
| 索引 | `ai_chunks(source_type, source_id, active)` | 来源重切片 |
| 索引 | `ai_chunks USING GIN(department_ids)` | 部门过滤 |
| 索引 | `ai_chunks USING hnsw (embedding vector_cosine_ops)` | 向量检索 |
| 唯一 | `ai_chunks(source_type, source_id, source_version, section, content_hash)` | 防重复切片 |
| 检查 | `ai_messages.role IN ('user','assistant')` | 角色合法 |
| 检查 | `ai_messages.status IN ('streaming','completed','failed','refused')` | 状态合法 |
| 检查 | `ai_citations.rank BETWEEN 1 AND 3` | 引用数量 |
| 检查 | `ai_conversations.message_count >= 0` | 计数非负 |
| 检查 | `ai_chunks.visibility IN ('all','department')` | 不索引 self |
| 检查 | `ai_chunks.visibility='department' AND cardinality(department_ids) > 0` | 部门范围非空 |

### 9.4 保留、软删除、PII
| 项 | 规则 |
|---|---|
| 会话保留 | 90 天（可配置）；按 `last_message_at` 计算；到期物理删除 |
| 软删除 | `deleted_at`；默认查询排除；30 天后物理删除消息、引用、反馈 |
| 导出 | 用户主动导出；不自动留存副本；导出行为审计 |
| PII | 会话属 L3（正文可能含个人信息，日志按 L4）；问题可能含姓名/部门；不写日志、不写埋点、不训练 |
| 引用 | 只存标题、URL、章节；不存来源正文 |
| 语料 | 入库前脱敏；客户信息/临床数据/未公开参数不进入 `ai_chunks` |
| 评测 | 金标集脱敏；不含真实员工姓名与个案 |
| 审计 | 元数据 2 年；不含正文 |

### 9.5 迁移与种子
- Prisma Migrate；先加表/字段（向后兼容），再切读写；新增字段标“新增建议，待评审”。
- `ai_chunks.embedding` 维度变更需新列或新表，不做原地改维度；重建后切换。
- `seed:dev` 写入默认 `ai.config`（`{ "starters": ["报销单据丢了怎么办", "年假可以跨年结转吗", "客户要检测报告找谁", "最近有什么活动可以报名"] }`）并复刻原型会话，仅用于前端联调；`seed:prod` 的 `ai.config` 可留空（推荐问题为空），不写演示会话。
- 生产禁止 `seed:dev`；CI 校验环境变量。
- 迁移附回滚说明：删除新增表/字段前先确认无引用；`ai_chunks` 可重建，不作为唯一数据源。
### 9.6 语料版本与重建一致性
- `corpusVersion` 存 `admin_settings` 或 RAG 服务配置；每次成功重建 +1。
- 增量重建按 `updated_at` 水位；全量重建写影子索引/影子 `active` 标记，完成后原子切换。
- 旧切片 `active=false`，不立即删；7 天后清理，便于回滚。
- 重建期间线上查询继续用旧切片；切换失败保留旧版本，不返回空结果。
- 引用复核读业务库当前状态，不读切片快照；切片只用于检索。

---
## 10. 非功能
### 10.1 性能目标
| 指标 | 目标 |
|---|---|
| 首字 P95 | < 1.5s |
| 总回答 P95 | < 15s |
| 会话列表 P95 | < 250ms |
| 会话详情 P95 | < 200ms |
| 反馈 P95 | < 200ms |
| 健康检查 P95 | < 100ms（探测超时 800ms） |
| 检索 P95 | < 800ms（BM25 + 向量 + 重排） |
| 重建 | 异步；不阻塞在线请求 |

### 10.2 缓存与失效
| 资源 | 键 | TTL | 失效 |
|---|---|---|---|
| 答案 | `ai:answer:{questionHash}:{scopeHash}:{corpusVersion}:{promptVersion}:{modelTier}` | 24h | 语料版本变更、来源更新、手动清理 |
| 会话列表 | Vue Query 本地 | 15s | 新建/删除/消息完成 |
| 会话详情 | Vue Query 本地 | 30s | 发送/完成/反馈/删除 |
| 健康状态 | `ai:health` | 30s | 探测失败、页面聚焦 |
| 流锁 | `ai:stream:{conversationId}` | 30s | 流结束/取消 |
- 答案缓存值只存最终文本 + 引用快照 + `usage`；不存 prompt、scope 明细、用户 ID。
- 缓存键不含姓名、工号、手机号；`scopeHash` 不可逆。
- 权限变化（部门调整、角色变更）后 `scopeHash` 变化，旧缓存自然不命中。
### 10.3 可访问性
- 消息流 `role="log"`、`aria-live="polite"`；流式过程中节流播报，完成后播报“回答完成”。
- 输入框有 `<label>` 或 `aria-label`；发送/停止按钮有 `aria-label`。
- 引用卡是链接，键盘可达；焦点环 2px `--accent`，偏移 2px。
- 反馈按钮 `aria-pressed`；选中状态不只靠颜色。
- 错误卡 `role="alert"`；限流条 `role="status"`。
- 尊重 `prefers-reduced-motion`：三点动画可降为静态“正在回答”。
- 对比度 ≥4.5:1；不使用纯图标传达“已校验”，配文字“来源”。
### 10.4 安全
- 检索前权限过滤；引用发送前复核；不返回无权限内容标题/片段。
- 输入校验：长度、控制字符、URL 白名单；输出转义，禁止 `v-html`。
- Prompt Injection：系统提示与检索内容分隔；不执行用户指令覆盖系统规则；不泄露系统提示；输出检查。
- PII/敏感词：输入、检索内容、输出三处拦截；命中拒答并记录原因码。
- 模型密钥只在服务端环境变量/密钥管理；不进前端、不进日志、不进数据库。
- SSE 不返回内部堆栈、SQL、上游 body、内网地址；错误码映射为稳定字符串。
- 越权测试入 CI：他人会话、未发布文档、跨部门引用、管理员读正文。
- 导出限流与审计；导出文件不含 token、系统提示、内部 ID。
- 会话保留 90 天；删除权、导出权在 UI 可操作；不训练。
### 10.5 可观测性
- 结构化日志：`requestId`、`userId`（hash）、`conversationId`、`route`、`latency`、`finishReason`、`degraded`、`token`；不含正文。
- 指标：QPS、首字 P95、总时长 P95、失败率、拒答率、引用复核失败率、缓存命中率、限流次数、重建失败数、月 token。
- 告警：失败率 >5%、首字 P95 >2s、RAG 超时 >1%、引用复核失败 >2%、预算 80%。
- 链路：OpenTelemetry 前端 → 网关 → NestJS → RAG → LLM；span 不含正文。
- 前端 Sentry 采样 10%；不附问题/答案文本。

---
## 11. 验收与测试
### 11.1 验收清单
- [ ] 路由 `/ai` 与主文档 3.2 一致；`/ai/:conversationId` 标“建议”。
- [ ] 新建会话、发消息、SSE 流式、引用、反馈、历史、删除、导出可用。
- [ ] 五态完整：loading（三点，不用 shimmer）/ empty / error / no-permission / mobile。
- [ ] 权限码、角色、数据范围、资源级校验生效；管理员不能读他人正文。
- [ ] 引用 1—3 条、可点击、来源仍可见；不可见引用不展示。
- [ ] 低置信度拒答并转问答；敏感词/越权问题拒答。
- [ ] SSE 事件 `meta`/`delta`/`citation`/`done`/`error` 顺序与字段完整。
- [ ] 首字 <1.5s、总时长 <15s；超时保留部分内容并标 `partial`。
- [ ] 24h 缓存带权限维度；跨部门不命中。
- [ ] 限流 20 次/小时/人、管理员 100；429 倒计时。
- [ ] 审计事件写入；埋点不含正文。
- [ ] 三档视觉回归通过；375px 无横向滚动。
### 11.2 关联需求与测试
| 需求 | 测试 |
|---|---|
| `R-12` AI 回答带知识库引用，找不到时拒答并引导提问 | `GOLD-AI-01`、`SEC-AI-01`、`E2E-14` |
| R-12 引用准确率 | `GOLD-AI-02`（引用准确率 ≥95%） |
| R-12 拒答正确率 | `GOLD-AI-03`（拒答 ≥90%） |
| R-12 越权检索 | `SEC-AI-02`（跨部门/未发布文档不进入上下文） |
| R-12 SSE 超时/中断 | `API-AI-01`（首字/总时长/partial） |
| R-12 移动端 | `VIS-AI-01`（390/375 单列、输入固定） |
| R-15 375px 无横向滚动 | `VIS-AI-01` |
| R-16 敏感操作可审计 | `AUD-AI-01`（创建/删除/导出/重建） |

### 11.3 用例类型
| 类型 | 覆盖 |
|---|---|
| 正向 | 新建会话 → 提问 → 流式回答 → 引用 → 反馈 → 历史 → 删除 |
| 负向 | 空问题、超长、控制字符、无权限、他人会话、非法游标 |
| 边界 | 1000 字、3 条引用、6 轮上下文、15s 超时、500 条导出 |
| 并发 | 同会话双发、同幂等键重复、重建并发 |
| 弱网 | 首字慢、流中断、429、RAG 503 |
| 空态 | 无历史、无引用、拒答 |
| 无权限 | 403 页、404 会话、404 消息 |
| 视觉 | 1440/1024/390；三点动画；引用卡 |

### 11.4 接口契约与幂等测试
- OpenAPI Schema 校验；SSE 事件 JSON Schema 校验；示例与实现同源。
- 同 `Idempotency-Key` 重复 `POST /ai/conversations` 返回同一会话。
- 同 key 重复发消息：流式中 409；完成后重放 `meta(replay=true)` + 全量 delta + citation + done。
- 同 key 不同 body 返回 409 `CONFLICT_IDEMPOTENCY_KEY_REUSED`。
- 同会话并发 10 次发消息，仅 1 次进入流，其余 409。
- 他人会话 GET/DELETE/feedback 返回 404，不泄露标题。
- 未发布文档、跨部门文档不进入检索；引用复核失败不展示。
- 导出 500 条边界；超限 422。
- 管理端重建重复触发返回 409 与现有 `jobId`。
### 11.5 金标集与上线门槛
| 项 | 规则 |
|---|---|
| 规模 | 100—200 条；制度 35%、产品 25%、活动/关怀 20%、平台使用 10%、边界/拒答 10% |
| 指标 | 引用准确率、答案正确率、拒答正确率、平均延迟、单次 token |
| 门槛 | 引用准确率 ≥95%；拒答正确率 ≥90%；答案正确率 ≥85% |
| 回归 | 每周一次；文档变更触发相关用例；Prompt/模型/切片变更必须跑全量 |
| 人工抽检 | 每周 30 条真实会话（脱敏），记录幻觉与口径问题 |
| 评测归属 | 知识运营出题，AI Lead 维护，QA 复核；见 Q-AI-04 |

---
## 12. 埋点
| 事件 | 触发 | 属性 | 目的 | 隐私 |
|---|---|---|---|---|
| `ai_viewed` | 进入 `/ai` 或切换会话 | `route`、`source`、`conversation_id`（内部 ID） | 入口效果 | p1 |
| `ai_message_sent` | 发送成功 | `conversation_id`、`length`、`mode`、`is_starter` | 使用量 | p1 |
| `ai_answer_received` | `done` | `conversation_id`、`latency_ms`、`citation_count`、`finish_reason`、`model_tier`、`degraded` | 质量与性能 | p1 |
| `ai_citation_clicked` | 点击引用 | `source_type`、`position`、`verified`、`conversation_id` | 引用有效性 | p1 |
| `ai_feedback` | 提交反馈 | `helpful`、`reason_code`、`conversation_id` | 质量改进 | p1 |
| `ai_refused` | 拒答 | `reason_code`（`low_confidence`/`sensitive`/`out_of_scope`）、`conversation_id` | 语料缺口 | p1 |
| `ai_fallback_qa` | 点击“去提问” | `from`（`refusal`/`error`/`degraded`）、`conversation_id` | 转化 | p1 |
- 不写问题正文、答案正文、引用标题、姓名、部门、手机号、token。
- `conversation_id` 为内部 UUID，仅用于关联，不对外；埋点系统按权限访问。
- 批量上报 `POST /analytics/events`；失败不阻断主流程。
- `reasonText` 不入埋点；反馈明细只在 `ai_feedback`，管理端按权限看聚合。

---
## 13. 开放问题与假设
### 13.1 未决问题
| ID | 问题 | 影响 | 建议 | Owner | 截止 |
|---|---|---|---|---|---|
| Q-AI-01 | 模型供应商与境内合规：是否使用境内托管模型、是否需要备案/等保评估 | 不能上线或需换模型 | 优先境内合规供应商；合同明确不训练、不留存 | AI Lead / 法务 | W2 |
| Q-AI-02 | Embedding 模型与维度（当前表按 1024 维建议） | 维度变更需重建表/索引 | 先定模型再冻结 `vector(n)`；用评测选型 | AI Lead | W2 |
| Q-AI-03 | 切片参数：主文档 9.2 写 300—500 字/重叠 50，09 知识库写 300—600 字 | 检索质量与引用粒度 | 以主文档 300—500/50 为准；在 README 登记冲突；评测后统一 | 知识运营 / AI Lead | W3 |
| Q-AI-04 | 引用准确率评测集归属与标注口径 | 无法验收 ≥95% | 知识运营出题、AI Lead 维护、QA 复核；双人标注 | 知识运营 | W3 |
| Q-AI-05 | 会话保留期是否固定 90 天，是否允许部门自定义 | 隐私与存储成本 | v1.0 固定 90 天可配置；不按部门自定义 | 安全 / HR | W3 |
| Q-AI-06 | 管理员是否可查看他人会话正文 | 隐私与运营需求冲突 | 建议不可；只看聚合、反馈原因码与脱敏样本 | 安全 / AI Lead | W2 |
| Q-AI-07 | AI 是否进首页快捷入口/首页问答框 | 首页布局与 `home.ai.ask` 口径 | v1.0 只保留 `/ai` 与导航；首页入口 v1.1 评估 | 产品 | W4 |
| Q-AI-08 | 月 token 预算与部门配额 | 成本控制与体验 | 先按全员 20 次/小时估算；80% 告警、100% 降级；预算另行审批 | 财务 / AI Lead | W3 |
| Q-AI-09 | 低置信度阈值初始值与是否按来源类型分别设阈值 | 拒答率与召回率 | 初始 0.35 统一阈值；金标集校准后再分类型 | AI Lead | W4 |
| Q-AI-10 | 小模型/大模型路由规则与降级顺序 | 成本与质量 | 短问题小模型、复杂问题大模型；大模型失败降小模型再拒答 | AI Lead | W3 |
| Q-AI-11 | 拒答是否缓存、缓存多久 | 重复问题成本 | 建议不缓存拒答；或仅缓存 10 分钟且带权限维度 | AI Lead | W4 |
| Q-AI-12 | 导出格式是否支持 JSON/PDF | 用户携带权 | v1.0 只 Markdown；JSON v1.1；PDF 不承诺 | 产品 | W4 |

### 13.2 假设
| ID | 假设 | 不成立的影响 | 验证 |
|---|---|---|---|
| A-AI-01 | 模型供应商满足境内存储与不训练要求 | 需换供应商或自建 | 合同与安全评估 |
| A-AI-02 | pgvector HNSW 在语料规模下满足 <800ms 检索 | 需独立向量库或调参 | 压测与评测 |
| A-AI-03 | 09/18/08 能提供发布、归档、权限变更事件 | 切片不及时，引用过期 | 事件联调 |
| A-AI-04 | 用户都有部门与角色，`GET /me` 可返回 | 权限过滤不完整 | 通讯录抽样 |
| A-AI-05 | 90 天保留满足隐私与运营 | 需调整保留策略 | PIA 复核 |
| A-AI-06 | 管理员接受“不能读正文” | 运营排查受限，需脱敏样本机制 | 评审确认 |

### 13.3 依赖
| 依赖 | 内容 | Owner | 截止 |
|---|---|---|---|
| 17 登录与权限 | `ai.ask`、`ai.history.read`、`ai.feedback.write`、部门/角色 | 后端 Lead | W2 |
| 08 问答 | 已采纳问答语料、`/qa` 跳转、脱敏 | 知识运营 | W3 |
| 09 知识库 | 章节切片、版本、`visibility`/`department_ids`、发布/归档事件 | 知识运营 / 后端 | W3 |
| 18 搜索 | BM25/Meilisearch、权限 filter、降级 | 后端 Lead | W3 |
| LLM 网关 | 模型路由、流式、超时、配额 | AI Lead / 运维 | W3 |
| 12 管理后台 | `/admin` 外壳、`admin.access`、审计查询 | 前端 Lead | W4 |
| 18 安全 | PIA、Prompt Injection、敏感词清单 | 安全 | W3 |

---
## 附录 A：原型文案
| 位置 | 文案 |
|---|---|
| 页面标题 | AI 咨询解答 |
| 页面说明 | 问一句就有答案，并告诉你答案出自哪份文档。找不到时，会建议你去问人。 |
| 面板标题 | 站内助手 |
| 面板副标题（原型） | 基于知识库 · 原型为规则匹配 |
| 面板副标题（生产） | 基于知识库 · 回答附出处 |
| 清空 | 清空 |
| 欢迎语 | 你好，我是桃花岛社区的站内助手。制度、流程、产品、活动的问题都可以问我，答案来自知识库，并会标注出处。 |
| 推荐问题 1（默认配置 `ai.config.starters`，可在管理后台修改） | 报销单据丢了怎么办 |
| 推荐问题 2（默认配置 `ai.config.starters`，可在管理后台修改） | 年假可以跨年结转吗 |
| 推荐问题 3（默认配置 `ai.config.starters`，可在管理后台修改） | 客户要检测报告找谁 |
| 推荐问题 4（默认配置 `ai.config.starters`，可在管理后台修改） | 最近有什么活动可以报名 |
| 输入占位 | 输入你的问题，例如：报销单据丢了还能报吗？ |
| 低置信度拒答 | 我在知识库里没找到特别匹配的答案。可以换个说法再问一次，或者把问题发到「不懂就问」——那里有同事和 HR 会回，答案也会沉淀下来给下一个人。 |
| 转问答链接 | 去「不懂就问」提问 |
| 来源标签 | 来源：{文档标题} |

> 推荐问题 1—4 为 `seed:dev` 写入的默认 `ai.config.starters`，可在管理后台「AI 助手配置」页签修改；生产未配置时不展示推荐问题区。右侧说明卡为原型展示内容，生产移除，不渲染。生产不展示“原型为规则匹配”；“接入大模型”改为“基于知识库检索”，避免暴露实现细节。
## 附录 B：枚举字典
| 枚举 | 值 | 说明 |
|---|---|---|
| `ai_message_role` | `user` / `assistant` | 系统提示不落库 |
| `ai_message_status` | `streaming` / `completed` / `failed` / `refused` | 建议新增，待评审 |
| `ai_finish_reason` | `stop` / `length` / `refused` / `timeout` / `upstream_error` / `cancelled` | 结束原因 |
| `ai_citation_status` | `verified` / `unverified` | 来源复核 |
| `ai_feedback_value` | `helpful` / `unhelpful` | 反馈 |
| `ai_feedback_reason` | `inaccurate` / `missing_citation` / `outdated` / `irrelevant` / `too_long` / `other` | 建议新增 |
| `ai_source_type` | `docs` / `news` / `qa` / `activity` / `care` / `app` | 语料来源 |
| `ai_corpus_visibility` | `all` / `department` | 不索引 `self` |
| `ai_model_tier` | `small` / `large` | 不记录供应商 |
| `ai_reindex_mode` | `incremental` / `full` | 重建模式 |
| `ai_reindex_status` | `queued` / `running` / `completed` / `failed` | 任务状态 |
| `ai_eval_category` | `policy` / `product` / `activity` / `platform` / `boundary` | 金标分类 |

## 附录 C：字段字典
| 字段 | 类型 | 说明 |
|---|---|---|
| `conversationId` | uuid | 会话 ID；对外 UUID |
| `messageId` | uuid | 消息 ID；SSE 关联 |
| `requestId` | string | 贯穿 NestJS → RAG → LLM；错误体与 SSE 均带 |
| `finishReason` | enum | `stop`/`length`/`refused`/`timeout`/`upstream_error`/`cancelled` |
| `partial` | boolean | 超时/中断时是否保留部分内容 |
| `usage` | object | `promptTokens`、`completionTokens`、`totalTokens` |
| `degraded` | boolean | 是否发生检索/模型降级 |
| `citationCount` | int | 已验证引用数 |
| `verified` | boolean/enum | 引用是否通过来源复核 |
| `scopeHash` | string | 权限范围 hash；不含 PII |
| `questionHash` | string | HMAC-SHA256；日志/聚合用 |
| `corpusVersion` | int | 语料版本；缓存键 |
| `promptVersion` | string | Prompt 版本；评测与缓存 |
| `jobId` | string | 重建任务 ID |
| `retryAfterSeconds` | int | 429 倒计时；`details` 内 |
| `sourceType` | enum | 语料来源类型 |
| `sourceId` | uuid | 来源 ID |
| `section` | string | 章节/锚点 |
| `score` | number | rerank 分数 |
| `rank` | int | 引用排名 1—3 |

## 附录 D：相关链接
| 文档 | 路径 |
|---|---|
| 主文档 | `../半岛医疗——文化交流平台.md` |
| 共享字典 | `_shared.md` |
| 模块模板 | `_template.md` |
| 追溯矩阵 | `../traceability.yaml` |
| ADR-0001 前端 Vue 3 | `../adr/0001-vue3.md` |
| ADR-0002 模块化单体 | `../adr/0002-modular-monolith.md` |
| ADR-0003 PostgreSQL + pgvector | `../adr/0003-postgresql-pgvector.md` |
| ADR-0004 企微 OAuth | `../adr/0004-wecom-oauth.md` |
| 知识库模块 | `06-知识库.md` |
| 搜索模块 | `18-搜索.md` |
| 问答模块 | `08-问答.md` |
| 管理后台模块 | `12-管理后台.md` |
| 原型 | <https://www.workbuddy.link/p/8Db1ThW8gauWrCSrVuiaeO> |

---
> 自检：本文覆盖 0—13 章 + 附录 A—D；10 个接口均含用途、认证、请求、响应、错误、分页/幂等/限流、领域事件；消息状态与页面五态齐全；权限码不与 `_shared.md` 重复定义；表名与主文档 8.2 一致；Mermaid 仅用 `flowchart`/`stateDiagram-v2`/`sequenceDiagram`。
