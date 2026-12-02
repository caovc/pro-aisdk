# 数据、导入与决策演示的浏览器复核

检查了 21 个 Fieldwork 路由。公开参考来自 Chromium 中可见的目录卡片与 block 缩略图，涵盖 20 个有对应条目的演示。公开图片用于核对交互结构和信息层级。Fieldwork 使用自有数据、文案和样式，文件提取演示为本地原创条目。

原始浏览器证据在本次运行的 `/tmp/fw-vr/public/` 与 `/tmp/fieldwork-data-base/`，修订后的截图在 `/tmp/fieldwork-data-final/`。文件名与表中的路由 ID 一致，公开端使用参考链接末尾的 ID。聊天框和上下文卡片另有 `/tmp/fieldwork-upstream-{prompt-input,context-window}.png` 与 `/tmp/fieldwork-local-{prompt-input,context-window}.png`。这些截图用于审核。公开目录只证明各图中可见的布局和状态。

## 输入与使用量

| 本地 ID | 公开画面观察 | Fieldwork 处理与覆盖缺口 | 参考 |
| --- | --- | --- | --- |
| `prompt-input` | 双层输入框把消息和底部附件、发送动作分开，下方可切换轮廓密度。 | 独立输入卡片与附件区，支持键盘选择 `@` 来源和 `/` 动作、紧凑或宽松高度、发送和停止。来源检索、命令执行与文件上传待接入。 | [公开卡片](https://www.aisdkagents.com/ai-components/prompt-input) |
| `context-window` | 会话预设、容量比例、彩色单元矩阵、文件展开和压缩动作集中于一张卡片。 | 加入几何矩阵和按源分类的用量，文件可展开。切换场景、压缩或清空模拟会话并调整文件预算。真实 tokenizer 和服务端历史同步待接入。 | [公开卡片](https://www.aisdkagents.com/ai-components/context-window) |

## 批量导入

| 本地 ID | 公开画面观察 | Fieldwork 处理与覆盖缺口 | 参考 |
| --- | --- | --- | --- |
| `file-import` | 导入摘要、表格预览和继续操作在同一张卡片中，文件或状态有单独切换。 | 预览优先，增加文件名与格式摘要，原始文本编辑可展开。支持 CSV、TSV、字符串数组 JSON。XLSX、编码改选与大文件待补。 | [公开卡片](https://www.aisdkagents.com/ai-components/file-import) |
| `column-mapper` | 映射逐行呈现，低置信字段有待检查标识。 | 目标字段与来源下拉逐行配对，标识建议、手动、必需和跳过，保留映射预览。匹配机制是确定性别名，动态 schema 与模型匹配待接入。 | [公开卡片](https://www.aisdkagents.com/ai-components/column-mapper) |
| `import-review` | 首屏先给行状态总览，再显示可编辑的问题值。 | 添加就绪、问题、重复和排除计数，把复核状态移到可编辑字段之前。已验证错误修复和接受数据导出，后端导入事务待接入。 | [公开卡片](https://www.aisdkagents.com/ai-components/import-review) |
| `enrichment-grid` | 批量结果在网格中分步出现，操作栏显示已处理行数。 | 显示真实已运行进度、部分完成初态、可编辑源值和可检查的结果；手动修改在批量重跑时保留。异步执行、模型与并发控制待接入。 | [公开卡片](https://www.aisdkagents.com/ai-components/enrichment-grid) |
| `ai-column-create` | 提示词编辑区与试运行预览分开，底部提供创建动作。 | 将指令独立分组，保留三行预览与规则示例，支持空名、重名和无效指令校验。任意提示词、真实模型与预算估算待实现。 | [公开卡片](https://www.aisdkagents.com/ai-components/ai-column-create) |
| `cell-inspector` | 检查器在顶层突出结果、依据和再次运行。 | 检查器移到数据表之前，强调输出和依据，源值与运算可展开；支持修复错误、重新执行与结果编辑。服务端轨迹和持久化版本待补。 | [公开卡片](https://www.aisdkagents.com/ai-components/cell-inspector) |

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
| `format-workbench` | 输入与输出并排，表格预览与导出格式同行。 | 在双栏转换器读取带引号的 CSV/TSV、分号表与 JSON 记录，自动识别分隔符及表头，导出转义的 Markdown，拒绝行长不齐的输入。 分隔符识别仅抽样首条逻辑记录；需验证嵌套 JSON、流式文件和大数据量。 | [公开缩略图](https://www.aisdkagents.com/patterns/csv-tsv-json-export) |
| `markdown-brief` | 可阅读文档是视觉焦点，编辑或导出动作在周边。 | 进入时显示原创文档；编辑标题、摘要与任务，保存修订，下载对应 Markdown，再恢复、关闭和重新打开。 接入模型起草、通用 Markdown 编辑及持久版本库。 | [公开缩略图](https://www.aisdkagents.com/patterns/agent-text-artifact) |
| `data-bars` | 面板包含摘要指标、图表及数据明细。 | 编辑六个月的收入和支出，核对净额、月度及平均现金消耗和资金跑道；切换折线/柱图，添加月份并导出实际 CSV。 接入真实财务账户、模型分析及远端产物更新。 | [公开缩略图](https://www.aisdkagents.com/patterns/ai-artifact-chart) |
| `chunk-inspector` | 一份文档用若干策略切分，从查询进入排名。 | 输入查询或选择预设，以本地 TF–IDF 稀疏向量及余弦相似度比较三类分块的最佳段落与匹配词；替换原文后可重新查询。 接入学习型语义嵌入，并建立带标注的相关性基准。 | [公开缩略图](https://www.aisdkagents.com/patterns/local-rag-chunk-compare) |
| `document-extract` | 本地原创条目。 | 上传文本、定位同一时间或邮箱的全部原文行，并导出去重结果；已测试重复位置的高亮和下载值。 补充 OCR 与通用实体抽取。该原创工具没有直接对应的公开目录项。 | [本地演示](https://caovc.github.io/pro-aisdk/#document-extract) |

生产构建的 21 个路由已在 Chromium 的 1366 px 和 390 px 宽度下渲染，浏览器无运行错误，页面无横向溢出。宽表格在自身区域滚动。验证了聊天输入与上下文的组合操作、6 个导入交互，以及 13 个决策和产物交互。读取了 7 份浏览器下载结果，覆盖导入、表格、文档和派生列。导入与派生规则另有独立的算法测试。[批量导入说明](../../../src/imports/README.md)
