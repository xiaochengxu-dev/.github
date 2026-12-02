# xiaochengxu-dev

一组自成体系的「匣」应用，外加一个专门用来跑它们的 Windows 宿主。

同一份静态代码三种形态：浏览器里是 PWA，装进 XShell 之后是能读写本地目录、无边框、离线秒开的桌面应用，`file://` 打开则自动降级到 localStorage 兜底。

## 产品矩阵

| 产品 | 仓库 | 主语言 | 线上 | 一句话 |
| --- | --- | --- | --- | --- |
| 墨匣 XNote | [`markdown-editor`](https://github.com/xiaochengxu-dev/markdown-editor) | JavaScript | [markdown.xiaozhai.dev](https://markdown.xiaozhai.dev) | 本地优先、无登录、零构建的 Markdown 编辑器 |
| 云匣 XDrive | [`netdisk`](https://github.com/xiaochengxu-dev/netdisk) | Go + JavaScript | — | 个人网盘，类资源管理器前端，后端可接本地磁盘 / SeaweedFS / 腾讯云 COS |
| 音匣 XPlayer | [`music-player`](https://github.com/xiaochengxu-dev/music-player) | JavaScript | — | 带桌面歌词的音乐播放器（XShell v0.2 的四类底座能力就为它而加） |
| XShell | [`XShell`](https://github.com/xiaochengxu-dev/XShell) | Rust | — | Windows 宿主：远程 PWA + 跨源能力桥 + 托盘启动器 |
| XUI | [`ui`](https://github.com/xiaochengxu-dev/ui) | JavaScript | — | 设计系统与组件样式源，各应用 `web/vendor/xui` 从它同步 |
| webhook | [`webhook`](https://github.com/xiaochengxu-dev/webhook) | Shell | [webhook.xiaozhai.dev](https://webhook.xiaozhai.dev) | push 到 main 自动发布换 build |

## 底座：XShell 在管什么

Windows 传统软件权限过大、到处写注册表、卸载留垃圾。XShell 把 iOS / Android 那套治理方式搬到桌面：应用只是远程 PWA，壳负责注册、授权、注入会话凭据、校验每次调用、按需清理数据。

壳不打包、不签名代码，只提供四件事：

| 能力 | 说明 |
| --- | --- |
| 安装 = 注册一条记录 | 只认 URL 加载的远程 PWA，无本地包 |
| 权限 = 声明上限 + 用户批准 | manifest 的 `x_shell.permissions` 是上限，批准不能越界 |
| 会话 = 每次开窗重签 token | token 只回答「你是谁」，不携带权限 |
| 卸载 = 零残留 | 吊销会话 → 清 WebView2 分区 → 删私有目录 → 删记录 |

技术选型：Rust + `tao` / `wry` / `tray-icon` + WebView2 + SQLite。

## 共同约定

- **应用 = 纯静态站点，零构建。** 仓库里 `npm test` 就是发布门禁（语法门禁 + 静态站门禁），CI 与发布流水线跑同一条命令。
- **数据只落在壳的 Data Root。** 私有目录 `apps/<app_id>/data`，申请型共享目录 `shared/<slug>/`，审计日志 `audit/*.jsonl`；壳自身配置与 Data Root 解耦，在 `%APPDATA%\XShell\config.json`。
- **用不到的权限不申请。** 批准前那一页会写明「不批的后果」，失败要响：给出错误码与替代路径，不假装成功。
- **UI 一致，只在能力上降级。** 三种运行形态同一套界面，差异只体现在状态栏的存储与导入/导出的可用性上。

## 状态

个人项目，边做边把设计文档和实现偏差登记回写到各仓库的 `docs/`。`markdown-editor` 与 `XShell`、`ui` 为 MIT。
