# 六个免费 Basics 注册包的宿主验收

这些检查针对页面实际提供下载的六份 registry JSON。每份包各自展开到一个干净的 Next.js App Router 项目，按 JSON 的 `target` 写入全部文件。测试宿主使用 Next 16.4.6、React 19.3.1、TypeScript 5.9.3、AI SDK 6.0.341 和对应的 React SDK 3.0.344，安装依赖由专用锁文件固定。六个宿主都使用公开的 shadcn/ui New York 样式组件、Radix 和 Tailwind 4。每份包分别经过 TypeScript 检查、Next 编译和 Chromium 表单操作。[复验程序与依赖](../../tests/next-basics-host)

| 本站下载 | 安装后经真实 HTTP 验证的结果 |
| --- | --- |
| [生成文本](../../public/free-blocks/basics-generate-text.json) | 浏览器提交任意提示。宿主的 `/api/generate-text` 调用 Gateway 适配器，API 返回完整的 `{text}`，页面显示原文。 |
| [流式文本](../../public/free-blocks/basics-stream-text.json) | `useCompletion` 读取 `toUIMessageStreamResponse()` 的 UI 消息流。模型暂扣结束部分时，页面已显示第一段。随后释放第二段，验证两个文本增量拼接出的答案及结束事件。 |
| [流式对象](../../public/free-blocks/basics-stream-object.json) | 交互表单发送用户输入的提示。受控模型先提供半份 JSON，`useObject` 显示菜名和材料。释放结束部分后，检查页面的制作说明和 HTTP 响应中的完整 `cocktails` 结构。 |
| [OpenAI 对象](../../public/free-blocks/basics-generate-object-openai.json) | 点击示例后，验证实际消息、默认模型 ID、`reasoningEffort: low` 和返回对象的名称、配料、说明。 |
| [Claude 对象](../../public/free-blocks/basics-generate-object-claude.json) | 点击示例后，验证 Claude 默认模型 ID、宿主实际收到的结构化提示和页面的完整菜单。 |
| [Google 对象](../../public/free-blocks/basics-generate-object-google.json) | 点击示例后，验证 Google 默认模型 ID、实际传给模型的请求和页面展示的完整菜单。 |

## 包内适配

- 两个流包使用 AI SDK 6 的结果实例方法。流式对象接受本页使用的 `{prompt}` 及原包曾提交的字符串。所有文本框限制 4,000 字符，API 对空输入、超过 4,000 个字符和无效请求返回 400。
- 六份根布局使用宿主的 `app/globals.css` 和字体。TooltipProvider 使用 Radix 的 `delayDuration`。测试过程中无需访问 Google Fonts。
- 每份 JSON 的 `meta.fieldwork` 保留本站适配说明、上游原包地址、该次原始字节的 SHA-256 和原依赖声明。包内同时包含上游 MIT 许可、著作权和来源地址。原包可通过条目中的 Upstream source 获取，本站适配继续采用原创标记。[上游清单](../../src/free-blocks/items.json)
- 下载包需要根目录 `app/`、`@/*` 别名和 shadcn/ui 已初始化的 Next.js 宿主。模型密钥从服务器的 `AI_GATEWAY_API_KEY` 读取。可通过 `AI_GATEWAY_MODEL` 更换默认模型，或通过 `AI_GATEWAY_BASE_URL` 指向兼容 Gateway。测试把请求送往本机受控 HTTP 服务，验证了 SDK 请求和真实流。商业提供商的响应质量、可用性、配额与计费仍需有效凭据实测。

在仓库根目录执行 `node tests/next-basics-host/run.mjs` 可独立重建六个宿主。传入生产预览地址，可进一步比对实际发布的下载字节。若浏览器由系统提供，设置 `CHROMIUM_PATH`。验证宿主内带公开 shadcn/ui 来源地址、原始摘要和 MIT 许可。[许可记录](../../tests/next-basics-host/shadcn-LICENSE.txt)
