// 第4・5章の試着用。地図の画像確定後に実行。施設とカメラは触らない。
(() => {
  const img = document.querySelector('.vt-map-img');
  const match = img?.src.match(/bg_(tokyo|dubai)_map_tall_(day|night|dusk)\.webp/);
  if (!match || img.nextElementSibling?.classList.contains('shore')) return;
  const tokyo = match[1] === 'tokyo', late = match[2] !== 'day';
  const root = document.createElement('div');
  root.className = 'shore';
  root.setAttribute('aria-hidden','true');
  const pct = n => n * 100 / 2048 + '%';
  const tone = (day,night) => late ? night : day;
  let g;
  // 原画座標で小区画だけ一度描く。フレームごとの再描画は行わない。
  const small = tokyo || document.querySelector('.vt-pin[data-spot^="ch5_dubai_"]');
  const density = small ? Math.min(1, Math.max(.5, devicePixelRatio / 2)) : 1;
  function tile(x,y,w,h) {
    const c = document.createElement('canvas');
    c.width=Math.ceil(w*density); c.height=Math.ceil(h*density);
    Object.assign(c.style,{position:'absolute',left:pct(x),top:pct(y),width:pct(w),height:pct(h)});
    root.append(c);
    g=c.getContext('2d'); g.scale(c.width/w,c.height/h); g.translate(-x,-y);
    g.lineJoin='round'; g.lineCap='round';
  }
  function paint(d,color,width=0) {
    const path=new Path2D(d);
    if (width) { g.strokeStyle=color; g.lineWidth=width; g.stroke(path); }
    else { g.fillStyle=color; g.fill(path); }
  }
  function dot(x,y,r,color) {
    g.fillStyle=color; g.beginPath(); g.arc(x,y,r,0,Math.PI*2); g.fill();
  }
  function car(x,y,body,roof) {
    g.save(); g.translate(x,y);
    const glass=tone('#35445b','#25203a');
    paint('M-1 1L29 -17L46 -9L15 11Z','#291c358a');
    paint('M0 0V-5L7 -9L14 -17L25 -23L31 -22L42 -16V-9L13 8Z',body);
    paint('M13 8V0L42 -16V-9Z','#201a3659');
    paint('M13 1L20 -9L36 -18L40 -15Z',glass);
    paint('M6 -9L14 -16L26 -10L18 -2Z',glass);
    paint('M13 -16L25 -23L37 -17L25 -10Z',roof);
    paint('M8 -9L19 -3M30 -13L29 -9M1 -4L13 2',roof,1);
    for (const u of [18,36]) {
      const v=15.5-u*.565;
      dot(u,v,2.9,'#231e34');dot(u,v,1.45,'#9a94a1');
    }
    paint('M1 -2L3 0M9 2L12 4',tone('#fff6dd','#ffcc62'),1.6);
    paint('M14 1L28 -6M29 -5L33 -7M2 -5L12 0', '#ffffff70',.85);
    paint('M12 -10l6 -4M24 -7l4 -2', '#a6dbfa7a',1.2);
    paint('M4 0l4 2M14 0l-1 6', '#282030ab',1.1);
    paint('M40 -12v2','#ff7557',1.6);
    g.restore();
  }
  function barrier(x,y,u,v,n) {
    const dx=u-x,dy=v-y;
    paint(`M${x} ${y}l${dx} ${dy}v-17l${-dx} ${-dy}Z`,'#3d596e33');
    for (const k of [0,5,18]) {
      const line=`M${x} ${y-k}L${u} ${v-k}`;
      paint(line,'#42364d',1.9);
      if(k)paint(line,tone('#ffedca','#ffcb96'),1);
    }
    for(let i=0;i<=n;i++){
      const a=x+i*dx/n,b=y+i*dy/n;
      paint(`M${a} ${b}l7 3`,'#34283565',2);
      paint(`M${a} ${b}v-18`,'#403849',2.6);
      paint(`M${a+.6} ${b-1}v-17`,'#ffe5bc',1);
      dot(a,b-19,1.6,'#eda042');
    }
  }
  if(tokyo){
    tile(430,350,120,90);
    car(444,394,tone('#dfdce1','#9e93b6'),tone('#fffaf4','#d0c9ee'));
    car(470,406,tone('#d84c3b','#b63139'),tone('#ff7954','#ee6255'));
    car(491,420,tone('#4674a5','#395787'),tone('#8baee2','#6c7eaf'));
    tile(720,850,144,144);
    const line=tone('#fff5df','#e3cfc1');
    g.save();g.translate(781,886);g.rotate(-.56);g.scale(1.05,.64);
    const fill=g.createRadialGradient(0,0,18,0,0,26);
    fill.addColorStop(0,tone('#a89091','#503746'));fill.addColorStop(1,tone('#a8909100','#50374600'));
    g.fillStyle=fill;g.fillRect(-26,-26,52,52);g.restore();
    paint('M763 901L804 875M784 879l9 6M778 884l9 6',line,1.45);
    g.lineCap='butt';
    paint('M737 983l35 -22',tone('#797488','#473e5c'),10);
    g.setLineDash([4,3]);g.lineCap='butt';g.globalAlpha=.82;
    paint('M737 983l35 -22',line,7);
  } else {
    tile(1786,288,87,72);
    paint('M1805 333L1843 309L1852 315L1814 339Z',tone('#d4b7aa','#b4797b'));
    paint('M1805 334L1843 310','#594050',2.6);
    paint('M1805 332L1843 308',tone('#ffedcc','#ffba84'),1.9);
    paint('M1807 331l23 -14 11 6v6l-23 14 -11 -6Z','#584452');
    paint('M1807 330l23 -14 11 6 -23 14Z',tone('#fff0d5','#f7bb9d'));
    paint('M1808 332l10 6v4l-10 -6Z',tone('#d8b894','#c68065'));
    paint('M1819 338l20 -12M1826 333v3M1836 327v3','#fff6d475',.8);
    paint('M1805 333l12 7 21 -13 -11 -8Z','#35452e');
    for(let i=0;i<45;i++){
      const x=1811+i%9*2.45+Math.floor(i/9)*1.35,y=328-i%9*1.55+Math.floor(i/9)*.88+Math.sin(i*3)*1.7;
      const leaf=i%3===1?'#586c38':tone('#97a740','#8d7032');
      dot(x,y,2.6,'#394224');dot(x-.4,y-1,1.85,leaf);
      if(i%5===2)dot(x-1,y-2,1.18,i%2?'#ffa574':'#ffe4af');
    }
    tile(1560,940,324,372);
    g.clip(new Path2D('M1560 940h324v372h-324Z M1791 1243h9v10h-3v32h-3v-32h-3Z'),'evenodd');
    barrier(1585,1147,1777,1021,12);
    barrier(1777,1021,1743,999,2);
    barrier(1585,1147,1837,1287,14);
    barrier(1837,1287,1850,1279,1);
  }
  const style=document.createElement('style');
  const [x,y,u,v]=tokyo?[1328,914,1370,950]:[580,1206,536,1240];
  style.textContent=`
    .shore{position:absolute;inset:0;pointer-events:none;display:none;overflow:hidden}
    .vt-map-img[src*="${match[0]}"] + .shore{display:block}
    .vt-map.map-loading .shore{visibility:hidden}
    .vt-map.rain .shore canvas{filter:saturate(.65) brightness(.87)}
    @media(prefers-reduced-motion:no-preference){
      .shore:before,.shore:after{content:"";position:absolute;width:1.4%;height:.55%;opacity:0;
        --glow:${tone('#fffbd4',tokyo?'#ffcc57':'#ffd869')};
        background:radial-gradient(ellipse 50% 14% at 50% 30%,var(--glow),transparent),
          radial-gradient(ellipse 30% 12% at 37% 72%,var(--glow),transparent);
        animation:shoreLight 6.4s ease-in-out .32s infinite}
      .shore:before{left:${pct(x)};top:${pct(y)}}
      .shore:after{left:${pct(u)};top:${pct(v)};animation-delay:3.32s}
      .vt-map.overview .shore:before,.vt-map.overview .shore:after{animation:none}
    }
    @keyframes shoreLight {
      0%,100%{opacity:0;transform:translate(-10%,0)}
      44%{opacity:.94} 85%{opacity:0;transform:translate(10%,40%)}
    }`;
  root.append(style);
  img.after(root);
})();
