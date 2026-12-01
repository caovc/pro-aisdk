# 免费 Block 源码与本地网关设置入口

本次逐一查看 30 个免费 Block 的公开目录图，并与同一条目在本站的源码面板截图并排检查。公开图展示终端用户界面，本站静态入口提供来源、下载、安装预演命令、文件和宿主要求。下表记录每张图里可见的结构，以及后续可执行的验收任务。另列一条网关配置入口。源码包是否可以在独立宿主执行，须通过实际运行验收。[源码清单及许可证](../../../src/free-blocks/items.json) · [完整视觉台账](../../visual-review.json)

| 本地入口 | 实际看见的公开画面 | 可交付的下一步 |
| --- | --- | --- |
| [`gateway-chat`](https://www.aisdkagents.com/patterns/basics-generate-text) | 参考图把用途说明放在输入框上方，右下角直接显示字符数和发送按钮。本站的静态版本呈现本机启动命令、环境变量名称和可用的流式演示链接。 | 运行本地 API，填写网关凭证，验证发送、停止、无效凭证和网络失败。 |
| [`free-chat-gpt`](https://www.aisdkagents.com/patterns/chat-gpt) | 可见多段回答、项目列表、代码块和底部输入工具。 | 在宿主运行聊天页面，验证代码块、长回答滚动和下一轮发送。 |
| [`free-chat-claude`](https://www.aisdkagents.com/patterns/chat-claude) | 偏暖的单列消息区中出现提问、分节回答和底部输入栏。 | 运行固定样例，检验长回答、发送状态和移动输入区。 |
| [`free-chat-grok`](https://www.aisdkagents.com/patterns/chat-grok) | 浅色单栏中可见右对齐提问、标题分级的回答和贴底工具栏。 | 挂载适配的会话样例，验证问答顺序、工具栏和重发。 |
| [`free-basics-generate-speech-openai`](https://www.aisdkagents.com/patterns/basics-generate-speech-openai) | 朗读文本占据上方输入区域，下方并列音色选择与生成按钮。 | 在服务器接入语音 API 和限流器，增加文本、音色、播放、失败和重试的演示。 |
| [`free-basics-transcribe-openai`](https://www.aisdkagents.com/patterns/basics-transcribe-openai) | 音频输入与浅色操作条上下排列，输出区域初始留白。 | 接入音频文件选择和转录结果视图，验证无输入、失败与重试。 |
| [`free-basics-generate-text`](https://www.aisdkagents.com/patterns/basics-generate-text) | 图标和用途居中，底部输入框显示空提示、字数和发送。 | 运行输入、字符上限、服务端生成和错误状态。 |
| [`free-basics-stream-text`](https://www.aisdkagents.com/patterns/basics-stream-text) | 初始视图为居中标题和带计数、发送圆钮的空输入框。 | 挂载流式输出并检查取消、增量片段及中断后的重试。 |
| [`free-basics-stream-object`](https://www.aisdkagents.com/patterns/basics-stream-object) | 居中标题下有已填写提示词和实时字数区域。 | 显示逐步生成的结构字段，测试无效中间值与最终校验。 |
| [`free-basics-generate-object-openai`](https://www.aisdkagents.com/patterns/basics-generate-object-openai) | 结果按名称与材料说明排列成多张纵向卡片。 | 运行 OpenAI 的 schema 输出，在站内渲染有效结果、空列表和验证失败。 |
| [`free-basics-generate-object-claude`](https://www.aisdkagents.com/patterns/basics-generate-object-claude) | 各结果由单独带小图标的行组成，包含标题和多行说明。 | 挂载 Claude 结果列表，检验长字段、解析失败和重新生成。 |
| [`free-basics-generate-object-google`](https://www.aisdkagents.com/patterns/basics-generate-object-google) | 列表逐行显示对象名称与材料、步骤两个字段。 | 接通 Gemini 的结构化输出，验证缺失字段和结果列表。 |
| [`free-basics-generate-image-openai`](https://www.aisdkagents.com/patterns/basics-generate-image-openai) | 居中模型标题、描述与预填图像提示词输入框，右下显示字数与提交。 | 增加图像请求、等待、输出和失败重试，验收 OpenAI 返回的图片。 |
| [`free-basics-generate-image-fal`](https://www.aisdkagents.com/patterns/basics-generate-image-fal) | 居中用途说明下面是预填文本提示词和圆形提交按钮。 | 挂载 Fal 提示词表单，验证实际图片、错误消息与重试。 |
| [`free-basics-generate-image-grok`](https://www.aisdkagents.com/patterns/basics-generate-image-grok) | 左对齐标题、小标签和嵌在白色面板内的提示词编辑框。 | 用 Grok 图像端点检验等待、结果预览和错误反馈。 |
| [`free-basics-generate-image-google`](https://www.aisdkagents.com/patterns/basics-generate-image-google) | 浅色面板的标题在左上，预填提示词框内有字数与蓝色箭头。 | 挂载 Gemini 图像表单，检验输入修改、完成状态和失败回退。 |
| [`free-basics-generate-speech-elevenlabs`](https://www.aisdkagents.com/patterns/basics-generate-speech-elevenlabs) | 上方为多行文本，下方并列音色选择和蓝色生成按钮。 | 接入 ElevenLabs 动作，验证音色选择、语音生成和播放。 |
| [`free-basics-transcribe-elevenlabs`](https://www.aisdkagents.com/patterns/basics-transcribe-elevenlabs) | 短音频播放器带进度轴，提交按钮在播放器下方。 | 增加浏览器音频操作区，验证提交、服务端转录和结果展示。 |
| [`free-basics-tool-search-exa`](https://www.aisdkagents.com/patterns/basics-tool-search-exa) | 公开画面主要是纵向搜索命中列表，标题后带蓝色来源链接。 | 用 Exa 搜索构建可点击来源列表，检查无命中、错误和重试。 |
| [`free-basics-tool-search-firecrawl`](https://www.aisdkagents.com/patterns/basics-tool-search-firecrawl) | 分节的搜索摘要包含项目列表和内嵌来源链接。 | 渲染 Firecrawl 的摘要、引用和空结果，验证服务异常反馈。 |
| [`free-basics-tool-scrape-cheerio`](https://www.aisdkagents.com/patterns/basics-tool-scrape-cheerio) | 抓取结果按组展示长链接列表。 | 挂载 URL 输入与结果分组，验证 HTML 解析、请求失败与空结果。 |
| [`free-basics-tool-scrape-jina`](https://www.aisdkagents.com/patterns/basics-tool-scrape-jina) | 正文由多个段落和项目符号组成，抓取结果以阅读视图排列。 | 加入目标 URL、抓取状态和结构化阅读视图，并验证 Jina 返回结果。 |
| [`free-basics-tool-scrape-markdown-new`](https://www.aisdkagents.com/patterns/basics-tool-scrape-markdown-new) | 公开结果混合分节标题、列表与链接。 | 渲染 Markdown 提取结果、原始来源和异常状态，验收长文本。 |
| [`free-jev-action-gate`](https://www.aisdkagents.com/patterns/jev-action-gate) | 顶部可选操作按钮成组排列，下方留出判断结果和说明区域。 | 运行操作选择、风险判断和拒绝路径，验证服务端检查。 |
| [`free-jev-confidence-router`](https://www.aisdkagents.com/patterns/jev-confidence-router) | 紧凑的分类输入区与下方多区域路由结果画布分开。 | 挂载分类输入和分流结果，验证阈值边界与回退。 |
| [`free-jev-search-filter`](https://www.aisdkagents.com/patterns/jev-search-filter) | 过滤输入、示例选项置顶，底部铺开一组可筛选物件。 | 运行交互式筛选视图，验证多条件和零命中。 |
| [`free-wdk-workflows-evaluator-workflow`](https://www.aisdkagents.com/patterns/wdk-workflows-evaluator-workflow) | 节点在宽画布上横向连接，另有一层评估分支。 | 挂载工作流运行画布，显示生成、评估与再次执行的结果。 |
| [`free-wdk-workflows-orchestrator-worfklow`](https://www.aisdkagents.com/patterns/wdk-workflows-orchestrator-worfklow) | 横向流程中有多个并列子节点，再合并到右侧节点。 | 提供协调器执行记录，验证子任务拆分、聚合和失败恢复。 |
| [`free-wdk-workflows-parallel-worfklow`](https://www.aisdkagents.com/patterns/wdk-workflows-parallel-worfklow) | 流程从起点分成多个平行节点，再汇聚为一次输出。 | 运行并行任务，展示各分支状态及一个分支失败时的合并策略。 |
| [`free-wdk-workflows-routing-worfklow`](https://www.aisdkagents.com/patterns/wdk-workflows-routing-worfklow) | 分类节点引出多条备选路径，再回到收敛节点。 | 运行输入路由，标出实际采用的分支，检验无匹配时的回退。 |
| [`free-wdk-workflows-sequential-worfklow`](https://www.aisdkagents.com/patterns/wdk-workflows-sequential-worfklow) | 主链由多张横向连接的步骤卡组成，上方还有附属节点。 | 运行顺序流程并展示每步输入输出，验证失败后从指定步骤继续。 |
