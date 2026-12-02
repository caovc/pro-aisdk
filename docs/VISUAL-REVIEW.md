# 390 个本地组件和 Block 的视觉复核

2026 年 12 月 2 日，北京时间。Chromium 打开本站 **157 个 Block 和 233 个 Component** 的 Preview，逐项截取可见界面。388 个入口对应公开目录里的 386 个不同详情地址，每个地址均找到了目录实际使用的预览图，并在浏览器中解码和渲染。另有两个原创入口只审阅了本地画面。模板、已实现的功能范围与各条目的授权归类在主台账中。[390 个本地入口的逐项记录](visual-review.json) · [391 个公开条目的开发台账](COVERAGE.md) · [另外 7 个模板的画面复核](visual/families/templates.md)

| 本次观察对象 | 本地入口 | 可核验的结论 |
| --- | ---: | --- |
| 有公开参考的原创交互演示 | 354 | 人工对照双方可见画面，登记结构、控件、状态或反馈的差距。 |
| 有公开参考的 MIT 组件演示 | 4 | 在本站运行公开许可组件，并以本站数据复核提示列表、Markdown、会话和工具调用。 |
| 带 MIT 源码包的原创免费 Block 演示 | 30 | 对照各参考图、最新桌面和手机画面，验收本地聊天、数据生成、搜索提取、声音、图像和工作流。 |
| 无直接对应关系的原创示例 | 2 | `structured-output` 和 `document-extract` 的表单、结果与导出经过本地检查。前者有邻近的结构化输出示例，两个入口都保留为空映射。 |

## 怎样阅读逐项记录

每条记录含本地 hash 地址、实现目录、公开详情和目录缩略图地址。对于一项本地演示覆盖多个公开功能的情况，`relation: primary` 指向主要对照对象，其余链接保留目录映射关系。可见控件来自本站页面的 DOM，观察结论来自人工读图。检索 `localId` 可以找到该项目的 `evidence`、`remaining`、源码位置及对应的产品实现缺口。其中 269 个入口还在 visualDifference 字段中单列具体的画面差异，例如默认内容、控件位置、图形拓扑或渲染细节。

17 个入口的记录还采用了能在公开详情中实际看到的预览，包括 11 个 SDK 示例、5 个对话与提示词示例和 1 个消息分支示例。其余 371 个有映射的入口以公开目录图作为视觉依据。部分详情只渲染出模糊占位或加载提示，例如工具审批，此时对照记录只引用图中看得见的状态。所有截图均临时用于评审，站点发布的图片来自本站演示。[目录图来源](https://www.aisdkagents.com/ai-components) · [Block 目录图来源](https://www.aisdkagents.com/patterns)

| 逐项检查记录 | 路由数 | 校对与后续工作 |
| --- | ---: | --- |
| [会话、操作与写作](visual/families/conversation.md) | 36 | 对照线程、模型选择、附件、分支、消息操作、日程与文字修订等结构。 |
| [输入、上下文、导入、决策与产物](visual/families/data.md) | 21 | 记录输入框内的操作、容量矩阵、逐列映射、复核结果与数据产物的主要差距。 |
| [计划、工作流与审批](visual/families/workflows.md) | 12 | 核对待批请求、计时、选项语义、计划列表、任务与分支位置。 |
| [SDK 和消息队列](visual/families/sdk.md) | 12 | 对照公开预览中的参数、运行控制与结果，区分本地 SDK 执行和真实模型服务。 |
| [成员、评估、日志、通知与订阅](visual/families/operations.md) | 31 | 检查成员角色、支出、状态变化、日志行与结果反馈。 |
| [MIT 组件](visual/families/licensed.md) | 4 | 逐项检查授权组件的真实渲染、状态切换与交互。 |
| [免费 Block 演示与 Gateway](visual/families/source-guides.md) | 31 | 30 个独立演示分别记录本地动作与远端服务缺口；Gateway 可在 Pages 运行本地 SDK，也提供开发机上的真实模型连接入口。 |

此前一轮另增 25 个入口，分别记录了可复验的交互与服务接入范围。

| 逐项检查记录 | 路由数 | 校对与后续工作 |
| --- | ---: | --- |
| [对话 Block 与提示词](../src/chat-patterns/README.md) | 6 | 工具结果、推理摘要、行内引用、客服窗口、示例提示词及市场报告。 |
| [图片交互](../src/image-interactions/README.md) | 6 | 绘制选区、图上提问、字段叠加、前后对照、结果集和渐进加载。 |
| [会话与页面](../src/sessions-ui/README.md) | 5 | 搜索、分组、标签、标题和聊天工作区的联合状态。 |
| [研究与人工审批工作流](../src/approval-workflows/README.md) | 4 | URL 分析、来源排序、上下文补全、按规则暂停与批准。 |
| [结账和用量](../src/billing-ui/README.md) | 4 | 席位与税费、升级弹层、账单历史与分级额度。 |

本批另有 218 个付费目录对应项完成双宽截图、人工并排检查及本地行为验证。每份模块记录都给出公开可见结构、可复验的本地行为和具体缺口。

| 模块与逐项记录 | 新增入口 |
| --- | ---: |
| [计费治理、API、审批与收件箱](../src/admin-patterns/README.md) | 36 |
| [代理模式与工具](../src/agent-utilities/README.md) | 37 |
| [代理配置、触发器、部署、评估与进度](../src/agent-workspace/README.md) | 36 |
| [实际业务样例](../src/applied-patterns/README.md) | 18 |
| [文件、图表和交互产物](../src/artifact-patterns/README.md) | 21 |
| [输入与内容呈现](../src/display-patterns/README.md) | 28 |
| [多媒体组件](../src/media-patterns/README.md) | 4 |
| [工作区、协作与账号](../src/workspace-patterns/README.md) | 38 |

对全部 154 个公开 block 和 233 个公开组件，已从目录提取实际缩略图，并由浏览器解码。390 项复核去重后映射到 386 个不同的公开地址。剩余的公开 block 条目 local-rag-ingest 由模板 knowledge-workbench 承接，详见模板交接。以上 390 个本地入口附有逐项审阅记录。

基线提交 3179609 的 51 个早期 Block 另有逐条历史来源、当前验收和本地重拍方法。[早期 Block 复核](EARLY-BLOCKS.md)

近期对 16 个已有入口再次进行逐图和操作复核，包括两张地图、图形工作流、PDF、分支会话与两个模板。每一行记录改动前的画面、已验证的新操作和剩余差距。[本轮逐项复核](visual/maps-graphs-workspaces.md)

## 复核和续作

1. 使用 `npm ci`、`npm run build`、`npm run preview` 启动该版本。打开项目首页并加上 `localRoute` 中的 hash。桌面普查采用 1360 × 920、浅色模式，截取 `main.detail-main .preview`。另在 390 × 844 的手机视口逐项测量文档宽度。390 页的默认状态均为 390 CSS 像素，未发现页面级横向溢出。测量不验证弹层、填写后的状态或容器内部滚动。
2. 打开对应记录的 `publicReferences[].catalog`，查看公开卡片，或打开 `publicThumbnail` 检查完整画面。详情能够实际显示交互时，再核对 `publicReferences[].detail` 中的状态。静态画面只支持对信息顺序、层级和当时可见控件的判断。
3. 从 `remaining` 认领一个明确差距，复现原样例和失败分支，在本地完成修改后重复截图及交互验收。补充可重复的输入、预期反馈、执行环境，并同步更新视觉记录和功能台账。超时、持久化、权限与付费服务要分别验证。

同一图里的排版相似程度没有换算为百分比。安装 MIT 注册包后的完整宿主、真实提供商及持久数据依然需要各自的运行验收。


在提交 `434c539` 的生产构建上重新采集 390 条 Block 和组件的首屏标题、可见操作和 390px 文档宽度。所有路由的文档宽度均为 390px。每条记录的 `localCapture.revision` 指明实际打开的构建；之后的服务或交互复验可在模块文档单独追踪。[浏览器采样程序](../scripts/check-composition.mjs)
