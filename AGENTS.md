# AGENTS.md · 组织级约定与主页

> 打开本仓先读这一页。本仓管两件事：**组织主页**（`profile/README.md`）+ **跨仓库约定**
> （[CONTRIBUTING.md](CONTRIBUTING.md)）。不发布站点，主页由 GitHub 直接渲染。

## 提交前跑什么

```powershell
node tools/check-i18n.mjs     # 中英文案漂移门禁；CI 也跑（.github/workflows/profile-i18n.yml）
```

`profile/README.md` 与 `profile/README.en.md` 是两份独立文件，靠人同步。这个脚本把「两边必须一致的
东西」变成断言：双向切换链接必须存在；github 仓库链接、`*.xiaochengxu.dev` 域名、`./assets/*` 图片引用
三组必须一一对应；二级标题数、表格行数、表格列数必须相同。**正文措辞可以不同，这几项不行。**

## 两处内容的分工

- **[CONTRIBUTING.md](CONTRIBUTING.md) 是跨仓库约定的真源**：各仓提交前跑什么、六条红线、真源文档索引、
  提交信息格式。新增仓库或改门禁命令时，同一次提交更新它的表格。
- **`profile/` 是给人看的第一屏**：产品线、域名、链接。改了站点域名要同步这里（`check-i18n` 会比对中英两版，
  但不会替你比对 `CONTRIBUTING.md` 或工作区 README）。

## 坑

- 本仓根目录叫 `.github`，里面还有一层 `.github/workflows/`——这是 org 级仓库的常态，不是笔误。
- 工作区根还有一份 `AGENTS.md`（描述 11 个仓库的地图与联动），它在根目录的本地仓库里
  （`main`，无远端，只放文档与 `tools/doc-check.mjs`），改它要单独提交。
- 主页改版不要只改中文：CI 会因为标题数/表格形状不一致直接红。
