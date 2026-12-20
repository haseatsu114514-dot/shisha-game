// ?iceTrial=1 の縦画面の試遊だけ。声はこの一台で切り替え、採点・到達ランク・セーブは動かさない。
import { el } from "../core/util.js";
import { loadSeBuffer, recordedVoice, unlockAudio } from "../core/audio.js";
import { CRAFT_GRADES } from "./rank-hud.js";

export function installRankVoiceTrial(bench) {
  const shell = document.querySelector(".vt-shell");
  if (!shell) return;
  let strength = 30, grade = "A", sequence = 0, voice;
  const file = rank => `craft_rank/ice${strength && rank !== "D" ? "-" + strength : ""}/${rank}.mp3`;
  function stop() {
    sequence++;
    voice?.stop(.04);
    voice = null;
  }
  async function speak(rank, manual = false) {
    stop();
    const name = file(rank), ticket = sequence, start = performance.now();
    const buffer = await loadSeBuffer(name);
    // 自動昇格は本編のコールと同じ遅延上限。手動試聴だけは初回の読み込みを待つ。
    if (!buffer || ticket !== sequence || (!manual && performance.now() - start > 450)) return false;
    voice = recordedVoice(name, { gain: .9 });
    return !!voice;
  }
  bench.rankCue.stop();
  bench.rankCue = {
    stop,
    play: rank => speak(rank),
    warm: rank => rank && loadSeBuffer(file(rank)),
  };

  const summary = el("summary", { "aria-label": "昇格ボイスを切り替える" });
  const close = el("button", { type: "button", text: "閉じる" });
  const status = el("p", { role: "status" });
  const levels = [0, 30, 60, 100];
  const label = n => n ? n + "%" : "現行";
  const options = (values, name, text, choose) => el("div", { role: "group", "aria-label": name },
    values.map(value => el("button", { type: "button", text: text(value), onclick: () => choose(value) })));
  const voices = options(levels, "声の強さ", label, level => play(level, grade));
  const ranks = options(CRAFT_GRADES.slice(1), "試聴ランク", grade => grade, grade => play(strength, grade));
  const root = el("details.vtc-voice-trial", [summary, el("section", [
    el("header", [el("strong", { text: "昇格ボイス　女性声" }), close]),
    el("p", { text: "声の力強さを選ぶ（音量は一定）" }), voices,
    el("p", { text: "ランクを選んで再生" }), ranks, status,
  ])]);
  function update() {
    summary.textContent = "声 " + label(strength);
    for (const button of voices.children) button.setAttribute("aria-pressed", button.textContent === label(strength));
    for (const button of ranks.children) button.setAttribute("aria-pressed", button.textContent === grade);
    status.textContent = "次の昇格から「" + label(strength) + "」で再生";
  }
  async function play(level, rank) {
    unlockAudio({ warm: false });
    strength = level;
    grade = rank;
    const playing = speak(grade, true);
    const ticket = sequence;
    const next = CRAFT_GRADES[CRAFT_GRADES.indexOf(bench.rankCueTop || "D") + 1];
    if (next) void bench.rankCue.warm(next);
    update();
    if (!await playing && ticket === sequence) status.textContent = "再生できません。消音設定や通信をご確認ください。";
  }
  close.onclick = () => { root.open = false; summary.focus(); };
  root.addEventListener("keydown", event => {
    if (event.key === "Escape") close.click();
  });
  update();
  shell.append(root);
}
