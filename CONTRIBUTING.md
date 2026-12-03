# 约定

这些仓库都是「纯静态前端 + 薄门禁」的结构。**业务仓是公开的，`push` main 就等于发布**；
`webhook`、`ops` 是私有仓，但 `webhook` 的 `push` 同样会自更新线上。改代码前先读完这一页。

## 提交前跑什么

发布流水线跑的和你在本地跑的是同一条命令，没有「CI 上的特殊开关」。

| 仓库 | 提交前跑 |
| --- | --- |
| `markdown-editor` | `npm test` = 语法门禁（`node --check`）+ 静态站门禁（必需文件 / manifest / 图标像素 / SW 预缓存 / 无外链 / 无登录痕迹 / 相对资源） |
| `ui` | `npm run ci` = `verify.mjs` + `ci-check.mjs`；`npm run bench` 看性能 |
| `netdisk` | `go -C server test ./...`、`go -C server vet ./...`、`node tools/check-web.js` |
| `music-player` | `node tools/check-plugins.js`（音源红线）、`check-store-coverage.js`、`check-ui-hooks.js`、`check-vendor.js`、`check-deploy.js` |
| `XShell` | `cargo fmt --check`、`cargo clippy --locked --all-targets`、`cargo test --locked --all-targets`、`./tools/check-exe.ps1` |
| `xshell-test` | `python tools/check.py`（站点门禁；本地和发布流水线跑同一条） |
| `www` | `python tools/gen-app-pages.py`（改了 `catalog.json` 必须重跑并提交生成结果）、`node --check assets/*.js sw.js`（发布流水线第 2 步也跑） |
| `ops` | 没有本地门禁。改 `servers/hk/nginx/` 后**必须回填 `inventory/nginx.md` 的 sha256 与体积**——流水线第 2 步拿它比对快照，对不上直接失败；push 即下发（`projects/ops.sh`，失败自动回滚） |
| `webhook` | `python tests/selftest.py` |

端到端门禁不进 CI，但**动同步引擎 / 交互流程时必须本地跑过**：`markdown-editor` 的 `npm run test:e2e`、`npm run test:stories`、`npm run test:sync`（需本机 Chrome + `npm i --no-save puppeteer-core`）。

## 红线

这些不是建议，越过就是事故。

1. **凭据不进仓库。** COS / SeaweedFS 的 SecretId/SecretKey、密码哈希、会话密钥只落在服务器上的 `~/.config/.../config.json`（600）或 systemd EnvironmentFile；仓库里只有 `*.example.json` 占位。`plugin.json` 只允许声明配置项（`"type": "password"`），不允许出现明文值或私有实例地址。
2. **音源三层，只有 L1 会发出去。** L1 内置（`web/plugins/<id>/`，只收合法源，`unofficial: true` 禁止入库）→ 随应用发布；L2 私有（壳的 `DataRoot/apps/<app_id>/data/plugins/`）→ 只在本机；L3 远程 → 默认关闭，用户自己填。**Agent / 脚本不替用户启用、确认、导入未授权源。**
3. **路径安全。** 所有出入参路径 `path.Clean` 后还要校验仍在根内；ZIP 条目与 `Content-Disposition` 都要防注入。
4. **`/api/*` 全鉴权。** 除 `login` / `healthz`，写请求必须带 `X-XD-Request: 1`。
5. **零外链、零 telemetry。** 不引 CDN、不用外部字体服务，XUI 与图标全部本地。
6. **权限只申请用得到的。** manifest 的 `x_shell.permissions` 是上限，用户批准不能越界；明确不做的事（`net.proxy`、`sys.*`、本地包）保持不做，要翻案先写进设计文档。

## 前端规范（WEB-xx）

所有 `*.xiaochengxu.dev` 的前端都按 [`docs/webapp-spec.md`](docs/webapp-spec.md) 做。规范是**可执行的**：
每条规则有编号（`WEB-01`…`WEB-53`）与级别（P0/P1/P2），能用 HTTP 判定的都由根仓的执行器检查：

```powershell
node tools/webapp-audit.mjs            # 全部站点：PASS / FAIL / SKIP 矩阵 + 不符合项
node tools/webapp-audit.mjs --strict   # P0 有 FAIL 就非零退出（可进 CI）
```

三种用法：**查现有站**（跑审计）、**约束新站**（按规范 §7 接入，`--strict` 全绿才算完成）、
**优化参考**（规范 §8「症状 → 规则」）。发布侧的强制点在 `webhook/projects/lib/`
（`inject-build-id.sh` 注入版本、`precompress.py` 预压缩、`common.sh` 的统一断言），
两边对不上会直接发布失败。参考实现：`www`（门户，最全）与 `markdown-editor`（PWA 最完整）。

**门户三站（`www` / `plugins` / `xshell-web`）共用一套外壳**：设计 token、`.wrap` 宽度、顶栏条目文字与顺序、
页脚版权与链接——规则 `WEB-05`。三仓各存一份 CSS / HTML（没有共享文件），所以改其中任何一样，
**三个仓必须同一次一起改**；www 的详情页是生成物，还要改 `tools/gen-app-pages.py` 模板并重跑生成器。

## 文档是真源，不是事后补的说明

根目录的 `AGENTS.md`（有的话）是入口，`docs/` 里的设计文档是唯一真源。实现偏离设计时，**回写那份文档的「实现偏差登记」章节**——这是这套项目里最容易被跳过、也最贵的一条。

| 仓库 | 真源文档 |
| --- | --- |
| `markdown-editor` | `docs/产品与架构.md`、`docs/XShell接入.md`、`docs/发布与运维.md` |
| `XShell` | `docs/xshell-v0-设计与实施计划.md`、`docs/xshell-v0.2-能力契约.md`、`docs/xshell-v0.3-网络出口与文件下载能力设计.md` |
| `netdisk` | `docs/ARCHITECTURE.md`、`docs/API.md` |

## 提交信息

Conventional Commits 前缀，与现有历史一致：`feat:` / `fix:` / `perf:` / `refactor:` / `docs:` / `ci:` / `build:` / `chore:`。

一个提交只做一件事；第一行说清「改了什么 + 为什么」，细节放正文。**发布流水线会把提交信息当版本说明用**，别写「fix bug」。

## 没有壳也能验

浏览器里打开 `host-check.html?mock=xshell&perms=all` 会装一个与真壳同形状的 `window.__XSHELL__`，数据落 localStorage——同一条代码路径，适合开发与截图。真壳验收记录写在各仓库 `docs/验收记录.md`。

`netdisk` 一键本地联调：`powershell -NoProfile -ExecutionPolicy Bypass -File tools/dev.ps1`（seed 数据 + 后端 8791 + 静态 8787，自动把 `/api` 反代过去）。
