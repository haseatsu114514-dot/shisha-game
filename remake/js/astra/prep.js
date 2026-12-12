import { state } from "../core/state.js";
import { el } from "../core/util.js";
import { DB } from "../core/data.js";
import { SE } from "../core/audio.js";
import { drawFeel } from "../craft/draw-feel.js";
import { coalCount, availableCoalLayouts } from "../craft/coals.js";
import { STOVE_ZOOM_SPOTS } from "../craft/heat_view.js";

const art = name => "img/ui/making/" + name + ".webp";
const hint = (a,b) => el("div.prompt", [el("h2",a),el("span",b)]);
const ok = (text,onclick) => el("button.primary",{text,onclick});
const picture = src => el("img", {src, alt:""});
const instrument = (...children) => el("div.workbench", children);
const worker = (name, pose) => el("img."+name, { src:pose, alt:"はじめ" });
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
    instrument(worker("shopkeeper","img/sprites/characters/hajime/chr_hajime_smile.webp"),
      el("img.stand",{src:art("tournament_stand"),alt:""}), el("div.selected-kit",kit)),display,buttons,ok("この道具で水入れへ",done));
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
    instrument(worker("packing","img/sprites/characters/hajime/chr_hajime_serious.webp"), el("div.filled-bowl",bowl)), feel, buttons, ok("この詰め方で進む",done));
}

export function place(cs,{ root, done }) {
  const coals = el("div.plan"), note = el("p");
  const stove = picture("img/ui/vertical-craft/ui-stove-zoom.webp");
  const layouts = availableCoalLayouts(state.flags);
  const redraw = () => {
    cs.coalTypes = Array(coalCount(cs)).fill(cs.equip.charcoal);
    const points = STOVE_ZOOM_SPOTS[cs.coalTypes.length];
    coals.replaceChildren(stove, ...cs.coalTypes.map((type,i) => {
      const img = picture(art(type === "flat_charcoal" ? "heat_flat_cold":"heat_cube_cold"));
      const [x,y] = points[i];
      img.style.left = x*100+"%";
      img.style.top = y*100+"%";
      return img;
    }));
    note.textContent = cs.place === "four" ? "煙が増える。焦げに注意。" : "火力を抑え、焦げにくく。";
  };
  const shape = choices([["フラット炭","穏やかな火力"],["キューブ炭","強火で長持ち"]],i => {
    cs.equip.charcoal = i ? "cube_charcoal" : "flat_charcoal"; redraw();
  });
  const number = choices(layouts.map(id => [id === "four" ? "4個":"3個"]),i => { cs.place = layouts[i]; redraw(); });
  desk(root,hint("火力を組み立てる","炭の形と個数を選ぶ。"),instrument(worker("firekeeper","img/ui/vertical-craft/craft-coal-hajime.webp"), coals), note,shape,number,ok("炭焼きへ",done));
}
