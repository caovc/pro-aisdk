# 免费聊天 Block 与文本示例

## 三个免费聊天 Block

2026 年 12 月 2 日，Chromium 在 1360 × 920 和 390 × 844 打开三个原站详情页，并将公开目录的首图与本站构建并排查看。三份原始免费注册表均只有一个页面实现，使用内置回复数组；没有网络请求。附件动作发出提示，麦克风按钮改变选中状态，模型菜单修改本地选项。三个实时注册表的 SHA-256 均与本仓库记录相符。[来源与摘要](../../src/free-blocks/items.json)

| Block | 公开前端验收范围 | 本站的差异 |
| --- | --- | --- |
| [ChatGPT · 公开页](https://www.aisdkagents.com/patterns/chat-gpt) · [演示](https://caovc.github.io/pro-aisdk/#free-chat-gpt) | 右侧问题、分节回答与代码、来源、替代版本、快捷提示直接提交、文件入口、来源模式、语音模式和底部编辑器。 | 原创项目交接笔记替代品牌内容，来源检索匹配本地材料。语音模式接受输入的转录文本并生成较短回复。 |
| [Chat Claude · 公开页](https://www.aisdkagents.com/patterns/chat-claude) · [演示](https://caovc.github.io/pro-aisdk/#free-chat-claude) | 暖色阅读面、衬线回答、来源和版本切换、三档选择、文件和设置操作、只发送附件。 | 三档为本地回复配置。可展开详细笔记，配置 Gateway 后可以用服务端的模型处理文本。 |
| [Chat Grok · 公开页](https://www.aisdkagents.com/patterns/chat-grok) · [演示](https://caovc.github.io/pro-aisdk/#free-chat-grok) | 浅灰会话区、右侧提问、分级回答、来源/复核工具、两档选择、语音状态、文件入口与版本导航。 | 使用原创笔记检索与复核清单。实际浏览器模型与 Gateway 可单独切换。 |

两个视口都验证了三条路由的以下行为。

- 展开依据，下载来源笔记，前后切换两版回答。长对话可向上阅读并跳回最新回复。
- 新建会话，提交 Markdown 附件，刷新后恢复，切换两个会话并返回。新问题能引用前一轮附件第 81 行。TXT、Markdown 和 CSV 每轮最多两份，每份最多 8 KiB。
- 停止正在输出的 SDK 流，保留部分文本，再生成完成答案。三条路由均通过实际本地 HTTP 服务注入受控模型，验证错误提示、重试、增量结果和模型收到此前轮次中拆为两段传输的完整文本。
- 通过照片和拍照两个文件选择入口导入图像并读取尺寸。浏览器可生成缩略图。屏幕选取的消费流程使用浏览器画布的 MediaStream 复验。只发送图像时，聊天记录保留缩略图，文本模型收到文件描述。
- 从页面下载含 MIT 许可及原创界面的适配 registry JSON。安装说明另有上游原始注册包链接。本站运行的 React 实现、聊天历史、图片处理和样式可以从仓库取得。[演示源码](../../src/free-blocks/previews/chat.tsx) · [会话与 Gateway 序列化](../../src/free-blocks/previews/chat-history.ts) · [图片处理](../../src/free-blocks/previews/chat-images.ts) · [样式](../../src/free-blocks/previews/chat.css)

Pages 默认使用浏览器模型。本地运行 `npm run dev` 和 `npm run dev:api` 后，可在 Model connection 选择 Local Gateway API。服务端读取 `AI_GATEWAY_API_KEY` 和可选的 `AI_GATEWAY_MODEL`。付费提供商响应、操作系统的原生屏幕共享对话框、真实摄像头成像和语音识别未进行实机验收。跨设备账号同步属于额外服务，当前多会话保存在本浏览器。

在生产构建上运行 `node src/free-blocks/previews/chat.browser.mjs <预览地址>` 可复验上述流程。单元检查 `node --test src/free-blocks/chat-history.test.ts` 覆盖附件分段、整个请求的 UTF-8 预算、超限提示及两个标签页从同一版本保存时的恢复。

## 两个基础文本 Block

| 本地路由 | 公开画面 | 本地演示和剩余范围 |
| --- | --- | --- |
| `free-basics-generate-text` | A single input panel sits below a centered heading with an input counter. | The input enforces the 4,000-character limit. AI SDK `generateText` shows a complete reply after the fixture resolves. Stop aborts the fixture before the result is displayed. Install the downloaded Next.js example and configure its server-side `AI_GATEWAY_API_KEY` for provider-backed generation. [Public block](https://www.aisdkagents.com/patterns/basics-generate-text) |
| `free-basics-stream-text` | A centered single input with a character count starts a streaming reply. | AI SDK `ToolLoopAgent` and `DirectChatTransport` deliver text deltas over an in-process stream. The browser renders partial output and final state. Stop leaves the received output visible. Install the downloaded Next.js example and configure its server-side `AI_GATEWAY_API_KEY` for provider-backed streaming. [Public block](https://www.aisdkagents.com/patterns/basics-stream-text) |
