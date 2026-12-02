# Planning and review blocks

These six blocks are independent implementations of the capabilities described by the public catalog. The examples use an original neighborhood seed exchange workflow and transactional IndexedDB storage. See [the coverage ledger](../../docs/COVERAGE.md) for the project-wide inventory.

## Acceptance and remaining work

| Demo ID | Desktop Chromium acceptance | Remaining integration work | Visual difference remaining |
| --- | --- | --- | --- |
| `ai-elements-plan` | 导入含两步及完成标记的结构化 JSON，两个标签同时增加不同步骤，刷新后保留两项并从真实 Markdown 下载核对已完成步骤。 | 同一浏览器的协同依靠 IndexedDB 和标签广播；跨设备编辑、远程身份和模型实时推送仍待接入。 | 默认展示可勾选的紧凑清单，进入编辑后才展开重排、增删和导入控件；参考图在清单上方还有完整的助手回复。 |
| `ai-elements-task-demo` | 在任务行给地图任务分配 Milo，刷新后负责人保持；未完成场地预约时，地图仍无法启动。前置关系、状态及负责人通过事务保存。 | 同源浏览器事务执行依赖约束；跨设备的服务端任务分配、成员目录和推送仍缺。 | 白色标题区和轻量任务状态更紧凑；本站默认显示已有任务列表和编辑控件，参考图以少量建议操作起步。 |
| `ai-elements-queue` | 创建任务，运行后立即暂停并刷新，在队列中核对任务和暂停状态。多个标签共享原子计时状态、进度、取消和重试，期间不会重复执行同一个计时片。 | 所有页面均关闭时没有后台工作进程。外部任务实际执行、取消确认协议和跨设备监控仍缺。 | 保留按任务、消息和文件分组的列表；本站以队列控制台呈现，公开图含对话、附件和底部输入区。 |
| `ai-human-in-the-loop-inquire-multiple-choice` | 一个标签确认场地，另一个标签同步看到已选择场地；刷新后请求回执 ID 不变，再询问生成新 ID。事务仅允许等待中的请求作出一次决定。 | 记录位于浏览器。真实响应者身份和外部 agent 续跑尚未接入。 | 问题、选项说明和确认动作集中在一张卡片内；本站另提供折叠决策回执，公开图底部还有对话建议和聊天输入。 |
| `ai-human-in-the-loop-inquire-text` | 填写通道说明后确认，在另一个标签及刷新后均看到同一回答；修订会创建新请求并保留已填写内容。跳过和回答均以请求 ID 落盘。 | 外部 agent 消费回执、服务端身份验证及跨设备访问仍缺。 | 文本答复区与确认动作紧邻，本站使用种子交换场景，同时显示长度要求和可查阅的回执。 |
| `agent-hil-plan` | 改写第一步并批准后记录修订 1。启用手动逐步推进后，完成一步时取消，刷新后仍处于 1/3；从检查点继续直到完成，下载的交接 Markdown 保留更改。 | 草案生成仍为确定性模板。跨设备审批、服务端调度、真实模型生成和工具执行仍待接入。 | 保留建议目标和可修改草案。本站使用显式审核表单与节点进度，公开图采用对话式编辑器。 |

## Checks

Run `node --test src/planning/model.test.ts` for plan order, task prerequisites, serial processing, retry order, cancellation, inquiry resolution and approved-run transitions.

The current six-route browser suite uses a 1360 × 920 desktop viewport. At 390 × 844 every route fit the viewport without horizontal scrolling. The browser run inspected the actual downloaded Markdown from both plan demos, and recorded no uncaught page errors.

Run `CHROMIUM_PATH=/usr/bin/chromium node src/planning/planning.browser.mjs <built-site-url>` to exercise the six routes at desktop and 390px, test simultaneous checklist edits, verify stable inquiry receipts, and download the resumed approved plan. The browser stores pending edits per tab so a reload can recover a transaction that was still being committed.
