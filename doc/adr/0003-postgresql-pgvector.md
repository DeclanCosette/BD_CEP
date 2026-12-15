# ADR-0003：数据库采用 PostgreSQL + pgvector

- **状态**：已接受
- **日期**：2026-12-13
- **决策人**：架构组、后端 Lead、AI Lead
- **相关**：架构文档 5.2、8、9、13.2；ADR-0002、ADR-0004

## 背景

- 业务数据是典型关系模型：用户、部门、帖子、评论、问答、活动、报名、投票、卡片、积分、审计。
- 内容正文需要灵活的块结构（新闻、知识库文档、章节），适合 JSONB。
- AI RAG 需要向量存储与相似度检索，希望减少独立组件与运维负担。
- 全站搜索需要中文分词、标题/摘要/标签检索，关系库 `LIKE` 不够。
- 团队 2 名后端，运维 0.5 人，优先减少组件数量。
- 数据默认境内存储，需满足备份、恢复、审计与保留策略。

## 备选方案

| 方案 | 说明 |
|---|---|
| A. PostgreSQL 16 + pgvector + Meilisearch | 关系、JSONB、向量一体；搜索独立 |
| B. MySQL 8 + Milvus | 公司 MySQL 标准时的替代 |
| C. MongoDB + Atlas Vector Search | 文档模型灵活，但事务与关系查询弱 |
| D. PostgreSQL + OpenSearch + 独立向量库 | 搜索强，但组件多、运维重 |

## 评估

| 维度 | A PG + pgvector | B MySQL + Milvus | C MongoDB | D PG + OpenSearch |
|---|---|---|---|---|
| 关系与事务 | 高 | 高 | 中 | 高 |
| JSONB 内容块 | 高 | 中 | 高 | 高 |
| 向量检索 | 高（pgvector） | 高（Milvus） | 高 | 高 |
| 中文搜索 | 高（Meili） | 高（需 ES） | 中 | 高 |
| 组件数量 | 3 | 4 | 2 | 5 |
| 运维成本 | 低 | 中 | 低 | 高 |
| 团队熟悉度 | 高 | 中 | 中 | 中 |

## 决定

采用 **PostgreSQL 16+（含 pgvector）+ Meilisearch**：

- 业务数据、关系、状态、审计存 PostgreSQL。
- 新闻/文档正文用 JSONB 块结构，保留标题层级与排序。
- AI 切片向量存 `pgvector`，使用 HNSW 索引；元数据带 `source_type/source_id/visibility`。
- 全站搜索用 Meilisearch，索引标题、摘要、正文纯文本、标签、作者、分类、时间、路由。
- 对象存储用 MinIO/OSS；Redis 只做缓存、会话、限流与队列。
- 备份：每日全量 + WAL 归档；RPO ≤ 15 分钟，RTO ≤ 2 小时。

### 向量与检索约定

- 切片 300—500 字，重叠 50 字；保留章节标题与来源链接。
- 检索前按用户部门/角色过滤 `visibility`，无权限内容不进入上下文。
- 混合检索：Meilisearch/BM25 + pgvector 相似度，再重排。
- 文档更新/删除触发重新切片与索引；旧向量标记失效。

## 后果

**正面**

- 一个关系库同时承载业务、JSONB 内容与向量，减少组件与一致性复杂度。
- 事务、唯一约束、外键、审计可在同一库完成。
- PostgreSQL 的 JSONB、GIN、部分索引适合内容与标签查询。
- 未来若搜索量增大，可把 Meilisearch 换成 OpenSearch，不影响业务库。

**负面 / 风险**

- pgvector 的索引与调参需要经验；数据量增大后需评估 HNSW 参数与内存。
- 向量与业务表同库，重查询可能影响在线业务；通过只读副本/独立 schema 缓解。
- 若公司强制 MySQL，需要迁移到 MySQL + Milvus，JSONB 改为 JSON，向量检索改 Milvus。

## 后续行动

- [ ] 建立 Prisma schema 与迁移规范；所有状态字段加约束。
- [ ] 为 `news(status, published_at)`、`forum_posts(status, published_at)`、`questions(solved, created_at)`、`poll_votes` 唯一约束建索引。
- [ ] 建立 pgvector 索引与检索评测集。
- [ ] 制定备份/恢复演练计划。
- [ ] 评估只读副本与向量查询隔离。

## 关联

- 架构文档：5.2 技术选型、8 数据架构、9 AI 架构、13.2 ADR 摘要。
- 相关决策：ADR-0002 后端形态、ADR-0004 登录。
