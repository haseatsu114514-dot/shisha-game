// Blender 正面投影 384×976。保存や抽選は行わず、確定した1枚を取り出すまでを担当。
import { el, clamp } from "../core/util.js";

export const art = "img/ui/versus/gacha/";
const part = name => art + "kemking/" + name + ".png";
const layer = (name, alt = "", cls) => el("img.kk-layer", { src: part(name), alt, class: cls });

export function cabinet({ setState, onTake, reduced }) {
  const sample = el("img.kk-layer", { alt: "" });
  const rate = el("span");
  const credit = el("span");
  const fee = el("div.kk-fee");
  const start = el("button.sv-gacha-start", { type: "button" }, [el("b", "はじめる")]);
  const take = el("button.sv-gacha-take", {
    type: "button", "aria-label": "カードを下に引くかタップして取り出す", hidden: true,
  });
  const back = el("img.kk-slide", { src: part("card"), alt: "" });
  const machine = el("div.kk-machine", [
    layer("cabinet", "カードガチャ筐体"), sample, layer("mint-2x", "ミントの見本"),
    layer("standby-2x", "爆煙王者 ケムキング", "kk-standby"),
    el("div.kk-offer", [el("div.kk-readout", [rate, credit]), fee]),
    layer("guide-2x", "カードが でてくるよ", "kk-guide"),
    el("div.kk-mouth", [back]), layer("lip"), start, take,
  ]);
  const view = el("div.sv-gacha-stage", [machine]);
  const resize = new ResizeObserver(() => {
    // 下降しても操作台が切れないように405〜935行を画面に収める。
    if (view.clientWidth) machine.style.setProperty("--zoom", view.clientHeight * 384 / (view.clientWidth * 530));
  });
  resize.observe(view);
  let timer, pointer;
  function after(ms, step) {
    timer = setTimeout(step, reduced ? 60 : ms);
  }
  function slide(percent, ms = 0) {
    back.style.transition = ms && !reduced ? "transform " + ms + "ms cubic-bezier(.25,.08,.1,1)" : "none";
    back.style.transform = "translateY(" + percent + "%)";
  }
  function stop() {
    clearTimeout(timer);
    pointer = null;
    take.hidden = true;
    machine.classList.remove("pan");
  }
  function idle(progress, free, percent, available) {
    stop();
    machine.classList.remove("down", "guiding");
    slide(-100);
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
  function dispense() {
    slide(-100);
    start.hidden = true;
    machine.classList.remove("down");
    machine.classList.add("guiding");
    setState("guide");
    after(900, () => {
      machine.classList.add("pan", "down");
      setState("pan");
      after(1040, () => {
        machine.classList.remove("pan");
        slide(-50, 420);
        setState("feed");
        after(440, () => {
          setState("ready");
          take.hidden = false;
          take.focus({ preventScroll: true });
        });
      });
    });
  }
  function release() {
    if (take.hidden) return;
    stop();
    setState("release");
    slide(0, 210);
    after(235, () => onTake(back.getBoundingClientRect()));
  }
  function cancel(e) {
    if (!pointer || e.pointerId !== pointer.id) return;
    pointer = null;
    slide(-50, 160);
    setState("ready");
  }
  take.onpointerdown = e => {
    if (take.hidden || pointer || !e.isPrimary || e.button !== 0) return;
    take.setPointerCapture(e.pointerId);
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
    setState("pulling");
  };
  take.onpointermove = e => {
    if (pointer?.id !== e.pointerId) return;
    const dx = e.clientX - pointer.x, dy = e.clientY - pointer.y;
    pointer.moved = Math.max(pointer.moved, Math.hypot(dx, dy));
    slide(-50 + clamp(dy / back.getBoundingClientRect().height * 100, 0, 50));
  };
  take.onpointerup = e => {
    if (pointer?.id !== e.pointerId) return;
    const dx = e.clientX - pointer.x, dy = e.clientY - pointer.y;
    if (Math.max(pointer.moved, Math.hypot(dx, dy)) < 10 || (dy >= 28 && dy > Math.abs(dx))) release();
    else cancel(e);
  };
  take.onpointercancel = take.onlostpointercapture = cancel;
  take.onclick = e => { if (!e.detail) release(); };
  take.onkeydown = e => { if (e.key === "ArrowDown") release(); };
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
  const flip = from => {
    if (!from || !card.animate) return;
    const to = card.getBoundingClientRect();
    const dx = from.left - to.left + (from.width - to.width) / 2;
    const dy = from.top - to.top + (from.height - to.height) / 2;
    card.animate([
      { transform: `translate(${dx}px,${dy}px) scale(${from.width / to.width},${from.height / to.height}) rotateY(180deg)` },
      { transform: "scale(1.04) rotateY(15deg)", offset: .84 },
      { transform: "none" },
    ], { duration: 550, easing: "cubic-bezier(.32,.06,.23,1)" });
  };
  return { card, prepare, flip };
}
