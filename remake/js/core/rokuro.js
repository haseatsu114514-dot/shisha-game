// 雲窯の窯入れと受け取り。古いセーブは初めて挽くまで工房の記録を持たない。
import { GRADES, SHAPE_IDS } from "../../previews/rokuro/model.mjs";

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
