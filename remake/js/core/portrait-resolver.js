// These are artwork filenames, not aliases for actors or stored progress.
const ART_STEMS = Object.freeze({ kuraudo: "rei", uezono: "maezono", ayatori: "saku", sensu: "sui", dr_charcoal: "dr_kemuri" });
export const characterArtStem = id => Object.hasOwn(ART_STEMS, id) ? ART_STEMS[id] : id;

// ココタンの比較用。URL を外せば元に戻り、画風設定やセーブには残さない。
export const previewTongs = id => id === "pakki" && !!globalThis.location?.search
  && new URLSearchParams(globalThis.location.search).get("cocotan") === "tongs";

// 縦レイアウトでは先読みと表示の両方で全員を新版にそろえる。
export const verticalPortraits = () => globalThis.document?.documentElement?.dataset?.look === "vertical"
  && !globalThis.matchMedia?.("(orientation: landscape) and (pointer: coarse)").matches;

export function characterPortraitStyle(folder, style) {
  if (verticalPortraits()) return "new";
  return folder === "hajime" ? "classic" : style;
}

// 本編と独立ページのミニゲームで同じ manifest の画風・表情差分を選ぶ。
export function resolvePortrait(manifest, speaker, face = "normal", style = "new", requestedCostume) {
  const folder = ({ tumugi: "tsumugi", hazime: "hajime", oneesan: "minto" })[speaker] || speaker;
  const art = characterArtStem(folder);
  const handdrawn = style === "latest" ? manifest.handdrawnPortraits?.[folder] : null;
  style = handdrawn && manifest.portraitVariants?.new?.[folder] ? "new"
    : characterPortraitStyle(folder, style === "classic" ? "classic" : "new");
  const p = manifest.portraits?.[folder];
  if (!p) return null;
  const candidate = style === "new" ? manifest.portraitVariants?.new?.[folder] : null;
  // ひよりの反論は従来版の同じ場面で使っていた表情へ戻せるようにする。
  const rage = folder === "hiyori" && (face === "axe_rage" || face === "axe_rage_tears");
  let f = rage ? "office_mukii" : face || "normal";
  const styleFaces = style === "new" ? candidate?.faces : p.faces;
  // 通常の水着が揃った画風だけ切り替える。揃っていなければ元の表情で解決する。
  if (speaker !== "oneesan" && requestedCostume === "swim" && styleFaces?.includes("swim_normal")) {
    const swimFace = `swim_${f}`;
    f = styleFaces.includes(swimFace) ? swimFace : "swim_normal";
  }
  if (speaker === "oneesan") {
    f = f.startsWith("ura_") ? f : `ura_${f}`;
    if (!p.faces.includes(f)) f = "ura_normal";
    if (!p.faces.includes(f)) return null;
  } else if (!p.faces.includes(f) && !candidate?.faces?.includes(f)) {
    // hollow_smile: つむぎの「目が笑っていない笑顔」（2026-12-18 TSG04）。新しい立ち絵が届くまでは暗い表情（evil）で代用する。
    const near = { excited: "smile", smug: "smile", wink: "smile", evil: "serious", yandere: "evil", hollow_smile: "evil", thinking: "serious", intense: "serious" }[f];
    const costumeNormal = f.includes("_") ? `${f.slice(0, f.lastIndexOf("_") + 1)}normal` : "normal";
    if (near && p.faces.includes(near)) f = near;
    else if (!candidate?.faces?.includes(costumeNormal)) f = "normal";
  }
  const costume = f.includes("_") ? f.slice(0, f.lastIndexOf("_") + 1) : "";
  const normal = `${costume}normal`;
  const variantFace = candidate?.faces?.includes(f) ? f : candidate?.faces?.includes(normal) ? normal : null;
  const useVariant = variantFace !== null;
  const metrics = useVariant ? candidate : p;
  const actualFace = rage && handdrawn?.includes(face) && variantFace === "office_mukii" ? face : (variantFace ?? f);
  const rel = previewTongs(folder)
    ? `sprites/character_variants/tongs/pakki/chr_pakki_${actualFace}.webp`
    : useVariant && handdrawn?.includes(actualFace)
    ? `sprites/character_variants/new/handdrawn/${art}/chr_${art}_${actualFace}.webp`
    : `sprites/${useVariant ? `character_variants/${style}` : "characters"}/${art}/chr_${art}_${actualFace}.png`;
  return { folder, face: actualFace, style: useVariant ? style : "classic", rel,
    h: metrics.h || 0.85, b: useVariant ? (metrics.b ?? 0.02) : (p.b || 0.02),
    ax: metrics.ax ?? 0.5, aspect: metrics.aspect || 0.75, topOverhang: metrics.topOverhang || 0 };
}

export function portraitAsset(manifest, speaker, face = "normal", style = "new") {
  const portrait = resolvePortrait(manifest, speaker, face, style);
  if (!portrait) return null;
  const webp = portrait.rel.endsWith(".webp") || (manifest.webp || []).includes(portrait.rel);
  return { ...portrait, src: new URL(webp
    ? `../../img/${portrait.rel.replace(/\.png$/, ".webp")}`
    : `../../../assets/${portrait.rel}`, import.meta.url).href };
}
