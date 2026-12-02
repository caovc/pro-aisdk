# 全量 ReUI 迁移台账

项目所有 397 个演示入口均纳入迁移，覆盖 157 个 Block、233 个组件、7 个模板。早期 51 个 Block 包含在 157 个之中。记录以本地路由为单位，同一个公开详情映射到多个演示时，分别检查各自的实际组合。[仓库开发要求](../AGENTS.md) · [公开目录状态](COVERAGE.md) · [早期入口清单](EARLY-BLOCKS.md)

| 层次 | 实现位置 | 验收依据 |
| --- | --- | --- |
| ReUI 基础 | `src/ui/` | 官方 MIT 源码的固定提交、Radix 行为、Nova 样式、项目主题及许可证 |
| 复杂组件 | 各业务目录的专用组件与共享面板 | 元素实际位于演示内部；在用户路径验证输入、选择、状态转换及键盘操作 |
| Block | 每个 Block 的 Demo 及其业务组件 | 运行主流程，检查状态或导出结果，并在手机宽度复查可操作性 |
| 模板 | `src/templates/` | 完成跨视图流程，观察复用的表单、卡片、对话和产物面板，验证适用的刷新/恢复行为 |

### 当前浏览器记录

生产构建中，1360 × 920 和 390 × 844 两种视口均在 397 个演示内部找到实际 ReUI 组件。每条记录包含路由 ID、桌面与手机渲染的基础组件种类。这个数字衡量架构迁移；服务接入和视觉验收另看逐项功能台账。[397 项机读明细](reui-composition.json) · [在线覆盖台账](https://caovc.github.io/pro-aisdk/#project-notes) · [中央视觉记录](visual-review.json)

### 如何复核

`scripts/check-composition.mjs` 在生产构建逐个打开目录入口，查找基础组件自身发出的 `data-reui` 和 `data-slot`。查找范围限定为当前演示，对免费 Block 还会排除外层安装面板。登记首屏已经渲染的组件种类。每个路由必须在两个视口分别保留已登记的每种基础组件。改变组合时，在生产构建重新采样并审查该路由的差异。折叠、对话框和后续交互状态由对应模块测试验证。自动采样能证明组件实际渲染，视觉相似度与业务行为另有记录。

```sh
npm run build -- --base /pro-aisdk/
SMOKE_BASE_PATH=/pro-aisdk/ node scripts/check-composition.mjs
```

GitHub Actions 在推送和拉取请求的生产构建上执行两种视口的逐路由检查，并运行已登记的完整业务浏览器测试。手动触发时可取消全量模式，单独运行代表性业务流程。设置 `UPDATE_COMPOSITION=1` 可重新采样；提交前核对变动的路由、基础组件和实测结果。双视口重新采样时还可传入 `--refresh-captures`，更新可见控件、标题及手机页面宽度；后接路由 ID 可以限定更新范围。对已提交的构建设置 `CAPTURE_REVISION` 可以为实测标明来源版本。使用系统 Chromium 时可设置 `CHROMIUM_PATH`。[浏览器采样脚本](../scripts/check-composition.mjs) · [基础组件源码与固定版本](../src/ui/README.md)

### 旧模块的复测记录

- 会话与运营目录 33 个入口全部迁移，含回答分支、带引用的对话、文件差异、重试、举报和审核。[回答组件](visual/families/answers.md) · [会话与运营组件](visual/families/conversation.md)
- 28 个显示演示与 36 个工作区演示均有单独的桌面/手机交互记录，涵盖 PDF OCR、批注写回、关系图导入、工作流恢复及可嵌入聊天。[显示演示](../src/display-patterns/README.md) · [工作区](../src/agent-workspace/README.md)
- 21 个产物演示复用了相同的 ReUI 卡片、工具栏和表单；地图、图表、演示文稿与编辑器各自验证导出、编辑或恢复。[产物](../src/artifact-patterns/README.md)
- 七个模板的输入表单、消息操作和产物区复用 ReUI。在 Pages 及配置了配套服务的环境中分别验证对应流程。[模板浏览器验收](../src/templates/README.md)
- 最早发布的六个对话和工作流演示均重做，覆盖原有 URL、已保存分支、资料引用、审批和运行恢复。其余早期 Block 同样进入全站 397 项检查。[首发对话与工作流](../src/blocks/README.md) · [51 个历史入口](EARLY-BLOCKS.md)
