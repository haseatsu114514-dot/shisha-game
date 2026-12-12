import { state } from "../core/state.js";
import { settleGrowthPhase } from "../core/growth-effects.js";
import { el } from "../core/util.js";
import { DB } from "../core/data.js";
import { SE, startFaucet } from "../core/audio.js";
import { WATER, changeWater, evaluateWater, waterComfort } from "../craft/water.js";
import { drawFeel } from "../craft/draw-feel.js";
import { mixFlavorIds, evaluateMix, regulationFor } from "../craft/steps.js";
import { coalCount, availableCoalLayouts } from "../craft/coals.js";
import { normalizeSteamSeconds, clockTime, steamDodgeSeconds, MAX_STEAM_SECONDS } from "../craft/steam-time.js";
import { steamTemperatureRange, temperatureAfterSteam, temperatureBands } from "../craft/conditions.js";
import { hasStartupShortfall } from "../craft/pull.js";
import { dial } from "./stage.js";

const art = name => "img/ui/making/" + name + ".webp";
const hint = (a,b) => el("div.prompt", [el("h2",a),el("span",b)]);
const ok = (text,onclick) => el("button.primary",{text,onclick});
const picture = src => el("img", {src, alt:""});
const instrument = (...children) => el("div.instrument", [dial(), ...children]);
const desk = (root, ...children) => root.append(el("section.desk",children));

function choices(rows, onPick, initial = 0) {
  const buttons = rows.map(([label, note], i) => el("button", { onclick:() => {
    SE.click(); choose(i);
  } }, [el("b",label), note && el("small",note)]));
  function choose(i) {
    buttons.forEach((b,j) => b.setAttribute("aria-pressed", String(i === j)));
    onPick(i);
  }
  choose(initial);
  return el("div.selectors",buttons);
}

export function setup(cs, { root, done }) {
  // 試遊用に相性の良い組み合わせを貸し出す。容量・熱伝達は機材IDから引く。
  const sets = [
    ["hagal_80beat", "tanukish_lid", "保温", "熱が逃げにくい。均一に温めよう。"],
    ["suyaki_hagal", "amaburst_hms", "直熱", "火力が強い。焦げに注意。"],
    ["silicone_bowl", "lotos_hagal", "直のせ", "穴あけの代わりに、蓋の通気を調整。"],
  ];
  const kit = picture(), display = el("div.kit-label");
  const buttons = choices(sets.map(([id,,label]) => [label, DB.equipById[id].capacity+"g"]), i => {
    const [bowl,hms,,note] = sets[i];
    Object.assign(cs.equip,{bowl,hms});
    cs.foilOptIn = false;
    kit.src = art(hms+"_set");
    display.replaceChildren(el("b",DB.equipById[bowl].name), el("span"," × "+DB.equipById[hms].name),el("p",note));
  });
  desk(root, hint("今夜の道具を選ぶ","ハガルとHMDの組み合わせで熱の入り方が変わる。"),
    instrument(kit),display,buttons,ok("この道具で水入れへ",done));
}

export function water(cs, { root, frame, signal, now, done }) {
  let q = 0, lost = 0, flow = null, held, last, shut, source;
  const waterY = x => 755 - x * 546;
  const jar = el("div.jar");
  // 既存ボトルの内径と口の高さ。水面、目標線、流れは同一の座標系。
  jar.innerHTML = `<svg viewBox="0 0 540 800" aria-hidden="true">
    <defs>
      <clipPath id="glass"><path d="M185 209 Q197 267 130 340 Q83 394 83 470 C83 610 73 593 21 655 Q11 720 63 755 H477 Q529 720 519 655 C467 593 457 610 457 470 Q457 394 410 340 Q343 267 355 209Z"/></clipPath>
      <linearGradient id="aqua" x2="0" y2="1"><stop stop-color="#9bfffc"/><stop offset=".16" stop-color="#35d6e7"/><stop offset="1" stop-color="#1567ac"/></linearGradient>
    </defs>
    <g clip-path="url(#glass)"><path class="level" stroke="#d6fffa" stroke-width="5" fill="url(#aqua)"/>
      <path class="stream" d="M270 209V550" stroke="#b2f6fc" stroke-width="17" opacity=".55"/></g>
    <path class="stream" d="M270 -96V40" stroke="#a1ebff" stroke-width="13"/>
    <image href="img/ui/vertical-craft/ui-bottle-open.webp" width="540" height="800"/>
    <path d="M55 ${waterY(WATER.low)}h430 M55 ${waterY(WATER.high)}h430" stroke="#ffe19c" stroke-dasharray="16 8" stroke-width="5"/>
    </svg>`;
  const level = jar.querySelector(".level");
  const reading = el("b"), marker = el("i"), points = el("output");
  const meter = el("div.water-meter", [el("b","重い"),el("b","普通"),el("b","軽い"),marker]);
  const report = el("div.water-report",[el("div",["吸い感　",reading]),el("div",["手際　",points])]);
  function paint(t) {
    const y = waterY(q), wave = flow ? Math.sin(t * 18) * 12 : 0;
    level.setAttribute("d", `M0 ${y}q135 ${wave} 270 0t270 0V800H0Z`);
    marker.style.bottom = Math.max(0,Math.min(100,100*(q-WATER.low)/(WATER.high-WATER.low)))+"%";
    const band = waterComfort(q).band;
    const info = evaluateWater(q,t,lost);
    reading.textContent = band === "ideal" ? info.drawFeel : band === "deep" ? "多すぎ" : "少なめ";
    reading.classList.toggle("in-zone", band === "ideal");
    points.textContent = info.score + " 点";
  }
  function flowTo(t) {
    const dt = Math.max(0,t-last);
    const next = changeWater(q,flow,dt,held);
    lost += flow === "drain" ? q-next : Math.max(0,WATER.pour*dt - (1-q));
    q = next; last = t; held += dt;
    paint(t);
  }
  function stop() {
    if (!flow) return;
    flowTo(now());
    flow = null; shut?.(); shut = null;
    delete jar.dataset.flow;
    paint(now());
  }
  function valve(direction, title) {
    const button = el("button.secondary",title);
    function hold(key) {
      if (flow) return;
      held = 0; last = now(); source = key;
      jar.dataset.flow = flow = direction;
      if (flow === "pour") shut = startFaucet();
      else SE.pour();
    }
    button.onpointerdown = e => {
      if (e.button !== 0) return;
      button.setPointerCapture(e.pointerId); hold(e.pointerId);
    };
    button.onlostpointercapture = e => { if (source === e.pointerId) stop(); };
    button.onkeydown = e => { if (["Space","Enter"].includes(e.code) && !e.repeat) hold(e.code); };
    button.onkeyup = e => { if (source === e.code) stop(); };
    button.onblur = stop;
    button.oncontextmenu = e => e.preventDefault();
    return button;
  }
  root.addEventListener("pause",stop);
  window.addEventListener("blur",stop,{signal});
  signal.addEventListener("abort",stop);
  desk(root,hint("金の線の間で止める","長押しで注ぐ。こぼす量と時間で手際が決まる。"),
    instrument(jar,meter), report,
    el("div.valves",[valve("drain","こぼす"),valve("pour","注ぐ")]),
    ok("水量を決める",() => {
      stop(); cs.water = q; cs.waterResult = evaluateWater(q,now(),lost); done();
    }));
  paint(0);
  frame((dt,t) => {
    if (flow) flowTo(t);
    else if (Math.floor(t) !== Math.floor(t-dt)) paint(t);
  });
}

const tones = { lemon:"#ffd861", mint:"#7de1bb", double_apple:"#ff826b", blueberry:"#b197ff" };
export function mix(cs,{ root, done, signal }) {
  const cap = DB.equipById[cs.equip.bowl].capacity;
  const reg = regulationFor(cs);
  const ids = mixFlavorIds(cs);
  const fill = el("div.ratio"), weight = el("b"), details = el("p");
  const confirm = ok("配合を決める",() => {
    cs.mixInfo = evaluateMix(cs);
    settleGrowthPhase(state,cs,"mix",cs.mixInfo,cs.mixInfo.golden === "hit");
    done();
  });
  function redraw() {
    const info = evaluateMix(cs);
    weight.textContent = info.total;
    details.textContent = !info.regOk ? "レモンを"+reg.min+"g以上入れよう" :
      info.total < 12 ? "あと"+(12-info.total)+"g以上入れよう" : "この配合で進めます";
    confirm.disabled = info.total < 12 || info.total > cap || !info.regOk;
    for (const { id, count, minus, plus, bar, row } of rows) {
      const g = cs.mix[id] || 0;
      minus.disabled = !g; plus.disabled = info.total >= cap;
      count.textContent = g+"g"; bar.style.width = g/cap*100+"%";
      row.classList.toggle("added",g>0);
    }
  }
  const rows = ids.map(id => {
    const title = DB.flavorById[id].short_name.replace(/^AH /,"");
    const count = el("output");
    const bar = el("i",{style:{background:tones[id]}});
    fill.append(bar);
    function adjust(delta) {
      const button = el("button",{"aria-label":title+(delta>0?"を1g足す":"を1g減らす")},delta>0?"＋":"−");
      let handle, repeat;
      const stop = () => clearTimeout(handle);
      function change() {
        if (button.disabled) return;
        const g = (cs.mix[id]||0)+delta;
        if (g) cs.mix[id] = g;
        else delete cs.mix[id];
        redraw();
        if (delta > 0) SE.mixGram(Number(weight.textContent)/cap);
        else SE.click();
      }
      button.onclick = e => { if (!repeat || !e.detail) change(); };
      button.onpointerdown = e => {
        if (e.button || !e.isPrimary) return;
        button.setPointerCapture(e.pointerId);
        repeat = false;
        handle = setTimeout(function add() {
          if (button.disabled) return;
          repeat = true; change(); handle = setTimeout(add,105);
        },400);
      };
      button.onlostpointercapture = button.onpointerup = button.onpointercancel = stop;
      button.oncontextmenu = e => e.preventDefault();
      signal.addEventListener("abort",stop);
      root.addEventListener("pause",stop);
      return button;
    }
    const minus = adjust(-1), plus = adjust(1);
    const row = el("div.ingredient",{style:{"--tone":tones[id]}},[
      picture("img/shop/packages/"+id+".webp"),el("b",title),minus,count,plus]);
    return {id, count, minus, plus, bar, row};
  });
  desk(root, el("div.blender",[picture(art("hajime_craft_mix")),el("div",[
    el("small","課題　レモン "+reg.min+"g以上"),el("p","合計 12〜"+cap+"g"),el("div",[weight," g"])] )]),
    fill,el("div.leaves",rows.map(r=>r.row)),details,confirm);
  redraw();
}

export function pack(cs,{ root, done }) {
  const bowl = picture(), feel = el("div.kit-label");
  const modes = [
    ["ふんわり","fluffy","airy","温まりやすいが、葉も傷みやすい。"],
    ["ノーマル","normal","normal","熱の入り方と葉の持ちが標準。"],
    ["デンスパック","firm","firm","温まりにくいが、葉が長持ち。"],
  ];
  const family = DB.equipById[cs.equip.bowl].family;
  const buttons = choices(modes.map(([label]) => [label]), i => {
    const [,value,type,note] = modes[i];
    cs.pack = value;
    const prefix = {straight:"clay_", phunnel:"phunnel_"}[family] || "";
    bowl.src = art("bowl_packed_"+prefix+type);
    feel.replaceChildren(el("b","吸い感　"+drawFeel(cs)), el("p",note));
  },1);
  desk(root,hint("空気の通り道を作る", `水入れ ${cs.waterResult.score}点　・　葉の量 ${cs.mixInfo.total}g`),
    instrument(bowl), feel, buttons, ok("この詰め方で進む",done));
}

export function place(cs,{ root, done }) {
  const coals = el("div.plan"), note = el("p");
  const layouts = availableCoalLayouts(state.flags);
  const redraw = () => {
    cs.coalTypes = Array(coalCount(cs)).fill(cs.equip.charcoal);
    coals.replaceChildren(...cs.coalTypes.map((type,i) => {
      const img = picture(art(type === "flat_charcoal" ? "coal_flat_just":"coal_just"));
      img.style.setProperty("--angle",360*i/cs.coalTypes.length+"deg");
      return img;
    }));
    note.textContent = cs.place === "four" ? "煙が増える。焦げに注意。" : "火力を抑え、焦げにくく。";
  };
  const shape = choices([["フラット炭","穏やかな火力"],["キューブ炭","強火で長持ち"]],i => {
    cs.equip.charcoal = i ? "cube_charcoal" : "flat_charcoal"; redraw();
  });
  const number = choices(layouts.map(id => [id === "four" ? "4個":"3個"]),i => { cs.place = layouts[i]; redraw(); });
  desk(root,hint("火力を組み立てる","炭の形と個数を選ぶ。"),instrument(coals), note,shape,number,ok("炭焼きへ",done));
}

export function timer(cs,{ root, done }) {
  let seconds = 300;
  const display = el("output"), pointer = el("i.hand"), forecast = el("b"), warning = el("p");
  const slider = el("input",{type:"range",min:10,max:MAX_STEAM_SECONDS,step:10,"aria-label":"蒸らし時間（秒）"});
  const bands = temperatureBands(cs);
  const zone = n => n < bands.ideal[0] ? "低め" : n > bands.ideal[1] ? "高め" : "適温";
  function set(value) {
    seconds = Math.max(10,normalizeSteamSeconds(value));
    slider.value = seconds;
    display.textContent = clockTime(seconds);
    pointer.style.rotate = seconds / MAX_STEAM_SECONDS * 360 + "deg";
    const { low, high } = steamTemperatureRange(cs,seconds);
    forecast.textContent = "予測　"+zone(low)+(zone(low) === zone(high) ? "" : " 〜 "+zone(high));
    const selected = {...cs, steamSeconds:seconds};
    warning.textContent = hasStartupShortfall(selected,temperatureAfterSteam(selected,seconds,cs.steamPrediction))
      ? "短すぎて適温に届きにくい" : seconds>480 ? "長く蒸らすと焦げやすい" : "雑念を避ける時間　約"+Math.round(steamDodgeSeconds(cs,seconds))+"秒";
  }
  slider.oninput = () => set(+slider.value);
  const bump = (label,d) => el("button.secondary",{text:label,onclick() { SE.click(); set(seconds+d); }});
  desk(root,hint("熱を入れる時間を決める", (cs.environment.rainy?"雨":"晴れ")+"　"+cs.environment.ambientC+"℃　・　最長10分"),
    instrument(el("div.watch",[pointer,display])),el("div.kit-label",[forecast,warning]),
    slider,el("div.increments",[bump("−1分",-60),bump("−10秒",-10),bump("＋10秒",10),bump("＋1分",60)]),
    ok("蒸らしへ",() => { cs.steamSeconds = seconds; cs.steamMin = seconds / 60; done(); }));
  set(seconds);
}
