// 「てつこといっしょ」の絵の差し替え表（#2454・TKT01）。Codex に頼んだ素材（asset_sources/tetsuko-care/README.md）が
// 届いて採用したら、ここの ART_READY に名前を書く。書いた素材だけが CSS の絵から差し替わる。
// 書いていない素材は読みに行かない（404 を出さない・届く前のテストを壊さない）。
//
// 置き場所: 背景は assets/backgrounds/bg_mukai_backdoor_{day,night}.png（data.js の sceneBg が昼夜を選ぶ）、
// 猫・小物・UI は assets/ui/tetsuko/*.png と実行時の remake/img/ui/tetsuko/*.webp。
// 猫のしぐさは 1024×768 の透明な画面に、既存の立ち絵と同じ縮尺（顔の幅約150px）・体が地面に触れる線 y=736・中心 x=512 で置く。
import { imgFileUrl } from "../core/img-file.js";

export const ART_READY = Object.freeze({
  // 裏口の背景（#2689・PR #2695 の案02 を 2026-11-11 に採用。1672×941 のまま・オーナー承認）。舞台と一緒に寄せる（.tt-backdrop）
  background: true,           // bg_mukai_backdoor_day / _night
  // しぐさ: #2690 の A 段8枚（PR #2715 の候補から 2026-11-11 採用）と、#3214（TKT26）の "leap","flop","mew","poke"、
  // #2690 の B 段 "walk_a","walk_b","lookback","stretch"（#3214 の残り・オーナー経由の zip・2026-11-11 採用）。
  // 絵はどれも右向き（画面が data-flip で左右を返す。歩く間は歩く向きで返す）。
  poses: Object.freeze(["loaf", "crouch", "reach", "hug", "groom", "yawn", "belly", "rub", "leap", "flop", "mew", "poke",
    "walk_a", "walk_b", "lookback", "stretch"]),
  // 小物: #2697（#2691）の原画を採用（2026-11-07・TKT13）。lap（はじめの膝）と tunnel_tail（トンネルから出るしっぽ）は #3214（2026-11-11）。
  props: Object.freeze(["box", "ball", "cushion", "scratcher", "tunnel", "bed", "cage", "plate", "teaser", "brush", "lap", "tunnel_tail"]),
  // UI: 紙×ラベンダーの "icons","notebook","photo_frame","tape","memo","paw_stamp","caption","toolbox","button"（#2691・専用テーマ後は使わない）。
  // 専用テーマ「茶トラと段ボール」の部品（#3213・TKT25・2026-11-11 採用）。名前を書いた部品は CSS の描画が絵に替わる。
  // B 段（#3243・Codex の PR #3248 の原画・2026-11-11 採用）: トレー・札・紙・手帳（と背）・写真の額・テープ・外枠・箱のふた（と封のテープ）・
  // 置き場所のしるし・「新」のシール・名前の札・まだ見つけていないしぐさの札。
  // 題字のロゴ（tk_logo・2026-11-27・gpt-image-2.6-sunburst・asset_sources/ui/minigame-visuals-20261127/logos/）: 丸い手書き風のひらがなと寝そべるてつこ。
  // 届いていれば、題の札（tk_title の札に字を書く形）の代わりに出す。字は読み上げ用に残して見えなくする。
  ui: Object.freeze(["tk_icons", "tk_token", "tk_tab", "tk_heart", "tk_pill", "tk_wish", "tk_caption", "tk_title", "tk_logo", "tk_fx",
    "tk_tray", "tk_card", "tk_panel", "tk_book", "tk_photo", "tk_tape", "tk_frame", "tk_flap", "tk_slot", "tk_badge", "tk_nametag", "tk_unknown"]),
  // 一枚絵の場面（2026-11-27・gpt-image-2.6-sunburst・asset_sources/ui/minigame-visuals-20261127/tetsuko/）: 膝の上のてつこ。
  // 膝の絵に猫の絵を重ねると浮いて見えるので、膝ごと描いた1枚に差し替える（lap_nap＝寝ている、lap_sit＝乗ってきた・なでている時）。
  // 1400×900・猫の体の真ん中が (700, 400)。画面は .tt-lap の中に出し、その間は猫の立ち絵・しぐさの絵を隠す。
  scenes: Object.freeze(["lap_nap", "lap_sit"]),
  // なかよしの節目のおみやげ（手帳に貼るシール。同じ日に同じ依頼で生成）
  gifts: Object.freeze(["acorn", "cap", "feather"]),
});

/** しぐさの絵（1024×768）の基準: 画面の上の大きさと足元。CSS の .tt-cat と同じ縮尺で重ねる。 */
export const POSE_CANVAS = Object.freeze({ w: 1024, h: 768, ax: 512, ay: 736 });
// 天面まで足元ごと上げる量（猫の枠内 px）。立ち絵としぐさ絵で共通。
export const PROP_SURFACE_LIFT = Object.freeze({ bed: 56, cushion: 38, cage: 40 });

export const hasPose = name => !!name && ART_READY.poses.includes(name);
export const hasProp = id => ART_READY.props.includes(id);
export const hasUi = name => ART_READY.ui.includes(name);
export const hasScene = name => !!name && ART_READY.scenes.includes(name);
export const sceneUrl = name => hasScene(name) ? imgFileUrl(`ui/tetsuko/scene_${name}.webp`) : null;
export const giftUrl = id => ART_READY.gifts.includes(id) ? imgFileUrl(`ui/tetsuko/gift_${id}.webp`) : null;
export const blackCatUrl = () => imgFileUrl("ui/tetsuko/cat_guest_black.webp");
export const poseUrl = name => hasPose(name) ? imgFileUrl(`ui/tetsuko/cat_${name}.webp`) : null;
export const propUrl = (id, part = "") => hasProp(id) ? imgFileUrl(`ui/tetsuko/prop_${id}${part ? `_${part}` : ""}.${id === "cage" ? "svg" : "webp"}`) : null;
export const uiUrl = name => hasUi(name) ? imgFileUrl(`ui/tetsuko/ui_${name}.webp`) : null;
/** 専用テーマのアイコン（#3213 のシートから1つずつ切り出した絵）。名前は tetsuko-time.js の ICONS と同じ。 */
export const TK_ICONS = Object.freeze(["hand", "teaser", "brush", "treat", "decor", "book", "photo", "back", "heart", "wish", "tap", "watch"]);
export function tkIconUrl(name) {
  if (!hasUi("tk_icons") || !TK_ICONS.includes(name)) return null;
  return imgFileUrl(name === "treat" ? "ui/tetsuko/meal_kibble.webp" : `ui/tetsuko/ui_tk_icon_${name}.webp`);
}
/** 画面の data 属性に並べる（CSS の [data-art-props~="box"] などで、届いた素材の時だけ絵を使う）。 */
export const artAttrs = () => ({ artBg: String(ART_READY.background), artProps: ART_READY.props.join(" "), artUi: ART_READY.ui.join(" "),
  artScenes: ART_READY.scenes.join(" ") });

// 裏口の小物に付けたワッペンや飾り。原画と同じ縦横比で、手前の縁がある物は縁の上に描く。
// 道具箱・庭・撮影のどれでも同じ位置と柄になるよう、透過した一枚の絵として扱う。
const trim = (width, height, art) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" stroke-linecap="round" stroke-linejoin="round">${art}</svg>`);
const paw = '<g id="paw"><ellipse rx="5" ry="8" cx="-17" cy="-6" transform="rotate(-26 -17 -6)"/><ellipse rx="6" ry="9" cx="-7" cy="-16"/><ellipse rx="6" ry="9" cx="7" cy="-16"/><ellipse rx="5" ry="8" cx="17" cy="-6" transform="rotate(26 17 -6)"/><path d="M-16 10Q0 -18 16 10Q21 25 0 19Q-21 25 -16 10"/></g>';
const flower = `<g id="flower">${[0,72,144,216,288].map(a => `<ellipse rx="9" ry="14" cy="-12" transform="rotate(${a})"/>`).join("")}<circle r="6" fill="#f5b442"/></g>`;
export const PROP_TRIM = Object.freeze({
  box: trim(660, 406, `
    <defs>${paw}</defs>
    <g fill="#984622" opacity=".82"><use href="#paw" transform="translate(159 330) rotate(-25)"/><use href="#paw" transform="translate(205 363) rotate(-14) scale(.75)"/></g>
    <g transform="translate(335 323) rotate(-4)" fill="#934226"><path d="M-50 -11L-35 -3Q-5 -29 30 0Q-5 27 -35 3L-50 11Z"/><circle fill="#ffe7b7" cx="15" cy="-3" r="4"/></g>
    <g transform="translate(466 336) rotate(9)" stroke="#6c341d" stroke-width="5">
      <path d="M-40 -11L-44 -47L-13 -32Q0 -36 13 -32L44 -47L40 -11Q60 34 0 34Q-60 34 -40 -11Z" fill="#ffb65b" stroke="#fff1cf" stroke-width="15"/>
      <path d="M-40 -11L-44 -47L-13 -32Q0 -36 13 -32L44 -47L40 -11Q60 34 0 34Q-60 34 -40 -11Z" fill="#ffb65b"/>
      <path d="M-11 -30L-8 -22M0 -32V-18M11 -30L8 -22" stroke="#b95525" stroke-width="6"/>
      <path d="M-30 -1Q-22 -10 -15 -1M15 -1Q22 -10 30 -1M-9 8Q-4 16 0 8Q4 16 9 8" fill="none"/>
    </g>`),
  cushion: trim(500, 270, `
    <defs>${flower}</defs>
    <path d="M86 27Q240 54 408 27L442 195Q263 176 55 198Z" stroke="#fff6ce" stroke-width="4" stroke-dasharray="10 10" fill="none" opacity=".85"/>
    <g fill="#fff5d3"><use href="#flower" x="353" y="94"/><use href="#flower" x="123" y="123"/></g>
    <g fill="#be5628"><use href="#flower" transform="translate(391 133) scale(.68)"/><use href="#flower" transform="translate(160 93) scale(.64)"/></g>`),
  scratcher: trim(460, 132, `
    <defs>${paw}</defs>
    <path d="M6 91H454L443 119H17Z" fill="#2b7275" stroke="#633e23" stroke-width="3"/>
    <path d="M28 105H430" stroke="#ffe2b3" stroke-width="3" stroke-dasharray="11 11"/>
    <rect x="181" y="83" width="98" height="43" rx="15" fill="#ffe1aa" stroke="#77452a" stroke-width="4"/>
    <g fill="#9d4827"><use href="#paw" transform="translate(230 106) scale(.74)"/></g>`),
  tunnel: trim(600, 404, `
    <defs><path id="star" d="M0 -29L8 -9L29 -8L13 6L18 27L0 16L-18 27L-13 6L-29 -8L-8 -9Z"/></defs>
    <path d="M306 149Q334 189 366 151A43 43 0 1 1 306 149" fill="#ffdb88" stroke="#674323" stroke-width="4" transform="rotate(-20 332 178)"/>
    <g fill="#fff0bb"><use href="#star" transform="translate(463 111) rotate(9)"/><use href="#star" transform="translate(505 186) scale(.56)"/><use href="#star" transform="translate(332 96) scale(.5)"/><use href="#star" transform="translate(313 258) scale(.55)"/></g>
    <path d="M130 88Q124 116 132 160" stroke="#ffdb88" stroke-width="6" fill="none"/>
    <circle cx="132" cy="177" r="28" fill="#de6341" stroke="#48271c" stroke-width="5"/><path d="M107 173Q132 184 157 173" stroke="#ffecc1" stroke-width="9" fill="none"/>
    <circle cx="122" cy="162" r="6" fill="#ffcf95"/>`),
  bed: trim(580, 404, `
    <path d="M74 328Q285 448 504 328" stroke="#ffedce" stroke-width="6" stroke-dasharray="12 12" fill="none"/>
    <g transform="translate(390 328) rotate(-10)" stroke="#773420" stroke-width="5">
      <path d="M-5 1L-34 43L-34 26L-57 30L-31 3M5 1L34 43L34 26L57 30L31 3" fill="#bb3e2f"/>
      <path d="M0 -8Q-70 -73 -66 -21Q-79 25 -49 20L0 6L49 20Q79 25 66 -21Q70 -73 0 -8Z" fill="#ed704e"/>
      <path d="M-7 -4L-42 -14M7 -4L42 -14" fill="none"/>
      <circle cy="-4" r="16" fill="#ffce53"/><path d="M-10 -6H10M0 -4V11"/>
    </g>`),
});
