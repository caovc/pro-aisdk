# 公开目录覆盖与交接

已有条目也按 ReUI 重做并单独复验。逐路由追踪见[全量 ReUI 迁移台账](REUI-MIGRATION.md)。

2026-12-02（北京时间）采集。逐项清单包含 391 个不同的公开详情 URL。每条记录有参考名称、目录、访问标识、实现状态和本站演示 ID。可以在项目文档站地址后添加 `#<localId>` 打开对应演示。[逐项台账](inventory.json)

| 目录 | 可见条目 | 访问标识的证据 |
| --- | ---: | --- |
| Blocks | 154 | 目录的逐项文字标出 124 个 Pro、30 个 Free。[公开目录](https://www.aisdkagents.com/patterns) |
| Components | 233 | 免费筛选器显示 4 个，分别为 Starter prompts、Markdown、Chat thread、Tool call card。另 229 个登记为 `outside-free-filter`。不同详情页可能有不同的授权套餐。[公开目录](https://www.aisdkagents.com/ai-components) |
| Templates | 4 | 公开页面说明四项均属于 Premium 套餐。Multi Tenant Better Auth Chat 的详情页另外显示单独购买选项；其余三项的单独购买资格待核实。[公开目录](https://www.aisdkagents.com/templates) |

## 比对范围

使用 Chromium 在 1400 × 920 视口检查公开的组件目录、工具批准详情、计划 block 详情、模板目录及模板详情。浏览器直接导航遇到证书信任问题，同域公开资源改由启用 TLS 校验的 curl 获取，再交给 Playwright 渲染。组件目录展示分类筛选、预览和详情入口；批准详情页提供分组导航、预览与代码切换以及授权入口。模板目录展示用途、界面预览和详情入口。部分嵌入内容只显示载入区域，未据此推断具体动态行为。登记所有链接所用的目录快照与实际观察交互的详情样本有不同的覆盖范围。[批准组件](https://www.aisdkagents.com/ai-components/tool-call-approval) · [计划 block](https://www.aisdkagents.com/patterns/ai-elements-plan)

Fieldwork 的付费功能对应项使用原创排版、文案、示例数据与交互实现。免费源码示例单独标明来源和许可证。多数演示在浏览器内处理确定性数据，Gateway chat 提供可选的本地服务端模型入口。

本次另外用 Chromium 在同一视口渲染了组件目录中公开展示的 Prompt input、Tool call approval 和 Context window 卡片，检查了缩略图本身的内容。可以直接观察到输入框内部的附加操作、批准请求与上一条对话的关系，以及上下文预算按来源展开的交互入口。单张截图只能证实某一状态。此轮还抽查了六个公开详情，包括运行回执、文件导入、文字修订、成员列表、SDK 停止条件和人工审批计划。详情预览的载入占位没有用于判定相似度。本站画面与取样方法见[视觉比对记录](qa/README.md)。[组件目录](https://www.aisdkagents.com/ai-components) · [运行回执](https://www.aisdkagents.com/ai-components/run-receipt) · [文件导入](https://www.aisdkagents.com/ai-components/file-import) · [文字修订](https://www.aisdkagents.com/ai-components/prose-diff)

对所有已登记的 157 个本地 block 和 233 个本地组件都做了浏览器画面复核。逐路由清单区分原创示例、带 MIT 包下载的独立演示、直接运行的授权组件和可选的服务端模型连接，并说明公开缩略图及实际详情预览能验证的范围。[全量视觉复核](VISUAL-REVIEW.md) · [机器可读的 390 项记录](visual-review.json) · [七个模板的独立复核](visual/families/templates.md)

早期的 51 个 Block 有独立的逐项交接。可按历史提交查找首发演示、后续决策引擎和从源码指南升级的免费预览。[早期 Block 清单](EARLY-BLOCKS.md) · [每项一页的本站历史与当前画面](https://caovc.github.io/pro-aisdk/qa/early-blocks.pdf)

## 当前映射

| 公开目录 | 部分实现 | 仅有源码 | 待实现 | 已逐项验收 |
| --- | ---: | ---: | ---: | ---: |
| Blocks | 143 | 0 | 0 | 11 |
| Components | 229 | 0 | 0 | 4 |
| Templates | 4 | 0 | 0 | 0 |

在 391 项公开参考中，15 项已完成登记范围的验收，376 项仍为部分实现。通过验收的包括 4 项 MIT 组件、3 个免费聊天 Block、6 个免费 Basics Block 与 2 个独立实现的浏览器导出工具。后两项分别实测 Markdown 的六种输出，以及 XLS/XLSX 的多表预览、CSV 编码和 ZIP 下载。[导出工具验收](../src/agent-utilities/exports.browser.mjs)六个 Basics 下载包均已在独立 Next.js 宿主用受控模型验证文本或对象响应，其中两项验证了增量流输出。[六个下载包的验收范围](visual/free-basics-packages.md)

四个组件提供五份注册包（提示组件有横、竖两版）；三种聊天 Block 还单独实测了附件、输入工具、历史切换及可选 Gateway。包内容、许可摘要与双视口行为可复跑。[三个聊天 Block](visual/free-chat.md) · [四项验收记录](visual/families/licensed.md) · [固定版本的浏览器验收](https://github.com/caovc/pro-aisdk/blob/01fba2b/src/free/licensed.browser.mjs)

按明确的 Pro 标记、免费筛选以外的组件及套餐模板合计 357 项，对应的 124 个 block、229 个组件和 4 个模板均能定位到本地演示。34 个免费条目均有带许可的源码入口，30 个免费 block 均提供独立的互动演示，四个免费组件也在本站运行。各个注册包仍能另外下载，真实提供商和宿主运行可依逐项缺口验收。

本地演示数量与参考条目映射是两种计数。例如工具批准和编辑参数会共享同一个审批演示，四个模板也各自缺少生产后端能力。每个部分实现条目的 `remaining` 字段记录了可继续开发的具体差距。用 `python scripts/read-reference-scope.py <localId>` 可以读取映射到该入口的每条公开详情说明。公开页面描述的是参照功能，本站的验证证据由浏览器或服务测试给出。Blocks 和 Components 的 `section` 字段可用来按公开子分类分配任务。

本轮登记 397 个本地入口（157 个 Blocks、233 个 Components、7 个 Templates）。Chromium 逐项确认 397 个 hash 地址的导航选中状态，再切换 Usage 与 Preview，未捕获页面异常。新增 218 个入口均完成桌面与 390 像素宽度浏览器截图，开发者逐个验证模块清单中的核心操作和反馈。393 个不同的入口被逐项台账引用；另有 4 个原创通用示例（`structured-output`、`document-extract`、`research-notebook`、`editorial-studio`）尚未指派一一对应的参考条目。该检查覆盖目录导航与视图切换；服务端、模型和外部服务的验收需单列。可复跑的浏览器检查见[项目测试](../tests/browser.mjs)，本项目的截图见[视觉记录](qa/README.md)。

同一视口对照了公开审批详情与本地 `#approval-queue`。两者都提供从目录进入详情和切换示例内容的操作；本站将提议参数、可编辑字段、批准与拒绝按钮放在同一份草稿上。对照模板目录与本地 `#supply-shop` 时，本站直接提供原创商品清单、活动筛选和估价工具。参考页的销售图、产品截图和购买操作均未用于本站。远端详情页展示的功能介绍不能作为本地行为的验收证据。

### 发布批次与验收路径

前一轮发布有 109 个本站入口、76 条部分映射。该批增加 45 个面向付费参考功能的独立入口。其后 30 个免费 block 获得独立运行界面，又补充了 25 个付费目录对应项，涵盖图像、会话与屏幕、计费、对话与工作流。8 个新模块的 42 项单元测试均已通过；复现方法是在仓库根目录运行 `npm test`。实际运行的浏览器内模型、记录和订阅场景均由本地数据驱动，公开站点无需提供客户或付款信息。

| 模块 | 新增入口 | 可以复核的行为 | 仍需验证 |
| --- | ---: | --- | --- |
| [计划与人工参与](../src/planning/README.md) | 6 | 任务依赖、负责人、队列与人工决定使用 IndexedDB；刷新后继续执行，同时审批会去重。 | 远程代理执行、后台工作队列与跨设备协同。 |
| [SDK 代理控制](../src/agent-controls/README.md) | 6 | `ToolLoopAgent` 在真实 SDK 循环中应用停止条件、保留配对的工具调用和结果，并拒绝无效的结构化输出。 | 远端模型的非确定性结果、真实客户上下文和授权。 |
| [SDK 工具生命周期](../src/tool-lifecycle/README.md) | 4 | 验证输入片段回调顺序、初步与最终结果，修正允许的参数并拒绝不可修复的调用。 | 远端分块、持久任务和真实工具服务。 |
| [表格导入与派生列](../src/imports/README.md) | 6 | 可切换 XLSX 工作表、修复文件编码、重试 HTTPS 源；保存联系人、去重并恢复派生列任务。 | 多用户导入、大批量后台任务以及付费模型输出质量。 |
| [成员与权限](../src/workspace-members/README.md) | 6 | 保护最后一位所有者，验证受邀账号及邀请有效性；自托管账号可授权共享、审批角色并撤销。 | 真实企业目录、SSO、邮件投递与外部审计导出。 |
| [写作工具](../src/writing/README.md) | 6 | 服务端版本检查、账户隔离、选区写作及通过 HTTP Gateway 的模型改写均有浏览器回归。 | 多人同时编辑、完整富文本和真实提供商质量。 |
| [运行诊断](../tests/recordings.mjs) | 5 | 导入 SDK 用量、导出分类收据、跨页查看真实 GET 与追踪记录；本地服务返回 429 后按响应头等候并重试。 | 真实付费费率、分布式链路与线上生产配额。 |
| [订阅周期](../src/subscriptions) | 6 | 跨标签共享订阅及席位、试用和 UTC 生效周期；并发升级只记一次，降级限制真实可运行的代理和剩余额度。 | 真实订阅生命周期、交易凭据、服务器通知和账单对账。 |

本批还新增 218 个付费参考对应入口。各子模块逐条记录采用的公开缩略图、可复验的本地操作、已知差距，以及需要单独接入的外部服务。

| 模块与逐项记录 | 新增入口 |
| --- | ---: |
| [计费治理、API、审批与收件箱](../src/admin-patterns/README.md) | 36 |
| [代理模式与工具](../src/agent-utilities/README.md) | 37 |
| [代理配置、触发器、部署、评估与进度](../src/agent-workspace/README.md) | 36 |
| [实际业务样例](../src/applied-patterns/README.md) | 18 |
| [文件、图表和交互产物](../src/artifact-patterns/README.md) | 21 |
| [输入与内容呈现](../src/display-patterns/README.md) | 28 |
| [多媒体组件](../src/media-patterns/README.md) | 4 |
| [工作区、协作与账号](../src/workspace-patterns/README.md) | 38 |

另有 16 个已有入口再次进行逐图和操作复核，包括两张地图、图形工作流、PDF、分支会话与两个模板。每一行记录改动前的画面、已验证的新操作和剩余差距。[本轮逐项复核](visual/maps-graphs-workspaces.md)

## 状态定义

- `source-only` 表示可查阅或下载获许可的源文件，实际宿主运行与功能验收仍待完成。
- `open` 表示尚无可指认的功能实现，`localIds` 为空。
- `partial` 表示已有指定的独立示例覆盖部分公开行为，`remaining` 记录有待实现或验证的差距。一个示例可以支持不同的参考功能。
- `verified` 表示该公开组件已通过其登记范围内的验收。每条记录的 `acceptance` 字段给出范围、提交、可运行测试与文档，说明输入、关键操作、可观察结果和运行位置。仅页面可打开或 UI 外形相近不足以完成验收。

公开目录的全部条目均可追溯到本地演示。可在演示站 **Coverage** 按分类和状态查找项目，再查看其具体缺口。

## 后续开发顺序

1. 先筛选 `status == "partial"` 的条目，按 `localIds` 查看现有实现和 `remaining`，为缺少的行为补充可自动执行的验证。优先解决对话取消、工具批准边界和工作区隔离。
2. 按功能依赖把待实现或待深化的同类条目放在一起。例如将检索、知识摄取和结果引用拆开验收；将工具操作的建议、审批、执行和审计分别记录。每个示例应可从目录进入，并能展示失败、空数据和重新操作。
3. 接入模型、数据库、后台任务、密钥或外部服务时，保留本地交互演示并提供明确的服务端入口；单独验证用户身份、权限、持久性和错误处理。静态演示站不能承担这些后端职责。
4. 更新本台账时，重新检查三个公开目录的条目总数与每项 URL，保留变更历史。区分单卖、明确的免费标记与套餐推断。将凭证、付费源码、第三方截图及素材留在交付物之外。

### 可独立认领的待办

| 范围 | 参考 slug | 下一轮可验证的交付物 |
| --- | --- | --- |
| 服务端工具审批 | `ai-elements-confirmation` | 自有工具已验证并发批准只产生一个结果、失败回滚、拒绝原因及跨会话恢复。下一步验证第三方工具适配和托管部署。 |
| 文档检索 | `local-rag-ingest`、`local-rag-chat` | PDF、Excel 和 Markdown 均已验证定位引用、账号快照异机恢复及索引重建。后续验证托管向量库、学习型嵌入与逐文档权限。 |
| 模型路由 | `ai-agents-routing` | 输入两类意图和边界样例。显示所选处理器，并验证处理器失败或无匹配意图时的处理。 |
| 工作流恢复 | `wdk-workflows-sequential-worfklow` | 自托管队列已实测进程重启、跨浏览器恢复和取消、事务失败重试去重。后续验证托管 WDK 及第三方工具的外部执行语义。 |
| 文档产物 | `agent-docx-artifact` | 已有多语 DOCX、表格、图片和两页独立阅读器实测；下一步验证用户模板与页眉页脚。 |
| 组织工作区 | `better-auth-postgres` | 在已有自托管账号权限上验证邮件确认或 SSO；需配置独立测试租户和回调地址。 |

运行估价支持导入 AI SDK 用量、已报告价格与预算，以选定行数计算范围并保存可撤回的本地预留。[估价验收](../src/observability/ESTIMATES.md)

同一条目可分阶段完成 UI、行为、服务端适配和验收；提交记录应写明本次交付的是哪一步。

## 上游免费源码许可

截至本次核验，服务条款中的“Free and open source items”一节明确将标有 Free 的 patterns 和 AI Components 的免费核心按 MIT 许可发布。公开目录中已识别 30 个免费 block 和 4 个免费组件。复制或改编实质性部分时，应随代码保留上游的 `Copyright (c) aisdkagents.com` 和完整 MIT 许可文本，并在项目内记录来源 URL、获取版本或日期以及对应文件。成品截图、其他商标和整个站点的展示素材需要分别核实权利。[服务条款](https://www.aisdkagents.com/terms)

付费条目有独立许可，条款限制其源码或衍生组件库再分发。文档同时说明免费方案不包含模板。已引入的免费组件源码包含具体注册表 URL、获取日期、SHA-256 和原始许可，可据此复核来源。后续 agent 应为新增的免费代码补记同样的信息。[服务条款](https://www.aisdkagents.com/terms) · [免费与付费功能说明](https://www.aisdkagents.com/docs/free-vs-pro) · [免费 block 来源](../src/free-blocks/items.json) · [组件来源](../public/free/sources.json) · [随附 MIT 许可](../public/free/LICENSE.txt)

Pages 的构建产物包含提交号和生成该产物的 Actions 运行。部署后可与台账提交核对。[线上构建版本](https://caovc.github.io/pro-aisdk/site-revision.json)
