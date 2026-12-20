// 縦画面の試遊だけ。iceTrial=1 は強さ、cast は話者、blend は①と②の中間を比較する。
import { el } from "../core/util.js";
import { loadSeBuffer, recordedVoice, unlockAudio } from "../core/audio.js";
import { CRAFT_GRADES } from "./rank-hud.js";

export function installRankVoiceTrial(bench, mode) {
  const shell = document.querySelector(".vt-shell");
  if (!shell) return;
  const cast = mode === "cast" || mode === "blend";
  const current = { label: "現行", folder: "ice" };
  const bright = { label: "①明るめ", short: "①", folder: "ice-cast-1" };
  const cool = { label: "②クール", short: "②", folder: "ice-cast-2" };
  const strong = { label: "③力強め", short: "③", folder: "ice-cast-3" };
  const blend = { label: "中間", folder: "ice-blend" };
  const levels = [30, 60, 100].map(n => ({ label: n + "%", folder: "ice-" + n }));
  const { choices, initial } = {
    "1": { choices: [current, ...levels], initial: levels[0] },
    cast: { choices: [current, bright, cool, strong], initial: strong },
    blend: { choices: [current, bright, blend, cool], initial: blend },
  }[mode];
  let selected = initial, grade = "A", sequence = 0, voice;
  const file = rank => `craft_rank/${rank === "D" ? current.folder : selected.folder}/${rank}.mp3`;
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
  function warmNext() {
    const next = CRAFT_GRADES[CRAFT_GRADES.indexOf(bench.rankCueTop || "D") + 1];
    if (next) void bench.rankCue.warm(next);
  }
  if (cast) warmNext();

  const summary = el("summary", { "aria-label": "昇格ボイスを切り替える" });
  const close = el("button", { type: "button", text: "閉じる" });
  const status = el("p", { role: "status" });
  const options = (values, name, text, choose) => el("div", { role: "group", "aria-label": name },
    values.map(value => el("button", { type: "button", text: text(value), onclick: () => choose(value) })));
  const voices = options(choices, cast ? "話者" : "声の強さ", choice => choice.label, choice => play(choice, grade));
  const ranks = options(CRAFT_GRADES.slice(1), "試聴ランク", grade => grade, grade => play(selected, grade));
  const root = el("details.vtc-voice-trial", [summary, el("section", [
    el("header", [el("strong", { text: "昇格ボイス　女性声" }), close]),
    el("p", { text: cast ? "女性の声を選んで聴き比べ" : "声の力強さを選ぶ（音量は一定）" }), voices,
    el("p", { text: "ランクを選んで再生" }), ranks, status,
  ])]);
  function update() {
    summary.textContent = "声 " + (selected.short ?? selected.label);
    for (const button of voices.children) button.setAttribute("aria-pressed", button.textContent === selected.label);
    for (const button of ranks.children) button.setAttribute("aria-pressed", button.textContent === grade);
    status.textContent = "次の昇格から「" + selected.label + "」で再生";
  }
  async function play(choice, rank) {
    unlockAudio({ warm: false });
    selected = choice;
    grade = rank;
    const playing = speak(grade, true);
    const ticket = sequence;
    warmNext();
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
