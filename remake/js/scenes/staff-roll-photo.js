// 周回をまたぐギャラリー本体は読まず、今のセーブで受け取ったプリクラだけを同じ形式で描く。
import { cgUrl, DB, realName } from "../core/data.js";
import { normalizeGalleryProgress, PHOTO_KEEPSAKES } from "../core/gallery-progress.js";
import { PURIKURA_PHOTOS } from "../core/purikura-data.js";
import { printedPurikura } from "../core/purikura-photo.js";
import { el } from "../core/util.js";

function printable(photo) {
  const partner = photo.people[1] ?? "solo";
  // 専用の絵がなくても、自作の2コマは撮影時と同じ立ち絵で復元できる。
  if (!photo.cg) return photo.doodle && photo.people.every(id => Object.hasOwn(DB.characters, id));
  if (photo.cg === PHOTO_KEEPSAKES.ryuji_purikura) return partner === "kumicho";
  return PURIKURA_PHOTOS.some(p => p.cg === photo.cg && p.with === partner);
}

export function staffRollPhoto(value) {
  const { purikura, keepsakes } = normalizeGalleryProgress({
    purikura: value?.flags?._ageha_purikura_history, keepsakes: value?.keepsakes,
  });
  // 履歴は受け取り順。最後に描いた一枚、背景だけ選んだ一枚、おまかせの順に探す。
  const prints = purikura.filter(printable);
  let photo = prints.findLast(p => p.doodle?.items.length || p.doodle?.strokes.length || p.doodle?.rig || p.design)
    ?? prints.findLast(p => p.doodle) ?? prints.at(-1);
  if (!photo && value?.flags?._ageha_first_purikura === true && keepsakes.includes("ageha_first_purikura")) {
    // 初回サービスは履歴に入らない。再訪で更新される勧誘日時から撮影日は推測しない。
    photo = { cg: PHOTO_KEEPSAKES.ageha_first_purikura, people: ["hajime", "ageha"], mode: "pair" };
  }
  if (!photo || (!photo.doodle && !cgUrl(photo.cg))) return null;
  const print = printedPurikura(photo, realName);
  return {
    element: el("div.staff-roll-photo", [print]),
    chapter: photo.chapter ?? null, chapterDay: photo.chapterDay ?? null,
    label: PURIKURA_PHOTOS.find(p => p.cg === photo.cg)?.label ?? "あの日の一枚",
  };
}
