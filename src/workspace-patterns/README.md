# Workspace interaction previews

The 38 routes below use original Fieldwork examples. Their public counterparts were viewed in Chromium through the catalog thumbnails. Browser-local state persists settings, notes, membership choices, versions and logs where a flow needs to survive reload. Examples use sample records and require no authentication or remote services.

## Screens and shell

| ID | Public structure | Local interaction and remaining scope | Reference |
| --- | --- | --- | --- |
| `agents-screen` | Agent rail, run table and trace detail. | 可切换代理、选择运行并检查追踪。公开说明中的按需关注程度排序、运行日志过滤和可替换侧栏插槽仍缺。 | [Public component](https://www.aisdkagents.com/ai-components/agents-screen) |
| `board-screen` | Channel rail, central discussion and work queue. | 频道讨论和决策视图可操作。仍需在 Ask/Wait 中用提及选择收件代理，并在侧栏切换当前工作的人员、待谁处理、任务池和线程镜像。 | [Public component](https://www.aisdkagents.com/ai-components/board-screen) |
| `panel-dock` | Document tabs with an active content panel and close controls. | 已在本站复核文档、来源、浏览器预览的开启、切换与关闭。切换标签时浏览器页面和未提交的输入保留，关闭后重新打开才重置；公开说明内无已知交互缺口。 | [Public component](https://www.aisdkagents.com/ai-components/panel-dock) |
| `command-bar` | Search, resource filters, results and keyboard help. | 已有内联与模态搜索、资源过滤及方向键导航。还需全局 ⌘/Ctrl+K、内联询问助手、带上下文继续聊天及 AI SDK useChat 对接。 | [Public component](https://www.aisdkagents.com/ai-components/command-bar) |
| `channel-tree` | Collapsible groups with channel counts and a selected row. | 已有分组折叠、过滤、选择和标记已读。待补提及置顶、路径跳转或创建、方向键树导航、无未读时显示活跃代理及 AI SDK 元数据计数。 | [Public component](https://www.aisdkagents.com/ai-components/channel-tree) |
| `app-sidebar` | Navigation, recent work and a message quota indicator. | 已复核新建聊天、搜索、导航、近期聊天、用量与账户入口。收合时保留图标原位与提示文字；公开说明内无已知演示交互缺口。 | [Public component](https://www.aisdkagents.com/ai-components/app-sidebar) |
| `chat-layout` | Navigation, central thread and a resizable notes pane. | 已复核桌面拖动分隔线、双击复位、键盘调节、窄屏导航和笔记覆层。隐藏或换屏时原笔记节点及预览状态保留；公开说明内无已知演示交互缺口。 | [Public component](https://www.aisdkagents.com/ai-components/chat-layout) |

## Notifications

| ID | Public structure | Local interaction and remaining scope | Reference |
| --- | --- | --- | --- |
| `notification-channels` | Delivery methods, verification actions and a device section. | 当前验证、连接和测试是本地状态。待补按下后才请求浏览器权限、被拒时的解除说明、各就绪渠道独立测试，以及实际验证邮件和 Slack 私信连接。 | [Public component](https://www.aisdkagents.com/ai-components/notification-channels) |
| `email-unsubscribe` | Confirmation card with fresh or expired link variants and frequency choices. | 已有免登录本地退订、撤销、降频、全部停用、过期和设置入口。待补由新链接实际应用对应邮件类别，以及请求失败的反馈和恢复。 | [Public component](https://www.aisdkagents.com/ai-components/email-unsubscribe) |
| `away-digest` | Compact list of decisions, failures and completed activity. | 已有审批优先、完成项折叠、按项跳转与关闭。仍需接收通知中心 ActivityEvent，按上次离开时间筛选并在持久已读记录后避免重复展示。 | [Public component](https://www.aisdkagents.com/ai-components/away-digest) |
| `notify-when-done` | Run progress alongside an opt-in notification control. | 已有运行倒计时与标签标题提示。待补复用上次渠道选择、浏览器/邮件/Slack 菜单、需要时才请求权限、页面隐藏时发系统通知，以及从 useChat 状态驱动。 | [Public component](https://www.aisdkagents.com/ai-components/notify-when-done) |
| `run-finished-toast` | A stack with completed, failed and review-request outcomes. | 已有完成、失败、待审批状态和结果入口。同时结束的运行仍拆成多个提示，待补原位合并计数、避免重复触发及从运行列表驱动的调用接口。 | [Public component](https://www.aisdkagents.com/ai-components/run-finished-toast) |
| `email-layout` | Inbox preview, message content, metrics and a result action. | 已有品牌区、消息卡片、指标、动作和设置/退订链接。待补可复用的邮件内容部件、发送原因、内联样式 HTML 与 Gmail/Outlook、支持客户端的暗色渲染验收。 | [Public component](https://www.aisdkagents.com/ai-components/email-layout) |

## Onboarding

| ID | Public structure | Local interaction and remaining scope | Reference |
| --- | --- | --- | --- |
| `connector-setup` | Source rows with connect states, a question prompt and continuation. | 已有逐项连接、受限来源提示和样例问答。待补登录与读取进度、失败原因、可始终跳过、AI SDK 数据片段驱动与 activeTools 输出。 | [Public component](https://www.aisdkagents.com/ai-components/connector-setup) |
| `sign-up-card` | Pending draft, provider buttons and an email code path. | 已有提供商按钮、邮箱输入、验证码和待发消息示例。待补上次登录方式提示、常见邮箱误写纠正、打开收件箱、验证码自动填充及登录后恢复发送 AI SDK 消息。 | [Public component](https://www.aisdkagents.com/ai-components/sign-up-card) |
| `role-goal-picker` | A two-step list of roles and next goals. | 已有角色、目标两步及本地保存。目标清单尚不随角色改变，仍需组合后的设置预览、接收 AI SDK 流式目标并返回模型指示。 | [Public component](https://www.aisdkagents.com/ai-components/role-goal-picker) |
| `setup-checklist` | A progress card with one expanded task and a failure variant. | 已有逐步展开、重试和进度。待补从真实 AI SDK 消息/工具调用自动勾选、完成后自动离开，以及避免已完成清单重新出现。 | [Public component](https://www.aisdkagents.com/ai-components/setup-checklist) |
| `terms-consent` | Policy alternatives, training control, acknowledgement and acceptance. | 已有使用提示、工作区训练策略、年龄确认和同意。待补条款链接、可选年龄门槛、按版本仅展示修订差异并重新同意，以及模态展示。 | [Public component](https://www.aisdkagents.com/ai-components/terms-consent) |
| `openai-whats-new-dialog` | A visual release tour with paging and dismissal. | 已有自制主视觉、多步说明、下一步与完成的对话框。公开介绍未要求发布受众服务；互动契约在本地可演示。 | [Public component](https://www.aisdkagents.com/ai-components/openai-whats-new-dialog) |
| `workspace-create` | Workspace name, address, region and optional logo. | 已有名称、地址格式和本地保留名检查。仍需在手动改址前由名称派生地址、冲突时给出可用替代、实时可用性以及根据企业邮箱显示加入开关。 | [Public component](https://www.aisdkagents.com/ai-components/workspace-create) |
| `whats-new` | Compact release card with individually expandable notes and a CTA. | 已有变更清单、打开与持久关闭。待补带主图的单条发布公告、逐版本已读与菜单未读点、可复用 seen 状态以及模态版本。 | [Public component](https://www.aisdkagents.com/ai-components/whats-new) |

## Personalization and extensions

| ID | Public structure | Local interaction and remaining scope | Reference |
| --- | --- | --- | --- |
| `data-controls` | Training and history switches, export and delete actions, example configuration. | 已有训练和历史开关、JSON 导出及确认删除。待补输入指定词后删除、保存失败回滚、从 AI SDK 消息构造导出及把所选偏好用于实际 SDK 请求。 | [Public component](https://www.aisdkagents.com/ai-components/data-controls) |
| `memory-manager` | A grouped memory list with add and forget controls. | 已有分组、新增、编辑和删除。本入口尚缺记忆来源查看、删除后撤销，以及从 AI SDK 工具调用读取记忆。 | [Public component](https://www.aisdkagents.com/ai-components/memory-manager) |
| `scheduled-tasks` | Active or paused task rows with cadence controls and failure retry. | 已有周期、暂停和失败重试。待补每项下次运行时间、最早即将运行项目的摘要、具体失败原因，以及从 AI SDK 消息读取上次结果。 | [Public component](https://www.aisdkagents.com/ai-components/scheduled-tasks) |
| `skill-library` | Searchable library and discovery views with enabled toggles. | 已有搜索、发现、添加、启停和详情。待补按创建者分组、原位展开、自动/按需策略、更新与移除、首次发现引导及模型 instructions 输出。 | [Public component](https://www.aisdkagents.com/ai-components/skill-library) |
| `skill-detail` | A skill profile with a version, tools, files and a state control. | 已有版本、工具与文件示例及启停。待补从 SKILL.md 读取允许工具、信任边界与触发说明，并标出可运行的文件。 | [Public component](https://www.aisdkagents.com/ai-components/skill-detail) |
| `extension-directory` | Search and category controls above connector cards. | 已有分类过滤及本地添加/移除。待补显示添加进度、失败重试和将已安装扩展转换为 AI SDK activeTools。标识使用独立视觉。 | [Public component](https://www.aisdkagents.com/ai-components/extension-directory) |

## Collaboration and account

| ID | Public structure | Local interaction and remaining scope | Reference |
| --- | --- | --- | --- |
| `share-thread` | A message cut-off preview with audience and inclusion switches. | 已有消息截断、受众和工具/文件开关及 JSON 快照。待补可拖动的截断标记、读者与范围摘要、一键创建并复制分享链接，以及 AI SDK 消息裁剪接口。 | [Public component](https://www.aisdkagents.com/ai-components/share-thread) |
| `multiplayer-thread` | Attributed conversation and a next-message queue. | 已有按作者发送、排队和移除待发内容。待补实际在线状态、回复流期间自动排队、拖动重排和根据 AI SDK chat status 出队。 | [Public component](https://www.aisdkagents.com/ai-components/multiplayer-thread) |
| `handoff-card` | Sending and receiving views with completed and blocked work. | 已有交接说明、已做与受阻项及接受操作。待补从 AI SDK partial object 增量更新、展示待决事项，以及接手时把该运行的审批一并转移。 | [Public component](https://www.aisdkagents.com/ai-components/handoff-card) |
| `actor-byline` | Stacked attributions showing people, agents, projects and integrations. | 已有不同作者类型及归属详情。待补代理头像角标与 via 归属组合、叠放人物头像、独立生成的代理标记和 AI SDK 消息适配。 | [Public component](https://www.aisdkagents.com/ai-components/actor-byline) |
| `thread-sync` | Mirror destinations, audience counts and public or failed states. | 已有目的地、受众人数、公开和失败情景。待补访客/公开/失败的逐行自动展开、暂停/恢复、两次确认停止，以及 AI SDK data parts 适配。 | [Public component](https://www.aisdkagents.com/ai-components/thread-sync) |
| `answer-comments` | Highlighted answer with open comments and an action to combine revisions. | 已有评论新增、解决、重新打开和汇总修改指令。待补任意选区锚点、线程回复、修订后重新定位，以及与 AI SDK chat status 的联动。 | [Public component](https://www.aisdkagents.com/ai-components/answer-comments) |
| `prompt-library` | Template list, tokenized variables and a filled prompt pane. | 已有模板搜索、变量填写与复制。待补归属和使用次数、输入时实时填充、改自己模板/另存他人副本，以及交给 AI SDK sendMessage。 | [Public component](https://www.aisdkagents.com/ai-components/prompt-library) |
| `profile-settings` | Photo, identity, time zone and language settings. | 已有姓名、邮箱、时区、语言与头像预览。待补失焦保存、新邮箱验证后生效、设备时区切换提示与实际可复用的 profileInstructions 输出。 | [Public component](https://www.aisdkagents.com/ai-components/profile-settings) |
| `account-security` | Sign-in methods, two-step status and recovery state variants. | 已有样例登录方式、两步验证和最后一种方式不可移除。恢复码目前可重复显示，待补仅展示一次、Authenticator/通行密钥的真实路径及优先呈现工作区保护缺口。 | [Public component](https://www.aisdkagents.com/ai-components/account-security) |
| `device-sessions` | Device list with recognition, current-device mark and sign-out actions. | 已有设备位置、上次活动、本机标记和未识别设备优先。待补其他设备批量退出的再次确认，以及列出用令牌登录的 CLI/MCP 客户端。 | [Public component](https://www.aisdkagents.com/ai-components/device-sessions) |
| `leave-workspace` | State variants for sole owner, member and sole member, with ownership and deletion gates. | 已有唯一所有者交接及二次确认。唯一成员目前走归档示例，待明确离开即删除工作区，并在删除账号前列出聊天、代理及 API 密钥的影响。 | [Public component](https://www.aisdkagents.com/ai-components/leave-workspace) |

## Browser checks

The public references above show the screen hierarchy, panel grouping and visible control states. The local suite opens all 38 production routes, exercises their principal interactions at 1366 px, and revisits each at 390 px. Both sizes check page overflow and browser errors. Each route uses a fresh browser context.

The panel dock test edits a margin in the browser preview, switches documents and checks that the same iframe retains the draft. Closing and reopening the preview starts a fresh page. The app sidebar test measures a navigation icon before and after collapse and opens both an existing conversation and a fresh one through the shared session store. The chat layout test drags the divider, resets its width and uses both mobile sheets while preserving the same notes textarea and its draft. Closing the notes sheet returns focus to its trigger.

With a built site running via `npm run preview`, run the suite against its URL. A GitHub Pages project URL with its base path also works.

```sh
CHROMIUM_PATH="$(command -v chromium)" node src/workspace-patterns/browser-check.mjs http://127.0.0.1:4173/
```

Append route IDs such as `command-bar prompt-library thread-sync` to run a subset. `CHROMIUM_PATH` selects a system Chromium binary. Playwright’s installed Chromium is used if the variable is omitted.
