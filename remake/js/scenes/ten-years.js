// 10年後は立ち絵・顔・会話カットインを出さない。台本の cue でだけ一枚絵を切り替える。
import { SE } from "../core/audio.js";
import { DB, displayName } from "../core/data.js";
import { affinityLevel } from "../core/stats.js";
import { composeTenYearsLines } from "./ten-years-lines.js";
import { imgFileUrl } from "../core/img-file.js";
import { el } from "../core/util.js";
import { imageReady, showScreen } from "../core/ui.js";

const picture = cue => imgFileUrl(`ending/${cue}.webp`);

export function buildTenYearsLines(baseLines, extras) {
  return composeTenYearsLines(baseLines, extras, DB.dialogues, affinityLevel);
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
    SE.textAdvance();
  }
  if (current()) bookmark(lines.length);
}
