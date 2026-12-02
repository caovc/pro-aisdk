# 首批 Blocks 的公开预览对照

以 `docs/visual-review.json` 的主参考映射为准。用 Chromium 查看六个已部署的 GitHub Pages 路由和五个对应的公开缩略图。`structured-output` 仅有相邻参考，作为本站的原创解析器演示单独记录。桌面取样为 1440 × 1000，移动端复测为 390 × 844。公开图片用于检查，在此目录中仅保存源链接。[对照发布基线](https://caovc.github.io/pro-aisdk/)

| 本站路由 | 公开预览与发布基线差异 | 本轮实现及复测操作 | 仍需验收 |
| --- | --- | --- | --- |
| `#stream-chat` | 公开预览是大面积空会话区、居中提示和底部独立输入区。发布版把初始说明、建议按钮和输入区挤在同一小卡片中。 | 拆分可滚动会话区及底部输入区，建议按钮聚焦输入，Ctrl/⌘+Enter 发送。停止后续写保留已有文本，重试从头生成，检索开关能展开本地来源。点击“Draft a field update”，发送后依次停止、续写、重试。 | 已接入 SDK 流、工具事件和可选 Gateway HTTP 服务。仍需真实提供方凭证及外部检索验收。 [公开卡片](https://www.aisdkagents.com/patterns/ai-elements-chat) |
| `#retrieval-notebook` | 公开预览把来源入口放在回答上方，底部是建议查询和输入框。发布版默认打开全部来源列表，只展示一次查询与选中证据。 | 来源入口折叠于回答顶部，正文引用可直接展开并选中证据，建议查询和输入区独立。可重访之前的问题。依次打开编号引用、提交建议问题，再展开“Earlier questions”。 | 学习型向量检索、自由生成及线上托管账户服务。本地 Commonroom 可跨会话恢复。 [公开卡片](https://www.aisdkagents.com/patterns/ai-elements-sources-chat) |
| `#approval-queue` | 公开预览把普通请求、高风险、计时和历史记录分为独立场景，展示可展开参数与决定按钮。发布版仅用结果状态页签和可选计时器。 | 加入四个场景入口，高风险的本地归档需要显式确认，计时场景自动开启 15 秒。请求、参数与记录在独立视觉区。可拒绝并填写理由，再打开“High impact”验证批准门槛，最后点击“Timed”等待过期并检查“Records”。 | 设备与 Commonroom 的读写权限、待决、持久审计和幂等执行均可验证。静态站以设备记录演示，线上共享审批需要部署工作区服务。 [公开卡片](https://www.aisdkagents.com/ai-components/tool-call-approval) |
| `#branch-history` | 公开预览在对话旁展示编号和父子版本树。发布版把所有分支平铺在同一排，历史树默认折叠。 | 回复与展开的编号版本树并列。保留前后导航、从当前回复派生子分支，增加回到父回复和为当前层生成并列回复。打开第二条回复，创建子分支，回到父级后重新生成，再从树上检查子分支。 | 实时模型生成、线上托管和实时合并。本地 Commonroom 服务提供版本同步。 [公开卡片](https://www.aisdkagents.com/ai-components/message-branches) |
| `#structured-output` | 无直接公开映射。相邻预览使用记录卡片；发布版只有表单，提交后才在下方显示单条输出。 | 保持原创的三字段解析和校验，桌面分栏展示输入与结果，明确列出字段需求。可查看结果卡、展开 JSON 并复制。分别提交默认记录和无效优先级，再重置样例。 | 可配置多记录已实现；嵌套 schema 与模型 token 的增量校验仍待接入。 [相邻例子](https://www.aisdkagents.com/patterns/basics-generate-object-openai) |
| `#workflow-run` | 公开预览有横向主链、分叉修订节点和缩放。发布版显示三个平铺阶段，修订只在运行时插入。 | 增加可横向滚动的工作流图、可见的条件修订分支、缩放和阶段检查。保留开始、取消、重跑和交接总结。勾选缺少细节，运行并查看质量门和修订输出，再重跑并取消。 | 本标签检查点、按输入计算的阶段结果已实现；后台持久执行、外部评估和任意图编辑仍待接入。 [公开卡片](https://www.aisdkagents.com/patterns/wdk-workflows-sequential-worfklow) |

## 复测命令

```sh
node --test src/blocks/approval-model.test.ts
CHROMIUM_PATH=/usr/bin/chromium node src/blocks/browser-check.mjs
```

`SMOKE_SITE_URL` 指向已构建的站点时可复测生产产物。设置 `BLOCK_CAPTURE_DIR` 可保存六个初始状态与工作流完成图。截图前确认当前树的版本和目标站点一致。

## 本轮追加复核

- `retrieval-notebook` 以两段带引用的回答和底部输入区呈现。点击编号会展开原文，并高亮该段对应的证据。追问可沿用上一问的资料范围，刷新当前浏览器标签保留问题、上下文与检索历史。可从建议里选择现场走访，再问 “Who handles that?” 检查引用。排序使用本地用词匹配，回答来自原始段落。
- `branch-history` 把版本树改为提示下方可收起的浮动面板，Escape 可收起并把焦点还给入口。先派生回复，再点 **Ask a follow-up** 新建对话轮次；回到准确的父版本后，仅能看到挂在该版本下的后续问题。刷新当前标签保留消息、版本和当前位置。

同一浏览器用例覆盖以上两条完整操作链和 390px 页面。默认记录保存在当前浏览器标签。账户同步及可携带的记录文件见下文。

## ReUI 与设备端工作流复核

六个入口都从共享 ReUI 的 `Card` 和 `Button` 组合，文本输入使用 `Input`、`Textarea`，审批和工作流的状态使用 `Badge`。生产画面沿用各入口的布局。浏览器检查同时遍历六个入口的卡片与按钮，验证真实的组件标记、键盘提交和 390px 布局。

| 入口 | 对照及实现 | 复验与剩余范围 |
| --- | --- | --- |
| [审批](https://caovc.github.io/pro-aisdk/#approval-queue) | 公开画面在场景选择和用户消息下直接显示审批卡，结果筛选现收在记录视图。同意保存会创建一篇设备草稿，高影响操作会归档示例文档。IndexedDB 将决定及文档更改放入同一个事务，以请求键避免重放产生额外文档。同一浏览器的其他标签也可读取记录。 | 依次拒绝、批准归档、等待超时、保存自定义草稿，在另一标签重开记录检查文档及决定。设备版草稿编辑留在本标签。Shared approvals 接入账户鉴权、共享库待决和跨设备审计，执行对象为本站自有示例文档。[公开预览](https://www.aisdkagents.com/ai-components/tool-call-approval) |
| [工作流](https://caovc.github.io/pro-aisdk/#workflow-run) | 对照公开画布上方的条件节点和下方主链，扩大点阵画布、绘制回路线、合并缩放及锁定控件。输入支持多行“工作区、负责人、任务”。阶段输出根据实际内容显示组数、缺失负责人及交接清单。 | 输入两个工作区并留空一个负责人，检查补签后的姓名和另一个原负责人。取消、刷新、从检查点继续，窄屏滚动到末节点并打开详情。断开期间保留本标签的最后检查点。任意拓扑、后台计算及跨设备工作流仍待接入。[公开预览](https://www.aisdkagents.com/patterns/wdk-workflows-sequential-worfklow) |
| [结构化输出](https://caovc.github.io/pro-aisdk/#structured-output) | 该原创解析器仅有相邻公开参考。字段可配置为文本、有限数值、布尔值和枚举。每个输入块生成一条类型化记录，多条输入导出 JSON 数组。首次提取后对继续编辑的内容实时重新验证。 | 验证数字 0 和布尔值 false 的 JSON 类型；输入错误在具体记录、字段定位，错误批次整体不能复制。模型生成 JSON token 的增量处理与嵌套字段仍待接入。[相邻示例](https://www.aisdkagents.com/patterns/basics-generate-object-openai) |

运行 `node --test src/blocks/*.test.ts` 验证审批、分组、Schema 和批量解析。按上面的 Chromium 命令复测六个入口可重现页面操作。

### 流式聊天的传输与工具

在 Chromium 侧并排查看公开卡片和本站首屏，按居中的提示、三枚小型符号、窄列建议及底部输入框调整了结构；本站三枚符号和文字均独立绘制。建议可以直接聚焦输入框，发送键支持 Ctrl/⌘+Enter。[公开参考](https://www.aisdkagents.com/patterns/ai-elements-chat)

`stream-chat` 的浏览器模式现在实际执行 AI SDK `streamText`，通过 SDK 的工具注册和事件读取保存本地 notebook 的搜索结果，按传入的文字增量更新回复。点击停止会中止请求，续写按已接收的文字位置接回，重试会重新生成。当选用本地 Gateway 时，页面通过 `DefaultChatTransport` 向已有的 `/api/chat` 发送对话及中断上下文。请在本地 API 配置模型后，于 **Model connection** 切换服务。服务器上的密钥由服务端读取。

生产构建的 Chromium 用例执行了中断、续写、重试、引用展开，然后启动实际 HTTP 服务、注入测试模型，检查服务端收到的历史、成功回复、503 失败反馈和重试恢复。GitHub Pages 仍使用浏览器本地确定性模型、三份示例资料。待验证项为真实提供方凭证下的端到端效果、外部检索和托管 API。

### 对话分支与检索记录的账户同步

`branch-history` 和 `retrieval-notebook` 在原有会话区下方提供 **Save or transfer notebook**。静态 Pages 可导出和导入带类型标识的 JSON，文件包含选中版本、父子关系或问题与来源。导入前验证引用和类型。加载另一份记录后可以 **Undo load** 恢复替换前的本标签内容。

运行已有 Commonroom 账户服务和前端后，在面板点击 **Connect account**，使用现有账户或邀请码登录。两类记录按账户分开保存到 SQLite，写入同时匹配当前修订号。另一浏览器先保存时会返回冲突，保留本地编辑，可先下载本地副本再载入新版。账户服务的启动配置和邀请方式见[模板运行说明](../templates/README.md)。

`node --test server/account-notebooks.test.mjs` 验证单账户修订、账户隔离、无效资料引用和过期保存。`src/blocks/browser-check.mjs` 还启动真实 SQLite/HTTP 服务，通过 1280px 和 390px 的独立 Chromium 上下文检查保存、冲突、导出、载入、撤销、检索来源恢复和错误类型导入。线上 Pages 的账户服务部署、实时协同合并、基于嵌入的检索和真实模型分支生成仍待接入。


## 工具确认与共享审批

公开目录的 `ai-elements-confirmation`、`ai-human-in-the-loop`、`ai-chat-agent-tool-approval`、`tool-call-approval` 和 `edit-before-run` 共用本站的 `#approval-queue`。此次通过 Chromium 查看 Confirmation 的公开图片，观察到居中图标、简短的操作说明和单个启动按钮。本站的 **Confirmation** 场景复现这个初始状态。点击 **Request sample archive** 可检查参数并决定是否归档示例。其他场景继续展示原有审批卡、计时和设备记录。[公开参考](https://www.aisdkagents.com/patterns/ai-elements-confirmation)

运行 Commonroom 后展开 **Shared approvals**。库拥有者和编辑者可以发起请求并批准或拒绝，自有文档保存与示例归档是实际执行的两个工具。读者可以查看回执与文档。拒绝必须填写理由。可选的 15 秒期限由服务端判定。重新打开面板、刷新页面或使用 **Refresh requests** 都会读取同一份 SQLite 记录。未加入库的用户无法读取其中的审批或提交决定。静态 Pages 保留 IndexedDB 设备演示。

共享请求按库和请求键唯一。首次接受会在一个 SQLite 事务中写入文档与审核回执。相同决定的重试返回原回执；相反的决定会收到冲突，刷新后可以看到第一个审核者、决定时间和原因。审计仅涵盖工作区内的文档操作，第三方工具与生产工作区托管未验收。

```sh
node --test server/tool-confirmations.test.mjs
CHROMIUM_PATH=/usr/bin/chromium node src/blocks/browser-check.mjs
```

单位与服务测试覆盖事务中途失败回滚、重复保存、成员角色、逾期、归档确认和数据库关闭重开。浏览器验收在拥有者的两个标签与 390px 的独立编辑者会话中同时批准同一请求，检查数据库内只有一个文档与一个有效决定。第四个已打开标签尝试相反决定后收到冲突。第二个请求由编辑者拒绝，拥有者刷新后可读原因和署名。独立的第三个账户无法访问该库。[本地浏览器截图](../../docs/qa/confirmation-review.webp)
