# Tool lifecycle

The four entries invoke AI SDK 6 hooks and tools. The Pages examples run with the local V3 model adapter. On a local development host, start `npm run dev:api` and `npm run dev` to use the HTTP input stream and dynamic registry at `/api/chat/tool-lifecycle`. The local tool service runs without a model-provider credential.

The input transport reads newline-delimited JSON with the Fetch Streams API and a streaming UTF-8 decoder. A response is complete only after the explicit end frame. Each new call gets its own ID; cancellation propagates to fetch and the SDK. The fault controls inject one failing attempt per configuration so the next retry can demonstrate recovery. The preliminary proof example stores completed checks in session storage. Reloading a partially completed job asks the visitor to resume. Both HTTP and browser dynamic handlers use the same registry and validation.

Chromium compared the public catalog thumbnails with the production build at 1360 × 920 and 390 × 844. Repository cover images show the independently implemented local examples. [Public pattern catalog](https://www.aisdkagents.com/patterns)

| Local entry | Evidence | Remaining integration | Visual differences |
| --- | --- | --- | --- |
| [`#tool-api-input-lifecycle-hooks`](https://www.aisdkagents.com/patterns/tool-api-input-lifecycle-hooks) | 生产浏览器通过实际 HTTP 流重建带中文和表情的标签；截断与损坏帧保留已到达的 SDK 回调且不执行工具。取消活动流后重试可正常结束。集成测试验证分割 UTF-8 字符、顺序、同一调用 ID 及最终大写结果。 | HTTP 分片来自本站的可控本地服务，静态 Pages 保留 SDK 浏览器演示。商业模型供应商的具体分片、鉴权和真实网络延迟仍需凭据与远端环境验证。 | 参考图把用户请求与紧凑的四阶段回调卡分开；本站将输入与参数放在卡片上方，用圆点时间线展示包含原文的增量，并另列失败和重试。 |
| [`#tool-api-preliminary-tool-results`](https://www.aisdkagents.com/patterns/tool-api-preliminary-tool-results) | 四项检查的 SDK 异步生成器逐项输出；取消后刷新，先显示已暂停，从本标签保存的检查点继续，只执行余项并得到唯一的 Final 事件。再次完整回放可从第一项重新执行。 | 检查点保存于浏览器标签会话。关闭浏览器后仍运行的独立任务、跨设备接管和远端持久任务队列仍需服务部署。 | 参考图使用工具进度卡和单独的完成结果；本站按时间排列初步输出、检查点和最终值，并保留真实的停止与恢复操作。 |
| [`#tool-api-tool-call-repair`](https://www.aisdkagents.com/patterns/tool-api-tool-call-repair) | SDK 修复回调接收原始 JSON。浏览器验证严格整数、数字字符串、带单个尾逗号的原始输入和带额外字段的拒绝分支；日志记录修复尝试、归一化、实际执行次数及结果。关闭修复时非法输入执行次数为零。 | 确定性修复仅支持预订份数的有限 schema，未接入付费模型自动修复或外部印刷订单。 | 参考图在工具卡内显示改正后的 JSON 与最终业务结果；本站同时展示原始字段、JSON 编辑器、修复事件和执行次数，采用独立印刷示例。 |
| [`#tool-api-dynamic-tool`](https://www.aisdkagents.com/patterns/tool-api-dynamic-tool) | 可选择两种不同参数名的动态操作；在真实 HTTP 连接中发现本站允许列表并执行，浏览器核对请求携带的字段和服务端结果。服务端拒绝未知操作，SDK 通过 dynamicToolResults 返回值。 | 本站本地注册表不加载第三方代码。多用户工具授权、任意外部注册表、多轮商业模型对话和不同提供商的行为仍需集成。 | 参考图先配置转换器与模型，再创建聊天；本站保留双列配置及 schema 预览，第二列改为可编辑标签并增加真实 HTTP 注册方式。 |

## Verify

Run `node --test src/tool-lifecycle/operations.test.ts server/tool-lifecycle.test.mjs` for the SDK and real HTTP integration tests. Start a local production preview and run `node src/tool-lifecycle/browser-check.mjs http://127.0.0.1:4173/` with its actual base path. The suite starts the local API on an ephemeral port and pipes requests and responses through a same-origin proxy. It checks actual cancellation, invalid stream frames, retry, checkpoint rehydration, dynamic HTTP arguments and mobile width. Set `CHROMIUM_PATH` to use the system Chromium executable.
