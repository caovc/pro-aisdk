# 四个 MIT 组件的验收记录

四个公开组件均使用各自注册包中的 MIT 实现。Starter prompts 提供两个独立的注册包。演示场景、交货记录和界面文案由本项目编写。2026 年 12 月 2 日，Chromium 打开了四个公开详情页，并将公开首图与本地生产构建并排对照。验收使用 1360 × 920 和 390 × 844 两个视口。

| 组件 | 公开画面与本站演示 | 已验收的前端行为 |
| --- | --- | --- |
| Starter prompts · [原站](https://www.aisdkagents.com/ai-components/starter-prompts) · [演示](https://caovc.github.io/pro-aisdk/#free-starter-prompts) | 三档场景位于居中的标题上方。竖排建议右侧显示来源，横排使用同一组输入。 | 两种布局各验证最多四条、近期建议优先、按可用工具筛选、换一组、键盘回车触发选择，以及无建议、禁用、加载三种状态。Layout 同时切换实际组件、安装命令和两种下载。 |
| Markdown · [原站](https://www.aisdkagents.com/ai-components/markdown) · [演示](https://caovc.github.io/pro-aisdk/#free-markdown) | 报告卡包含标题、加粗、列表、表格、代码和引文，下方可重播。 | 使用编辑器输入含链接、表格、代码围栏和引文的新文档。验证渲染内容、链接目的地、重播中途结束、恢复示例，以及点击复制后系统剪贴板中的代码。 |
| Chat thread · [原站](https://www.aisdkagents.com/ai-components/chat-thread) · [演示](https://caovc.github.io/pro-aisdk/#free-chat-thread) | 用户气泡靠右，助手回复带工具行、表格和复制按钮。输入框位于可独立滚动的时间线下方。 | 传入 AI SDK 消息并复制助手原文。清空后发送长问题，验证等待、报错、重试、逐段写入和完成。展开折叠的长消息，向上滚动，再点击回到最新消息并测量确实到达底部。 |
| Tool call card · [原站](https://www.aisdkagents.com/ai-components/tool-call-card) · [演示](https://caovc.github.io/pro-aisdk/#free-tool-call-card) | 四档场景下方是提问气泡和调用卡。独立卡或调用组显示工具名、状态、耗时和详情。 | 覆盖准备输入、执行、等待批准、完成、失败、拒绝六种状态。验证组的折叠/展开、运行完成、批准、拒绝、失败后重试、参数和结果的剪贴板内容。 |

## 源码交付

桌面和手机各通过页面链接下载了五份 registry JSON 和五份 ZIP。检查程序对每份实际下载的 JSON 计算 SHA-256，逐字比对源码阅读器的组件文件，检查 ZIP 成员名，再验证其中的 JSON、LICENSE.txt 和 SOURCE.json。页面还会展示当前包的依赖和安装命令。五份 JSON 的摘要已与公开 registry 实时返回的字节核对。[归档清单与公开来源](../../../public/free/sources.json)

运行代码适配了本仓库的导入路径、图标子路径和 JavaScript 编译目标。样式组合使用仓库的 clsx 和 tailwind-merge。原始 ZIP 和 JSON 保留上游文件与许可。工具执行、提示生成和模型请求由组件调用方提供；这里用可重现的本地输入覆盖前端状态。验收覆盖上表的浅色公开画面、交互及源码交付。不同主题与调用方自定义渲染函数的全部组合未逐一测试。

在仓库根目录运行 `npm run check` 和 `npm run build -- --base /pro-aisdk/`，启动 `npm run preview -- --base /pro-aisdk/`。再执行 `node src/free/licensed.browser.mjs http://localhost:4173/pro-aisdk/`。检查使用 Playwright Chromium 和系统 unzip，可通过 `CHROMIUM_PATH` 指定已安装的浏览器。

另有 30 个免费 Block 的演示和服务对照记录。[免费 Block 记录](source-guides.md)
