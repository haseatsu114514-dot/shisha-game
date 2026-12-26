// 採点しない短い走行。速度、スタミナ、輪の判定、超加速は本番のモデルで処理する。
// 操作の直前で時計を止めるので、説明を読む間に合図や競り合いが終わらない。
import { canCounter, countering, createRace, DUEL_LENGTH, step, call } from "./model.js";

export function createTraining() {
  const race = createRace(0, 1);
  race.nextDuel = Infinity;
  race.stamina = 75;
  let phase = "voice";
  let until = 0;
  function canCall() {
    return (phase === "voice" || (phase === "duel" && race.held && race.boosting)) && race.t >= race.cue.at;
  }
  function speak() {
    if (!canCall()) return;
    call(race);
    race.cue = null;
    if (phase === "voice") {
      phase = "whip";
      until = race.t + 0.85;
    } else {
      phase = "burst";
      until = race.t + 1.3;
    }
  }
  function advance(dt) {
    if (phase === "done" || canCall()) return false;
    if (phase === "whip" && !race.held && race.t >= until) return false;
    if (phase === "release") {
      if (race.held) return false;
      // 競り相手を固定し、ズームしてから２度目の輪を出す。
      phase = "duel";
      race.duel = { id: "kamal", start: race.t, end: race.t + DUEL_LENGTH };
      race.cue = { at: race.t + 1.75, lead: 1.1 };
      race.events.push("duel");
    }
    if (phase === "duel" && !race.held && race.t >= race.cue.at - race.cue.lead) return false;
    // 輪が重なった後でムチを離しても、押し直すための１フレームで判定を過ぎない。
    if (phase === "duel" && race.t >= race.cue.at) race.cue.at = race.t;
    step(race, dt);
    if (phase === "whip" && race.whipTime >= 0.8) phase = "release";
    if (phase === "burst" && race.t >= until) phase = "done";
    return true;
  }
  function instruction(keyboard) {
    if (phase === "voice") {
      if (!canCall()) return "赤い１番の背中に出る輪を見よう";
      return keyboard ? "輪が重なった！ Space キーで声掛け" : "今だ！ 左の「声掛け」を１回押そう";
    }
    if (phase === "whip") {
      if (race.held) return "そのまま押し続けよう";
      return keyboard ? "Xキーを長押しして加速しよう" : "右の「ムチ」を長押しして加速しよう";
    }
    if (phase === "release") return keyboard ? "Xキーを離そう" : "「ムチ」を離してスタミナを温存しよう";
    if (phase === "burst") return "超加速、成功！";
    if (canCall()) return keyboard ? "Xキーを押したまま Space で声掛け！" : "押したまま、左の「声掛け」を押そう！";
    if (countering(race)) return "応戦成功！ そのまま輪を見よう";
    if (race.held) return "そのまま輪が重なるのを待とう";
    if (!canCounter(race)) return keyboard ? "もう一度Xキーを長押ししよう" : "もう一度「ムチ」を長押ししよう";
    return keyboard ? "Xキーを長押しして応戦しよう" : "金色の「ムチ」を長押しして応戦しよう";
  }
  return {
    instruction,
    race,
    advance,
    speak,
    canCall,
    get phase() {
      return phase;
    },
    get canWhip() {
      return ["whip", "release", "duel"].includes(phase);
    },
  };
}
