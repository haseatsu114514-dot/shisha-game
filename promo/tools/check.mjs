#!/usr/bin/env node
// 公式サイト（promo/）の点検。リポジトリのルートで: node promo/tools/check.mjs
//  1. index.html と site.css が指す絵・フォント・CSS・JS が全部そろっている（Git LFS のポインタのままも不可）
//  2. ページ内リンク（#story など）の行き先がある
//  3. サイトが promo/ の中だけで完結している（外へ出るのは「遊ぶ」のゲームへのリンクだけ）
//  4. promo/img/ に、どこからも使っていない絵が残っていない
// ゲームの絵が差し替わっていないかは python3 promo/tools/build_images.py --check（絵の版を Git で比べる）。
// CIは絵を取得しない軽い作業場所で動くので、手元に無いファイルは Git の一覧（git ls-files）で確かめる。
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const promo = path.join(root, "promo");
const html = readFileSync(path.join(promo, "index.html"), "utf8");
const css = readFileSync(path.join(promo, "css/site.css"), "utf8");

let tracked = new Set();
try {
  tracked = new Set(execFileSync("git", ["ls-files", "promo"], { cwd: root, encoding: "utf8", maxBuffer: 1 << 26 }).split("\n").filter(Boolean));
} catch { /* Git の外（配布物の確認など）では、手元のファイルだけで確かめる */ }

const problems = [];
const seen = new Set();
const PLAY_LINK = "../remake/"; // ゲーム本体。公開先では promo/ の隣に置かれる

function checkFile(ref, from, baseDir) {
  const clean = ref.split("#")[0].split("?")[0];
  if (!clean) return;
  if (/^(https?:|mailto:|data:)/.test(clean)) return;
  if (clean === PLAY_LINK) return;
  const abs = path.resolve(baseDir, clean);
  const rel = path.relative(root, abs).split(path.sep).join("/");
  if (!rel.startsWith("promo/")) { problems.push(`${from}: promo/ の外を指しています → ${ref}`); return; }
  if (seen.has(rel)) return;
  seen.add(rel);
  if (existsSync(abs)) {
    if (statSync(abs).size < 200 && /\.(webp|png|jpe?g|woff2)$/.test(rel)) problems.push(`${from}: Git LFS のポインタか壊れたファイルです → ${rel}`);
    return;
  }
  if (!tracked.has(rel)) problems.push(`${from}: ファイルがありません → ${rel}`);
}

// HTML: src / href / data-src / data-full / srcset / data-srcset（あとから読む絵）/ imagesrcset（先読み）
for (const match of html.matchAll(/\s(?:src|href|data-src|data-full)="([^"]+)"/g)) {
  const ref = match[1].replace(/&amp;/g, "&");
  if (ref.startsWith("#")) continue;
  checkFile(ref, "index.html", promo);
}
for (const match of html.matchAll(/\s(?:data-|image)?srcset="([^"]+)"/g)) {
  for (const part of match[1].split(",")) checkFile(part.trim().split(/\s+/)[0], "index.html", promo);
}
// CSS: url(...)
for (const match of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) checkFile(match[1], "css/site.css", path.join(promo, "css"));

// ページ内リンク
const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
for (const match of html.matchAll(/\s(?:href|aria-controls)="#?([^"]+)"/g)) {
  const raw = match[0];
  if (raw.includes('href="#')) { if (!ids.has(match[1])) problems.push(`index.html: ページ内リンクの行き先がありません → #${match[1]}`); }
  else if (raw.includes("aria-controls") && !ids.has(match[1])) problems.push(`index.html: aria-controls の行き先がありません → ${match[1]}`);
}

// 人物・店の切り替え: ボタンと中身が1対1でそろっている
for (const [button, panel, label] of [["cast-tab", "cast", "人物"], ["pin", "shop", "店"]]) {
  const key = panel === "cast" ? "data-cast" : "data-shop";
  const buttons = [...html.matchAll(new RegExp(`class="${button}[^"]*"[^>]*${key}="([^"]+)"`, "g"))].map((m) => m[1]);
  const panels = [...html.matchAll(new RegExp(`<article class="${panel}"[^>]*${key}="([^"]+)"`, "g"))].map((m) => m[1]);
  if (buttons.join() !== panels.join()) problems.push(`index.html: ${label}のボタンと中身の並びが合いません（ボタン ${buttons.length}／中身 ${panels.length}）`);
  if (!panels.length) problems.push(`index.html: ${label}の中身が見つかりません`);
}

// 画面写真は採用原画とは別の記録で検証する。古い写真のまま版だけ書き換えない。
const imagePath = /^([a-z0-9-]+)\.webp$/;
const sha256 = /^[a-f0-9]{64}$/;
const digest = (file) => createHash("sha256").update(readFileSync(path.join(promo, file))).digest("hex");
const shots = JSON.parse(readFileSync(path.join(promo, "tools/gameplay-sources.json"), "utf8"));
const screenshotFiles = new Map();
for (const shot of shots) {
  const { file, thumb, title, route, chapter, webp, source_build, source_sha256, source_size } = shot;
  if (!imagePath.test(file) || thumb !== file.replace(/\.webp$/, "-s.webp")
    || ![1, 2].includes(chapter) || !title || !route
    || !/^[a-f0-9]{40}$/.test(source_build) || !sha256.test(source_sha256)
    || !Array.isArray(source_size) || source_size.length !== 2 || source_size[1] <= source_size[0]) {
    problems.push(`画面写真の採用記録が不足: ${file}`);
    continue;
  }
  for (const name of [file, thumb]) {
    const rel = `img/gameplay/${name}`;
    if (screenshotFiles.has(rel)) problems.push(`画面写真の採用記録が重複: ${name}`);
    const record = webp?.[name];
    screenshotFiles.set(rel, record?.sha256);
    if (!record || !sha256.test(record.sha256) || !Array.isArray(record.size) || record.size.length !== 2
      || record.size[0] > (name === thumb ? 320 : 700) || record.size[1] <= record.size[0]) {
      problems.push(`公開WebPの採用記録が不足: ${name}`);
    } else if (!seen.has(`promo/${rel}`) || (!existsSync(path.join(promo, rel)) && !tracked.has(`promo/${rel}`))) {
      problems.push(`画面写真の参照またはファイルがない: ${name}`);
    } else if (existsSync(path.join(promo, rel)) && digest(rel) !== record.sha256) {
      // CIの軽量チェックアウトは元々画像を取得しない。実体がある場合は完全一致を確認する。
      problems.push(`公開WebPと採用記録が一致しない: ${name}`);
    }
  }
}
for (const rel of seen) {
  if (rel.startsWith("promo/img/gameplay/") && !screenshotFiles.has(rel.slice("promo/".length))) {
    problems.push(`画面写真の採用記録がない: ${rel}`);
  }
}

// 画像を差し替えたとき、ブラウザが旧バイトを使わないURLになっていること。
const versions = new Map();
for (const [, rel, token] of html.matchAll(/(?:^|[" ,])((?:img\/)[a-z0-9_.\/-]+\.webp)(?:\?v=([a-f0-9]+))?/g)) {
  if (!versions.has(rel)) {
    // 画面写真は画像が省略されたCIでも、HTMLの版と記録のハッシュを照合できる。
    const recorded = screenshotFiles.get(rel);
    versions.set(rel, existsSync(path.join(promo, rel)) ? digest(rel).slice(0, 12) : recorded?.slice(0, 12));
  }
  if (!/^[a-f0-9]{12}$/.test(token || "") || (versions.get(rel) && token !== versions.get(rel))) {
    problems.push(`画像URLが公開ファイルの版と一致しない: ${rel}`);
  }
}

// 使っていない絵が残っていない（没にした絵・差し替え前の絵を公開物へ出さない）
const shipped = tracked.size ? [...tracked].filter((rel) => rel.startsWith("promo/img/")) : [];
for (const rel of shipped) {
  if (rel === "promo/img/sources.json") continue; // build_images.py の記録
  if (!seen.has(rel)) problems.push(`どこからも使っていない絵が残っています → ${rel}`);
}

if (problems.length) {
  console.error(problems.join("\n"));
  console.error(`\n公式サイトの点検: ${problems.length} 件の問題`);
  process.exit(1);
}
console.log(`公式サイトの点検: 問題なし（参照 ${seen.size} 件・ページ内の行き先 ${ids.size} 件）`);
