// 終幕「Smoke Drifts Home」。秒数は曲の頭から。共通の絵に、周回ごとの写真と一台を重ねる。
import { staffRollMemories } from "./staff-roll-memories.js";
import { el } from "../core/util.js";
import { imgFileUrl } from "../core/img-file.js";
import { chapterTitleEntry } from "../core/chapter-title-art.js";
import { portraitStillUrl } from "../looks/vertical/stills.js";

const SHOTS = [
  // 開始秒、章、絵、短い画面で残したい高さ（%）
  [0, 0, imgFileUrl("ui/title_arts/title_art_scene_opening.webp"), 44],
  [6, 1, portraitStillUrl("cg_ch1_sumi_training"), 14],
  [15, 1, imgFileUrl("backgrounds/bg_tournament_stage.webp"), 52],
  [24, 2, portraitStillUrl("cg_ch2_sofa_wet_cloth"), 19],
  [34, 2, portraitStillUrl("cg_ch2_ageha_lesson"), 20],
  [44, 3, portraitStillUrl("cg_ch3_liars_night"), 29],
  [53, 3, portraitStillUrl("cg_ch3_national_ask_customer"), 23],
  [62, 4, portraitStillUrl("cg_ch4_dubai_arrival"), 19],
  [71, 4, portraitStillUrl("cg_ch4_world_handshake"), 15],
  [80, 5, portraitStillUrl("cg_ch5_shisha_9000"), 19],
  [87, 5, portraitStillUrl("cg_ch5_cocreation_notes"), 27],
  [94, 0, portraitStillUrl("cg_ending_tonari_night"), 14],
  [102, 0, imgFileUrl("backgrounds/bg_tonari_inside_day.webp"), 50],
];

const ramp = value => Math.max(0, Math.min(1, value));
export const ROLL_SECONDS = 106; // この後、朝の店を4.8秒見せ、1.2秒で暗転する。

export function staffRollFilm(reduced, value, credits) {
  const pictures = el("div.staff-roll-pictures");
  const number = el("span.staff-roll-no");
  const name = el("strong");
  const chapter = el("div.staff-roll-chapter", [number, name]);
  const dust = el("div.staff-roll-dust");
  const film = el("div.staff-roll-film", { "aria-hidden": "true" }, [pictures, dust, chapter]);
  const frames = new Map();
  const memories = staffRollMemories(value, SHOTS);
  const pages = [...credits];
  for (const { element, from, to } of memories) {
    film.append(element);
    if (reduced) {
      // 静止画の時は対応する章で2ページ分使う。クレジットは一枚も飛ばさない。
      const count = credits.length + 2 * memories.length;
      const slot = Math.round(((from + to) / 2 - 6) / 96 * count) - 1;
      pages.splice(slot, 0, element, element);
    }
  }

  // 全部を同時に展開しない。前の絵を残して次の絵を先読みし、取得に失敗しても文字は流し切る。
  function frame(i) {
    if (frames.has(i)) return frames.get(i);
    const [, , src, focus] = SHOTS[i];
    const image = el("img", { alt: "", decoding: "async", style: { objectPosition: `50% ${focus}%` } });
    image.src = src;
    image.decode().then(() => image.classList.add("loaded"), () => {
      if (image.naturalWidth) image.classList.add("loaded");
    });
    frames.set(i, image);
    return image;
  }
  let index = -1;
  function draw(time) {
    const i = SHOTS.findLastIndex(([at]) => at <= time);
    const [at, no] = SHOTS[i];
    const next = SHOTS[i + 1];
    const image = frame(i);
    if (index !== i) {
      index = i;
      pictures.append(image);
      if (next) frame(i + 1);
      const entry = chapterTitleEntry(no);
      number.textContent = entry?.no ?? "";
      name.textContent = entry?.name ?? "";
      chapter.hidden = !entry;
    }
    const elapsed = time - at;
    const opacity = reduced || !i ? 1 : ramp(elapsed / 1.5);
    image.style.opacity = opacity;
    if (opacity === 1 && image.classList.contains("loaded")) {
      for (const [key, old] of frames) {
        if (key < i) { old.remove(); frames.delete(key); }
      }
    }
    if (reduced) return;
    dust.style.transform = `translate3d(${14 * Math.sin(time / 6)}px, ${-time * 3}px, 0)`;
    // 写真が切り替わっても同じ章の題字は残す。
    const fadeIn = SHOTS[i - 1]?.[1] === no ? 1 : ramp((elapsed - 0.4) / 1.1);
    const fadeOut = next && next[1] !== no ? ramp((next[0] - time) / 1.1) : 1;
    let cover = 0;
    for (const { element, from, to } of memories) {
      if (!element.isConnected) continue;
      const alpha = ramp(Math.min(time - from, to - time) / .8);
      element.style.opacity = alpha;
      cover = Math.max(cover, alpha);
    }
    chapter.style.opacity = Math.min(fadeIn, fadeOut) * (1 - cover);
    const progress = ramp(elapsed / ((next?.[0] ?? ROLL_SECONDS) - at));
    image.style.transform = `scale(${1 + 0.045 * (i % 2 ? 1 - progress : progress)})`;
  }
  draw(0);
  return { film, draw, pages };
}
