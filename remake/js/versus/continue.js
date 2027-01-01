// ストーリー敗戦専用。台詞と間は本編「灯火」と共通。0秒で終わるのは演出だけ。
import { SUMI_CONTINUE_SCRIPTS } from "../chapters/gameover.js";
import { prepareContinueScript } from "../chapters/continue-context.js";
import { isInterrupted, watchGameVisibility } from "../core/rotate-guard.js";
import { el } from "../core/util.js";
import { TRUE_FINAL } from "./rules.js";
import { guestPortrait } from "./guests.js";

export const sumiPortraits = ["normal", "smile"].map(face => guestPortrait("sumi", face));

function portrait(src) {
  const image = el("img", { src, alt: "", draggable: "false" });
  // 片方の絵が届かない場合はもう一方をそのまま見せる。
  image.onload = () => image.classList.add("ready");
  return image;
}

export function continueMatch(rival, losses, retry, back, hint) {
  const root = document.getElementById("versus");
  const ordinal = Number.isInteger(losses) && losses > 0 ? losses : 1;
  const script = SUMI_CONTINUE_SCRIPTS[(ordinal - 1) % SUMI_CONTINUE_SCRIPTS.length];
  const { cues, duration } = prepareContinueScript(script, {}, { encore: true });
  const title = el("h1", { "aria-live": "polite", text: "CONTINUE?" });
  const count = el("b", { role: "timer" });
  const clockLabel = el("span", { "aria-hidden": "true", text: "TIME" });
  const text = el("span", { "aria-live": "polite", "aria-atomic": "true" });
  const talk = el("button.svc-talk", { type: "button", onclick: advance, "aria-label": "スミさんの台詞を送る" }, [
    el("span.svc-name", "スミさん"), text,
  ]);
  const again = el("button.sv-go", { type: "button", dataset: { test: "retry" },
    "aria-label": rival.name + "と再戦", text: (rival.id === TRUE_FINAL.id ? "ダークメカ" : rival.name) + "と再戦",
    onclick: () => leave(retry) });
  const select = el("button.sv-back", { type: "button", dataset: { test: "game-over-title" },
    text: "相手選択に戻る", onclick: () => leave(back) });
  const screen = el("section.sv-continue", { "aria-label": "水煙VSのコンティニュー",
    dataset: { test: "game-over", variant: script.id, phase: "speaking" } }, [
    title,
    el("div.svc-scene", [
      el("div.svc-sumi", sumiPortraits.map(portrait)),
      el("div.svc-clock", [clockLabel, count]),
      hint && el("p.sv-continue-tip", [el("b", hint.cause), el("span", hint.action)]),
    ]),
    talk, again, select,
  ]);

  // 時間切れでもボタンは作り直さない。押下中の指やキーボードのフォーカスを保つ。
  let start = performance.now(), pausedAt = null, speechOffset = 0, cue = -1, timer;
  function update() {
    clearTimeout(timer);
    if (!screen.isConnected) return stop();
    const now = performance.now();
    if (isInterrupted()) {
      pausedAt ??= now;
      return;
    }
    if (pausedAt !== null) {
      start += now - pausedAt;
      pausedAt = null;
    }
    const elapsed = now - start;
    const remaining = Math.max(0, duration - Math.floor(elapsed / 1000));
    count.textContent = String(remaining);
    count.setAttribute("aria-label", "残り" + remaining + "秒");
    screen.style.setProperty("--remaining", remaining / duration);
    screen.classList.toggle("urgent", remaining > 0 && remaining <= 5);
    const index = cues.findLastIndex(line => line.at * 1000 <= elapsed + speechOffset);
    if (index !== cue) {
      cue = index;
      const { text: line, face, emphasis } = cues[cue];
      const at = emphasis ? line.indexOf(emphasis) : -1;
      if (at < 0) text.textContent = line;
      else text.replaceChildren(line.slice(0, at), el("mark", emphasis), line.slice(at + emphasis.length));
      screen.dataset.face = face;
      if (cue === cues.length - 1) {
        if (document.activeElement === talk) again.focus({ preventScroll: true });
        talk.disabled = true;
      }
    }
    if (!remaining) {
      screen.dataset.phase = "gameover";
      title.textContent = "GAME OVER";
      title.setAttribute("aria-label", "ゲームオーバー。いつでも再戦できます");
      clockLabel.textContent = "再戦できます";
      stop();
      return;
    }
    // 次の秒か台詞の境界だけで更新。コマ落ちしても経過時間から復元する。
    const nextSecond = (duration - remaining + 1) * 1000;
    const nextLine = talk.disabled ? Infinity : cues[cue + 1].at * 1000 - speechOffset;
    timer = setTimeout(update, Math.max(1, Math.ceil(Math.min(nextSecond, nextLine) - elapsed)));
  }
  function advance() {
    if (talk.disabled || isInterrupted()) return;
    speechOffset = Math.max(speechOffset, cues[cue + 1].at * 1000 - (performance.now() - start));
    update();
  }
  function stop() {
    clearTimeout(timer);
    unwatch();
    observer.disconnect();
  }
  function leave(next) {
    if (!screen.isConnected || isInterrupted()) return;
    stop();
    screen.remove();
    next();
  }
  let spaceTarget;
  screen.onkeydown = event => {
    const key = event.key;
    if (key === "Enter" || key === " ") {
      if (event.repeat) event.preventDefault();
      else if (key === " ") spaceTarget = event.target;
    } else if (key === "ArrowUp" || key === "ArrowLeft" || key === "ArrowDown" || key === "ArrowRight") {
      event.preventDefault();
      (key === "ArrowUp" || key === "ArrowLeft" ? again : select).focus({ preventScroll: true });
    } else if (key.toLowerCase() === "z" && !event.ctrlKey && !event.metaKey && !event.repeat) {
      event.target.click();
    }
  };
  screen.onkeyup = event => {
    if (event.key !== " ") return;
    if (spaceTarget !== event.target) event.preventDefault();
    spaceTarget = null;
  };

  root.replaceChildren(screen);
  root.hidden = false;
  const observer = new MutationObserver(() => { if (!screen.isConnected) stop(); });
  observer.observe(root, { childList: true });
  const unwatch = watchGameVisibility(update);
  update();
  again.focus({ preventScroll: true });
}
