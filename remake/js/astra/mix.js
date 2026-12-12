// 配合は、棚の袋を選んだあとも手元の同じ場所で量を変えられるようにする。
import { state } from "../core/state.js";
import { settleGrowthPhase } from "../core/growth-effects.js";
import { el } from "../core/util.js";
import { DB, makingUrl } from "../core/data.js";
import { SE } from "../core/audio.js";
import { mixFlavorIds, evaluateMix, regulationFor } from "../craft/steps.js";
import { bowlArtFiles } from "../craft/art.js";

const portrait = name => "previews/portrait-stage/img/ui-" + name + ".webp";
const tones = { lemon:"#ffd861", mint:"#7de1bb", double_apple:"#ff826b", blueberry:"#b197ff" };
const isRed = id => id === "double_apple" || id === "blueberry";

// 器の画像を320角に換算した口の中心、高さ方向の半径、中央の突起。
const mouths = {
  phunnel: [82, 46, 30],
  straight: [59, 44, 0],
  silicone: [73, 41, 26],
};

function measure(cs, cap) {
  const [cy, ry, chimney] = mouths[DB.equipById[cs.equip.bowl].family];
  const grains = el("canvas", { width:320, height:160, "aria-hidden":"true" });
  const ctx = grains.getContext("2d");
  const digits = el("output.lcd", { "aria-label":"はかりの重さ" });
  const bowl = el("div.weigh-bowl", [el("img", { src:makingUrl(bowlArtFiles(cs)[0]), alt:"" }), grains]);
  const scale = el("div.scale", [el("img", { src:portrait("scale"), alt:"電子はかり" }), bowl, digits]);
  const textures = ["brown", "red"].map(color => {
    const img = new Image();
    img.onload = paint;
    img.src = portrait("leaf-"+color);
    return img;
  });
  // 1gごとに置いた順を残す。減らすと同じ葉を最後に載せたところから戻す。
  const layers = [];
  function spot(i) {
    const angle = i * 2.4 + .32;
    const r = chimney ? .64 : .13 + (i%4) * .2;
    return [160 + Math.cos(angle)*r*90, cy + 13 - 14*layers.length/cap + Math.sin(angle)*r*ry*.8];
  }
  function paint() {
    ctx.clearRect(0,0,320,160);
    if (!layers.length) return;
    const fill = layers.length / cap;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(160,cy+15-fill*12,85+5*fill,ry-19+16*fill,0,0,Math.PI*2);
    if (chimney) {
      ctx.moveTo(160 + chimney, cy);
      ctx.ellipse(160,cy+3,chimney-5*fill,22-4*fill,0,0,Math.PI*2);
    }
    ctx.clip("evenodd");
    layers.forEach((id,i) => {
      const texture = textures[Number(isRed(id))];
      if (!texture.naturalWidth) return;
      const [x,y] = spot(i);
      // 葉の切れ端は現行の赤葉・茶葉のテクスチャから。計量時だけ描き直す。
      for (let j=0; j<5+fill*7; ++j) {
        const angle = i*5 + j*2.4;
        ctx.save();
        ctx.translate(x + Math.sqrt(j)*10*Math.cos(angle),y + Math.sqrt(j)*5*Math.sin(angle));
        ctx.rotate(Math.cos(angle)*.6);
        ctx.beginPath();
        ctx.moveTo(-20,0); ctx.lineTo(-10,-10); ctx.lineTo(7,-8); ctx.lineTo(21,-3);
        ctx.lineTo(11,7); ctx.lineTo(-6,10); ctx.closePath();
        ctx.clip();
        ctx.drawImage(texture, (i*67+j*17)%219, (i*91+j*67)%219, 92,65,-20,-10,42,20);
        ctx.restore();
      }
    });
    ctx.restore();
  }
  function weigh(id, delta) {
    if (delta > 0) layers.push(id);
    if (delta < 0) layers.splice(layers.lastIndexOf(id),1);
    digits.textContent = layers.length.toFixed(1)+"g";
    paint();
    if (!delta || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const [x,y] = spot(Math.max(0,layers.length-1));
    const flake = el("i.crumb", { style:{left:x/3.2+"%", top:y/3.2+"%",
      backgroundImage:"url("+portrait(isRed(id)?"leaf-red":"leaf-brown")+")"} });
    bowl.append(flake);
    const frames = [{ transform:"translate(4rem,-6rem) rotate(-80deg)",opacity:0 },
      { opacity:1,offset:.28 }, { transform:"translate(-50%,-50%)",opacity:0 }];
    const motion = flake.animate(frames, { duration:230, direction:delta>0?"normal":"reverse", easing:"ease-in" });
    motion.onfinish = () => flake.remove();
  }
  return {scale,weigh};
}

export function mix(cs,{ root, done, signal }) {
  const cap = DB.equipById[cs.equip.bowl].capacity;
  const reg = regulationFor(cs), ids = mixFlavorIds(cs);
  const {scale,weigh} = measure(cs,cap);
  const ratio = el("div.ratio"), status = el("p"), current = el("b"), grams = el("output");
  const task = el("div.mix-task",[el("b","レモン "+reg.min+"g以上"),el("span",cap===12 ? "合計 12g" : "合計 12〜"+cap+"g")]);
  const confirm = el("button.primary", { text:"配合を決める", onclick() {
    cs.mixInfo = evaluateMix(cs);
    settleGrowthPhase(state,cs,"mix",cs.mixInfo,cs.mixInfo.golden==="hit");
    done();
  } });
  let selected = ids[0];
  function sync() {
    const info = evaluateMix(cs);
    status.textContent = !info.regOk ? "レモンをあと"+(reg.min-(cs.mix.lemon||0))+"g" :
      info.total<12 ? "あと"+(12-info.total)+"g以上" : info.total===cap ? "満量" : "配合OK";
    confirm.disabled = info.total<12 || info.total>cap || !info.regOk;
    for (const {id,bar,count,tile,title} of rows) {
      const g=cs.mix[id]||0;
      tile.setAttribute("aria-pressed",String(id===selected));
      bar.style.width=g/cap*100+"%";
      count.textContent=g+"g";
      if (id===selected) {
        current.textContent=title;
        grams.textContent=g+"g";
        minus.disabled=!g;
        plus.disabled=info.total>=cap;
      }
    }
  }
  function change(delta) {
    const g=(cs.mix[selected]||0)+delta;
    if (g<0 || (delta>0 && evaluateMix(cs).total>=cap)) return;
    if (g) cs.mix[selected]=g;
    else delete cs.mix[selected];
    weigh(selected,delta);
    if (delta>0) SE.mixGram(evaluateMix(cs).total/cap);
    else SE.click();
    sync();
  }
  const rows=ids.map(id=>{
    const title=DB.flavorById[id].short_name.replace(/^AH /,"");
    const count=el("output"),bar=el("i",{style:{background:tones[id]}});
    ratio.append(bar);
    const tile=el("button.ingredient",{style:{"--tone":tones[id]},"aria-label":title+"を選び1g足す", onclick() {
      selected=id;
      sync();
      if(!plus.disabled) change(1);
      else SE.click();
    }},[el("img",{src:"img/shop/packages/"+id+".webp",alt:""}),el("b",title),count]);
    return {id,title,tile,count,bar};
  });
  function adjust(delta) {
    const button=el("button.secondary",{"aria-label":delta>0?"1g足す":"1g減らす"},delta>0?"＋":"−");
    let handle,repeat;
    const stop=()=>clearTimeout(handle);
    button.onclick=e=>{ if(!repeat||!e.detail) change(delta); };
    button.onpointerdown=e=>{
      if(e.button||!e.isPrimary)return;
      button.setPointerCapture(e.pointerId);
      repeat=false;
      handle=setTimeout(function add(){
        if(button.disabled)return;
        repeat=true; change(delta);handle=setTimeout(add,110);
      },400);
    };
    button.onlostpointercapture=button.onpointerup=button.onpointercancel=stop;
    button.oncontextmenu=e=>e.preventDefault();
    signal.addEventListener("abort",stop);
    root.addEventListener("pause",stop);
    return button;
  }
  const minus=adjust(-1), plus=adjust(1);
  root.append(el("section.desk",[
    el("div.weigh",[
      el("img.weigh-worker",{src:makingUrl("hajime_craft_mix.png"),alt:"はじめ"}),
      task,scale,
    ]),
    el("div.mix-guide",[el("span","袋で1g追加　＋長押しで連続"),status]),ratio,
    el("div.leaves",rows.map(r=>r.tile)),
    el("div.adjust",[minus,el("div",[current,grams]),plus]),confirm,
  ]));
  weigh(null,0);
  sync();
}
