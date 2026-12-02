#!/usr/bin/env node
// 组织主页双语文案的漂移门禁。
//
// 为什么需要它：组织页只渲染 profile/README.md，英文版是独立的 profile/README.en.md，
// 两份文件靠人同步。这个脚本把「两边必须一致的东西」变成可执行的断言，
// 而不是靠记性——改了中文忘了英文，CI 会直接红。
//
// 用法：node tools/check-i18n.mjs

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ZH = path.join(ROOT, "profile/README.md");
const EN = path.join(ROOT, "profile/README.en.md");

const problems = [];
const fail = (msg) => problems.push(msg);

function read(file, label) {
  if (!fs.existsSync(file)) {
    fail(`${label} 不存在：${path.relative(ROOT, file)}`);
    return null;
  }
  return fs.readFileSync(file, "utf8");
}

const zh = read(ZH, "中文版");
const en = read(EN, "英文版");

const uniq = (arr) => [...new Set(arr)].sort();
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

function extract(text, re, group = 1) {
  const out = [];
  for (const m of text.matchAll(re)) out.push(m[group]);
  return uniq(out);
}

function compare(name, zhList, enList) {
  if (same(zhList, enList)) return;
  const onlyZh = zhList.filter((v) => !enList.includes(v));
  const onlyEn = enList.filter((v) => !zhList.includes(v));
  const detail = [
    onlyZh.length ? `仅中文版有：${onlyZh.join(", ")}` : "",
    onlyEn.length ? `仅英文版有：${onlyEn.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join("；");
  fail(`${name}不一致（中文 ${zhList.length} 项 / 英文 ${enList.length} 项）：${detail}`);
}

if (zh && en) {
  // 1. 双向切换链接必须在
  if (!/\]\(\.\/README\.en\.md\)/.test(zh)) fail("中文版缺少指向 ./README.en.md 的切换链接");
  if (!/\]\(\.\/README\.md\)/.test(en)) fail("英文版缺少指回 ./README.md 的切换链接");

  // 2. 仓库链接、线上域名、图片资源必须一一对应
  compare("仓库链接", extract(zh, /github\.com\/xiaochengxu-dev\/([\w.-]+)/g), extract(en, /github\.com\/xiaochengxu-dev\/([\w.-]+)/g));
  compare("线上域名", extract(zh, /https?:\/\/([\w.-]+\.xiaochengxu\.dev)/g), extract(en, /https?:\/\/([\w.-]+\.xiaochengxu\.dev)/g));
  compare("图片资源", extract(zh, /(\.\/assets\/[\w.-]+)/g), extract(en, /(\.\/assets\/[\w.-]+)/g));

  // 3. 结构与篇幅：二级标题数、表格行数、表格列数
  const count = (text, re) => (text.match(re) || []).length;
  const headings = (t) => count(t, /^## /gm);
  if (headings(zh) !== headings(en)) fail(`二级标题数不一致（中 ${headings(zh)} / 英 ${headings(en)}）`);

  const tableRows = (t) => count(t, /^\|/gm) - 2 * count(t, /^\| *-{3,}/gm);
  if (tableRows(zh) !== tableRows(en)) fail(`表格行数不一致（中 ${tableRows(zh)} / 英 ${tableRows(en)}）`);

  const tableCols = (t) => {
    const sep = t.match(/^\| *-{3,}.*$/gm) || [];
    return sep.map((s) => s.split("|").length - 2);
  };
  const colsZh = JSON.stringify(tableCols(zh));
  const colsEn = JSON.stringify(tableCols(en));
  if (colsZh !== colsEn) fail(`表格列数不一致（中 ${colsZh} / 英 ${colsEn}）`);

  // 4. 中文版不该出现成段的纯英文正文（英文版反过来同理），防止「复制过去忘了翻」
  if (zh.includes("## The foundation")) fail("中文版似乎混入了英文版的段落");
  if (en.includes("## 底座")) fail("英文版似乎混入了中文版的标题");
}

if (problems.length) {
  console.error(`[i18n] 发现 ${problems.length} 处问题：`);
  for (const p of problems) console.error(`  ✗ ${p}`);
  process.exit(1);
}

console.log("[i18n] 双语文案一致：切换链接、仓库链接、线上域名、图片资源、结构（标题 / 表格行 / 表格列）全部对齐。");
