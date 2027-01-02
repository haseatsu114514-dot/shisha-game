// 縦版の地図を開いた後に一度だけ挿入する試着レイヤー。
(() => {
  const img = document.querySelector('.vt-map-img');
  const city = img?.src.match(/bg_(tokyo|dubai)_map_tall_/)?.[1];
  if (!city || img.nextElementSibling?.classList.contains('waterfront')) return;
  const tokyo = city === 'tokyo';
  const layer = document.createElement('div');
  layer.className = 'waterfront';
  layer.setAttribute('aria-hidden', 'true');
  const pct = x => x * 100 / 2048 + '%';
  const returning = !tokyo && document.querySelector('.vt-pin[data-spot^="ch5_dubai_"]');
  function fence(x, y, dx, dy, count) {
    let posts = '', poles = '', marks = '', rims = '', shadows = '';
    for (let i = 0; i <= count; i++) {
      if (returning) {
        const u = x+i*dx, v = y+i*dy;
        poles += `M${u} ${v}v-19`;
        shadows += `M${u} ${v}l7 3`;
        rims += `M${u+.65} ${v-1}v-17`;
        marks += `M${u} ${v-19}h.01`;
        continue;
      }
      posts += `<g transform="translate(${x+i*dx} ${y+i*dy})">
        <path d="M0 0l7 3" stroke="#342835" opacity=".42" stroke-width="2"/>
        <path d="M0 0v-19" stroke="#403849" stroke-width="2.6"/>
        <path d="M.65 -1v-17" stroke="#ffe5bc"/>
        <circle cy="-19" r="1.65" fill="#eb9c44"/></g>`;
    }
    if (returning) posts = `<path d="${shadows}" stroke="#342835" opacity=".42" stroke-width="2"/>
      <path d="${poles}" stroke="#403849" stroke-width="2.6"/>
      <path d="${rims}" stroke="#ffe5bc"/>
      <path d="${marks}" stroke="#eb9c44" stroke-linecap="round" stroke-width="3.3"/>`;
    const run = `${count*dx} ${count*dy}`;
    return `<path d="M${x} ${y}l${run}v-17l${-count*dx} ${-count*dy}z" fill="#3d596e" fill-opacity=".20" stroke="#514658"/>
      <path d="M${x} ${y-18}l${run}M${x} ${y-5}l${run}" stroke="#ffebce"/>${posts}`;
  }
  const [x,y,size] = tokyo ? [720,850,144] : [1560,990,320];
  const patch = tokyo ? `
    <defs><radialGradient id="bayPaint"><stop offset="70%" stop-color="var(--pave)"/>
    <stop offset="100%" stop-color="var(--pave)" stop-opacity="0"/></radialGradient></defs>
    <ellipse cx="781" cy="887" rx="26" ry="14" transform="rotate(-32 781 887)" fill="url(#bayPaint)"/>
    <path d="M763 901L804 875" stroke="var(--paint)" stroke-width="1.55"/>
    <path d="M784 879l9 6" stroke="var(--paint)" stroke-width="1.25"/>
    <path d="M778 884l9 6" stroke="var(--paint)" stroke-width="1.25"/>
    <path d="M737 983l35 -22" stroke="var(--road)" stroke-width="10"/>
    <path d="M737 983l35 -22" stroke="var(--paint)" opacity=".82" stroke-width="7" stroke-dasharray="4 3"/>
    ` : fence(1585,1147,16,-10.5,10) + `<defs><clipPath id="behindLamp"><path clip-rule="evenodd" d="M1560 990h320v320h-320z M1791 1243h9v10h-3v32h-3v-32h-3z"/></clipPath></defs><g clip-path="url(#behindLamp)">${fence(1585,1147,18,10,13)}</g>`;
  function ripple(x,y,delay) {
    return `<i style="left:${pct(x)};top:${pct(y)};animation-delay:${delay}s"></i>`;
  }
  layer.innerHTML = `<style>
  .waterfront { display:none; position:absolute; inset:0; overflow:hidden; pointer-events:none;
    --pave:#a89091; --road:#797488; --paint:#fff5df; --light:#fffbd4; }
  .vt-map-img[src*="bg_${city}_map_tall_"] + .waterfront {display:block}
  .vt-map-img[src*="_night."] + .waterfront {--pave:#503746;--road:#473e5c;--paint:#e3cfc1;--light:#ffcc57}
  .vt-map-img[src*="_dusk."] + .waterfront {--light:#ffd869}
  .waterfront i {position:absolute; width:1.4%;height:.55%;opacity:0;
    background:radial-gradient(ellipse 50% 14% at 50% 30%,var(--light),transparent),
    radial-gradient(ellipse 30% 12% at 37% 72%,var(--light),transparent);}
  @media (prefers-reduced-motion:no-preference) {
    .waterfront i { animation:waterGlint 6.4s ease-in-out infinite }
  }
  @keyframes waterGlint {
    0%,100% {opacity:0;transform:translate(-10%,0)}
    44% {opacity:.94} 85% {opacity:0;transform:translate(10%,40%)}
  }</style>
  <svg style="position:absolute;left:${pct(x)};top:${pct(y)};width:${pct(size)};height:${pct(size)}" viewBox="${x} ${y} ${size} ${size}">${patch}</svg>
  ${tokyo ? ripple(1328,914,-2) + ripple(1370,950,-5) : ripple(580,1206,-2) + ripple(536,1240,-5)}`;
  if (returning) {
    layer.classList.add("return-trip");
    layer.querySelector("style").textContent += ".vt-map.overview .return-trip i { animation:none }";
  }
  img.after(layer);
})();
