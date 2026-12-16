// 公式サイトでも本編と同じ選び方で立ち絵・顔・カットインの参照先を決める。
// 正式採用されていない原画のファイルがあっても、採用表になければ表示しない。
import { readFileSync } from "node:fs";
import { characterArtStem, characterPortraitStyle, resolvePortrait } from "../../remake/js/core/portrait-resolver.js";
import { graphicIntro } from "../../remake/js/vn/intro-graphic.js";

const manifest = JSON.parse(readFileSync(new URL("../../remake/data/manifest.json", import.meta.url), "utf8"));
globalThis.document = { documentElement: { dataset: { look: "vertical" } } };
const artIds = { rei: "kuraudo", sui: "sensu", dr_kemuri: "dr_charcoal", maezono: "uezono" };
const webp = new Set(manifest.webp);
const gameImage = (rel) => {
  if (rel.endsWith(".webp")) return `remake/img/${rel}`;
  if (webp.has(rel)) return `remake/img/${rel.replace(/\.png$/, ".webp")}`;
  return `assets/${rel}`;
};

const result = Object.fromEntries(process.argv.slice(2).map((id) => {
  const actor = artIds[id] ?? id;
  const stem = characterArtStem(actor);
  const standing = resolvePortrait(manifest, actor, "normal", "latest");
  if (!standing) throw Error(`立ち絵の採用表に無い: ${actor}`);
  const icon = `face_${stem}.png`;
  const style = characterPortraitStyle(stem, "new");
  const face = (manifest.faceIconVariants?.[style] ?? []).includes(icon) ? `ui/face_icons/${style}/${icon}` : `ui/face_icons/${icon}`;
  const graphic = graphicIntro(actor, "graphic");
  const mobile = graphicIntro(actor, "vertical-poster");
  return [id, {
    stand: gameImage(standing.rel),
    face: gameImage(face),
    graphic: graphic && `remake/${graphic.portrait}`,
    mobile: mobile && `remake/${mobile.portrait}`,
    background: graphic?.background && `remake/${graphic.background}`,
    frame: graphic?.frame,
  }];
}));
process.stdout.write(JSON.stringify(result));
