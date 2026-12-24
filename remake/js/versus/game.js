// 単体ページでは本編の起動・設定・セーブを経由しない。
import { DB, useManifest } from "../core/data.js";
import { enterEphemeralState, newState, state } from "../core/state.js";
import { initLayers } from "../core/ui.js";
import { initStageFit } from "../core/stage-fit.js";
import { initSideArea } from "../core/side-area.js";
import { installRotateGuard } from "../core/rotate-guard.js";
import { unlockAudio } from "../core/audio.js";
import { setActive } from "../looks/vertical.js";
import { playDuel, playDuelResult } from "../chapters/battle-versus.js";
import { showRivalBallots } from "../daily/rival-vote-show.js";
import { graphicIntro } from "../vn/intro-graphic.js";
import { FLAVORS, shortFlavor, FINAL, RIVALS, judge, stats } from "./rules.js";
import { intro, beforeVote, outro } from "./story.js";
import { chooseEquipment } from "./equipment.js";
import { runVersusCraft } from "./craft.js";

export { prepareIntro } from "./story.js";
export { flavorPackageArt } from "../daily/shop-product-art.js";

export async function init() {
  const [leaves, gear, blends, cast, manifest, broadcast] = await Promise.all(
    ["flavors", "equipment", "recipes", "characters", "manifest", "broadcast"].map(async name => {
      const base = ["manifest", "broadcast"].includes(name) ? "data/" : "../data/";
      const response = await fetch(base + name + ".json", { signal: AbortSignal.timeout?.(25000) });
      if (!response.ok) throw new Error(name);
      return response.json();
    }));
  const byId = rows => Object.fromEntries(rows.map(row => [row.id, row]));
  const flavors = leaves.flavors.filter(f => FLAVORS[f.id])
    .map(f => ({ ...f, name: shortFlavor(f.id), short_name: shortFlavor(f.id) }));
  Object.assign(DB, { flavors, flavorById: byId(flavors), equipment: gear.equipment,
    equipById: byId(gear.equipment), recipes: blends.recipes, characters: byId(cast), broadcast });
  useManifest(manifest);
  enterEphemeralState(newState());
  for (const rival of [...RIVALS, FINAL]) state.met[rival.id] = true;
  const stage = document.getElementById("stage");
  initStageFit(stage);
  initSideArea({ stage, standalone: true, readSettings: false });
  installRotateGuard();
  initLayers();
  await setActive(true);
}

export async function fight(rival, progress, retry, sound) {
  unlockAudio({ warm: false });
  const first = progress.xp === 0;
  const learning = !progress.defeated.length;
  state.flavors = [...progress.flavors];
  state.flavorStock = Object.fromEntries(state.flavors.map(id => [id, 12]));
  if (!retry) await intro(rival, { first, hasWeakness: state.flavors.includes(rival.weakness) });
  await playDuel(rival.id);
  const equipment = await chooseEquipment(rival, first, sound);
  const craft = await runVersusCraft({
    equipment,
    flavorIds: state.flavors, stats: stats(progress.xp), first: learning, retry: learning && !first,
    effectiveIds: rival.judges.map(guest => guest.flavor).filter(Boolean),
  });
  const votes = judge(rival, progress, craft);
  const runoff = votes.playerVotes === votes.rivalVotes;
  const won = runoff ? Math.random() < .5 : votes.playerVotes > votes.rivalVotes;
  return { ...votes, mix: craft.mix, burnt: craft.burnt, won, runoff };
}

export async function announce(rival, match, first) {
  const isCurrent = () => true; // 単体ページには対戦を中断するロード・章移動がない。
  const final = rival.id === FINAL.id;
  if (first) await beforeVote(rival);
  await showRivalBallots(rival.id, match, {
    bg: rival.bg, isCurrent, autoAdvanceMs: 2350,
    panel: final ? { noun: "店主", portrait: id => graphicIntro(id, "vertical-poster").portrait } : null,
  });
  if (match.runoff) await playDuelResult(rival.id, { result: match.won ? "win" : "lose", runoff: true }, isCurrent);
  await outro(rival, { won: match.won, first });
}
