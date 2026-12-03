# 前端性能基线（Web app）

> 最后核对：2026-12-03。依据：`www`（门户，最新实践）、`markdown-editor`（PWA 实现最完整）、
> 线上 9 个子域实测（`curl -I` + `docker logs`）。
>
> 适用于所有挂在 `*.xiaochengxu.dev` 的前端。**参考实现**：`www/web` 与 `markdown-editor`；
> 两者不一致时以本文件为准，并回头把两边对齐。

## 0. 三条原则

1. **首屏不靠 JS 才有内容**——HTML 里就该有字，JS 只做交互。
2. **同名资源永不改内容**——改了就必须换 URL（`?v=<build-id>`），否则缓存会一直给旧字节。
3. **页面自证版本**——每个页面都能说出自己是哪次构建，发布后 60 秒内用户能自动换到新版。

## 1. 首屏与静态化

1. 列表 / 卡片 / 目录这类内容**在构建期就写进 HTML**，不要 `fetch(json)` 后拼 DOM。
   收益：无 JS 也可见、可被爬虫收录、少一个 RTT、不会先闪一下空列表。
   - 反例（已修）：www 首页曾用 `catalog.json` 渲染卡片。
   - 例外：**依赖用户本机数据的内容**（如 `netdisk` 的自有文件列表）构建期拿不到，只能客户端渲染。
     这类站点按 [`ops/decisions/0004`](../../ops/decisions/0004-static-apps-shell-managed-plugins.md)
     属「纯静态站点 + XShell 托管插件提供能力」：首屏写静态骨架，并明确说「需要在 XShell 中使用」，
     **不要为了「首屏有内容」去加后端或反代 `/api`**——那会把个人数据搬上共享主机。
2. 首屏关键路径只有：1 个 HTML + 1 个 CSS + ≤2 个 JS（业务脚本 + PWA 注册/换版脚本）。
   不引第三方字体/CDN/统计脚本。
3. 明暗主题在 `<head>` 里用**内联同步脚本**读 `localStorage` 再设 `data-theme`，避免闪白/闪黑。
4. 图片：非首屏一律 `loading="lazy"`，并写死 `width`/`height`（防 CLS）；首屏图别 lazy。

## 2. 版本与缓存（必须成对）

四层，缺一层就会出现"改了不生效"或"发布后还被旧缓存卡住"：

| 资源 | 头 | 理由 |
|---|---|---|
| HTML | `max-age=0, stale-while-revalidate=86400`（秒开优先） | **先画缓存里的旧页，后台再校验**；新鲜度由页面里的 build-id 探针兜底（见 §4）。代价是发布后第一次打开可能先闪一下上一版 |
| `?v=<build-id>` 的资源 | `public, max-age=31536000, immutable` | URL 随 build 变，内容不可变，可以放心一年 |
| 无版本号的 css/js/图片 | `public, max-age=604800` | 兜底，7 天 |
| `/build.json` | `no-store` | 版本探针本身不能被缓存 |
| `/sw.js` | `no-cache` + `Service-Worker-Allowed: /` | SW 必须可更新；`Service-Worker-Allowed` 要写在 `location` 里 |

两条硬规矩：
- **HTML 里所有本地静态资源都要带 `?v=<build-id>`**（占位符 `__BUILD_ID__` 由发布流水线替换），
  **包括 favicon、apple-touch-icon、卡片图标、截图**。不带版本号就只能拿 7 天缓存，
  改图标/样式后老用户看到的是旧的。
  `www` 的流水线第 2 步已把这条做成门禁：任何 `src`/`href` 指向本地 `css/js/图片` 却没带 `?v=` 直接发布失败。
- **`add_header` 一旦在某 `location` 出现，server 级整体不继承**。每个带 `add_header` 的 location
  都要重复安全头（`X-Content-Type-Options` / `Referrer-Policy`），否则那类响应会静默丢头。

为什么 HTML 允许 stale-while-revalidate：**秒开优先**。缓存里有就先画，后台再校验；
"会不会一直看旧页"由 `/build.json`（`no-store`）+ 页面 `meta build-id` 的探针独立回答（见 §4），
不靠 HTML 的缓存策略。旧浏览器不支持这个指令时会退化成"每次校验"，行为与 `no-cache` 等价，安全。
代价只有一个：发布后第一次打开可能先闪一下上一版（约 100–300ms），随后由探针自动刷新。

## 3. Service Worker

1. 每个 app 都要有 `sw.js`，放站点根（作用域 `/`），否则 Chrome 装不成 PWA、也没有离线。
2. 缓存名必须含 build-id：`xcx-www-<build-id>`；`activate` 里删掉同前缀的旧缓存。
3. 导航请求：**缓存优先 + 后台换新**，本版本首次打开才等网络（上限 ~4s）。
   不要用网络优先——那等于每次打开都多一个往返，而新鲜度由 build-id 探针负责。
4. 静态资源：带 `?v=` 的用**纯缓存优先**（同版本内字节不变，回源只能拿 304）；
   不带版本号的资源不要预缓存。
5. 预缓存只放"壳"（HTML、首屏 CSS/JS、manifest、favicon），用 `cache: "no-cache"` 做条件请求；
   单个文件失败不要阻断安装。
6. 跨域请求、`/build.json`、`/sw.js` **一律不拦**。前者交给网络，后两者是刷新机制本身。
7. 离线兜底要给人看的页面（不是浏览器错误页）。
8. 新 worker 接管后由页面监听 `controllerchange` 刷新；**首次安装不要刷**（会白闪一次）。

## 4. 换版（build-id）

三处必须一致，缺一不可：

| 位置 | 谁写 |
|---|---|
| `<meta name="build-id" content="<id>">` | 发布流水线注入 |
| `sw.js` 的 `const VERSION = "<id>";`（**行首、单独一行**） | 发布流水线 sed |
| `/build.json` 的 `buildId` | 发布流水线生成 |

页面侧：`assets/pwa.js` 每 60s + 回到前台 + bfcache 恢复时取 `/build.json` 比对 meta，
不一致就刷新，并用 `localStorage` 记录"每个 build 只自动刷一次"防循环。
**有未保存状态的应用必须先落盘再刷新**（参考 `markdown-editor` 的 `reloadSafely`）。

## 5. 压缩

1. 部署时预压缩 `.gz`（gzip -9）与 `.br`（brotli -11），运行时只做 `gzip_static` / `brotli_static` 命中。
2. 部署机必须有 brotli CLI：**缺了要直接失败**，否则会静默退化成只有 gzip（实际发生过，持续了很久）。
3. 验证要用 **<1024 B 的文件**当探针（如 `manifest.webmanifest`）：它小于 `gzip_min_length`，
   只有静态压缩命中才会带 `Content-Encoding`；拿大文件测分不清静态命中和运行时压缩。

## 6. 发布门禁与自检

发布前（挡住"推上去就是坏的"）：

- `node --check` 所有 JS（含 `sw.js`）
- manifest / JSON 合法性
- SW 预缓存清单里的文件都存在
- 生成物与源一致（改了 `catalog.json` 必须重跑生成器）

发布后（挡住"静默降级"）：

- 页面 meta = `sw.js` VERSION = `build.json`
- gzip 与 br 都命中
- 四层缓存头逐条正确
- 关键路径 200（含 `?v=` 的资源，别只测首页）

## 7. 新 app 接入清单

```bash
APP=https://<app>.xiaochengxu.dev
B=$(curl -sS "$APP/build.json" | python3 -c 'import json,sys;print(json.load(sys.stdin)["buildId"])')

curl -sS  "$APP/" | grep -o 'name="build-id" content="[^"]*"'      # 有值且不是 __BUILD_ID__
curl -sSI "$APP/"                       | grep -i cache-control      # max-age=0, stale-while-revalidate=86400
curl -sSI "$APP/sw.js"                  | grep -iE 'cache-control|service-worker-allowed'
curl -sS  "$APP/sw.js" | grep '^const VERSION'                     # 与本机 build.json 一致
curl -sSI "$APP/build.json"             | grep -i cache-control      # no-store
curl -sSI "$APP/assets/app.css?v=$B"    | grep -i cache-control      # immutable
curl -sSI -H 'Accept-Encoding: br'   "$APP/manifest.webmanifest" | grep -i content-encoding  # br
curl -sSI -H 'Accept-Encoding: gzip' "$APP/manifest.webmanifest" | grep -i content-encoding  # gzip
```

再加两项人工检查：**断网刷新**能打开上次页面或离线页；**禁用 JS** 打开仍能看到主要内容。

## 8. 现状快照（2026-12-03，命令为准）

| 站点 | SW | meta build-id | 资源带 `?v=` | 版本探针 | HTML 秒开（SWR） | gzip | br |
|---|---|---|---|---|---|---|---|
| www | ✅ | ✅ | ✅ | `build.json` | ✅ | ✅ | ✅ |
| xshell-test | ✅ | ✅ | ✅ | `build.json` | ✅ | ✅ | ✅ |
| markdown-editor | ✅ | ✅ | ✅ | `build.json` | ✅ | ✅ | ✅ |
| music-player | ✅ | ✅ | ✅ | `build.json` | ✅ | ✅ | ✅ |
| netdisk | ✅ | ✅ | ✅ | `build.json` | ✅ | ✅ | ✅ |
| ui | ✅ | ✅ | ✅ | `build.json` | ✅ | ✅ | ✅ |
| xshell（产品页） | ❌ | ✅ | ✅ | `build.json` | ✅ | ✅ | ✅ |
| plugins | ❌ | ✅ | ✅ | `build.json` | ✅ | ✅ | ✅ |

结论：

1. **除两个"不装进桌面"的站点外，八项全绿**（2026-12-03 用 `curl -I` + 页面 meta 逐站核过）：
   `?v=` 由发布注入器统一补（`markdown-editor` 用自己的 `inject-build-id.mjs`，行为一致），
   版本探针全是 `build.json` + 同一套字段，br 全站命中。
2. **只剩一个产品决定**：`xshell` 产品页 / `plugins` 目录页要不要 Service Worker（离线 + 换版）。
   要"装进桌面"就按 §3 补；不做就接受"无离线、无 SW 缓存"，其余七列它们已经是 ✅。
3. **验收别手写 curl**：发布流水线统一调 `webhook/projects/lib/common.sh` 的
   `assert_static_delivery`（版本自证 + 缓存头 + gzip/br 双命中），探针由 `pick_probe`
   在 256B~1KB 里自动挑。**改 nginx 的缓存头必须同时改这条断言**，反过来也一样——
   2026-12-03 就有半天时间是「nginx 已换策略、断言还要求旧策略」，那种窗口里任何一次发布都会红。
4. **依赖插件的站点**（`netdisk` 等）对照本表前先读 §1 的例外：它们"首屏无内容"不是缺陷，
   判据换成「静态骨架 + 使用前提说明 + 离线页」三条；拿门户站的标准去要求它们会推错方向。
