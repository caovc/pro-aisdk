# 公开目录覆盖与交接

2026-12-02（北京时间）采集。逐项清单包含 391 个不同的公开详情 URL。每条记录有参考名称、目录、访问标识、实现状态和本站演示 ID。可以在项目文档站地址后添加 `#<localId>` 打开对应演示。[逐项台账](inventory.json)

| 目录 | 可见条目 | 访问标识的证据 |
| --- | ---: | --- |
| Blocks | 154 | 目录的逐项文字标出 124 个 Pro、30 个 Free。[公开目录](https://www.aisdkagents.com/patterns) |
| Components | 233 | 免费筛选器显示 4 个，分别为 Starter prompts、Markdown、Chat thread、Tool call card。另 229 个登记为 `outside-free-filter`。不同详情页可能有不同的授权套餐。[公开目录](https://www.aisdkagents.com/ai-components) |
| Templates | 4 | 公开页面说明四项均属于 Premium 套餐。Multi Tenant Better Auth Chat 的详情页另外显示单独购买选项；其余三项的单独购买资格待核实。[公开目录](https://www.aisdkagents.com/templates) |

## 比对范围

使用 Chromium 在 1400 × 920 视口检查公开的组件目录、工具批准详情、计划 block 详情、模板目录及模板详情。浏览器直接导航遇到证书信任问题，同域公开资源改由启用 TLS 校验的 curl 获取，再交给 Playwright 渲染。组件目录展示分类筛选、预览和详情入口；批准详情页提供分组导航、预览与代码切换以及授权入口。模板目录展示用途、界面预览和详情入口。部分嵌入内容只显示载入区域，未据此推断具体动态行为。登记所有链接所用的目录快照与实际观察交互的详情样本有不同的覆盖范围。[批准组件](https://www.aisdkagents.com/ai-components/tool-call-approval) · [计划 block](https://www.aisdkagents.com/patterns/ai-elements-plan)

Fieldwork 的付费功能对应项使用原创排版、文案、示例数据与交互实现。免费源码示例单独标明来源和许可证。多数演示在浏览器内处理确定性数据，Gateway chat 提供可选的本地服务端模型入口。

## 当前映射

| 公开目录 | 部分实现 | 仅有源码 | 待实现 | 已逐项验收 |
| --- | ---: | ---: | ---: | ---: |
| Blocks | 22 | 26 | 106 | 0 |
| Components | 50 | 1 | 182 | 0 |
| Templates | 4 | 0 | 0 | 0 |

391 项中有 76 项已有部分功能、27 项仅提供 MIT 源码、288 项待实现。按明确的 Pro 标记、免费筛选以外的组件及套餐模板合计 357 项，其中 69 项有部分实现（18 个 block、47 个组件、4 个模板），288 项仍待实现。34 个免费条目均有带许可的源码入口，其中 7 项另有本地对应功能。

本地演示数量与参考条目映射是两种计数。例如工具批准和编辑参数会共享同一个审批演示，四个模板也各自缺少生产后端能力。每个部分实现条目的 `remaining` 字段记录了可继续开发的具体差距。Blocks 和 Components 的 `section` 字段可用来按公开子分类分配任务。

本轮逐路由浏览器检查覆盖 109 个本地入口（51 个 Blocks、51 个 Components、7 个 Templates）。Chromium 逐项打开 hash，核对选中的导航项，切换 Usage，再切回 Preview，未捕获页面异常。105 个不同的入口被逐项台账引用；另有 4 个原创通用示例（`structured-output`、`document-extract`、`research-notebook`、`editorial-studio`）尚未指派一一对应的参考条目。该检查覆盖目录导航与视图切换；服务端、模型和外部服务的验收需单列。可复跑的浏览器检查见[项目测试](../tests/browser.mjs)，本项目的截图见[视觉记录](qa/README.md)。

同一视口对照了公开审批详情与本地 `#approval-queue`。两者都提供从目录进入详情和切换示例内容的操作；本站将提议参数、可编辑字段、批准与拒绝按钮放在同一份草稿上。对照模板目录与本地 `#supply-shop` 时，本站直接提供原创商品清单、活动筛选和估价工具。参考页的销售图、产品截图和购买操作均未用于本站。远端详情页展示的功能介绍不能作为本地行为的验收证据。

## 状态定义

- `source-only` 表示可查阅或下载获许可的源文件，实际宿主运行与功能验收仍待完成。
- `open` 表示尚无可指认的功能实现，`localIds` 为空。
- `partial` 表示已有指定的独立示例覆盖部分公开行为，`remaining` 记录有待实现或验证的差距。一个示例可以支持不同的参考功能。
- 后续如将条目标为 `verified`，请同时增加独立的验收证据，包含输入、关键操作、可观察结果、运行位置和版本。仅页面可打开或 UI 外形相近不足以完成验收。

未实现的 block 中，Tools & Utilities 有 28 项、Artifacts 有 21 项、Agent Patterns 有 19 项、Real-world Examples 有 18 项。未实现组件以 Configuration 的 17 项居首，Results 与 Usage & billing 各有 10 项。可在演示站 **Project notes** 搜索对应 section 并过滤状态领取任务。

## 后续开发顺序

1. 先筛选 `status == "partial"` 的条目，按 `localIds` 查看现有实现和 `remaining`，为缺少的行为补充可自动执行的验证。优先解决对话取消、工具批准边界和工作区隔离。
2. 优先在尚未映射的付费功能中选择同一组可复用原语。例如将检索、知识摄取和结果引用拆开验收；将工具操作的建议、审批、执行和审计分别记录。每个示例应可从目录进入，并能展示失败、空数据和重新操作。
3. 接入模型、数据库、后台任务、密钥或外部服务时，保留本地交互演示并提供明确的服务端入口；单独验证用户身份、权限、持久性和错误处理。静态演示站不能承担这些后端职责。
4. 更新本台账时，重新检查三个公开目录的条目总数与每项 URL，保留变更历史。区分单卖、明确的免费标记与套餐推断。将凭证、付费源码、第三方截图及素材留在交付物之外。

### 可独立认领的待办

| 范围 | 参考 slug | 下一轮可验证的交付物 |
| --- | --- | --- |
| 服务端工具审批 | `ai-elements-confirmation` | 同一次待决调用重复批准只执行一次。拒绝后保留原因，刷新后仍能读取决定。 |
| 文档检索 | `local-rag-ingest`、`local-rag-chat` | 用同一组文档验证入库、来源定位及无命中的查询，记录每条回答使用的段落。 |
| 模型路由 | `ai-agents-routing` | 输入两类意图和边界样例。显示所选处理器，并验证处理器失败或无匹配意图时的处理。 |
| 工作流恢复 | `wdk-workflows-sequential-worfklow` | 第二步失败后从该步恢复；取消后后续步骤停止，重新打开页面能看到上次状态。 |
| 文档产物 | `agent-docx-artifact` | 将可编辑文本导出为能被独立文档阅读器打开的 DOCX，覆盖空文档、非拉丁字符和长段落。 |
| 组织工作区 | `better-auth-postgres` | 两个独立身份分别创建历史记录，核验授权边界和跨会话持久化。 |

同一条目可分阶段完成 UI、行为、服务端适配和验收；提交记录应写明本次交付的是哪一步。

## 上游免费源码许可

截至本次核验，服务条款中的“Free and open source items”一节明确将标有 Free 的 patterns 和 AI Components 的免费核心按 MIT 许可发布。公开目录中已识别 30 个免费 block 和 4 个免费组件。复制或改编实质性部分时，应随代码保留上游的 `Copyright (c) aisdkagents.com` 和完整 MIT 许可文本，并在项目内记录来源 URL、获取版本或日期以及对应文件。成品截图、其他商标和整个站点的展示素材需要分别核实权利。[服务条款](https://www.aisdkagents.com/terms)

付费条目有独立许可，条款限制其源码或衍生组件库再分发。文档同时说明免费方案不包含模板。已引入的免费组件源码包含具体注册表 URL、获取日期、SHA-256 和原始许可，可据此复核来源。后续 agent 应为新增的免费代码补记同样的信息。[服务条款](https://www.aisdkagents.com/terms) · [免费与付费功能说明](https://www.aisdkagents.com/docs/free-vs-pro) · [免费 block 来源](../src/free-blocks/items.json) · [组件来源](../public/free/sources.json) · [随附 MIT 许可](../public/free/LICENSE.txt)
