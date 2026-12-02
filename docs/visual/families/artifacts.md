# 地图、图表与文档产物的浏览器复核

这六个入口使用原创数据和文案。Chromium 中打开公开目录提供的预览图，随后以 1360px 和 390px 比较本站生产构建。文档产物的 21 个演示共用 ReUI Card、Button、Input 和 Textarea；每个示例使用自己的编辑和导出逻辑。

| 本站与公开参考 | 画面比对 | 已验证操作 | 剩余差异 |
| --- | --- | --- | --- |
| [agent-map-artifact](https://caovc.github.io/pro-aisdk/#agent-map-artifact) · [公开画面](https://www.aisdkagents.com/patterns/agent-map-artifact) | 公开预览在浅色街区底图上并排显示蓝色区域和紫色路线。本站降低原创底图饱和度，扩大两个并排区域，保留可选择的路点与图层控制，并另设真实经纬度模式。 | 地图区域可拖动顶点、数值微调、插入或删除边界点、校验自交、撤销草稿、JSON 导入导出及刷新恢复。Geographic 工作区投影 WGS84 GeoJSON，在连通路径上按地表距离计算最短路线并导出。XYZ 瓦片、署名与地址查询使用受控 HTTP 服务完成交互测试。 | 演示自带原创场地和小型路径网络。全球地理编码和瓦片需要提供兼容服务，线上可用性与授权取决于配置。交通限制、分时路权、多模式导航尚未实现。 |
| [agent-mermaid-artifact](https://caovc.github.io/pro-aisdk/#agent-mermaid-artifact) · [公开画面](https://www.aisdkagents.com/patterns/agent-mermaid-artifact) | 公开卡片中央为紧凑纵向图、细连接线、菱形与分叉。本站用正式 Mermaid 自动排布，默认窄幅纵向并适配画布，仍使用自有流程示例。 | 官方 Mermaid 12.4.1 在隔离 iframe 渲染，支持子图、样式、循环、不同方向、序列图及原生布局，按画布宽高适配。实测导出 SVG 的实际节点、箭头、子图和序列文本，同时验证无效源码与 390px 画布缩放。 | 文档内配置、外部资源和第三方插件受渲染沙箱限制。未穷举上游所有图种、超大图性能和复杂布局。 |
| [agent-slides-artifact](https://caovc.github.io/pro-aisdk/#agent-slides-artifact) · [公开画面](https://www.aisdkagents.com/patterns/agent-slides-artifact) | 公开图含五列编号行、单页白底画布、编辑和预览切换、上下页与页码。本站按此改为左索引右画布，手机使用双列索引以节省高度。 | 五页缩略索引、拖动及按钮排序、主题、可编辑大纲生成、全屏式键盘演示、刷新恢复，以及 HTML/PPTX 下载均可用。下载的六页中英混排 PPTX 已经 python-pptx 打开核对文本、LibreOffice 渲染为六页 PDF。本地 Gateway 可生成待确认的大纲。 | 富媒体、动画、桌面 PowerPoint 的全面兼容性及模型真实输出质量需要验证。GitHub Pages 本身无法托管模型服务。 |
| [agent-document-editor](https://caovc.github.io/pro-aisdk/#agent-document-editor) · [公开画面](https://www.aisdkagents.com/patterns/agent-document-editor) | 公开图将可阅读文档置于中央并在外围提供编辑和历史入口。本站从默认表单改为阅读画布，结构沿用原创活动简报。 | 默认阅读页显示标题、段落、加粗和项目列表。编辑区支持选中标记格式、替换、注释、定位与解决。草稿和最多 50 次修订含对应注释可刷新恢复，浏览器实测还原已解决的注释。配置本地 Gateway 后可先预览模型草稿再采用。 | 远端版本库、实时多人编辑和完整富文本互换尚未实现；带密钥模型的实际输出仍需单独验证。 |
| [agent-pdf-artifact](https://caovc.github.io/pro-aisdk/#agent-pdf-artifact) · [公开画面](https://www.aisdkagents.com/patterns/agent-pdf-artifact) | 公开图由生成输入和 PDF 预览组成。本站保留可编辑标题、正文和独立预览区，在工具区新增主动选择的模型草拟。 | 本地 Gateway 的模型文本流可生成 PDF 正文草稿，采用后仍可编辑再导出。浏览器通过受控 AI SDK UIMessageStream，读取下载 PDF 并核对流式返回的正文。 | 现有直接下载使用基础 PDF 字体，复杂排版、嵌入 Unicode 字体与真实供应商模型验证仍开放。 |
| [agent-docx-artifact](https://caovc.github.io/pro-aisdk/#agent-docx-artifact) · [公开画面](https://www.aisdkagents.com/patterns/agent-docx-artifact) | 公开预览将 Word 内容与生成输入并列。本站保留左右编辑和预览，新增与 PDF 一致的本地模型生成及采用入口。 | 本地 Gateway 可将简报转换为可审阅的流式正文，再采用、编辑、生成预览并导出原生 Word 文档。浏览器验证原有导出仍可实际打开读取。 | Word 高级模板、复杂富文本、嵌入图片、表格以及真实模型输出质量尚需验证。 |

生产构建的 21 个入口均经过 Chromium 交互及手机回归。真实模型需要服务器密钥，测试中以可检查的 HTTP 流验证前端对接；制图、编辑、离线寻路、本地文件导出均可在静态网站运行。[完整模块台账](../../../src/artifact-patterns/README.md) · [浏览器复验脚本](../../../src/artifact-patterns/artifacts.browser.mjs)
