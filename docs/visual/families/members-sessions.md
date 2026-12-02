# 成员与会话组件视觉复核

2026-12-02 在 Chromium 中打开了 11 个公开预览，并以 1360 × 920、390 × 844 两种视口检查本站的旧版与新版。旧版基线为 `fa1ede8`。公开页面用来核对布局、控制位置和可见状态。表内功能通过本站交互与独立账号实测。参考截图不随项目发布。[旧版基线](https://github.com/caovc/pro-aisdk/commit/fa1ede8)

| 本站演示 | 实测 | 可见差异与剩余工作 | 公开预览 |
| --- | --- | --- | --- |
| [members-table](https://caovc.github.io/pro-aisdk/#members-table) | 按公开分组将活跃成员和待处理邀请分开展示。保护最后一位所有者，更新角色、续邀及撤销；相同本机工作区的接受记录会自动出现在成员表。可选账户服务可实际撤销或调整已加入的库成员。 | 公开预览用头像、活动时间、角色选择和独立邀请组；本站用原创姓名缩写，保留搜索、邀请链接与显式移除操作。 真实组织目录、SSO、邮件投递与外部审计导出仍待接入。 | [公开组件](https://www.aisdkagents.com/ai-components/members-table) |
| [invite-members](https://caovc.github.io/pro-aisdk/#invite-members) | 从预填地址开始，逐个移除地址、规范化粘贴、检查重复和非法地址，超过可用席位无法提交。新邀请占座，生成限时可在本浏览器目录中接受的链接。自托管入口签发真实一次性编辑或阅读代码。 | 复现已录入地址芯片、角色选择、席位和主要操作的层级，本站批量结果给每个地址一个独立链接。 真实账单席位和邮件服务未连接；浏览器邀请仅属于本机目录，跨设备使用服务端邀请。 | [公开组件](https://www.aisdkagents.com/ai-components/invite-members) |
| [role-editor](https://caovc.github.io/pro-aisdk/#role-editor) | 复制内建策略后，权限矩阵出现可比较的自定义列。修改许可和额度、验证高级模型的预算约束、保存并分配，刷新仍可再次编辑同一角色。策略按工作区隔离。 | 公开预览为多角色权限矩阵；本站展示四种能力与副本比较，编辑表单只在复制后展开。 自定义策略仍保存在浏览器；真实服务执行所有者、编辑及阅读三种权限，未执行自定义模型额度。 | [公开组件](https://www.aisdkagents.com/ai-components/role-editor) |
| [access-request](https://caovc.github.io/pro-aisdk/#access-request) | 浏览器保留申请、复核人、原因和审批过程。自托管后可提交给指定库所有者，所有者同一事务记录决定并授予真实编辑权限。拒绝须注明理由，申请人可修改后再次提交。 | 参考画面在小卡片里并列权限说明、复核人及申请操作；本站有独立复核及历史记录区，可选服务操作收在详情中。 缺少邮件或推送通知及从外部模型授权错误自动触发的申请。 | [公开组件](https://www.aisdkagents.com/ai-components/access-request) |
| [workspace-switcher](https://caovc.github.io/pro-aisdk/#workspace-switcher) | 工作区选择、加入及创建跨刷新保留，可用方向键移动；切换到新的空间后成员、策略、请求均隔离。可选服务读取签入账号真正有权打开的库，跳转到该库的团队聊天。 | 参考是窄型工作区菜单；本站增加原创颜色标记和选中符号，将新建和切换失败演示折叠。 商业套餐、供应商工作区开通和跨设备默认库偏好未接入。 | [公开组件](https://www.aisdkagents.com/ai-components/workspace-switcher) |
| [invite-accept](https://caovc.github.io/pro-aisdk/#invite-accept) | 根据邀请链接读取目标空间、地址、角色和截止时间。实际验证错误地址、首次接受、刷新后重复使用不可再接受。不匹配、过期或撤销均禁用动作；自托管下可将阅读邀请码兑换为真实成员资格。 | 参照窄卡、品牌标记、邀请人和角色摘要；本站把演示状态选择折叠，保留独立账号服务兑换入口。 邮箱实际所有权校验、邀请邮件和身份提供商回调未接入。 | [公开组件](https://www.aisdkagents.com/ai-components/invite-accept) |
| [thread-search](https://caovc.github.io/pro-aisdk/#thread-search) | 标题、文件、模型、工作区及正文按相关性排序，保留筛选和键盘打开；浏览器用拼错的 relesae 实际找到发布检查，列表改名后的新标题也可检索。 | 保持公开双栏结果和内容预览、上方查询与筛选；修正多行结果的按钮高度，行内保留原创对话和状态。 未建立跨所有账号的搜索索引、学习型语义搜索或服务端分页搜索。 | [公开组件](https://www.aisdkagents.com/ai-components/thread-search) |
| [session-list](https://caovc.github.io/pro-aisdk/#session-list) | 保留按日期和置顶分组，8 条一页；新增会话跨过页界后展开旧记录、改名并从搜索找回。额外的账号库可从另一设备读取允许访问的对话快照。 | 公开预览是窄型会话导航；本站把新建缩为图标，保留改名、分组和可折叠的服务端快照列表。 活动会话按浏览器保存。服务端库支持已发布快照，持续双向同步、实时游标分页未接入。 | [公开组件](https://www.aisdkagents.com/ai-components/session-list) |
| [session-tabs](https://caovc.github.io/pro-aisdk/#session-tabs) | 从所选标签打开独立窗口，在该线程输入消息，原页面能读取新消息；弹窗仍绑定原线程。保留拖放、键盘选择、排序和关闭。 | 公开标签条包含加号、关闭及活动内容面板；本站压缩加号并把窗口及键盘排序动作放在内容区。 跨设备实时同步已打开的标签、浏览器窗口位置恢复尚未接入。 | [公开组件](https://www.aisdkagents.com/ai-components/session-tabs) |
| [thread-header](https://caovc.github.io/pro-aisdk/#thread-header) | 静态 Pages 能生成内容仅放 URL fragment 的便携只读快照，另一设备可读取消息和同意记录。服务端版本仅当前授权成员可读，发布者或所有者撤销后同一链接立即无效，亦支持下载 Markdown。 | 公开标题、模型与分享同行；本站使用 ReUI 模型徽标及独立详情，分享区展开后提供本地与受控链接。 便携快照不可撤销且有长度上限；可撤销模式需部署账户服务。文件内容仍是名称引用。 | [公开组件](https://www.aisdkagents.com/ai-components/thread-header) |
| [chat-screen](https://caovc.github.io/pro-aisdk/#chat-screen) | 打开窗口后在同一保存线程继续编辑，审批写入实际时间，自包含链接能展示决定。可选本机 Gateway 使用最近六条消息流式生成可采纳结果，并以注入测试模型验证真实 HTTP 路径；外部模型需配置凭据。 | 保留原站侧栏、工具折叠、审批、正文及底部输入；手机侧栏可收起，原创建议和文字操作与参考不同。 在线工具执行、不可抵赖的审批日志、持续托管流和中断后续传仍缺少。 | [公开组件](https://www.aisdkagents.com/ai-components/chat-screen) |

在 Node.js 24 上以 Pages 的项目路径构建，然后执行成员与会话浏览器脚本，可复验座席、邀请生命周期、权限申请、服务端授权、便携链接、已撤销链接、独立窗口及移动端显示。脚本运行临时数据库和两个互相隔离的浏览器环境。[成员实现与配置](../../../src/workspace-members/README.md) · [会话实现与配置](../../../src/sessions-ui/README.md) · [逐路由测试](../../../src/workspace-members/members-and-threads.browser.mjs)

邀请接受回归使用另一个标签页持有同一成员名册的 Web Lock。等待期间接受按钮被禁用。持久化成功后页面给出成员创建回执，再刷新会显示已使用；模拟浏览器存储配额错误时可以重试。验收单独读取有名称的状态输出，避免隐藏的场景选项被当作回执。
