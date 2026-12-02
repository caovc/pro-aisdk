# 数据、导入与决策演示的浏览器复核

检查了 21 个 Fieldwork 路由。公开参考来自 Chromium 中可见的目录卡片与 block 缩略图，涵盖 20 个有对应条目的演示。公开图片用于核对交互结构和信息层级。Fieldwork 使用自有数据、文案和样式，文件提取演示为本地原创条目。

原始浏览器证据在本次运行的 `/tmp/fw-vr/public/` 与 `/tmp/fieldwork-data-base/`，修订后的截图在 `/tmp/fieldwork-data-final/`。文件名与表中的路由 ID 一致，公开端使用参考链接末尾的 ID。聊天框和上下文卡片另有 `/tmp/fieldwork-upstream-{prompt-input,context-window}.png` 与 `/tmp/fieldwork-local-{prompt-input,context-window}.png`。这些截图用于审核。公开目录只证明各图中可见的布局和状态。

## 输入与使用量

| 本地 ID | 公开画面观察 | Fieldwork 处理与覆盖缺口 | 参考 |
| --- | --- | --- | --- |
| `prompt-input` | 双层输入框把消息和底部附件、发送动作分开，下方可切换轮廓密度。 | 独立输入卡片与附件区，支持键盘选择 `@` 来源和 `/` 动作、紧凑或宽松高度、发送和停止。来源检索、命令执行与文件上传待接入。 | [公开卡片](https://www.aisdkagents.com/ai-components/prompt-input) |
| `context-window` | 会话预设、容量比例、彩色单元矩阵、文件展开和压缩动作集中于一张卡片。 | 加入几何矩阵和按源分类的用量，文件可展开。切换场景、压缩或清空模拟会话并调整文件预算。实测模式用 GPT‑4 或 GPT‑4o 的分词器读取文件和队列记录，输出预留单列。实时服务端历史同步仍待接入。[实测记录](queue-context.md) | [公开卡片](https://www.aisdkagents.com/ai-components/context-window) |

## 批量导入

| 本地 ID | 公开画面观察 | Fieldwork 处理与覆盖缺口 | 参考 |
| --- | --- | --- | --- |
| `file-import` | 导入摘要、表格预览和继续操作在同一张卡片中，文件或状态有单独切换。 | 已验证 CSV、TSV、JSON、真实多表 XLSX、分隔符和编码选择、坏文件重试。待自动推断表头所在行及列类型，并为猜测编码、乱码和不规则行提供逐项修复建议。本站 XLSX 解析使用工作簿库。 | [公开卡片](https://www.aisdkagents.com/ai-components/file-import) |
| `column-mapper` | 映射逐行呈现，低置信字段有待检查标识。 | 已验证表头别名、邮件值推断和手动映射预设。待逐列显示模型匹配置信度、样本值与原因，流式返回结构化匹配，并提供可复用的 Output.object schema 和提示。 | [公开卡片](https://www.aisdkagents.com/ai-components/column-mapper) |
| `import-review` | 首屏先给行状态总览，再显示可编辑的问题值。 | 已验证重复合并、修改、排除、JSON 下载及本机幂等入库。待记录每项自动清理并可单独撤销、Enter 跳下一处、模型建议修复，以及分别导出纳入与跳过的 CSV。 | [公开卡片](https://www.aisdkagents.com/ai-components/import-review) |
| `enrichment-grid` | 批量结果在网格中分步出现，操作栏显示已处理行数。 | 已验证逐单元异步处理、可暂停/刷新恢复、定向重试和保留人工覆盖。待支持大表虚拟滚动、方向键导航和复制、并排多 AI 列，以及消费 SDK 自定义数据流。 | [公开卡片](https://www.aisdkagents.com/ai-components/enrichment-grid) |
| `ai-column-create` | 提示词编辑区与试运行预览分开，底部提供创建动作。 | 已接入任意提示与本地 Gateway 的前三行试跑。待补多列 {{Column}} 占位符补全和未知列提示、按列配置模型与文本/数字/布尔/枚举输出类型。 | [公开卡片](https://www.aisdkagents.com/ai-components/ai-column-create) |
| `cell-inspector` | 检查器在顶层突出结果、依据和再次运行。 | 已验证来源、状态、十条本标签历史、手动覆盖和重新运行。待从 SDK 结果展示真实引用、推理与 token/费用，显示提示中的行值并支持 J/K 切行及枚举编辑。 | [公开卡片](https://www.aisdkagents.com/ai-components/cell-inspector) |

## 决策流程

| 本地 ID | 公开画面观察 | Fieldwork 处理与覆盖缺口 | 参考 |
| --- | --- | --- | --- |
| `confidence-router` | 请求编辑器、预设和人工复核状态与路由区域分开。 | 物流请求进入对应泳道，含糊请求转人工。调高阈值后账务请求可暂缓分派，空白输入不能提交。 路由分数来自本地词汇规则；接入经标定的模型评分及实际团队收件箱。 | [公开缩略图](https://www.aisdkagents.com/patterns/jev-confidence-router) |
| `composite-scorecard` | 加权结果在评分板中用独立刻度呈现。 | 完整备注可评至 100 分，稀疏备注转入待核。支持按维度调权；权重全为零时要求修正。 评分及手工覆盖为本地规则，需接入在真实样本上标定的独立评估器。 | [公开缩略图](https://www.aisdkagents.com/patterns/jev-composite-scorecard) |
| `best-of-n-judge` | 同一问题的多个候选各占一张紧凑的结果卡片。 | 编辑并排候选，检查平分时保持草稿顺序和首项高亮，清除候选后显示空状态。 候选是预设或手动输入，评价使用指定术语；需要真实候选生成和模型评审。 | [公开缩略图](https://www.aisdkagents.com/patterns/jev-best-of-n-judge) |
| `output-verifier` | 问题输入和验证决策分开，结果强调是否可呈现。 | 未知来源触发修订，有证据的记录通过；62% 置信声明被拦截，无效 JSON 显示错误，预设重试可得到新记录。 置信值由输入声明，重试只用两条已有事实；需要验证任意回答及远端引用的真实性。 | [公开缩略图](https://www.aisdkagents.com/patterns/jev-output-verifier) |
| `loop-breaker` | 任务与终止决定分离，决定包含停止原因。 | 正常轨迹执行到答复，重复工具调用四步后停止并禁用追加；一步的预算会阻止后续操作。 完成判定依赖轨迹的显式信号；实际检索、非确定性循环和完成度评分待接入。 | [公开缩略图](https://www.aisdkagents.com/patterns/jev-loop-breaker) |
| `email-tags` | 标签控制与竖直收件列表放在同一页。 | 为五封原创邮件打标签，按账务筛选得到两封；将未分类的邮件编辑成排程请求，标签和计数同步变更。 接入真实邮箱及学习型分类器，并校准多标签与歧义输入。 | [公开缩略图](https://www.aisdkagents.com/patterns/jev-email-tags) |
| `entity-resolution` | 原始记录和归并对象并列。 | 比较组织记录，链接、撤销或跳过候选；提高阈值会移除弱匹配，也可在单一来源内找重复记录。 使用本地字符三元组；外部记录合并、账单摄取和消费汇总待接入。 | [公开缩略图](https://www.aisdkagents.com/patterns/jev-entity-resolution) |
| `table-query` | 查询控件在结果行之前，显示筛选和排序。 | 筛选西区笔记本得一行、共 84 美元；显示不匹配项可检查五行标记，空结果和重置排序均可复验。 本地关键词和固定库存字段不覆盖任意业务意图、财务排序或外部数据库。 | [公开缩略图](https://www.aisdkagents.com/patterns/jev-table-query) |

## 文档与数据产物

| 本地 ID | 公开画面观察 | Fieldwork 处理与覆盖缺口 | 参考 |
| --- | --- | --- | --- |
| `format-workbench` | 公开预览将输入类型、分隔符和表头放在左栏，将输出格式和表格放在右栏。本站保持双栏并增加文件入口、命名记录选项和多页预览，手机堆叠显示。 | CSV、TSV、JSON 可粘贴或从本地 UTF-8 文件流读取。最多取 16 条逻辑记录检测分隔符，预览可翻页。浏览器导入九条含嵌套对象、数组、数值、布尔和 null 的记录，翻到第九条并将下载的 JSON 与原始结构逐项比对，也验证了带引号换行的 TSV 和无效输入。 单文件限 1 MB，最终表格在内存中处理。CSV/TSV 单元格是文本；记录转平面表时子对象与数组保留为 JSON 单元格。未提供无限流或跨文件联结。 | [公开缩略图](https://www.aisdkagents.com/patterns/csv-tsv-json-export) |
| `markdown-brief` | 公开文本产物默认突出文档标题、任务和正文，背景对话退居后方。本站保留原创纸张预览、淡化背景，新加完整 Markdown 编辑、文件导入及非破坏式版本选择。 | 保留原有标题、任务与概述的快速编辑，同时支持导入和编辑完整 Markdown。浏览器确认表格和加粗文本实际渲染，下载内容逐字节还原，并在刷新后恢复任一已存修订。可配置本地 Gateway 生成需确认的 Markdown 草稿。 最多保留 30 个设备内修订；跨设备协作、冲突合并、服务器版本库与外部模型的实际回答质量仍待验证。 | [公开缩略图](https://www.aisdkagents.com/patterns/agent-text-artifact) |
| `data-bars` | 公开财务产物以蓝色趋势图、指标和逐期收支明细为主。本站将原来的紫色图线改为蓝色，加入可选月份与逐行账目，支持小额美元显示。 | 可导入按月表、含正负金额的交易流水或独立 Debit/Credit 列，按分汇总每月收入和支出。折线/柱状图和收支明细共用选中月份，跨刷新保存。浏览器验证 2000 美元收入与 725 美元支出、导出 CSV 以及无效日期不会覆盖上次成功导入。 由用户提供 CSV/TSV，不连接银行账号；单币种美元，最多 1 万笔或 120 个月。实时银行同步、多币种汇率和模型驱动分析仍开放。 | [公开缩略图](https://www.aisdkagents.com/patterns/ai-artifact-chart) |
| `chunk-inspector` | 公开查询卡片在标题旁显示块数，下方有预设问题和圆形提交。本站调整为轻边框紧凑卡片与圆形提交，保留带匹配词和余弦值的三栏结果；高级评测折叠在设置中。 | 三种切块策略可在 TF–IDF 和上传的等长词向量上比较。导入自有词向量后，查询 grove 命中没有该词的 orchard 段落；一条命中、一条未命中的金标集在下载报告中返回 [1, null] 和 0.50 MRR。支持自定义标注和逐策略导出。 词向量由用户提供，格式为 word2vec/GloVe 文本。演示使用词向量平均与余弦距离；未附训练语料、上下文嵌入服务或具代表性的生产评测集。 | [公开缩略图](https://www.aisdkagents.com/patterns/local-rag-chunk-compare) |
| `document-extract` | 这是本站原创工具，没有对应公开预览。本轮扩展原双栏输入与结果面板，增加文件读取状态和取消入口，来源证据明确标注 PDF 页及文本行。 | 支持 UTF-8 文本、Markdown、原生 PDF 和扫描 PDF。浏览器从 PDF 第 1 页的 10:30 读取页号、行列和原文证据，对真实扫描页执行本地 OCR 并识别 blue lantern；支持去重时间、邮箱、有效 ISO 日期和币额，下载逐次命中 JSON。 本地 OCR 使用英语语言包；PDF 限 12 页、12 MB，输出最多 6 万字符。任意实体识别、复杂表格重建与多语 OCR 尚未提供。 | [本地演示](https://caovc.github.io/pro-aisdk/#document-extract) |

生产构建的 21 个路由已在 Chromium 的 1366 px 和 390 px 宽度下渲染，浏览器无运行错误，页面无横向溢出。宽表格在自身区域滚动。验证了聊天输入与上下文的组合操作、6 个导入交互，以及 13 个决策和产物交互。读取了 7 份浏览器下载结果，覆盖导入、表格、文档和派生列。导入与派生规则另有独立的算法测试。[批量导入说明](../../../src/imports/README.md)

本轮额外在 1150px 和 390px 浏览器复核以上五个早期产物；原站四个公开预览均直接打开，原创识别工具没有公开映射。下载回读覆盖 JSON、Markdown、收支 CSV、基准报告及 PDF 来源证据。[复验命令](../../../src/artifacts/README.md) · [五条浏览器流程](../../../src/artifacts/browser-check.mjs)
