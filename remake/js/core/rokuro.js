// 雲窯の窯入れと受け取り。古いセーブは初めて挽くまで工房の記録を持たない。
/** 形の表。x は形の工程の位置（-1＝すぼまる・+1＝開く）。容量（g）と適温帯の広さ（EQUIP_WIDTH_FACTORS.bowl と同じ倍率） */
export const SHAPES = Object.freeze({
  tsutsu: Object.freeze({ x: -0.7, label: '筒', capacity: 18, widthFactor: 0.96 }),
  wan: Object.freeze({ x: 0, label: '椀', capacity: 15, widthFactor: 1.04 }),
  hira: Object.freeze({ x: 0.75, label: '平', capacity: 13, widthFactor: 1.1 }),
});
export const SHAPE_IDS = Object.freeze(Object.keys(SHAPES));
export const GRADES = Object.freeze(['C', 'B', 'A', 'S']);
/** 出来の評価による、適温帯の広さの上乗せ */
export const GRADE_BONUS = Object.freeze({ S: 0.06, A: 0.04, B: 0.02, C: 0 });

/** 焼き上がるハガルの性能。本編も形と評価からこの表で性能を求める。形の分からない結果は null */
export function hagalSpec(result) {
  if (!SHAPE_IDS.includes(result?.shape) || !GRADES.includes(result.grade)) return null;
  const shape = SHAPES[result.shape];
  return {
    id: `rokuro_${result.shape}`,
    name: `雲窯の${shape.label}ハガル`,
    shape: result.shape,
    capacity: shape.capacity,
    widthFactor: Math.round((shape.widthFactor + GRADE_BONUS[result.grade]) * 100) / 100,
    // 示温釉: 熱で藍から朱へ色が移る。器の色で熱が読めるので、温度の目安（点線）が洞察★1つ分狭くなる
    glaze: 'thermo',
    insightBonus: 1,
    warped: !!result.warped,
    grade: result.grade,
    art: { cool: `bowl_empty_rokuro_${result.shape}.png`, hot: `bowl_empty_rokuro_${result.shape}_hot.png` },
  };
}

export const ROKURO_FEE = 3000;
export const ROKURO_PLACE = Object.freeze({ label: "雲窯 東京工房", area: "池へ抜ける路地", x: 79, y: 59,
  theme: "shop", glyph: "陶", preview: "bg_kumogama_studio" });

const shapesById = new Map(SHAPE_IDS.map(shape => ["rokuro_" + shape, shape]));
export const rokuroShape = id => shapesById.get(id);

export function kilnPiece(value) {
  const piece = value?.flags?._rokuro_pending;
  return piece && SHAPE_IDS.includes(piece.shape) && GRADES.includes(piece.grade)
    && Number.isSafeInteger(piece.readyDay) ? piece : null;
}

export function workshopOpen(value) {
  return (value?.chapter === 3 && value.slot === 0) || ([3, 5].includes(value?.chapter) && !!kilnPiece(value));
}

export function fireRokuro(value, result) {
  if (value.chapter !== 3 || value.slot !== 0 || kilnPiece(value) || !Number.isSafeInteger(value.day)
    || !SHAPE_IDS.includes(result?.shape) || !GRADES.includes(result.grade)) return false;
  value.flags._rokuro_pending = { shape: result.shape, grade: result.grade, warped: result.warped === true, readyDay: value.day + 1 };
  const plays = value.flags._rokuro_plays;
  value.flags._rokuro_plays = (Number.isSafeInteger(plays) && plays > 0 ? plays : 0) + 1;
  return true;
}

export function collectRokuro(value, equip) {
  const piece = kilnPiece(value);
  if (!piece || value.day < piece.readyDay) return false;
  const { shape, grade, warped } = piece;
  const id = "rokuro_" + shape;
  const pieces = value.flags._rokuro_pieces || {};
  if (GRADES.indexOf(grade) > GRADES.indexOf(pieces[shape]?.grade)) {
    value.flags._rokuro_pieces = { ...pieces, [shape]: { grade, warped: warped === true } };
  }
  if (!value.owned.includes(id)) value.owned.push(id);
  if (equip) value.equip.bowl = id;
  delete value.flags._rokuro_pending;
  return true;
}
