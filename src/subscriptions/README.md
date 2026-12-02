# Subscription components

These six React components run in the static Pages demo. All amounts use integer US cents and dates use UTC. The sample monthly cycle starts on December 1, 2026. A visitor can advance the billing calendar, review effective dates and inspect the most recent 48 local billing events.

The plan picker, cancellation flow and subscription status read and update the same IndexedDB account across routes and tabs. The downgrade assessment uses a separate five-member Collective workspace so its retained seats and running agents can be tested independently. The two trial previews keep distinct records for an active and an expired workspace. The shared transactional storage hook rechecks changes against the committed account. If browser storage is unavailable, changes can only be used in the current tab.

## Visual comparison and acceptance

The six public catalog thumbnails were rendered in Chromium and compared with the production build at 1360 × 920 and 390 × 844. Original reference imagery stays outside the repository. The cover images in `public/previews` show the independent local implementation. [Public directory](https://www.aisdkagents.com/ai-components)

| Local route and public reference | Browser evidence | Remaining integration | Visual differences |
| --- | --- | --- | --- |
| [`#trial-banner`](https://www.aisdkagents.com/ai-components/trial-banner) | 在最后一分钟添加模拟卡；刷新仍有卡，跨过 12 月 15 日到期边界后解锁 Studio，再刷新仍为已转化。模型测试同时覆盖无卡时转为只读。 | 试用时钟由访客推进，支付方式是本地标记。接入真实卡、支付授权与提供商试用通知仍需要外部账户和服务端。 | 公开图用顶部情景切换与窄倒计时条；本站保留圆形倒计时与行内操作，把可持续读回的时钟放在折叠区。 |
| [`#trial-ended`](https://www.aisdkagents.com/ai-components/trial-ended) | 写入草稿并续用三天，在 12 月 18 日前发送第一条消息；到期后刷新看见消息和第二份草稿，不能再次续期，切换 Free 后可发送第二条。 | 浏览器保存在途草稿和本地消息；真实 AI 会话、跨设备历史和提供商续时授权仍需接入。 | 保存的内容在恢复操作上方，主要恢复操作突出；本站用可直接编辑的草稿输入框，公开图采用静态草稿摘要与独立价格行。 |
| [`#subscription-status`](https://www.aisdkagents.com/ai-components/subscription-status) | 两标签交叉操作，两个月暂停可在生效前撤回；重新预定后 12 月 31 日仍为待执行，1 月 1 日暂停，刷新后仍显示 3 月 1 日重开，并能按期恢复一次。 | 本地账本依靠可推进的 UTC 时钟。闭页自动调度、跨设备鉴权、提供商续费与 webhook 对账仍需服务器。 | 状态、日期与撤回操作集中在紧凑卡片；默认展示有效订阅，公开图默认展示取消排期，并在卡片外切换样例。 |
| [`#downgrade-impact`](https://www.aisdkagents.com/ai-components/downgrade-impact) | 选择保留所有者的 Free 套餐、撤销再确认；生效后 Dara 只能读取，Source checker 暂停。所有者运行一次占用 5,000/8,000 额度，第二次受限；恢复 Collective 后 Dara 可执行，刷新仍显示 10,000 已用。 | 编辑席位、代理和额度在本浏览器执行本地规则。真实组织成员、云端代理运维、服务端强制授权与账单供应商仍需接入。 | 按公开布局分列席位、代理、用量并折叠保留名单。本站提供可执行的权限验证区，名单、配额及恢复报价使用独立示例。 |
| [`#cancel-flow`](https://www.aisdkagents.com/ai-components/cancel-flow) | 接受减半报价后，在 4 月和 5 月续期分别产生 $12 和 $24 的本地记录；刷新可恢复取消说明，在另一标签确认取消已生效后重新开通。暂停与撤回也和状态页同步。 | 保留报价采用规则匹配。真实挽留谈判、客服处理、支付退款和服务端注销仍需外部接入。 | 原因纵向单选、初始主操作禁用并与当前价格并排；选择理由后展开备注。公开样例展示不同的原因和操作文案。 |
| [`#plan-picker`](https://www.aisdkagents.com/ai-components/plan-picker) | 验算 31 天周期剩余 17 天的 $19.74 升级；两标签同时确认也只生成一笔记录，刷新可读回。年度切换可撤回；重新确认后 1 月 1 日才切为年付，状态页读回下一次续期为 2028 年 1 月 1 日。 | 金额以美分在本地估算，真实税费、支付授权、发票号、供应商按比例计费及对账仍需外部接入。 | 保留三档价格、用量条和选中边框。本站采用紧凑的原生计费周期选择和单独报价确认，公开图为分段切换与底部摘要。 |

## Verification

Run `node --test src/subscriptions/plans.test.ts` for arithmetic, UTC transitions, single-use trial extensions and resource checks. To repeat the six-route production browser run, set `SMOKE_SITE_URL` to the running site including its base path, set `CHROMIUM_PATH` when using system Chromium, and run `node src/subscriptions/subscriptions.browser.mjs`. The browser test uses isolated contexts, two tabs, a 1360 px desktop viewport and a 390 px mobile viewport.

Import named components from `./subscriptions`. Each catalog entry contains its import and JSX example.
