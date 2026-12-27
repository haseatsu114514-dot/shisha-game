// 検証用。第5章の背景読み込み後に1回だけ実行する。画面切り替え時は再装着。
(() => {
  const img = document.querySelector('img.vt-map-img');
  const match = img?.src.match(/bg_(tokyo|dubai)_map_tall_(day|night|dusk)\.webp/);
  if (!match || !img.complete || img.naturalWidth!==2048 || img.naturalHeight!==2048) return;
  const tokyo = match[1] === 'tokyo', late = match[2] !== 'day';
  const spot = tokyo ? 'ch5_tokyo_park' : 'ch5_dubai_creek';
  const pan = img.parentElement;
  if (!pan.querySelector('[data-spot="'+spot+'"]') || pan.querySelector('.shore')) return;
  const root = document.createElement('div');
  root.className = 'shore';
  root.setAttribute('aria-hidden','true');
  const pct = n => n * 100 / 2048 + '%';
  const tone = (day,night) => late ? night : day;
  const style=document.createElement('style');
  const [x,y,u,v]=tokyo?[1328,914,1370,950]:[580,1206,536,1240];
  style.textContent=`
    .shore{position:absolute;inset:0;pointer-events:none;display:none;overflow:hidden}
    .vt-map-img[src*="${match[0]}"] + .shore{display:block}
    .vt-map.map-loading .shore{visibility:hidden}

    @media(prefers-reduced-motion:no-preference){
      .vt-map:not(.overview,.map-loading) .vt-map-pan:has(.vt-pin[data-spot="${spot}"][aria-current=true]) .shore::before,
      .vt-map:not(.overview,.map-loading) .vt-map-pan:has(.vt-pin[data-spot="${spot}"][aria-current=true]) .shore::after{content:"";position:absolute;width:1.4%;height:.55%;opacity:0;
        --glow:${tone('#fffbd4',tokyo?'#ffcc57':'#ffd869')};
        background:radial-gradient(ellipse 50% 14% at 50% 30%,var(--glow),transparent),
          radial-gradient(ellipse 30% 12% at 37% 72%,var(--glow),transparent);
        animation:shoreLight 6.4s ease-in-out .32s infinite}
      .shore:before{left:${pct(x)};top:${pct(y)}}
      .shore:after{left:${pct(u)};top:${pct(v)};animation-delay:3.32s}
    }
    @keyframes shoreLight {
      0%,100%{opacity:0;transform:translate(-10%,0)}
      44%{opacity:.94} 85%{opacity:0;transform:translate(10%,40%)}
    }`;
  root.append(style);
  img.after(root);
})();
