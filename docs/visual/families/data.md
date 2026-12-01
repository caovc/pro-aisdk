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
| `confidence-router` | 请求编辑器、预设和人工复核状态与路由区域分开。 | 请求、可切换例子与决策面板分清，显示各部门证据和当前去向，弱证据可转人工复核。模型评分和工单提交待接入。 | [公开缩略图](https://www.aisdkagents.com/patterns/jev-confidence-router) |
| `composite-scorecard` | 加权结果在评分板中用独立刻度呈现。 | 权重调整与评分板并列，指标有分数、权重占比和可访问读数。评审评分取自本地输入，模型评审和版本存储待补。 | [公开缩略图](https://www.aisdkagents.com/patterns/jev-composite-scorecard) |
| `best-of-n-judge` | 同一问题的多个候选各占一张紧凑的结果卡片。 | 将候选、排名和所需关键词覆盖率排在独立卡片中。保留确定性顺序，多模型出稿与评审待接入。 | [公开缩略图](https://www.aisdkagents.com/patterns/jev-best-of-n-judge) |
| `output-verifier` | 问题输入和验证决策分开，结果强调是否可呈现。 | JSON 与来源编辑同验证结果分开，错误或通过使用明确文本和状态色。生成、自动修复和语义验证待接入。 | [公开缩略图](https://www.aisdkagents.com/patterns/jev-output-verifier) |
| `loop-breaker` | 任务与终止决定分离，决定包含停止原因。 | 跟踪调用和步数额度，决定面板显示已用额度、继续或暂停，以及重复序列。真实工具执行和恢复待接入。 | [公开缩略图](https://www.aisdkagents.com/patterns/jev-loop-breaker) |
| `email-tags` | 标签控制与竖直收件列表放在同一页。 | 加入可选演示收件箱，选择邮件可编辑正文并查看标签证据。真实邮箱和标签同步待接入。 | [公开缩略图](https://www.aisdkagents.com/patterns/jev-email-tags) |
| `entity-resolution` | 原始记录和归并对象并列。 | 保留源记录面板，右侧显示候选配对和相似度。商户归并、多字段判定与财务明细待补。 | [公开缩略图](https://www.aisdkagents.com/patterns/jev-entity-resolution) |
| `table-query` | 查询控件在结果行之前，显示筛选和排序。 | 筛选和排序并列，结果独立列出行数、汇总及无结果状态。查询对象用库存样例，自然语言查询和真实数据源待接入。 | [公开缩略图](https://www.aisdkagents.com/patterns/jev-table-query) |

## 文档与数据产物

| 本地 ID | 公开画面观察 | Fieldwork 处理与覆盖缺口 | 参考 |
| --- | --- | --- | --- |
| `format-workbench` | 输入与输出并排，表格预览与导出格式同行。 | 输入输出独立工作区，添加表格预览、预览表头切换与可展开的源输出。保留 CSV、TSV、JSON 导出；Markdown 导出与分隔符自动探测待补。 | [公开缩略图](https://www.aisdkagents.com/patterns/csv-tsv-json-export) |
| `markdown-brief` | 可阅读文档是视觉焦点，编辑或导出动作在周边。 | 添加可读文档面板与标题、摘要、下一步的同步预览，保留 Markdown 下载和源码展开。模型生成、通用 Markdown 渲染和版本流待接入。 | [公开缩略图](https://www.aisdkagents.com/patterns/agent-text-artifact) |
| `data-bars` | 面板包含摘要指标、图表及数据明细。 | 将柱状图和合计放在独立结果区，下面保留原始行编辑与 CSV 导出。模型驱动的财务分析、时间序列与多图联动待补。 | [公开缩略图](https://www.aisdkagents.com/patterns/ai-artifact-chart) |
| `chunk-inspector` | 一份文档用若干策略切分，从查询进入排名。 | 增加查询框和实例，比较定宽、词边界、段落三种切分，按同词数量做本地排名。向量嵌入与余弦相似度待接入。 | [公开缩略图](https://www.aisdkagents.com/patterns/local-rag-chunk-compare) |
| `document-extract` | 本地原创条目。 | 编辑源文档与查看去重匹配分区，支持文件打开和结果下载。提取规则目前覆盖 24 小时时刻与邮箱。 | [本地演示](https://caovc.github.io/pro-aisdk/#document-extract) |

生产构建的 21 个路由已在 Chromium 的 1366 px 和 390 px 宽度下渲染，浏览器无运行错误，页面无横向溢出。宽表格在自身区域滚动。验证了聊天输入与上下文的组合操作、6 个导入交互，以及 13 个决策和产物交互。读取了 7 份浏览器下载结果，覆盖导入、表格、文档和派生列。导入与派生规则另有独立的算法测试。[批量导入说明](../../../src/imports/README.md)
