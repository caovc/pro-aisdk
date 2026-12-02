# 步骤费用与供应商配额

公开账单预览先列费用和令牌类别，再切换步骤或工具明细；公开配额预览把触限供应商排在首行，分别显示请求与令牌计数。用 Chromium 打开两个公开缩略图，对照本站 1360 × 920、390 × 844 两个视口。两张封面截自本站生产构建。[Run receipt](https://www.aisdkagents.com/ai-components/run-receipt) · [Rate limit status](https://www.aisdkagents.com/ai-components/rate-limit-status)

`Capture SDK step usage` 通过实际 `generateText`、两次模型调用与一次本地工具执行产生两个 SDK steps。默认模型和费率来自项目示例。接入应用可以传入 `{steps,rates}`，其中 `rates` 以响应的模型 ID 为键，五个美元费率均以一百万令牌为单位。无价格的非零行保留 Unpriced，缺少分类单价时仍能使用提供商返回的步骤总价。缓存节省按缓存读取数量乘以新输入和缓存读取的差价计算。一个步骤若调用多个工具，会合并列出其工具名并仅计一次费用，保留 SDK 费用粒度。

`Provider response windows` 读取每步的 `model.provider`、`response.timestamp` 和配额响应头。多份观测保留该供应商时间最近的一份。如果请求和令牌均耗尽，采用两项重置中较晚者，并尊重 Retry-After；缺失重置时间会注明。过期窗口只解除当前触限标记，历史快照中的消耗数量不变。

`node --test src/recordings/records.test.ts src/recordings/step-meter.test.ts` 可复验真实步骤、令牌分区、缓存节省、同时耗尽、期限与未知价格。生产浏览器回归还验证步骤导出后同时供收据和配额入口再导入、手机布局和 HTTP 429 后重试。会员态交互细节未观察。

两次本地 SDK 调用合计 500 个令牌，估算费用为 0.00187 美元，缓存读取节省 0.00015 美元。相同的导出文件在两个入口均完成重新导入。
