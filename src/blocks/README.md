# 首批 Blocks 的公开预览对照

以 `docs/visual-review.json` 的主参考映射为准。用 Chromium 查看六个已部署的 GitHub Pages 路由和五个对应的公开缩略图。`structured-output` 仅有相邻参考，作为本站的原创解析器演示单独记录。桌面取样为 1440 × 1000，移动端复测为 390 × 844。公开图片用于检查，在此目录中仅保存源链接。[对照发布基线](https://caovc.github.io/pro-aisdk/)

| 本站路由 | 公开预览与发布基线差异 | 本轮实现及复测操作 | 仍需验收 |
| --- | --- | --- | --- |
| `#stream-chat` | 公开预览是大面积空会话区、居中提示和底部独立输入区。发布版把初始说明、建议按钮和输入区挤在同一小卡片中。 | 拆分可滚动会话区及底部输入区，建议按钮聚焦输入，Ctrl/⌘+Enter 发送。停止后续写保留已有文本，重试从头生成，检索开关能展开本地来源。点击“Draft a field update”，发送后依次停止、续写、重试。 | 真实模型、流式传输、外部检索和工具事件。 [公开卡片](https://www.aisdkagents.com/patterns/ai-elements-chat) |
| `#retrieval-notebook` | 公开预览把来源入口放在回答上方，底部是建议查询和输入框。发布版默认打开全部来源列表，只展示一次查询与选中证据。 | 来源入口折叠于回答顶部，正文引用可直接展开并选中证据，建议查询和输入区独立。可重访之前的问题。依次打开编号引用、提交建议问题，再展开“Earlier questions”。 | 向量检索、基于证据的合成回答、跨对话上下文与持久存储。 [公开卡片](https://www.aisdkagents.com/patterns/ai-elements-sources-chat) |
| `#approval-queue` | 公开预览把普通请求、高风险、计时和历史记录分为独立场景，展示可展开参数与决定按钮。发布版仅用结果状态页签和可选计时器。 | 加入四个场景入口，高风险的本地归档需要显式确认，计时场景自动开启 15 秒。请求、参数与记录在独立视觉区。可拒绝并填写理由，再打开“High impact”验证批准门槛，最后点击“Timed”等待过期并检查“Records”。 | 服务端鉴权、真实执行、持久审计和幂等重试。 [公开卡片](https://www.aisdkagents.com/ai-components/tool-call-approval) |
| `#branch-history` | 公开预览在对话旁展示编号和父子版本树。发布版把所有分支平铺在同一排，历史树默认折叠。 | 回复与展开的编号版本树并列。保留前后导航、从当前回复派生子分支，增加回到父回复和为当前层生成并列回复。打开第二条回复，创建子分支，回到父级后重新生成，再从树上检查子分支。 | 多条用户消息的分支绑定、真实流式生成及持久化。 [公开卡片](https://www.aisdkagents.com/ai-components/message-branches) |
| `#structured-output` | 无直接公开映射。相邻预览使用记录卡片；发布版只有表单，提交后才在下方显示单条输出。 | 保持原创的三字段解析和校验，桌面分栏展示输入与结果，明确列出字段需求。可查看结果卡、展开 JSON 并复制。分别提交默认记录和无效优先级，再重置样例。 | 可配置或多记录 schema、模型输出和流式校验。 [相邻例子](https://www.aisdkagents.com/patterns/basics-generate-object-openai) |
| `#workflow-run` | 公开预览有横向主链、分叉修订节点和缩放。发布版显示三个平铺阶段，修订只在运行时插入。 | 增加可横向滚动的工作流图、可见的条件修订分支、缩放和阶段检查。保留开始、取消、重跑和交接总结。勾选缺少细节，运行并查看质量门和修订输出，再重跑并取消。 | 基于真实执行的阶段输出、持久工作流、外部评估和任意图编辑。 [公开卡片](https://www.aisdkagents.com/patterns/wdk-workflows-sequential-worfklow) |

## 复测命令

```sh
node --test src/blocks/approval-model.test.ts
CHROMIUM_PATH=/usr/bin/chromium node src/blocks/browser-check.mjs
```

`SMOKE_SITE_URL` 指向已构建的站点时可复测生产产物。设置 `BLOCK_CAPTURE_DIR` 可保存六个初始状态与工作流完成图。截图前确认当前树的版本和目标站点一致。
