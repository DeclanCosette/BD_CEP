# 知识库手工测试用例

## 1. 文档元信息

| 项 | 内容 |
|---|---|
| 对应模块文档 | [`doc/modules/09-知识库.md`](../modules/09-知识库.md) |
| 页面路由 | `/docs`（列表）、`/docs/new`（新建，需 `docs.create`）、`/docs/:id`（详情）、`/docs/:id/edit`（编辑，需 `docs.update`）；**实际前端未实现 `/docs/manage` 页面** |
| 前端代码 | `apps/web/src/features/docs/pages/DocsPage.vue`、`DocDetailPage.vue`、`DocEditorPage.vue`、`markdown.ts`、`api.ts` |
| 后端代码 | `apps/api/src/modules/docs/docs.controller.ts`、`docs.service.ts`、`dto.ts` |
| 路由文件 | `apps/web/src/app/router/routes/docs.ts` |
| 权限码 | `docs.read`（全员）、`docs.create`、`docs.update`、`docs.publish`、`docs.delete`（仅 `admin`）、`docs.feedback.write`（全员） |
| 测试账号 | 种子账号见 [`doc/test/README.md`](README.md)。写操作（新建/编辑/发布/归档/删除）使用 `admin` / `admin123`；读与反馈使用 `gqh` / `123456`（员工）、`sw` / `123456`（审核员，种子文档《新人入职指南》作者）、`cy` / `123456`（CEO） |
| 前置条件 | API `http://localhost:3000/api/v1`、Web `http://localhost:5173` 已启动且已执行种子数据；数据库 `bd_culture`（`bd / bd`）。种子文档 2 篇：《新人入职指南》（分类 `onboarding`，作者苏晚，已发布，阅读数 312）、《内容发布规范》（分类 `operation`，作者管理员，已发布，阅读数 97） |
| 测试数据约定 | 自建文档标题统一加 `[TEST]` 前缀；写操作在用例最后一步清理，清理 SQL 见 §2 |

> 说明：登录可在 `/login` 页面「本地开发登录」输入账号密码，也可直接调用 `POST /api/v1/auth/dev-login`，请求体 `{ "username": "admin", "password": "admin123" }`，取响应中的 `accessToken`，后续接口带 `Authorization: Bearer <accessToken>`。

## 2. 测试数据与清理

```bash
# 获取管理员 token（Git Bash / curl 示例）
TOKEN=$(curl -s -X POST http://localhost:3000/api/v1/auth/dev-login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}' | jq -r .accessToken)

# 查看种子文档 ID
curl -s http://localhost:3000/api/v1/docs -H "Authorization: Bearer $TOKEN"
```

```sql
-- 清理 [TEST] 测试文档（先子表后主表）
DELETE FROM doc_feedback WHERE doc_id IN (SELECT id FROM docs WHERE title LIKE '[TEST]%');
DELETE FROM doc_versions WHERE doc_id IN (SELECT id FROM docs WHERE title LIKE '[TEST]%');
DELETE FROM docs WHERE title LIKE '[TEST]%';
-- 清理手工测试在种子文档上产生的反馈（种子数据本身无反馈记录）
DELETE FROM doc_feedback WHERE user_id = (SELECT id FROM users WHERE username = 'gqh');
```

## 3. 用例表

| 用例 ID | 优先级 | 类型 | 关联需求/权限 | 前置条件 | 操作步骤 | 预期结果 | 自动化 |
|---|---|---|---|---|---|---|---|
| DOC-TC-01 | P0 | 正向 | R-10；`docs.read` | 登录 `gqh`；种子文档 2 篇 | 1. 浏览器访问 `http://localhost:5173/docs`（或左侧导航点击「知识库」）。<br>2. 观察页头与分类 chips。<br>3. 点击分类 chip `onboarding`。<br>4. 点击「全部」。 | 1. 页面标题「知识库」，eyebrow「知识库 · 文档」，说明为「沉淀下来的流程、经验与共识，写下来，让下一个人少走弯路。」；无「写文档」按钮（员工无 `docs.create`）。<br>2. 分类 chips 依次为「全部」「onboarding 1」「operation 1」（接口 `GET /docs/categories` 返回 `items:[{category:'onboarding',count:1},{category:'operation',count:1}],total:2`）。<br>3. 请求 `GET /docs?category=onboarding&sort=updated&scope=all&limit=20`；列表只剩《新人入职指南》，chip 高亮。<br>4. 恢复 2 篇文档。 | 手工 |
| DOC-TC-02 | P0 | 正向 | R-10；`docs.read` | 登录 `gqh`；位于 `/docs` | 1. 在搜索框（placeholder「搜索标题或摘要」）输入 `入职`。<br>2. 等待约 320ms，观察网络请求与列表。<br>3. 清空搜索框。 | 1. 输入后约 320ms 防抖触发一次 `GET /docs?q=入职&sort=updated&scope=all&limit=20`。<br>2. 列表仅显示《新人入职指南》，标题/摘要/分类/作者「苏晚」/部门「人力资源部」/阅读数 312 可见。<br>3. 清空后自动恢复 2 篇文档；期间不产生多余历史记录（仅列表刷新）。 | 手工 |
| DOC-TC-03 | P1 | 空态 | R-10；`docs.read` | 登录 `gqh`；位于 `/docs` | 1. 搜索框输入 `zzz不存在`。<br>2. 等待列表刷新。<br>3. 点击「清除筛选」。 | 1. 请求 `GET /docs?q=zzz不存在...` 返回 `items: []`。<br>2. 显示空态卡片：标题「这里还没有文档」，说明「换个关键词或分类试试。」，按钮「清除筛选」。<br>3. 点击后清空搜索框与分类，恢复 2 篇文档。 | 手工 |
| DOC-TC-04 | P1 | 正向 | R-10；`docs.read` | 登录 `gqh`；位于 `/docs` | 1. 点击排序 tab「最多阅读」。<br>2. 观察请求与顺序。<br>3. 点击「最近更新」。 | 1. 请求携带 `sort=popular`。<br>2. 列表顺序为《新人入职指南》（312）在前、《内容发布规范》（97）在后；「最多阅读」tab 高亮。<br>3. 请求携带 `sort=updated`，恢复默认排序（按 `updatedAt DESC`）。 | 手工 |
| DOC-TC-05 | P0 | 正向 | R-10；`docs.read` | 登录 `gqh`；位于 `/docs` | 1. 点击《新人入职指南》整行（或聚焦后按 Enter）。<br>2. 观察详情页头部、正文、右栏与反馈区。<br>3. 刷新页面一次。 | 1. 跳转 `/docs/<文档ID>`；请求 `GET /docs/<id>` 200。<br>2. 显示 eyebrow「知识库 · onboarding」、标题「新人入职指南」、状态「已发布」、作者「苏晚」、部门「人力资源部」、「全员可见」、「更新于 …」、「v1」、「313 次阅读」（本次访问 +1）；正文渲染标题「欢迎加入半岛」、段落与 3 项列表；反馈区文案「这篇文档对你有帮助吗？」及「有用 0」「没用 0」按钮；右栏「文档信息」含分类 `onboarding`、可见范围「全员可见」、作者「苏晚」、发布于日期、版本「v1 · 共 1 版」，以及「查看版本记录」「下载 Markdown」按钮。<br>3. 刷新后阅读数再 +1（后端未做 30 分钟去重，每次 GET 详情都会自增）。 | 手工 |
| DOC-TC-06 | P0 | 正向 | R-10；`docs.feedback.write` | 登录 `gqh`；打开任一已发布文档详情 | 1. 点击「有用」按钮。<br>2. 观察按钮与计数，再次点击「有用」。<br>3. 点击「没用」按钮。<br>4. 再点击「有用」。 | 1. 发送 `POST /docs/<id>/feedback`，请求体 `{ "helpful": true }`，返回 200 `{docId, helpful:true, helpfulCount, notHelpfulCount, myHelpful:true}`；Toast「谢谢你，我们会继续保持」；「有用」按钮高亮，计数 +1。<br>2. 同值重复提交仍为 200，计数不变（upsert，不重复累加）。<br>3. 请求体 `{ "helpful": false }`，返回 200；Toast「收到，我们会继续改进」；高亮切到「没用」，有用计数 -1、没用计数 +1。<br>4. 再次切回「有用」，计数随之切换。测试结束用 §2 SQL 清理该用户的 `doc_feedback` 记录。 | 手工 |
| DOC-TC-07 | P0 | 权限 | R-10；`docs.create`/`docs.update`/`docs.publish` | 分别登录 `gqh`（员工）、`sw`（审核员） | 1. 员工访问 `/docs`，查看页头按钮。<br>2. 员工直接访问 `/docs/new`。<br>3. 用员工 token 调用 `POST /api/v1/docs`，body `{"title":"[TEST] 越权文档","category":"hr","body":"x"}`。<br>4. 用员工 token 调用 `PATCH /api/v1/docs/<种子文档ID>`，body `{"title":"越权修改"}`。<br>5. 用员工 token 调用 `POST /api/v1/docs/<种子文档ID>/publish`。<br>6. 审核员重复步骤 1-2。 | 1. 员工无「写文档」按钮。<br>2. 前端路由守卫因缺少 `docs.create` 重定向到 `/home?forbidden=1`。<br>3. 返回 403 `{ code: "FORBIDDEN_ROLE", message: "没有访问权限" }`。<br>4. 返回 403 `FORBIDDEN_ROLE`。<br>5. 返回 403 `FORBIDDEN_ROLE`。<br>6. 审核员同样无按钮，访问 `/docs/new` 被重定向到 `/home?forbidden=1`。 | 手工 |
| DOC-TC-08 | P0 | 权限 | R-10；`docs.update` | 登录 `sw`（审核员，种子文档《新人入职指南》作者） | 1. 打开 `/docs`，点击《新人入职指南》进入详情。<br>2. 观察页头「编辑」按钮。<br>3. 点击「编辑」。<br>4. 用 `sw` token 调用 `PATCH /api/v1/docs/<该文档ID>`，body `{"summary":"测试"} `。 | 1. 详情正常展示；接口返回 `canEdit: true`（作者身份），页头出现「编辑」按钮，但无「发布」「归档」「删除」按钮。<br>2. 点击「编辑」后，路由 `/docs/<id>/edit` 的 meta 要求 `docs.update`，被守卫重定向到 `/home?forbidden=1`，无法进入编辑器。<br>3. 接口返回 403 `FORBIDDEN_ROLE`（Controller 要求 `docs.update`）。<br>**结论：作者身份的前端编辑入口与路由/接口权限不一致，见 §4 已知限制。** | 手工 |
| DOC-TC-09 | P0 | 正向 | R-10；`docs.create` | 登录 `admin`；位于 `/docs` | 1. 点击页头「写文档」，进入 `/docs/new`。<br>2. 标题输入 `[TEST] 报销补充说明`；分类输入 `finance`（或点击 chip `onboarding`）；摘要输入 `测试摘要`；正文输入 `## 适用范围\n\n本流程适用于全体员工。\n\n- 第一步\n- 第二步`。<br>3. 点击「保存草稿」。<br>4. 返回 `/docs` 列表查看。 | 1. 页面 eyebrow「知识库 · 新建」，标题「写一篇文档」，按钮「取消」「保存草稿」「发布」。<br>2. 字数提示随输入更新（标题 `x / 120`，正文 `x 字符`）。<br>3. 发送 `POST /docs`（201），请求体含 `{title, category, summary, body, visibility:"all", departmentIds:[]}`；Toast「草稿已保存」；跳转 `/docs/<新ID>`；详情显示状态「草稿」、右栏「尚未发布」、版本「v1 · 共 1 版」，按钮含「编辑」「发布」「归档」「删除」。<br>4. 列表不显示该草稿；分类计数不变（仅统计已发布且可见）。 | 手工 |
| DOC-TC-10 | P0 | 正向 | R-10；`docs.publish` | 已执行 DOC-TC-09，登录 `admin`；打开该草稿详情 | 1. 点击页头「发布」。<br>2. 返回 `/docs` 列表并刷新。<br>3. 再次调用 `POST /api/v1/docs/<新ID>/publish`（空 body）。 | 1. 发送 `POST /docs/<新ID>/publish`（200）；Toast「文档已发布」；状态变为「已发布」，「发布」按钮消失，「归档」保留；右栏「发布于」显示日期；版本仍为 `v1`。<br>2. 列表出现《[TEST] 报销补充说明》，分类 `finance` 计数 +1。<br>3. 返回 409 `{ code: "DOC_NOT_EDITABLE", message: "文档已发布" }`。 | 手工 |
| DOC-TC-11 | P0 | 正向 | R-10；`docs.update`/`docs.publish` | 已执行 DOC-TC-10，登录 `admin`；该文档为已发布 v1 | 1. 在详情页点击「编辑」，进入 `/docs/<id>/edit`。<br>2. 修改标题为 `[TEST] 报销补充说明（修订）`，正文追加 `补充：实习生按实际发生费用报销。`，点击「保存修改」。<br>3. 在详情页点击「版本」，观察版本记录。<br>4. 点击 v1 行右侧「回滚」。<br>5. 再次打开「版本」。 | 1. 编辑器加载原标题/分类/摘要/正文；状态 chip「已发布」，按钮为「取消」「保存修改」，无「发布」按钮。<br>2. 发送 `PATCH /docs/<id>`（200）；Toast「已保存修改」；跳回详情，标题/正文更新，版本变为 `v2`，右栏「v2 · 共 2 版」。<br>3. 弹窗标题「版本记录」，列出 v2（带「当前」标签）与 v1，各显示编辑人与相对时间；v1 右侧有「回滚」按钮。<br>4. 直接调用 `POST /docs/<id>/versions/1/rollback`（200）；Toast「已回滚到 v1」；弹窗关闭；详情标题/正文恢复为 v1 内容，版本变为 `v3`，右栏「v3 · 共 3 版」。<br>5. 版本列表为 v3（当前）、v2、v1。 | 手工 |
| DOC-TC-12 | P1 | 负向 | R-10；`docs.publish`/`docs.update` | 已执行 DOC-TC-11，登录 `admin`；该文档为已发布 v3 | 1. 点击「归档」，在弹窗中留空原因，点击「确认归档」。<br>2. 观察详情与按钮变化，并刷新 `/docs` 列表。<br>3. 登录 `gqh` 直接访问 `/docs/<id>`。<br>4. 用 `admin` token 调用 `PATCH /api/v1/docs/<id>`，body `{"title":"[TEST] 归档后修改"}`。<br>5. 回到 `admin` 详情页点击「发布」恢复。 | 1. 弹窗标题「归档文档」，说明「归档后文档不再出现在知识库列表中，但内容仍会保留。」，按钮「取消」「确认归档」；发送 `POST /docs/<id>/archive`，body `{"reason":null}` 或 `{}`（200）；Toast「文档已归档」；状态变「已归档」；「编辑」隐藏，「发布」出现，「归档」隐藏。<br>2. 列表不再显示该文档，分类计数相应减少。<br>3. 返回 404 `{ code: "DOC_NOT_FOUND", message: "文档不存在或无权访问" }`，页面显示错误卡片与「返回知识库」。<br>4. 返回 409 `{ code: "DOC_NOT_EDITABLE", message: "已归档的文档不能编辑" }`。<br>5. 发送 `POST /docs/<id>/publish`（200）；状态恢复「已发布」，版本仍为 v3（发布不自增版本），列表重新可见。 | 手工 |
| DOC-TC-13 | P0 | 权限 | R-10；`docs.read`/`docs.create`/`docs.publish` | 登录 `admin`；另登录 `xn`（研发中心）与 `gqh`（市场部） | 1. 用 `xn` 调 `GET /api/v1/auth/me`，记录 `user.dept.id`（研发中心部门 ID，记为 `DEPT_XN`）。<br>2. `admin` 在 `/docs/new` 填写标题 `[TEST] 研发规范`、分类 `it`、正文 `仅研发中心可见`；右侧可见范围选「指定部门」；在「其他部门 ID，逗号分隔」输入 `DEPT_XN` 并点击「添加」；点击「发布」。<br>3. 用 `xn` 访问 `/docs` 与详情。<br>4. 用 `gqh` 访问 `/docs` 与直接访问 `/docs/<id>`。 | 1. 获取部门 ID 成功。<br>2. 可见范围选项为「全员可见」「指定部门」「管理员可见」；选「指定部门」后出现本部门按钮与「其他部门 ID」输入框；添加后显示部门 ID 前 8 位 chip；发布成功，详情显示「指定部门可见」。<br>3. `xn` 列表可见《[TEST] 研发规范》，详情可正常打开。<br>4. `gqh` 列表不显示该文档；直接访问详情返回 404 `DOC_NOT_FOUND`，页面不泄露标题/摘要/计数；`GET /docs/<id>` 同样 404。 | 手工 |
| DOC-TC-14 | P1 | 边界 | R-10；`docs.create` | 登录 `admin`；位于 `/docs/new` | 1. 不填任何内容，直接点击「保存草稿」。<br>2. 标题填 `A`，分类填 `hr`，正文填空白，点击「保存草稿」。<br>3. 标题填 `[TEST] 校验`，正文填 `正文`，可见范围选「指定部门」但不选部门，点击「保存草稿」。<br>4. 点击「取消」。<br>5. 用 `admin` token 调用 `POST /api/v1/docs`，body `{"title":"A","category":"hr","body":"x"}`。 | 1. 显示字段错误：标题「标题需为 2—120 个字」、分类「请填写分类（1—40 个字）」、正文「正文不能为空」；未发请求。<br>2. 标题错误仍显示，正文错误「正文不能为空」。<br>3. 部门区显示「请至少选择一个部门」，未发请求。<br>4. 返回 `/docs`，不产生草稿。<br>5. 返回 422 `{ code: "VALIDATION_FAILED" }`（标题长度 2—120 校验）。 | 手工 |
| DOC-TC-15 | P1 | 负向 | R-10；`docs.read` | 登录 `gqh` | 1. 访问 `/docs/00000000-0000-0000-0000-000000000000`。<br>2. 点击「返回知识库」。<br>3. 用 `gqh` token 调用 `GET /api/v1/docs/00000000-0000-0000-0000-000000000000`。 | 1. 页面显示错误卡片，文案「文档不存在或已被删除」（后端 404 `DOC_NOT_FOUND`），按钮「重试」「返回知识库」；不展示任何文档标题。<br>2. 跳回 `/docs`。<br>3. 返回 404 `DOC_NOT_FOUND`。 | 手工 |
| DOC-TC-16 | P1 | 正向 | R-10；`docs.create` | 登录 `admin`；位于 `/docs/new` | 1. 正文输入 `# 大标题\n\n## 小节\n\n段落文字\n\n> 引用内容\n\n- 列表一\n- 列表二\n\n---`。<br>2. 点击正文区「预览」，再点击「编辑」。<br>3. 在分类为空时点击 chip `operation`；再点击 chip `onboarding`。<br>4. 依次点击可见范围「全员可见」「指定部门」「管理员可见」。 | 1. 正文输入框 placeholder「用 Markdown 书写：# 标题、## 小节、- 列表、> 引用……」，底部字符数实时更新。<br>2. 预览区渲染标题（h2）、段落、引用块、无序列表与分隔线；切回「编辑」保留原 Markdown 文本。<br>3. 分类为空时点击 `operation` 会填入 `operation`；已有值时点击另一个 chip 不会覆盖（`addCategory` 仅在为空时赋值）。<br>4. 选中卡片样式切换；选「指定部门」时展开部门选择，选回「全员可见」时提交 `departmentIds: []`。 | 手工 |
| DOC-TC-17 | P1 | 视觉 | R-10；`docs.read` | 登录 `gqh` | 1. 浏览器窗口设为 375×812，访问 `/docs`。<br>2. 打开任一文档详情，向下滚动。<br>3. 窗口设为 1000×800 再访问详情。 | 1. 列表无横向滚动条；分类 chips 自动换行；排序 tab 占满整行；文档行右侧阅读数/复制按钮隐藏（≤700px）；行内边距收窄。<br>2. 详情单列布局；右栏「文档信息」移到正文下方；标题/正文卡片内边距收窄；无横向滚动。<br>3. 1000px 宽度（>980px 断点）下详情为两列：`minmax(0,1fr) + 268px`，右栏 sticky；≤980px 才切换为单列、右栏下移且 `position: static`。 | 手工 |
| DOC-TC-18 | P1 | 接口 | R-10；`docs.read` | 登录 `gqh`；已清理 `[TEST]` 数据，库中仅 2 篇种子已发布文档 | 1. 调 `GET /api/v1/docs?limit=1`。<br>2. 取返回的 `nextCursor`，调 `GET /api/v1/docs?limit=1&cursor=<nextCursor>`。<br>3. 调 `GET /api/v1/docs?cursor=not-a-cursor`。<br>4. 调 `GET /api/v1/docs?limit=101`。 | 1. 返回 200，`items` 1 条，`nextCursor` 非空，`total: 2`。<br>2. 返回第 2 条，`nextCursor: null`。<br>3. 返回 422 `{ code: "VALIDATION_INVALID_CURSOR", message: "分页游标无效" }`。<br>4. 返回 422 `VALIDATION_FAILED`（limit 最大 100）。 | 手工 |
| DOC-TC-19 | P2 | 正向 | R-10；`docs.read` | 登录 `gqh`；打开《新人入职指南》详情 | 1. 点击页头「导出」。<br>2. 点击右栏「下载 Markdown」。 | 1. 调用 `GET /docs/<id>/export` 返回 200 JSON `{docId, title, format:"md", filename, contentType:"text/markdown; charset=utf-8", content:"# 新人入职指南\n\n...", exportedAt}`；浏览器下载 `新人入职指南.md`；Toast「已导出 Markdown」。<br>2. 同样下载 `.md` 文件并提示成功。 | 手工 |
| DOC-TC-20 | P2 | 正向/权限 | R-10；`docs.delete` | 登录 `admin`；准备一篇 `[TEST]` 草稿或已发布文档 | 1. 打开该文档详情，点击「删除」。<br>2. 点击弹窗「取消」。<br>3. 再次点击「删除」，确认弹窗中点击「删除」。<br>4. 用 `admin` token 再次调用 `DELETE /api/v1/docs/<id>`。<br>5. 用 `sw` token 调用 `DELETE /api/v1/docs/<种子文档ID>`。 | 1. 弹窗标题「删除文档」，说明「删除后无法恢复，确定要删除「<标题>」吗？」，按钮「取消」「删除」。<br>2. 弹窗关闭，文档未删除。<br>3. 发送 `DELETE /docs/<id>` 返回 204；Toast「文档已删除」；跳转 `/docs`；列表不再出现；访问 `/docs/<id>` 返回 404。<br>4. 再次 DELETE 仍返回 204（幂等，不存在/已删除不报错）。<br>5. 返回 403 `FORBIDDEN_ROLE`（仅 admin 具备 `docs.delete`）。 | 手工 |

## 4. 备注/已知限制

1. **实现范围与模块文档的差异（按实际代码验收）**：
   - 详情页**没有**模块文档描述的目录（TOC）、相关文档、「去提问/提交纠错」入口、版本快照查看页；正文只支持 Markdown 子集（标题/段落/列表/引用/分隔线/图片/HTML hr），由 `RichBody` 渲染。
   - 反馈只有布尔值「有用/没用」，**不支持取消反馈（`null`）**；再次点击同一按钮会提交同值（后端 upsert，不重复计数），点击另一按钮会改选。模块文档中的 `unhelpful` 队列未实现。
   - 版本列表接口 `GET /docs/:id/versions` 与版本详情 `GET /docs/:id/versions/:version` 在 Controller 上只要求 `docs.read`（模块文档写的是 `docs.update`）；普通员工可打开「版本记录」弹窗，但没有「回滚」按钮。回滚只恢复标题与正文，不恢复摘要/分类/可见范围。
   - 发布不增加版本号；新建草稿即 `version=1` 并写入一条 `doc_versions`，每次 `PATCH` 版本 +1，回滚再 +1。
   - 分类是自由文本（DTO 只校验 1—40 字符），并非固定六个字典；列表分类 chips 直接显示分类原值（种子为 `onboarding`、`operation`），不是中文标签。分类计数只统计当前用户可见的已发布文档。
   - 列表搜索 `q` 只匹配标题与摘要，不匹配标签；`scope=department` 参数被 DTO 接受但 Service 未做额外过滤。
   - 详情阅读数每次 `GET /docs/:id` 都 +1，没有模块文档所述的 30 分钟按用户去重。
   - 列表行时间使用 `createdAt`（`relativeTime(doc.createdAt)`），详情头部使用 `updatedAt`。
   - 归档不校验当前状态（草稿也可被归档）；已归档文档仅作者与具备 `docs.update`/`docs.publish` 的用户可见，其他人 404。
   - 前端未实现 `/docs/manage` 管理列表页，也未实现导入（`POST /docs/import` 仅接口可用）与 PDF 导出（导出固定返回 Markdown JSON）。
2. **权限不一致**：种子文档《新人入职指南》的作者是审核员 `sw`，`GET /docs/:id` 返回 `canEdit: true`，详情页会显示「编辑」按钮；但 `/docs/:id/edit` 路由要求 `docs.update`、`PATCH /docs/:id` 也要求 `docs.update`，`sw` 均不具备，点击后会被路由守卫重定向到 `/home?forbidden=1`，接口返回 403。建议后续统一「作者可编辑」与权限码口径。
3. **测试清理**：文档删除为软删除（`deleted_at`），使用 UI/接口删除后仍会保留在库中；批量回归后建议执行 §2 的 SQL 清理 `[TEST]` 数据。反馈记录没有删除接口，也需用 SQL 清理。
4. **执行记录**：一条用例失败时记录环境、账号、实际 URL/请求与响应体、截图，并注明是否命中上述已知限制。
