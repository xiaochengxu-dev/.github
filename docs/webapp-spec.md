# 前端规范（WEB）

> 最后核对：2026-12-04。执行器：`node tools/webapp-audit.mjs`（根仓）。规则编号 `WEB-xx`
> 在提交信息、评审意见、待办里直接引用——说「WEB-17 没过」比说「404 缓存头没生效」少一轮解释。
>
> 适用范围：所有挂在 `*.xiaochengxu.dev` 的静态前端。参考实现：`www`（多页门户）、
> `markdown-editor`（PWA 最完整）。两者与本文件冲突时以本文件为准，并回头把代码对齐。
>
> 本文件取代此前的 `webapp-baseline.md`（同一份东西，改名成"规范"并补了编号与执行器）。

## 怎么用（三种场景，同一套规则）

| 场景 | 做什么 |
|---|---|
| 检查现有站 | `node tools/webapp-audit.mjs`（只读、不发布）；`--strict` 时 P0 失败即非零退出，可进 CI |
| 新站 / 新页面接入 | 按 §7 清单做，然后 `--site <名字> --strict`（还没注册进 `projects.json` 时用 `--host <域名>`）全绿才算完成 |
| 优化参考 | 先看 §8「症状 → 规则」，别凭直觉改 |

审计分三种判定：**PASS**（自动验过）、**FAIL**（自动验过且不符）、**SKIP**（§9 登记的例外）。
**`--strict` 只对 P0 的 FAIL 报错**，P1/P2 报出来但不挡人。

编号按主题分段（`01-09` 首屏、`11-19` 缓存、`21-25` SW、`31-32` 压缩、`41-44` 换版、
`50-53` 门禁），段内留的空号是有意保留的：加规则往空号里插，**已有编号不重排**，
否则提交信息里的 `WEB-17` 会指向别的东西。

## 0. 三条原则

1. **首屏不靠 JS 才有内容**：HTML 里就该有字，JS 只做交互（`WEB-01`）。
2. **同名资源永不改内容**：改了就必须换 URL（`?v=<build-id>`），否则缓存一直给旧字节（`WEB-12`）。
3. **页面自证版本**：每个页面都能说出自己是哪次构建，发布后 60 秒内能自动换到新版（`WEB-41`）。

## 1. 首屏与结构

| 编号 | 级别 | 规则 | 怎么验 |
|---|---|---|---|
| WEB-01 | P0 | 列表 / 卡片 / 目录在**构建期**写进 HTML，不 `fetch(json)` 后拼 DOM | MANUAL：`curl -s $APP/` 直接能看到条目（不是空容器）；或禁用 JS 打开 |
| WEB-02 | P2 | 首屏阻塞请求 ≤8（所有 `<link rel=stylesheet>` + 未加 `defer/async` 的 JS） | 自动：数一遍并报数；超了就把设计系统 CSS 在部署时合并 |
| WEB-03 | P1 | 明暗主题在 `<head>` 内联同步脚本读 `localStorage`，防闪白 | MANUAL：看首屏有无主题闪烁（或 grep `localStorage` 在 head 内联） |
| WEB-04 | P2 | 非首屏图 `loading="lazy"` + 写死 `width`/`height`（防 CLS） | 自动：统计缺 `width`/`height` 的 `<img>` |
| WEB-05 | P0 | **门户三站**（`www` / `plugins` / `xshell-web`）共用同一套外壳：暗色（`:root`）与明色（`html[data-theme="light"]`）的设计 token 变量名与值相同、`.wrap` 宽度与 `.hero` 间距相同、页脚粘底（`body` flex + `.foot{margin-top:auto}`）、**导航条目文字与顺序、页脚版权与链接文字一致** | 自动：审计器取三站首个 stylesheet + 首页 `<nav class="nav">` / `<footer>` 比对；token 数少于下限（暗色 8 / 明色 5）直接判 FAIL，不会“抓不到就当一致”（`node tools/webapp-audit.mjs`） |

> WEB-02 为什么是 ≤8 而不是「1 个 CSS」：`markdown-editor` / `netdisk` / `ui` 这类应用引用的是 XUI
> 设计系统的 6~9 个小 CSS（tokens/reset/motion/layout/components/responsive），HTTP/2 下同连接多路复用，
> 拆开是当前约定。真超过 8 个才当成问题——补法是**部署时合并**，不是改运行时。

> WEB-05 为什么只约束三站：`markdown-editor` / `netdisk` / `ui` 用的是 XUI 设计系统（`ui` 仓），token 有单一真源；
> 门户三站没有共享文件、三仓各存一份 CSS，全靠「复制过去再手改」，所以只能用断言盯住。
> 2026-12-03 的 xshell portal 就是这么漂的：容器 1040 而不是 1120、没有明暗主题、另一套卡片语言——
> 审计 21 条全绿，但用户从一个站切到另一个站像换了个产品。改 **token、容器宽度、hero 间距、明暗主题、
> 页脚粘底、导航与页脚的文字/链接** 这些，三站必须同一次一起改；**品牌标（图标与 wordmark）不在此列**，
> 各站可以有自己的一行。审计器对这五项逐项比（暗色/明色两套 token 都取），其中一项抓不到就判 FAIL。

**例外（必须遵守，不是豁免）**：依赖用户本机数据的内容（如 `netdisk` 的自有文件列表）构建期拿不到，
判据换成「静态骨架 + 一句使用前提说明 + 离线页」三条。这类站点属
[`ops/decisions/0004`](../../ops/decisions/0004-static-apps-shell-managed-plugins.md)
的「纯静态站点 + XShell 托管插件提供能力」，**不要为了首屏有内容去加后端或反代 `/api`**。

**另一类例外：应用型站点**（`music-player` 等）首屏 HTML 里几乎没有可读文本（实测 0KB，
界面由 JS 渲染）。判据同样换成三条：**骨架能在 JS 就绪前画出来**（bootScreen/骨架屏）、
**外壳可交互不等于内容就绪**（`data-ready` 与编辑器/列表就绪分开）、**有离线兜底**。
不要拿门户站「禁用 JS 也能看到内容」的标准去要求它们。

## 2. 缓存与版本（四层，必须成对）

| 编号 | 级别 | 规则 | 怎么验 |
|---|---|---|---|
| WEB-11 | P0 | HTML 显式协商缓存：`max-age=0, stale-while-revalidate=86400`（秒开优先）或 `no-cache` | 自动：响应头含其一；`max-age` 不得大于 0 |
| WEB-12 | P0 | 页面引用的本地资源带 `?v=<build-id>`，且 `public, max-age=31536000, immutable` | 自动：取第一个带 `?v=` 的 css/js，验 200 + immutable |
| WEB-13 | P0 | `/build.json` = `no-store` + `application/json` | 自动 |
| WEB-14 | P0 | `/sw.js` = `no-cache` + `Service-Worker-Allowed: /` | 自动（无 SW 的站点跳过，见 §9 例外登记） |
| WEB-15 | P1 | 无版本号资源仍有 7 天兜底（`max-age=604800`） | 自动：剥掉 `?v=` 再请求一次 |
| WEB-16 | P0 | 所有响应带 `X-Content-Type-Options: nosniff` + `Referrer-Policy` | 自动：抽查 HTML / build.json / 资源三类 |
| WEB-17 | P1 | 错误响应（404）也必须带显式 `Cache-Control`，不能裸奔 | 自动：请求不存在路径，看有没有该头 |
| WEB-18 | P1 | `manifest.webmanifest` = `no-cache` + `application/manifest+json` | 自动（没有 manifest 的站点判 SKIP） |
| WEB-19 | P1 | HTML 里**所有**本地资源都带 `?v=`，不只 css/js（favicon、apple-touch-icon、卡片图标、截图） | 自动：扫 `src`/`href` 全量，列出缺版本号的 |
| WEB-50 | P2 | `manifest.webmanifest` 的 `icons[].src` / `screenshots[].src` 也带 `?v=`（否则已装桌面的图标最多旧 7 天） | 自动：解析 manifest JSON（没有 manifest 判 SKIP） |

两条硬规矩：

- **`add_header` 一旦在某 `location` 出现，server 级整体不继承**：每个带 `add_header` 的 location 都要
  重复安全头（否则那类响应静默丢头）；**错误响应（404/410）要加 `always`**，否则 nginx 会跳过
  （`WEB-17` 就是这么漏的）。
- **带 `?v=` 的 URL 必须真的可达**：改缓存键不等于改内容，`?v=` 资源 404 = 页面没样式。发布后要测。

## 3. Service Worker

| 编号 | 级别 | 规则 | 怎么验 |
|---|---|---|---|
| WEB-21 | P0 | `sw.js` 在站点根（作用域 `/`），且有一行 `const VERSION = "...";`（**行首、行尾就结束**，同一行不许带注释） | 自动：200 + 整行匹配 |
| WEB-22 | P0 | 缓存名含 build-id，`activate` 删同前缀旧缓存 | 自动（启发式 grep `CACHE` 名引用 `VERSION`）+ MANUAL 看 activate |
| WEB-23 | P0 | **不拦** `/build.json`（版本探针被 SW 缓存住 = 永不换版）。SW 脚本自身的更新请求浏览器本来就不经过 SW，无需处理 | 自动：看 `pathname` 判断里有没有放行 |
| WEB-24 | P0 | 导航 = 缓存优先 + 后台换新（首次打开才等网络，上限 ~4s）；**不要网络优先** | MANUAL：读 `handleNavigate` |
| WEB-25 | P1 | 离线兜底要有给人看的页面（不是浏览器错误页） | 自动（grep `offline`）+ MANUAL 断网刷新 |

要点：静态资源带 `?v=` 用纯缓存优先（同版本字节不变，回源只能 304）；预缓存只放"壳"，
用 `cache: "no-cache"` 做条件请求，**单个文件失败不阻断安装**；新 worker 接管由页面监听
`controllerchange` 刷新，**首次安装不要刷**（会白闪）。

## 4. 换版（build-id）

**三处必须一致**（缺一不可，`WEB-41`）：

| 位置 | 谁写 |
|---|---|
| `<meta name="build-id" content="<id>">` | 发布流水线注入 |
| `sw.js` 的 `const VERSION = "<id>";`（行首、单独一行） | 发布流水线 sed |
| `/build.json` 的 `buildId` | 发布流水线生成 |

| 编号 | 级别 | 规则 | 怎么验 |
|---|---|---|---|
| WEB-41 | P0 | 上面三处必须相等，且页面 meta 不是 `__BUILD_ID__` 占位符 | 自动：拉页面 + build.json + sw.js 比对 |
| WEB-43 | P0 | 旧的 `/.build-info` 端点必须已下线（任何站点出现都算失败） | 自动：请求它，期望 404 |
| WEB-44 | P0 | `/build.json` 五个字段：`buildId` / `commit`(40 位) / `commitShort`(7 位) / `builtAt` / `repo` | 自动 |

`/build.json` 字段固定为 `buildId / commit(40 位) / commitShort(7 位) / builtAt(UTC) / repo`，
**全站一套**（`WEB-44`）。旧的 `/.build-info` 端点已废弃，任何站点出现它都算失败（`WEB-43`）。

页面侧：`assets/pwa.js` 每 60s + 回到前台 + bfcache 恢复时取 `/build.json` 比对 meta，
不一致就刷新，用 `localStorage` 保证「每个 build 只自动刷一次」。**有未保存状态的应用必须先落盘再刷**
（参考 `markdown-editor` 的 `reloadSafely`）。

## 5. 压缩

| 编号 | 级别 | 规则 | 怎么验 |
|---|---|---|---|
| WEB-31 | P0 | 文本资源 gzip 静态命中（部署时 `gzip -9`，运行时只做 `gzip_static`） | 自动：256B~1KB 探针带 `Accept-Encoding: gzip` |
| WEB-32 | P0 | 同上，brotli 静态命中（`brotli -11`） | 自动：同一探针带 `Accept-Encoding: br` |

两条容易搞错：

- **探针必须 256B~1KB**：大于 1KB 时 nginx 的 `gzip_min_length 1024` 会自己压，看到 `Content-Encoding`
  分不清「静态命中」还是「运行时压缩」；小于 256B 不生成 `.gz`。
  发布流水线用 `pick_probe` **扫部署目录**自动挑（权威）；审计器只能从几个常见小文件里试，
  都不在窗口内时判 SKIP 而不是 FAIL——所以「审计 SKIP」不等于「压缩没配」，以流水线断言为准。
- **部署机缺 brotli CLI 必须直接失败**，否则静默退化成只有 gzip（真发生过，瞒了很久）。

## 6. 发布门禁（不是 HTTP 能查的，属仓库/流水线）

| 编号 | 级别 | 规则 | 落点 |
|---|---|---|---|
| WEB-51 | P0 | 发布前：`node --check` 全部 JS（含 `sw.js`）、manifest/JSON 合法、SW 预缓存清单文件存在、生成物与源一致 | 各站 pipeline 第 2 步 |
| WEB-52 | P0 | 发布后：统一调 `assert_static_delivery`（版本自证 + 缓存头 + gzip/br 双命中），不各写一份 curl | `webhook/projects/<站>.sh` 末步 |
| WEB-53 | P0 | **改 nginx 缓存头必须同一次改断言**（反方向也一样） | `ops/servers/hk/nginx/` ↔ `webhook/projects/lib/common.sh` |
| WEB-54 | P1 | 动作按钮只用四个动词（安装 / 打开 / 详情 / 源码），等级与顺序固定：`安装` = primary 且每屏唯一，其余一律 ghost；`源码` 只上详情页；新标签外链带 ↗；按钮字不加对象名 | 根仓 `tools/button-check.mjs`（读 www / plugins 的 HTML，进 pre-commit）；约定细则见 [CONTRIBUTING「动作按钮」](../CONTRIBUTING.md) |

## 7. 新站接入清单

按顺序做，每步都对应上面的编号：

1. **页面**：静态多页或单页都行，但首屏内容写进 HTML（`WEB-01`）；`<head>` 里有主题内联脚本（`WEB-03`）；
   本地资源写 `?v=__BUILD_ID__`（`WEB-19`，`www` 手写、其余站点由注入器自动补）。
2. **PWA**（要装进桌面就必须）：`manifest.webmanifest`（icons 192/512 + maskable，带 `?v=`）、
   根作用域 `sw.js`（`const VERSION = "__BUILD_ID__";` 独立一行、缓存优先导航、放行 `/build.json`、
   离线兜底）、`assets/pwa.js`（注册 SW + 轮询 `/build.json` 自动换版）。
3. **流水线**：`webhook/config/projects.json` 注册 + `projects/<名字>.sh`；至少包含
   同步 → 门禁（`node --check`、manifest 合法、生成物与源一致）→ 注入 build-id → 预压缩 →
   rsync → `assert_static_delivery`（`WEB-51/52`）。
4. **nginx**：在 `ops/servers/hk/nginx/xiaochengxu-static.conf` 加一个 server 块（四层缓存 + 安全头，
   照抄相邻站点），回填 `ops/inventory/nginx.md` 的 sha256 与体积，push `ops` 自动下发。
5. **验收**：`node tools/webapp-audit.mjs --site <名字> --strict` 必须退出 0；
   再做两项人工——**断网刷新**能打开上次页面或离线页、**禁用 JS** 打开仍能看到主要内容。

```bash
node tools/webapp-audit.mjs --site <名字> --strict   # P0 有任何 FAIL 就非零退出
```

## 8. 症状 → 规则（优化参考）

| 症状 | 先看 | 常见原因 |
|---|---|---|
| 改了样式，用户说没变 | WEB-12 / WEB-19 | 资源没带 `?v=`，或带了但 nginx 没走 `immutable` 分支 |
| 发布后要手动 F5 才生效 | WEB-41 / WEB-23 | meta 没注入、SW 拦了 build.json、三处版本不一致 |
| 首屏空白一下才出内容 | WEB-01 | 内容靠 `fetch` 渲染；改成构建期生成 |
| 打开要等、白屏久 | WEB-11 | HTML 没有显式缓存策略（启发式缓存最坏：又慢又旧）；或首屏资源过多（WEB-02） |
| 桌面图标不更新 | WEB-50 | 图标文件没带 `?v=`，已装桌面按旧 URL 拿旧图（7 天） |
| 分享缩略图不更新 | —（有意为之） | `og:image` **故意不版本化**（爬虫按 URL 缓存）；真要换缩略图就换文件名 |
| 断网打开是浏览器错误页 | WEB-25 | 没有离线兜底或没有预缓存壳 |
| 流量异常、首包没压缩 | WEB-31 / WEB-32 | 部署机缺 brotli、或 `precompress` 被跳过 |
| 404 之后一直 404（部署完还进不去） | WEB-17 | 错误响应没显式缓存头，被浏览器/中间层缓存住 |
| 新页面永远不换版 | WEB-41 | 新页面漏了 `pwa.js` 或 `<meta build-id>` |

## 9. 例外登记（机器可读，执行器直接读这一段）

```audit-exceptions
no-sw: xshell-web plugins
no-offline: xshell-test
```

- `no-sw`：**产品决定不装进桌面**（XShell 产品页 / 插件目录），`WEB-14/21/22/23/24/25`
  一律判 SKIP，其余规则照查。
- `no-offline`：`xshell-test` 是验收夹具，断网场景由壳侧测试覆盖，站点本身不做离线兜底
  （`WEB-25` SKIP，SW 其余规则照查）。

要改变主意 → 按 §3 补齐后从对应行删掉，别用"暂时"绕过去。

## 10. 现状与已知缺口

**现状以执行器输出为准，不要手抄表格**（手抄的表一天就过期）：

```bash
node tools/webapp-audit.mjs            # 全部站点：PASS / FAIL / SKIP 矩阵 + 不符合项
node tools/webapp-audit.mjs --strict   # P0 有 FAIL 就非零退出（可进 CI）
```

### 10.1 首屏实测（2026-12-03，冷启动、真实网络）

方法：本地起一个**同源反代**指向线上站，注一段 `PerformanceObserver` 采集
FCP / LCP / CLS / 长任务，每次加载给资源加 cache-buster 保证是冷启动。
所以这些数字**不含 DNS/TLS**（代理到上游的连接是预热的，真机首次访问再加约 200ms），
用于**站间相对比较**，不是绝对用户感知。取样 2 次取中位。

| 站点 | FCP | LCP | CLS | 长任务（>50ms 合计） |
|---|---:|---:|---:|---:|
| www | 40ms | 40ms | 0.000 | 0 |
| music-player | 228ms | 820ms | 0.002 | 0 |
| markdown-editor | 228ms | 588ms | 0.001 | **320ms / 4 个** |
| netdisk | 340ms | 340ms | 0.000 | 0 |
| ui | 152ms | 248ms | **0.026** | 0 |

读法：`www` / `netdisk` 已经贴着「一个 RTT + 字节」的下限；`music-player` 的 LCP 来自列表首次渲染
（应用型，符合形态）。**两处看起来还能压的，都试过并且结论是「不值得」**（2026-12-03 实测）：

- `markdown-editor` 的 433ms 长任务：把 5 个 XUI 脚本合并成 1 个后，长任务反而 **320ms vs 基线 290ms**
  （同一台机器、同一页面，噪声量级）。说明成本在**执行**（vditor + 应用启动），不在文件个数——
  真要继续降只能做产品级拆分（首屏只 boot 编辑器外的功能），不是部署期能做的，**不改**。
- `ui` 的 CLS 0.026：位移来自 `DIV.sc-controls` + 4 个 `SPAN.xui-nav-text` 的**同一次**横/纵位移，
  即 JS 填充主题/皮肤控件后顶栏重排。试过给 `.sc-controls` 预留 `min-height`，**CLS 不变**（不是高度问题，
  是宽度）；要彻底消得把控件改成静态渲染或给两个容器预留宽度（随语言/皮肤数量变化，很脆），
  而 0.026 已在 Web Vitals「良好」区间（<0.1），**不改**，仅登记。

最后核对（2026-12-04）：**没有未处理的 P2**。昨晚剩下的 `netdisk` 一条已随当天发布收口
（线上 `manifest.webmanifest` 的 `icons[].src` 现在带 `?v=20261204T084558Z-a11a6c7`，见下）。

当天已经处理掉的（留作清单，不再计入）：

- `netdisk` 的 manifest 图标未版本化（`WEB-50`）：注入器支持后一直等它重发；2026-12-04 那次发布
  已把 `?v=` 写进 manifest，改图标不再最多旧 7 天。
- `markdown-editor` 首屏 10 个阻塞 CSS → **部署期合并成 1 个**（`WEB-02` 现在 PASS）。
- 错误响应缺 `Cache-Control`（`WEB-17`）、ui 的 `/sw.js` 吃 7 天缓存（`WEB-14`）、
  ui 的版本常量写法（`WEB-21`）、`build.json` 缺 `repo`（`WEB-44`）：都已修。
- `www` 的 sitemap 写死、自校验路径写死、页面漏 `pwa.js` 靠人记：sitemap 改成生成物，
  第 2 步门禁覆盖 sitemap 一致性与每页 `pwa.js`/`meta`，第 5 步路径从 `catalog.json` 推导。

> 2026-12-03 当天已经修掉的三项（留作教训，不再计入）：错误响应缺 `Cache-Control`（`WEB-17`，
> nginx 少 `always`）、ui 的 `/sw.js` 吃了 7 天缓存（`WEB-14`）、ui 的版本常量写法与全站不一致（`WEB-21`）。
> 这三条都是**审计器先报出来的**，不是靠人看出来的。

## 11. 变更流程与踩坑

1. 改规则 → 先改本文件（编号不重用，废弃就标「已废弃」并写替代编号）。
2. 改 nginx 缓存头 → 同一次改 `assert_static_delivery`（`WEB-53`），否则下次发布必红。
3. 规则要能被执行：能 HTTP 判定的进 `tools/webapp-audit.mjs`；不能的写 MANUAL 做法，
   不要写成"请大家注意"。
4. 审计结果贴进提交信息或 PR 时，直接写编号：`WEB-17 FAIL`。
5. **别用 `curl … | grep -q` 做断言**（`WEB-52`）：发布脚本都是 `set -o pipefail`，
   `grep -q` 命中后立刻退出，curl 再写就被 SIGPIPE（141），整条管道判失败。
   症状是「线上明明有这行，自校验说没有」，且**页面越大越容易中**。
   用 `lib/common.sh` 的 `fetch_matches <url> <字面串>`（取回后 `case` 匹配，带 3 次重试）。
6. **版本常量必须「行首、独立一行、行尾就结束」**：`const VERSION = "<id>";`
   注入器按整行 sed、审计器按整行 grep，**同一行后面加注释就会双双失效**（缓存名换不掉、
   线上版本读不出来）。
7. 断言失败时先看**是不是断言本身错了**：2026-12-03 一天里的「发布失败」有两次是断言误判
   （管道 SIGPIPE、build.json 传了 7 位 sha）。报错信息要带「实际看到的值」，否则下一个人只能猜。
8. **合并资源只在部署期做，且 CSS 与 JS 的风险不是一个量级**（`webhook/projects/lib/bundle_assets.py`）：
   - **CSS 可以放心合**：没有执行语义，只影响解析基准。合并器会先查 `@import` 与相对 `url()`，
     遇到就不合（换解析基准会静默丢图），`media="print"` 也不参与。
   - **JS 合并会改变「多个 `<script>` 之间的事件循环边界」**。实测 `music-player` 把 29 个脚本并成
     1 个后，页面**静默空白且没有任何报错**：`js/vue-app.js` 依赖 `js/store/bridge.js` 之后的微任务
     先跑完，合并后 Vue 在 store 初始化之前挂载。二分定位后，流水线把边界写成
     `--js-stop-at js/store/bridge.js`，并断言「每页 ≤6 个 `<script src>`」防止悄悄退回。
   - **已知遗留**：合并后 Service Worker 的预缓存清单仍列着被合并的旧文件（它们还在产物里，
     所以不会 404），首次安装会多下一次（一次性约 180KB）。要彻底干净得让构建改写 `sw.js`，
     那有「静默改坏 SW」的风险，本次不做，留作已知成本。
   - 结论：**JS 合并必须逐站验证（本地起服务看首页 + 线上截图），并且把边界写进流水线并说明原因**；
     验证不了的站点就别合（`netdisk` 登录后行为要连后端，因而只合了 CSS）。
9. **按钮「看起来像」不算统一**（`WEB-54`）：等级和顺序靠静态门禁守，不靠人眼。两个已踩的坑——
   `<button>` 不继承页面字体（UA 给 Arial + `line-height:normal`，同一个 `.btn` 在 `<a>`/`<button>`
   上字宽差 ~1.3px），以及浅色主题下 ghost 的 2% 填充会读成「实心还是描边看邻居」——
   做法与改法见 [CONTRIBUTING「动作按钮」](../CONTRIBUTING.md)。