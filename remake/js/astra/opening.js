// #5193　一台分の導入。途中から試す場合はタイマーや操作にかぶせない。
import { loadSeBuffer, recordedVoice, SE } from "../core/audio.js";
import { timerView } from "../looks/vertical/craft/timer.js";

const RAIN = "astra_water/rain.wav";
const PIPE = "img/ui/scene_props/shisha_c_station.webp";

export function warmOpening(rainy) {
  void loadSeBuffer("axe_throw/cue_drum.wav");
  void loadSeBuffer("ui_whoosh.wav");
  if (rainy) void loadSeBuffer(RAIN);
}

export function prepareOpening() {
  // 読み込み漫画の間に絵を用意。天候はここで抽選せず、作業台が確定した値を使う。
  for (const url of [PIPE, "img/backgrounds/bg_tonari_inside_night.webp", "img/ui/transitions/smoke/haze.webp"]) {
    new Image().src = url;
  }
}

const dial = `<svg viewBox="-160 -160 320 320" aria-hidden="true" class="ao-dial">
  <defs>
    <path id="ao-star" d="M0-11 2-3 7 0 2 3 0 11-2 3-7 0-2-3Z"/>
    <g id="ao-quarter">
      <use href="#ao-star" y="-146"/>
      <path d="M6-146 A146 146 0 0 1 146-6 M10-143 A143 143 0 0 1 143-10" fill="none" stroke="currentColor" stroke-width=".7"/>
      <path d="M-3-146 0-152 3-146 0-140Z" transform="rotate(45)"/>
    </g>
  </defs>
  <circle r="134" stroke="currentColor" stroke-dasharray="1 4.26" stroke-width="5" fill="none" opacity=".68"/>
  <circle r="127" stroke="currentColor" stroke-width=".65" fill="none" opacity=".7"/>
  <use href="#ao-quarter"/><use href="#ao-quarter" transform="rotate(90)"/>
  <use href="#ao-quarter" transform="rotate(180)"/><use href="#ao-quarter" transform="rotate(270)"/>
</svg>`;

const forecast = `<div class="ao-weather">
  <svg viewBox="0 0 60 54" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round">
    <path d="M12 33a10 10 0 0 1 1-20 16 16 0 0 1 30 3 9 9 0 1 1 3 17Z" fill="#76c4ff33"/>
    <path d="m20 39-3 7m13-7-5 12m15-12-3 7"/>
  </svg>
  <b>雨</b><span>温度が上がりにくい</span>
</div>`;

export async function playOpening(rainy) {
  if (rainy) {
    // 試遊のリハーサルでは本編の天候別の一言を繰り返さない。
    const create = timerView.create;
    timerView.create = kit => ({ ...create(kit), coach: () => "時間を決めたら、スタートだ" });
  }
  const duration = rainy ? 2280 : 1580;
  const scene = document.createElement("div");
  scene.style.setProperty("--duration", duration + "ms");
  scene.className = "astra-opening";
  scene.setAttribute("role", "status");
  scene.innerHTML = `<div class="ao-art" aria-hidden="true">
    ${dial}
    <img src="${PIPE}" alt="">
    <i class="ao-haze"></i><i class="ao-coal"></i>
    ${Array.from({ length: 12 }, (_, i) =>
      `<i class="ao-ember" style="--x:${i * 37 % 53 - 26}cqw;--d:${i * 97 % 470}ms"></i>`).join("")}
  </div>
  <div class="ao-lettering">
    <b>SHISHA MAKE</b>
    <strong>START</strong>
    <i aria-hidden="true"></i>
  </div>
  ${rainy ? forecast : ""}`;
  document.body.append(scene);
  // タップで即スキップ可。遅い回線で開始音が間に合わない場合も後の工程では鳴らさない。
  let rain;
  if (rainy) loadSeBuffer(RAIN).then(buffer => {
    if (buffer && scene.isConnected) rain = recordedVoice(RAIN, { gain: .34 });
  });
  const impact = setTimeout(() => SE.introImpact({ brief: true }), 330);
  try {
    await new Promise(resolve => {
      const timer = setTimeout(resolve, duration);
      scene.addEventListener("click", () => { clearTimeout(timer); resolve(); }, { once: true });
    });
  } finally {
    clearTimeout(impact);
    rain?.stop(.06);
    scene.remove();
  }
}
