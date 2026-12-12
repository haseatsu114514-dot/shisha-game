// 本編の「灯火」を使った比較画面。案を切り替えても時計・台詞・表情を再生し直さない。
import { useManifest } from "../js/core/data.js";
import { retryAssistLevelFor } from "../js/craft/retry-assist-level.js";
import { config } from "../js/core/state.js";
import { unlockAudio, applyVolumes } from "../js/core/audio.js";
import { buildGameOver, SUMI_CONTINUE_SCRIPTS } from "../js/chapters/gameover.js";
import { LOVER_CONTINUE_SCRIPTS } from "../js/chapters/continue-lovers.js";

const $ = selector => document.querySelector(selector);
const actor = $("#actor"), loss = $("#loss"), sound = $("#sound"), status = $("#status");
const variants = [...document.querySelectorAll("nav button")];
const params = new URLSearchParams(location.search);
let root, selected, audible = false;
const music = config.bgmVolume || .45;
SUMI_CONTINUE_SCRIPTS.forEach((_, i) => actor.add(new Option("スミさん " + (i + 1), i)));
for (const [id, script] of Object.entries(LOVER_CONTINUE_SCRIPTS)) actor.add(new Option(script.name, "lover:" + id));
for (const select of [actor, loss]) {
  const value = params.get(select.id);
  if (Array.from(select.options).some(o => o.value === value)) select.value = value;
}

function switchLook(button) {
  for (const b of variants) b.setAttribute("aria-pressed", String(button === b));
  selected = button;
  if (root) root.dataset.encore = button.dataset.look;
}
function complete(message) {
  root.classList.remove("go-leaving");
  status.textContent = message;
  status.hidden = false;
}
function play() {
  root?.cleanupContinue();
  status.hidden = true;
  const attempt = Number(loss.value);
  root = buildGameOver({
    variant: actor.value.startsWith("lover:") ? actor.value : Number(actor.value),
    context: { chapter: 1, lossOrdinal: attempt }, difficulty: retryAssistLevelFor(attempt),
    layout: "manga", soundEffects: audible,
    onRetry: () => complete("大会の最初へ"),
    onTitle: () => complete("タイトルへ"),
  });
  root.dataset.encore = selected.dataset.look;
  $("#screen").replaceChildren(root);
}

try {
  // 立ち絵・楽曲を引くための目録だけ読み込む。セーブには触れない。
  const response = await fetch("data/manifest.json");
  if (!response.ok) throw Error(response.status);
  useManifest(await response.json());
  config.bgmVolume = 0;
  for (const b of variants) b.onclick = () => {
    switchLook(b);
    if (!status.hidden || root.dataset.timedOut === "true") play();
  };
  switchLook(variants.find(b => b.dataset.look === params.get("look")) || $("nav [data-look=light]"));
  $("#replay").onclick = actor.onchange = loss.onchange = play;
  sound.onclick = () => {
    audible = !audible;
    if (audible) unlockAudio({ warm: false });
    config.bgmVolume = audible ? music : 0;
    applyVolumes();
    root.setContinueSoundEffects(audible);
    sound.textContent = audible ? "音 ON" : "音 OFF";
    sound.setAttribute("aria-pressed", String(audible));
    if (audible) play();
  };
  addEventListener("pagehide", () => root?.cleanupContinue());
  play();
} catch (e) {
  status.hidden = false;
  status.textContent = "読み込みに失敗しました " + e.message;
}
