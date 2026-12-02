# 浏览器视觉与交互验收

本轮使用 Chromium 打开原站桌面和手机目录、公开组件画面和可见的 Block 详情，也打开本站的对应路由。对照尺寸包含 1440px 桌面和 390px 手机。逐项依据、剩余差异和来源地址见[视觉台账](../VISUAL-REVIEW.md)与[机器可读记录](../visual-review.json)。

| 位置 | 实际观察与修订 |
| --- | --- |
| 目录首页 | 原站桌面标题实测 64px，离左边缘约 20px。预览按三列排列，分类文字、计数和卡片说明紧凑。本站将大标题缩为两行，移除右侧插图和彩色卡面，使用浅灰色一体卡片、实际示例截图和独立的打开入口。手机改为单列，保留主题、分类与搜索。 |
| 条目详情 | 对照公开详情后收窄目录栏和条目标题，扩大居中的浅色演示区。**Compare → Public catalog image** 打开该条目实际用于对照的原站目录图。其他参考链接打开原站详情。 |
| 已有 Block 和组件 | 逐项检查了视觉台账所列的全部本地入口。台账分别记录可操作预览、带 MIT 源码包的前端演示、本地服务指南、无直接参考的原创项目，以及仅有公开缩略图的情形。 |
| 目录卡片 | 可运行入口使用本站 Chromium 实拍 WebP，含 7 个模板。长界面在最多 760px 高的本地画面内取景。所有 30 个免费 Block 都有可操作预览及同页 MIT 注册包下载。Gateway 入口也使用本地演示的实拍封面，展开配置可查看真实模型的连接方式。 |
| 交互 | 浏览器回归覆盖目录联动筛选、详情导航、窄屏、覆盖台账、SDK 对话、免费组件和支持工作流。每个分组的额外交互检查列在视觉台账内。 |

[改版前后（均为本站）](gallery-before-after.webp) · [当前桌面目录](library-desktop.png) · [当前手机目录](library-mobile.png) · [审批与上下文等本地画面](components.webp) · [手机审批](approval-mobile.png)

## 重做对照

从仓库根目录运行开发服务。下面两条命令分别生成临时并排图、更新指定条目的本站缩略图。公开图仅保存在临时评审目录，站点使用本地演示截图。省略第二条命令中的 ID 会刷新全部可运行入口。

```sh
CHROMIUM_PATH=/usr/bin/chromium node scripts/compare-previews.mjs http://127.0.0.1:5173/ prompt-input approval-queue context-window
CHROMIUM_PATH=/usr/bin/chromium node scripts/capture-previews.mjs http://127.0.0.1:5173/ prompt-input approval-queue context-window
```

并排图显示公开目录的默认画面。要验证状态转换，可在本站详情打开 Compare 中的原站详情地址，再操作本地示例。记录能复核的具体状态和仍待补齐的差异。目录图中未展示的状态需要另外取得可观察证据。

## 重新生成最早的 51 个 Blocks 对照

分别构建提交 `3179609` 和当前版本，各启动一个本地静态预览。以下示例使用两个不同的端口。脚本根据历史清单逐项从两个站点截图，写入 51 页 PDF 与精选对照图。PDF 中的链接可打开在线演示、公开参考及接手清单。

```sh
CHROMIUM_PATH=/usr/bin/chromium node scripts/capture-history.mjs http://127.0.0.1:4173/pro-aisdk/ http://127.0.0.1:4174/pro-aisdk/
```
