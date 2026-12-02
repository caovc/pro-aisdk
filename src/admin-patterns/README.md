# Administrative, API and agent previews

On 2026-12-02 Chromium opened the 36 public detail pages, rendered their public light thumbnails, and exercised the named routes below. The public evidence is the visible thumbnail and the displayed product description. Gated implementation, server behavior and private content were outside the comparison. Local copy, fixtures, controls and code are independently authored. The three usage reports share an importable ledger and seat roster in this browser’s local storage. The remaining routes demonstrate their workflows with local records.

## Usage and billing

| Local ID and public reference | Visible reference anatomy | Local check and remaining work |
| --- | --- | --- |
| [budget-alerts](https://www.aisdkagents.com/ai-components/budget-alerts) | A spend total and a threshold track sit above alert recipients and cap actions. | 可调单个阈值、通知对象与继续/减速/停止。仍需同一轨道上的多个可拖动预警标记，并按实际 AI SDK 使用记录更新支出和跨线判断。 |
| [spend-limits](https://www.aisdkagents.com/ai-components/spend-limits) | Capped owners appear as rows with amounts, progress and a folded lower-usage group. | 可更改示例上限，按接近或超额筛选并展开其余对象。待将成员、团队和密钥归因到 AI SDK 用量，并提供路由调用时可执行的限额判断。 |
| [plan-compare](https://www.aisdkagents.com/ai-components/plan-compare) | Two plan estimates sit side by side beneath a savings headline and above a break-even estimate. | 已有两套价格、节省额及交叉点的示例计算。公开说明要求按上月真实使用量计价；待从 AI SDK 用量汇总区间，并随方案价格重新求交叉点。 |
| [payment-method](https://www.aisdkagents.com/ai-components/payment-method) | A state switch precedes a plain-language charge warning, method row, billing email and update action. | 有账单邮箱、拒付和临近到期提示，更换后可重试示例账单。待从 Stripe PaymentMethod、扣款日期及拒付码区分银行卡、银行账户、已过期等情况，更新动作对接 Billing Portal。 |
| [credit-top-up](https://www.aisdkagents.com/ai-components/credit-top-up) | Remaining balance, days of usage, refill amounts and an automatic reload switch share one card. | 余额、预设与自定义充值、低于阈值自动补充均可试用。待在每个金额上显示可延长的使用时间，并从 AI SDK 用量日志计算余额消耗速度。 |
| [top-spenders](https://www.aisdkagents.com/ai-components/top-spenders) | A dimension switch leads into a concentration headline and ranked rows with amounts and shares. | 已按实际导入的 AI SDK 用量、费率或回执成本计算两个相邻七日窗口，支持成员/密钥/模型排名、份额、集中度、最大增长和余项折叠。公开说明内无已知演示交互缺口。 |
| [seat-usage](https://www.aisdkagents.com/ai-components/seat-usage) | Seat marks, idle-member selection and a removal action explain potential savings. | 已按席位名册与导入的 AI SDK 使用记录计算最后活动、闲置天数及未分配席位，逐席显示并支持勾选、确认移除及刷新回读。演示中的移除更新浏览器名册。 |
| [cost-anomaly](https://www.aisdkagents.com/ai-components/cost-anomaly) | A daily bar chart highlights a spike and names the contributing feature, key or user. | 已从导入的 AI SDK 用量日志生成七日支出轨迹、常态中位数及异常日期，可按功能、密钥或成员追溯峰值贡献并确认。公开说明内无已知演示交互缺口。 |


### Importing AI SDK usage

Open **Usage log** on Top spenders, Seat usage or Cost anomaly to download a working example or import your own JSON. The three pages read the same saved ledger. Each event has an ISO date or timestamp with zone, a member, an API key label, a feature, and the SDK result’s `response.modelId` and `usage` token counts. The key label is a display name. A reported `providerMetadata.gateway.cost` or `totalCost` supplies its dollar value. Otherwise the importer uses the model’s input and output rates per million tokens. The roster, paid seat count and `asOf` date are required. A rejected file leaves the previous ledger in place.

The ranking compares the seven UTC dates through `asOf` with the preceding seven. The seat report uses the last recorded activity through that date, including explicit “no usage recorded” rows for assigned members. Confirmation updates the saved roster and paid count. The anomaly report compares the peak day with the seven-day median and attributes the increase to each contributor relative to its average over the other six days. Import an empty event list to exercise the zero-usage state. Prices, time windows and source data in the bundled example are illustrative.

## Governance and identity

| Local ID and public reference | Visible reference anatomy | Local check and remaining work |
| --- | --- | --- |
| [data-retention](https://www.aisdkagents.com/ai-components/data-retention) | A next-cleanup total precedes data classes, retention periods and an export. | 可按类别拟定保留期、预览下次清理及导出到期清单。目前按示例记录年龄计算，待接收 AI SDK 消息时间戳并为清理任务返回到期消息。 |
| [model-access](https://www.aisdkagents.com/ai-components/model-access) | The selected default appears above a priced list of model toggles. | 有模型价格、准入开关、默认模型与最后一个可用模型保护。待使用 Gateway 模型目录，并在收到实际请求时依据保存的工作区策略选择或拒绝模型。 |
| [moderation-queue](https://www.aisdkagents.com/ai-components/moderation-queue) | Open and resolved report groups show a reason, excerpt and report count. | 已有按回应计数、处理和重新打开。待按紧急度/举报数排序、标过期、查看原始问答并高亮及模糊片段，增加键盘裁决、撤销、限制用户与加入评测集。 |
| [workspace-data-policy](https://www.aisdkagents.com/ai-components/workspace-data-policy) | Owner/member views show the training and retention rules with workspace reach. | 有工作区所有者/成员视图、草案统一应用及模型影响说明。仍缺可将两项规则转成 Gateway providerOptions 的适配器及受影响模型的完整计算。 |
| [trust-center](https://www.aisdkagents.com/ai-components/trust-center) | Data-handling claims lead into rows of documents with download, request and agreement actions. | 可选区域、下载公开文档、申请受控文档并签署示例协议。待从实际工作区策略及区域生成数据声明，并让一次 NDA 申请真正解锁可读的私有文件。 |
| [subprocessor-list](https://www.aisdkagents.com/ai-components/subprocessor-list) | Provider categories, expandable processor rows and change notifications appear together. | 有分类、区域过滤、计划日期、CSV 和本地订阅选择。待从 Gateway 模型 ID 生成提供商行，并把变更通知订阅接入可回读的通知渠道。 |
| [data-region](https://www.aisdkagents.com/ai-components/data-region) | Region choices expose the current choice and unavailable models before a migration action. | 已有迁移影响、工作区名确认和进度状态。待首次设置时建议最近区域，并把所选区域的允许提供商转换为 AI SDK 调用选项。 |
| [domain-verification](https://www.aisdkagents.com/ai-components/domain-verification) | A pending domain displays its TXT record and a check action. Verified domains expose a member-join toggle. | 可复制 TXT、排除常见公共邮箱并在示例 DNS 区确认后允许自助加入。待自动轮询真实 TXT 记录，将域名归属结果供 SSO 设置判定。 |
| [sso-setup](https://www.aisdkagents.com/ai-components/sso-setup) | A provider picker begins a sequence for connection metadata, test sign-in and enforcement. | 有元数据 URL 格式检查、样例登录测试与启用顺序。仍需针对公开列出的 IdP 配置指引、在浏览器解析元数据 URL/文件、实际登录往返，以及具名管理员密码保留。 |
| [scim-provisioning](https://www.aisdkagents.com/ai-components/scim-provisioning) | Failed additions lead the panel, followed by group-to-role mappings, an endpoint and token controls. | 已有同步失败原因、重试、组到角色映射与二次轮换样例令牌。待从同一目录同步记录读取端点、一次性密钥、最后同步时间和实际变更结果。 |

## Developer API

| Local ID and public reference | Visible reference anatomy | Local check and remaining work |
| --- | --- | --- |
| [api-key-manager](https://www.aisdkagents.com/ai-components/api-key-manager) | A key list shows scopes and usage, with a newly issued value shown once. | 可建样例产品密钥、隐藏明文及二次吊销。仍需读回产品密钥的最后使用时间，并提供独立的用户模型供应商密钥模式和 Gateway BYOK 适配。 |
| [quickstart](https://www.aisdkagents.com/ai-components/quickstart) | Language tabs switch a first-request snippet, followed by the response state. | 有三种语言、示例请求和成功响应。待将密钥在画面遮盖而在复制时完整带出、侦测终端首请求，接入 useChat/useCompletion/generateText 的状态、耗时与 token。 |
| [endpoint-bar](https://www.aisdkagents.com/ai-components/endpoint-bar) | Verb and path rows expand into parameter fields with a response beneath. | 能在展开表单中试三个本地端点，参数与响应码会变。待把参数输入直接放在路径槽内，接入 useCompletion 输出与调用错误并流式显示响应及耗时。 |
| [schema-fields](https://www.aisdkagents.com/ai-components/schema-fields) | An ordered field list shows name, type and required state with nested groups. | 可展开固定的嵌套字段和 one-of 样例。待从 JSON Schema、AI SDK schema 或 tool 输入结构递归生成，保证折叠的字段和未选分支可被浏览器页内搜索定位。 |
| [response-examples](https://www.aisdkagents.com/ai-components/response-examples) | Status-code tabs expose success and error JSON with copy and nested values. | 有响应码标签、样例成败正文、展开一层及复制完整 JSON。待递归按项数折叠、切换时平滑调节高度、从 JSON Schema 生成样例并读取 SDK APICallError。 |
| [api-reference-nav](https://www.aisdkagents.com/ai-components/api-reference-nav) | A filter precedes grouped resource/verb rows with an active highlight. | 有按资源分组、端点过滤和上下键导航。待让高亮随选择滑动并保持在滚动视区、仅在列表较长时显示筛选，以及从 AI SDK agent tools 生成工具组。 |
| [copy-page-menu](https://www.aisdkagents.com/ai-components/copy-page-menu) | A page-action menu offers alternative formats and assistant context. | 能复制自有 Markdown、读纯文本及下载。待在点击时获取当前页面 Markdown、直达 Claude/ChatGPT，以及把传入的 AI SDK 聊天记录格式化为 Markdown。 |

## Approvals and inbox

| Local ID and public reference | Visible reference anatomy | Local check and remaining work |
| --- | --- | --- |
| [agent-gate](https://www.aisdkagents.com/ai-components/agent-gate) | Gate-type tabs lead to a question, choices and continuation controls. | 八类关卡有独立样例选择和结果。待分页呈现问题组，并为计划、评分卡、机密、连接、交接及定时运行呈现各自专用的输入与确认内容。 |
| [generative-form](https://www.aisdkagents.com/ai-components/generative-form) | A source message sits above prefilled editable fields and a confirmation action. | 已有两个示例渐次填入字段、人工校正和提交。待以实际 useObject 流驱动，按 JSON Schema 或抵达字段泛化表单并保留用户修正。 |
| [guardrail-notice](https://www.aisdkagents.com/ai-components/guardrail-notice) | Category tabs, a held-action explanation and expandable evidence accompany review actions. | 有各类拦截通知、证据和复核/继续操作。待从 AI SDK data parts 读取被拦截或已更改的具体内容与替代物，并用简短文案显示。 |
| [agent-plan](https://www.aisdkagents.com/ai-components/agent-plan) | An editable step list becomes a run log with progress and retry states. | 可先改步骤再批准，将同一列表切换为运行状态并续跑失败项。待计量逐步耗时，并将 AI SDK tool parts 与对应步骤状态、重试衔接。 |
| [cursor-questions-panel](https://www.aisdkagents.com/ai-components/cursor-questions-panel) | A page counter, numbered answers and footer navigation frame one question at a time. | 支持逐题键盘操作、单选、多选、输入及汇总。待从 AI SDK tool call 读入问题，并把汇总答案以文本形式回传。 |
| [agent-inbox](https://www.aisdkagents.com/ai-components/agent-inbox) | Compact rows show agent, subject, latest line and status with requests for attention first. | 已有优先排序、状态圈、多选、归档及搁置。待补七个列表快捷键、单独标已读、定时/下次代理回复时唤醒，以及从 AI SDK chat 推导状态与进度。 |
| [agent-thread](https://www.aisdkagents.com/ai-components/agent-thread) | The thread places a status line above messages, expandable tool data, inline approval and a composer. | 有本地对话线、可展开工具样例、回复和内联审批。待接收实际 AI SDK messages/addToolApprovalResponse，并根据状态提供进度、耗时与 Stop/Review/Retry。 |
| [inbox-views](https://www.aisdkagents.com/ai-components/inbox-views) | A view rail combines status and per-agent counts next to a thread list. | 状态和代理视图的数量取自同一列表，筛选随变更更新。待只在确有待处理时给计数使用橙色强调。 |
| [waiting-on](https://www.aisdkagents.com/ai-components/waiting-on) | A blocked-agent count leads into an open urgent question with suggested responses and a text input. | 有优先打开、建议/文字回答、倒计时和撤销。待给撤销配置有效期、将等待他人项目折成一行，并从 input-available 工具接收问题、以 addToolOutput 回答。 |
| [ask-and-wait](https://www.aisdkagents.com/ai-components/ask-and-wait) | A recipient and running clock sit above the pending question and reminder/cancel actions. | 有发问后折叠、收件者、时钟、答复和到期。待在临近截止时改为剩余倒计时、为收到答复绘制完成标记，并接入等待中的 AI SDK 工具状态。 |
| [inbox-screen](https://www.aisdkagents.com/ai-components/inbox-screen) | Inbox rail, conversations and an activity/detail pane form a full screen. | 有离开摘要、三栏、共享列表计数和对话内审批。待让各线程接收 useChat 的 messages/addToolApprovalResponse，并由实际消息更新列表及审批结果。 |

Run the browser regression on a running gallery with `node src/admin-patterns/browser-check.mjs http://localhost:4197`. Append route IDs to test a subset. Set `CHROMIUM` to select a browser executable and `ADMIN_SCREENSHOTS` to retain original local captures. The checks exercise each named workflow at desktop size and verify document width at 390 px. The three usage reports repeat the full workflows on mobile, including file import and saved seat changes. Their arithmetic and SDK adapter tests run with `node --test src/admin-patterns/usage-log.test.ts`. All components expose named imports from the directory index.
