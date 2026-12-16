// 静止表示用の藍・朱を、工房の回転見本の2コマ目・14コマ目から無劣化で取り出す。
// node remake/tools/build_rokuro_stills.mjs [--check]（libwebp の dwebp と cwebp が必要）
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { ROKURO_FAMILIES, SHAPE_IDS, rokuroKey } from "../js/core/rokuro.js";

const root = new URL("../img/ui/rokuro/", import.meta.url);
const check = process.argv.includes("--check");
const tile = 320, stride = tile * 4; // 1コマの1行（RGBA）
const header = (w, h) => Buffer.from(`P7\nWIDTH ${w}\nHEIGHT ${h}\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n`);
function decode(file, w, h) {
  const pam = execFileSync("dwebp", ["-quiet", "-pam", file, "-o", "-"], { maxBuffer: 12 * 1024 ** 2 });
  const info = header(w, h);
  if (!pam.subarray(0, info.length).equals(info) || pam.length !== info.length + w * h * 4) {
    throw new Error(`Expected ${w}×${h} RGBA`);
  }
  return pam.subarray(info.length);
}

const temp = mkdtempSync(tmpdir() + "/rokuro-");
try {
  if (!check) mkdirSync(new URL("still/", root), { recursive: true });
  for (const shape of SHAPE_IDS) for (const family of ROKURO_FAMILIES) {
    const file = `blender-hagal-${rokuroKey(shape, family)}.webp`;
    const source = fileURLToPath(new URL(file, root));
    const target = fileURLToPath(new URL("still/" + file, root));
    const atlas = decode(source, tile * 4, tile * 6);
    const rows = [];
    for (const row of [0, 3]) for (let y = 0; y < tile; y++) {
      const start = ((row * tile + y) * 4 + 1) * stride;
      rows.push(atlas.subarray(start, start + stride));
    }
    const rgba = Buffer.concat(rows);
    const out = check ? target : temp + "/" + file;
    if (!check) {
      const raw = temp + "/pair.pam";
      writeFileSync(raw, Buffer.concat([header(tile, tile * 2), rgba]));
      execFileSync("cwebp", ["-quiet", "-lossless", "-exact", "-m", "6", raw, "-o", out]);
    }
    const bytes = readFileSync(out), original = readFileSync(source).length;
    if (bytes.length >= original || !decode(out, tile, tile * 2).equals(rgba)) throw new Error(file);
    if (!check) writeFileSync(target, bytes);
    console.log(file, original, "→", bytes.length, "B, RGBA一致");
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
