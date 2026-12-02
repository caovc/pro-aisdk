# ReUI 基础组件

本站的 React 基础组件来自 KeenThemes 的 ReUI，固定在提交 `067aa0dc7f8bbfec1cd76fc5ad31f842be5f569a`。Button、Card、Input、Textarea、Tabs 来自 Radix 基础目录，Badge 来自 ReUI 的 Radix 扩展。Nova 样式保存在本目录，颜色与站点主题关联。本地调整包括相对导入、按需引入 Radix 包以及按钮默认使用 `type="button"`；表单提交显式指定 `type="submit"`。[固定源版本](https://github.com/keenthemes/reui/tree/067aa0dc7f8bbfec1cd76fc5ad31f842be5f569a) · [MIT 许可证](../../public/licenses/reui-MIT.txt)

业务组件从本目录导入所需的具名组件。可复用的会话内容、引用列表、产物查看器和工作流控制区放在业务模块，由 Block 和模板组合。数据处理、浏览器存储和后台服务留在各自模块。

- `button.tsx` 支持 default、outline、secondary、ghost、destructive、link 六种外观，原生禁用与键盘行为按各入口测试。
- `badge.tsx` 表达运行、审核及来源状态。动态播报使用业务容器的 live region。
- `card.tsx` 包含 CardHeader、CardTitle、CardDescription、CardAction、CardContent 和 CardFooter。使用 asChild 可保留 section、header、h3 等原生语义。
- `input.tsx` 和 `textarea.tsx` 接收原生标签、值、事件及 ref；各业务组件保留关联的名称、校验和错误提示。
- `tabs.tsx` 提供 Tabs、TabsList、TabsTrigger 和 TabsContent，支持方向键、Home 和 End。文档入口在切到 Usage 后保留 Preview 内的编辑状态。

MIT 授权的外部示例保留源码与版权声明。SVG、Canvas、PDF、地图和音频控件继续使用各自的渲染技术，周围的工具栏、表单和状态可以通过 ReUI 组合。

`NativeSelect` 保留浏览器选项、键盘搜索和移动设备的系统选择器。`components.json` 配置了官方 `@reui` 注册表、Radix/Nova 样式和本地源码路径。运行 `npx shadcn@latest info --json` 可以核实位置和样式。[官方注册表](https://reui.io/r/radix-nova/badge.json)
