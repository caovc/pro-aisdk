# Fieldwork / AI SDK

可交互的 AI 应用模式库。站点包含可复用的 React 组件、组合工作流和应用模板。公开目录、实现映射和未完成项维护在 [覆盖台账](docs/COVERAGE.md) 和 [机器可读清单](docs/inventory.json)。页面内选择 **Coverage** 可搜索覆盖情况。

[在线演示](https://caovc.github.io/pro-aisdk/) · [在线进度与缺口](https://caovc.github.io/pro-aisdk/#project-notes) · [地图、图表及工作区的 16 项视觉复核](docs/visual/maps-graphs-workspaces.md) · [最早 51 个 Blocks 的复核计划与实拍对照](docs/EARLY-BLOCKS.md) · [已有入口的视觉差距与证据](docs/VISUAL-REVIEW.md) · [目录改版与实拍截图](docs/qa/README.md) · [ReUI 架构规则](AGENTS.md)

所有已有及新增的组件、Block、模板统一以 ReUI 组合实现，早期发布的 51 个 Block 也逐项重做。后续开发请先阅读[仓库架构要求](AGENTS.md)与[全量 ReUI 迁移台账](docs/REUI-MIGRATION.md)。

## 本地运行

使用 Node.js 24 和 npm。

```sh
npm ci
npm run dev
```

通过终端打印的地址打开演示站。选择条目可切换 Preview 和 Usage，URL 的 hash 可以直接分享。默认流式演示使用 AI SDK 的 useChat 和本地传输，无需模型密钥。

真实模型聊天需要另开终端，在服务端设置 AI_GATEWAY_API_KEY 后运行 `npm run dev:api`。Gateway 模型通过 AI_GATEWAY_MODEL 选择。Vite 将开发环境的 /api/chat 请求转到本机 4317 端口。Pages 只托管静态内容。不同示例的模型、数据来源、存储和外部服务要求详见条目和交接文档。

## 验证与发布

```sh
npm run check
npm test
npm run build
node scripts/verify-catalog.mjs
```

CI 检查拉取请求和 main。CI 将同一份生产构建分配给四路浏览器检查。main 推送通过全部检查后，Pages 下载并部署该次 CI 的构建产物。手动触发 Pages 可重新构建部署。当前仓库已启用 GitHub Actions 作为 Pages 来源。工作流部署环境的 URL 指向正式站点。

浏览器冒烟测试可使用项目安装的 Playwright Chromium，运行 `npm exec -- playwright-core install chromium`，再运行 `node tests/browser.mjs`。已安装系统 Chromium 时，可通过 CHROMIUM_PATH 指定路径。推送及拉取请求会运行全目录导航、双视口 ReUI 检查及各分组的编辑、上传下载、审批和恢复等流程。手动运行 CI 时可选择代表性检查。本地构建后运行 `FAMILY_SCOPE=all node tests/browser-families.mjs` 可执行同一套分组检查。

## 后续开发

1. 在 inventory.json 选择公开条目，检查来源和访问级别，记录具体的输入、操作、可观察结果和生产依赖。
2. 在对应目录导出 DemoEntry，使用独立素材和可键盘操作的控件。将新目录加入 src/library.ts。为同类条目保留独立 URL 和可核验的行为差异。
3. 在详情选择 Compare 可打开实际用作对照的公开目录图和详情页；用 scripts/compare-previews.mjs 生成临时并排图。将可见差异记在 docs/visual-review.json 和对应分组记录中。
4. 用浏览器验证预览、核心操作、错误状态与窄屏。更新清单的 localIds 和缺口，再运行检查和构建，分批提交到 GitHub。
