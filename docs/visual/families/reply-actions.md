# 举报、比较、追问与中断恢复

用 Chromium 打开四个原站公开目录缩略图，对比本站在 1360 × 920 和 390 × 844 视口中的预览。以下验收基于公开描述和可见画面。文字、会话及传输样本由本站编写。会员态的具体动画、错误文案与细节布局未观察。

| 入口 | 对照公开画面后的实现 | 浏览器验证 |
| --- | --- | --- |
| [report-output](https://www.aisdkagents.com/ai-components/report-output) | 紧凑的举报卡带摘要、问题分类和桌面补充说明。行内与对话框共享草稿。选中原因后可填写备注、预览随附文本、选择隐藏回复。紧急选项立即显示求助链接。 | 选中紧急原因、同意发送上下文、隐藏后原地确认、主动显示原文。存储检查只含目标回复及其之前的用户消息。刷新保留最近一次确认。 |
| [model-compare](https://www.aisdkagents.com/ai-components/model-compare) | 以两列或三列呈现同一问题，手机纵排。完整回复展示耗时、成本和最快/最低费用标签；失败列单独重试。点选后将原提问和所选回复作为 useChat 初始消息。 | 检查最快和最低费用标记、只重试超时模型、在已选会话中输入新问题并接收携带所选原文的回复。 |
| [follow-up-suggestions](https://www.aisdkagents.com/ai-components/follow-up-suggestions) | 在回答和输入框之间保留三个建议行。Stream suggestions 使用 AI SDK useObject 逐段解析本地 JSON 流，某一行完整即可发送；选择后锁定本组。 | 第一项完整时，后续行仍禁止发送。第一项只追加一次，重新生成后可以再次选择。比较接收前后的行数、行高，并测试自由输入。 |
| [interrupted-reply](https://www.aisdkagents.com/ai-components/interrupted-reply) | 三个原因示例在最后一个字后显示呼吸点，尊重减少动画设置。SDK stream 从真实 useChat onFinish 和消息 parts 读取停止、网络断开和长度上限；HTTP stream 使用字节游标恢复已接收记录。 | 实际触发 SDK 停止、断网错误和长度结束，逐项断言续写无丢字、无重复。浏览器断网后重新上线可触发自动继续。独立 HTTP 夹具在一行后截断 TCP 连接，核验自动恢复请求的 Range 和最终 UTF-8 正文。 |

## 集成范围

- `reportedMessages` 只选择目标 assistant 消息的可见文本。用户明确同意后才加入此前的 user/assistant 文本。文件、工具参数、推理、系统指令和之后的会话均不会进入结果。调用方可通过 `ReportOutput.onSubmit` 把报告提交到自己的审核系统；本站保存于本机。
- `ModelComparison` 接受调用方传入的结果、状态、耗时和可选费用。完成结果才参与排名，平局同时标记。公开展示使用有标记的录制比较数据，续聊由本地 SDK 传输发送所选正文和新问题。供应商生成、延迟和账单需接入自己的模型计量。
- `FollowUpSuggestionList` 可接收部分字符串数组或带文字与完成标记的对象数组。字符串的结束可从下一项或流结束推断；显式完成标记可让最后一个可见行在整组生成完前被选中。调用方可将 `onPick` 接入自己的消息发送函数。
- `replyInterruption` 用 AI SDK 的 `isAbort`、`isDisconnect` 和 `finishReason` 区分三种原因。已发布的 HTTP 录制支持浏览器刷新后手动继续。多设备保持远程模型运行取决于应用托管服务。

运行 `node --test src/components/reply-actions.test.ts` 检查文本裁剪和中断原因。运行 `CHROMIUM_PATH=/usr/bin/chromium SMOKE_SITE_URL=<本机生产构建地址> node src/components/answers.browser.mjs` 测试两个视口、实际 SDK 回调，以及独立服务发出的 TCP 截断和恢复。
