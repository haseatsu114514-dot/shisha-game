// 試着専用。縦マップの描画後に読み込む。既存の画像と看板は変更しない。
(() => {
  const img = document.querySelector(".vt-map-img");
  if (!img || img.parentNode.querySelector(".yuzu")) return;
  const layer = document.createElement("div");
  layer.className = "yuzu";
  layer.setAttribute("aria-hidden", "true");
  layer.innerHTML = `<style>
/* 地図の移動面を座標の基準にする。全体表示は補修範囲のSVGだけを描く。 */
.yuzu { display:none; pointer-events:none;
  --road:#827e94; --lane:#77768c; --glass:#425660; --edge:#dfd5c7; --shade:#464355; }
.vt-map-img[src*="bg_widehanga_map_tall_"] + .yuzu { display:contents }
.vt-map-img[src*="_night."] + .yuzu { --road:#50405b; --lane:#453e5e; --glass:#303247; --edge:#d3af98; --shade:#28233a }
.vt-map.map-loading .yuzu { visibility:hidden }
.vt-map.rain .yuzu svg, .vt-map.rain .yuzu::before, .vt-map.rain .yuzu::after { filter:saturate(.65) brightness(.87) }
.yuzu svg { position:absolute; left:49.8046875%; top:39.0625%; width:19.53125%; height:19.53125% }
@media (prefers-reduced-motion:no-preference) {
  body:not(.reduce-shake) .vt-map:not(.overview) .yuzu::before,
  body:not(.reduce-shake) .vt-map:not(.overview) .yuzu::after { content:""; position:absolute; opacity:0; border-radius:50% }
  .yuzu::before { left:19.25%; top:27.1%; width:2.7%; height:2.8%;
    background:radial-gradient(ellipse,#fff,#effaff88 43%,transparent 71%);
    animation:yuzu-rise 5.8s ease-out infinite }
  /* 東のビジョンの中心は2048角の原画で (1916,790)。 */
  .yuzu::after { left:90.5%; top:37.1%; width:6.1%; height:3%;
    transform:skewY(-30deg); background:radial-gradient(ellipse,#fff6ff,transparent 70%);
    animation:yuzu-screen 7.2s ease-in-out infinite }
}
@keyframes yuzu-rise {
  from { transform:translate(0,15%) scale(.6) }
  38% { opacity:.53 }
  to { transform:translate(18%,-62%) scale(1.15) }
}
@keyframes yuzu-screen { 50% { opacity:.33 } }
</style>
<svg viewBox="1020 800 400 400" xmlns="http://www.w3.org/2000/svg">
  <!-- 駅側を車止めのある歩行者通路へ -->
  <path fill="var(--road)" d="M1158 931l19 11 5-6-24-10z"/>
  <g stroke="var(--shade)" stroke-width="2">
    <path d="M1159 947l33-20" stroke="var(--edge)" stroke-width="4"/>
    <path d="M1164 944v-14m12 7v-14m12 7v-14" stroke-width="5"/>
    <path d="M1164 933v3m12-10v3m12-10v3" stroke="#ffd796" stroke-width="4"/>
  </g>
  <!-- 横断帯の間と車線上の断片 -->
  <defs>
    <radialGradient id="yuzu-pave">
      <stop offset=".62" stop-color="var(--road)"/>
      <stop offset="1" stop-color="var(--road)" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <g fill="url(#yuzu-pave)">
    <ellipse cx="1230" cy="998" rx="23" ry="17"/>
    <ellipse cx="1315" cy="996" rx="22" ry="22"/>
  </g>
  <path fill="var(--lane)" d="M1355 1056l26 14-6 9-28-15z"/>
  <!-- バス前面 -->
  <path d="M1032 1068l19 10-2 15-22-10z" fill="var(--glass)" stroke="var(--shade)" stroke-width="2"/>
  <path d="M1033 1071l13 7-13 3-3-1z" fill="#aac7cb" opacity=".48"/>
  <path d="M1027 1083l22 10-5 11-21-10z" fill="var(--edge)" stroke="var(--shade)"/>
  <path d="M1027 1087l20 9" stroke="#d6bd53" stroke-width="3"/>
  <path d="M1028 1094l12 5" stroke="var(--glass)" stroke-width="3"/>
  <path d="M1025 1091l4 2m12 5 4 2" stroke="#fff7c1" stroke-width="2"/>
</svg>`;
  img.after(layer);
})();
