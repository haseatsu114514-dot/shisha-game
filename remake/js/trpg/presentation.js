import { portraitStyle } from "../core/portrait-style.js";
import { portraitAsset, resolvePortrait } from "../core/portrait-resolver.js";
import { portraitAnchor, portraitFaceFrame, portraitFaceShift, standingFrameStyle } from "./face-crops.js";
import { STANDING_PORTRAIT_BOUNDS } from "./face-crops-data.js";

export function displayName(characters, id) {
  if (id === "regulara") return "常連A";
  if (id === "regularb") return "常連B";
  const c = characters.find(c => c.id === id);
  if (!c) return id;
  if (c.display_name) return c.display_name;
  const nickname = /（[^）]*\/\s*([^）]+)）/.exec(c.name || "");
  const outer = (c.name || id).replace(/（[^）]*）/g, "");
  return outer.includes(" / ") ? outer.split(" / ")[0].trim()
    : nickname ? nickname[1].trim() : outer.replace(/\s+/g, "");
}

function newHajimePortraitUrl(manifest, face = "normal") {
  const webp = manifest.webp || [];
  const base = "sprites/character_variants/new/hajime";

  for (const candidate of new Set([face, "normal"])) {
    const stem = `${base}/chr_hajime_${candidate}`;
    const pngRel = `${stem}.png`;
    const webpRel = `${stem}.webp`;

    // 共通リゾルバと同様、WebP変換前のPNG相対パスにも対応する。
    if (!webp.includes(pngRel) && !webp.includes(webpRel)) {
      continue;
    }

    return new URL(
      `../../img/${webpRel}`,
      import.meta.url
    ).href;
  }

  // TRPGではclassic版のはじめにフォールバックしない。
  return "";
}

export function portraitUrl(manifest, id, face = "normal") {
  // TRPGでは設定画風・画面方向・lookに関係なく新版を使用する。
  if (id === "hajime" || id === "hazime") {
    return newHajimePortraitUrl(manifest, face);
  }

  return portraitAsset(manifest, id, face, portraitStyle())?.src || "";
}

/**
 * TRPG 内の立ち絵の解決（枠・頭位置の計測用）。画像URL（portraitUrl）と同じ規則で、
 * はじめは画風設定・look によらず新版の計測を使う。他の人物は共通リゾルバのまま。
 */
function trpgPortrait(manifest, id, face = "normal") {
  if (id !== "hajime" && id !== "hazime") return resolvePortrait(manifest, id, face, portraitStyle());
  const variant = manifest.portraitVariants?.new?.hajime;
  if (!variant) return resolvePortrait(manifest, id, face, portraitStyle());
  return { folder: "hajime", face: variant.faces?.includes(face) ? face : "normal", style: "new",
    h: variant.h || 0.85, b: variant.b ?? 0.02, ax: variant.ax ?? 0.5,
    aspect: variant.aspect || 0.75, topOverhang: variant.topOverhang || 0 };
}

export const GMPC_TITLE = "GMPC";

/** Separate out-of-character talk, narration, and speaking in role (TRF10). */
export function trpgLineKind(frame, gmId) {
  const role = String(frame?.role ?? "");
  if (!role || /卓の会話$|はじめての人へ/.test(role)) return "table";
  if (/場面/.test(role)) return "narration";
  return frame.speaker === gmId ? "npc" : "pc";
}

export function trpgRoleName(role) {
  return String(role ?? "").replace(/／物語$/, "").trim();
}

export function isTrpgReading(roleName) {
  return /状$|手紙|貼り紙|張り紙|看板|書き置き/.test(roleName);
}

/** 同じGMのまま、台本で今話している役の衣装を選ぶ。 */
export function gmCostumeRole(frame, gmActor) {
  if (!gmActor?.costumeRole || trpgLineKind(frame, gmActor.id) !== "npc") return null;
  const role = trpgRoleName(frame.role);
  if (isTrpgReading(role)) return null;
  return role === gmActor.costumeSpeaker ? gmActor.costumeRole : gmActor.extraCostumes?.[role] ?? null;
}

/** Older scripts without GM costumes use the original NPC names and portraits. */
export const TRPG_NPC_BY_NAME = Object.freeze({
  "執事ベルナール": "bernard",
  "幕引きのエル": "eru",
  "遠い町の子": "far_town_child",
  "漁師の親方": "fisher_boss",
  "家令ギルバート": "gilbert",
  "無表情ゴーレム": "golem",
  "守衛ゴードン": "gordon",
  "狐面のコン": "kon",
  "灯台守のおじいさん": "lighthouse_keeper",
  "館の主リラ": "lira",
  "海賊ばあさんマルタ": "maruta",
  "メル": "meru",
  "霧の王女ミナ": "mina",
  "無線のミラ": "mira",
  "侍従長ミルテ": "mirute",
  "郵便猫ミトン": "miton",
  "モヤ": "moya",
  "管制AIナビ": "navi",
  "屋台のおきく": "okiku",
  "旅人オル": "oru",
  "写真屋のおじいさん": "photo_grandpa",
  "魔王プリズマ": "purizuma",
  "トネリコ先生": "toneriko",
  "伯爵ヴァレリオ": "valerio",
});

export const TRPG_NPC_IDS = Object.freeze(new Set(Object.values(TRPG_NPC_BY_NAME)));

/** Resolve a story NPC portrait key from `frame.voice` or a speaker label, or null when unpictured. */
export function npcIdFor(frame, label = "") {
  const voice = String(frame?.voice || "").trim();
  if (TRPG_NPC_IDS.has(voice)) return voice;
  const clean = trpgRoleName(label || frame?.role);
  return TRPG_NPC_BY_NAME[clean] || null;
}

/** Runtime WebP URL for a story NPC portrait key, or "" if unknown. */
export function npcPortraitUrl(id) {
  return TRPG_NPC_IDS.has(id) ? new URL(`../../img/ui/trpg/npc/${id}.webp`, import.meta.url).href : "";
}

export function portraitTop(manifest, id, width, headY) {
  const p = trpgPortrait(manifest, id, "normal");
  if (!p) return "0px";
  // 常に "normal" 立ち絵を使うため、他表情の掲げた小物分（topOverhang）で頭上に余白を空けない
  return (headY - (1 - p.h - p.b) * width / p.aspect) + "px";
}

/** Where the top of the head sits in a standing portrait, as a fraction of the image height (short characters start lower). */
export function portraitHeadTop(manifest, id) {
  const p = trpgPortrait(manifest, id, "normal");
  return p ? Math.max(0, 1 - p.h - p.b) : 0.05;
}

export function portraitAx(manifest, id) {
  return trpgPortrait(manifest, id, "normal")?.ax ?? 0.5;
}

/** Frame a standing portrait by measured eye line, cheek scale, and per-expression offset. */
export function portraitBoxStyle(manifest, id, {
  face = "normal", faceFrac = 0.245, eyeFrac = 0.35, fallbackWidth = 410, fallbackHeadY = 16, fitStandingPortrait = false,
} = {}) {
  const resolved = trpgPortrait(manifest, id, face);
  const style = resolved?.style || portraitStyle();
  const actualFace = resolved?.face || face || "normal";
  const frame = portraitFaceFrame(id, style, manifest);
  if (frame?.face?.w > 0) {
    const [dx, dy] = portraitFaceShift(id, actualFace, style), { cx, eyeY, widthPx } = portraitAnchor(id, style, frame);
    return standingFrameStyle({
      cx: cx + dx,
      eyeY: eyeY + dy,
      w: widthPx,
      srcW: frame.src?.[0] || 896,
      srcH: frame.src?.[1] || 1200,
    }, { faceFrac, eyeFrac, horizontalBounds: fitStandingPortrait ? STANDING_PORTRAIT_BOUNDS[style]?.[id] : null });
  }
  return {
    position: "absolute", left: "50%", width: fallbackWidth + "px", maxWidth: "none",
    top: portraitTop(manifest, id, fallbackWidth, fallbackHeadY),
    transform: `translateX(-${portraitAx(manifest, id) * 100}%)`,
  };
}

/** A painted room or, until the art exists, a tinted backdrop with the place name. */
export function sceneArt(el, scenario, cls = "") {
  const p = scenario.presentation, url = sceneUrl(scenario);
  return url ? el("img" + cls, { src: url, alt: p.sceneAlt || "" })
    : el("div" + cls + ".trpg-scene-fallback", { role: "img", "aria-label": p.sceneAlt || p.location || "",
      style: { background: p.backdrop || "linear-gradient(160deg, #1d3a44, #0c1b22 70%)" } }, el("span.trpg-scene-fallback-title", { text: p.location || "" }));
}

/** The painted room, or null while a scenario waits for its art (callers draw presentation.backdrop instead). */
export function sceneUrl(scenario) {
  return scenario.presentation.image ? new URL(scenario.presentation.image, import.meta.url).href : null;
}
