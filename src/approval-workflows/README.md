# Approval, research and context workflows

Compared the public Chromium detail descriptions and visible catalog thumbnails. The public detail previews displayed loading placeholders or interaction gates during capture. The thumbnails supplied the visible workflow anatomy. All four local examples use original fixtures and copy.

| Local ID | Observed preview and local behavior | Remaining integration work | Public reference | Visual difference remaining |
| --- | --- | --- | --- | --- |
| `ai-workflow-basic` | 在生产页面从独立 HTTP origin 实际获取允许 CORS 的 HTML，提取 heading、title、description、主要动作。暂停后刷新可继续。另导入 HTML 确认页面脚本从未执行。 | 跨域页面需要站点开放读取或手动导入 HTML。登录后抓取、服务端抓取、真实模型分析与后台调度仍缺。 | [Workflow - URL Analysis](https://www.aisdkagents.com/patterns/ai-workflow-basic) | 首屏改用较窄的单列 URL 卡，保留输入和主启动操作。另提供可折叠 HTML 导入、真实结果与阶段记录。 |
| `agent-agent-workflow` | 保存含 17 份未领取信封的新资料后按自定义问题检索，排名后在综合答案中命中真实段落。刷新后问题、来源与已执行输出保留；支持文本文件导入。 | 已有资料的确定性检索不包含联网搜索、嵌入、真实模型调用或托管追踪。 | [Research Agent Chain](https://www.aisdkagents.com/patterns/agent-agent-workflow) | 改用带连接线的点阵阶段图，手机按纵向依次连接。公开预览还把输入和结果也放在大画布中。 |
| `eve-approval-operations-agent` | 从旧会话迁移到事务存储；两标签对同一待批操作同时确认，导出的 JSON 中仅有一个对应请求、操作 ID 和时间。检查跨空间限制、阈值及会话首次审批。 | 本地审计和去重已实现；生产身份边界、真实业务操作、外部回执和服务端重试仍需后端。 | [Eve Approval-Gated Operations Agent](https://www.aisdkagents.com/patterns/eve-approval-operations-agent) | 白色标题下并排展示策略和精确待批请求；记录列表现在可查看时间并下载完整审计。 |
| `ai-human-in-the-loop-agentic-context-builder` | 使用网站分析保存的真实页面简报预填组织和动作，补充缺失的受众后生成上下文，刷新后核对完整结果。暂停状态和未完成编辑按字段事务保存。 | 接受已提取页面资料并在同源标签中保留上下文；动态模型提问、远程数据源和真实多 agent 编排仍缺。 | [HIL Agentic Context Builder](https://www.aisdkagents.com/patterns/ai-human-in-the-loop-agentic-context-builder) | 保留从项目请求到调研回执再到补充问题的顺序，本站以可编辑的结构化资料卡代替完整对话流。 |

To verify the routes, run `CHROMIUM_PATH=/usr/bin/chromium node src/approval-workflows/approval-workflows.browser.mjs`. Set `SMOKE_SITE_URL` to a served production build to exercise its compiled assets.

Website analysis requests omit credentials and read public HTML through the browser. For a page without cross-origin access, use the file or pasted-markup input. HTML is parsed in an inert template. The saved brief can then be reused in the outreach context builder. The production browser test serves an original page on a second HTTP origin and exercises both intake paths, a reload after pausing, custom research notes, concurrent approvals, audit download, and cross-route brief reuse. A second browser tab holds a real IndexedDB write transaction during reload to verify the research form waits for the stored question before showing its completed pipeline.
