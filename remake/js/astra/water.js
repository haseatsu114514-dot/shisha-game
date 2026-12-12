// 試遊版の水入れ。本編のボトル・流れ・波の形を共有し、光と着水の表情だけを足す。
import { waterView } from "../looks/vertical/craft/water.js";

// 水面と受け口は本編が動かす。水の中の反射だけを底の曲面に沿って傾ける。
// 絵の座標は ui-bottle-open.webp と同じ 540 × 800。
function reflections(pic, level) {
  const bottle = pic.querySelector(".vtc-bottle");
  const q = s => bottle.querySelector(s);
  const glass = q(".vtc-w-clip"), body = q(".vtc-w-body"), surface = q(".vtc-w-surf");
  const jet = q(".vtc-w-stream.in");
  const id = glass.parentNode.id + "-aqua-";
  const paint = name => "url(#" + id + name + ")";
  bottle.classList.add("astra-water");
  body.id = id + "body";
  jet.id = id + "jet";
  surface.id = id + "rim";
  const defs = q("defs");
  defs.insertAdjacentHTML("beforeend", `
    <filter id="${id}alpha" x="0" y="0" width="100%" height="100%">
      <feComponentTransfer><feFuncA type="table" tableValues="1 1 1 .91 .18 0"/></feComponentTransfer>
    </filter>
    <mask id="${id}clear" mask-type="alpha" maskUnits="userSpaceOnUse" x="-300" y="0" width="1100" height="900">
      <image width="540" height="800" filter="${paint("alpha")}"/>
    </mask>
    <clipPath id="${id}pool"><use href="#${body.id}"/></clipPath>
    <linearGradient id="${id}depth" x2="0" y2="1">
      <stop stop-color="#173548"/><stop offset=".024" stop-color="#76e4f5"/>
      <stop offset=".08" stop-color="#159aba"/><stop offset=".23" stop-color="#004979"/>
      <stop offset=".54" stop-color="#003459"/><stop offset="1" stop-color="#081927"/>
    </linearGradient>
    <linearGradient id="${id}lens" gradientUnits="userSpaceOnUse" x1="45" x2="495">
      <stop stop-color="#113548"/><stop offset=".075" stop-color="#03637e"/>
      <stop offset=".112" stop-color="#c3fbff"/><stop offset=".15" stop-color="#6ff8ff" stop-opacity=".25"/>
      <stop offset=".22" stop-color="#98faff" stop-opacity=".55"/><stop offset=".29" stop-color="#ecffff" stop-opacity=".05"/>
      <stop offset=".67" stop-color="#c7ffff" stop-opacity=".1"/><stop offset=".8" stop-color="#018cb1" stop-opacity=".5"/>
      <stop offset=".87" stop-color="#8beaff"/><stop offset=".92" stop-color="#115674"/><stop offset="1" stop-color="#021e38"/>
    </linearGradient>
    <radialGradient id="${id}light">
      <stop stop-color="#ecffff"/><stop offset=".47" stop-color="#73f7ff" stop-opacity=".56"/>
      <stop offset="1" stop-color="#5ff3ff" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${id}bubble" cx=".31" cy=".28" r=".75">
      <stop stop-color="#fff"/><stop offset=".26" stop-color="#fff"/>
      <stop offset=".5" stop-color="#134b69" stop-opacity=".44"/><stop offset=".8" stop-color="#074565" stop-opacity=".68"/>
      <stop offset="1" stop-color="#bbffff"/>
    </radialGradient>
    <linearGradient id="${id}flow">
      <stop stop-color="#5792a6"/><stop offset=".22" stop-color="#f4ffff"/>
      <stop offset=".31" stop-color="#a9eeff"/><stop offset=".63" stop-color="#45819c"/>
      <stop offset=".83" stop-color="#d7fcff"/><stop offset="1" stop-color="#fff"/>
    </linearGradient>`);
  const glassMask = defs.querySelector("mask image");
  glassMask.setAttribute("href", q(".vtc-glass").src);
  body.setAttribute("fill", paint("depth"));
  surface.style.stroke = surface.style.strokeWidth = "inherit";
  surface.insertAdjacentHTML("beforebegin", `<use href="#${surface.id}" stroke="#efffff" stroke-width="4"/>`);
  q(".vtc-w-deep").style.fill = paint("lens");
  for (const flow of bottle.querySelectorAll(".vtc-w-stream,.vtc-w-spill")) {
    flow.style.fill = paint("flow");
  }
  q(".vtc-w-bubbles").setAttribute("fill", paint("bubble"));

  // 同じ水面パスを使うので、静止時も排水時も判定線に対して水位がずれない。
  body.insertAdjacentHTML("afterend", `
    <g clip-path="${paint("pool")}">
      <g class="astra-water-base">
        <ellipse cx="270" cy="619" rx="224" ry="98" fill="${paint("light")}"/>
        <path d="M81 564Q160 603 243 577T444 588Q320 534 239 570T81 564
          M64 610Q180 566 236 599T478 611Q320 623 240 594T64 610
          M90 618Q180 586 270 620T470 618Q369 666 270 626T90 618" fill="#dcffff" opacity=".48"/>
      </g>
    </g>`);
  // 金の装飾は元の不透明度で隠し、透き通るガラス部分にだけ水の反射を重ねる。
  q(".vtc-w-line2").insertAdjacentHTML("beforebegin", `
    <g mask="${paint("clear")}">
      <use href="#${jet.id}" opacity=".54"/>
      <use href="#${body.id}" opacity=".35"/>
      <use href="#${surface.id}" transform="translate(0 7)" stroke="#004462" stroke-width="16" opacity=".61"/>
      <use href="#${surface.id}" transform="translate(0 5)" stroke="#63e7f7" stroke-width="5.5"/>
      <use href="#${surface.id}" stroke="#faffff" stroke-width="4.8"/>
      <g clip-path="${paint("pool")}">
        <g class="astra-water-impact" opacity="0">
          <ellipse cy="29" rx="51" ry="107" fill="${paint("light")}"/>
          <path class="astra-water-air" fill="#387a9c" fill-opacity=".39" stroke="#f6ffff" stroke-width="2.1"/>
        </g>
      </g>
      <g class="astra-water-ripple" opacity="0">
        <ellipse rx="100" ry="22" fill="${paint("light")}"/>
        ${Array.from({ length: 3 }, () => `<g fill="none" stroke-linecap="round">
          <path transform="translate(0 3.5)" stroke="#004e6f" stroke-width="5.5" opacity=".74"/>
          <path class="astra-water-crest" stroke="#fff" stroke-width="4"/>
        </g>`).join("")}
      </g>
    </g>`);
  const impact = q(".astra-water-impact"), ripple = q(".astra-water-ripple");
  const base = q(".astra-water-base"), air = q(".astra-water-air");
  const rings = [...ripple.querySelectorAll(".astra-water-crest")];
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let started = 0, lastHit = 0, lastDetail = 0;
  function update() {
    const turn = glass.getAttribute("transform");
    if (turn && turn !== base.getAttribute("transform")) {
      base.setAttribute("transform", turn);
      glassMask.setAttribute("transform", turn);
    }
    const now = performance.now();
    const stream = jet.getAttribute("d");
    if (!stream && !started) return;
    const active = !still.matches && !!body.getAttribute("d");
    const y = 680 - (680 - 209) * level();
    // 注ぎ始めだけ水柱の先端を確認。閉めた後は、最後の水が落ちきるまで追う。
    if (active && stream) {
      if (!started) {
        const tip = jet.getBBox();
        if (tip.y + tip.height < y - 14) return;
        started = now;
      }
      lastHit = now;
    }
    if (!started) return;
    const fade = Math.max(0, 1 - (now - lastHit) / 550);
    const alpha = active ? Math.min(1, (now - started) / 90, fade) : 0;
    for (const layer of [impact, ripple]) {
      layer.setAttribute("opacity", alpha.toFixed(2));
      layer.setAttribute("transform", `translate(270 ${y.toFixed(1)})`);
    }
    if (!fade || !active) { started = 0; return; }

    // 着水点は本編と同期し、細かな模様は毎秒30回まで。輪の奥と手前で波を少しずらす。
    if (now - lastDetail < 33) return;
    lastDetail = now;
    const t = (now - started) / 1000;
    rings.forEach((crest, i) => {
      const p = (t * 1.23 + i / rings.length) % 1;
      const x = Math.round(11 + p * 145), h = Math.round(8 + p * 24);
      const tilt = Math.round(Math.sin(13 * t + i * 42) * 3);
      const dx = Math.round(x * .6);
      const d = `M-${x} ${tilt} C-${dx} ${h + tilt} ${dx} ${h - tilt} ${x} 0
        M${x - 2} -1 C${dx} -${h - tilt} -${dx} -${h + tilt} -${x - 5} 0`;
      crest.parentNode.setAttribute("opacity", Math.min(1, p * 12, (1 - p) * 2.4).toFixed(2));
      crest.setAttribute("d", d);
      crest.previousElementSibling.setAttribute("d", d);
    });
    // 巻き込まれてから浮かぶ細かい泡。粒ごとに DOM を作らず1パスにまとめる。
    let bubbles = "";
    for (let i = 0; i < 25; i++) {
      const a = (t * (.72 + (i % 5) * .13) + i * .618) % 1;
      const x = Math.round(Math.sin(i * 14 + a * 3) * (10 + a * (30 + i * 2)));
      const depth = Math.round(Math.sin(a * Math.PI) * (16 + (i * 37) % 110));
      const r = 1.5 + i % 4;
      bubbles += `M${x} ${depth}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 -${2 * r} 0`;
    }
    air.setAttribute("d", bubbles);
  }

  // 本編の揺れが止まればこちらも止まる。別のアニメーションループは作らない。
  const observer = new MutationObserver(update);
  for (const target of [glass, jet, surface]) observer.observe(target, { attributes: true, attributeFilter: ["d", "transform"] });
  return observer;
}

let installed = false;
export function installWater(onFlow) {
  if (installed) return;
  installed = true;
  const create = waterView.create;
  waterView.create = kit => {
    const view = create(kit);
    let meter, source, level = 0;
    const light = reflections(view.pic, () => level);
    const notify = () => {
      const { flow, tilt, overflow } = source.dataset;
      level = Number(meter.getAttribute("aria-valuenow")) / 100;
      onFlow?.({ flow, level, tilt: Number(tilt) / 100, overflow: overflow === "true" });
    };
    const sound = new MutationObserver(notify);
    return {
      ...view,
      sync(panel, bench) {
        view.sync(panel, bench);
        if (meter?.isConnected) return;
        sound.disconnect();
        source = panel?.querySelector('[data-test="water-step"]');
        meter = source?.querySelector('[data-test="water-meter"]');
        if (!meter) return;
        sound.observe(source, { attributes: true, attributeFilter: ["data-flow", "data-tilt", "data-overflow"] });
        sound.observe(meter, { attributes: true, attributeFilter: ["aria-valuenow"] });
        notify();
      },
      leave() {
        sound.disconnect();
        light.disconnect();
        onFlow?.(null);
        view.leave();
      },
    };
  };
}
