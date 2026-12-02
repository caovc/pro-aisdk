# Agent Patterns 与 Tools & Utilities

2026 年 12 月 2 日对照了下列 37 个付费区块的公开目录预览图。每行链接指向原站详情。实现使用原创文案、数据和控件；公开截图只用于临时比对。工具调用、原文抽取、文件解码、下载与状态变更均在浏览器执行。涉及第三方模型、托管工作流和网络搜索的差距逐项列出。

| 本地 ID 与公开详情 | 公开预览可见结构 | 本地交互及可观察结果 | 具体缺口 |
| --- | --- | --- | --- |
| [eve-memory-agent](https://www.aisdkagents.com/patterns/eve-memory-agent) | 持久事实、动态上下文及租户范围卡，与深色验证终端并排。 | 能力列表和终端默认展示。运行样本会使用独立存储键写入并重读事实，检查另一工作区是否可见，随后删除测试事实。在手动区可保存、查询和删除自己的浏览器样本。 | 工作区选择器使用本地逻辑，服务端认证、动态上下文注入及审批删除待接入。 |
| [eve-triage-orchestrator-agent](https://www.aisdkagents.com/patterns/eve-triage-orchestrator-agent) | 三条专员卡、左侧能力列与右侧验证终端。 | 样本将重复扣款请求送入实际 SDK 分类与派发步骤，验证账务专员和账单调整草稿建议。手动区还可提交配送、技术等请求并检查工具记录。 | 专员由本地词表匹配，真实客服队列、人工升级和并行子模型待接入。 |
| [eve-scheduled-digest-agent](https://www.aisdkagents.com/patterns/eve-scheduled-digest-agent) | 每日摘要、主动投递、动态提醒卡，与深色验证终端并排。 | 样本使用手动区同一套时钟逻辑，检查 09:00 前等待、到点投递、投递后清除未读。可手动添加事件、换投递小时和查看历史。 | 时钟由按钮推进，后台调度、租约和通知渠道待接入。 |
| [eve-simple-agent](https://www.aisdkagents.com/patterns/eve-simple-agent) | 四个构成文件的清单与单工具 eval 终端。 | 展开本地文件清单可读职责与调用片段。运行 Harbor 样本，终端检查实际 SDK 工具调用数和返回值。手动区接受 Hilltop 或未知测站。 | 测站数据为固定样本，在线天气、服务端文件和供应商 eval 尚未接入。 |
| [ai-agents-routing](https://www.aisdkagents.com/patterns/ai-agents-routing) | 输入建议、路由卡、专业回答和底部输入框。 | 首屏用本地 SDK 回放一个配送请求，显示输入、分诊轨迹和专员回复。可选建议或输入新请求后重新分类、派发并查看每次工具返回。 | 路由规则和回答生成由本地工具负责。 |
| [ai-agents-parallel-processing](https://www.aisdkagents.com/patterns/ai-agents-parallel-processing) | 产品构想的示例问题和并行分析聊天输入。 | 首屏介绍市场、产品和运营三个工作台，并提供提问建议。输入构想后并发运行三个 SDK 工具，展开各自记录，查看合并结论。 | 没有多模型并发推理或外部市场资料。 |
| [ai-chat-agent-multi-step-tool-pattern](https://www.aisdkagents.com/patterns/ai-chat-agent-multi-step-tool-pattern) | 搜索过程时间线、已完成工具及最终回答。 | 首屏用随站文档回放示例研究并显示来源、工具轨迹和研究结论。可改关键词重新搜索、读取文档并摘取发现，逐步展开或中止。 | 检索范围仅限随站发布的文档。 |
| [ai-chat-agent-orchestrater-pattern](https://www.aisdkagents.com/patterns/ai-chat-agent-orchestrater-pattern) | 用户简报、可展开的工作节点和编排结果。 | 首屏显示规划、专员、统筹三个角色与建议简报。提交后按分号或换行划分最多八项工作，并行分派，逐项展开结果再查看汇总。 | 任务拆分采用分隔符，不会自动生成软件或部署任务。 |
| [ai-chat-agent-evaluator-optimizer-pattern](https://www.aisdkagents.com/patterns/ai-chat-agent-evaluator-optimizer-pattern) | 原始任务、评审和改进的分阶段工具记录。 | 示例首屏回放评审、修订、复核三个真实 SDK 工具并给出修订稿。可改稿重跑，检查各阶段原始输出。 | 仅演示三个固定指标和一轮修订。 |
| [agent-api-experimental-context-tools](https://www.aisdkagents.com/patterns/agent-api-experimental-context-tools) | 工作区身份选择、工具上下文和输入动作。 | 切换印刷间或装订间；真正的 SDK experimental_context 在相同空参数调用中返回不同排班。 | 选择器模拟租户，尚无认证或权限服务。 |
| [sub-agent-orchestrator](https://www.aisdkagents.com/patterns/sub-agent-orchestrator) | 可展开的委派输入和子 agent 研究结果。 | 首屏回放已委派的工作并展开首位研究员结果。可自选主题，从最多两个并行子工具取得来源提要、再查看研究简报。 | 研究范围、并发度和模型回复均有本地边界。 |
| [agent-pattern-just-bash](https://www.aisdkagents.com/patterns/agent-pattern-just-bash) | 命令式输入、技能目录和文本回复。 | 首屏列出真实本地文件作为示例，保留命令气泡、文本结果与底部输入；可列出、读取或计数，自行执行后查看操作历史。 | 仅有三个文档操作，未提供 shell 解释器或宿主文件系统。 |
| [agent-gateway-cache-openai](https://www.aisdkagents.com/patterns/agent-gateway-cache-openai) | 两次请求步骤、重置、输入与命中指标。 | 首屏有两步说明、一个明确标记的示例快照与读写指标。预热、重复、改前缀或重置，检查实际会话的命中、最新回答和历史。 | 缓存是内存表，估算按空白分词，不代表 OpenAI 的计费。 |
| [agent-gateway-cache-anthropic](https://www.aisdkagents.com/patterns/agent-gateway-cache-anthropic) | 显式缓存控制、回合读写量和最新请求。 | 首屏有预热及命中两步、示例读写快照和最近回答。设置缓存断点后运行与重复请求；可展开每轮记录并重置。 | 未调用 Anthropic，也未模拟其 TTL、计费或服务端淘汰。 |
| [cheerio-scraper](https://www.aisdkagents.com/patterns/cheerio-scraper) | URL 输入、示例和提取动作。 | 从真实静态 HTML 中提取正文、链接和图像地址，三个结果页可切换。 | 使用浏览器惰性 DOM 解析，只接受三个本地来源。 |
| [jina-scraper](https://www.aisdkagents.com/patterns/jina-scraper) | 阅读器 URL 输入、示例域名及抓取按钮。 | 选取本地 HTML 后查看提要、日期、字数，再展开分节正文。 | 未接入 Jina Reader、远程页面解析或网络清洗。 |
| [markdown-new-scraper](https://www.aisdkagents.com/patterns/markdown-new-scraper) | 页面转 Markdown 的地址表单及示例。 | 读取本地 HTML 的标题、段落和列表，预览并下载 Markdown 文件。 | 未接入 Cloudflare 的远程转换服务。 |
| [ai-websearch](https://www.aisdkagents.com/patterns/ai-websearch) | 简洁的查询栏和搜索结果区域。 | 排序真实本地页面，返回摘要、匹配数量和可打开的源页面。 | 没有在线索引或最新新闻。 |
| [ai-pdf-ingest](https://www.aisdkagents.com/patterns/ai-pdf-ingest) | PDF 上传区、问题输入和分析按钮。 | PDF.js 解码用户文件或自带 PDF，检索文字层并返回页码和可核对的原文。 | 处理至多 60 页；扫描图片 OCR 和模型问答尚未实现。 |
| [tool-websearch-claude](https://www.aisdkagents.com/patterns/tool-websearch-claude) | 搜索回答包含引文和来源。 | 生成带编号的本地资料汇总，点选编号能打开该条来源的摘要和原页面。 | 引文来自固定语料的摘要，没有 Claude 搜索。 |
| [tool-websearch-exa](https://www.aisdkagents.com/patterns/tool-websearch-exa) | 搜索问题和按来源归纳的回答。 | 用标题与正文匹配为本地材料排序，显式显示名次和日期，可核查原页。 | 未连接 Exa 或外部语义索引。 |
| [tool-websearch-exa-2](https://www.aisdkagents.com/patterns/tool-websearch-exa-2) | 带重点项目的搜索回答及后续输入。 | 显示来源列表，在命中的原文片段中标出匹配词。 | 只有本地关键词检索，未调用 Exa 的高亮 API。 |
| [tool-websearch-firecrawl](https://www.aisdkagents.com/patterns/tool-websearch-firecrawl) | 问题、使用的来源和抓取内容汇总。 | 搜索后点选结果，展开该来源的完整 Markdown 提取及原文链接。 | 没有在线爬取、跨页面队列或 Firecrawl 凭证。 |
| [markdown-parser-export](https://www.aisdkagents.com/patterns/markdown-parser-export) | 左侧 Markdown 原文，右侧解析预览和导出格式。 | 即时分解标题和正文，可导出 JSON、CSV、纯文本或 Markdown。 | 尚未覆盖 PDF、HTML、DOCX 或完整 CommonMark AST。 |
| [xlsx-csv-export](https://www.aisdkagents.com/patterns/xlsx-csv-export) | 上传工作簿、工作表选择、行预览和下载。 | 读取真实 XLSX（含双表样本），切换表、预览前十二行并下载整表 CSV。 | 不重算公式，不保留工作簿样式或处理旧 XLS。 |
| [tool-memory-supermemory](https://www.aisdkagents.com/patterns/tool-memory-supermemory) | 记住及召回操作、事实展示和发送输入。 | 新增事实，按关键字召回或删除，在本地刷新后仍能读取。 | 未连接 Supermemory，也没有跨设备同步或嵌入检索。 |
| [local-image-ingest](https://www.aisdkagents.com/patterns/local-image-ingest) | 图像缩略图网格和导入、选择操作。 | 浏览原创图片、解码上传文件，生成缩略图、像素尺寸、色彩及自定义标签，再写入会话索引。 | 未生成视觉模型描述或向量嵌入。 |
| [local-image-search](https://www.aisdkagents.com/patterns/local-image-search) | 搜索输入、示例查询和图像结果网格。 | 按文件名及标签对内置图像和当前浏览器上传项排序，可检查每项尺寸、标签。 | 没有 CLIP 类相似度，不支持以图搜图。 |
| [jev-sub-agent-delegation](https://www.aisdkagents.com/patterns/jev-sub-agent-delegation) | 专员委派请求、候选能力和贡献指标。 | 匹配三个本地专员的能力词，比较分数并显示委派建议；零匹配进入人工分诊。 | 分数来自词表，不是 JEV 的概率或真实的子模型调用。 |
| [jev-infinite-faq](https://www.aisdkagents.com/patterns/jev-infinite-faq) | 问题列表、可展开回答、自定义提问。 | 输入新问题后匹配工作室手册，追加可展开回答；未命中的问题明确提示无条目。 | 只有四项原创知识，没有持续生成或远程知识库。 |
| [jev-tool-permissions](https://www.aisdkagents.com/patterns/jev-tool-permissions) | 任务输入、建议权限和工具标签集合。 | 由输入生成允许列表，可逐项添加或撤回，并立即查看允许的工具 JSON。 | 此页面不对真实后端执行授权，也未采用 JEV 概率。 |
| [code-mode-compare](https://www.aisdkagents.com/patterns/code-mode-compare) | 两种执行方案、实际值和比较动作。 | 对同一账本分别逐条和聚合计算，比较相等的总额、调用次数和实际序列化字节数。 | 不运行任意代码，不测量供应商延迟、费用或计费令牌数。 |
| [jev-aeo-audit](https://www.aisdkagents.com/patterns/jev-aeo-audit) | 问题、样例段落以及按项列出的答案评分。 | 编辑问题和段落，查看答案覆盖、量化信息、归因及首句覆盖四项的通过情况。 | 以可检查规则评分，没有 JEV 的模型判断或品牌对比面板。 |
| [jev-memory](https://www.aisdkagents.com/patterns/jev-memory) | 左侧陈述提交、右侧保存的记忆集合。 | 候选陈述经过批准后进入保存区，可检索和删除；未批准项不出现在召回结果。 | 人工审核和浏览器存储替代模型筛选及托管记忆服务。 |
| [jev-web-context](https://www.aisdkagents.com/patterns/jev-web-context) | 问题输入和选用上下文的比较操作。 | 对同一查询切换检索开关，观察有来源的摘要与无证据状态，并可查阅来源。 | 无外部搜索和模型重写，仅展示三页静态材料。 |
| [jev-evals](https://www.aisdkagents.com/patterns/jev-evals) | 左栏目标和评分标准，右栏候选回复。 | 从目标拆出规则，逐条评估三个候选回复并显示各自达成的标准数。 | 规则比较不等价于 JEV 的灵活判分；候选回复为样本。 |
| [jev-semantic-clustering](https://www.aisdkagents.com/patterns/jev-semantic-clustering) | 一栏问题或反馈、另一栏主题和成员。 | 修改每行反馈，自动分组后展开查看组内原文和数量；未知内容归入其他。 | 采用原创词典，没有模型嵌入或开放主题发现。 |

从仓库根目录运行 `node src/agent-utilities/browser-check.mjs http://127.0.0.1:5173/`，检查桌面和 390 像素宽度，或在 URL 后追加需要单独检查的 ID。设置 `SCREENSHOT_DIR` 可保存本地预览。PDF、XLSX、缩略图及资料均为项目自有样例。文档和图像上传仅在当前浏览器处理。

四个 Eve 演示的默认画面列出即将执行的检查。点击 **Run sample** 后，终端报告实际结果，手动操作区仍可独立运行。已在 Chromium 对照公开目录图和本地默认画面，验证桌面与 390 像素布局和通过结果。
