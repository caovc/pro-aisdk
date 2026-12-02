# 三个免费 Jev Block 的验收记录

2026 年 12 月 2 日，Chromium 打开三个公开详情页，在 1360 × 920 与 390 × 844 检查本地生产构建。三个公开注册包的 SHA-256 均与本项目清单一致。公开源码使用 `typesafe-ai/jev` 输出布尔概率或类别分布，交由确定性的规则产生最后决定。[注册表来源与哈希](../../src/free-blocks/items.json)

| Block | 公开画面与本站实现 | 已验证的边界和动作 |
| --- | --- | --- |
| [Action Gate](https://www.aisdkagents.com/patterns/jev-action-gate) · [演示](https://caovc.github.io/pro-aisdk/#free-jev-action-gate) | 八个命令按钮位于中间窄栏，命令卡位于双扇门下方。通过时两扇门向外打开，拦截时门保持关闭。 | 只读示例通过，变更操作被拦截。精确输入 0.90 通过，0.8999 拦截。人工批准或驳回只记录本页决定。命令上限是 2,000 字符。 |
| [Confidence Router](https://www.aisdkagents.com/patterns/jev-confidence-router) · [演示](https://caovc.github.io/pro-aisdk/#free-jev-confidence-router) | 顶部输入、三个示例和人工复核区，下方四个部门各有独立落点。当前消息跟随决定显示，旧分派可在设置中展开。 | 精确达到 0.60 置信度和 0.70 类别概率才自动分派。任一项低于阈值都进入人工复核。遗漏置信度元数据会报告原因。检查了计费、技术、账号和其他四个落点、清空操作及 2,000 字符上限。 |
| [Search Filter](https://www.aisdkagents.com/patterns/jev-search-filter) · [演示](https://caovc.github.io/pro-aisdk/#free-jev-search-filter) | 七个常用查询和 32 个物件。初始时物件沿底部散落，匹配物件移到上方并排，点选物件可读说明。布局算法、物件清单和问题来自免费 MIT 包。 | 输入 3 至 200 字符有效。键入等待 400 毫秒，按回车或选示例立即执行。清空取消旧请求，迟到结果不会改写新查询。0.70 的物件入选，0.6999 不入选。检查了没有结果、未识别的 ID、响应次序、单个结果和多个结果。 |

## 评分模式与源码交付

Pages 使用浏览器规则，可以离线演示每条规则的输入和结果。本地运行 `npm run dev` 和 `npm run dev:api`，在服务端配置 `AI_GATEWAY_API_KEY`，即可在 Evaluation settings 选择 Jev via local Gateway。服务端使用独立的 AI SDK 7.0.187 调用决策模型。测试通过实际 HTTP 和官方 SDK 注入受控模型，核验了 1 个布尔问题、1 个部门选择问题及 32 个物件问题，连同原始状态和 `zeroDataRetention` 传给模型。三个接口均验证错误提示及重试。付费 Gateway 对真实输入给出的概率仍待持有效凭据的环境验证。

本地浏览器下载了三份适配 JSON，桌面和手机的实收字节均与仓库文件相同。包中包括原模型规则、问题、API、Hooks、界面源码、限流逻辑和 MIT 许可。原始品牌标记已替换。本站运行时使用已获许可的问题、物件和布局，按钮及表单采用项目的 ReUI 组件。服务端 SDK 的 npm 包为 Apache-2.0，未打入浏览器包。[运行源码](../../src/free-blocks/jev) · [服务端接入](../../server/jev.mjs) · [下载包](../../public/free-blocks)

在生产预览上运行 `node src/free-blocks/jev/jev.browser.mjs <预览地址>` 可复验六条桌面与手机工作流。运行 `node --test server/jev.test.mjs` 可复验阈值、输入与上游 SDK 契约及本地 HTTP 失败路径。公开前端、确定性规则与 MIT 源码交付均已验收。
