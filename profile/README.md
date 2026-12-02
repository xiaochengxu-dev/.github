# xiaochengxu-dev

<sub>**中文** · [English](./README.en.md)</sub>

一组自成体系的「匣」应用，外加一个专门用来跑它们的 Windows 宿主。

同一份静态代码三种形态：浏览器里是 PWA，装进 XShell 之后是能读写本地目录、无边框、离线秒开的桌面应用，`file://` 打开则自动降级到 localStorage 兜底。

<img src="./assets/xshell-panel-dark.png" width="720" alt="XShell 面板：安装应用、XShell 测试台、云匣 XDrive、墨匣 XNote、音匣 XPlayer，底部显示「4 个应用 · 2 运行中」与 XShell v0.3.0">

## 产品矩阵

| 产品 | 仓库 | 主语言 | 线上 | 一句话 |
| --- | --- | --- | --- | --- |
| 墨匣 XNote | [`markdown-editor`](https://github.com/xiaochengxu-dev/markdown-editor) | JavaScript | [markdown.xiaochengxu.dev](https://markdown.xiaochengxu.dev) | 本地优先、无登录、零构建的 Markdown 编辑器 |
| 云匣 XDrive | [`netdisk`](https://github.com/xiaochengxu-dev/netdisk) | Go + JavaScript | [netdisk.xiaochengxu.dev](https://netdisk.xiaochengxu.dev) | 个人网盘，Go 单二进制服务端（纯 stdlib）+ 类资源管理器前端，后端可接本地磁盘 / SeaweedFS / 腾讯云 COS |
| 音匣 XPlayer | [`music-player`](https://github.com/xiaochengxu-dev/music-player) | JavaScript | — | 带桌面歌词的音乐播放器，音源按 L1 内置 / L2 本地私有 / L3 远程三层治理 |
| XShell | [`XShell`](https://github.com/xiaochengxu-dev/XShell) | Rust | — | Windows 宿主：远程 PWA + 跨源能力桥 + 托盘启动器 |
| XUI | [`ui`](https://github.com/xiaochengxu-dev/ui) | JavaScript | [ui.xiaochengxu.dev](https://ui.xiaochengxu.dev) | 高密度桌面 / Web UI 设计系统，21 类组件，双主题 × 6 皮肤 × 3 密度 × 3 动效 |
| webhook | [`webhook`](https://github.com/xiaochengxu-dev/webhook) | Shell | [webhook.xiaochengxu.dev](https://webhook.xiaochengxu.dev) | push main → 门禁 + 原子替换 + 公网自校验 |

壳里装的这四个应用，界面长这样（同一个 Markdown 编辑器，浏览器与壳内是同一份代码）：

<img src="./assets/xnote-dark.png" width="640" alt="墨匣 XNote 在浏览器中运行（暗色主题）">

## 底座：XShell 在管什么

Windows 传统软件权限过大、到处写注册表、卸载留垃圾。XShell 把 iOS / Android 那套治理方式搬到桌面：应用只是远程 PWA，壳负责注册、授权、注入会话凭据、校验每次调用、按需清理数据。

壳不打包、不签名代码，只提供四件事：

| 能力 | 说明 |
| --- | --- |
| 安装 = 注册一条记录 | 只认 URL 加载的远程 PWA，无本地包 |
| 权限 = 声明上限 + 用户批准 | manifest 的 `x_shell.permissions` 是上限，批准不能越界 |
| 会话 = 每次开窗重签 token | token 只回答「你是谁」，不携带权限 |
| 卸载 = 零残留 | 吊销会话 → 清 WebView2 分区 → 删私有目录 → 删记录 |

技术选型：Rust + `tao` / `wry` / `tray-icon` + WebView2 + SQLite。v0.2 起补了媒体、浮层、事件、全局快捷键；v0.3 起补了受策略约束的 `net.fetch` / `net.download`（类型审批、断点续传、多连接、sha256 五段检查）。

## 共同约定

- **应用 = 纯静态站点，零构建，零外部依赖。** 不引 CDN、不引 telemetry，XUI 与图标全部本地。门禁和发布流水线跑同一条命令。
- **数据只落在壳的 Data Root。** 私有目录 `apps/<app_id>/data`，申请型共享目录 `shared/<slug>/`，审计日志 `audit/*.jsonl`；壳自身配置与 Data Root 解耦，在 `%APPDATA%\XShell\config.json`。
- **用不到的权限不申请。** 批准页写明「不批的后果」，失败要响：给错误码与替代路径，不假装成功。
- **`push` main 就是发布。** 这些是公开仓库，任何提交都等于公开上线；门禁在流水线里兜底，但别指望它替你兜住红线。
- **文档是真源。** 实现偏离设计时回写设计文档的「实现偏差登记」，而不是让文档慢慢烂掉。

## 状态

个人项目，边做边把设计文档与实现偏差登记回写进各仓库的 `docs/`。`markdown-editor`、`XShell`、`ui` 为 MIT。
