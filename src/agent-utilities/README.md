# Agent Patterns 与 Tools & Utilities

2026 年 12 月 2 日对照了下列 37 个付费区块的公开目录预览图。每行链接指向原站详情。实现使用原创文案、数据和控件；公开截图只用于临时比对。工具调用、原文抽取、文件解码、下载与状态变更均在浏览器执行。涉及第三方模型、托管工作流和网络搜索的差距逐项列出。

| 本地 ID 与公开详情 | 公开预览可见结构 | 本地交互及可观察结果 | 具体缺口 |
| --- | --- | --- | --- |
| [eve-memory-agent](https://www.aisdkagents.com/patterns/eve-memory-agent) | 持久事实、动态上下文及租户范围卡，与深色验证终端并排。 | 能力列表和终端默认展示。运行样本会使用独立存储键写入并重读事实，检查另一工作区是否可见，随后删除测试事实。在手动区可保存、查询和删除自己的浏览器样本。 | 已能在选定工作区保存、列出、检索和删除事实，样本验证刷新与工作区隔离。公开实现从认证身份派生租户并动态构造 instructions；本页的租户来自选择框，尚无 Eve 服务端身份与上下文注入。 |
| [eve-triage-orchestrator-agent](https://www.aisdkagents.com/patterns/eve-triage-orchestrator-agent) | 三条专员卡、左侧能力列与右侧验证终端。 | 样本将重复扣款请求送入实际 SDK 分类与派发步骤，验证账务专员和账单调整草稿建议。手动区还可提交配送、技术等请求并检查工具记录。 | 分诊演示运行分类及派发两个 SDK 工具，账务样本会返回调整草稿建议。公开方案定义账务、技术、升级三个专员及各自工具，本页用词表匹配和固定下一步，缺实际升级专员及独立工具权限。 |
| [eve-scheduled-digest-agent](https://www.aisdkagents.com/patterns/eve-scheduled-digest-agent) | 每日摘要、主动投递、动态提醒卡，与深色验证终端并排。 | 样本使用手动区同一套时钟逻辑，检查 09:00 前等待、到点投递、投递后清除未读。可手动添加事件、换投递小时和查看历史。 | 可以设置投递小时、加入事件、推进时间、生成摘要并清除未读。公开 cron 会在无人打开页面时收集指标、推送日报并维护各租户提醒；当前运行于标签页，没有后台投递或个人提醒管理。 |
| [eve-simple-agent](https://www.aisdkagents.com/patterns/eve-simple-agent) | 四个构成文件的清单与单工具 eval 终端。 | 展开本地文件清单可读职责与调用片段。运行 Harbor 样本，终端检查实际 SDK 工具调用数和返回值。手动区接受 Hilltop 或未知测站。 | 可查看四个文件的职责、调用带 schema 的天气工具并跑三项确定性检查，完全离线。公开示例还可作为 filesystem-first Eve 项目运行并通过其 eval，本页展示的文件片段没有组成可运行的 Eve 项目。 |
| [ai-agents-routing](https://www.aisdkagents.com/patterns/ai-agents-routing) | 输入建议、路由卡、专业回答和底部输入框。 | 首屏用本地 SDK 回放一个配送请求，显示输入、分诊轨迹和专员回复。可选建议或输入新请求后重新分类、派发并查看每次工具返回。 | 可提交自选请求，查看 SDK 的分类记录、专员和答复。当前通过固定意图词表和模板派发，公开模式中的模型意图分类和各专员的推理回复仍待实现。 |
| [ai-agents-parallel-processing](https://www.aisdkagents.com/patterns/ai-agents-parallel-processing) | 产品构想的示例问题和并行分析聊天输入。 | 首屏介绍市场、产品和运营三个工作台，并提供提问建议。输入构想后并发运行三个 SDK 工具，展开各自记录，查看合并结论。 | 会同时执行市场、产品、运营三个 SDK 工具并合并真实工具返回。并发路径可复验；三条工具使用本地规则，公开模式的并行模型分析待接。 |
| [ai-chat-agent-multi-step-tool-pattern](https://www.aisdkagents.com/patterns/ai-chat-agent-multi-step-tool-pattern) | 搜索过程时间线、已完成工具及最终回答。 | 首屏用随站文档回放示例研究并显示来源、工具轨迹和研究结论。可改关键词重新搜索、读取文档并摘取发现，逐步展开或中止。 | 可以追踪搜索、读文、摘录三步，改问或停止后重跑。当前由代码指定下一工具并逐步发布记录，公开描述中的模型决定步骤及 token 流式回答尚未实现。 |
| [ai-chat-agent-orchestrater-pattern](https://www.aisdkagents.com/patterns/ai-chat-agent-orchestrater-pattern) | 用户简报、可展开的工作节点和编排结果。 | 首屏显示规划、专员、统筹三个角色与建议简报。提交后按分号或换行划分最多八项工作，并行分派，逐项展开结果再查看汇总。 | 可分派并行工作、逐项查看进度与汇总。当前按分号或换行拆任务，专员以固定规则返回；公开编排者自主规划、工人执行项目并综合结果的模型链仍有差距。 |
| [ai-chat-agent-evaluator-optimizer-pattern](https://www.aisdkagents.com/patterns/ai-chat-agent-evaluator-optimizer-pattern) | 原始任务、评审和改进的分阶段工具记录。 | 示例首屏回放评审、修订、复核三个真实 SDK 工具并给出修订稿。可改稿重跑，检查各阶段原始输出。 | 提交初稿后可看检查、修改、复核记录及新稿。当前仅固定三个指标和一轮修改，公开双 agent 的迭代反馈与停止条件尚未实现。 |
| [agent-api-experimental-context-tools](https://www.aisdkagents.com/patterns/agent-api-experimental-context-tools) | 工作区身份选择、工具上下文和输入动作。 | 切换印刷间或装订间；真正的 SDK experimental_context 在相同空参数调用中返回不同排班。 | 切换工作区后，真实 SDK experimental_context 会向同一无参工具注入不同排班。公开请求上下文还应来自服务端验证的身份、数据库和会话；此页由浏览器选择工作区。 |
| [sub-agent-orchestrator](https://www.aisdkagents.com/patterns/sub-agent-orchestrator) | 可展开的委派输入和子 agent 研究结果。 | 首屏回放已委派的工作并展开首位研究员结果。可自选主题，从最多两个并行子工具取得来源提要、再查看研究简报。 | 会按主题选取至多两个随站文档，运行两个 SDK 工具并合并提要。公开内容描述的自定义 Agent 接口及研究、分析等不同职责子 agent 尚未实现。 |
| [agent-pattern-just-bash](https://www.aisdkagents.com/patterns/agent-pattern-just-bash) | 命令式输入、技能目录和文本回复。 | 首屏列出真实本地文件作为示例，保留命令气泡、文本结果与底部输入；可列出、读取或计数，自行执行后查看操作历史。 | 本页列出、读取、统计随站文档。公开工作流是 ToolLoopAgent 先调用 skill 取得磁盘 SKILL.md 和文件路径，再调用 readFile 读取值班清单；尚无这条技能发现与续读链路。 |
| [agent-gateway-cache-openai](https://www.aisdkagents.com/patterns/agent-gateway-cache-openai) | 两次请求步骤、重置、输入与命中指标。 | 首屏有两步说明、一个明确标记的示例快照与读写指标。预热、重复、改前缀或重置，检查实际会话的命中、最新回答和历史。 | 本地前缀表可演示冷启动、重复命中、更改前缀和重置。公开流程的 Gateway promptCacheKey 与供应商每回合 cachedPromptTokens 尚未接入，本页只显示空白分词估算。 |
| [agent-gateway-cache-anthropic](https://www.aisdkagents.com/patterns/agent-gateway-cache-anthropic) | 显式缓存控制、回合读写量和最新请求。 | 首屏有预热及命中两步、示例读写快照和最近回答。设置缓存断点后运行与重复请求；可展开每轮记录并重置。 | 可启停缓存断点、比较本地命中与未命中。公开 Gateway 的 Anthropic ephemeral cacheControl 以及实际回合缓存写入、读取元数据尚未接入。 |
| [cheerio-scraper](https://www.aisdkagents.com/patterns/cheerio-scraper) | URL 输入、示例和提取动作。 | 从真实静态 HTML 中提取正文、链接和图像地址，三个结果页可切换。 | 可对三篇随站 HTML 切换正文、链接和图片。此路由使用 DOMParser，本页尚未接入真正的 Cheerio 网络抓取、链接跟进与限速。 |
| [jina-scraper](https://www.aisdkagents.com/patterns/jina-scraper) | 阅读器 URL 输入、示例域名及抓取按钮。 | 选取本地 HTML 后查看提要、日期、字数，再展开分节正文。 | 可展开本地资料的分节正文、日期及字数。公开 Jina Reader 的远端读取、JavaScript 渲染、代理及限流状态尚未接到此页。 |
| [markdown-new-scraper](https://www.aisdkagents.com/patterns/markdown-new-scraper) | 页面转 Markdown 的地址表单及示例。 | 读取本地 HTML 的标题、段落和列表，预览并下载 Markdown 文件。 | 可从三篇随站 HTML 提取标题、段落、列表并下载 Markdown。公开 Cloudflare markdown.new 将外部网页转换为 Markdown 的请求尚未接到本路由。 |
| [ai-websearch](https://www.aisdkagents.com/patterns/ai-websearch) | 简洁的查询栏和搜索结果区域。 | 排序真实本地页面，返回摘要、匹配数量和可打开的源页面。 | 可搜索随站资料并打开来源。公开 AI SDK 搜索工具调用、在线结果流和来源反馈尚未接到此路由。 |
| [ai-pdf-ingest](https://www.aisdkagents.com/patterns/ai-pdf-ingest) | PDF 上传区、问题输入和分析按钮。 | PDF.js 解码用户文件或自带 PDF，检索文字层并返回页码和可核对的原文。 | 用户可上传 PDF，PDF.js 提取最多 60 页的文字层，关键词命中会显示页号和原文。公开模式还将文档作为模型上下文并支持连续对话，本页目前仅单次检索。 |
| [tool-websearch-claude](https://www.aisdkagents.com/patterns/tool-websearch-claude) | 搜索回答包含引文和来源。 | 生成带编号的本地资料汇总，点选编号能打开该条来源的摘要和原页面。 | 本地答复显示可点选的编号引文和来源。公开 Claude 网搜的结果过滤、搜索类型选择、语言选项及服务端搜索尚未实现。 |
| [tool-websearch-exa](https://www.aisdkagents.com/patterns/tool-websearch-exa) | 搜索问题和按来源归纳的回答。 | 用标题与正文匹配为本地材料排序，显式显示名次和日期，可核查原页。 | 会排列本地命中并显示日期、摘要、链接。公开 Exa API 工具调用与模型流式生成尚未接到此路由。 |
| [tool-websearch-exa-2](https://www.aisdkagents.com/patterns/tool-websearch-exa-2) | 带重点项目的搜索回答及后续输入。 | 显示来源列表，在命中的原文片段中标出匹配词。 | 支持标亮本地匹配片段并核对原文。公开技术组合为 @exalabs/ai-sdk 的 webSearch 和 Claude Sonnet；此页仍按本地字符串匹配。 |
| [tool-websearch-firecrawl](https://www.aisdkagents.com/patterns/tool-websearch-firecrawl) | 问题、使用的来源和抓取内容汇总。 | 搜索后点选结果，展开该来源的完整 Markdown 提取及原文链接。 | 可查本地命中材料，展开完整 Markdown 并打开原页。公开 Firecrawl 接收网址、爬取、生成 Markdown 和结构化抽取的远端调用尚未接到此页。 |
| [markdown-parser-export](https://www.aisdkagents.com/patterns/markdown-parser-export) | 左侧 Markdown 原文，右侧解析预览和导出格式。 | 两栏展示来源、Markdown 原文、七个下载动作和可排序的 H1 章节表。 | 已验收公开浏览器操作：unified/remark 按 H1 或 Setext 一级标题拆分，保留二级标题与代码围栏；来源 URL 可写入 JSON，可排序预览并下载 JSON、CSV、原文与规范化 Markdown、HTML、PDF 和纯文本。桌面和手机实测下载内容及 PDF 正文。 |
| [xlsx-csv-export](https://www.aisdkagents.com/patterns/xlsx-csv-export) | 上传工作簿、工作表选择、行预览和下载。 | 读取 XLS 和 XLSX，拖放后选表、查看实际单元格并下载 CSV 或全表 ZIP。 | 已验收公开浏览器操作：SheetJS 解码真实 XLS 与 XLSX，支持拖放、文件选择、切换工作表及前十二行预览。单表 CSV 与多表 ZIP 均可开关 UTF-8 BOM；双视口实测下载字节、引号、逗号和 Unicode。 |
| [tool-memory-supermemory](https://www.aisdkagents.com/patterns/tool-memory-supermemory) | 记住及召回操作、事实展示和发送输入。 | 新增事实，按关键字召回或删除，在本地刷新后仍能读取。 | 可在浏览器保存、召回或忘记事实，刷新后仍可读。公开的 Supermemory addMemory 和 searchMemories 服务尚未接入，当前为本机存储和关键词匹配。 |
| [local-image-ingest](https://www.aisdkagents.com/patterns/local-image-ingest) | 图像缩略图网格和导入、选择操作。 | 浏览原创图片、解码上传文件，生成缩略图、像素尺寸、色彩及自定义标签，再写入会话索引。 | 可解码上传图像，生成缩略图、尺寸、简单颜色标签并选择预览。本页尚未对精选图片生成模型描述及 caption embedding，也未导出公开描述中的可移植图像索引。 |
| [local-image-search](https://www.aisdkagents.com/patterns/local-image-search) | 搜索输入、示例查询和图像结果网格。 | 按文件名及标签对内置图像和当前浏览器上传项排序，可检查每项尺寸、标签。 | 可按文件名、手工标签或颜色词搜索六张图片和会话上传项。公开模式读取可移植索引并比较 caption embeddings，本页尚无索引导入及向量检索。 |
| [jev-sub-agent-delegation](https://www.aisdkagents.com/patterns/jev-sub-agent-delegation) | 专员委派请求、候选能力和贡献指标。 | 匹配三个本地专员的能力词，比较分数并显示委派建议；零匹配进入人工分诊。 | 可比较三个专员的命中词数、查看首选建议及零命中分诊。公开 Jev choice 同时检查总体置信度及所选概率，只运行通过的专员；本页尚未实现双阈值及专员执行。 |
| [jev-infinite-faq](https://www.aisdkagents.com/patterns/jev-infinite-faq) | 问题列表、可展开回答、自定义提问。 | 输入新问题后匹配工作室手册，追加可展开回答；未命中的问题明确提示无条目。 | 当前追加输入问题与手册答案，未知问题显示无条目。公开模式匹配时展开已有 FAQ、未知时生成有依据的新答案；本页没有 Jev 匹配、已有行复用及新答案生成。 |
| [jev-tool-permissions](https://www.aisdkagents.com/patterns/jev-tool-permissions) | 任务输入、建议权限和工具标签集合。 | 由输入生成允许列表，可逐项添加或撤回，并立即查看允许的工具 JSON。 | 本页按词匹配建议工具，可手动增减并查看允许列表。公开模式先应用确定性允许/拒绝规则，再以一次 Jev 查询判定每个候选的相关性并限制模型可见工具；当前仅改变界面列表。 |
| [code-mode-compare](https://www.aisdkagents.com/patterns/code-mode-compare) | 两种执行方案、实际值和比较动作。 | 对同一账本分别逐条和聚合计算，比较相等的总额、调用次数和实际序列化字节数。 | 当前比较逐条读取与合计收入或件数，并量度消息字节数。公开问题是核对库存能否覆盖未完成订单，模型用一个程序执行两次查找及相减；本页的输入、计算及执行模型均不同。 |
| [jev-aeo-audit](https://www.aisdkagents.com/patterns/jev-aeo-audit) | 问题、样例段落以及按项列出的答案评分。 | 编辑问题和段落，查看答案覆盖、量化信息、归因及首句覆盖四项的通过情况。 | 可编辑问题和段落并看四项规则评分。公开入口接收网址、用 Firecrawl 取得网页，再由 Jev 评估回答区的引用价值；当前须粘贴正文且无这两次服务调用。 |
| [jev-memory](https://www.aisdkagents.com/patterns/jev-memory) | 左侧陈述提交、右侧保存的记忆集合。 | 候选陈述经过批准后进入保存区，可检索和删除；未批准项不出现在召回结果。 | 可手动审批保存、检索和删除事实。公开 Jev 对长期保留、token 预算内召回、过期逐出作三次判断；本页尚无自动判断、预算召回或陈旧项逐出。 |
| [jev-web-context](https://www.aisdkagents.com/patterns/jev-web-context) | 问题输入和选用上下文的比较操作。 | 对同一查询切换检索开关，观察有来源的摘要与无证据状态，并可查阅来源。 | 可对比启用与禁用本地来源后的摘要，查看三篇随站资料。公开流程含 Exa 实时检索、两次 Jev 回答和逐条移除来源的贡献权重；本页尚无这些调用和权重。 |
| [jev-evals](https://www.aisdkagents.com/patterns/jev-evals) | 左栏目标和评分标准，右栏候选回复。 | 从目标拆出规则，逐条评估三个候选回复并显示各自达成的标准数。 | 可从目标拆出评分标准，并对三个固定回答按命中数评分。公开 jev-evals 对每个用例一次评完全部标准，并用基线差分检测小数级退化；本页无实际 Jev、分数基线与差分。 |
| [jev-semantic-clustering](https://www.aisdkagents.com/patterns/jev-semantic-clustering) | 一栏问题或反馈、另一栏主题和成员。 | 修改每行反馈，自动分组后展开查看组内原文和数量；未知内容归入其他。 | 可编辑逐行反馈并展开分组。当前为预设分类词典，公开模式先用嵌入筛选候选对，再以 Jev 布尔判断组成无预置标签的主题，两阶段均待实现。 |

从仓库根目录运行 `node src/agent-utilities/browser-check.mjs http://127.0.0.1:5173/`，检查桌面和 390 像素宽度，或在 URL 后追加需要单独检查的 ID。设置 `SCREENSHOT_DIR` 可保存本地预览。PDF、XLSX、缩略图及资料均为项目自有样例。文档和图像上传仅在当前浏览器处理。

四个 Eve 演示的默认画面列出即将执行的检查。点击 **Run sample** 后，终端报告实际结果，手动操作区仍可独立运行。已在 Chromium 对照公开目录图和本地默认画面，验证桌面与 390 像素布局和通过结果。

## 文件导出器复验

37 条公开详情逐 URL 核对后，表中最后一列区分已能在此路由运行的操作与页面对外描述的特性。本轮针对两个文件导出器重新打开原站详情及公开预览图，并在生产构建中使用 Playwright Chromium 比对桌面 1360×920 和手机 390×844。本站使用原创样本和系统主题；Excel 页保留打开双表示例的额外入口。Markdown 桌面为左右输入和输出卡片，手机纵向排列。Excel 页保留居中的文件拖放区与独立空状态。

| 本地入口 | 可复现实测 |
| --- | --- |
| Markdown 多格式导出 | 输入 Setext 一级标题、二级标题、代码围栏中的井号、粗体及链接。两节输出不受二级标题和围栏影响；表头可双向排序。下载七个文件，核查来源 URL、原始 Markdown 不变、规范化 Markdown、HTML 标签、CSV/纯文本内容，并用 PDF.js 读回 PDF 正文。 |
| Excel 转 CSV | 桌面和手机分别拖入真实 BIFF8 .xls，再打开双表 .xlsx。核查输入类型错误、切换及预览、Unicode、逗号和引号转义；解压全表 ZIP 并比较单表 CSV 和 ZIP 内字节，确认两个导出入口遵循相同的 UTF-8 BOM 选项。 |

从仓库根目录执行以下命令，传入运行中的生产预览 URL。

~~~sh
node src/agent-utilities/exports.browser.mjs http://127.0.0.1:4173/
node src/agent-utilities/browser-check.mjs http://127.0.0.1:4173/
~~~

Excel 解析器固定为 SheetJS Community Edition 0.20.3 官方 tarball，锁文件保存完整性摘要。Markdown 使用 unified、remark 的 CommonMark 解析、字符串化和默认清洗的 HTML 输出；PDF 复用本站同一套 Unicode 排版器。[SheetJS 许可证](../../public/licenses/sheetjs-Apache-2.0.txt)
