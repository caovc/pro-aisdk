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

`scripts/check-composition.mjs` 在生产构建逐个打开目录入口，查找基础组件自身发出的 `data-reui` 和 `data-slot`。查找范围限定为当前演示，对免费 Block 还会排除外层安装面板。记录首屏可见的组合和已渲染的交互控件；折叠、对话框和后续交互状态另由模块测试验证。自动采样能证明组件实际渲染，视觉相似度与业务行为另有记录。

```sh
npm run build -- --base /pro-aisdk/
SMOKE_BASE_PATH=/pro-aisdk/ node scripts/check-composition.mjs
```

设置 `UPDATE_COMPOSITION=1` 可重新采样；提交前核对变动的路由、基础组件和实测结果。使用系统 Chromium 时可设置 `CHROMIUM_PATH`。[浏览器采样脚本](../scripts/check-composition.mjs) · [基础组件源码与固定版本](../src/ui/README.md)
