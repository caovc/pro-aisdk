# 消息队列与上下文预算

Chromium 打开了三个公开组件缩略图，比较本站 1360 × 920 与 390 × 844 下的原有页面和修订页面。消息队列保留部分回复、可折叠的待发列表和底部输入框。上下文面板保留容量矩阵、分类图例、文件明细与历史调整，选择器保留搜索、分页与可移除的来源标签。新增的测量及传输入口使用本站原创示例。

| 入口 | 可复现的操作 | 运行条件 |
| --- | --- | --- |
| [Message queue](https://www.aisdkagents.com/ai-components/message-queue) · `#message-queue` | 编辑待发提示，可保存或取消修改。箭头或拖动可排序，移除后不会发送。刷新保留草稿、队列、历史、已到达的当前回复和发送设置。发送途中刷新时，当前项单独等待重试或跳过，后续项仍在队列中。自动发送只在上一个请求成功后出队。 | 默认使用 SDK 本地示例。可在 **Delivery and history** 选择 HTTP 录制，它可从同一字节断点恢复。连接本地 Gateway 后可以用真实模型发送；重新生成会发起新的推理。队列以标签页为单位，跨设备派发与云端实时模型流恢复需要后端。 |
| [Context window](https://www.aisdkagents.com/ai-components/context-window) · `#context-window` | 原有三个场景可演示压缩、清空和容量变化。选 **Measure my context** 后，编辑指令和问题、导入实际文件、读取当前队列会话和待发首项。保留最近的完整轮次、清空、撤销后，矩阵、文件明细、剩余量同步重算。 | GPT‑4 使用 `cl100k_base`，GPT‑4o 使用 `o200k_base`。浏览器仅加载所选模型词表，在 Worker 内逐条计量确切文本，并单列预留输出。提供商的隐藏消息框架、工具元数据和计费口径需实际使用回执。 |
| [Context picker](https://www.aisdkagents.com/ai-components/context-picker) · `#context-picker` | 在 **Sample catalog** 的不同页选择来源，超出示例预算时无法生成请求。修改提示或选项会撤下旧请求。选 **My files and queue**，可将真实文件内容放进请求、核对所选模型的计数，并检查组装的角色及正文。 | 默认目录的数字是样例。实测模式集成来源库及可选账号文件传递；实时远程目录发现、多人协同选择与提供商账单仍依赖外部服务。 |

## 组件与传输

`MessageQueue` 是受控列表，`onEdit` 可选，已存在的排序、移除、拖动与发送契约继续可用。演示使用 `useChat`，在发送前保存队首请求键。重试沿用既有用户消息。TCP 录制通过 UTF‑8 完整行和 HTTP Range 恢复；范围不受支持时验证已保存前缀。录制是固定的原创 rollout 回复。Gateway 可以接收实际待发问题，模型凭据留在服务器。

`TokenMeter` 只显示调用方传入的用量。`Measure my context` 的计数来自独立的模型编码器。普通文本中的特殊标记按字面内容编码，字符数和字节数不会充当 token 数。测量将准备发送的每条内容单独计数，加入实际选择的来源正文。预留输出与文字输入分别显示，预算不足会阻止组装请求。每个模型的词表以独立 Worker 懒加载。[编码器许可](../../../public/licenses/gpt-tokenizer-MIT.txt) · [Unicode 数据许可](../../../public/licenses/gpt-tokenizer-Unicode.txt)

## 验收

```sh
node --test src/components/context-tokens.test.ts
CHROMIUM_PATH=/usr/bin/chromium node src/components/message-queue.browser.mjs http://127.0.0.1:5173/
```

浏览器用例覆盖待发编辑与撤销、重新排序、删除、草稿刷新恢复、流中刷新、SDK 错误、停止、重试、自动派发、手机无横向溢出。独立 HTTP 用例发送一条完整记录及下一条的部分字节后断开，刷新重试时校验 Range、完整回复与用户消息次数。第二条请求经真实 HTTP Gateway，由注入的测试模型返回结果。

预算回归比较两种编码对同一段中文的计数，检查已选文件与提示正文同时进入准备的请求、超额后禁止发送、清除与撤销不会更改文件或提示。测试使用自行生成的文本文件；原站缩略图只用于视觉核对。[本地截图](../../qa/queue-context.webp)
