# 回答组件的公开画面与本地操作

本轮以 Chromium 打开下列八张公开组件预览，分别在 1360 × 920 和 390 × 844 对照了提交 `fec27af` 的旧页面与新页面。公开画面提供外观与样例状态；下表列出本站实际可以操作的行为，以及仍需其他数据或服务才能验证的部分。演示通过共享 ReUI Button、Card、Badge、Input 和 Textarea 组合回答、代码、比较及举报界面。正文、示例数据、代码与截图由本项目编写或生成。

| 本站入口 | 公开画面与旧页面的差异 | 本地操作与下一步 | 公开参考 |
| --- | --- | --- | --- |
| [ai-answer](https://caovc.github.io/pro-aisdk/#ai-answer) | 公开卡片顶部有状态选择、横排来源，底部有反馈、重试和追问。旧版仅在正文中提供来源编号。 | 切换流式、完整和错误示例。点来源卡或正文编号打开引文和外链，重试保留到达顺序，支持复制、反馈和两条按主题回答的追问。可另选 From sources 在实导文件中查找原文及精确引用，或选 HTTP stream 从真实 HTTP 响应读取分片。 | [Answer](https://www.aisdkagents.com/ai-components/ai-answer) |
| [message-branches](https://caovc.github.io/pro-aisdk/#message-branches) | 公开历史菜单按层级编号、展示模型和选中路径。旧版只有平铺的三种草稿。 | 带模型标记的三层历史可以直接选到孙回复，前后按钮在该节点的同级版本间切换。可控组件接受调用方的分支树；本演示的历史样本固定。 | [Branches](https://www.aisdkagents.com/ai-components/message-branches) |
| [code-block](https://caovc.github.io/pro-aisdk/#code-block) | 公开代码卡带文件名，可展开剩余行，并可查看流式和带标记行的示例。旧版将五行代码整体折叠。 | 17 行 TypeScript 文件从前 9 行展开，保留整段开关与复制，支持按字符流入、自动换行、定位 3 个标记行。当前着色器面向 JS/TS，其他语言显示纯文本，超大文件没有虚拟化。 | [Code block](https://www.aisdkagents.com/ai-components/code-block) |
| [interrupted-reply](https://caovc.github.io/pro-aisdk/#interrupted-reply) | 公开预览分为手动停止、断线及长度受限三种状态，在未完文本下操作。旧版只有单个暂停状态和延时跳转。 | 三种原因各有说明，继续时逐段追加剩余正文，完整保留前缀，完成后可重置。HTTP stream 可从已验证字节游标恢复同一份录制。SDK stream 实测三种 onFinish 原因、续写与恢复上线后的自动继续。 | [Interrupted reply](https://www.aisdkagents.com/ai-components/interrupted-reply) |
| [model-unavailable](https://caovc.github.io/pro-aisdk/#model-unavailable) | 公开卡片提供繁忙、限流及无响应三个原因和倒数。旧页面先展示模型菜单，欠缺时间反馈。 | 繁忙和超时可立即重试；限流要等倒数结束，也可切换备用模型继续。倒数自动恢复并显示结果。实际服务的 Retry-After 与模型健康状态需接入供应商。 | [Model unavailable](https://www.aisdkagents.com/ai-components/model-unavailable) |
| [report-output](https://caovc.github.io/pro-aisdk/#report-output) | 公开卡片带问题回复摘录、单选原因、重置和对话框入口。旧版在折叠区选择单层原因。 | 选择类别与细分原因，填写备注；行内和原生模态视图共享草稿，Escape 回到触发按钮。提交后刷新仍可读到本设备上最近一次报告。紧急原因提供求助链接，用户可勾选上下文并隐藏被标记回复。 | [Report output](https://www.aisdkagents.com/ai-components/report-output) |
| [model-compare](https://caovc.github.io/pro-aisdk/#model-compare) | 公开比较卡为三列响应并列，标有延时、费用和单模型失败。旧版两个回答只给出延时。 | 三种本地模型按不同节奏显示回复；单列失败可以独立重试，其他列及偏好保持可操作。在手机宽度依次排列。最快和最低费用有标记；以所选原文继续 SDK 会话。本地示例费用与时间已标识。 | [Model compare](https://www.aisdkagents.com/ai-components/model-compare) |
| [follow-up-suggestions](https://caovc.github.io/pro-aisdk/#follow-up-suggestions) | 公开布局将原始问题、回答、逐行建议及自由输入放在同一处。旧版点击建议只追加一条用户消息。 | 点击建议或键入提问并按 Enter 会追加完整问答。按发布检查、责任人及回滚主题检索本地答复；未知主题会要求澄清。useObject 接收分段 JSON，保留行位置，先完成的行可提前发送一次。 | [Follow-up suggestions](https://www.aisdkagents.com/ai-components/follow-up-suggestions) |

可运行 `CHROMIUM_PATH=/usr/bin/chromium node src/components/answers.browser.mjs`。设置 `SMOKE_SITE_URL` 可测试已构建的演示站。浏览器用例覆盖两个视口、恢复倒数、单列重试、分支切换、可定位引文、举报对话框键盘焦点和刷新恢复。

来源导入、模型传输、真实断网与恢复的独立记录见[来源与答案验收](source-answers.md)。

举报、比较、追问及 SDK 断流的复核细节见[交互与传输验收](reply-actions.md)。
