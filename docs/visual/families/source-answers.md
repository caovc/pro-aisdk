# 来源、答案与流恢复

这四个入口沿用公开预览中的来源列表、正文旁引用、消息操作及中断后继续按钮。Chromium 对照了四个公开目录缩略图和本站在 1360 × 920、390 × 844 下的页面。所有文档、录制响应和浏览器截图来自本项目。原站未公开的状态无法逐项核验。

| 入口与视觉对照 | 可以复现的操作 | 数据与边界 |
| --- | --- | --- |
| [Cited sources](https://www.aisdkagents.com/ai-components/knowledge-sources) · `#knowledge-sources` | 在来源行中导入 UTF‑8 文本、Markdown、CSV、JSON 或 PDF。搜索词可在同一文档所有匹配之间前后移动，原文阅读区高亮当前匹配，报告行、字符范围及 PDF 页。导入失败显示逐文件原因。 | 浏览器限 8 个来源，文本每个 192 KiB；PDF 提取器限 12 MB、12 页和 60,000 个字符。PDF 提取和扫描页英文 OCR 共用项目的阅读器。上传后可用 Commonroom 显式推送或拉取本人账号的版本，也可导入或下载 JSON。 |
| [Answer](https://www.aisdkagents.com/ai-components/ai-answer) · `#ai-answer` | 保留完整、流式和错误的外观样例。选 **From sources** 后输入问题，按 TF‑IDF 余弦相似度取最多三条原文；点击段落编号会打开原文件上下文与精确高亮。没有匹配会明确反馈。 | 静态站可读取本地文件并在本地检索。可选 Gateway 把问题和已选摘录交给模型综合；模型回复与原文摘录独立展示。通用聊天检索、模型质量与稠密嵌入需单独评估。 |
| [Answer actions](https://www.aisdkagents.com/ai-components/message-actions) · `#message-actions` | 保留逐条回复的编辑、复制、换稿、反馈与举报。在配置本地 Gateway 后，展开 **Regenerate with a model**，查看流入的草稿，再选择是否应用。只替换对应回复；应用后旧投票与举报会清空，模型标签及新正文刷新可读。 | 原创示例回复切换可离线。真实模型回复须自行配置凭据。举报与反馈保存在本浏览器，集中审核与跨设备投票仍待接。 |
| [Interrupted reply](https://www.aisdkagents.com/ai-components/interrupted-reply) · `#interrupted-reply` | 原有停止、断线、达到输出限额三个场景继续保留。新增 **HTTP stream** 可逐片读取、暂停或继续同一份站点录制。连接在下一条记录中断时保存完整前缀；刷新再继续，文本不会重复。这个模式也可从 **Answer** 打开。 | 站点提供带版本和顺序号的 NDJSON。游标按 UTF‑8 字节计，使用 HTTP Range；忽略 Range 的主机会验证并跳过已收的前缀。游标在当前标签的 sessionStorage。实时模型流的跨设备托管与服务端重连仍需供应商或持久化生成服务。 |

## 组件契约

`CitedAnswer` 接受调用方提供的有序片段及可选引用。原有只含标题、摘录与 URL 的引用继续可用。导入文件的引用还能附带原文、起止字符、行和可选页码。定位使用所引原文的范围，重复句按各自出现位置处理。`KnowledgeSources` 保留原始文件正文和 PDF 页映射，读取账号副本后可在本地重新计算检索索引。两个组件都可以在无模型凭证的 Pages 上运行。手动传递的账户文件与完整知识工作区使用不同的快照类型，旧版笔记本仍能读取。

## 验收

```sh
node --test src/components/source-answer.test.ts server/account-notebooks.test.mjs
CHROMIUM_PATH=/usr/bin/chromium node src/components/answers.browser.mjs
CHROMIUM_PATH=/usr/bin/chromium node src/components/components.browser.mjs
```

浏览器测试使用实际上传的含中文与 CRLF 的 Markdown 和两页 PDF，检查重复词的第 2 处、PDF 第 2 页、另一个浏览器的账户恢复、过期版本冲突、无匹配以及独立账号隔离。模型流水线经过真实 HTTP Gateway，测试注入本地语言模型。恢复用例通过 TCP 发送一条完整记录和下一条的部分字节，再实际断开连接；刷新后接收断点后的字节，检查请求 Range、源文件完整文本及 UTF‑8 跨包字符。单元测试额外覆盖忽略 Range 的主机、被修改的前缀、缺号和短响应。

公开目录缩略图与付费组件源码未纳入仓库。演示的录制资源位于 [release-review.v1.ndjson](../../../public/answer-streams/release-review.v1.ndjson)。

[查看验收截图：PDF 原文与 HTTP 中断恢复](../../qa/source-answer-recovery.webp)
