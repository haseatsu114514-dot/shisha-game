// 10年後は立ち絵・顔・会話カットインを出さない。台本の cue でだけ一枚絵を切り替える。
import { displayName } from "../core/data.js";
import { imgFileUrl } from "../core/img-file.js";
import { el } from "../core/util.js";
import { imageReady, showScreen } from "../core/ui.js";

const picture = cue => imgFileUrl(`ending/${cue}.webp`);

/**
 * 十年後の本文に、交際相手の追加エピソードや既存場面の末尾行を差し込む純関数。
 * extras: { episode?: lines|null, afterCue?: { [cue]: lines } }
 * - episode は cue "sweets" の行の直前（みんとの場面の後、なるの場面の前）へ挿入する。
 * - afterCue[cue] は該当 cue の場面の終わり（次の cue 行の直前、最後の場面なら末尾）へ挿入する。
 * - 差し込むものが無ければ baseLines をそのまま返す。
 */
export function buildTenYearsLines(baseLines, extras) {
  const episode = Array.isArray(extras?.episode) && extras.episode.length ? extras.episode : null;
  const afterCue = extras?.afterCue && typeof extras.afterCue === "object" ? extras.afterCue : null;
  const extraFor = cue => cue && afterCue && Object.hasOwn(afterCue, cue)
    && Array.isArray(afterCue[cue]) && afterCue[cue].length ? afterCue[cue] : null;
  const hasAfter = !!afterCue && Object.keys(afterCue).some(cue => !!extraFor(cue));
  if (!episode && !hasAfter) return baseLines;

  const result = [];
  let activeCue = null;
  let episodeInserted = false;
  for (const line of baseLines) {
    if (line.cue) {
      const tail = extraFor(activeCue);
      if (tail) result.push(...tail);
      if (episode && !episodeInserted && line.cue === "sweets") {
        result.push(...episode);
        episodeInserted = true;
      }
      activeCue = line.cue;
    }
    result.push(line);
  }
  const tail = extraFor(activeCue);
  if (tail) result.push(...tail);
  if (episode && !episodeInserted) result.push(...episode);
  return result;
}

export async function playTenYears(lines, { start, current, bookmark }) {
  const host = el("main.ten-years", { dataset: { test: "ten-years" }, "aria-label": "十年後" });
  const advance = el("button.ten-years-page", { type: "button", dataset: { test: "ten-years-next" } });
  host.append(advance);
  // 保存は場面の頭。古い台本での読みかけは、直前の絵から読み直す。
  let i = Math.min(start, lines.length);
  if (i < lines.length) while (i > 0 && !lines[i].cue) i--;
  for (; i < lines.length; i++) {
    const { cue, speaker, text } = lines[i];
    if (cue) {
      const url = picture(cue);
      const ready = await imageReady(url, 5000);
      if (!current()) return;
      host.querySelector("img")?.remove();
      if (ready) host.prepend(el("img", { src: url, alt: "", draggable: "false" }));
      host.dataset.picture = cue;
      bookmark(i);
      const following = lines.slice(i + 1).find(line => line.cue);
      if (following) void imageReady(picture(following.cue), 10000);
    }
    if (!current()) return;
    host.dataset.page = i;
    advance.replaceChildren(el("span.ten-years-caption", { "aria-live": "polite" }, [
      speaker ? el("span.ten-years-name", { text: displayName(speaker) }) : null,
      el("span.ten-years-text", { text }),
      el("span.ten-years-more", { "aria-hidden": "true", text: "▼" }),
    ]));
    if (!host.isConnected) showScreen("ten-years", host);
    advance.focus({ preventScroll: true });
    await new Promise(resolve => advance.addEventListener("click", resolve, { once: true }));
  }
  if (current()) bookmark(lines.length);
}
