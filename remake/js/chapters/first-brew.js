// 最初の提供先は、私服のみんと（まだ名前を知らない「お姉さん」）。
// 名前の開示と既存の接客選択は保ち、注文・実際の配合・感想をつなぐ。
import { DB } from "../core/data.js";
import { state, save } from "../core/state.js";
import { play } from "../vn/engine.js";
import { newSession, openBench } from "../craft/session.js";
import { stepMix } from "../craft/steps.js";
import { mixExpression } from "../craft/flavor-profile.js";
import { layers, retire } from "../core/ui.js";
import { runCare } from "../craft/care.js";

export const FIRST_BREW_FLAVORS = Object.freeze(["lemon", "orange", "mint"]);
const TONARI = "res://assets/backgrounds/bg_tonari_inside.png";

export function configureFirstBrew(cs) {
  cs.eventTitle = "お姉さんへの一台";
  cs.eventNote = "サッパリ系・吸い感は軽め";
  cs.orderDraw = "軽い";
  cs.orderFlavorIds = [...FIRST_BREW_FLAVORS];
  cs.orderHint = "この3つはどれもサッパリ系の注文に合う\n単体でも混ぜても合計12gだ\nAHはメーカーの略だ\n左下で特徴を読める\n葉を入れると右に温度計が出る\n緑は適温 虹は最適だ\n熱の調整はあとだ"; // 改行は説明の段の区切り
  cs.lessonHelp = { mix: { brief: "＋で1g 長押しで続けて追加 合計12gにする", detail: `スミ「${cs.orderHint}」` } };
  return cs;
}

export function firstBrewResponse(mix = {}) {
  const lemon = Number(mix.lemon) || 0, orange = Number(mix.orange) || 0, mint = Number(mix.mint) || 0;
  if (mint >= lemon + orange) return "mint";
  if (lemon > 0 && lemon === orange && mint === 0) return "lemon_orange";
  return lemon >= orange ? mint > 0 ? "lemon_mint" : "lemon" : mint > 0 ? "orange_mint" : "orange";
}

export function rememberFirstBrew(progress, cs, guided = true) {
  const pull = cs.pull;
  // 補助制作・旧セーブ・未完了からは推測しない。品質点や丸めた表示値ではなく、提供時の味の実測モデルを見る。
  let finish = null;
  if (guided && cs.pullDone && !cs.failed && !pull?.failed && Number.isFinite(pull?.temp)) {
    const expression = mixExpression(cs, pull.temp);
    finish = expression.zone === "cold" && expression.aromaScale === 0 ? "dry"
      : pull.inZone ? "balanced" : pull.under ? "cool" : pull.over ? "hot" : null;
  }
  progress.firstBrew = { mix: { ...cs.mix }, guided, finish };
  // 必修の一台だけを保存。LOAD後も同じ配合・炭の焼け具合・葉・温度から一度だけ調整する。
  // 旧セーブと繰り返しレッスンには新しい操作を後付けしない。
  if (guided && cs.onboarding && cs.mode === "tutorial" && cs.pullDone && !cs.failed) {
    progress.firstBrew.careSession = JSON.parse(JSON.stringify(cs));
  }
  save();
}

export async function firstBrewOrder(progress) {
  if (progress.oneesanDone || progress.firstOrderDone) return true;
  const owner = state, original = DB.dialogues.ch1_tutorial_oneesan;
  if (!original?.lines) return false;
  const orderAt = original.lines.findIndex(l => l.speaker === "oneesan" && l.text?.startsWith("じゃあ"));
  if (orderAt < 0) throw new Error("First customer order is missing");
  const scene = DB.dialogues.remake_first_brew_order;
  if (!scene?.lines) return false;
  const result = await play({ ...scene, lines: [...original.lines.slice(0, orderAt), ...scene.lines] }, { bg: TONARI });
  if (result?.cancelled || state !== owner) return false;
  progress.firstOrderDone = true;
  save();
  return true;
}

async function serveInitialFirstBrew(progress) {
  const owner = state;
  // 操作レッスンを省いた人も、好みに応える配合は自分で決める。
  // 配合を保存してから、スミさんと仕上げる場面へ進む。
  if (!progress.firstBrew) {
    const cs = configureFirstBrew(newSession("tutorial"));
    openBench(cs, { steps: [["mix", "配合"]] });
    await stepMix(cs);
    if (state !== owner) return false;
    rememberFirstBrew(progress, cs, false);
  }
  retire(layers.screen.querySelector(":scope > .bench"));
  if (!progress.firstBrew.guided && !progress.firstBrewFinishRead) {
    const result = await play("remake_first_brew_assisted", { bg: TONARI });
    if (result?.cancelled || state !== owner) return false;
    progress.firstBrewFinishRead = true;
    save();
  }
  const original = DB.dialogues.ch1_tutorial_oneesan;
  if (!original?.lines) return false;
  if (progress.firstBrew.guided && progress.firstBrew.finish === "dry") {
    const dry = DB.dialogues.ch1_tutorial_oneesan_dry;
    if (!dry?.lines) return false;
    // 接客選択の記録と既存の固定報酬キューは従来と同じ。煙を吸うCG・配合ごとの味・褒められた感想は出さない。
    const cues = original.lines.filter(line => line.type === "apply");
    const result = await play({ ...original, lines: [...dry.lines, ...cues], branches: dry.branches }, { bg: TONARI });
    return !result?.cancelled && state === owner;
  }
  const serveAt = original.lines.findIndex(l => l.type === "show_cg" && l.cg_id === "cg_oneesan_first_smoke");
  if (serveAt < 0) throw new Error("First customer serving scene is missing");
  const lines = original.lines.slice(serveAt);
  const responses = DB.dialogues.remake_first_brew_response?.branches || {};
  const reaction = responses[firstBrewResponse(progress.firstBrew.mix)] || [];
  const finish = progress.firstBrew.guided && responses[`finish_${progress.firstBrew.finish}`];
  const praiseAt = lines.findIndex(line => line.speaker === "oneesan");
  if (finish?.length && praiseAt >= 0) lines.splice(praiseAt, 1, ...finish);
  const result = await play({ ...original, lines: [...lines.slice(0, 2), ...reaction, ...lines.slice(2)] }, { bg: TONARI });
  return !result?.cancelled && state === owner;
}

export async function serveFirstBrew(progress) {
  const owner = state;
  if (!progress.firstBrew?.served) {
    if (!await serveInitialFirstBrew(progress) || state !== owner) return false;
    // 最初の感想と接客選択を保存してから調整へ。再開で報酬・選択を繰り返さない。
    if (!progress.firstBrew.careSession) return true;
    progress.firstBrew.served = true;
    save();
  }
  const brew = progress.firstBrew;
  if (brew.careSession && !brew.adjustment) {
    if (!brew.careIntroRead) {
      const intro = await play(brew.finish === "dry" ? "remake_first_brew_care_dry" : "remake_first_brew_care_intro", { bg: TONARI });
      if (intro?.cancelled || state !== owner) return false;
      brew.careIntroRead = true;
      save();
    }
    // 操作途中は保存用の原本を変えない。中断時はこの調整の開始地点に戻る。
    const cs = JSON.parse(JSON.stringify(brew.careSession));
    cs.serviceRecipient = "お姉さん";
    // 説明の鍵は工程（care）。既定の「最低1回吸って」ではなく、吸いは任意だと伝える。
    cs.lessonHelp = { ...cs.lessonHelp, care: {
      brief: "炭を替えて熱を戻す 吸って確かめるかは そのあと決める",
      detail: "スミ「吸われた一台は冷えていく 温度計を見て 焼き足す炭の数を決めろ 替えたら戻していい 迷ったら一口吸え」",
    } };
    openBench(cs, { steps: [["care1", "調整"]], entryStep: "care" });
    // 調整はこの1回だけなので、題は回数を付けない「調整」。
    try { await runCare(cs, { round: 1, title: "調整" }); }
    catch (error) { if (state !== owner) return false; throw error; }
    if (state !== owner) return false;
    const expression = mixExpression(cs, cs.care.temp);
    brew.adjustment = { ...cs.care, coalsDetail: { ...cs.careCoals },
      finish: cs.failed ? "failed" : expression.zone === "cold" && expression.aromaScale === 0 ? "dry"
        : cs.care.inZone ? "balanced" : cs.care.under ? "cool" : "hot" };
    delete brew.careSession;
    save(); // 結果会話の途中から再開しても、2回目の調整をさせない。
  }
  retire(layers.screen.querySelector(":scope > .bench"));
  if (brew.adjustment && !brew.careResultRead) {
    const scene = DB.dialogues.remake_first_brew_care_result;
    const result = await play({ ...scene, lines: [...scene.branches[brew.adjustment.finish], ...scene.lines] }, { bg: TONARI });
    if (result?.cancelled || state !== owner) return false;
    brew.careResultRead = true;
    save();
  }
  return true;
}
