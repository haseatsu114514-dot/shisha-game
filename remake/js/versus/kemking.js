// Blender 正面投影 384×976。保存や抽選は行わず、確定した1枚を自動排出するまでを担当。
import { el } from "../core/util.js";

export const art = "img/ui/versus/gacha/";
const part = name => art + "kemking/" + name + ".png";
const layer = (name, alt = "", cls) => el("img.kk-layer", { src: part(name), alt, class: cls });

export function cabinet({ setState, onResult, play, reduced }) {
  const sample = el("img.kk-layer", { alt: "" });
  const rate = el("span");
  const credit = el("span");
  const fee = el("div.kk-fee");
  const start = el("button.sv-gacha-start", { type: "button" }, [el("b", "はじめる")]);
  const ring = el("div.kk-ring");
  const lights = () => el("div.kk-lights", [el("i"), el("i"), el("i")]);
  const back = el("img.kk-slide", { src: part("card"), alt: "" });
  const machine = el("div.kk-machine", [
    layer("cabinet", "カードガチャ筐体"), sample, layer("mint-2x", "ミントの見本"),
    layer("standby-2x", "爆煙王者 ケムキング", "kk-standby"),
    el("div.kk-offer", [el("div.kk-readout", [rate, credit]), fee]),
    layer("guide-2x", "カードが でてくるよ", "kk-guide"),
    el("div.kk-mouth", [back]), layer("lip"), lights(), lights(), ring, start,
  ]);
  const view = el("div.sv-gacha-stage", [machine]);
  const resize = new ResizeObserver(() => {
    // 下降しても操作台が切れないように405〜935行を画面に収める。
    if (view.clientWidth) machine.style.setProperty("--zoom", view.clientHeight * 384 / (view.clientWidth * 530));
  });
  resize.observe(view);
  let timer;
  function after(ms, step) {
    timer = setTimeout(step, ms);
  }
  function stop() {
    clearTimeout(timer);
    machine.classList.remove("pan", "smoke", "feeding", "lit");
  }
  function idle(progress, free, percent, available) {
    stop();
    machine.classList.remove("down", "guiding");
    const known = progress.unlocks.includes("samechan");
    sample.src = part(known ? "same-2x" : "locked-2x");
    sample.alt = known ? "サメちゃんの見本" : "未解放";
    rate.textContent = "コンプ率 " + percent + "%";
    credit.textContent = "CREDIT " + String(progress.coins ?? 0).padStart(2, "0");
    fee.replaceChildren(...(free ? ["はじめの1回は むりょう！"] : [el("em", "1回"), " 1コイン"]));
    start.hidden = false;
    start.disabled = !available;
    start.setAttribute("aria-label", free ? "はじめる（初回無料）" : "はじめる（1コイン）");
  }
  function dispense({ rare, free, quick }) {
    stop();
    start.hidden = true;
    machine.classList.add("guiding");
    if (quick) {
      machine.classList.add("down");
      setState("feed");
      after(100, drive);
    } else {
      machine.classList.remove("down");
      setState("guide");
      play(free ? "free" : "coin");
      after(255, () => {
        play("call");
        after(845, () => {
          machine.classList.add("pan", "down", "lit");
          setState("pan");
          after(reduced ? 350 : 720, drive);
        });
      });
    }

    function drive() {
      machine.classList.remove("pan");
      setState("feed");
      play("drive");
      after(115, () => {
        if (!rare) return roll();
        play("bubble");
        after(95, () => {
          machine.classList.add("smoke");
          play("puff");
          after(280, roll);
        });
      });
    }
    function roll() {
      play("roller");
      after(55, () => {
        machine.classList.add("feeding");
        play("paper");
        after(350, () => {
          play("stop");
          after(quick ? 145 : 220, onResult);
        });
      });
    }
  }
  return { view, start, idle, dispense, stop, destroy() { stop(); resize.disconnect(); } };
}

export function awardCard() {
  const reverse = el("img.kk-reverse", { src: part("card"), alt: "" });
  const front = el("div.kk-front");
  const card = el("div.sv-gacha-card", [reverse, front]);
  const prepare = prize => {
    const src = art + "card/" + prize.id;
    // 連続表示で前の選手が新しい名前と一緒に残らないよう、読込中は裏面を見せる。
    const face = el("img.sv-gacha-face");
    const foil = el("span.kk-foil");
    front.replaceChildren(face, foil);
    front.hidden = true;
    reverse.style.transform = "none";
    reverse.style.backfaceVisibility = "visible";
    face.onload = face.onerror = () => {
      if (face.parentNode !== front) return;
      reverse.style.transform = "";
      reverse.style.backfaceVisibility = "";
      front.hidden = false;
    };
    face.src = src + ".webp";
    face.alt = prize.name;
    // 人物、文字、バーコードを抜いた箔版だけが光る。コモンでは読み込まない。
    foil.hidden = prize.kind !== "character";
    if (!foil.hidden) {
      const mask = new URL(src + "-foil.webp", document.baseURI);
      foil.style.setProperty("--foil", 'url("' + mask.href + '")');
    }
  };
  return { card, prepare };
}
