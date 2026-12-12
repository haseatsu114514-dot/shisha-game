// 雲窯の窯入れと受け取り。古いセーブは初めて挽くまで工房の記録を持たない。
import { TIERS } from "./play-tiers.js";

/**
 * 形の表。x は形の工程の位置（-1＝すぼまる・+1＝開く）。容量（g）・適温帯の広さ（EQUIP_WIDTH_FACTORS.bowl と同じ倍率）と、形ごとのくせ。
 * 2026-12-02 オーナー「ガチ勢が使うってよりは市販ではない面白いスペック　ほぼコレクションアイテム」: 広さは店のハガル
 * （×1.08〜1.12）より下の ×0.92〜1.00 にし、代わりに形ごとのくせ（handlingFactor の係数・示温釉の読みやすさ）を付ける。
 * 出来の評価と挽いた段は器の記録で、性能は変えない（前は評価で広さに +0.06 まで上乗せしていた）。
 * - steamRate: 蒸らしの温まり方、coolingRate: 冷め方、pullRate: ひと口で動く熱（1 が基準。conditions.js の handlingFactor）
 * - insightBonus: 示温釉で読める蒸らし温度の目安（洞察★の数。conditions.js）
 */
export const SHAPES = Object.freeze({
  tsutsu: Object.freeze({ x: -0.7, label: '筒', capacity: 18, widthFactor: 0.92, steamRate: 1.12, coolingRate: 0.8, insightBonus: 1,
    quirk: '熱がこもる', quirkNote: '深い筒に熱がこもる。蒸らしで早く温まり、冷めにくい' }),
  wan: Object.freeze({ x: 0, label: '椀', capacity: 15, widthFactor: 0.96, insightBonus: 2,
    quirk: '色がよく見える', quirkNote: '丸い胴に示温釉が厚くのり、熱の色がいちばん読みやすい（目安が洞察★2つ分細かい）' }),
  hira: Object.freeze({ x: 0.75, label: '平', capacity: 13, widthFactor: 1.0, pullRate: 1.2, coolingRate: 1.15, insightBonus: 1,
    quirk: 'ひと口で熱が動く', quirkNote: '浅く口が開いて、吸うたびに熱が大きく動き、すぐ冷める' }),
});
export const SHAPE_IDS = Object.freeze(Object.keys(SHAPES));
// 陶土で挽ける2系統。従来のセーブと機材IDはすべてストレート。
export const ROKURO_FAMILIES = Object.freeze(['straight', 'phunnel']);
export function rokuroKey(shape, family = 'straight') {
  if (!SHAPE_IDS.includes(shape) || !ROKURO_FAMILIES.includes(family)) return null;
  return family === 'phunnel' ? shape + '_phunnel' : shape;
}
const piecesById = new Map(ROKURO_FAMILIES.flatMap(family => SHAPE_IDS.map(shape =>
  ['rokuro_' + rokuroKey(shape, family), { shape, family }])));
export const rokuroShape = id => piecesById.get(id)?.shape;
export const rokuroFamily = id => piecesById.get(id)?.family ?? null;

/** 焼き上がり見本・装備・温度計は同じ器の藍と朱を使う。 */
export function rokuroArt(shape, family) {
  const key = rokuroKey(shape, family);
  if (!key) return null;
  return { cool: `bowl_empty_rokuro_${key}.png`, hot: `bowl_empty_rokuro_${key}_hot.png` };
}
export const GRADES = Object.freeze(['C', 'B', 'A', 'S']);
/** 段のクリアの線（どの段も同じ）。play-tiers.js の TIER_GAMES.rokuro.clear と同じ意味 */
export const ROKURO_CLEAR_GRADE = 'B';
export const rokuroCleared = grade => GRADES.indexOf(grade) >= GRADES.indexOf(ROKURO_CLEAR_GRADE);
/** 段の分からない器（段ができる前に挽いた器）は、今の中級と同じ難しさで挽いたものとして扱う */
const tierOf = tier => (TIERS.includes(tier) ? tier : 'normal');
/** 手元に残す器の順（上の段ほど・同じ段なら評価が高いほど上） */
const pieceRank = piece => TIERS.indexOf(tierOf(piece?.tier)) * GRADES.length + GRADES.indexOf(piece?.grade);

/** 焼き上がるハガルの性能。本編も形からこの表で性能を求める（評価・段は記録だけ）。形の分からない結果は null */
export function hagalSpec(result) {
  const key = rokuroKey(result?.shape, result?.family);
  if (!key || !GRADES.includes(result.grade)) return null;
  const family = result.family ?? 'straight';
  const shape = SHAPES[result.shape];
  return {
    id: `rokuro_${key}`,
    family,
    name: `雲窯の${shape.label}${family === 'phunnel' ? 'ファンネル' : 'ハガル'}`,
    shape: result.shape,
    capacity: shape.capacity,
    widthFactor: shape.widthFactor,
    ...(shape.steamRate ? { steamRate: shape.steamRate } : {}),
    ...(shape.coolingRate ? { coolingRate: shape.coolingRate } : {}),
    ...(shape.pullRate ? { pullRate: shape.pullRate } : {}),
    // 示温釉: 熱で藍から朱へ色が移る。器の色で熱が読めるので、温度の目安（点線）が洞察★の分だけ狭くなる
    glaze: 'thermo',
    insightBonus: shape.insightBonus,
    quirk: shape.quirk,
    quirkNote: shape.quirkNote,
    warped: !!result.warped,
    grade: result.grade,
    tier: tierOf(result.tier),
    art: rokuroArt(result.shape, family),
  };
}

export const ROKURO_FEE = 3000;
export const ROKURO_PLACE = Object.freeze({ label: "雲窯 東京工房", area: "池へ抜ける路地", x: 79, y: 59,
  theme: "shop", glyph: "陶", preview: "bg_kumogama_studio" });

export function kilnPiece(value) {
  const piece = value?.flags?._rokuro_pending;
  return piece && rokuroKey(piece.shape, piece.family) && GRADES.includes(piece.grade)
    && (piece.tier === undefined || TIERS.includes(piece.tier)) && Number.isSafeInteger(piece.readyDay) ? piece : null;
}

export function workshopOpen(value) {
  return (value?.chapter === 3 && value.slot === 0) || ([3, 5].includes(value?.chapter) && !!kilnPiece(value));
}

export function fireRokuro(value, result) {
  if (value.chapter !== 3 || value.slot !== 0 || kilnPiece(value) || !Number.isSafeInteger(value.day)
    || !rokuroKey(result?.shape, result?.family) || !GRADES.includes(result.grade)) return false;
  value.flags._rokuro_pending = { shape: result.shape, family: result.family ?? 'straight', grade: result.grade, tier: tierOf(result.tier), warped: result.warped === true, readyDay: value.day + 1 };
  const plays = value.flags._rokuro_plays;
  value.flags._rokuro_plays = (Number.isSafeInteger(plays) && plays > 0 ? plays : 0) + 1;
  return true;
}

export function collectRokuro(value, equip) {
  const piece = kilnPiece(value);
  if (!piece || value.day < piece.readyDay) return false;
  const { shape, grade, warped } = piece;
  const key = rokuroKey(shape, piece.family);
  const id = "rokuro_" + key;
  const pieces = value.flags._rokuro_pieces || {};
  if (!GRADES.includes(pieces[key]?.grade) || pieceRank(piece) > pieceRank(pieces[key])) {
    value.flags._rokuro_pieces = { ...pieces, [key]: { grade, tier: tierOf(piece.tier), warped: warped === true } };
  }
  if (!value.owned.includes(id)) value.owned.push(id);
  if (equip) value.equip.bowl = id;
  delete value.flags._rokuro_pending;
  return true;
}

/** 受け取る器が、手元の同じ形・同じ系統の器より下（手元の方を残す）か */
export function keepsOlderPiece(value, piece) {
  const held = value?.flags?._rokuro_pieces?.[rokuroKey(piece?.shape, piece?.family)];
  return GRADES.includes(held?.grade) && pieceRank(held) >= pieceRank(piece);
}
