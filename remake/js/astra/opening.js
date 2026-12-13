// #5193　一台分の導入。途中から試す場合はタイマーや操作にかぶせない。
import { loadSeBuffer, recordedVoice, SE } from "../core/audio.js";

const RAIN = "astra_water/rain.wav";
const PORTRAITS = "img/ui/making/astra-start.webp";

export function warmOpening(rainy) {
  void loadSeBuffer("axe_throw/cue_drum.wav");
  void loadSeBuffer("ui_whoosh.wav");
  if (rainy) void loadSeBuffer(RAIN);
}

export function prepareOpening() {
  // 読み込み漫画の間に絵を用意。天候はここで抽選せず、作業台が確定した値を使う。
  new Image().src = PORTRAITS;
}

const forecast = `<div class="ao-weather">
  <svg viewBox="0 0 60 54" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round">
    <path d="M12 33a10 10 0 0 1 1-20 16 16 0 0 1 30 3 9 9 0 1 1 3 17Z" fill="#76c4ff33"/>
    <path d="m20 39-3 7m13-7-5 12m15-12-3 7"/>
  </svg>
  <b>雨</b><span>温度が上がりにくい</span>
</div>`;

export async function playOpening(rainy, billing = "") {
  const duration = rainy ? 2280 : 1580;
  const scene = document.createElement("div");
  scene.style.setProperty("--duration", duration + "ms");
  scene.className = "astra-opening";
  scene.setAttribute("role", "status");
  // 比較リンクの intro=cap / sleeve / turn。通常は作業に入る袖まくり。
  const intro = new URLSearchParams(location.search).get("intro");
  scene.dataset.intro = ["cap", "turn"].includes(intro) ? intro : "sleeve";
  scene.innerHTML = `<div class="ao-art" aria-hidden="true">
    <img src="${PORTRAITS}" alt="">
    ${Array.from({ length: 12 }, (_, i) =>
      `<i class="ao-ember" style="left:${i * 37 % 96}%;--d:${i * 97 % 470}ms"></i>`).join("")}
  </div>
  <div class="ao-lettering">
    <b>SHISHA MAKE</b>
    <strong>START</strong>
    <i aria-hidden="true"></i>
  </div>
  ${rainy ? forecast : ""}`;
  if (billing) {
    const banner = document.createElement("div");
    banner.className = "ao-billing";
    banner.textContent = billing;
    scene.prepend(banner);
  }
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
