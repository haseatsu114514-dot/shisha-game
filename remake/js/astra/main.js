// 試遊専用。ゲームの起動・保存・既存の作業台には接続しない。
import { el } from "../core/util.js";
import { DB, useManifest } from "../core/data.js";
import { newGame, state } from "../core/state.js";
import { playBgm } from "../core/audio.js";
import { COAL_UNLOCK } from "../craft/coals.js";
import { ATTACK_UNLOCK } from "../craft/attack-training.js";
import { newSession } from "../craft/session.js";
import { CRAFT_STEPS } from "../craft/practice.js";
import { finalize } from "../craft/score.js";
import { drawFeel } from "../craft/draw-feel.js";
import { steamFocusNote } from "../craft/conditions.js";
import { improvementOf } from "../craft/advice.js";
import { cumulativeRankScore, cumulativeRankFloors } from "../craft/cumulative-rank.js";
import { craftRankProgress } from "../craft/rank-hud.js";
import { usesFoil } from "../craft/holes_logic.js";
import { mount, sound, initAudio, soundSwitch, installPause, modal, closeModal, dial } from "./stage.js";
import { makeRank } from "./rank.js";
import { water } from "./water.js";
import { setup, pack, place } from "./prep.js";
import { mix } from "./mix.js";
import { timer } from "./timer.js";
import { holes, heat } from "./precision.js";
import { steam } from "./steam.js";
import { pull, care } from "./pull.js";

const steps = [
  ["water", "水入れ", water], ["mix", "配合", mix], ["pack", "パッキング", pack],
  ["holes", "穴あけ", holes], ["place", "炭の配置", place], ["heat", "炭焼き", heat],
  ["timer", "蒸らし時間", timer], ["steam", "蒸らし", steam], ["pull", "吸い出し", pull],
  ["care1", "調整・一回目", care, 1], ["care2", "調整・二回目", care, 2],
];
let cs, index, standing;

// 章の会話・連絡先・ギャラリーは読まない。データ自体は本編と共通。
export async function boot() {
  const [flavors, equipment, recipes, ng, manifest] = await Promise.all(
    ["flavors", "equipment", "recipes", "ng_mixes", "manifest"].map(async name => {
      const response = await fetch(name === "manifest" ? "data/manifest.json" : `../data/${name}.json`);
      if (!response.ok) throw new Error(name);
      return response.json();
    }));
  const byId = rows => Object.fromEntries(rows.map(row => [row.id, row]));
  Object.assign(DB, { flavors: flavors.flavors.filter(f => (f.leaf || "blond") === "blond"),
    flavorById: byId(flavors.flavors), equipment: equipment.equipment, equipById: byId(equipment.equipment),
    recipes: recipes.recipes, ngMixes: ng.ng_mixes });
  useManifest(manifest);
  initAudio();
  installPause(pause);
  title();
}

function title() {
  standing?.dispose();
  standing = null;
  const { root } = mount("title");
  const sparks = el("div.sparks", { "aria-hidden": "true" },
    Array.from({ length: 22 }, (_, i) => el("i", { style: {
      left: (i * 43 % 97) + "%", top: (29 + i * 37 % 56) + "%", animationDelay: -i * .71 + "s",
    } })));
  const actions = document.querySelector("#cover").content.cloneNode(true);
  actions.querySelector("button").onclick = () => {
    sound("ok"); playBgm("tonari"); start();
  };
  root.append(actions, sparks, soundSwitch());
  root.querySelector(".lounge").after(dial());
}

function start() {
  standing?.dispose();
  newGame(null);
  state.slot = 1;
  for (const flag of [...Object.values(COAL_UNLOCK), ATTACK_UNLOCK]) state.flags[flag] = true;
  state.flavors = ["lemon", "mint", "double_apple", "blueberry"];
  state.flavorStock = Object.fromEntries(state.flavors.map(id => [id, 50]));
  cs = newSession("rehearsal");
  cs.preview = true;
  cs.rankSteps = CRAFT_STEPS.map(([id]) => id);
  cs.rankBoardNodes = new Set(state.growth?.nodes || []).size;
  standing = makeRank(cs);
  index = -1;
  showStep(["setup", "機材選び", setup]);
}

function showStep([id, label, play, round]) {
  if (id === "holes" && !usesFoil(cs)) label = "通気の調整";
  const position = index + 2;
  const head = el("header.track", [
    standing.node,
    el("h1", [el("span.counter", "STEP  "+String(position).padStart(2,"0")+"  /  "+(steps.length+1)),label]),
    el("button.pause", { "aria-label":"一時停止", onclick:pause }, [el("i"), el("i")]),
    el("div.waypoints", Array.from({length:steps.length + 1}, (_, i) => el(i < index+1 ? "i.past" : i === index+1 ? "i.now" : "i"))),
  ]);
  const ui = mount(id, head);
  ui.updateRank = standing.update;
  ui.updateRank();
  ui.done = () => {
    if (ui.signal.aborted) return;
    ui.updateRank();
    const advance = () => {
      if (cs.failed || ++index === steps.length) result();
      else showStep(steps[index]);
    };
    const feedback = summary(id);
    if (feedback && !cs.failed && index < steps.length - 1) {
      sound(feedback[0] >= 90 ? "good" : "ok");
      // 残ったキーや指のリリースで、次の工程を操作させない。
      const { root } = mount("feedback");
      const pose = {
        mix:"hajime_craft_pack", holes:"hajime_craft_holes_contact", heat:"hajime_craft_heat",
        steam:"hajime_craft_pull_rest", pull:"hajime_craft_pull_rest", care1:"hajime_craft_heat",
      }[id];
      const rank = craftRankProgress(cumulativeRankScore(cs, DB.flavorById), cumulativeRankFloors(cs));
      const image = el("img", { src:"img/ui/making/"+pose+".webp", alt:"" });
      root.append(el("div.afterglow", [dial(),image]),
        el("div.receipt", [
          el("div.filigree",[el("span",label+"　完了")]),
          el("strong", [String(Math.round(feedback[0])), el("sub"," / 100")]),
          el("p", feedback[1]),
          el("div.standing", ["累積ランク", el("b", rank.grade), el("i", { style:{"--progress":rank.progress*100+"%"} })]),
          el("button.primary", { text:steps[index+1][1]+"へ", onclick:advance }),
        ]));
    } else {
      sound("ok");
      advance();
    }
  };
  play(cs, ui, round);
}

function summary(id) {
  switch (id) {
    case "mix": return [cs.mixInfo.score, [
      cs.mixInfo.recipe?.name, ...cs.mixInfo.notes, cs.mixInfo.golden === "near" && "黄金比まであと少し",
    ].filter(Boolean).join("　") || "配合を決めた。次は葉を詰めよう。"];
    case "holes": return cs.holes.skipped ? null : [cs.holes.score, `${cs.holes.total}穴　・　吸い感は「${drawFeel(cs)}」`];
    case "heat": return [cs.heat.score, `取り頃で回収　${cs.heat.just} / ${cs.heat.picks.length}個`];
    case "steam": return [cs.steam.score, steamFocusNote(cs).line];
    case "care1": return [cs.care.score, cs.care.inZone ? "適温を保てた。最後の調整でも葉をいたわろう。" :
      cs.care.over ? "少し熱い。次は炭を減らしてみよう。" : "煙が軽い。次は炭を増やしてみよう。"];
    case "pull": return [cs.pull.score, `${cs.pull.pulls}口で提供。時間が経ったら、炭と温度を確かめよう。`];
  }
}

function pause() {
  const leave = el("button.secondary", "タイトルへ戻る");
  leave.onclick = () => {
    leave.textContent = "この一台を破棄して戻る";
    leave.onclick = () => { closeModal(); title(); };
  };
  modal("一時停止", soundSwitch(), el("p", [
    DB.equipById[cs.equip.bowl].name, "　", DB.equipById[cs.equip.hms].name,
    el("br"), ...Object.entries(cs.mix).filter(([,g]) => g).map(([id,g]) => `${DB.flavorById[id].short_name} ${g}g　`),
  ]), el("p", index > 0 ? `ここまでのランク　${craftRankProgress(cumulativeRankScore(cs, DB.flavorById), cumulativeRankFloors(cs)).grade}` : "レモンを2g以上使い、一台を仕上げよう。"),
  el("button.primary", { text:"続ける", onclick:closeModal }), leave);
}

function result() {
  finalize(cs);
  const { root } = mount("result");
  const stats = el("div.scores");
  function display(rows) {
    stats.replaceChildren(...rows.filter(([,v]) => Number.isFinite(v)).map(([name, v]) =>
      el("div", [name, el("i", {style:{"--score":v+"%"}}), el("b",String(Math.round(v)))])));
  }
  const work = [["水入れ",cs.waterResult.score], ["配合",cs.mixInfo.score], ["穴あけ",cs.holes.skipped ? null : cs.holes.score], ["炭焼き",cs.heat.score],
    ["蒸らし",cs.steam.score], ["吸い出し",cs.pull.score], ["調整 1",cs.careHistory[0]?.score], ["調整 2",cs.careHistory[1]?.score]];
  const taste = Object.entries({香り:"aroma",味の濃さ:"taste",煙:"smoke",持ち:"duration",安定性:"heatStability",焦げやすさ:"burnRisk",完成度:"craftQuality"}).map(([k,v]) => [k,cs.stats[v]]);
  const tabs = [work, taste].map((rows,i) => el("button", { text:i ? "一台の特性" : "工程の評価", onclick() {
    tabs.forEach((tab,j) => tab.setAttribute("aria-pressed", String(j===i)));
    display(rows);
  } }));
  tabs[0].click();
  root.append(el("section.finish", [
    el("img", { src:`img/sprites/characters/hajime/chr_hajime_${cs.failed?"sad":"smile"}.webp`,alt:"はじめ" }),
    el("div", [el("small", {cold:"冷え切った", burnt:"焦げた", leaf:"葉が尽きた"}[cs.failed] || "一台、完成。"), el("img.grade", { src:`img/ui/craft-rank/rank-${cs.rank}.webp`,alt:`ランク ${cs.rank}` }),
      el("b", `総合　${cs.total.toFixed(1)}`)]),
  ]), el("section.review", [
    el("nav", tabs), stats, el("p", improvementOf(cs)), el("button.primary", { text:"もう一台作る", onclick:start }),
    el("button.return", { text:"タイトルへ", onclick:title }),
  ]));
  if (!cs.failed) sound("good");
}
