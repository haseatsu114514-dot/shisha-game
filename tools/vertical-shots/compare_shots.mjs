#!/usr/bin/env node
// before と after の同じ名前の画像を見比べ、違う画素の割合と差分画像（赤）を出す。
// 使い方: node compare_shots.mjs ../before ../after [--out ../diff] [--threshold 0.1 | --exact]
// 結果は <out>/compare.md。違いが 0.1% を超えたものを「要確認」にする（動きの残りなどの小さな揺れは目で確かめる）。
import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";
import pixelmatch from "pixelmatch";

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] ? args[i + 1] : fallback; };
const positional = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && ["--out", "--threshold"].includes(args[i - 1])));
const [beforeDir, afterDir] = positional.map((p) => path.resolve(p));
if (!beforeDir || !afterDir) { console.error("使い方: node compare_shots.mjs <beforeフォルダ> <afterフォルダ> [--out diffフォルダ]"); process.exit(2); }
const outDir = path.resolve(opt("--out", path.join(path.dirname(afterDir), "diff")));
const exact = args.includes("--exact");
const threshold = Number(opt("--threshold", "0.1"));
fs.mkdirSync(outDir, { recursive: true });

const pngs = (dir) => fs.readdirSync(dir).filter((f) => f.endsWith(".png") && !f.includes("_FAILED"));
const before = pngs(beforeDir), after = new Set(pngs(afterDir));
const rows = [];
for (const file of before) {
  if (!after.has(file)) { rows.push({ file, status: "after に無い" }); continue; }
  const a = PNG.sync.read(fs.readFileSync(path.join(beforeDir, file)));
  const b = PNG.sync.read(fs.readFileSync(path.join(afterDir, file)));
  if (a.width !== b.width || a.height !== b.height) { rows.push({ file, status: `大きさが違う ${a.width}x${a.height} → ${b.width}x${b.height}` }); continue; }
  const diff = new PNG({ width: a.width, height: a.height });
  let changed = 0;
  if (exact) {
    // アンチエイリアスや透明度の差も含め、各画素の RGBA をそのまま比べる。
    for (let i = 0; i < a.data.length; i += 4) {
      if (a.data.readUInt32LE(i) === b.data.readUInt32LE(i)) continue;
      changed++;
      diff.data[i] = diff.data[i + 3] = 255;
    }
    rows.push({ file, status: changed ? `差分 ${changed} 画素` : "同じ" });
    if (changed) fs.writeFileSync(path.join(outDir, file.replace(/\.png$/, "_diff.png")), PNG.sync.write(diff));
    continue;
  }
  changed = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold });
  const ratio = changed / (a.width * a.height) * 100;
  if (changed) fs.writeFileSync(path.join(outDir, file.replace(/\.png$/, "_diff.png")), PNG.sync.write(diff));
  rows.push({ file, status: ratio === 0 ? "同じ" : ratio < 0.1 ? `ほぼ同じ（${ratio.toFixed(3)}%）` : `要確認（${ratio.toFixed(2)}% 違う）` });
}
for (const file of after) if (!before.includes(file)) rows.push({ file, status: "before に無い（新しく撮れた）" });
const md = ["# before / after の見比べ", "", `- before: ${beforeDir}`, `- after: ${afterDir}`, "",
  "| ファイル | 結果 |", "|---|---|", ...rows.map((r) => `| ${r.file} | ${r.status} |`), ""].join("\n");
fs.writeFileSync(path.join(outDir, "compare.md"), md);
console.log(md);
if (exact && (!rows.length || rows.some(r => r.status !== "同じ"))) process.exitCode = 1;
