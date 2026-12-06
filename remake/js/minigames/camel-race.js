// CAMEL RACE の画面（Canvas 描写・操作・チュートリアル・リザルト）。計算は camel-race-model.js。
// 本編の #stage（1280×720）か、独立ページの host に重ねて開く。本編の保存・進行・体力はここでは触らない
// （結果を返すだけ。記録と報酬は chapters/ch4-camel-race.js が確定する）。
//
// 操作: Space＝声をかける（輪が重なる瞬間・当たるとその場で一伸び）／X＝押している間ムチ（騎手の腕が回る・スタミナを使う）。
// スマホは下の2つの大きなボタン（ムチは押し続ける）。
// ラクダは Blender から描き出した連続絵。ロボット騎手・SUV・車輪と従来のラクダ絵の原画も asset_sources/ch4-camel-race にある。
// 絵が読めない環境では Canvas の描画に戻す。砂漠・柵・砂煙・合図の輪・HUD は Canvas で描く。
import { withMinigameStyles } from "./minigame-styles.js";
import { installRotateGuard, rotateGuarded as rotateGuardedNow, rotateHintVisible } from "../core/rotate-guard.js";
import { el } from "../core/util.js";
import { TIER_LABEL, TIER_RULE_LINE, PLAY_RULES } from "../core/play-tiers.js";
import { SE, currentBgm, playBgm, preloadBgm, unlockAudio, playCamelRaceSe, preloadCamelRaceSe, setBgmPlaybackRate, resetBgmTempo, tickBgmPlaybackRate } from "../core/audio.js";
import { imgFileUrl } from "../core/img-file.js";
import { withMinigameLoading } from "./minigame-loading.js";
import { faceIconUrl } from "../core/data.js";
import { verticalPortraits } from "../core/portrait-resolver.js";
import { addActivityTutorial } from "../core/activity-tutorial.js";
import { RACE, CUE, PLAYER, WHIP, CAMEL_CUPS, camelCup, camelCupQualified, camelCupTier, camelMastered, camelExpert, rng, createRace, stepRace, pressVoice, setWhip, activeCue, inSpurt, standings, scoreRace,
  whipDrain, finishMargins, POLICIES, PLAYER_CAMEL, RIVAL_PROFILES } from "./camel-race-model.js";
import { CAMEL_RACE_BGM, camelRaceBgmRate } from "./camel-race-bgm.js";
import { CamelRaceDuel } from "./camel-race-duel.js";
import { prepareBlenderCamels, blenderCamelPose } from "./camel-race-blender-art.js";

import { camelStaminaReadout, camelNextGoal, SPURT_RESERVE } from "./camel-race-feedback.js";

export const CAMEL_RACE_TITLE = "CAMEL RACE";
const CUP_TIME_NOTE = "この訪問中の再挑戦では日付は進まない。完走して戻ると昼の1行動を使う。";
const W = 1280, H = 720;
const PX_PER_M = 18;              // 1m＝18px（画面に約70mが入る）
const PLAYER_SCREEN_X = 420;      // 自分のラクダの基本の位置。速くなると前へ、遅くなると後ろへ少しずれる（カメラが遅れて追う）
// カメラは群れを画面に収める（2026-11-11）: 前に相手がいれば自分を左へ、後ろから来ていれば右へ寄せる。
// 右は SUV（2つのボタンの間）に脚が隠れない位置まで。
const FRAME_X = Object.freeze({ min: 320, max: 460, limit: 470, perMeter: 4 });
const DUEL_VIEW = Object.freeze({ scale: 1.36, zoomIn: 0.65, zoomOut: 0.55, follow: 8 });
const HORIZON = 330;
// 奥から手前の4列。自分のラクダは調教師の車（SUV）が並走する、いちばん手前の列で大きく見せる
// （2026-11-02 オーナー「どれが自分か分かりずらい」）。足元（y + 31×scale）はすべて手前の柵（y=604）より上。
// 手前の柵はラクダの後に描いて、脚の前を通す。
// 2026-11-11 オーナー「安っぽく見える」: ラクダが小さく走路が空いて見えたので、絵を2割大きくし（CAMEL_ART.scale 0.3→0.36）、
// 奥の列との大きさの差を詰めて、4頭が一つの群れに見えるようにした。
const LANES = [
  { id: "front", y: 424, scale: 0.8 },
  { id: "closer", y: 458, scale: 0.87 },
  { id: "steady", y: 497, scale: 0.95 },
  { id: "player", y: 546, scale: 1.06 },
];
const LANES_BY_ID = Object.fromEntries(LANES.map(lane => [lane.id, lane]));
// 鞍の幕（2026-11-02 オーナー「ラクダに色のついた幕」）: 絵の画素で、コブから尻までを覆う四隅と番号の円。
// 上の辺はラクダの輪郭の外まで取り、絵の不透明な所にだけ塗る（source-atop）ので、背の線に沿って切れる。色は順位の札と同じ。
const BLANKET = Object.freeze({ corners: [[126, 136], [298, 64], [314, 222], [144, 234]], disc: [214, 172], radius: 30, trim: 18 });
const SKIN_SCALE = 0.5;           // 幕を塗ったラクダの絵を半分の大きさで作り置く（描く大きさは 0.23〜0.32 倍）
// SUV の車体絵（v6・#3044）にはじめと運転手は焼き込み済み。コードで重ねるのは
// リモコンの状態ランプと吹き出しだけ。位置は絵の画素: アンテナ先端と、吹き出しの付け根（頭の上）。
const HAJIME_AT = Object.freeze({ antenna: [308, 90], balloon: [200, 96] });
// 声かけの輪は自分のラクダの背のロボット騎手（声はその小さなスピーカーへ届く）を囲む。
// 奥の列のラクダと重なっても、どのラクダの輪か迷わない位置（列の y からの差）。
const CUE_AT = Object.freeze({ dx: -26, dy: -77, inner: 24, outer: 52 });
// 顔アイコンは設定の立ち絵の画風に合わせる（faceIconUrl）。目録の読み込み前だけ現行の PNG
const FARIS_ICON = new URL("../../../assets/ui/face_icons/face_faris.png", import.meta.url).href;
// 助手席のファーリスの声（実況の代わり）。一人称は俺、はじめは「ハジメ」。台詞の末尾に「。」を付けない（text-style）。
const CALLS = Object.freeze({
  intro: "ハジメ、手前の金のゼッケンがハビーバだ！",
  go: "出た！ 左に「今！」と出たら声だぞ！",
  lead: "先頭だ！ ハビーバ、いい顔してる！",
  pass: name => `${name}を抜いた！ その調子！`,
  passed: name => `${name}が来た！ 声、声！`,
  leader: name => `${name}が前に出た。まだ焦るなよ`,
  half: "半分！ スパートの分の息は残しとけよ",
  spurt: "ここからだ！ 残した息でムチを使え！",
  last100: "あと100！ いけいけいけ！",
  tired: "ハビーバがバテてる……ムチを離して声で整えろ",
  combo: "その声だ、ハビーバが乗ってきた！",
  // 駆け引き（風よけ・競り合い）は、初めて起きた時にファーリスが教える。
  draft: name => `${name}の後ろは風よけだ、息が戻るぞ`,
  duel: name => `${name}が粘る！ 声を当てるかムチで抜け！`,
  duelWon: name => `競り勝った！ ${name}は気落ちしたぞ`,
  duelHeld: name => `${name}に粘られた。息を整えてもう一度だ`,
  closing: name => `${name}がすぐ後ろだ、気を抜くなよ`,
  photo: "写真判定だ……！",
  // 最初の1本だけ、走りながら教える（2026-11-13・CRF20）。10回続いた声はほめる（CRF22）。
  coachVoice: "焦るな、ボタンに「今！」と出るまで待て",
  coachWhip: "次はムチだ。押している間、ぐっと伸びるぞ",
  coachRelease: "そこで離せ！ 離せば息が戻る",
  combo10: "10連続！ 息ぴったりだ！",
  finish: ["勝った！ 1着だ、ハジメ！", "2着！ あと少しだった！", "3着か。次はもっといける", "最下位……でも、ちゃんと走りきった"],
});
const ICONS = Object.freeze({
  voice: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 9.2v5.6h3.8l5 4.2V5l-5 4.2z" fill="currentColor"/><path d="M15.6 8.6a4.8 4.8 0 0 1 0 6.8M18.2 6a8.4 8.4 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  signal: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.2 2 4.5 13.6h6.3L9.9 22l8.8-11.8h-6.4z" fill="currentColor"/></svg>',
  camel: '<svg viewBox="0 0 48 32" aria-hidden="true"><path d="M5 30l3-9c-2-1-3-3-3-6 0-4 3-7 7-7 2-4 6-6 10-3 3 2 5 2 7 0l4-6c2-1 5 0 6 2l2 4-4 1-4 7c-1 4-4 7-8 8l1 9h-3l-2-8h-6l-3 8H9l2-8-3-1-1 9z" fill="currentColor"/></svg>',
});
const TUTORIAL = [
  // どのページも絵と一言（2026-11-27 オーナー「文字で説明しすぎず、UIやボタンで視覚的に」「まだ文字が多い」）。細かい決まり（more）は「くわしく」を押した時だけ出す。
  // 4ページ目は駆け引き（風よけと競り合い・2026-11-11）。キーの名前（Space・X）は出さない（2026-11-27 オーナー「PC版のスペースとかの表示を全てのゲームから無くす」）。結果・大会選びの「？」から読み直せる。
  { icon: "camel", art: "howto-camel", title: "ラクダは、自分で走る", body: "★がハビーバ。声とムチを送るだけ。",
    more: "手前を走る金のゼッケン（★）がハビーバ。操縦はしない。背中のロボット騎手へ「声」と「ムチ」を送るだけ。" },
  { icon: "voice", art: "howto-voice", title: "声 ── 左のボタン", body: "「今！」が出たら押す。輪が重なると PERFECT。",
    more: "騎手のまわりの金の輪が縮む。左のボタンに「今！」が出たら声が届く。内側の輪と重なった瞬間なら PERFECT で、ぐっと伸びる。外したり連打したりすると、スタミナ（息）が減る。" },
  { icon: "signal", art: "howto-whip", title: "ムチ ── 右を長押し", body: "押すと加速、息が減る。空になる前に離す。",
    more: "押している間は加速して息が減り、離すと調子に応じて回復。40以下で注意、30未満は減速。空になる前に離し、輪に合わせた声で整える。ゲージの白い印は終盤3秒ぶんの目安。最後の4分の1の LAST SPURT はムチがよく効く。" },
  // 駆け引き（2026-11-11）。絵は CR-WD07（#3217）。
  { icon: "camel", art: "howto-tactics", title: "前のラクダを使う", body: "真後ろは風よけ。並んだら声かムチで抜く。",
    more: "前のラクダのすぐ後ろは風よけ。息が戻り、ムチも軽くなる。並びかけると相手が粘るので、声を当てるかムチで抜き切る。競り負けた相手は気落ちして遅くなる。" },
];
/**
 * 手応え（演出）の数値（2026-11-13・CRF。docs/spec/camel_race.md §11・§11.1）。競走の規則（camel-race-model.js）と違い凍結しない。
 * 名前は仕様書と同じ【日本語名】で呼ぶ（桜井氏の動画 #046「調整をしやすくする仕組み」。【】の並びは、その行のキーの並びと同じ）。
 * その場で変える方法は3つ（どれも保存はされない。localStorage だけは消すまで残る）:
 *   - コンソール: `__camelRace.feel.stopPerfect = 0.2`（止めずに次のコマから効く。今の状態は `__camelRace.fx`）
 *   - URL: `?feel=stopPerfect:0.2,shake.goal.0:20,se.hoof.gain:0.3`（キーを . でたどる。配列は番号）
 *   - `localStorage.camelFeel` に URL と同じ書式の文字列
 * 動き軽減（prefers-reduced-motion）では、止め・震え・揺れ・閃光・潰し伸ばし・前へ出る動きを使わない。
 */
const FEEL = {
  // 【止め：PERFECT】【止め：競り合い中のPERFECT】【止め：抜いた】【止め：先頭に立った】【止め：競り合いの始まり】【止め：競り勝ち】【止め：ムチが止まった】【止め：ゴール】（秒）。
  // 出来事が大きいほど長い。止めの間はレースの時計（race.t）を進めないので、声の輪もその場で止まる（判定は不利にならない）。
  // 声・ムチは止めの間も押せる。ヒットマーク・火花・砂煙・文字・揺れは動かし続ける
  stopPerfect: 0.045, stopPerfectDuel: 0.07, stopPass: 0.05, stopLead: 0.08, stopDuelStart: 0.06, stopDuelWon: 0.1, stopWhipEmpty: 0.08, stopGoal: 0.1,
  // 【止めの間の震え】[受けた側px, 与えた側px]。横だけ（地面に足がめり込まない）。位置・判定は動かさず絵だけずらす。大きく始まり、止めが明けるまでに収まる
  tremble: { perfect: [2.5, 0], pass: [4, 1.2], duelStart: [4, 1.5], duelWon: [6, 1.5], whipEmpty: [4, 0] },
  // 【遠い画面の割り増し】画面が小さい（スマホ＝ラクダが遠く小さい）ほど、揺れ・震え・伸び・前へ出る動きを大きくする割合（Canvas が6割の大きさの時に 1+farGain×0.6 倍）
  farGain: 0.8,
  // 【前へ出る：PERFECT】【前へ出る：GOOD】【前へ出る：競り合い中の倍率】【前へ出る：ムチ】【前へ出る：抜いた】【下がる：外した声】【下がる：ムチが止まった】（px）。
  // 止めが明けた瞬間に飛び出し、カメラが追いついて戻る
  kickPerfect: 22, kickGood: 12, kickDuel: 1.4, kickWhip: 16, kickPass: 10, kickMiss: -8, kickEmpty: -12,
  // 【前へ出る動きの上限】（px）【飛び出す速さ】【戻る速さ】（1秒あたりの割合）
  lungeMax: 34, lungeAttack: 30, lungeDecay: 5,
  // 【伸び：PERFECT】【伸び：GOOD】【伸び：ムチ】【伸び：GO】[横, 縦, 秒]（足元が軸。1 へまっすぐ戻る）。GO は4頭とも
  stretchPerfect: [1.09, 0.93, 0.16], stretchGood: [1.05, 0.96, 0.12], stretchWhip: [1.12, 0.9, 0.2], stretchGo: [1.1, 0.92, 0.18],
  // 【縮み：外した声】【縮み：ムチが止まった】【伸び：粘る相手】【縮み：競り負けた相手】。4つ目の数は、その姿になるまでの秒（競り負けた相手だけ約4コマかけて縮む）
  squashMiss: [0.95, 1.04, 0.14], squashEmpty: [0.93, 1.06, 0.3], stretchRivalDuel: [1.07, 0.95, 0.18], squashRivalLost: [0.9, 1.07, 0.4, 0.066],
  // 【騎手の跳ね】[倍, 秒]。声を押した最初のコマから（当たり外れに関係なく）。騎手は小さいので大げさに
  jockeyPop: [1.45, 0.16],
  // 【揺れ：○○】[横px, 縦px, 秒]。大きさだけでなく向きを変える（蹄＝縦、前へ出る＝横、競り勝ち・ゴール＝両方で長く）。最初が強く、二乗で収まる
  shake: { go: [3, 7, 0.3], perfect: [0, 3, 0.09], whip: [7, 2, 0.16], whipSpurt: [10, 3, 0.22], whipEmpty: [2, 6, 0.28], spurt: [5, 5, 0.25],
    pass: [6, 0, 0.14], passed: [0, 4, 0.14], duelStart: [9, 3, 0.2], duelWon: [10, 6, 0.26], goal: [10, 6, 0.4] },
  // 【閃光：競り勝ち】【閃光：ムチが止まった】【閃光：ゴール】[秒, 濃さ, 明暗を交互にするか(1/0)]。
  // 白だけだと明るい砂の上では目立たないので、出だしを 暗→明→暗 と【閃光の明滅】の秒数で切り替えてから、明るい方を消していく（暗い方の濃さは【閃光の暗さ】）
  flash: { duelWon: [0.24, 0.34, 1], whipEmpty: [0.26, 0.3, 0], goal: [0.6, 0.8, 1] }, flashBlink: [0.034, 0.034, 0.017], flashDark: 0.5,
  // 【PERFECTの光】[秒, 濃さ, 半径px]。騎手のまわりだけ（画面全体は光らせない。数秒に1回あるため）
  glowPerfect: [0.14, 0.5, 190],
  // 【ヒットマーク：PERFECT】【ヒットマーク：GOOD】【ヒットマーク：競り勝ち】[外の半径px, とげの数, 秒]。濃い縁取りの星形で、真ん中は空ける（騎手を隠さない）。早く消す
  mark: { perfect: [50, 8, 0.18], good: [32, 6, 0.13], duelWon: [60, 10, 0.24] },
  // 【火花の数：PERFECT】【火花の数：GOOD】【火花の数：外れ】【火花の寿命】[最短, 幅]（秒）。数を絞って寿命を短く、粒は大きめに
  sparks: { perfect: 12, good: 7, miss: 5, life: [0.3, 0.2] },
  // 【2本目からの合図】（秒。最初の1本は RACE.countdown＝1.5秒。数字は3・2・1のまま速く数える）【一時停止から戻る合図】（秒。3・2・1 を数える間、レースは止まったまま）
  countdownRetry: 0.9, pauseLead: 0.9,
  // 【ゴールの余韻】（結果のカードまで・スロー込みの見た目の秒）【ゴールのスローの長さ】【ゴールのスローの速さ】【余韻を飛ばせるまで】（秒）
  goalAfter: 2.3, goalSlow: 1.1, goalSlowRate: 0.32, goalSkipAfter: 0.7,
  // 【教える間の速さ】最初の1本の最初の輪は、縮む間だけレース全体をこの速さにして見せる。【教え直す回数】外したら次の輪でもう一度（この回数まで）
  // 【離す合図の息】ムチを入れたまま息がここを下回ったら、離すことを教える
  coachSlow: 0.45, coachTries: 3, coachRelease: 55,
  // 【ほめる間隔】声が続いたら、この回数ごとに歓声と文字
  cheerEvery: 5,
  // 【音：○○】同じ録音を、出来事ごとに音量（倍率 gain）と高さ（再生の速さ rate）で鳴らし分ける。cut は頭だけ使う秒数。
  // 勝敗に効く出来事ほど大きく、ずっと鳴る蹄は小さく。PERFECT は続くほど高くなる（1回ごとに comboStep、comboMax 回まで）。
  // 蹄は速いほど高く、1歩ごとに高さ（jitter）と大きさ（gainJitter）を少しばらつかせる
  se: { perfect: { gain: 1.15 }, comboStep: 0.03, comboMax: 8, good: { gain: 1 }, wasted: { gain: 0.9 }, lost: { gain: 0.8, rate: 0.8 }, spent: { gain: 0.8, rate: 0.7 },
    notice: { gain: 0.5, rate: 1.3 }, whip: { gain: 0.85 }, whipSpurt: { gain: 1, rate: 1.08 }, whipEmpty: { gain: 1, rate: 0.6 }, whipReady: { gain: 0.7, rate: 1.5 },
    hoof: { gain: 0.55, rateMin: 0.94, rateMax: 1.14, jitter: 0.04, gainJitter: 0.18 }, pass: { gain: 0.9 }, lead: { gain: 1.1, rate: 1.12 }, passed: { gain: 0.6, rate: 0.75 },
    duelStart: { gain: 0.8, rate: 1.3, cut: 0.55 }, duelWon: { gain: 1.1, rate: 1.2 }, duelHeld: { gain: 0.8, rate: 0.9 }, goal: { gain: 1.2 },
    cheer: { gain: 0.5, rate: 1.15, cut: 1.1 } },
};
/** "stopPerfect:0.2,shake.goal.0:20" を FEEL に重ねる（数の所に数だけ）。戻り値は入った件数。 */
export function applyCamelFeel(text, target = FEEL) {
  if (typeof text !== "string" || !text) return 0;
  let applied = 0;
  for (const part of text.split(",")) {
    const [path, raw] = part.split(":").map(item => item?.trim());
    if (!path || raw === undefined || raw === "") continue;
    const keys = path.split(".");
    let node = target;
    for (const key of keys.slice(0, -1)) node = node && typeof node[key] === "object" && Object.hasOwn(node, key) ? node[key] : null;
    const last = keys.at(-1), value = Number(raw);
    if (node && Object.hasOwn(node, last) && typeof node[last] === "number" && Number.isFinite(value)) { node[last] = value; applied++; }
  }
  return applied;
}
// 起動時に一度だけ読む（ブラウザだけ）。
try { applyCamelFeel(globalThis.localStorage?.getItem("camelFeel") || ""); } catch { /* 保存領域が使えない環境 */ }
try { applyCamelFeel(new URLSearchParams(globalThis.location?.search || "").get("feel") || ""); } catch { /* URL が無い環境 */ }
// レース中の SE ID は従来どおり（sfx("hoof") など）。録音はラクダ専用で、他ミニゲームの合成SEは置き換えない。opts は { gain, rate } の倍率（FEEL.se）。
const sfx = (name, opts) => { try { if (name === "select" || name === "click" || name === "cancel") SE[name]?.(); else playCamelRaceSe(name, opts); } catch { /* 音は無くても遊べる */ } };
const armCamelAudio = () => { unlockAudio({ warm: false }); preloadCamelRaceSe(); };

// ---- 絵（Codex・2026-11-02 採用）。寸法は絵の画素で、asset_sources/ch4-camel-race/README.md で測った値。
// ラクダは4コマ（512×384・右向き）。背の線は4コマとも1px以内で、ground の線に足元をそろえる。
// 騎手（160×160）はコブの頂点（x=260）の45px後ろの背に、鞍の底を合わせて座らせる。
// SUV（720×360）の車輪の上に、回転用の車輪（160×160・直径約140px）を 137/160 倍で重ねる。
const ART_FILES = Object.freeze({
  camel: [1, 2, 3, 4].map(i => `ui/camel_race/camel_${i}.webp`),
  blender: "ui/camel_race/world/blender-camel.webp",
  jockey: "ui/camel_race/jockey.webp", suv: "ui/camel_race/suv.webp", wheel: "ui/camel_race/wheel.webp",
  track: "backgrounds/bg_dubai_camel_track_morning.webp",
  balloon: "ui/camel_race/ui/balloon.webp",
  // 砂煙（CR-WD03・#3217・2026-11-11 採用）。小・中・大の3枚（256×256・左へ流れる形）。
  dust: [1, 2, 3].map(i => `ui/camel_race/world/dust-${i}.webp`),
  blenderDust: "ui/camel_race/world/blender-dust.webp",
  // 門の幕の字と競り合いの「VS」（CR-WD09）と、手前を流れる旗の柱（CR-WD06）。#3217・2026-11-11 採用（VS は #3328）。
  words: { START: "ui/camel_race/world/word-start.webp", FINISH: "ui/camel_race/world/word-finish.webp", VS: "ui/camel_race/world/word-vs.webp" },
  // 奥の柵の向こうを並走する、ほかの調教師の車（CR-WD05・#3328・2026-11-11 採用）。銀がかった灰と砂色。
  rivalSuvs: ["ui/camel_race/world/suv-rival-a.webp", "ui/camel_race/world/suv-rival-b.webp"],
  // キーの名前に flag を使わないこと（ngplus_carry.mjs が、flag という名前に文字列を入れた所をセーブのフラグとして拾う）。
  pole: "ui/camel_race/world/fg-flagpole.webp",
  // 走路の砂（CR-WD04・#3217・2026-11-11 採用）。640×226 で横につながるタイル。読めなければコードで描く砂。
  sand: "ui/camel_race/world/ground-track.webp",
  // スタートとゴールの柱（CR-WD01 改訂・#3217・2026-11-11 採用）。手前の柱の絵を、奥の柵には半分の大きさで描く。
  posts: { START: "ui/camel_race/world/post-start-near.webp", FINISH: "ui/camel_race/world/post-finish-near.webp" },
  // 100mごとの距離板（CR-WD02）と、車が走る道（CR-WD04 の道・1280×152 で横につながる）。#3227・2026-11-11 採用。
  marker: "ui/camel_race/world/marker-board.webp",
  road: "ui/camel_race/world/ground-road.webp",
});
// 柱の絵（480×800）: 柱の中心が x=357（太さ 55px）、根元が下端。幕は柱の左へ垂れ、字を置く無地の所は
// スタートが x 14〜330・y 170〜370、ゴールが市松の帯の間の y 198〜350。
// 手前の柱は手前の柵（y=606）、奥の柱は奥の柵（y=398）に、半分の大きさで立てる。手前の柱はラクダより前（車より奥）に描く。
// 横の位置: スタートは発馬の柵（自分のラクダの中心から 118px 先）、ゴールは自分のラクダの鼻先（中心から 90px 先）がゴールした瞬間の位置。
// 発馬の柵と同じく、奥の柱を 13px 左、手前の柱を 13px 右にずらす（線が奥ほど左へ傾く）。
const POST_ART = Object.freeze({ poleX: 357, pole: 55, plain: { START: [14, 170, 330, 370], FINISH: [14, 198, 330, 350] },
  near: { ground: 606, scale: 0.45, dx: 13 }, far: { ground: 398, scale: 0.225, dx: -13 }, lead: { START: 118, FINISH: 90 } });
const GATE_STYLES = [["START", "#2f8f6b", "#f6ecd6"], ["FINISH", "#c8302a", "#fff6e5"]];
// 旗の柱（256×720・柱の中心 x=43）: 手前の地面より前を、走路より速く（parallax 倍）流れる。スタートの少し手前とゴールの先に立てる。
const FLAG_ART = Object.freeze({ poleX: 43, scale: 0.62, ground: 744, parallax: 1.35, at: [-14, 26] });
// 砂煙の絵の置き方: 塊の右端（絵の幅の 0.9）を蹄の位置に、下の縁（絵の高さの 0.72）を地面に合わせる。size は puff.r に掛ける倍率。
// 絵の砂煙は輪郭がはっきりしているので、毎フレームは出さず、蹄が地面を蹴る間隔（step m）ごとに1つ出す。
// 描く順番は列ごと（そのラクダの直前、車の砂煙は車の直前）。輪郭のある絵が胴や前の列のラクダに重ならないように。
const DUST_ART = Object.freeze({ size: 4.2, right: 0.9, bottom: 0.72, ground: 20, step: 3.4, suvStep: 4.5, whipStep: 1.3, alpha: 1.8, burst: 3.5 });
const BLENDER_DUST = Object.freeze({ size: 192, frames: 6 });
// 奥の景色（レース場の朝の絵・1280×720）。1.25倍にして、絵の y=395（奥の柵の根元）を走路の奥の柵（y=398）にそろえ、
// レースの進み具合で 0→320px だけ横へ流す（遠景のゆっくりした流れ）。走路から手前はコードで描く砂地。
const BACKDROP = Object.freeze({ scale: 1.25, sourceGround: 395, ground: 398 });
const TRACK_TOP = 386, TRACK_BOTTOM = 612, ROAD_BOTTOM = 688, TILE_W = 640;
const FENCE_SPACING = 5 * PX_PER_M;
const CAMEL_ART = Object.freeze({ scale: 0.36, width: 512, height: 384, centerX: 256, ground: 342, seatX: 215, seatY: 131, stride: 4.5 });
// 影・足元の輪・名札などの寸法は絵が 0.3 倍だった頃の値で書いてあるので、この倍率を掛ける。
const BODY = CAMEL_ART.scale / 0.3;
const JOCKEY_ART = Object.freeze({ cx: 94, bottom: 133, scale: 0.9 });
// SUV は手前（カメラ寄り）を走るので、ラクダより大きく描く（0.3→0.4。はじめが窓に見える大きさ）。
const SUV_ART = Object.freeze({ scale: 0.4, centerX: 359, ground: 346, wheels: [[153, 282], [583, 282]], wheel: 130 / 160, radius: 65 });
// ほかの調教師の車（720×360・自分の車と同じ寸法と車輪の位置）。奥の柵の向こうを、自分の車の半分の大きさで走らせる。
// 背景の絵に停めてある車と同じくらいの大きさ。根元（タイヤの下端）は奥の柵の手すりに少し隠れる高さ。
// 3台を相手の3頭の平均の位置から at m ずつずらして並べ、群れと同じ速さで走らせる（台ごとに drift m だけ前後に揺れる）。
// 車輪は車体の絵の車輪を丸く切り抜いて回す（自分の車の回る車輪とはホイールの色が違うため）。radius は切り抜く半径。
// 3台目は a の絵を少し暗くして、2台の色だけで3台に見せる。
const RIVAL_SUV_ART = Object.freeze({ scale: 0.2, ground: 388, radius: 61, drift: 1,
  cars: [{ art: 0, at: -12, tint: "brightness(0.78) saturate(0.9)" }, { art: 1, at: 0 }, { art: 0, at: 12 }] });
// 競り合いの「VS」の絵（1024×834。字は x 93〜930・y 141〜711）を描く幅。字の幅が書体の時の約1.4倍になる。
const VS_ART = Object.freeze({ width: 72 });
// 距離板の絵（160×240）: 杭の中心が x=79、根元が下端。板は y 24〜100 で、上の朱色の帯の下の無地（y 40〜96）に数字を書く。
// 奥の柵の根元（y=397）に立てる。0.36 倍で板の幅が約52px（コードで描いていた板と同じくらい）。
const MARKER_ART = Object.freeze({ scale: 0.36, stakeX: 79, face: [40, 96], ground: 397 });
// AI のラクダの毛色の違い（ctx.filter が無い端末では同じ色のまま。名札の色で見分ける）。
const RIVAL_TINT = Object.freeze({ front: "sepia(0.25) saturate(1.25) brightness(0.95)", closer: "brightness(1.12) saturate(0.85)", steady: "brightness(0.82) saturate(1.05)" });
/** 色違いの車の絵（tint は CSS の filter の書き方）。一度だけ色を変えた絵を作る。filter の無い端末では元の絵のまま。 */
function tintedSuv(image, tint) {
  if (!tint) return image;
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth || image.width; canvas.height = image.naturalHeight || image.height;
  const g = canvas.getContext("2d");
  if (!g || !("filter" in g)) return image;
  g.filter = tint; g.drawImage(image, 0, 0);
  return canvas;
}

/** 車輪を円形に切り抜いておき、走行中は回転させるだけにする。 */
function prepareRivalSuvs(images) {
  const r = RIVAL_SUV_ART.radius;
  return RIVAL_SUV_ART.cars.map(car => {
    const body = tintedSuv(images[car.art], car.tint);
    const wheels = SUV_ART.wheels.map(([x, y]) => {
      const wheel = document.createElement("canvas");
      wheel.width = wheel.height = r * 2;
      const g = wheel.getContext("2d");
      g.beginPath(); g.arc(r, r, r, 0, Math.PI * 2); g.clip();
      g.drawImage(body, x - r, y - r, r * 2, r * 2, 0, 0, r * 2, r * 2);
      return wheel;
    });
    return { body, wheels, at: car.at };
  });
}
const UI_ART_CLASSES = Object.freeze([
  ["cr-card", "ui/camel_race/ui/program-card.webp"],
  ["cr-btn", "ui/camel_race/ui/button-primary.webp"],
  ["cr-btn-secondary", "ui/camel_race/ui/button-secondary.webp"],
  ["cr-dash", "ui/camel_race/ui/dash-panel.webp"],
  ["cr-rank", "ui/camel_race/ui/rank-plate.webp"],
  ["cr-rank-player", "ui/camel_race/ui/rank-plate-player.webp"],
  ["cr-medal-gold", "ui/camel_race/ui/medal-gold.webp"],
  // 2〜4位のメダルと、進み具合の横木（CR-UI03・CR-UI06・#3328・2026-11-11 採用）。
  ["cr-medal-silver", "ui/camel_race/ui/medal-silver.webp"],
  ["cr-medal-bronze", "ui/camel_race/ui/medal-bronze.webp"],
  ["cr-medal-plain", "ui/camel_race/ui/medal-plain.webp"],
  ["cr-rail", "ui/camel_race/ui/track-rail.webp"],
  ["cr-gauge-frame", "ui/camel_race/ui/gauge-frame.webp"],
  ["cr-gauge-fill", "ui/camel_race/ui/gauge-fill.webp"],
  ["cr-call", "ui/camel_race/ui/call-plate.webp"],
  ["cr-finish", "ui/camel_race/ui/finish-post.webp"],
  ["cr-stamp-s", "ui/camel_race/ui/stamp-s.webp"],
  ["cr-stamp-a", "ui/camel_race/ui/stamp-a.webp"],
  ["cr-stamp-b", "ui/camel_race/ui/stamp-b.webp"],
  ["cr-stamp-c", "ui/camel_race/ui/stamp-c.webp"],
  ["cr-word-perfect", "ui/camel_race/ui/word-perfect.webp"],
  // 手描きの字の残り（CR-UI14・#3217・2026-11-11 採用）。読めた字だけ絵、読めない字は従来の書体。
  ...["good", "miss", "go", "3", "2", "1", "last-spurt", "goal", "title"].map(word => [`cr-word-${word}`, `ui/camel_race/ui/word-${word}.webp`]),
  // 操作ボタンのリモコン（CR-UI07・#3227・2026-11-11 採用）。声とムチの通常・押下の4枚がそろった時だけ絵にする
  // （押下の絵を先に読んでおくので、押した瞬間に替わる）。
  ["cr-remote", ["voice-normal", "voice-pressed", "whip-normal", "whip-pressed"].map(name => `ui/camel_race/ui/remote-${name}.webp`)],
]);
const menuArtTasks = new Map();
let artTask = null, artCache = null, artReady = false, preparedRivalSuvs = null, sharedLighting = null;
let uiTask = null, uiClasses = null, remoteArt = null;
const preloadedTutorialArt = new Set();
const decodeOptionalImage = rel => {
  const image = new Image();
  image.decoding = "async";
  if (typeof image.decode !== "function") return new Promise(resolve => {
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = imgFileUrl(rel);
  });
  image.src = imgFileUrl(rel);
  return image.decode().then(() => image, () => null);
};
// The entrance waits only for the menu it will actually show. Other help pages warm one page ahead.
function menuArt(file, tutorialKey = null) {
  if (!menuArtTasks.has(file)) {
    menuArtTasks.set(file, decodeOptionalImage(file).then(image => {
      if (image && tutorialKey) preloadedTutorialArt.add(tutorialKey);
      menuArtTasks.set(file, null);
    }));
  }
  return menuArtTasks.get(file);
}
function tutorialArt(step) {
  return menuArt(`ui/camel_race/ui/${step.art}.webp`, step.art);
}
function cupArt() {
  const pending = CAMEL_CUPS.map(cup => menuArt(`ui/camel_race/world/cup-${cup.id}.webp`)).filter(Boolean);
  return pending.length ? Promise.all(pending) : null;
}
/** 部品ごとの UI 画像（cr-*）を一度だけ先読みしてデコードする。欠けた画像だけ CSS 表示へ戻す。 */
function loadCamelUiArt() {
  if (typeof Image === "undefined") return Promise.resolve(uiClasses ??= new Set());
  if (uiTask) return uiTask;
  const loaded = new Set();
  const uiJobs = UI_ART_CLASSES.map(([cls, rel]) => {
    const files = [rel].flat();
    return Promise.all(files.map(decodeOptionalImage)).then(images => {
      if (!images.every(Boolean)) return;
      // 押下側も参照を残し、初めて押した瞬間の読み直しを避ける。
      if (cls === "cr-remote") remoteArt = images;
      else loaded.add(cls);
    });
  });
  uiTask = Promise.all(uiJobs).then(() => {
    uiClasses = loaded;
    return loaded;
  });
  return uiTask;
}
const camelAssetsReady = () => artReady && uiClasses !== null;
const loadAllCamelAssets = () => Promise.all([loadCamelArt(), loadCamelUiArt()]);

/** ラクダ・騎手・車・コースの絵を用意する。必須素材が読めなければ Canvas の描画に戻す。 */
export function loadCamelArt() {
  if (typeof Image === "undefined") { artCache = null; artReady = true; return Promise.resolve(null); }
  // 入口（訪問・試遊ページ）から呼ばれた時点で UI 素材も並行して先読みする（読み込み中の仮表示を防ぐ）。
  void loadCamelUiArt();
  // Optional art must share the same request too (import, tutorial and START).
  if (artTask) return artTask;
  const load = rel => { const image = new Image(); image.decoding = "async"; image.src = imgFileUrl(rel); return image.decode().then(() => image); };
  const camels = load(ART_FILES.blender)
    .then(image => prepareBlenderCamels(image, [PLAYER_CAMEL, ...RIVAL_PROFILES])).catch(() => null)
    .then(blender => blender ? { blender } : Promise.all(ART_FILES.camel.map(load)).then(camel => ({ camel, skins: camelSkins(camel) })));
  // 吹き出しの絵（CR-UI13）と砂煙の絵（CR-WD03）は読めなくても他の絵は使う（それぞれ従来の描画に戻す）。
  const balloon = load(ART_FILES.balloon).catch(() => null);
  const dust = decodeOptionalImage(ART_FILES.blenderDust).then(image =>
    image?.naturalWidth === BLENDER_DUST.size * BLENDER_DUST.frames && image.naturalHeight === BLENDER_DUST.size
      ? { blenderDust: image } : Promise.all(ART_FILES.dust.map(load)).then(dust => ({ dust }), () => null));
  // 門の字は1枚ずつ（読めた字だけ絵、読めない字は従来の文字）。旗の柱は読めなければ立てない。
  const startWord = decodeOptionalImage(ART_FILES.words.START);
  const pole = load(ART_FILES.pole).catch(() => null);
  const sand = load(ART_FILES.sand).catch(() => null);
  // スタートとゴールの柱は2枚そろった時だけ絵にする（片方だけ絵だと門の描き方が混ざる）。
  const posts = Promise.all(Object.entries(ART_FILES.posts).map(([word, rel]) => load(rel).then(image => [word, image])))
    .then(entries => Object.fromEntries(entries), () => null);
  // ほかの調教師の車は2色そろった時だけ走らせる（読めなければ車は自分の1台だけ）。
  const rivalSuvs = Promise.all(ART_FILES.rivalSuvs.map(load)).catch(() => null);
  // 距離板と道は、読めなければそれぞれコードの描画のまま。
  const marker = load(ART_FILES.marker).catch(() => null);
  const road = load(ART_FILES.road).catch(() => null);
  artTask ||= Promise.all([camels, load(ART_FILES.jockey), load(ART_FILES.suv), load(ART_FILES.wheel), load(ART_FILES.track), balloon, dust, startWord, pole, sand, posts, rivalSuvs, marker, road])
    .then(([camelImages, jockey, suv, wheel, track, balloonImage, dustArt, startImage, poleImage, sandImage, postImages, rivalImages, markerImage, roadImage]) => {
      if (rivalImages) preparedRivalSuvs ??= prepareRivalSuvs(rivalImages);
      artCache = { ...camelImages, ...dustArt, jockey, suv, wheel, track, balloon: balloonImage,
        words: { START: startImage }, pole: poleImage, ground: groundTiles(sandImage, roadImage), posts: postImages, rivalSuvs: rivalImages, marker: markerImage };
      artReady = true;
      const words = artCache.words;
      for (const key of ["FINISH", "VS"]) {
        void decodeOptionalImage(ART_FILES.words[key]).then(image => { words[key] = image; });
      }
      return artCache;
    })
    .catch(() => { artCache = null; artReady = true; return null; });
  return artTask;
}
// 読み始めはレースの入口（本編は chapters/ch4-camel-race.js の visitCamelRace、試遊ページは開いた時）。
// import しただけでは読まない（第4章へ入っただけで25枚の取得・デコードと約25MBの常駐が乗っていた・#3500 E-2）。

/** 4頭それぞれの4コマに、毛色（AI）と色の幕・番号を塗った絵を作り置く。{ id: [canvas×4] } */
function camelSkins(frames) {
  const skins = {};
  const blanketPath = new Path2D();
  BLANKET.corners.forEach(([x, y], i) => i ? blanketPath.lineTo(x, y) : blanketPath.moveTo(x, y));
  blanketPath.closePath();
  for (const camel of [PLAYER_CAMEL, ...RIVAL_PROFILES]) {
    const me = camel.id === "player";
    const number = me ? "★" : String(RIVAL_PROFILES.indexOf(camel) + 2);
    skins[camel.id] = frames.map(frame => {
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(frame.width * SKIN_SCALE); canvas.height = Math.round(frame.height * SKIN_SCALE);
      const g = canvas.getContext("2d");
      g.scale(SKIN_SCALE, SKIN_SCALE);
      if (!me && RIVAL_TINT[camel.id]) g.filter = RIVAL_TINT[camel.id];
      g.drawImage(frame, 0, 0);
      g.filter = "none";
      // ここから下は、ラクダの絵の不透明な所にだけ塗る。
      g.globalCompositeOperation = "source-atop";
      g.fillStyle = camel.color; g.fill(blanketPath);
      // 下ほど暗い影（2段）と、縁の飾り帯（自分は白に赤の線、AI は白）。
      g.save(); g.clip(blanketPath);
      g.fillStyle = "rgba(30,14,4,0.16)"; g.fillRect(0, 186, 512, 60);
      g.fillStyle = "rgba(30,14,4,0.12)"; g.fillRect(0, 206, 512, 40);
      g.fillStyle = "rgba(255,255,255,0.16)"; g.fillRect(0, 0, 512, 128);
      g.restore();
      g.lineJoin = "round";
      g.lineWidth = BLANKET.trim; g.strokeStyle = me ? "#fff3c4" : "#fffaf0"; g.stroke(blanketPath);
      g.lineWidth = 4; g.strokeStyle = me ? "#c8302a" : "rgba(30,14,4,0.55)"; g.stroke(blanketPath);
      // 番号の円。
      const [cx, cy] = BLANKET.disc;
      g.fillStyle = "#fffaf0"; g.beginPath(); g.arc(cx, cy, BLANKET.radius, 0, Math.PI * 2); g.fill();
      g.lineWidth = 4; g.strokeStyle = "rgba(30,14,4,0.6)"; g.stroke();
      g.fillStyle = me ? "#c8302a" : camel.color; g.font = "900 38px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(number, cx, cy + 2);
      return canvas;
    });
  }
  return skins;
}

/**
 * 走路の砂地と、SUV が走る道のタイル（横幅 TILE_W で左右がつながる）。蹄の跡・まだらの砂・轍を描き込む。
 * sandImage・roadImage（CR-WD04 の絵）があれば、走路の砂と道はその絵を使う（半分の大きさで、横幅 TILE_W のタイルになる）。
 */
function groundTiles(sandImage = null, roadImage = null) {
  const random = rng(20261102);
  const tile = (height, top, bottom, paint) => {
    const canvas = document.createElement("canvas");
    canvas.width = TILE_W; canvas.height = height;
    const g = canvas.getContext("2d");
    const base = g.createLinearGradient(0, 0, 0, height);
    base.addColorStop(0, top); base.addColorStop(1, bottom);
    g.fillStyle = base; g.fillRect(0, 0, TILE_W, height);
    // 横にまたぐ描き込みは左右に2回描いて、つなぎ目を消す。
    const wrap = draw => { draw(0); draw(TILE_W); draw(-TILE_W); };
    paint(g, height, wrap);
    return canvas;
  };
  const fromImage = (image, height) => {
    if (!image) return null;
    const canvas = document.createElement("canvas");
    canvas.width = TILE_W; canvas.height = height;
    const g = canvas.getContext("2d");
    g.imageSmoothingQuality = "high";
    g.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  };
  const painted = fromImage(sandImage, TRACK_BOTTOM - TRACK_TOP);
  const paintedRoad = fromImage(roadImage, ROAD_BOTTOM - TRACK_BOTTOM);
  const sand = painted || tile(TRACK_BOTTOM - TRACK_TOP, "#d9b47c", "#c2894f", (g, h, wrap) => {
    // ならした砂の筋（横）。
    for (let i = 0; i < 70; i++) {
      const y = random() * h, x = random() * TILE_W, w = 60 + random() * 220, light = random() < 0.5;
      g.fillStyle = light ? "rgba(255,236,200,0.10)" : "rgba(120,72,30,0.08)";
      wrap(o => g.fillRect(x + o, y, w, 1 + random() * 2));
    }
    // まだらの砂粒。手前ほど大きい。
    for (let i = 0; i < 2600; i++) {
      const y = random() * h, x = random() * TILE_W, r = 0.4 + (y / h) * 1.4 * random();
      g.fillStyle = random() < 0.5 ? `rgba(255,240,210,${0.18 + random() * 0.2})` : `rgba(110,64,26,${0.12 + random() * 0.18})`;
      wrap(o => { g.beginPath(); g.arc(x + o, y, r, 0, Math.PI * 2); g.fill(); });
    }
    // 蹄の跡（小さな三日月の影と縁の明るさ）。
    for (let i = 0; i < 130; i++) {
      const y = 8 + random() * (h - 12), x = random() * TILE_W, r = 1.6 + (y / h) * 3;
      wrap(o => {
        g.fillStyle = "rgba(96,54,20,0.20)"; g.beginPath(); g.ellipse(x + o, y, r * 1.5, r * 0.6, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = "rgba(255,232,190,0.18)"; g.beginPath(); g.ellipse(x + o + r * 0.6, y + r * 0.3, r * 1.2, r * 0.3, 0, 0, Math.PI * 2); g.fill();
      });
    }
  });
  const road = paintedRoad || tile(ROAD_BOTTOM - TRACK_BOTTOM, "#a98457", "#8f6b43", (g, h, wrap) => {
    for (let i = 0; i < 1400; i++) {
      const y = random() * h, x = random() * TILE_W;
      g.fillStyle = random() < 0.5 ? "rgba(255,230,190,0.16)" : "rgba(60,36,16,0.16)";
      wrap(o => g.fillRect(x + o, y, 1 + random() * 2, 1));
    }
    // 2本の轍（タイヤの跡）。
    for (const y of [h * 0.42, h * 0.78]) {
      g.fillStyle = "rgba(70,44,20,0.22)"; g.fillRect(0, y - 5, TILE_W, 10);
      for (let x = 0; x < TILE_W; x += 7) { g.fillStyle = "rgba(50,30,12,0.25)"; g.fillRect(x, y - 4, 3, 8); }
    }
  });
  return { sand, road, painted: !!painted, paintedRoad: !!paintedRoad };
}

/** 柵は支柱1本ぶんを描き、同じ絵を横へ繰り返す。 */
function fencePattern(ctx, scale) {
  const tile = document.createElement("canvas");
  const above = Math.ceil(25 * scale), height = above + Math.ceil(Math.max(5 * scale, 2 + 3 * scale));
  const resolution = 2;
  tile.width = FENCE_SPACING * resolution;
  tile.height = height * resolution;
  const g = tile.getContext("2d");
  g.scale(resolution, resolution);
  g.translate(0, above);
  const postH = 22 * scale, postW = 4 * scale, top = -postH;
  g.fillStyle = "rgba(70,40,15,0.22)";
  g.beginPath(); g.moveTo(0, 0); g.lineTo(postW, 0); g.lineTo(postW + 16 * scale, 5 * scale); g.lineTo(16 * scale, 5 * scale); g.closePath(); g.fill();
  g.fillStyle = "rgba(70,40,15,0.18)"; g.fillRect(0, 2, FENCE_SPACING, 3 * scale);
  const post = g.createLinearGradient(0, 0, postW, 0);
  post.addColorStop(0, "#fffaf0"); post.addColorStop(1, "#c9c0ae");
  g.fillStyle = post; g.fillRect(0, top, postW, postH);
  const rail = g.createLinearGradient(0, top - 3 * scale, 0, top + 4 * scale);
  rail.addColorStop(0, "#fffdf6"); rail.addColorStop(0.55, "#efe8da"); rail.addColorStop(1, "#b9ae98");
  g.fillStyle = rail; g.fillRect(0, top - 3 * scale, FENCE_SPACING, 7 * scale);
  g.fillStyle = "rgba(255,190,110,0.35)"; g.fillRect(0, top - 3 * scale, FENCE_SPACING, 1);
  const pattern = ctx.createPattern(tile, "repeat-x");
  pattern.setTransform(new DOMMatrix().scale(1 / resolution));
  return { pattern, above, height };
}

/** 走路の上に重ねる色と周辺の暗さを同じ1枚に描いておく。 */
function trackLighting() {
  const layer = document.createElement("canvas");
  layer.width = W; layer.height = H;
  const g = layer.getContext("2d");
  const warm = g.createLinearGradient(0, 0, W, 0);
  warm.addColorStop(0, "rgba(255,170,80,0.16)"); warm.addColorStop(0.45, "rgba(255,190,110,0.04)"); warm.addColorStop(1, "rgba(80,60,120,0.06)");
  g.fillStyle = warm; g.fillRect(0, 0, W, H);
  const vignette = g.createRadialGradient(W / 2, H * 0.55, H * 0.45, W / 2, H * 0.55, H * 0.95);
  vignette.addColorStop(0, "rgba(0,0,0,0)"); vignette.addColorStop(1, "rgba(30,14,4,0.32)");
  g.fillStyle = vignette; g.fillRect(0, 0, W, H);
  return layer;
}
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const fmtTime = seconds => `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(2).padStart(5, "0")}`;
const active = new WeakMap();

/**
 * @param host 重ねる要素（既定: #stage）
 * @param tutorial 開始前のチュートリアルを出すか
 * @param pilot テスト・デモ用の自動操作（"perfect"／"good"／"none"／"spam"／関数）
 * @param timeScale テスト用の早回し
 * @param best 以前の自己ベスト（大会ID付きの採点。大会別の保存が無いときに使用）
 * 戻り値: { completed, cancelled, runs: [採点…], best: 最高の採点, last: 最後の採点 }
 */
export function runCamelRace(options = {}) {
  return withMinigameStyles("camel-race", options.signal, () => startCamelRace(options));
}

function startCamelRace({ host = document.getElementById("stage"), signal = null, seed = null, tutorial = true, allowRetry = true,
  pilot = null, timeScale = 1, best = null, cups = null, cupRecords = {}, debugTools = false, reducedMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches,
  layout = "auto" } = {}) {
  const portraitNow = () => layout === "portrait" || (layout === "auto" && verticalPortraits());
  let portrait = portraitNow();
  const rotateGuarded = () => !portrait && rotateGuardedNow();
  if (!host?.isConnected) return Promise.reject(new Error("Connected game host required"));
  if (active.has(host)) return active.get(host);
  const pilotPolicy = typeof pilot === "function" ? pilot : pilot ? POLICIES[pilot] : null;
  if (pilot && !pilotPolicy) return Promise.reject(new RangeError(`Unknown pilot: ${pilot}`));
  const bgmBefore = currentBgm();
  void preloadBgm(CAMEL_RACE_BGM);
  const runs = [];
  const unlocked = new Set(cups || ["practice", "rookie"]);
  let selectedCup = "practice";
  const summary = completed => {
    const bestRun = runs.reduce((top, run) => !top || run.total > top.total ? run : top, null);
    return { completed, cancelled: !completed, runs: runs.map(run => ({ ...run })), best: bestRun ? { ...bestRun } : null, last: runs.length ? { ...runs.at(-1) } : null };
  };
  if (signal?.aborted) return Promise.resolve(summary(false));
  if (!portrait) installRotateGuard();
  let finish;
  const promise = new Promise(resolve => { finish = resolve; });
  active.set(host, promise);

  const previousFocus = document.activeElement;
  const canvas = el("canvas.camel-canvas", { width: W, height: H, "aria-hidden": "true" });
  const ctx = canvas.getContext("2d");
  const fences = new Map();
  const whipWindShapes = new Map();
  let trackFade = null, trackHaze = null, playerRingGlow = null, spurtVignette = null;
  const feedbackText = el("b"), feedbackDetail = el("small");
  const feedback = el("div.camel-feedback", { "aria-hidden": "true" });
  const banner = el("div.camel-banner", { "aria-hidden": "true" });
  const countdownNode = el("div.camel-countdown", { "aria-hidden": "true" });
  const live = el("p.camel-live", { role: "status", "aria-live": "polite" });
  const standingsNode = el("ol.camel-standings", { "aria-label": "順位" });
  // コースの上に重ねる HUD（文字がにじまないよう HTML）。進み具合・時計と速度計・調子・スタミナとムチ。
  const allCamels = [PLAYER_CAMEL, ...RIVAL_PROFILES];
  const dots = new Map(allCamels.map(camel => [camel.id, el("i.camel-dot", { dataset: { who: camel.id }, style: { "--camel-color": camel.color } })]));
  const progressNode = el("div.camel-progress", { "aria-hidden": "true" }, [el("div.camel-progress-track", [
    el("div.camel-progress-spurt", { style: { "--x": RACE.spurtFrom } }, [el("span", { text: "SPURT" })]),
    ...[0.25, 0.5].map(x => el("i.camel-progress-tick", { style: { "--x": x } })),
    el("i.camel-progress-flag"), ...dots.values(),
  ])]);
  // 画面いっぱいにコースを出し、見出し・時計・順位・ボタンはコースの上に重ねる（上下の帯でコースを狭めない）。
  // 左上: 題名と時計、上の中央: 進み具合、右上: やめる と順位（縦）、左下: 声（調子の棒つき）、右下: ムチ（スタミナつき）。
  const clockTime = document.createTextNode("0:00.00");
  // 速度計（km/h）: 車の速度計の読み。声で一伸び・ムチで伸びるのが数字でも見える。
  const speedValue = document.createTextNode("0");
  const speedFill = el("i");
  const speedNode = el("div.camel-speed", { "aria-hidden": "true", dataset: { state: "cruise" } }, [
    el("span.camel-speed-read", [el("b.camel-speed-value", speedValue), el("small", { text: "km/h" })]), el("span.camel-speed-bar", [speedFill])]);
  const clockNode = el("div.camel-clock", { "aria-hidden": "true" }, [
    el("h1.camel-title", { text: CAMEL_RACE_TITLE }), el("b.camel-clock-time", clockTime), speedNode,
    el("small.camel-clock-sub", { text: "練習レース 1,000m・4頭", dataset: { test: "camel-event-name" } })]);
  const rhythmBars = Array.from({ length: 5 }, () => el("i"));
  const staminaValue = document.createTextNode("100");
  const staminaFill = el("i");
  const staminaNode = el("span.camel-stamina", { "aria-hidden": "true", dataset: { state: "ok" } }, [
    el("span.camel-stamina-bar", [staminaFill, el("span.camel-stamina-mark", { style: { "--x": PLAYER.tired / 100 } }), el("span.camel-stamina-reserve", { title: "終盤3秒ぶんの目安", style: { left: `${SPURT_RESERVE}%` } })]), el("b", staminaValue)]);
  const hudNode = el("div.camel-hud", { hidden: true }, [progressNode, clockNode, standingsNode]);
  const signalCost = el("small.camel-signal-note", { text: "押している間" });
  const voiceLabel = el("strong", { text: "声をかける" });
  // スマホ横持ちでは名前の文字を隠してアイコン（🔊・⚡）とゲージだけにするので、読み上げ名は aria-label に持たせる（#2836）。
  const voiceButton = el("button.camel-control.camel-voice", { type: "button", "aria-label": "声をかける", dataset: { test: "camel-voice", cue: "off" } }, [
    el("span.camel-control-icon", { html: ICONS.voice }),
    el("span.camel-control-text", [voiceLabel,
      el("span.camel-rhythm", { "aria-hidden": "true" }, [el("small", { text: "調子" }), el("span.camel-rhythm-bars", rhythmBars)])])]);
  const renderVoiceCue = cue => {
    voiceButton.dataset.cue = cue;
    voiceLabel.textContent = cue === "on" ? "今！" : cue === "soon" ? "まもなく" : "声をかける";
  };
  const signalButton = el("button.camel-control.camel-signal", { type: "button", "aria-label": "ムチ（押している間）", dataset: { test: "camel-signal", state: "ready" } }, [
    el("i.camel-control-cool", { "aria-hidden": "true" }),
    el("span.camel-control-icon", { html: ICONS.signal }),
    el("span.camel-control-text", [el("span.camel-signal-head", [el("strong", { text: "ムチ" }), signalCost]), staminaNode])]);
  const pacingText = el("span"), reserveText = el("small");
  const pacingNode = el("div.camel-pacing", { hidden: true, dataset: { test: "camel-pacing" } }, [pacingText, reserveText]);
  // 息の予告はムチのボタンのすぐ上に積む（2026-11-11。画面の中央下は SUV とはじめを見せる）。読み込み中は隠す。
  const controls = el("div.camel-controls", { hidden: true }, [voiceButton, el("div.camel-control-stack", [pacingNode, signalButton])]);
  const closeButton = el("button.camel-close", { type: "button", text: "✕", title: "やめる", "aria-label": "やめる", dataset: { test: "camel-close" } });
  // 一時停止（2026-11-13・CRF13）。走っている間と合図の間だけ出す。Esc・P でも止まる。
  const pauseButton = el("button.camel-close.camel-pause", { type: "button", html: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="2" width="3.6" height="12" rx="1" fill="currentColor"/><rect x="9.4" y="2" width="3.6" height="12" rx="1" fill="currentColor"/></svg>', "aria-label": "一時停止", title: "一時停止（Esc）", hidden: true, dataset: { test: "camel-pause" } });
  // 助手席のファーリスの声（上の中央、進み具合の下）。顔のアイコンが読めなければ名前だけ。
  const callText = el("span.camel-call-text");
  const callIcon = el("img.camel-call-icon", { src: faceIconUrl("faris") || FARIS_ICON, alt: "", onerror: event => { event.currentTarget.hidden = true; } });
  const callNode = el("div.camel-call", { "aria-hidden": "true", dataset: { test: "camel-call" } }, [callIcon, el("span.camel-call-body", [el("b", { text: "ファーリス" }), callText])]);
  const flashNode = el("div.camel-flash", { "aria-hidden": "true" });
  const boostLabel = el("div.camel-boost-label", { hidden: true, text: "≫ WIND BOOST", dataset: { test: "camel-boost-label" }, "aria-hidden": "true" });
  const stageNode = el("div.camel-stage", [canvas, flashNode, hudNode, callNode, feedback, banner, countdownNode, boostLabel, controls, closeButton, pauseButton]);
  const sheet = el("div.camel-sheet", { hidden: true });
  const root = el("section.camel-game", { role: "dialog", "aria-modal": "true", "aria-label": CAMEL_RACE_TITLE, tabindex: "-1",
    dataset: { test: "camel-game", phase: "loading", reducedMotion: String(reducedMotion), ...(portrait ? { layout: "portrait" } : {}) } }, [stageNode, live, sheet]);
  host.append(root);
  const controlsGuide = addActivityTutorial(root, {
    id: "camel", speaker: "faris", name: "ファーリス", face: callIcon.src, auto: false,
    isPortrait: portraitNow, remember: false,
    steps: [
      { target: voiceButton, text: "ハビーバは自分で走る。輪が重なる「今！」で声だ", onShow: () => renderVoiceCue("on") },
      { target: signalButton, text: "ムチは押している間だけ加速するぞ", onShow: () => renderVoiceCue("off") },
      { target: staminaNode, text: "これが息の残りだ。減ったらムチを離して休ませろ" },
      { target: progressNode, text: "終盤の印まで息を残せ。最後の直線で一気に抜くぞ！" },
    ],
  });
  // 音の解禁はユーザー操作が起点（自動再生制限）。本編は main.js が全体で受けているが、
  // 試遊ページ等の単独表示でも BGM・SE が鳴るよう、レース画面自身の操作でも解禁する（#3065）。
  root.addEventListener("pointerdown", armCamelAudio);
  root.addEventListener("keydown", armCamelAudio);
  let art = null;
  const applyLoadedAssets = () => {
    art = artCache;
    if (uiClasses?.size) root.classList.add(...uiClasses);
    if (remoteArt) root.classList.add("cr-remote");
    root.dataset.art = art ? "sprites" : "canvas";
    root.dataset.camelModel = art?.blender ? "blender" : art ? "sprites" : "canvas";
    root.dataset.dust = art?.blenderDust || art?.dust ? "sprites" : "canvas";
    root.dataset.sand = art?.ground.painted ? "sprites" : "canvas";
    root.dataset.gate = art?.posts ? "sprites" : "canvas";
    root.dataset.convoy = art?.rivalSuvs ? "sprites" : "none";
    root.dataset.road = art?.ground.paintedRoad ? "sprites" : "canvas";
    root.dataset.marker = art?.marker ? "sprites" : "canvas";
    sharedLighting ??= trackLighting();
    if (!fences.has(0.7)) fences.set(0.7, fencePattern(ctx, 0.7));
    if (!fences.has(1)) fences.set(1, fencePattern(ctx, 1));
  };
  let race = null, raceCamels = [], camelsByLane = [], racersById = {}, raceRows = [], playerPosition = 1;
  let phase = "loading", raf = 0, last = null, goalAt = 0, feedbackTimer = 0, bannerTimer = 0, countdownLeft = 0, countdownShown = -1;
  let lastStaminaNotice = -99;
  let standingsStamp = 0, whip = 0, done = false, spurtShown = false, settleTimer = 0;
  // 演出: 画面の揺れ・ゴールのスロー・GO の柵・連続成功・ファーリスの声・抜いた／抜かれた。
  let slow = 0, goTime = -1, combo = 0, callTimer = 0, lastCallAt = -9, spurtTint = 0;
  // 手応え（CRF・数値は FEEL）: 止め・揺れ・閃光・潰し伸ばし・前へ出る動き・騎手の跳ね・合図の長さ・ゴールした走の記録。
  let hitStop = 0, lunge = 0, lungeGoal = 0, jockeyPop = 0, glow = 0, countdownTotal = RACE.countdown, raceCount = 0, goalReal = 0, committed = null;
  const shakeFx = { x: 0, y: 0, t: 0, life: 1 }, flashFx = { kind: null, t: 0, life: 1, dark: 0 };
  const stretches = new Map();
  const stop = seconds => { if (!reducedMotion && seconds > 0) hitStop = Math.max(hitStop, seconds); };
  /** 揺れを始める。今の揺れの残りより弱いものでは上書きしない。 */
  const setShake = kind => {
    const next = FEEL.shake[kind];
    if (reducedMotion || !next) return;
    const left = shakeFx.t > 0 ? (shakeFx.t / shakeFx.life) ** 2 : 0;
    if (Math.max(next[0], next[1]) < Math.max(shakeFx.x, shakeFx.y) * left) return;
    shakeFx.x = next[0]; shakeFx.y = next[1]; shakeFx.t = shakeFx.life = Math.max(0.01, next[2]);
  };
  const setFlash = kind => {
    const next = FEEL.flash[kind];
    if (reducedMotion || !next) return;
    flashFx.kind = kind; flashFx.t = flashFx.life = Math.max(0.01, next[0]); flashFx.dark = next[2] ? 1 : 0;
  };
  // 画面が小さい（スマホ）ほどラクダが遠く小さく見えるので、動きを割り増す（桜井氏の動画 #047・#091）。
  // 画面に出ている大きさは、ステージごと縮められた後の実寸で測る（始める時と画面の大きさが変わった時だけ。毎コマは測らない）。
  let viewScale = 1, voiceTop = H;
  // 縦では、横長のコースの左右を切って見せる（並べ方の CSS の側）。見えている範囲（絵の画素）を持ち、競り合いの寄り・絵の中の字と印はその内側に置く。
  // 横は絵の幅いっぱい（0〜W）なので、下の式はどれも今までと同じ値になる。
  let viewL = 0, viewR = W;
  const viewCx = () => (viewL + viewR) / 2, viewW = () => viewR - viewL;
  /** いま見えている範囲（寄りの倍率を戻した、描く時の座標）。 */
  const viewSpan = () => { const half = viewW() / (2 * duelScale); return [viewCx() - half, viewCx() + half]; };
  const measureView = () => {
    portrait = portraitNow();
    if (portrait) root.dataset.layout = "portrait";
    else { delete root.dataset.layout; viewL = 0; viewR = W; }
    const { width, height, top } = stageNode.getBoundingClientRect();
    viewScale = width > 0 ? clamp(W / width, 1, 1.6) : 1;
    if (!controls.hidden && height > 0) voiceTop = (voiceButton.getBoundingClientRect().top - top) * H / height;
    if (portrait) {
      const shown = canvas.getBoundingClientRect(), frame = root.getBoundingClientRect();
      if (shown.width > 0 && frame.width > 0) {
        viewL = clamp((frame.left - shown.left) * W / shown.width, 0, W - 1);
        viewR = clamp((frame.right - shown.left) * W / shown.width, viewL + 1, W);
        voiceTop = H; // 声のボタンはコースの下にある（重ならない）
      }
    }
  };
  window.addEventListener("resize", measureView);
  const far = () => 1 + (viewScale - 1) * FEEL.farGain;
  // value: [横, 縦, 秒, その姿になるまでの秒（省略は 0＝最初のコマから）]
  const setStretch = (id, value) => { if (!reducedMotion && value) stretches.set(id, { x: value[0], y: value[1], t: Math.max(0.01, value[2]), life: Math.max(0.01, value[2]), attack: value[3] || 0 }); };
  const kick = px => { if (!reducedMotion) lungeGoal = clamp(lungeGoal + px * far(), -FEEL.lungeMax * far(), FEEL.lungeMax * far()); };
  // 止めの間の震え（絵だけ・横だけ）。hit: 受けた側の id、by: 与えた側の id。止めを掛けた直後に呼ぶ。
  const trembles = new Map();
  let trembleSpan = 0, frameCount = 0;
  const setTremble = (kind, hit, by = null) => {
    const amp = FEEL.tremble[kind];
    if (reducedMotion || !amp || hitStop <= 0) return;
    trembleSpan = hitStop;
    if (hit && amp[0] > 0) trembles.set(hit, Math.max(trembles.get(hit) || 0, amp[0]));
    if (by && amp[1] > 0) trembles.set(by, Math.max(trembles.get(by) || 0, amp[1]));
  };
  const trembleOf = id => {
    const amp = trembles.get(id);
    return amp && hitStop > 0 ? amp * far() * Math.min(1, hitStop / Math.max(0.01, trembleSpan)) * (frameCount % 2 ? 1 : -1) : 0;
  };
  // ヒットマーク（濃い縁取りの星形。真ん中は空けて騎手を隠さない）。at: "cue"＝声の輪の位置に付いて動く、または { x, y }。
  const hitMarks = [];
  const mark = (kind, at = "cue", color = [255, 236, 170]) => {
    const value = FEEL.mark[kind];
    if (reducedMotion || !value) return;
    hitMarks.push({ at, r: value[0], spikes: value[1], life: Math.max(0.01, value[2]), age: 0, color, turn: Math.random() * Math.PI });
  };
  let whipSince = 0, whipWas = false;
  // 一時停止（paused）、戻る時の合図の残り（resumeLead）、確認用の静止（frozen）、最初の1本の教え（coach）、目の前の相手（targetId）。
  let paused = false, frozen = false, resumeLead = 0, resumeShown = -1, coach = null, targetId = null;
  let duel = new CamelRaceDuel();
  let duelMix = 0, duelPan = 0, duelScale = 1, duelFocusPan = 0, duelPivotY = 0;
  // 調整・検査用（コンソールから __camelRace.feel を書き換える。fx は今の演出の状態）。閉じたら片付ける。
  const debug = { feel: FEEL, get fx() {
    return { phase, t: race?.t ?? 0, stop: hitStop, shake: { ...shakeFx }, flash: { ...flashFx }, glow, lunge, jockeyPop,
      stretch: Object.fromEntries([...stretches].map(([id, item]) => [id, { ...item }])), tremble: Object.fromEntries(trembles), marks: hitMarks.length,
      countdown: countdownLeft, countdownTotal, goalReal, combo, runs: runs.length, whipHeld: !!race?.player.whipHeld, whipping: !!race?.player.whipping,
      paused, frozen, resumeLead, coach: coach?.step ?? null, target: targetId, far: far(), reducedMotion,
      duelCamera: { pair: duel.pair?.slice() ?? null, scale: duelScale, pan: duelPan } };
  },
  // 確認用の道具（試遊ページだけ。本編では null）。#193「デバッグモード」: 息・調子を指定、コースの好きな所へ移動、画面を止める。
  debug: debugTools ? {
    stamina(value) { if (!race) return false; race.player.stamina = clamp(Number(value), 0, 100); return true; },
    rhythm(value) { if (!race) return false; race.player.rhythm = clamp(Number(value), 0, 1); return true; },
    /** 進み具合 0〜1 へ移動する（ライバルも同じだけ動かし、群れの並びは保つ）。 */
    warp(progress) {
      if (!race || race.finished) return false;
      const by = clamp(Number(progress), 0, 0.999) * race.length - race.player.distance;
      race.player.distance += by;
      for (const rival of race.rivals) if (rival.finishedAt === null) rival.distance = clamp(rival.distance + by, 0, race.length - 0.01);
      return true;
    },
    /** 画面を止める・動かす（カードは出さない。スクショや位置合わせ用）。 */
    freeze(on = true) { frozen = !!on; if (!frozen) last = null; return frozen; },
  } : null };
  window.__camelRace = debug;
  // カメラは自分のラクダを少し遅れて追う: 伸びた瞬間はラクダが画面の前へ出て、カメラが追いつく（camShift px）。
  let camShift = 0, camAt = 0, lastStride = -1;
  // 群れを収める位置（frameX）、風よけの見せ方の濃さ（draftFx 0〜1）、競り合いの演出（duelFx）、一度だけ教える声（taught）。
  let frameX = PLAYER_SCREEN_X, draftFx = 0, duelFx = null, closingAt = -99, margins = null;
  const taught = new Set();
  // Canvas の文字も画面と同じ書体で描く（既定の sans-serif だと端末ごとに字が変わり、HUD と揃わない）。
  const FONT = getComputedStyle(root).fontFamily || "sans-serif";
  // 車体絵に焼き込みのはじめの吹き出し（表情は絵の一部で切り替わらない。face 引数は呼び出し互換のため受けるだけ）。
  let hajimeText = "", hajimeTextTimer = 0;
  const hajime = (text, face, seconds = 0.9) => {
    if (text) { hajimeText = text; hajimeTextTimer = seconds; }
  };
  const basePlayerX = () => Math.min(FRAME_X.limit, frameX + camShift) + lunge;
  const playerX = () => basePlayerX() - duelPan;
  const duelScreenX = x => viewCx() + (x - viewCx()) * duelScale;
  const duelScreenY = y => duelPivotY + (y - duelPivotY) * duelScale;
  let lastPosition = 0, leaderId = null, marks = new Set();
  // スマホではコース（1280×720）が半分ほどに縮むので、Canvas の名札・吹き出し・順位の文字だけ大きくする。
  let textScale = 1;
  // テキスト・吹き出し・距離板・名札のオフスクリーンキャッシュ（毎フレームの ctx.font パース・measureText・fillText・九分割を省く）。
  const playerTagCache = new Map(), rivalTagCache = new Map(), markerCache = new Map(), offscreenCache = new Map(), cueLabelCache = new Map();
  let hajimeCache = null;
  const clearTextCaches = () => {
    playerTagCache.clear(); rivalTagCache.clear(); markerCache.clear(); offscreenCache.clear(); cueLabelCache.clear();
    hajimeCache = null;
  };
  const onFontsLoaded = () => clearTextCaches();
  document.fonts?.addEventListener?.("loadingdone", onFontsLoaded);
  const resizer = typeof ResizeObserver === "function" ? new ResizeObserver(([entry]) => {
    const next = clamp(W / (entry.contentRect.width || W), 1, 1.6);
    if (Math.abs(next - textScale) > 0.01) { textScale = next; clearTextCaches(); }
  }) : null;
  resizer?.observe(canvas);
  const dustByLane = new Map([...LANES.map(lane => [lane.id, []]), ["suv", []]]);
  const addDust = puff => { dustByLane.get(puff.lane)?.push({ ...puff, birthAlpha: puff.a }); };
  const clearDust = () => { for (const list of dustByLane.values()) list.length = 0; };
  const confetti = [], sparks = [], waves = [], floaters = [];
  const streaks = Array.from({ length: 26 }, (_, i) => ({ x: (i * 211) % W, y: 120 + ((i * 97) % 520), len: 60 + (i * 37) % 140, v: 0.7 + ((i * 13) % 10) / 12 }));
  const fgPebbles = Array.from({ length: 18 }, (_, i) => ({ x: (i * 197) % W, y: ROAD_BOTTOM + 5 + ((i * 11) % Math.max(8, H - ROAD_BOTTOM - 9)), w: 12 + (i * 7) % 24, light: i % 3 === 0 }));
  const rivalSeed = () => (seed ?? crypto.getRandomValues(new Uint32Array(1))[0]) >>> 0;

  const setPhase = next => {
    if (phase === "race" && next !== "race") duel.end(race.t);
    phase = next; root.dataset.phase = next;
    controls.hidden = next !== "race" && next !== "countdown";
    hudNode.hidden = !["countdown", "race", "goal"].includes(next);
    pacingNode.hidden = !["countdown", "race"].includes(next);
    pauseButton.hidden = !["countdown", "race"].includes(next);
    if (next !== "race") boostLabel.hidden = true;
  };
  const announce = text => { live.textContent = text; };
  const syncFeedbackPosition = () => {
    if (!race) return;
    const at = cuePoint();
    setOnce("feedbackX", duelScreenX(at.x) / W * 100, v => feedback.style.setProperty("left", `${v}%`));
    setOnce("feedbackY", (duelScreenY(at.y) - 104) / H * 100, v => feedback.style.setProperty("top", `${v}%`));
  };
  const showFeedback = (text, kind, sub = "") => {
    syncFeedbackPosition();
    const detail = typeof sub === "string" ? sub.trim() : "";
    if (!feedbackText.parentNode) feedback.append(feedbackText);
    feedbackText.textContent = text;
    if (detail && detail !== "null" && detail !== "undefined") {
      feedbackDetail.textContent = sub;
      if (!feedbackDetail.parentNode) feedback.append(feedbackDetail);
    } else feedbackDetail.remove();
    feedback.dataset.kind = kind;
    if (feedback.classList.contains("show")) {
      feedback.classList.remove("show");
      void feedback.offsetWidth;
    }
    feedback.classList.add("show"); feedbackTimer = 0.75;
  };
  /** ファーリスの声。force でなければ前の声から少し空ける（大事な声が流れないように）。 */
  const say = (text, force = false) => {
    if (!race || (!force && race.t - lastCallAt < 2.2)) return;
    lastCallAt = race?.t ?? 0;
    callText.textContent = text;
    callNode.classList.add("show");
    callTimer = 2.6;
  };
  // ライバル同士を映すときも、声のタイミングは画面の内側で見られる。
  const cuePoint = () => {
    const x = playerX() + CUE_AT.dx, y = laneOf("player").y + CUE_AT.dy;
    if (duelScale === 1) return { x, y };
    const sx = duelScreenX(x), edge = clamp(sx, viewL + 148, viewR - 148);
    return { x: x + (edge - sx) / duelScale, y, detached: edge !== sx };
  };
  /** 声が当たった所から火花と波紋を飛ばす（PERFECT は金で多く、GOOD は水色で少なく、外れは灰の煙）。 */
  const burst = kind => {
    if (reducedMotion) return;
    const { x, y } = cuePoint();
    const count = FEEL.sparks[kind] ?? 5;
    const color = kind === "perfect" ? [255, 214, 102] : kind === "good" ? [150, 230, 255] : [190, 170, 150];
    // 火花は数を絞って寿命を短く、粒を大きく（#242）。3つに1つは濃い茶にして、明るい砂の上でも散る向きが見えるようにする（#016・#130）。
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.3, v = (kind === "miss" ? 40 : 190) + Math.random() * 140;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: FEEL.sparks.life[0] + Math.random() * FEEL.sparks.life[1], age: 0,
        color: kind !== "miss" && i % 3 === 2 ? [86, 44, 10] : color, r: kind === "miss" ? 7 : 4 + Math.random() * 3, smoke: kind === "miss" });
    }
    if (kind !== "miss") {
      waves.push({ x, y, r: 22, age: 0, life: kind === "perfect" ? 0.4 : 0.3, color, width: kind === "perfect" ? 6 : 4 });
      mark(kind, "cue", kind === "perfect" ? [255, 236, 170] : [200, 242, 255]);
    }
  };
  // word: 手描きの字（CR-UI14）に替える英語の語（"last-spurt"／"goal"）。text はその前に付ける日本語（「1着」）。
  const BANNER_WORDS = Object.freeze({ "last-spurt": "LAST SPURT", goal: "GOAL!" });
  const showBanner = (text, kind, seconds = 1.6, sub = "", word = null) => {
    const label = [text, word ? el("i.camel-word", { dataset: { word }, text: `${text ? " " : ""}${BANNER_WORDS[word]}` }) : null].filter(Boolean);
    banner.replaceChildren(el("b", label), ...(sub ? [el("small", { text: sub })] : []));
    banner.dataset.kind = kind; banner.classList.add("show"); bannerTimer = seconds;
  };

  // ---- 入力 -----------------------------------------------------------------------------------------
  // 声のボタンは押した瞬間だけ held を付けて、沈んだ見た目にする（キーの Space でも同じ。ムチは押している間ずっと held）。
  let voiceHeld = 0;
  const dipVoice = () => {
    voiceButton.classList.add("held"); clearTimeout(voiceHeld);
    voiceHeld = setTimeout(() => voiceButton.classList.remove("held"), 140);
    jockeyPop = reducedMotion ? 0 : FEEL.jockeyPop[1]; // 押した最初のコマから、声の届く先（騎手）が跳ねる
  };
  const onVoice = () => {
    if (rotateGuarded() || !race) return;
    if (phase === "goal") { skipGoal(); return; }
    // スタート前に押しても黙らない: ボタンが沈み、騎手が跳ね、はじめが一言（判定も消耗も無い）。
    if (phase === "countdown") { dipVoice(); hajime("まだだ……", "serious", 0.6); return; }
    if (phase !== "race") return;
    dipVoice();
    if (resumeLead > 0) return; // 一時停止から戻る合図の間は、輪が止まっているので判定しない
    const result = pressVoice(race);
    if (!result) return;
    flashButton(voiceButton, result.type);
    if (result.type === "perfect" || result.type === "good") {
      combo += 1;
      const sub = combo >= 2 ? `${combo} COMBO` : "";
      const perfect = result.type === "perfect", duel = result.duel ? FEEL.kickDuel : 1;
      if (perfect) {
        // 続けて当てるほど、音が少しずつ高くなる。
        sfx("perfect", { gain: FEEL.se.perfect.gain, rate: 1 + Math.min(combo - 1, FEEL.se.comboMax) * FEEL.se.comboStep });
        showFeedback("PERFECT", "perfect", sub); hajime("ハイッ！", "smile");
        stop(result.duel ? FEEL.stopPerfectDuel : FEEL.stopPerfect); setTremble("perfect", "player"); setShake("perfect"); if (!reducedMotion) glow = FEEL.glowPerfect[0];
      } else { sfx("good", FEEL.se.good); showFeedback("GOOD", "good", [result.dt > 0 ? "少し遅め" : "少し早め", sub].filter(Boolean).join("\n")); hajime("よしっ", "smile"); }
      // 当たった瞬間に体が伸び、止めが明けると画面の前へ出る（「その場で一伸び」を目で見せる）。
      setStretch("player", perfect ? FEEL.stretchPerfect : FEEL.stretchGood); kick((perfect ? FEEL.kickPerfect : FEEL.kickGood) * duel);
      burst(result.type);
      if (combo === 5 && !marks.has("combo")) { marks.add("combo"); say(CALLS.combo); }
      // ほめる（#095）: 続いた声は、区切りごとに歓声と文字で祝う。
      if (FEEL.cheerEvery >= 1 && combo % Math.round(FEEL.cheerEvery) === 0) {
        // 連続数は輪のそばの判定に集約する。祝う音はそのまま。
        sfx("crowd", FEEL.se.cheer);
        if (combo === 10 && !marks.has("combo10")) { marks.add("combo10"); say(CALLS.combo10, true); }
      }
      // 最初の輪を当てたら、次はムチを教える。
      if (coach?.step === "voice") { coach.step = "whip"; coach.due = race.t + 1.2; }
    } else {
      combo = 0; sfx("miss", FEEL.se.wasted); showFeedback(result.spam ? "連打はダメ" : "無駄な声", "miss"); burst("miss"); hajime("あっ", "surprise");
      setStretch("player", FEEL.squashMiss); kick(FEEL.kickMiss);
    }
  };
  /** ムチを押す・離す。押している間だけ騎手の腕が回り続け、ラクダが伸びる（スタミナを使う）。 */
  let whipDown = false;
  let whipPointer = null;
  let whipKeyHeld = false;
  const onWhip = on => {
    if (!race || (on && (paused || rotateGuarded()))) return;
    whipDown = !!on;
    // スタート前に押しても黙らない: ボタンが沈み、はじめが一言。押したまま GO を迎えると、そのままムチが入る（先行入力）。
    if (phase === "countdown" && on) { if (!signalButton.classList.contains("held")) { signalButton.classList.add("held"); hajime("まだだ……", "serious", 0.6); } return; }
    if (phase === "goal" && on) { skipGoal(); return; } // 余韻は、声でもムチでも飛ばせる（押して何も起きないボタンを作らない。#104）
    if (resumeLead > 0 && on) { signalButton.classList.add("held"); return; } // 戻る合図の間に押したムチは、走り出した時に入る
    if (phase !== "race" && on) return;
    const result = setWhip(race, on);
    signalButton.classList.toggle("held", !!on);
    if (!result) return;
    if (result.type === "release") return;
    if (result.type === "spent") { flashButton(signalButton, "miss"); sfx("miss", FEEL.se.spent); showFeedback("息が切れてる", "miss", "離して声で整える"); hajime("くっ……", "surprise"); setStretch("player", FEEL.squashMiss); return; }
    flashButton(signalButton, "boost");
    const spurtWhip = result.type === "spurt";
    sfx("whoosh", spurtWhip ? FEEL.se.whipSpurt : FEEL.se.whip);
    hajime(spurtWhip ? "ラストだ、いけーっ！" : "いけっ！", "excited");
    // 入れた瞬間: 体が前へ伸び、画面が前後に揺れ、ラクダの後ろで砂が爆ぜる。
    setShake(spurtWhip ? "whipSpurt" : "whip"); setStretch("player", FEEL.stretchWhip); kick(FEEL.kickWhip);
    if (!reducedMotion) {
      const lane = laneOf("player");
      for (let i = 0; i < puffCount(14); i++) addDust({ lane: "player", x: playerX() - 40 + Math.random() * 30, y: lane.y + 24, r: 10 + Math.random() * 14, a: 0.55, vx: -(120 + Math.random() * 160), vy: -(30 + Math.random() * 60), s: lane.scale });
    }
    if (result.type === "spurt") showFeedback("スパート！", "spurt", "残した息を使おう");
  };
  const clearWhipInput = () => {
    whipPointer = null;
    whipKeyHeld = false;
    onWhip(false);
  };
  const flashButton = (button, kind) => {
    button.dataset.hit = kind;
    if (button.classList.contains("hit")) {
      button.classList.remove("hit");
      void button.offsetWidth;
    }
    button.classList.add("hit");
  };
  for (const button of [voiceButton, signalButton]) button.addEventListener("animationend", event => {
    if (event.animationName === "camel-hit") button.classList.remove("hit");
  });
  const press = (button, handler) => {
    button.addEventListener("pointerdown", event => { event.preventDefault(); handler(); });
    button.addEventListener("keydown", event => { if (event.key === " " || event.key === "Enter") event.preventDefault(); });
  };
  press(voiceButton, onVoice);
  // ムチは押している間だけ。指が少しずれても離れないよう、押した要素に捕まえておく。
  signalButton.addEventListener("pointerdown", event => {
    if (event.button !== 0 || whipPointer !== null || paused || rotateGuarded()) return;
    event.preventDefault();
    whipPointer = event.pointerId;
    try { signalButton.setPointerCapture(event.pointerId); } catch { /* 捕まえられない端末 */ }
    onWhip(true);
  });
  const releaseWhipPointer = event => {
    if (event.pointerId !== whipPointer) return;
    whipPointer = null;
    if (!whipKeyHeld) onWhip(false);
  };
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) signalButton.addEventListener(type, releaseWhipPointer);
  signalButton.addEventListener("keydown", event => { if (event.key === " " || event.key === "Enter") event.preventDefault(); });
  signalButton.addEventListener("contextmenu", event => event.preventDefault());
  const isWhipKey = event => event.key === "x" || event.key === "X" || event.code === "KeyX";
  let resultInputUntil = 0;
  const resultHeldKeys = new Set();
  const resultKey = event => event.code === "Space" || event.key === " " ? "Space" : event.key === "Enter" ? "Enter" : null;
  const onKey = event => {
    if (sheet.hidden === false) return;
    if (isWhipKey(event)) {
      event.preventDefault(); event.stopPropagation();
      if (!event.repeat) { whipKeyHeld = true; onWhip(true); }
      return;
    }
    if (event.repeat) return;
    if (event.code === "Space" || event.key === " ") { event.preventDefault(); event.stopPropagation(); onVoice(); }
  };
  window.addEventListener("blur", clearWhipInput);
  // キーはウィンドウの捕捉段階で受ける。本編の会話エンジンがウィンドウのキーを拾わないよう、ここで止める
  // （以前は止めるだけで、レースの中のキー処理まで届いていなかった）。カードのボタンの Space は既定の動作のまま。
  const ours = event => (event.code === "Space" || event.key === " " || isWhipKey(event))
    && (root.contains(document.activeElement) || phase === "race" || phase === "countdown" || phase === "goal");
  const isPauseKey = event => event.key === "Escape" || event.key === "p" || event.key === "P";
  const windowKey = event => {
    if (phase === "loading" || controlsGuide.showing) return;
    const key = resultKey(event);
    // 声かけの続きで結果のボタンを押さない。長押しは、ガード後も離すまで受けない。
    if (phase === "result" && key && (performance.now() < resultInputUntil || event.repeat || resultHeldKeys.has(key))) {
      resultHeldKeys.add(key);
      event.preventDefault(); event.stopImmediatePropagation();
      return;
    }
    // CSS が回転案内を表示してから resize が届くまでの Enter も、背後の再開ボタンへ渡さない。
    if (!portraitNow() && rotateHintVisible()) {
      if (ours(event) || isPauseKey(event) || event.key === "Enter") {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      return;
    }
    // Esc・P: 一時停止と再開。本編のキー処理へは流さない。
    if (isPauseKey(event) && (paused || phase === "race" || phase === "countdown")) {
      event.preventDefault(); event.stopImmediatePropagation();
      if (!event.repeat) { if (paused) resumeRace(); else openPause(); }
      return;
    }
    if (event.key === "Enter" && phase === "goal") { event.preventDefault(); event.stopImmediatePropagation(); skipGoal(); return; }
    if (paused || !ours(event)) return;
    armCamelAudio(); onKey(event); event.stopImmediatePropagation();
  };
  // タブを離れた・画面を切り替えた時は、自動で一時停止にする（自動操作のデモ・検査では止めない）。
  const onHide = () => { if (document.hidden && !pilotPolicy) openPause(); };
  document.addEventListener("visibilitychange", onHide);
  // 回転案内の停止は手動ポーズと独立させる。横に戻しても、隠れていた時間や押しっぱなしは持ち越さない。
  const onRotateGuardChange = () => {
    last = null;
    root.inert = rotateGuarded();
    if (root.inert) clearWhipInput();
  };
  document.addEventListener("rotateguardchange", onRotateGuardChange);
  onRotateGuardChange();
  const windowKeyUp = event => {
    const key = resultKey(event);
    const held = resultHeldKeys.delete(key);
    // Space の既定クリックは keyup で発生するため、押した時のガードも引き継ぐ。
    if (key && (held || (phase === "result" && performance.now() < resultInputUntil))) {
      event.preventDefault(); event.stopImmediatePropagation();
      return;
    }
    if (!isWhipKey(event)) return;
    whipKeyHeld = false;
    if (whipPointer === null) onWhip(false);
    if (ours(event)) { event.preventDefault(); event.stopImmediatePropagation(); }
  };
  window.addEventListener("keydown", windowKey, true);
  window.addEventListener("keyup", windowKeyUp, true);

  // ---- 終了 -----------------------------------------------------------------------------------------
  const cleanup = completed => {
    if (done) return;
    done = true;
    controlsGuide.destroy();
    cancelAnimationFrame(raf);
    clearTimeout(voiceHeld);
    resizer?.disconnect();
    document.fonts?.removeEventListener?.("loadingdone", onFontsLoaded);
    clearTextCaches();
    window.removeEventListener("keydown", windowKey, true);
    window.removeEventListener("keyup", windowKeyUp, true);
    window.removeEventListener("blur", clearWhipInput);
    document.removeEventListener("visibilitychange", onHide);
    document.removeEventListener("rotateguardchange", onRotateGuardChange);
    window.removeEventListener("resize", measureView);
    signal?.removeEventListener("abort", abort);
    root.remove();
    active.delete(host);
    resetBgmTempo();
    if (window.__camelRace === debug) delete window.__camelRace;
    if (currentBgm() === CAMEL_RACE_BGM) playBgm(bgmBefore);
    try { previousFocus?.focus?.(); } catch { /* 元の要素が無い */ }
    finish(summary(completed));
  };
  const abort = () => cleanup(runs.length > 0);
  signal?.addEventListener("abort", abort, { once: true });
  // ゴールした後の「やめる」は、閉じずに結果へ進む（走り切った記録を捨てない）。
  closeButton.addEventListener("click", () => { if (phase === "goal") { sfx("click"); openResult(); return; } if (phase === "race" || phase === "countdown") { openPause(); return; } sfx("cancel"); cleanup(runs.length > 0); });
  // ゴールの余韻は、少し見せた後なら画面のタップ・Space で飛ばせる。
  const skipGoal = () => { if (phase === "goal" && goalReal >= FEEL.goalSkipAfter) openResult(); };
  stageNode.addEventListener("pointerdown", event => { if (phase === "goal" && !event.target.closest?.("button")) skipGoal(); });
  /** 走り切った走は、ゴールした瞬間に記録へ入れる（余韻の途中で閉じても残る）。大会の解放もここで決まる。 */
  const commitRun = () => {
    if (committed || !race?.finished) return committed;
    committed = { ...scoreRace(race), seed: race.seed };
    runs.push(committed);
    // 段の開き方は全ミニゲーム共通（ひとつ下の段のクリア＝その大会で3位以内・#4195 M-35）
    if (committed.cup === "rookie" && camelCupQualified(committed)) unlocked.add("standard");
    if (committed.cup === "standard" && camelCupQualified(committed)) unlocked.add("expert");
    return committed;
  };

  // ---- 進行 -----------------------------------------------------------------------------------------
  /**
   * 一時停止（#178「必ず飛ばせるように、止められるように」）。レースの時計・輪・演出を止め、カードから つづける／最初からやり直す／やめる。
   * つづけると、3・2・1 を数える間は止まったままで、同じ所から走り出す（戻った瞬間に輪を逃さない）。
   */
  function openPause() {
    if (paused || !race || (phase !== "race" && phase !== "countdown")) return;
    paused = true; root.dataset.paused = "true"; resumeLead = 0;
    clearWhipInput(); resetBgmTempo();
    const resume = el("button.btn.primary", { type: "button", text: "つづける", dataset: { test: "camel-resume" }, onclick: () => { sfx("select"); resumeRace(); } });
    const restart = el("button.btn", { type: "button", text: "最初からやり直す", dataset: { test: "camel-restart" }, onclick: () => { sfx("select"); startRace(); } });
    const quit = el("button.btn", { type: "button", text: "やめる", dataset: { test: "camel-pause-quit" }, onclick: () => { sfx("cancel"); cleanup(runs.length > 0); } });
    sheet.replaceChildren(el("div.camel-card.camel-pause-card", { dataset: { test: "camel-paused" } }, [
      el("p.camel-eyebrow", { text: "PAUSE" }), el("h2", { text: "一時停止" }),
      el("p", { text: "レースは止まっている。つづけると、3・2・1 のあとに走り出す。" }),
      el("div.camel-card-actions", allowRetry ? [resume, restart, quit] : [resume, quit]),
    ]));
    sheet.hidden = false;
    resume.focus({ preventScroll: true });
    announce("一時停止。");
  }
  function resumeRace() {
    if (!paused) return;
    paused = false; delete root.dataset.paused;
    sheet.hidden = true; sheet.replaceChildren();
    if (phase === "race") { resumeLead = Math.max(0, FEEL.pauseLead); resumeShown = -1; }
    last = null;
    root.focus({ preventScroll: true });
    announce("再開。");
  }
  pauseButton.addEventListener("click", () => { sfx("click"); openPause(); });
  /** 最初の1本だけ、走りながら教える（#171「How to Play」・#085「自然なチュートリアル」）。声 → ムチ → 離す の順に、できたら次へ。 */
  function coachTick() {
    if (!coach || coach.step === "voice" || coach.step === "done") return;
    const player = race.player;
    if (coach.step === "whip") {
      if (player.whipping) { coach.step = "release"; signalButton.dataset.coach = "off"; }
      else if (inSpurt(race)) { coach.step = "done"; signalButton.dataset.coach = "off"; } // スパートはいつもの声が教える
      else if (race.t >= coach.due && coach.asked < 2) { coach.asked += 1; coach.due = race.t + 10; say(CALLS.coachWhip, true); signalButton.dataset.coach = "on"; }
    } else if (coach.step === "release") {
      if (!player.whipHeld) coach.step = "done"; // 自分で離せた
      else if (player.whipping && player.stamina < FEEL.coachRelease) { say(CALLS.coachRelease, true); coach.step = "done"; }
    }
  }
  /** 遊び方。back があれば「？」から開いた読み直しで、最後のページと「閉じる」で元のカードへ戻る（レースは始めない）。 */
  function openTutorial(page = 0, back = null) {
    setPhase("tutorial");
    const step = TUTORIAL[page];
    if (TUTORIAL[page + 1]) void tutorialArt(TUTORIAL[page + 1]);
    const lastPage = page === TUTORIAL.length - 1;
    const next = el("button.btn.primary", { type: "button", text: lastPage ? back ? "閉じる" : "スタート" : "次へ", dataset: { test: "camel-tutorial-next" },
      onclick: () => { sfx(lastPage && !back ? "select" : "click"); lastPage ? back ? back() : startRace() : openTutorial(page + 1, back); } });
    const skip = back ? el("button.btn.ghost", { type: "button", text: "閉じる", dataset: { test: "camel-tutorial-close" }, onclick: () => { sfx("cancel"); back(); } })
      : el("button.btn.ghost", { type: "button", text: "とばしてスタート", dataset: { test: "camel-tutorial-skip" }, onclick: () => { sfx("select"); startRace(); } });
    // 本文は一言。「くわしく」で細かい決まりに替わり、もう一度押すと戻る
    const bodyNode = el("p.camel-tutorial-text", { text: step.body, dataset: { test: "camel-tutorial-text" } });
    const moreButton = el("button.camel-more", { type: "button", text: "くわしく", "aria-pressed": "false", dataset: { test: "camel-tutorial-more" },
      onclick: () => { const open = moreButton.getAttribute("aria-pressed") !== "true"; sfx("click"); moreButton.setAttribute("aria-pressed", String(open)); bodyNode.textContent = open ? step.more : step.body; bodyNode.dataset.more = String(open); } });
    sheet.replaceChildren(el("div.camel-card.camel-tutorial", { dataset: { test: "camel-tutorial", page: String(page) } }, [
      // 遊び方の絵（CR-UI11・#3046）。読めなければアイコンに戻す。
      el("div.camel-tutorial-visual", [
        el("div.camel-tutorial-icon", { dataset: { kind: step.icon }, html: ICONS[step.icon] }),
        el("img.camel-tutorial-art", { src: imgFileUrl(`ui/camel_race/ui/${step.art}.webp`), alt: "", dataset: { test: "camel-tutorial-art" },
          // 先読み済みなら初フレームから表示し、未読込時だけ読み終えてから出す（仮アイコンのちらつきを防ぐ）。
          style: { opacity: preloadedTutorialArt.has(step.art) ? "1" : "0" },
          onload: event => { event.currentTarget.style.opacity = "1"; },
          onerror: event => { event.currentTarget.remove(); } }),
      ]),
      el("div.camel-tutorial-body", [
        el("p.camel-eyebrow", { text: `HOW TO PLAY  ${page + 1} / ${TUTORIAL.length}` }),
        el("h2", { text: step.title }), bodyNode,
        el("div.camel-steps", { "aria-hidden": "true" }, TUTORIAL.map((_, i) => el("i", { class: i === page ? "on" : null }))),
      ]),
      el("div.camel-card-actions", lastPage ? [moreButton, next] : [moreButton, skip, next]),
    ]));
    sheet.hidden = false;
    next.focus();
  }
  function openRaceGuide(back = null) {
    if (portraitNow()) {
      // 時計は始めず、説明に使う本物のボタンとゲージだけ先に見せる。
      setPhase("tutorial");
      sheet.hidden = true;
      controls.hidden = false;
      hudNode.hidden = false;
      const previousCue = voiceButton.dataset.cue;
      const onClose = () => { renderVoiceCue(previousCue); (back || startRace)(); };
      if (controlsGuide.open({ onClose, finishLabel: back ? "閉じる" : "スタート", skipLabel: back ? "とばす" : "とばしてスタート" })) return;
    }
    openTutorial(0, back);
  }
  /** カードの右上の「？」: 遊び方を読み直し、閉じると back で元のカードへ戻る。 */
  const helpButton = back => el("button.camel-help", { type: "button", text: "？", "aria-label": "遊び方を見る", dataset: { test: "camel-help" },
    onclick: () => { sfx("click"); openRaceGuide(back); } });
  /** その大会の自己ベスト（保存された記録と、この訪問で走った分の高い方。無ければ -1）。札に出して、越える目標にする。 */
  const cupBest = (id, records = runs) => {
    const saved = cupRecords[id]?.best?.total ?? (best?.cup === id ? best.total : null);
    return Math.max(-1, Number.isFinite(saved) ? Math.round(saved) : -1, ...records.filter(run => run.cup === id).map(run => run.total));
  };
  function openCups() {
    setPhase("cups");
    hudNode.hidden = true;
    // 時間の決まり（下の小さな文）は、スマホでは札に出さず title で読む（#2729）
    sheet.replaceChildren(el("div.camel-card.camel-cup-card", { title: CUP_TIME_NOTE, dataset: { test: "camel-cups" } }, [
      el("p.camel-eyebrow", { text: "HABIBA RACING CLUB" }),
      el("h2", { text: "ハビーバと、次の大会へ" }),
      el("p", { text: "入門（初級）・標準（中級）・上級の三段階。上級大会で3位以内なら火種がひとつ（一度だけ）。" }),
      el("p.camel-cup-rule", { text: `${TIER_RULE_LINE}。${PLAY_RULES.practice}`, dataset: { test: "camel-tier-rule" } }),
      el("div.camel-cups", CAMEL_CUPS.map((cup, index) => {
        const enabled = unlocked.has(cup.id);
        const mastered = cupRecords[cup.id]?.mastered || runs.some(run => cup.id === "standard" ? camelMastered(run) : cup.id === "expert" && camelExpert(run));
        // 上級大会の3位以内＝上級クリア（#3779）。称号（名調教師）はその先の目標
        const topCleared = cup.id === "expert" && (cupRecords.expert?.qualified || runs.some(run => run.cup === "expert" && camelCupQualified(run)));
        const tier = camelCupTier(cup.id);
        return el("button.camel-cup", { type: "button", disabled: !enabled,
          dataset: { test: "camel-cup", cup: cup.id }, onclick: () => { sfx("select"); selectedCup = cup.id; startRace(); } }, [
          // 大会の紋章（CR-WD08・#3217）。読めなければ札は文字だけ。
          el("img.camel-cup-badge", { src: imgFileUrl(`ui/camel_race/world/cup-${cup.id}.webp`), alt: "", dataset: { test: "camel-cup-badge" },
            onerror: event => { event.currentTarget.remove(); } }),
          el("small", { text: tier ? `${TIER_LABEL[tier]} · CUP 0${index}` : "PRACTICE", dataset: { test: "camel-cup-tier", tier: tier || "" } }),
          el("strong", { text: cup.name }), el("span", { dataset: { test: "camel-cup-length" }, text: `${cup.length.toLocaleString("ja-JP")}m・4頭${cupBest(cup.id) >= 0 ? `・ベスト ${cupBest(cup.id)}点` : ""}` }),
          el("span", { text: enabled ? cup.note : `${cup.id === "standard" ? "入門" : "標準"}大会3位以内（${TIER_LABEL[cup.id === "standard" ? "easy" : "normal"]}クリア）で解放` }),
          el("b", { text: mastered ? cup.id === "expert" ? "砂漠の名調教師" : "中級認定済み" : topCleared ? "上級クリア済み" : enabled ? "出走する →" : "未解放" }),
        ]);
      })),
      el("small.camel-cup-note", { text: CUP_TIME_NOTE }),
      helpButton(openCups),
    ]));
    sheet.hidden = false;
    sheet.querySelector(".camel-cup:not(:disabled)")?.focus();
  }
  function startRace() {
    clearWhipInput();
    armCamelAudio();
    playBgm(CAMEL_RACE_BGM);
    resetBgmTempo();
    sheet.hidden = true; sheet.replaceChildren();
    race = createRace({ seed: rivalSeed(), cup: selectedCup });
    raceCamels = [race.player, ...race.rivals];
    racersById = Object.fromEntries(raceCamels.map(camel => [camel.id, camel]));
    duel = new CamelRaceDuel();
    duelMix = 0; duelPan = 0; duelScale = 1; duelFocusPan = 0; duelPivotY = 0;
    camelsByLane = LANES.map(lane => raceCamels.find(camel => camel.id === lane.id));
    updateRaceRows();
    clockNode.querySelector(".camel-clock-sub").textContent = `${camelCup(selectedCup).name} ${race.length.toLocaleString("ja-JP")}m・4頭`;
    clearDust(); confetti.length = 0; sparks.length = 0; waves.length = 0; floaters.length = 0;
    lastStaminaNotice = -99;
    whip = 0; spurtShown = false; goalAt = 0; settleTimer = 0;
    slow = 0; goTime = -1; combo = 0; spurtTint = 0; lastCallAt = -9; lastPosition = 0; leaderId = null; marks = new Set();
    hitStop = 0; lunge = 0; lungeGoal = 0; jockeyPop = 0; glow = 0; goalReal = 0; committed = null; whipDown = false;
    shakeFx.t = 0; flashFx.t = 0; stretches.clear(); trembles.clear(); hitMarks.length = 0; whipSince = 0; whipWas = false;
    paused = false; frozen = false; resumeLead = 0; targetId = null; delete root.dataset.paused; signalButton.dataset.coach = "off";
    camShift = 0; lastStride = -1; hajimeTextTimer = 0;
    frameX = PLAYER_SCREEN_X; draftFx = 0; duelFx = null; closingAt = -99; margins = null; puffMarks.clear();
    signalButton.classList.remove("held");
    // 2本目からは合図を短く（3・2・1 の並びのまま速く数える）。もう一度走るまでの待ちを詰める。
    countdownTotal = raceCount > 0 ? clamp(FEEL.countdownRetry, 0.3, RACE.countdown) : RACE.countdown; raceCount += 1;
    countdownLeft = countdownTotal; countdownShown = -1; last = null;
    // 遊び方から入った最初の1本は、走りながら教える（最初の輪はゆっくり見せ、当てたらムチ、入れたら離し時）。
    coach = tutorial && raceCount === 1 ? { step: "voice", tries: 0, due: 0, asked: 0 } : null;
    setPhase("countdown");
    measureView();
    announce("まもなくスタート。手前の金のゼッケンが自分のラクダ（ハビーバ）。");
    say(CALLS.intro, true);
    hajime("よし、いくぞ", "serious", Math.min(2.4, countdownTotal));
    root.focus({ preventScroll: true });
    buildStandings();
    renderStandings();
    updateHud(true);
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
  }
  function frame(now) {
    if (done) return;
    raf = requestAnimationFrame(frame);
    if (rotateGuarded() || paused || frozen) { last = now; return; } // 一時停止の間は時計も演出も進めない（最後のコマが残る）
    if (last === null) last = now;
    let dt = Math.min(0.1, (now - last) / 1000) * timeScale;
    last = now;
    if (phase === "countdown") {
      countdownLeft -= dt;
      const shown = Math.ceil(countdownLeft / countdownTotal * 3 - 1e-9);
      if (shown !== countdownShown) {
        countdownShown = shown;
        // 数字が替わるたびに、字を出し直して弾ませる（以前は「3」の時だけ弾み、2・1 は字が替わるだけだった）。
        countdownNode.classList.remove("show"); void countdownNode.offsetWidth;
        if (shown > 0) { countdownNode.textContent = String(shown); countdownNode.dataset.word = String(shown); countdownNode.classList.add("show"); sfx("count"); }
        else {
          countdownNode.textContent = "GO!"; countdownNode.dataset.word = "go"; countdownNode.classList.add("show"); sfx("count"); sfx("reelLever"); setPhase("race"); goTime = 0;
          announce("スタート。左のボタンに「今！」と出たら声をかける。"); setTimeout(() => { if (countdownNode.dataset.word === "go") countdownNode.classList.remove("show"); }, 450);
          say(CALLS.go, true);
          // 柵が上がって4頭が一斉に飛び出す: 体が前へ伸び、蹄で画面が縦に揺れ、足元から砂が爆ぜる。
          setShake("go"); kick(14);
          for (const lane of LANES) setStretch(lane.id, FEEL.stretchGo);
          if (whipDown) onWhip(true); // 押したまま GO を迎えたムチは、そのまま入る
          if (!reducedMotion) {
            for (const lane of LANES) for (let i = 0; i < puffCount(14); i++) {
              addDust({ lane: lane.id, x: playerX() - 20 + Math.random() * 60, y: lane.y + 26 * lane.scale, r: 8 + Math.random() * 14, a: 0.65, vx: -(140 + Math.random() * 160), vy: -(20 + Math.random() * 50), s: lane.scale });
            }
            const suv = suvPosition();
            for (let i = 0; i < puffCount(6); i++) {
              addDust({ lane: "suv", x: suv.x - 60 + Math.random() * 40, y: suv.y + 26, r: 10 + Math.random() * 12, a: 0.4, vx: -(160 + Math.random() * 120), vy: -(12 + Math.random() * 24), s: 1 });
            }
          }
        }
      }
    } else if (phase === "race") {
      // 止め: レースの時計を進めない（輪も止まる）。声・ムチの入力と、火花・揺れは止めない。
      let acc = dt;
      if (hitStop > 0) { const used = Math.min(hitStop, acc); hitStop -= used; acc -= used; }
      // 一時停止から戻る時は、3・2・1 を数える間は止まったまま（押したムチは覚えておく）。
      if (resumeLead > 0) {
        resumeLead -= dt; acc = 0;
        const shown = resumeLead > 0 ? Math.ceil(resumeLead / Math.max(0.01, FEEL.pauseLead) * 3) : 0;
        if (shown !== resumeShown) {
          resumeShown = shown; countdownNode.classList.remove("show"); void countdownNode.offsetWidth;
          if (shown > 0) { countdownNode.textContent = String(shown); countdownNode.dataset.word = String(shown); countdownNode.classList.add("show"); sfx("count"); }
          else if (whipDown) onWhip(true);
        }
      }
      // 最初の1本の最初の輪は、縮む間だけレース全体をゆっくりにして見せる（4頭とも同じだけ遅くなるので、有利不利は無い）。
      if (coach?.step === "voice") { const cue = activeCue(race); if (cue && cue.dt < CUE.good) acc *= clamp(FEEL.coachSlow, 0.1, 1); }
      while (acc > 0 && hitStop <= 0 && !race.finished) {
        // 自動操作（テスト・デモ）は早回しでも輪を逃さないよう、モデルの1歩ごとに判断する。
        if (pilotPolicy) {
          const action = pilotPolicy(race) || {};
          if (action.voice) onVoice();
          onWhip(!!action.whip);
        }
        const step = Math.min(acc, 1 / 60); stepRace(race, step); acc -= step;
      }
      consumeEvents();
      updateRaceRows();
      if (!race.finished) duel.update(race.t, raceRows);
      watchRace();
      coachTick();
      if (race.finished) {
        setPhase("goal");
        goalAt = 0;
        const rank = race.rank;
        margins = finishMargins(race);
        commitRun();
        // 着差: 1着なら2着との差、それ以外はすぐ前の相手との差。0.15秒以内は写真判定。
        const edge = rank === 1 ? margins.behind : margins.ahead;
        const photo = !!edge && edge.seconds <= 0.15;
        showBanner(`${rank}着`, rank === 1 ? "goal" : "goal-place", 2.6,
          edge ? `${photo ? "写真判定 ・ " : ""}${edge.name}と ${edge.seconds.toFixed(2)}秒差` : "", "goal");
        sfx(rank === 1 ? "fanfare" : rank <= 3 ? "jingle" : "crowd", FEEL.se.goal);
        say(photo && rank === 1 ? `${CALLS.photo} ${CALLS.finish[0]}` : CALLS.finish[rank - 1] || CALLS.finish.at(-1), true);
        hajime(["やったー！", "くそっ、あと少し！", "まだまだ……", "うそだろ……"][rank - 1] || "……", rank === 1 ? "smile" : rank === 4 ? "sad" : "serious", 3);
        if (!reducedMotion) {
          // ゴールの瞬間: 一瞬止まり、暗く落ちてから白く光り、揺れ、少しのあいだスローで線を越える。
          slow = FEEL.goalSlow; stop(FEEL.stopGoal); setShake("goal"); setFlash("goal");
          const pieces = rank === 1 ? 110 : rank <= 3 ? 60 : 0;
          const hues = rank === 1 ? [45, 50, 38, 0, 200] : [45, 30, 200, 120];
          for (let i = 0; i < pieces; i++) confetti.push({ x: W / 2 + (Math.random() - 0.5) * 900, y: -20 - Math.random() * 260, vx: (Math.random() - 0.5) * 80, vy: 120 + Math.random() * 180, rot: Math.random() * 6, hue: hues[i % hues.length] });
        }
      }
    } else if (phase === "goal") {
      // ゴール後は見た目だけ走り続ける（モデルは止まる）。最初の約1秒はスロー。
      let run = dt;
      if (hitStop > 0) { const used = Math.min(hitStop, run); hitStop -= used; run -= used; }
      const rate = slow > 0 ? FEEL.goalSlowRate : 1;
      if (slow > 0) slow -= run;
      goalAt += run * rate; goalReal += dt;
      if (goalAt > FEEL.goalAfter) openResult();
    }
    if (phase === "race" && race && !race.finished) {
      setBgmPlaybackRate(camelRaceBgmRate(race.player.speed));
      tickBgmPlaybackRate(dt);
    } else {
      resetBgmTempo();
    }
    animate(dt);
    animateDuelView(dt);
    draw();
  }
  function consumeEvents() {
    for (const event of race.events) {
      if (event.kind === "voice" && event.type === "lost") {
        combo = 0; sfx("miss", FEEL.se.lost); showFeedback("見送った……", "lost"); setStretch("player", FEEL.squashMiss);
        // 教えている輪を逃したら、次の輪でもう一度（決めた回数まで）。それでも当たらなければ先へ進む。
        if (coach?.step === "voice") {
          coach.tries += 1;
          if (coach.tries >= FEEL.coachTries) { coach.step = "whip"; coach.due = race.t + 1.2; } else if (coach.tries === 1) say(CALLS.coachVoice, true);
        }
      }
      else if (event.kind === "whip" && event.type === "empty") {
        // ムチが止まった瞬間: 一瞬止まって暗く沈み、体が縮む（それまでは計器の色が変わるだけで、気づきにくかった）。
        sfx("miss", FEEL.se.whipEmpty); stop(FEEL.stopWhipEmpty); setTremble("whipEmpty", "player"); setShake("whipEmpty"); setFlash("whipEmpty"); setStretch("player", FEEL.squashEmpty); kick(FEEL.kickEmpty);
        floaters.push({ text: "ムチが止まった……", kind: "down", row: 1, age: 0, life: 1.3 });
        flashButton(signalButton, "miss"); hajime("くっ……", "surprise", 1);
      }
      else if (event.kind === "whip" && event.type === "ready") {
        // ムチがまた使えるようになった合図（音・ボタンの光・文字）。
        sfx("good", FEEL.se.whipReady); flashButton(signalButton, "boost");
        floaters.push({ text: "ムチ、いける！", kind: "up", row: 1, age: 0, life: 1.1 });
      }
      else if (event.kind === "spurt" && !spurtShown) {
        spurtShown = true; showBanner("", "spurt", 1.6, "", "last-spurt"); announce("ラストスパート。ムチを押し続けるなら今。");
        say(CALLS.spurt, true); sfx("slotBonus"); if (Math.random() < 0.3) playCamelRaceSe("grunt");
        setShake("spurt");
        if (!reducedMotion) spurtTint = 1;
      }
      else if (event.kind === "stamina" && event.type === "exhausted") { showBanner("息が切れた", "tired", 1.2); say(CALLS.tired, true); }
      else if (event.kind === "draft" && event.type === "in") {
        // 風よけに入った: 最初の一度だけファーリスが教える。以後は足元の風と息のゲージで分かる。
        if (!taught.has("draft") && race.t > 3) { taught.add("draft"); say(CALLS.draft(rivalName(event.who)), true); }
      }
      else if (event.kind === "duel") {
        const name = rivalName(event.who);
        const rivalNow = race.rivals.find(r => r.id === event.who), mine = laneOf("player"), theirs = laneOf(event.who);
        const between = rivalNow && theirs ? { x: (playerX() + screenX(rivalNow)) / 2 + 30, y: (mine.y + theirs.y) / 2 - 62 * BODY } : null;
        if (event.type === "start") {
          duelFx = { who: event.who, age: 0 };
          floaters.push({ text: "競り合い！", kind: "duel", age: 0, life: 1.2, at: race.t });
          // スパートの角笛と同じ録音を高く短く鳴らして聞き分ける。並んだ瞬間に一瞬止まり、相手が体を伸ばして粘る。
          sfx("slotBonus", FEEL.se.duelStart); hajime("負けるな！", "excited", 1.2);
          stop(FEEL.stopDuelStart); setTremble("duelStart", event.who, "player"); setShake("duelStart"); setStretch(event.who, FEEL.stretchRivalDuel);
          if (!taught.has("duel")) { taught.add("duel"); say(CALLS.duel(name), true); }
          announce(`${name}と競り合い。声を当てるかムチで抜く。`);
        } else {
          duelFx = null;
          const won = event.type === "won";
          floaters.push({ text: won ? "競り勝った！" : "粘られた……", kind: won ? "up" : "down", age: 0, life: 1.3, at: race.t });
          if (won) {
            // 競り勝ち: レースの中でいちばん大きい止め。暗く落ちてから白く光り、相手は縮んで下がる。
            sfx("reelWin", FEEL.se.duelWon); sfx("perfect", { gain: 0.8, rate: 1.3 });
            stop(FEEL.stopDuelWon); setTremble("duelWon", event.who, "player"); setFlash("duelWon"); setShake("duelWon"); setStretch(event.who, FEEL.squashRivalLost); kick(FEEL.kickPass);
            if (between) mark("duelWon", between, [255, 250, 235]); // 2頭の間（競り合っていた所）から
            if (!taught.has("duelWon")) { taught.add("duelWon"); say(CALLS.duelWon(name), true); }
          } else {
            sfx("miss", FEEL.se.duelHeld); setShake("passed");
            if (!taught.has("duelHeld")) { taught.add("duelHeld"); say(CALLS.duelHeld(name)); }
          }
        }
      }
    }
    race.events.length = 0;
  }
  const rivalName = id => RIVAL_PROFILES.find(profile => profile.id === id)?.name || "相手";
  function updateRaceRows() {
    raceRows = standings(race);
    playerPosition = raceRows.find(row => row.id === "player").position;
  }
  /** 順位の入れ替わり・先頭の交代・半分と残り100mを見て、ファーリスの声と「抜いた」の文字を出す。 */
  function watchRace() {
    const rows = raceRows, position = playerPosition;
    // 目の前の相手（すぐ前を走る1頭）。名札に「あと○m」を出して、次に抜く相手と距離をいつも見せる（#023「目の前に吊られたごほうび」）。
    const ahead = position > 1 ? rows[position - 2] : null;
    targetId = ahead && ahead.finishedAt === null ? ahead.id : null;
    // 出だしの3秒は4頭が団子なので数えない。並走で行ったり来たりしても、文字は0.8秒に1回まで。
    if (race.t < 3) { lastPosition = position; leaderId = rows[0].id; return; }
    // 変わった順位は、前の知らせから0.8秒たつまで持ち越す（並走の行ったり来たりをまとめる）。
    const quiet = (floaters.at(-1)?.at ?? -9) < race.t - 0.8;
    if (position !== lastPosition && quiet) {
      const up = position < lastPosition;
      const other = rows[up ? position : position - 2]; // 入れ替わった相手（自分の1つ後ろ／前）
      floaters.push({ text: up ? `${position}位 ▲` : `${position}位 ▼`, kind: up ? "up" : "down", age: 0, life: 1.3, at: race.t });
      if (up) {
        // 抜いた瞬間: 一瞬止まり、横に揺れて前へ出る。先頭に立った時は音を高く大きく。
        // 止めの長さは出来事の大きさで変える（先頭に立つ方が長い。#047 の「強さ×係数」）。抜かれた相手が大きく、自分は小さく震える。
        sfx("reelWin", position === 1 ? FEEL.se.lead : FEEL.se.pass); stop(position === 1 ? FEEL.stopLead : FEEL.stopPass); setTremble("pass", other?.id, "player"); setShake("pass"); kick(FEEL.kickPass);
        if (position === 1) say(CALLS.lead, true); else if (other) say(CALLS.pass(other.name));
      } else { sfx("reelWin", FEEL.se.passed); setShake("passed"); if (other) say(CALLS.passed(other.name)); } // 抜かれた音は同じ録音を低く小さく
      lastPosition = position;
    }
    if (rows[0].id !== leaderId) {
      if (leaderId && rows[0].id !== "player") say(CALLS.leader(rows[0].name));
      leaderId = rows[0].id;
    }
    const left = race.length - race.player.distance;
    // すぐ後ろ（2〜8m）に付かれて先頭を走っている時は、たまに知らせる（後ろの相手は画面の左で見えにくい）。
    const shadow = position === 1 && rows[1] ? race.player.distance - rows[1].distance : 99;
    if (shadow > 2 && shadow < 8 && race.t - closingAt > 14 && race.t > 8 && !inSpurt(race)) { closingAt = race.t; say(CALLS.closing(rows[1].name)); }
    if (!marks.has("half") && race.player.distance >= race.length / 2) { marks.add("half"); say(CALLS.half); }
    if (!marks.has("last100") && left <= 100) { marks.add("last100"); say(CALLS.last100, true); }
  }
  function animate(dt) {
    if (feedbackTimer > 0 && (feedbackTimer -= dt) <= 0) feedback.classList.remove("show");
    if (bannerTimer > 0 && (bannerTimer -= dt) <= 0) banner.classList.remove("show");
    whip = race?.player.whipping && phase === "race" ? 1 : Math.max(0, whip - dt * 2.4);
    if (shakeFx.t > 0) shakeFx.t = Math.max(0, shakeFx.t - dt);
    if (flashFx.t > 0) flashFx.t = Math.max(0, flashFx.t - dt);
    if (glow > 0) glow = Math.max(0, glow - dt);
    if (jockeyPop > 0) jockeyPop = Math.max(0, jockeyPop - dt);
    frameCount += 1;
    if (hitStop <= 0 && trembles.size) trembles.clear();
    for (let i = hitMarks.length - 1; i >= 0; i--) { hitMarks[i].age += dt; if (hitMarks[i].age >= hitMarks[i].life) hitMarks.splice(i, 1); } // 止めの間も動く
    // ムチの腕は、入った最初のコマで振りかぶった姿になる（#049「かまえは瞬時に極端に」）。
    const whipNow = !!race?.player.whipping && phase === "race";
    if (whipNow && !whipWas) whipSince = race.t;
    whipWas = whipNow;
    // 潰し伸ばしと前へ出る動きは、止めの間は当たった姿のまま持ち、明けてから動く。
    if (hitStop <= 0) {
      for (const [id, item] of stretches) { item.t -= dt; if (item.t <= 0) stretches.delete(id); }
      lunge += (lungeGoal - lunge) * Math.min(1, dt * FEEL.lungeAttack);
      lungeGoal *= Math.exp(-dt * FEEL.lungeDecay);
      if (Math.abs(lungeGoal) < 0.2 && Math.abs(lunge) < 0.2) { lungeGoal = 0; lunge = 0; }
    }
    if (hajimeTextTimer > 0) hajimeTextTimer -= dt;
    if (race && phase === "race") {
      // 速いほど前へ（最大120px）、遅いと後ろへ。カメラはゆっくり追いつく。
      const target = reducedMotion ? 0 : clamp((race.player.speed - PLAYER.base) * 12, -24, 60);
      camShift += (target - camShift) * Math.min(1, dt * 2.2);
      // 群れを収める: 前にいる相手（50m以内）と後ろの相手（40m以内）の遠い方へ、画面の余白を寄せる。
      let ahead = 0, behind = 0;
      for (const rival of race.rivals) {
        const gap = rival.distance - race.player.distance;
        if (gap > 0 && gap < 50) ahead = Math.max(ahead, gap); else if (gap < 0 && gap > -40) behind = Math.max(behind, -gap);
      }
      const frame = clamp(PLAYER_SCREEN_X - (ahead - behind) * FRAME_X.perMeter, FRAME_X.min, FRAME_X.max);
      frameX += (frame - frameX) * Math.min(1, dt * 0.9);
      draftFx += ((race.player.drafting ? 1 : 0) - draftFx) * Math.min(1, dt * 4);
      if (duelFx) duelFx.age += dt;
      // 蹄の音: 自分のラクダの一完歩ごと。速くなるほど詰まって聞こえる。
      const stride = Math.floor(race.player.distance / 4.5);
      // ずっと鳴る音なので小さく（声の判定・ムチより下）。速いほど少し高い。
      if (stride !== lastStride) {
        // 同じ音が同じ高さで続くと機械的に聞こえるので、1歩ごとに高さと大きさを少しばらつかせる（#032）。
        if (lastStride >= 0) {
          const hoof = FEEL.se.hoof, base = clamp(hoof.rateMin + (race.player.speed - 17) / 8 * (hoof.rateMax - hoof.rateMin), hoof.rateMin, hoof.rateMax);
          sfx("hoof", { gain: hoof.gain * (1 + (Math.random() * 2 - 1) * hoof.gainJitter), rate: base * (1 + (Math.random() * 2 - 1) * hoof.jitter) });
        }
        lastStride = stride;
      }
    }
    spurtTint = Math.max(0, spurtTint - dt * 0.8);
    if (goTime >= 0) goTime += dt;
    if (callTimer > 0 && (callTimer -= dt) <= 0) callNode.classList.remove("show");
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i]; p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.vx *= 1 - dt * 2;
      if (p.age >= p.life) sparks.splice(i, 1);
    }
    for (let i = waves.length - 1; i >= 0; i--) { const w = waves[i]; w.age += dt; w.r += 220 * dt; if (w.age >= w.life) waves.splice(i, 1); }
    for (let i = floaters.length - 1; i >= 0; i--) { const f = floaters[i]; f.age += dt; if (f.age >= f.life) floaters.splice(i, 1); }
    if (race && (phase === "race" || phase === "goal")) {
      standingsStamp += dt;
      if (standingsStamp > 0.25) { standingsStamp = 0; renderStandings(); }
      updateHud();
      if (!reducedMotion) {
        const boosting = race.player.whipping;
        const openDust = goTime >= 0 && goTime < 2.5 ? 0.72 : 1;
        for (const camel of raceCamels) {
          const lane = laneOf(camel.id);
          const sx = screenX(camel);
          if (sx < -80 || sx > W + 80) continue;
          const me = camel.id === "player", big = me && boosting ? 1.6 : 1;
          if (kickedUp(camel.id, viewDistance(camel), (DUST_ART.step * openDust) / Math.min(big, DUST_ART.whipStep))) {
            addDust({ lane: camel.id, x: sx - 30 * lane.scale * BODY, y: lane.y + 10, r: (6 + Math.random() * 8) * big * BODY, a: 0.44, vx: -(130 + Math.random() * 90) * big, vy: -(14 + Math.random() * 18), s: lane.scale });
          }
          // 調子がいい間（調子の棒4本以上）は、自分の足元から金の粒がこぼれる。
          if (me && phase === "race" && race.player.rhythm >= 0.75 && Math.random() < 0.6) {
            sparks.push({ x: sx - 10 + Math.random() * 40, y: lane.y + 20 + Math.random() * 12, vx: -(80 + Math.random() * 80), vy: -(20 + Math.random() * 40), life: 0.5, age: 0, color: [255, 214, 102], r: 2 + Math.random() * 1.5 });
          }
        }
        const suv = suvPosition();
        if (kickedUp("suv", viewDistance(race.player), DUST_ART.suvStep * openDust)) {
          addDust({ lane: "suv", x: suv.x - 70, y: suv.y + 26, r: 10 + Math.random() * 12, a: 0.34, vx: -(170 + Math.random() * 100), vy: -(10 + Math.random() * 20), s: 1 });
        }
      }
    }
    for (const list of dustByLane.values()) {
      for (let i = list.length - 1; i >= 0; i--) {
        const puff = list[i];
        puff.x += puff.vx * dt; puff.y += puff.vy * dt; puff.r += 22 * dt; puff.a -= 0.55 * dt;
        if (puff.a <= 0) list.splice(i, 1);
      }
    }
    for (let i = confetti.length - 1; i >= 0; i--) {
      const piece = confetti[i];
      piece.x += piece.vx * dt; piece.y += piece.vy * dt; piece.rot += dt * 4;
      if (piece.y > H + 20) confetti.splice(i, 1);
    }
  }
  // 絵の砂煙は、走った距離が step m 進むごとに1つ（ぼかしの円は従来どおり毎フレーム）。バーストは数を減らす。
  const puffMarks = new Map();
  const kickedUp = (id, distance, step) => {
    if (!art?.blenderDust && !art?.dust) return true;
    const mark = Math.floor(distance / step);
    if (puffMarks.get(id) === mark) return false;
    puffMarks.set(id, mark);
    return true;
  };
  const puffCount = n => art?.blenderDust || art?.dust ? Math.ceil(n / DUST_ART.burst) : n;
  const laneOf = id => LANES_BY_ID[id];
  // 見た目の位置（モデルはゴールで止まるが、画面では線を越えてからゆっくり速度を落として走り続ける）。
  const coast = (speed, since) => {
    if (!(since > 0)) return 0;
    const decel = 5, trot = 4, stop = Math.max(0, (speed - trot) / decel), a = Math.min(since, stop);
    return speed * a - 0.5 * decel * a * a + trot * Math.max(0, since - stop);
  };
  const afterGoal = () => (phase === "goal" || phase === "result") ? goalAt : 0;
  const viewDistance = camel => {
    if (!race) return 0;
    if (camel.finishedAt !== null) return camel.distance + coast(camel.speed, race.t + afterGoal() - camel.finishedAt);
    return camel.distance + camel.speed * afterGoal();
  };
  const screenX = camel => PLAYER_SCREEN_X + (viewDistance(camel) - camAt) * PX_PER_M;
  function animateDuelView(dt) {
    if (reducedMotion || (!duel.pair && duelMix === 0)) return;
    if (duel.pair) {
      const [a, b] = duel.pair;
      const middle = (racersById[a].distance + racersById[b].distance) / 2;
      const pan = basePlayerX() - viewCx() + (middle - race.player.distance) * PX_PER_M;
      const pivotY = (laneOf(a).y + laneOf(b).y) / 2 + 110;
      const follow = duelMix === 0 ? 1 : Math.min(1, dt * DUEL_VIEW.follow);
      duelFocusPan += (pan - duelFocusPan) * follow;
      duelPivotY += (pivotY - duelPivotY) * follow;
      if (Math.abs(pivotY - duelPivotY) < 0.05) duelPivotY = pivotY;
    }
    duelMix = duel.pair ? Math.min(1, duelMix + dt / DUEL_VIEW.zoomIn) : Math.max(0, duelMix - dt / DUEL_VIEW.zoomOut);
    const blend = duelMix * duelMix * (3 - 2 * duelMix);
    duelPan = duelFocusPan * blend;
    duelScale = 1 + (DUEL_VIEW.scale - 1) * blend;
  }
  // SUV は自分のラクダの少し前を並走する（左下・右下のボタンに隠れない画面の中央寄り）。
  // SUV（調教師の車）は自分のラクダの少し前を並走し、ラクダが伸びると半分だけ遅れてついていく。
  // 右端は「ムチ」のボタンにかからない位置まで（車体の右端 ≦ 約850px）。
  // 車体の左端（中心−144px）が自分のラクダの鼻先より右に来るように置く（ラクダの脚を車で隠さない）。
  const suvPosition = () => ({ x: clamp(basePlayerX() + 262, 640, 716) - duelPan + Math.sin((race?.t || 0) * 1.3) * 4, y: 640 + Math.sin((race?.t || 0) * 9) * 1.5 });

  // ---- 描写 -----------------------------------------------------------------------------------------
  function draw() {
    const t = (race?.t || 0) + afterGoal();
    camAt = race ? viewDistance(race.player) - (playerX() - PLAYER_SCREEN_X) / PX_PER_M : 0;
    const camX = camAt;
    ctx.clearRect(0, 0, W, H);
    const zoomed = duelScale !== 1;
    // コースを拡大後の座標に直接描く。Canvas の描画領域で画面外を切り取る。
    if (zoomed) ctx.setTransform(duelScale, 0, 0, duelScale, (1 - duelScale) * viewCx(), (1 - duelScale) * duelPivotY);
    ctx.save();
    // 揺れ（GO・ムチ・ゴール）と、ムチの間だけ自分のラクダへ少し寄る。
    if (!reducedMotion && race) {
      // 揺れは種類ごとに横・縦の幅と長さが違う（FEEL.shake）。最初が強く、二乗で収まる。
      const k = shakeFx.t > 0 ? (shakeFx.t / shakeFx.life) ** 2 : 0;
      const reach = k * far(); // 画面が小さいほど大きく揺らす（遠いカメラの補正）
      const dx = k ? (Math.random() * 2 - 1) * shakeFx.x * reach : 0, dy = k ? (Math.random() * 2 - 1) * shakeFx.y * reach : 0;
      ctx.translate(dx, dy);
      // 揺れで画面の端が空かないよう、ずれた分だけ自分のラクダを軸に拡大して覆う。
      // ゴール直後だけ、トラック横の低い位置から並走するラクダに寄る。
      const finishFocus = phase === "goal" && art?.blender ? Math.sin(Math.PI * clamp(goalReal / 1.25, 0, 1)) * (0.16 - duelMix * 0.1) : 0;
      const zoom = 1 + Math.max(Math.abs(dx) / 320, Math.abs(dy) / 170) + whip * 0.035 + finishFocus
        + (phase === "goal" && slow > 0 ? 0.05 * Math.min(1, slow) : 0);
      if (zoom > 1) {
        const lane = laneOf("player"), baseX = basePlayerX(), px = baseX + (viewCx() - baseX) * duelMix;
        ctx.translate(px, lane.y); ctx.scale(zoom, zoom); ctx.translate(-px, -lane.y);
      }
    }
    if (art) drawPaintedGround(camX);
    else drawPlainGround(camX);
    for (const lane of LANES) { ctx.fillStyle = "rgba(255,240,210,0.07)"; ctx.fillRect(0, lane.y - 2, W, 3); }
    // 奥の柵の向こうを並走する、ほかの調教師の車（柵と飾りより奥）。
    drawRivalSuvs(camX);
    // 柵（奥と手前）と100mごとの表示板。
    drawEventDecor(camX);
    drawFence(camX, 396, 0.7);
    drawMarkers(camX);
    drawGates(camX);
    drawSpeedLines(0);
    // ラクダ（奥から手前）。各列の砂煙はそのラクダの直前に描く。
    if (race) {
      for (const camel of camelsByLane) {
        const lane = laneOf(camel.id);
        // 止めの間は、受けた側を大きく・与えた側を小さく、横に震わせる（絵だけ。名札・輪・判定の位置は動かさない）。
        const sx = screenX(camel) + trembleOf(camel.id);
        if (camel.id === "player") drawPlayerRing(sx, lane.y, lane.scale, t);
        drawDust(camel.id);
        // 潰し・伸ばし（足元が軸）。
        const stretch = stretches.get(camel.id);
        if (stretch) {
          const into = stretch.attack > 0 ? clamp((stretch.life - stretch.t) / stretch.attack, 0, 1) : 1;
          const e = clamp(stretch.t / stretch.life, 0, 1) * into * far(), gy = lane.y + 31 * lane.scale;
          ctx.save(); ctx.translate(sx, gy); ctx.scale(1 + (stretch.x - 1) * e, 1 + (stretch.y - 1) * e); ctx.translate(-sx, -gy);
        }
        drawCamel(sx, lane.y, lane.scale, camel, t);
        if (stretch) ctx.restore();
      }
      drawStartBar(camX);
      drawFence(camX, 604, 1);
      drawNearPosts(camX);
      drawOffscreen();
      drawWhipWind();
      drawDust("suv");
      drawSuv();
      for (const camel of camelsByLane) {
        const lane = laneOf(camel.id);
        drawNameTag(screenX(camel), lane.y, lane.scale, camel);
      }
      drawForegroundFlags(camX);
      drawForegroundScroll(camX);
      drawSpeedLines(1);
      drawDraft();
      drawBreath();
      drawDuel();
      drawLight();
      drawCue();
      drawEffects();
      drawConfetti();
    } else { drawFence(camX, 604, 1); drawNearPosts(camX); drawSuv(); drawLight(); }
    ctx.restore();
    drawFlash();
    if (zoomed) ctx.resetTransform();
  }
  /** 閃光: PERFECT は騎手のまわりだけ金色に、競り勝ち・ムチ切れ・ゴールは画面全体（最初の一瞬は暗く落とす）。 */
  function drawFlash() {
    if (reducedMotion || !race) return;
    if (glow > 0) {
      const [life, peak, radius] = FEEL.glowPerfect, { x, y } = cuePoint(), k = clamp(glow / Math.max(0.01, life), 0, 1);
      const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
      light.addColorStop(0, `rgba(255,236,170,${peak * k})`); light.addColorStop(1, "rgba(255,214,102,0)");
      ctx.fillStyle = light; ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    if (flashFx.t <= 0) return;
    // 明暗を交互に（#221「フラッシング」）: 暗 → 明 → 暗 と切り替えてから、明るい方を消していく。白だけを足すと明るい砂の上では立ち上がりが見えない。
    const peak = FEEL.flash[flashFx.kind]?.[1] || 0, bright = flashFx.kind === "whipEmpty" ? "70,14,8" : "255,250,235";
    const [b1, b2, b3] = flashFx.dark ? FEEL.flashBlink : [0, 0, 0], since = flashFx.life - flashFx.t;
    if (since < b1 || (since >= b1 + b2 && since < b1 + b2 + b3)) ctx.fillStyle = `rgba(24,12,4,${FEEL.flashDark * (since < b1 ? 1 : 0.7)})`;
    else if (since < b1 + b2) ctx.fillStyle = `rgba(${bright},${peak})`;
    else ctx.fillStyle = `rgba(${bright},${peak * clamp(flashFx.t / Math.max(0.01, flashFx.life - b1 - b2 - b3), 0, 1)})`;
    ctx.fillRect(0, 0, W, H);
  }
  /** 絵の背景: 奥の景色をゆっくり流し、走路・道・手前の砂地をタイルで速く流す。 */
  function drawPaintedGround(camX) {
    const progress = race ? clamp(camX / race.length, 0, 1) : 0;
    const width = W * BACKDROP.scale, height = H * BACKDROP.scale;
    const pan = -(width - W) * progress;
    const top = BACKDROP.ground - BACKDROP.sourceGround * BACKDROP.scale;
    // 走路のタイルで隠れる部分まで遠景を描かない。
    const visibleHeight = TRACK_TOP + 12 - top;
    ctx.drawImage(art.track, 0, 0, art.track.width, art.track.height * visibleHeight / height, pan, top, width, visibleHeight);
    const scroll = ((camX * PX_PER_M) % TILE_W + TILE_W) % TILE_W;
    // 奥の柵の根元へ、走路の砂をぼかしてつなぐ。
    if (!trackFade) {
      trackFade = ctx.createLinearGradient(0, TRACK_TOP - 14, 0, TRACK_TOP + 12);
      trackFade.addColorStop(0, "rgba(217,180,124,0)"); trackFade.addColorStop(1, "rgba(217,180,124,1)");
      trackHaze = ctx.createLinearGradient(0, TRACK_TOP, 0, TRACK_TOP + 90);
      trackHaze.addColorStop(0, "rgba(255,226,170,0.35)"); trackHaze.addColorStop(1, "rgba(255,226,170,0)");
    }
    ctx.fillStyle = trackFade; ctx.fillRect(0, TRACK_TOP - 14, W, 26);
    drawGroundStrip(art.ground.sand, TRACK_TOP, scroll);
    drawGroundStrip(art.ground.road, TRACK_BOTTOM, scroll);
    // 道より手前の砂（少し暗く、ぼかし気味）。
    drawGroundStrip(art.ground.sand, ROAD_BOTTOM, scroll);
    ctx.fillStyle = "rgba(90,52,22,0.28)"; ctx.fillRect(0, ROAD_BOTTOM, W, H - ROAD_BOTTOM);
    // 遠くの走路ほど薄い霞。
    ctx.fillStyle = trackHaze; ctx.fillRect(0, TRACK_TOP, W, 90);
  }
  function drawGroundStrip(tile, y, scroll) {
    for (let x = -scroll; x < W; x += TILE_W) ctx.drawImage(tile, x, y);
  }
  /** 絵が読めないときの背景（空・砂丘・平らな地面）。 */
  function drawPlainGround(camX) {
    const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
    sky.addColorStop(0, "#1f3a66"); sky.addColorStop(0.55, "#6f9ad0"); sky.addColorStop(1, "#f3d9a7");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, HORIZON + 2);
    ctx.fillStyle = "rgba(255, 236, 190, 0.95)"; ctx.beginPath(); ctx.arc(1040, 150, 46, 0, Math.PI * 2); ctx.fill();
    drawDunes(camX * 0.08, HORIZON - 40, 90, "#c9a56a", 0.9);
    drawDunes(camX * 0.22 + 400, HORIZON - 6, 60, "#dbb77c", 1);
    const ground = ctx.createLinearGradient(0, HORIZON, 0, H);
    ground.addColorStop(0, "#e2c48c"); ground.addColorStop(0.45, "#d9b67a"); ground.addColorStop(1, "#c79d5f");
    ctx.fillStyle = ground; ctx.fillRect(0, HORIZON, W, H - HORIZON);
    ctx.fillStyle = "#cfa86a"; ctx.fillRect(0, 400, W, 200);
    ctx.fillStyle = "#a88a5c"; ctx.fillRect(0, TRACK_BOTTOM, W, ROAD_BOTTOM - TRACK_BOTTOM);
    ctx.fillStyle = "rgba(0,0,0,0.12)"; ctx.fillRect(0, 648, W, 2);
  }
  /** 朝の光: 左（太陽の側）から暖かい光、四隅を少し落とす。 */
  function drawLight() {
    sharedLighting ??= trackLighting();
    ctx.drawImage(sharedLighting, 0, 0);
  }
  function drawDunes(offset, baseY, amp, color, alpha) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, HORIZON + 4);
    for (let x = 0; x <= W; x += 16) {
      const wx = x + offset;
      const y = baseY - Math.abs(Math.sin(wx / 260)) * amp - Math.sin(wx / 73) * 10;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, HORIZON + 4); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  /** 白い管の柵。支柱は砂に右下へ影を落とし、手すりは上が明るく下が陰る。 */
  // 大会の飾りは走路の奥だけに置く。視線を遮らず、既存の背景・ラクダの絵を活かす。
  function drawEventDecor(camX) {
    if (!race || race.cup === "practice") return;
    const palette = race.cup === "expert" ? ["#e5b64a", "#51396e", "#fff1cf"]
      : race.cup === "standard" ? ["#e5b64a", "#bd4946", "#fff1cf"] : ["#40978d", "#f2c16b", "#fff1cf"];
    const offset = ((camX * 2) % 360 + 360) % 360;
    ctx.save();
    for (let x = -offset; x < W + 360; x += 360) {
      ctx.strokeStyle = "#80613d"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x, 320); ctx.lineTo(x, 393); ctx.moveTo(x + 360, 320); ctx.lineTo(x + 360, 393); ctx.stroke();
      ctx.strokeStyle = "#e6d0a2"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x, 322); ctx.quadraticCurveTo(x + 180, 354, x + 360, 322); ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const px = x + 15 + i * 30, k = (px - x) / 360, py = 322 + 64 * k * (1 - k);
        ctx.fillStyle = palette[i % palette.length];
        ctx.beginPath(); ctx.moveTo(px - 8, py); ctx.lineTo(px + 8, py + 1); ctx.lineTo(px, py + 19); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
  }
  function drawFence(camX, y, scale) {
    if (!fences.has(scale)) fences.set(scale, fencePattern(ctx, scale));
    const { pattern, above, height } = fences.get(scale);
    const scroll = -((camX * PX_PER_M - PLAYER_SCREEN_X) % FENCE_SPACING);
    ctx.save();
    ctx.translate(scroll, y - above);
    ctx.fillStyle = pattern;
    ctx.fillRect(-scroll, 0, W, height);
    ctx.restore();
  }
  /** 100mごとの距離板: 木の杭に、上が朱色のクリーム色の板。右下へ短い影。絵（CR-WD02）が読めれば、その板の無地に数字を書く。 */
  function getMarkerSprite(m, image) {
    const key = `${m}:${image ? 1 : 0}`;
    let cached = markerCache.get(key);
    if (cached) return cached;
    const padX = 36, padTop = 94, w = 80, h = 104;
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d");
    g.textAlign = "center"; g.textBaseline = "middle";
    const sx = padX;
    // 影（y=396 基準 -> padTop）
    g.fillStyle = "rgba(70,40,15,0.22)"; g.beginPath(); g.moveTo(sx - 2, padTop); g.lineTo(sx + 3, padTop); g.lineTo(sx + 22, padTop + 6); g.lineTo(sx + 16, padTop + 6); g.closePath(); g.fill();
    if (image) {
      const { scale: k, stakeX, face: [f0, f1], ground } = MARKER_ART, top = (ground - 396) + padTop - image.height * k;
      g.drawImage(image, sx - stakeX * k, top, image.width * k, image.height * k);
      g.font = `900 15px ${FONT}`; g.fillStyle = "#2a1d14"; g.fillText(String(m), sx, top + (f0 + f1) / 2 * k + 1);
    } else {
      const base = padTop - 396;
      g.fillStyle = "#6b4a2a"; g.fillRect(sx - 2, base + 350, 5, 47);
      g.fillStyle = "#8a6238"; g.fillRect(sx - 2, base + 350, 2, 47);
      g.fillStyle = "#3a2412"; g.beginPath(); g.roundRect(sx - 27, base + 327, 54, 31, 3); g.fill();
      g.fillStyle = "#f6ecd6"; g.beginPath(); g.roundRect(sx - 25, base + 329, 50, 27, 2); g.fill();
      g.fillStyle = "#b8322c"; g.fillRect(sx - 25, base + 329, 50, 6);
      g.fillStyle = "rgba(58,36,18,0.14)"; g.fillRect(sx - 25, base + 350, 50, 6);
      g.font = `900 15px ${FONT}`; g.fillStyle = "#2a1d14"; g.fillText(String(m), sx, base + 346);
    }
    cached = { canvas: c, ox: padX, oy: padTop - 396 };
    markerCache.set(key, cached);
    return cached;
  }
  function drawMarkers(camX) {
    const image = art?.marker;
    const len = race?.length || 0;
    for (let m = 100; m < len; m += 100) {
      const sx = PLAYER_SCREEN_X + (m - camX) * PX_PER_M;
      if (sx < -50 || sx > W + 50) continue;
      const sprite = getMarkerSprite(m, image);
      ctx.drawImage(sprite.canvas, sx - sprite.ox, -sprite.oy);
    }
  }
  /** スタートとゴールの線の画面の x（POST_ART.lead の位置）と、その字。 */
  function gateX(camX, label) {
    const m = label === "START" ? 0 : race?.length || RACE.length;
    return PLAYER_SCREEN_X + (m - camX) * PX_PER_M + POST_ART.lead[label];
  }
  /** 柱の絵を1本（x は柱の中心、ground は根元）。根元から右下へ短い影を落とし、幕の無地の所に字を置く。 */
  function drawPost(label, x, ground, k) {
    const image = art.posts[label], w = image.width * k, h = image.height * k, left = x - POST_ART.poleX * k, top = ground - h;
    if (left > W || left + w < 0) return;
    const pole = POST_ART.pole * k;
    ctx.fillStyle = "rgba(70,40,15,0.25)"; ctx.beginPath();
    ctx.moveTo(x - pole / 2, ground); ctx.lineTo(x + pole / 2, ground); ctx.lineTo(x + pole * 3.4, ground + pole * 0.45); ctx.lineTo(x + pole * 2.4, ground + pole * 0.45); ctx.closePath(); ctx.fill();
    ctx.drawImage(image, left, top, w, h);
    const [x0, y0, x1, y1] = POST_ART.plain[label], cx = left + (x0 + x1) / 2 * k, cy = top + (y0 + y1) / 2 * k;
    const word = art.words?.[label];
    if (word) {
      // 手描きの字（CR-WD09）: 幕の幅の 8 割、高さは無地の所の 7 割まで。
      let ww = (x1 - x0) * k * 0.8, wh = word.height * ww / word.width;
      if (wh > (y1 - y0) * k * 0.7) { wh = (y1 - y0) * k * 0.7; ww = word.width * wh / word.height; }
      ctx.drawImage(word, cx - ww / 2, cy - wh / 2, ww, wh);
    } else {
      const size = Math.max(9, (y1 - y0) * k * 0.3);
      ctx.font = `900 ${size}px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
      ctx.lineWidth = size / 4; ctx.strokeStyle = "rgba(30,14,4,0.7)"; ctx.strokeText(label, cx, cy);
      ctx.fillStyle = "#fff6e5"; ctx.fillText(label, cx, cy);
    }
  }
  /** 手前の柵の柱（絵の時だけ・ゴールだけ）。ラクダより前、車より奥に描く。
   *  スタートは発馬の柵が手前の柵まで渡るので手前の柱を立てない（立てると、並んだラクダと「あなたのラクダ」の札に幕がかぶる）。 */
  function drawNearPosts(camX) {
    if (!art?.posts) return;
    ctx.save();
    drawPost("FINISH", gateX(camX, "FINISH") + POST_ART.near.dx, POST_ART.near.ground, POST_ART.near.scale);
    ctx.restore();
  }
  /** スタートとゴールの門。絵があれば奥の柵の柱とゴールの線（手前の柱は drawNearPosts）、なければ木の柱2本に布の幕を張り、上に小旗。ゴールは幕の上下が市松。 */
  function drawGates(camX) {
    if (art?.posts) {
      ctx.save();
      for (const [label] of GATE_STYLES) {
        const x = gateX(camX, label);
        // ゴールの線: 奥の柱の根元から手前の柵まで、地面に白黒の市松。手前の端は手前の柱のすぐ左（柱に隠れないように）。
        if (label === "FINISH" && x > -40 && x < W + 40) {
          const top = POST_ART.far.ground, bottom = POST_ART.near.ground - 4;
          const slant = POST_ART.near.dx - POST_ART.pole * POST_ART.near.scale / 2 - 6 - POST_ART.far.dx;
          ctx.globalAlpha = 0.85;
          for (let y = top, i = 0; y < bottom; y += 8, i++) {
            const lx = x + POST_ART.far.dx + slant * (y - top) / (bottom - top);
            for (const col of [0, 1]) { ctx.fillStyle = (i + col) % 2 ? "#1a120c" : "#fff6e5"; ctx.fillRect(lx - 6 + col * 6, y, 6, Math.min(8, bottom - y)); }
          }
          ctx.globalAlpha = 1;
        }
        drawPost(label, x + POST_ART.far.dx, POST_ART.far.ground, POST_ART.far.scale);
      }
      ctx.restore();
      return;
    }
    for (const [label, cloth, ink] of GATE_STYLES) {
      const m = label === "START" ? 0 : race?.length || RACE.length;
      const sx = PLAYER_SCREEN_X + (m - camX) * PX_PER_M;
      if (sx < -160 || sx > W + 160) continue;
      const goal = m > 0, t = (race?.t || 0) + afterGoal();
      ctx.save();
      // 柱（奥の柵の外と、手前の柵の外）。手前の柱が太く、右下へ影。
      ctx.fillStyle = "rgba(70,40,15,0.25)"; ctx.beginPath(); ctx.moveTo(sx - 8, 610); ctx.lineTo(sx + 8, 610); ctx.lineTo(sx + 46, 620); ctx.lineTo(sx + 28, 620); ctx.closePath(); ctx.fill();
      for (const [px, top, bottom, w] of [[sx - 20, 262, 398, 8], [sx - 7, 246, 611, 13]]) {
        ctx.fillStyle = "#5c3d20"; ctx.fillRect(px, top, w, bottom - top);
        ctx.fillStyle = "#8a6238"; ctx.fillRect(px, top, w * 0.4, bottom - top);
        ctx.fillStyle = "#3a2412"; ctx.fillRect(px - 1, top - 4, w + 2, 5);
      }
      // 小旗（柱の上で少しはためく）。
      const wave = reducedMotion ? 0 : Math.sin(t * 7 + m) * 3;
      for (const [px, py, size] of [[sx - 16, 258, 15], [sx, 242, 20]]) {
        ctx.fillStyle = goal ? "#fff6e5" : cloth;
        ctx.beginPath(); ctx.moveTo(px, py - size); ctx.lineTo(px + size * 1.5, py - size * 0.62 + wave); ctx.lineTo(px, py - size * 0.25); ctx.closePath(); ctx.fill();
        if (goal) { ctx.fillStyle = "#1a120c"; ctx.beginPath(); ctx.moveTo(px, py - size); ctx.lineTo(px + size * 0.75, py - size * 0.81 + wave / 2); ctx.lineTo(px, py - size * 0.62); ctx.closePath(); ctx.fill(); }
        ctx.fillStyle = "#3a2412"; ctx.fillRect(px - 1, py - size, 2, size);
      }
      // 幕: 手前の柱から左右へ張った布（下の辺が少したるむ）。縁に濃い縫い目。
      const bx = sx - 96, by = 268, bw = 192, bh = 46;
      ctx.fillStyle = "rgba(30,14,4,0.28)"; ctx.beginPath(); ctx.roundRect(bx + 5, by + 6, bw, bh, 3); ctx.fill();
      ctx.fillStyle = cloth; ctx.beginPath();
      ctx.moveTo(bx, by); ctx.lineTo(bx + bw, by); ctx.lineTo(bx + bw, by + bh); ctx.quadraticCurveTo(bx + bw / 2, by + bh + 7, bx, by + bh); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.13)"; ctx.fillRect(bx, by, bw, bh * 0.42);
      if (goal) for (let i = 0; i < 24; i++) for (const row of [0, 1]) {
        ctx.fillStyle = (i + row) % 2 ? "#1a120c" : "#fff6e5"; ctx.fillRect(bx + i * 8, row ? by + 6 : by, 8, 6);
      }
      ctx.strokeStyle = "rgba(30,14,4,0.55)"; ctx.lineWidth = 2; ctx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);
      const word = art?.words?.[label];
      if (word) {
        // 手描きの字（CR-WD09）: 幕の高さに合わせて縮める（市松の帯の間に収める）。
        const h = goal ? 32 : 38, w = word.width * h / word.height;
        ctx.drawImage(word, sx - w / 2, by + (goal ? 30 : 25) - h / 2, w, h);
      } else {
        ctx.font = `900 24px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
        ctx.lineWidth = 5; ctx.strokeStyle = "rgba(30,14,4,0.7)"; ctx.strokeText(label, sx, by + (goal ? 30 : 25));
        ctx.fillStyle = ink; ctx.fillText(label, sx, by + (goal ? 30 : 25));
      }
      ctx.restore();
    }
  }
  /** 手前の旗の柱（CR-WD06）: スタートの少し手前とゴールの先に立ち、走路より速く流れて速さの手がかりになる。 */
  function drawForegroundFlags(camX) {
    if (!art?.pole || !race) return;
    const image = art.pole, k = FLAG_ART.scale, w = image.width * k, h = image.height * k;
    for (const at of FLAG_ART.at) {
      const m = at < 0 ? at : race.length + at;
      const x = PLAYER_SCREEN_X + (m - camX) * PX_PER_M * FLAG_ART.parallax;
      if (x < -w || x > W + w) continue;
      ctx.drawImage(image, x - FLAG_ART.poleX * k, FLAG_ART.ground - h, w, h);
    }
  }
  /** Blender の待機・発進・疾走とロボット騎手。足元・声の輪は従来の座標に合わせる。 */
  function drawCamelSprite(x, y, s, camel, t) {
    const k = s * CAMEL_ART.scale;
    const distance = viewDistance(camel);
    const stride = camel.speed > 1 ? Math.floor(distance / CAMEL_ART.stride * 4) : 0;
    const atlas = art.blender?.skins.get(camel.id);
    const idle = phase === "countdown" ? (reducedMotion ? 0 : countdownTotal - countdownLeft + LANES.indexOf(laneOf(camel.id)) * 0.14) : null;
    const pose = atlas ? blenderCamelPose(distance, idle, goTime >= 0 && goTime < 0.55) : null;
    const frame = ((stride % 4) + 4) % 4;
    const image = atlas || art.skins[camel.id]?.[frame] || art.camel[frame];
    const iw = CAMEL_ART.width * k, ih = CAMEL_ART.height * k;
    const dx = x - CAMEL_ART.centerX * k, dy = y + 30 * s - CAMEL_ART.ground * k;
    const me = camel.id === "player";
    const paint = (px, py) => {
      if (pose) ctx.drawImage(image, pose.sx, pose.sy, pose.sw, pose.sh, px, py, iw, ih);
      else ctx.drawImage(image, px, py, iw, ih);
    };
    ctx.save();
    if (pose) {
      // 足が伸びるところも地面へ投影し、逆光で伸びる走りの影をつくる。
      ctx.save();
      ctx.translate(x, y + 31 * s);
      ctx.transform(0.9, 0, -0.6, -0.15, 0, 0);
      ctx.globalAlpha = 0.27;
      ctx.drawImage(art.blender.shadow, pose.sx, pose.sy, pose.sw, pose.sh, -CAMEL_ART.centerX * k, -CAMEL_ART.ground * k, iw, ih);
      ctx.restore();
    }
    ctx.fillStyle = pose ? "rgba(70,38,12,0.14)" : "rgba(70,38,12,0.28)";
    ctx.beginPath(); ctx.ellipse(x + 22 * s * BODY, y + 31 * s, 66 * s * BODY, 7 * s * BODY, 0, 0, Math.PI * 2); ctx.fill();
    // ムチの間と声・スタート直後で大きく伸びた時は、自分のラクダの後ろに残像を2つ。
    if (me && !reducedMotion && race && (race.player.whipping || race.player.surge > 1.2 || (goTime >= 0 && goTime < 0.65)) && phase === "race") {
      for (const [back, alpha] of [[46, 0.16], [24, 0.28]]) { ctx.globalAlpha = alpha; paint(dx - back * s, dy); }
      ctx.globalAlpha = 1;
    }
    paint(dx, dy);
    // 騎手の操作アニメーションは描き分けた走りに重ねる。
    const jk = k * JOCKEY_ART.scale * (me && jockeyPop > 0 ? 1 + (FEEL.jockeyPop[0] - 1) * jockeyPop / Math.max(0.01, FEEL.jockeyPop[1]) : 1);
    const sx = dx + (pose?.seatX ?? CAMEL_ART.seatX) * k, sy = dy + (pose?.seatY ?? CAMEL_ART.seatY) * k;
    const swing = me ? (race?.player.whipping ? Math.cos((t - whipSince) * 22) * 0.34 : Math.sin(whip * Math.PI * 3) * whip * 0.28) : (camel.whipping ? Math.sin(t * 22) * 0.3 : Math.sin(t * 6 + x) * 0.04);
    ctx.translate(sx, sy); ctx.rotate(-swing);
    ctx.drawImage(art.jockey, -JOCKEY_ART.cx * jk, -JOCKEY_ART.bottom * jk, art.jockey.width * jk, art.jockey.height * jk);
    ctx.restore();
  }
  /** 名札。AI はゼッケンと同じ色の丸と名前を小さく、自分は金の札に今の順位を大きく（手前の柵より上に描く）。 */
  function getPlayerTagSprite(camelName, pos, zoom) {
    const key = `${pos}`;
    let cached = playerTagCache.get(key);
    if (cached) return cached;
    const name = `★ ${camelName}`, rank = `${pos}位`, pad = 6;
    const c = document.createElement("canvas");
    const g = c.getContext("2d");
    g.font = `900 15px ${FONT}`; const nameW = g.measureText(name).width;
    g.font = `900 17px ${FONT}`; const rankW = g.measureText(rank).width;
    const w = nameW + rankW + 34, h = 26, cw = w + pad * 2, ch = h + pad * 2;
    c.width = Math.ceil(cw * zoom); c.height = Math.ceil(ch * zoom);
    g.scale(zoom, zoom); g.translate(cw / 2, pad); g.textBaseline = "middle";
    g.fillStyle = "rgba(60,30,4,0.55)"; g.beginPath(); g.roundRect(-w / 2 + 2, 3, w, h, 13); g.fill();
    g.fillStyle = "#ffcf5a"; g.beginPath(); g.roundRect(-w / 2, 0, w, h, 13); g.fill();
    g.strokeStyle = "#7a4a08"; g.lineWidth = 2; g.stroke();
    g.fillStyle = "#3a2006"; g.beginPath(); g.roundRect(w / 2 - rankW - 16, 3, rankW + 13, h - 6, 10); g.fill();
    g.font = `900 15px ${FONT}`; g.textAlign = "left"; g.fillStyle = "#3a2006"; g.fillText(name, -w / 2 + 11, h / 2 + 1);
    g.font = `900 17px ${FONT}`; g.textAlign = "center"; g.fillStyle = "#ffe27a"; g.fillText(rank, w / 2 - rankW / 2 - 9.5, h / 2 + 1);
    cached = { canvas: c, cw: cw * zoom, ch: ch * zoom, ox: (cw / 2) * zoom, oy: pad * zoom };
    playerTagCache.set(key, cached);
    return cached;
  }
  function getRivalTagSprite(camel, label, gap, zoom) {
    const key = `${label}:${gap ? 1 : 0}`;
    const prev = rivalTagCache.get(camel.id);
    if (prev?.key === key) return prev;
    const pad = 4;
    const c = document.createElement("canvas");
    const g = c.getContext("2d");
    g.font = `${gap ? 900 : "bold"} ${gap ? 13 : 12}px ${FONT}`;
    const w = g.measureText(label).width + 22, h = gap ? 20 : 18, cw = w + pad * 2, ch = h + pad * 2;
    c.width = Math.ceil(cw * zoom); c.height = Math.ceil(ch * zoom);
    g.scale(zoom, zoom); g.translate(cw / 2, pad); g.textBaseline = "middle";
    g.globalAlpha = gap ? 1 : 0.85;
    g.font = `${gap ? 900 : "bold"} ${gap ? 13 : 12}px ${FONT}`;
    g.fillStyle = gap ? "rgba(20,12,6,0.82)" : "rgba(20,12,6,0.66)"; g.beginPath(); g.roundRect(-w / 2, 0, w, h, 9); g.fill();
    if (gap) { g.strokeStyle = "#ffcf5a"; g.lineWidth = 1.5; g.stroke(); }
    g.fillStyle = camel.color; g.beginPath(); g.arc(-w / 2 + 9, h / 2, 4, 0, Math.PI * 2); g.fill();
    g.fillStyle = gap ? "#ffe27a" : "#fff6e5"; g.textAlign = "center"; g.fillText(label, 5, h / 2 + 0.5);
    const cached = { key, canvas: c, cw: cw * zoom, ch: ch * zoom, ox: (cw / 2) * zoom, oy: pad * zoom };
    rivalTagCache.set(camel.id, cached);
    return cached;
  }
  function drawNameTag(x, y, s, camel) {
    if (x < -80 || x > W + 80) return;
    const me = camel.id === "player";
    // 出だしは4頭が重なるので、AI の名札はゼッケンだけにする（自分の札は出す）。
    if (!me && (phase === "countdown" || (race && race.t < 2.5))) return;
    // スマホの大きな「声をかける」ボタンの上に自分の札を収める。
    if (!me && duelFx?.who === camel.id) return;
    const zoom = Math.min(textScale, me ? 1.4 : 1.3);
    const tx = me ? x : x - 14 * s * BODY;
    if (me) {
      const sprite = getPlayerTagSprite(camel.name, playerPosition, zoom);
      const clearY = duelPivotY + (voiceTop - duelPivotY) / duelScale;
      const ty = Math.min(y + 36 * s - (zoom - 1) * 50, clearY - (sprite.ch - sprite.oy));
      ctx.drawImage(sprite.canvas, tx - sprite.ox, ty - sprite.oy, sprite.cw, sprite.ch);
    } else {
      const ty = y - 104 * s * BODY - (zoom - 1) * 10;
      const gap = phase === "race" && camel.id === targetId ? Math.max(1, Math.ceil(camel.distance - race.player.distance)) : 0;
      const label = gap ? `${camel.name}  あと${gap}m` : camel.name;
      const sprite = getRivalTagSprite(camel, label, gap, zoom);
      // 縦では、名前と差の札が見えている端で切れないよう、内側へ寄せる（ラクダが見えている間だけ）
      const [seenL, seenR] = viewSpan();
      const tagX = portrait && tx > seenL && tx < seenR ? clamp(tx - sprite.ox, seenL + 6, Math.max(seenL + 6, seenR - 6 - sprite.cw)) : tx - sprite.ox;
      ctx.drawImage(sprite.canvas, tagX, ty - sprite.oy, sprite.cw, sprite.ch);
    }
  }
  /** 自分のラクダの足元の金の輪（脈打つ）。いちばん先に描いて、ラクダの下に敷く。 */
  function drawPlayerRing(x, y, s, t) {
    const pulse = reducedMotion ? 0.5 : (Math.sin(t * 5) + 1) / 2;
    const cx = x + 22 * s * BODY, cy = y + 31 * s, rx = 84 * s * BODY, ry = 14 * s * BODY;
    if (!playerRingGlow) {
      playerRingGlow = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      playerRingGlow.addColorStop(0, "rgba(255,214,102,0.34)"); playerRingGlow.addColorStop(0.7, "rgba(255,190,70,0.16)"); playerRingGlow.addColorStop(1, "rgba(255,190,70,0)");
    }
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(1, ry / rx);
    ctx.fillStyle = playerRingGlow; ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = (3 + pulse * 2) * (rx / ry) * 0.5; ctx.strokeStyle = `rgba(255,214,102,${0.65 + pulse * 0.3})`;
    ctx.beginPath(); ctx.arc(0, 0, rx * (0.92 + pulse * 0.06), 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  function drawCamel(x, y, s, camel, t) {
    if (art) { drawCamelSprite(x, y, s, camel, t); return; }
    const gait = camel.speed > 1 ? (camel.distance / 3.4) * Math.PI * 2 : 0; // 歩幅に合わせた足の位相
    const bob = Math.sin(gait * 2) * 3 * s;
    ctx.save(); ctx.translate(x, y + bob); ctx.scale(s, s);
    const body = camel.color, dark = shade(body, -60), light = shade(body, 28);
    // 影。
    ctx.fillStyle = "rgba(60,40,20,0.22)"; ctx.beginPath(); ctx.ellipse(0, 30 - bob / s, 50, 7, 0, 0, Math.PI * 2); ctx.fill();
    // 足（4本。長く、膝で折れる。前後で位相をずらしたギャロップ）。
    ctx.strokeStyle = dark; ctx.lineWidth = 6; ctx.lineCap = "round"; ctx.lineJoin = "round";
    const legs = [[-30, 0, -1], [-22, Math.PI * 0.85, 1], [20, Math.PI * 1.15, -1], [28, Math.PI * 0.3, 1]];
    for (const [lx, phase, side] of legs) {
      const swing = Math.sin(gait + phase) * 18, lift = Math.max(0, Math.cos(gait + phase)) * 10;
      ctx.strokeStyle = side > 0 ? dark : shade(body, -90);
      ctx.beginPath(); ctx.moveTo(lx, 2); ctx.lineTo(lx + swing * 0.45, 16 - lift * 0.4); ctx.lineTo(lx + swing, 30 - lift); ctx.stroke();
    }
    // 胴（やや前上がり）とこぶ（背中の上にひとつ、高く）。
    ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, -2, 42, 15, -0.08, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(2, -20, 20, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = light; ctx.beginPath(); ctx.ellipse(6, -24, 10, 6, -0.3, 0, Math.PI * 2); ctx.fill();
    // 首（前から高く持ち上げて S 字に）と頭（前を向き、少し下げる）。
    ctx.strokeStyle = body; ctx.lineWidth = 13; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(34, -6); ctx.quadraticCurveTo(50, -8, 58, -34); ctx.quadraticCurveTo(62, -48, 66, -52); ctx.stroke();
    ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(72, -54, 13, 7, 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(82, -51, 6, 4, 0.3, 0, Math.PI * 2); ctx.fill(); // 鼻先
    ctx.fillStyle = dark; ctx.beginPath(); ctx.ellipse(66, -60, 3, 5, -0.4, 0, Math.PI * 2); ctx.fill(); // 耳
    ctx.fillStyle = "#1a120c"; ctx.beginPath(); ctx.arc(74, -57, 1.8, 0, Math.PI * 2); ctx.fill();
    // 尾。
    ctx.strokeStyle = dark; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-42, -4); ctx.quadraticCurveTo(-54, 2 + Math.sin(gait) * 4, -52, 14); ctx.stroke();
    // 鞍とロボット騎手（こぶの後ろに座る小さな箱型。アンテナ・点滅する灯・振る腕）。
    ctx.fillStyle = camel.color; ctx.fillRect(-32, -22, 26, 8);
    ctx.fillStyle = "#3a2a1a"; ctx.fillRect(-30, -14, 22, 3);
    ctx.fillStyle = "#e9eef3"; ctx.fillRect(-30, -40, 18, 18);
    ctx.fillStyle = "#34404a"; ctx.fillRect(-30, -40, 18, 4);
    ctx.fillStyle = "#7fd3ff"; ctx.fillRect(-26, -34, 10, 4); // バイザー
    ctx.fillStyle = "#c9d2da"; ctx.beginPath(); ctx.arc(-21, -42, 5, Math.PI, 0); ctx.fill(); // 丸い頭
    ctx.strokeStyle = "#34404a"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-17, -42); ctx.lineTo(-15, -58); ctx.stroke();
    ctx.fillStyle = Math.sin(t * 8 + x) > 0 ? "#ff5a5a" : "#5a1a1a"; ctx.beginPath(); ctx.arc(-15, -59, 2.4, 0, Math.PI * 2); ctx.fill();
    // 腕（ムチで振る）。ムチを振っている間は、ライバルの騎手も大きく回す。
    const swing = camel.id === "player" ? (race?.player.whipping ? Math.sin(t * 22) : Math.sin(whip * Math.PI * 3) * whip) : (camel.whipping ? Math.sin(t * 22) : Math.sin(t * 3 + x) * 0.1);
    ctx.save(); ctx.translate(-30, -32); ctx.rotate(-0.6 - swing * 1.4);
    ctx.strokeStyle = "#34404a"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-18, 0); ctx.stroke();
    ctx.strokeStyle = "#f0c060"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(-30, 2); ctx.stroke();
    ctx.restore();
    ctx.restore();
  }
  /** 画面の外のライバル: 端に色の札と距離（「どこにいるか」が一目で分かる大きさ）。 */
  function getOffscreenSprite(rival, right, gap, zoom) {
    const key = `${right ? 1 : 0}:${gap}:${zoom.toFixed(2)}`;
    const prev = offscreenCache.get(rival.id);
    if (prev && prev.key === key) return prev;
    const text = `${rival.name} ${right ? "+" : "−"}${gap}m`;
    const res = Math.max(2, Math.ceil(zoom * 1.5)), pad = 2, h = 24;
    const c = document.createElement("canvas");
    const g = c.getContext("2d");
    g.font = `900 14px ${FONT}`;
    const w = Math.ceil(g.measureText(text).width) + 34;
    const cw = w + pad * 2, ch = h + pad * 2;
    c.width = Math.ceil(cw * res); c.height = Math.ceil(ch * res);
    g.scale(res, res);
    g.translate(right ? w + pad : pad, h / 2 + pad);
    const x0 = right ? -w : 0;
    g.fillStyle = "rgba(26,14,6,0.78)"; g.beginPath(); g.roundRect(x0, -h / 2, w, h, 6); g.fill();
    g.fillStyle = rival.color; g.beginPath();
    const ax = right ? -9 : 9, dir = right ? 1 : -1;
    g.moveTo(ax + dir * 5, 0); g.lineTo(ax - dir * 4, -6); g.lineTo(ax - dir * 4, 6); g.closePath(); g.fill();
    g.font = `900 14px ${FONT}`; g.textBaseline = "middle";
    g.fillStyle = "#fff6e5"; g.textAlign = right ? "right" : "left"; g.fillText(text, right ? -20 : 20, 1);
    const cached = { key, canvas: c, cw: cw * zoom, ch: ch * zoom, ox: (right ? w + pad : pad) * zoom, oy: (h / 2 + pad) * zoom };
    offscreenCache.set(rival.id, cached);
    return cached;
  }
  function drawOffscreen() {
    const zoom = Math.min(textScale, 1.3);
    const [left, right] = viewSpan();
    for (const rival of race.rivals) {
      const sx = screenX(rival);
      if (sx >= left - 40 && sx <= right + 40) continue;
      const lane = laneOf(rival.id), ahead = sx > right;
      const gap = Math.abs(Math.round(viewDistance(rival) - viewDistance(race.player)));
      const sprite = getOffscreenSprite(rival, ahead, gap, zoom);
      ctx.drawImage(sprite.canvas, (ahead ? right - 14 : left + 14) - sprite.ox, lane.y - 18 - sprite.oy, sprite.cw, sprite.ch);
    }
  }
  /** 絵の SUV。車体の車輪の上に回転用の車輪を重ね、地面を流れる速さで回す。 */
  function drawSuvSprite(x, y) {
    const k = SUV_ART.scale;
    const dx = x - SUV_ART.centerX * k, dy = y + 41 - SUV_ART.ground * k;
    ctx.save();
    ctx.fillStyle = "rgba(40,25,10,0.28)"; ctx.beginPath(); ctx.ellipse(x, y + 40, 125, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.drawImage(art.suv, dx, dy, art.suv.width * k, art.suv.height * k);
    drawHajime(dx, dy, k);
    const size = art.wheel.width * SUV_ART.wheel * k;
    const angle = ((race ? viewDistance(race.player) : 0) * PX_PER_M) / (SUV_ART.radius * k);
    for (const [wx, wy] of SUV_ART.wheels) {
      ctx.save(); ctx.translate(dx + wx * k, dy + wy * k); ctx.rotate(reducedMotion ? 0 : angle);
      ctx.drawImage(art.wheel, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
    ctx.restore();
  }
  /** 車体絵に焼き込みのはじめへ重ねる、リモコンの状態ランプと吹き出し。人物とリモコン本体は車体絵の一部。 */
  function getHajimeSprite(text, balloonImage, scale) {
    const key = `${text}:${balloonImage ? 1 : 0}:${scale.toFixed(2)}`;
    if (hajimeCache && hajimeCache.key === key) return hajimeCache;
    const res = Math.max(2, Math.ceil(scale * 1.5)), pad = 4;
    const c = document.createElement("canvas");
    const g = c.getContext("2d");
    g.font = `900 17px ${FONT}`;
    let bw, bh, x0, y0, ch;
    if (balloonImage) {
      bw = Math.max(Math.ceil(g.measureText(text).width) + 34, 104); bh = 42; x0 = -14; y0 = -bh - 6; ch = bh + pad * 2;
    } else {
      bw = Math.ceil(g.measureText(text).width) + 24; bh = 30; x0 = -18; y0 = -bh - 12; ch = bh + 12 + pad * 2;
    }
    const cw = bw + pad * 2;
    c.width = Math.ceil(cw * res); c.height = Math.ceil(ch * res);
    g.scale(res, res);
    g.translate(-x0 + pad, -y0 + pad);
    g.font = `900 17px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle";
    // 箱は尻尾（左下）基準で置く: 原点＝はじめの頭の真上。尻尾の先が原点に来て、箱は右上へ伸びる。
    // （中央基準だと長い掛け声ほど尻尾が車の後ろへ流れてしまう。）
    if (balloonImage) {
      // 九分割: 原画 384×192・帯48px。尻尾は左下の角の中にある。
      const S = 48, iw = balloonImage.width, ih = balloonImage.height, cs = 21;
      const x1 = x0 + cs, x2 = x0 + bw - cs, y1 = y0 + cs, y2 = y0 + bh - cs;
      g.drawImage(balloonImage, 0, 0, S, S, x0, y0, cs, cs);
      g.drawImage(balloonImage, iw - S, 0, S, S, x2, y0, cs, cs);
      g.drawImage(balloonImage, 0, ih - S, S, S, x0, y2, cs, cs);
      g.drawImage(balloonImage, iw - S, ih - S, S, S, x2, y2, cs, cs);
      g.drawImage(balloonImage, S, 0, iw - 2 * S, S, x1, y0, bw - 2 * cs, cs);
      g.drawImage(balloonImage, S, ih - S, iw - 2 * S, S, x1, y2, bw - 2 * cs, cs);
      g.drawImage(balloonImage, 0, S, S, ih - 2 * S, x0, y1, cs, bh - 2 * cs);
      g.drawImage(balloonImage, iw - S, S, S, ih - 2 * S, x2, y1, cs, bh - 2 * cs);
      g.drawImage(balloonImage, S, S, iw - 2 * S, ih - 2 * S, x1, y1, bw - 2 * cs, bh - 2 * cs);
      g.fillStyle = "#2a1a0e"; g.fillText(text, x0 + bw / 2, y0 + bh / 2);
    } else {
      g.fillStyle = "#fffaf0"; g.strokeStyle = "#2a1a0e"; g.lineWidth = 2.5;
      g.beginPath(); g.roundRect(x0, y0, bw, bh, 15); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(x0 + 8, y0 + bh - 1); g.lineTo(x0 + 16, y0 + bh + 10); g.lineTo(x0 + 24, y0 + bh - 1); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = "#2a1a0e"; g.fillText(text, x0 + bw / 2, y0 + bh / 2 + 1);
    }
    hajimeCache = { key, canvas: c, cw: cw * scale, ch: ch * scale, ox: (-x0 + pad) * scale, oy: (-y0 + pad) * scale };
    return hajimeCache;
  }
  function drawHajime(dx, dy, k) {
    const t = (race?.t || 0) + afterGoal();
    // リモコンのアンテナ先端の状態ランプ（声で緑、ムチの間は赤く点滅）。
    const px = dx + HAJIME_AT.antenna[0] * k, py = dy + HAJIME_AT.antenna[1] * k;
    const whipping = race?.player.whipping, voiced = hajimeTextTimer > 0 && !whipping;
    ctx.fillStyle = whipping ? (Math.sin(t * 30) > 0 ? "#ff5a4a" : "#7a1a12") : voiced ? "#8ee6a8" : "#3a5a40";
    ctx.beginPath(); ctx.arc(px, py, 2.4, 0, Math.PI * 2); ctx.fill();
    // 吹き出し（声・ムチを入れた時の掛け声）。絵（CR-UI13）があれば九分割で描き、無ければ従来の図形（生成結果はキャッシュ）。
    if (hajimeTextTimer > 0 && hajimeText) {
      const sprite = getHajimeSprite(hajimeText, art?.balloon, textScale);
      const alpha = Math.min(1, hajimeTextTimer / 0.2);
      const bx = dx + HAJIME_AT.balloon[0] * k, by = dy + HAJIME_AT.balloon[1] * k;
      if (alpha < 1) ctx.globalAlpha = alpha;
      ctx.drawImage(sprite.canvas, bx - sprite.ox, by - sprite.oy, sprite.cw, sprite.ch);
      if (alpha < 1) ctx.globalAlpha = 1;
    }
  }
  /** ほかの調教師の車（絵の時だけ）。相手の3頭の平均の位置に並べ、車体の絵の車輪を丸く切り抜いて回す。 */
  function drawRivalSuvs(camX) {
    const cars = art && preparedRivalSuvs;
    if (!cars) return;
    const { scale: k, ground, radius: r, drift } = RIVAL_SUV_ART;
    const t = (race?.t || 0) + afterGoal();
    const pack = race ? race.rivals.reduce((sum, rival) => sum + viewDistance(rival), 0) / race.rivals.length : 0;
    ctx.save();
    for (let i = 0; i < cars.length; i++) {
      const { body, wheels, at } = cars[i];
      const m = pack + at + (reducedMotion ? 0 : Math.sin(t * 0.45 + i * 2.1) * drift);
      const x = PLAYER_SCREEN_X + (m - camX) * PX_PER_M;
      const left = x - SUV_ART.centerX * k, top = ground - SUV_ART.ground * k + (reducedMotion ? 0 : Math.sin(t * 9 + i * 1.7) * 0.8);
      if (left > W || left + body.width * k < 0) continue;
      ctx.fillStyle = "rgba(40,25,10,0.24)"; ctx.beginPath(); ctx.ellipse(x, ground - 1, 312 * k, 22 * k, 0, 0, Math.PI * 2); ctx.fill();
      ctx.drawImage(body, left, top, body.width * k, body.height * k);
      const angle = reducedMotion ? 0 : (m * PX_PER_M) / (SUV_ART.radius * k);
      for (let n = 0; n < wheels.length; n++) {
        const [wx, wy] = SUV_ART.wheels[n];
        ctx.save(); ctx.translate(left + wx * k, top + wy * k); ctx.rotate(angle);
        ctx.drawImage(wheels[n], -r * k, -r * k, r * 2 * k, r * 2 * k);
        ctx.restore();
      }
    }
    ctx.restore();
  }
  function drawSuv() {
    const { x, y } = suvPosition();
    if (art) { drawSuvSprite(x, y); return; }
    const t = race?.t || 0;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = "rgba(40,25,10,0.28)"; ctx.beginPath(); ctx.ellipse(0, 30, 92, 9, 0, 0, Math.PI * 2); ctx.fill();
    // 車体（白いSUV）。
    ctx.fillStyle = "#f3f1ea"; roundRect(-86, -14, 172, 38, 8);
    ctx.fillStyle = "#e4e0d4"; roundRect(-56, -40, 112, 30, 10);
    ctx.fillStyle = "#39506a"; roundRect(-50, -36, 44, 22, 4); roundRect(2, -36, 46, 22, 4);
    // 窓から出たリモコンのアンテナと、覗く調教師。
    ctx.fillStyle = "#3b2e22"; ctx.beginPath(); ctx.arc(28, -24, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#1a120c"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(44, -28); ctx.lineTo(60, -62); ctx.stroke();
    ctx.fillStyle = Math.sin(t * 10) > 0 ? "#8ee6a8" : "#2f6b44"; ctx.beginPath(); ctx.arc(60, -63, 3, 0, Math.PI * 2); ctx.fill();
    // 車輪。
    for (const wx of [-52, 54]) {
      ctx.fillStyle = "#1a1a1a"; ctx.beginPath(); ctx.arc(wx, 26, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#9a9a9a"; ctx.beginPath(); ctx.arc(wx, 26, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#444"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(wx, 26); ctx.lineTo(wx + Math.cos(t * 18) * 7, 26 + Math.sin(t * 18) * 7); ctx.stroke();
    }
    ctx.restore();
  }
  function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); }
  /** lane（列の id か "suv"）の砂煙を描く。 */
  function drawDust(lane) {
    const list = dustByLane.get(lane);
    if (!list?.length) return;
    const sprites = art?.dust, atlas = art?.blenderDust;
    for (let i = 0; i < list.length; i++) {
      const puff = list[i];
      const r = puff.r * puff.s, a = Math.max(0, puff.a);
      if (atlas || sprites) {
        const size = r * DUST_ART.size;
        const x = puff.x - size * DUST_ART.right, y = puff.y + DUST_ART.ground * puff.s - size * DUST_ART.bottom;
        ctx.globalAlpha = Math.min(1, a * DUST_ART.alpha);
        if (atlas) {
          const { size: cell, frames } = BLENDER_DUST;
          const frame = Math.min(frames - 1, Math.floor((1 - a / puff.birthAlpha) * frames));
          ctx.drawImage(atlas, frame * cell, 0, cell, cell, x, y, size, size);
        } else {
          // 元の絵に戻る場合、最初に選んだ大きさの絵を使い続ける。
          puff.k ??= puff.r < 10 ? 0 : puff.r < 17 ? 1 : 2;
          ctx.drawImage(sprites[puff.k], x, y, size, size);
        }
        continue;
      }
      const glow = ctx.createRadialGradient(puff.x, puff.y, 0, puff.x, puff.y, r);
      glow.addColorStop(0, `rgba(238, 210, 160, ${a})`); glow.addColorStop(0.6, `rgba(222, 186, 132, ${a * 0.55})`); glow.addColorStop(1, "rgba(222, 186, 132, 0)");
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(puff.x, puff.y, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function getCueLabelSprite(text, scale) {
    const key = `${text}:${scale.toFixed(2)}`;
    const prev = cueLabelCache.get(key);
    if (prev) return prev;
    const res = Math.max(2, Math.ceil(scale * 1.5)), pad = 4, h = 34;
    const c = document.createElement("canvas");
    const g = c.getContext("2d");
    g.font = `900 18px ${FONT}`;
    const w = Math.ceil(g.measureText(text).width) + 32;
    const cw = w + pad * 2, ch = h + pad * 2;
    c.width = Math.ceil(cw * res); c.height = Math.ceil(ch * res);
    g.scale(res, res);
    g.translate(cw / 2, ch / 2);
    g.fillStyle = "#ffcf5a"; g.strokeStyle = "#7a4a08"; g.lineWidth = 2.5;
    g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 17); g.fill(); g.stroke();
    g.font = `900 18px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = "#3a2006"; g.fillText(text, 0, 1);
    const cached = { canvas: c, cw: cw * scale, ch: ch * scale, ox: (cw / 2) * scale, oy: (ch / 2) * scale };
    cueLabelCache.set(key, cached);
    return cached;
  }
  /** 自分のラクダの頭の上: 輪が出ていない間は金の▼（自分の目印）、輪が出たら声かけの輪。 */
  function drawCue() {
    if (phase !== "race" && phase !== "countdown") return;
    const cue = phase === "race" && resumeLead <= 0 ? activeCue(race) : null;
    const { x: cx, y: cy, detached } = cuePoint();
    const t = race?.t || 0;
    if (!cue) {
      if (detached) return;
      const bob = reducedMotion ? 0 : Math.sin(t * 6) * 4;
      ctx.save(); ctx.translate(cx, cy - 44 + bob);
      ctx.fillStyle = "rgba(60,30,4,0.45)"; ctx.beginPath(); ctx.moveTo(-15, -9); ctx.lineTo(17, -9); ctx.lineTo(1, 13); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ffcf5a"; ctx.strokeStyle = "#7a4a08"; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-16, -12); ctx.lineTo(16, -12); ctx.lineTo(0, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      // スタート前と出だしは「これがあなたのラクダ」の吹き出し。
      if (phase === "countdown" || t < 1.5) {
        const sprite = getCueLabelSprite("あなたのラクダ  ハビーバ", textScale);
        ctx.drawImage(sprite.canvas, cx - sprite.ox, cy - 64 - 22 * textScale - sprite.oy, sprite.cw, sprite.ch);
      }
      return;
    }
    // 内側の目標の輪。
    ctx.lineWidth = 6; ctx.strokeStyle = "rgba(58,30,6,0.5)"; ctx.beginPath(); ctx.arc(cx, cy, CUE_AT.inner, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 3; ctx.strokeStyle = "rgba(255,245,220,0.95)";
    ctx.beginPath(); ctx.arc(cx, cy, CUE_AT.inner, 0, Math.PI * 2); ctx.stroke();
    const progress = clamp(cue.progress, 0, 1.3);
    const radius = CUE_AT.inner + (1 - Math.min(progress, 1)) * CUE_AT.outer;
    const late = cue.dt > 0;
    // 縮む輪は濃い縁を先に引いて、砂の上でも読めるようにする。競り合いの間は朱色。
    ctx.lineWidth = 9; ctx.strokeStyle = `rgba(58,30,6,${late ? 0.25 : 0.55})`; ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 5; ctx.strokeStyle = late ? `rgba(255,120,120,${clamp(1 - cue.dt / CUE.good, 0, 1)})` : race.player.duel ? "rgba(255, 150, 90, 0.98)" : "rgba(255, 210, 110, 0.95)";
    ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.stroke();
    if (Math.abs(cue.dt) <= CUE.perfect) { ctx.fillStyle = "rgba(255,230,160,0.35)"; ctx.beginPath(); ctx.arc(cx, cy, CUE_AT.inner, 0, Math.PI * 2); ctx.fill(); }
    // 最初の1本の最初の輪には、輪のすぐ上に一言（「あなたのラクダ」の札と同じ金の札）。押す場所は左下のボタンが光って示す。
    if (coach?.step === "voice" || detached) {
      const text = coach?.step === "voice" ? (Math.abs(cue.dt) <= CUE.good ? "いま、声！" : "「今！」が出たら声！") : "ハビーバ";
      const sprite = getCueLabelSprite(text, textScale);
      ctx.drawImage(sprite.canvas, cx - sprite.ox, cy - CUE_AT.inner - CUE_AT.outer - 14 - 17 * textScale - sprite.oy, sprite.cw, sprite.ch);
    }
  }
  /** スタートの柵: 走路を横切る赤白の棒。GO で上へ跳ね上がる。 */
  function drawStartBar(camX) {
    const sx = PLAYER_SCREEN_X + (0 - camX) * PX_PER_M + 118;
    if (sx < -60 || sx > W + 60) return;
    const lift = goTime < 0 ? 0 : Math.min(1, goTime / 0.28);
    const rise = (1 - (1 - lift) ** 3) * 300;
    if (rise >= 300) return;
    ctx.save(); ctx.globalAlpha = 1 - lift * 0.6;
    const top = 398 - rise, bottom = 600 - rise, slant = 26;
    // 奥から手前へ少し傾けた棒（手前ほど右）。赤白の縞。
    const len = Math.hypot(slant, bottom - top), angle = Math.atan2(bottom - top, slant);
    ctx.translate(sx - slant / 2, top); ctx.rotate(angle);
    for (let i = 0; i < len; i += 22) { ctx.fillStyle = (i / 22) % 2 ? "#fffaf0" : "#c8302a"; ctx.fillRect(i, -5, Math.min(22, len - i), 10); }
    ctx.strokeStyle = "rgba(40,20,6,0.55)"; ctx.lineWidth = 1.5; ctx.strokeRect(0, -5, len, 10);
    ctx.restore();
  }
  /** 手前の砂地を旗と同じ視差（1.35倍）で流す砂粒・筋。序盤から手前のスピード感を見せる。 */
  function drawForegroundScroll(camX) {
    if (reducedMotion || !race || phase !== "race") return;
    const move = camX * PX_PER_M * FLAG_ART.parallax, span = W + 80;
    ctx.save();
    for (const p of fgPebbles) {
      const x = W + 40 - (((p.x + move) % span) + span) % span;
      ctx.fillStyle = p.light ? "rgba(255,232,190,0.22)" : "rgba(48,26,10,0.26)";
      ctx.fillRect(x, p.y, p.w, 2.5);
    }
    ctx.restore();
  }
  /** 速さの線: 自分の速さ・スタートの飛び出し・ムチ・スパートで濃く、数を増やす。layer 0 は奥（空と柵の上）、1 は手前。 */
  function drawSpeedLines(layer) {
    if (reducedMotion || !race || phase !== "race") return;
    const boosting = race.player.whipping;
    const fast = clamp((race.player.speed - 15.5) / 5.5, 0, 1);
    const launch = goTime >= 0 && goTime < 2.2 ? (1 - goTime / 2.2) * 0.42 : 0;
    const power = clamp(fast * 0.6 + launch + (boosting ? 0.45 : 0) + (inSpurt(race) ? 0.3 : 0), 0, 1);
    if (power < 0.08) return;
    const move = viewDistance(race.player) * PX_PER_M;
    ctx.save();
    ctx.lineCap = "round";
    streaks.forEach((line, i) => {
      if ((i % 2) !== layer || i / streaks.length > 0.35 + power * 0.65) return;
      // 奥は柵とテントの高さだけ（空に線を引くと傷に見える）、手前は道と手前の砂。
      const y = layer ? 600 + (line.y % 110) : 318 + (line.y % 70);
      const x = W - ((line.x + move * line.v * 1.6) % (W + 300));
      const len = line.len * (0.6 + power);
      const g = ctx.createLinearGradient(x, 0, x + len, 0);
      g.addColorStop(0, "rgba(255,248,230,0)"); g.addColorStop(1, `rgba(255,248,230,${0.25 + power * 0.45})`);
      ctx.strokeStyle = g; ctx.lineWidth = layer ? 3 : 2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.stroke();
    });
    ctx.restore();
  }
  /** 自機の上下を走る白青の風。声の輪・名札・ラクダ本体は空ける。 */
  function drawWhipWind() {
    if (reducedMotion || phase !== "race" || !race?.player.whipping) return;
    const x = playerX(), y = laneOf("player").y, baseLength = inSpurt(race) ? 130 : 85;
    ctx.save(); ctx.lineCap = "round";
    for (let i = 0; i < 12; i++) {
      const offset = 350 - ((race.t * (420 + i * 21) + i * 91) % 700);
      const sx = x + offset, sy = y + (i % 2 ? 39 + (i % 3) * 9 : -142 - (i % 3) * 8);
      const len = baseLength + (i % 4) * 19;
      let shape = whipWindShapes.get(len);
      if (!shape) {
        const path = new Path2D();
        path.moveTo(0, 0); path.lineTo(len, -3);
        const gradient = ctx.createLinearGradient(0, 0, len, 0);
        gradient.addColorStop(0, "rgba(110,226,255,0)");
        gradient.addColorStop(.7, "rgba(173,240,255,.7)");
        gradient.addColorStop(1, "rgba(255,255,255,.95)");
        shape = { path, gradient };
        whipWindShapes.set(len, shape);
      }
      ctx.save(); ctx.translate(sx, sy);
      ctx.strokeStyle = "rgba(21,68,82,.35)"; ctx.lineWidth = 6;
      ctx.stroke(shape.path);
      ctx.strokeStyle = shape.gradient; ctx.lineWidth = 3; ctx.stroke(shape.path);
      ctx.restore();
    }
    ctx.restore();
  }
  /** 風よけ: 前のラクダから自分へ、風が割れて流れる線と「風よけ」の札。息が戻っていることを絵で見せる。 */
  function drawDraft() {
    if (phase !== "race" || !race || draftFx < 0.04) return;
    const lane = laneOf("player"), x = playerX(), y = lane.y;
    ctx.save();
    if (!reducedMotion) {
      ctx.lineCap = "round";
      for (let i = 0; i < 7; i++) {
        // ラクダの背の上を、前から後ろへ弧を描いて抜ける風。
        const k = ((race.t * (1.1 + i * 0.13) + i * 0.37) % 1), bow = 34 + (i % 3) * 16;
        const sx = x + 150 - k * 330, sy = y - 44 * BODY - (i % 4) * 13 - Math.sin(k * Math.PI) * bow * 0.35;
        const len = 46 + (i % 3) * 18;
        const fade = Math.sin(k * Math.PI) * draftFx;
        const g = ctx.createLinearGradient(sx, sy, sx + len, sy);
        g.addColorStop(0, "rgba(190,246,220,0)"); g.addColorStop(1, `rgba(214,255,236,${0.75 * fade})`);
        ctx.strokeStyle = `rgba(24,70,52,${0.28 * fade})`; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx + len / 2, sy - 5, sx + len, sy + 1); ctx.stroke();
        ctx.strokeStyle = g; ctx.lineWidth = 2.5; ctx.stroke();
      }
    }
    // 札: 自分のラクダの後ろ上。「風よけ 息↑」。
    ctx.globalAlpha = draftFx;
    ctx.translate(x - 96 * BODY, y - 88 * BODY); ctx.scale(Math.min(textScale, 1.35), Math.min(textScale, 1.35));
    const text = "風よけ  息↑";
    ctx.font = `900 15px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const w = ctx.measureText(text).width + 22, h = 24;
    ctx.fillStyle = "rgba(14,52,40,0.86)"; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 5); ctx.fill();
    ctx.strokeStyle = "#9ff0cf"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = "#e4fff3"; ctx.fillText(text, 0, 1);
    ctx.restore();
  }
  /** 息切れ（ムチが止まっている間）は、計器だけでなくラクダ自身にも出す: 鼻先から白い息が後ろへ流れる（#221「状態をキャラで伝える」）。 */
  function drawBreath() {
    if (phase !== "race" || !race?.player.whipLocked) return;
    const lane = laneOf("player"), x = playerX() + 80 * lane.scale * BODY, y = lane.y - 58 * lane.scale * BODY;
    ctx.save(); ctx.lineWidth = 2; ctx.strokeStyle = "rgba(58,30,6,0.7)"; ctx.fillStyle = "rgba(255,250,240,0.92)";
    for (let i = 0; i < 3; i++) {
      const k = reducedMotion ? (i + 1) / 4 : (race.t * 1.9 + i / 3) % 1;
      ctx.globalAlpha = Math.sin(k * Math.PI);
      ctx.beginPath(); ctx.arc(x + 8 - k * 46, y - 4 - k * 14 + (i % 2) * 5, (4 + k * 7) * Math.min(textScale, 1.4), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  /** 競り合い: 相手との間に火花と「VS」、相手の頭上に「粘る！」。残り時間は細い帯で見せる。 */
  function drawDuel() {
    if (phase !== "race" || !race || !duelFx) return;
    const rival = race.rivals.find(r => r.id === duelFx.who);
    if (!rival) return;
    const mine = laneOf("player"), theirs = laneOf(rival.id);
    const ax = playerX(), bx = screenX(rival);
    const mx = (ax + bx) / 2 + 30, my = (mine.y + theirs.y) / 2 - 62 * BODY;
    const pulse = reducedMotion ? 0.5 : (Math.sin(duelFx.age * 16) + 1) / 2;
    ctx.save();
    if (!reducedMotion) {
      for (let i = 0; i < 6; i++) {
        const a = duelFx.age * 9 + i * 1.05, r = 20 + ((duelFx.age * 60 + i * 13) % 26);
        ctx.strokeStyle = `rgba(255,${190 + (i % 2) * 40},90,${0.85 - r / 60})`; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(mx + Math.cos(a) * 14, my + Math.sin(a) * 10); ctx.lineTo(mx + Math.cos(a) * r, my + Math.sin(a) * r * 0.7); ctx.stroke();
      }
    }
    ctx.translate(mx, my); ctx.scale(Math.min(textScale, 1.35) * (1 + pulse * 0.08), Math.min(textScale, 1.35) * (1 + pulse * 0.08));
    // 手描きの「VS」（CR-WD09）。読めなければ書体に縁取り。
    const vs = art?.words?.VS;
    if (vs) ctx.drawImage(vs, -VS_ART.width / 2, -VS_ART.width * vs.height / vs.width / 2, VS_ART.width, VS_ART.width * vs.height / vs.width);
    else {
      ctx.font = `900 26px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
      ctx.lineWidth = 7; ctx.strokeStyle = "#4a1a04"; ctx.strokeText("VS", 0, 0);
      ctx.fillStyle = "#ffcf5a"; ctx.fillText("VS", 0, 0);
    }
    ctx.restore();
    // 相手の頭上の「粘る！」と、粘りの残り（赤い帯が縮む）。
    const left = clamp((rival.duelUntil - race.t) / 2.4, 0, 1);
    ctx.save();
    ctx.translate(bx - 14 * theirs.scale * BODY, theirs.y - 104 * theirs.scale * BODY + 9); ctx.scale(Math.min(textScale, 1.35), Math.min(textScale, 1.35));
    ctx.font = `900 15px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const text = `${rival.name}が粘る！`, w = ctx.measureText(text).width + 20, h = 24;
    ctx.fillStyle = "rgba(74,16,10,0.88)"; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 5); ctx.fill();
    ctx.fillStyle = "#ff8a6a"; ctx.fillRect(-w / 2 + 3, h / 2 - 4, (w - 6) * left, 2);
    ctx.fillStyle = "#ffe2d6"; ctx.fillText(text, 0, 0);
    ctx.restore();
  }
  /** 火花・波紋・「抜いた」の文字・スパートの色。 */
  function drawEffects() {
    ctx.save();
    for (const w of waves) {
      const k = 1 - w.age / w.life;
      ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(58,30,6,${k * 0.45})`; ctx.lineWidth = w.width * k + 5; ctx.stroke(); // 濃い縁を先に（明るい砂の上でも読める）
      ctx.strokeStyle = `rgba(${w.color.join(",")},${k * 0.95})`; ctx.lineWidth = w.width * k + 1; ctx.stroke();
    }
    for (const p of sparks) {
      const k = 1 - p.age / p.life;
      ctx.fillStyle = p.smoke ? `rgba(${p.color.join(",")},${k * 0.45})` : `rgba(${p.color.join(",")},${k})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.smoke ? p.r * (1.5 - k) * 2 : p.r * (0.5 + k * 0.5), 0, Math.PI * 2); ctx.fill();
    }
    // ヒットマーク: はっきりした形（星）を濃い縁取りで。真ん中は空けて騎手を隠さない。一気に開いて早く消える（#130）。
    for (const m of hitMarks) {
      const k = m.age / m.life, at = m.at === "cue" ? cuePoint() : m.at;
      const r = m.r * far() * (0.5 + 0.62 * (1 - (1 - Math.min(1, k * 2.5)) ** 2)), inner = r * 0.56, hole = r * 0.38;
      ctx.save(); ctx.translate(at.x, at.y); ctx.rotate(m.turn + k * 0.4); ctx.globalAlpha = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45;
      ctx.beginPath();
      for (let i = 0; i < m.spikes * 2; i++) {
        const a = i / (m.spikes * 2) * Math.PI * 2, d = i % 2 ? inner : r;
        if (i) ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d); else ctx.moveTo(d, 0);
      }
      ctx.closePath();
      ctx.moveTo(hole, 0); ctx.arc(0, 0, hole, 0, Math.PI * 2, true);
      ctx.fillStyle = `rgb(${m.color.join(",")})`; ctx.fill("evenodd");
      ctx.lineJoin = "round"; ctx.lineWidth = 3.5; ctx.strokeStyle = "#3a1c06"; ctx.stroke();
      ctx.restore();
    }
    const lane = laneOf("player");
    for (const f of floaters) {
      const k = f.age / f.life, up = f.kind === "up";
      ctx.globalAlpha = k < 0.15 ? k / 0.15 : 1 - Math.max(0, (k - 0.6) / 0.4);
      ctx.font = `900 ${Math.round(30 * textScale)}px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const duel = f.kind === "duel";
      const y = lane.y - (duel ? 196 : 96 + (f.row || 0) * 44) - k * 40;
      let fx = playerX() + (duel ? 40 : 150);
      if (portrait) { // 縦では、字が見えている端で切れないよう内側へ寄せる
        const [seenL, seenR] = viewSpan(), half = ctx.measureText(f.text).width / 2 + 10;
        fx = clamp(fx, seenL + half, Math.max(seenL + half, seenR - half));
      }
      ctx.lineJoin = "round";
      ctx.lineWidth = 7; ctx.strokeStyle = duel ? "#4a1a04" : up ? "#0c3a18" : "#4a0c0c"; ctx.strokeText(f.text, fx, y);
      ctx.fillStyle = duel ? "#ffcf5a" : up ? "#9dffb4" : "#ff9a9a"; ctx.fillText(f.text, fx, y);
    }
    ctx.globalAlpha = 1;
    if (spurtTint > 0 || (race && inSpurt(race) && phase === "race")) {
      // スパート区間は画面の縁を赤みの夕日色に。入った瞬間は強く。
      if (!spurtVignette) {
        spurtVignette = ctx.createRadialGradient(W / 2, H * 0.55, H * 0.35, W / 2, H * 0.55, H * 0.95);
        spurtVignette.addColorStop(0, "rgba(255,120,40,0)");
        spurtVignette.addColorStop(1, "rgba(255,96,32,1)");
      }
      ctx.globalAlpha = 0.24 + spurtTint * 0.28;
      ctx.fillStyle = spurtVignette; ctx.fillRect(-20, -20, W + 40, H + 40);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
  function drawConfetti() {
    for (const piece of confetti) {
      ctx.save(); ctx.translate(piece.x, piece.y); ctx.rotate(piece.rot); ctx.fillStyle = `hsl(${piece.hue} 85% 65%)`; ctx.fillRect(-5, -3, 10, 6); ctx.restore();
    }
  }
  const chips = new Map();
  /** 順位表の4枚の札を作る（以後は並び順だけ変えて、入れ替わりを滑らせる）。 */
  function buildStandings() {
    chips.clear();
    standingsNode.replaceChildren(...raceCamels.map(camel => {
      const badge = el("b.camel-rank-badge"), gap = el("small.camel-chip-gap");
      const chip = el("li", { dataset: { who: camel.id, test: camel.id === "player" ? "camel-standing-player" : null }, style: { "--camel-color": camel.color } }, [
        badge, el("span.camel-chip-name", { text: camel.id === "player" ? `★ ${camel.name}` : camel.name }), gap]);
      chips.set(camel.id, { chip, badge, gap, position: 0, difference: null, moveTimer: 0 });
      return chip;
    }));
  }
  function renderStandings() {
    const leader = raceRows[0];
    for (const row of raceRows) {
      const item = chips.get(row.id), { chip, badge, gap, position } = item;
      if (position !== row.position) {
        item.position = row.position;
        chip.style.setProperty("--pos", String(row.position - 1));
        chip.dataset.pos = badge.textContent = String(row.position);
        if (position) {
          chip.dataset.move = row.position < position ? "up" : "down";
          clearTimeout(item.moveTimer);
          item.moveTimer = setTimeout(() => { delete chip.dataset.move; }, 900);
        }
      }
      const difference = row.finishedAt !== null ? "GOAL" : row.position === 1 ? "TOP" : Math.max(0, Math.round(leader.distance - row.distance));
      if (difference !== item.difference) {
        item.difference = difference;
        gap.textContent = typeof difference === "number" ? `↓${difference}m` : difference;
      }
    }
  }
  const hudCache = {};
  const setOnce = (key, value, apply) => { if (hudCache[key] !== value) { hudCache[key] = value; apply(value); } };
  /** HUD を今のレースに合わせる（変わった所だけ書き換える）。 */
  function updateHud(force = false) {
    if (!race) return;
    if (force) for (const key of Object.keys(hudCache)) delete hudCache[key];
    for (const camel of raceCamels) {
      setOnce(`dot-${camel.id}`, Math.round(clamp(camel.distance / race.length, 0, 1) * 1000) / 1000, x => dots.get(camel.id)?.style.setProperty("--x", String(x)));
    }
    setOnce("time", fmtTime(race.t), text => { clockTime.data = text; });
    const lit = Math.round(race.player.rhythm * 5);
    setOnce("rhythm", lit, n => rhythmBars.forEach((bar, i) => bar.classList.toggle("on", i < n)));
    const stamina = Math.round(race.player.stamina);
    setOnce("stamina", stamina, v => { staminaValue.data = String(v); staminaFill.style.setProperty("--v", String(v / 100)); });
    const readout = camelStaminaReadout(race);
    const locked = readout.state === "spent";
    setOnce("staminaState", readout.state, state => {
      staminaNode.dataset.state = state; signalButton.dataset.stamina = state; pacingNode.dataset.state = state;
      if (phase === "race" && ["low", "tired", "spent"].includes(state)) {
        announce(readout.message);
        // 注意の音は小さく高く（外した声と聞き分ける）。ムチが止まった時は、その瞬間の音（whipEmpty）に任せる。
        if (state !== "spent" && race.t - lastStaminaNotice >= 6) { sfx("miss", FEEL.se.notice); lastStaminaNotice = race.t; }
      }
    });
    setOnce("pacing", readout.message, text => { pacingText.textContent = text; });
    setOnce("reserve", readout.reserveText, text => { reserveText.textContent = text; });
    const boostHidden = phase !== "race" || !readout.accelerating;
    if (boostLabel.hidden !== boostHidden) boostLabel.hidden = boostHidden;
    const spurt = inSpurt(race);
    const state = locked ? "spent" : race.player.whipping ? "whipping" : spurt ? "spurt" : "ready";
    setOnce("signal", state, value => { signalButton.dataset.state = value; });
    // 空になった後は、使えるようになるまでの戻り具合を暗く満たす。
    setOnce("cool", locked ? Math.round((1 - clamp(race.player.stamina / WHIP.resume, 0, 1)) * 50) / 50 : 0, v => signalButton.style.setProperty("--cool", String(v)));
    // ムチの横の小さな字: 押している間・スパート・息切れ。
    setOnce("signalNote", state === "spent" ? "息を整え中" : state === "whipping" ? `−${Math.round(whipDrain(race))}/秒`
      : race.player.duel ? "抜き切れ！" : spurt ? "スパート！" : race.player.drafting ? "風よけ中" : "押している間", text => { signalCost.textContent = text; });
    // 速度計（m/s × 3.6）。ムチの間は赤、一伸びの間は金。
    const kmh = Math.round(race.player.speed * 3.6);
    setOnce("speed", kmh, v => { speedValue.data = String(v); speedFill.style.setProperty("--v", String(clamp((v - 50) / 40, 0, 1))); });
    setOnce("speedState", race.player.whipping ? "whip" : race.player.surge > 0.6 ? "surge" : "cruise", v => { speedNode.dataset.state = v; });
    const cue = phase === "race" && resumeLead <= 0 ? activeCue(race) : null;
    const cueState = !cue ? "off" : Math.abs(cue.dt) <= CUE.good ? "on" : "soon";
    setOnce("cue", cueState, renderVoiceCue);
    // 判定の文字（PERFECT 等）は、表示中だけ輪のすぐ上に合わせる（非表示中の毎フレーム Layout を避ける）。
    if (feedbackTimer > 0) syncFeedbackPosition();
    setOnce("draft", phase === "race" && race.player.drafting ? "on" : "off", v => { staminaNode.dataset.draft = v; signalButton.dataset.draft = v; });
    setOnce("duel", phase === "race" && race.player.duel ? "on" : "off", v => { voiceButton.dataset.duel = v; signalButton.dataset.duel = v; root.dataset.duel = v; });
  }
  function openResult() {
    if (phase === "result") return;
    // 記録はゴールの瞬間に入っている（commitRun）。ここでは見せるだけ。
    const run = commitRun(), score = run;
    setPhase("result");
    const previousBest = cupBest(run.cup, runs.slice(0, -1));
    const isBest = previousBest >= 0 && score.total > previousBest;
    announce(`${score.rank}位でゴール。スコア${score.total}、評価${score.grade}。`);
    const resultMargins = margins || finishMargins(race);
    const resultEdge = score.rank === 1 ? resultMargins?.behind : resultMargins?.ahead;
    const bar = (label, value, max) => el("div.camel-score-row", [
      el("span", { text: label }), el("div.camel-score-bar", [el("i", { style: { width: `${(value / max) * 100}%` } })]),
      el("b", { text: `${value}／${max}` })]);
    // 点数は0から数え上げ、評価の判子を押す（動きを減らす設定ではすぐ出す）。
    const totalNode = el("strong", { text: String(score.total) });
    if (!reducedMotion) {
      const started = performance.now(), shownRun = runs.length;
      totalNode.textContent = "0";
      const count = now => {
        if (done || runs.length !== shownRun || phase !== "result") return;
        const k = Math.min(1, (now - started - 300) / 900);
        totalNode.textContent = String(Math.round(Math.max(0, k) ** 0.6 * score.total));
        if (k < 1) requestAnimationFrame(count);
      };
      requestAnimationFrame(count);
      setTimeout(() => { if (!done && runs.length === shownRun && phase === "result") sfx("stamp"); }, 1050);
    }
    // 次の目標: 次の評価までの点、今回いちばん伸びる所を1つ、大会の条件のうち届いたもの・届かなかったもの。
    let struggling = 0;
    for (let i = runs.length - 1; i >= 0 && runs[i].rank === 4; i--) struggling += 1;
    const next = camelNextGoal(run, { mastered: !!cupRecords[run.cup]?.mastered || runs.slice(0, -1).some(item => item.cup === run.cup && (camelMastered(item) || camelExpert(item))),
      best: previousBest >= 0 ? previousBest : null, struggling, canChooseCup: allowRetry });
    const nextNode = el("div.camel-next", { dataset: { test: "camel-next" } }, [
      next.praise.length ? el("p.camel-next-praise", next.praise.map(text => el("b", { text }))) : null,
      el("p.camel-next-grade", [el("b", { text: next.grade }), next.record ? el("span", { text: next.record }) : null, next.tip ? el("span", { text: next.tip }) : null]),
      next.cup ? el("p.camel-next-cup", [el("b", { text: next.cup.label }),
        ...next.cup.items.map(item => el("span", { dataset: { ok: String(item.ok) }, text: `${item.ok ? "✓" : "✗"} ${item.text}` }))]) : null,
      next.ease ? el("p.camel-next-ease", { text: next.ease, dataset: { test: "camel-next-ease" } }) : null,
    ]);
    const again = el("button.btn.primary", { type: "button", text: "もう一度", dataset: { test: "camel-retry" }, onclick: () => { sfx("select"); startRace(); } });
    const choose = el("button.btn", { type: "button", text: "大会を選ぶ", dataset: { test: "camel-choose-cup" }, onclick: () => { sfx("click"); openCups(); } });
    const leave = el("button.btn", { type: "button", text: "終える", dataset: { test: "camel-finish" }, onclick: () => { sfx("click"); cleanup(true); } });
    const card = el("div.camel-card.camel-result", { dataset: { test: "camel-result", rank: String(score.rank), grade: score.grade, total: String(score.total) } }, [
      el("p.camel-eyebrow", { text: `${camelCup(run.cup).name} / RESULT` }),
      el("div.camel-result-head", [
        el("div.camel-medal", { dataset: { rank: String(score.rank) } }, [el("strong", { text: String(score.rank) }), el("span", { text: "位" })]),
        el("div.camel-result-score", [
          el("p.camel-time", { text: `TIME ${fmtTime(score.time)}${resultEdge ? `・${resultEdge.name}と ${resultEdge.seconds.toFixed(2)}秒差` : ""}`, dataset: { test: "camel-result-time" } }),
          el("p.camel-total", [el("small", { text: "SCORE" }), totalNode, el("small", { text: "/ 100" })]),
        ]),
        el("div.camel-grade-letter", { dataset: { grade: score.grade } }, [el("small", { text: "評価" }), el("strong", { text: score.grade })]),
      ]),
      bar("順位", score.parts.rank, 40), bar("声かけ", score.parts.timing, 35), bar("スタミナ", score.parts.stamina, 25),
      // 細目（PERFECT の数など）は畳んでおき、「内訳」を押した時だけ出す（2026-11-27「まだ文字が多い」）
      el("ul.camel-stats", { hidden: true, dataset: { test: "camel-stats" } }, [["PERFECT", score.stats.perfect], ["GOOD", score.stats.good], ["見送り", score.stats.lost],
        ["無駄な声", score.stats.spam ? `${score.stats.miss}（連打${score.stats.spam}）` : score.stats.miss], ["競り合い", `${score.stats.duelsWon}勝／${score.stats.duels}回`], ["ムチ", `${score.stats.whipTime}秒（スパート${score.stats.spurtWhip}秒）`]]
        .map(([label, value]) => el("li", [el("small", { text: label }), el("b", { text: String(value) })]))),
      nextNode,
      isBest ? el("p.camel-best", { text: "自己ベスト更新！", dataset: { test: "camel-new-best" } }) : null,
      camelMastered(run) ? el("p.camel-best", { text: "中級認定！ 連打に頼らず、声と息を合わせた走り。追加の火種は初回認定時のみ。" })
        : camelExpert(run) ? el("p.camel-best", { text: "称号獲得：砂漠の名調教師" })
        : run.cup === "expert" && camelCupQualified(run) ? el("p.camel-best", { text: "上級クリア！ 次は1位・S・連打なしで称号。", dataset: { test: "camel-top-clear" } }) : null,
      el("div.camel-card-actions", allowRetry ? [again, choose, leave] : [leave]),
    ]);
    const statsNode = card.querySelector(".camel-stats");
    const statsButton = el("button.camel-more", { type: "button", text: "内訳", "aria-expanded": "false", dataset: { test: "camel-stats-toggle" },
      onclick: () => { const open = statsNode.hidden; sfx("click"); statsNode.hidden = !open; statsButton.setAttribute("aria-expanded", String(open)); } });
    card.querySelector(".camel-card-actions").prepend(statsButton);
    // 「？」で遊び方を読んだあとは、同じ結果のカードへ戻す（採点・記録はやり直さない）。
    const showResult = () => {
      setPhase("result");
      resultInputUntil = performance.now() + 800;
      sheet.replaceChildren(card);
      sheet.hidden = false;
      // 低い画面ではカードが内側スクロールになる。素の focus() だとボタンへ勝手にスクロールして
      // メダルや見出しが上に切れるので、スクロールさせずに頭から見せる。
      (allowRetry ? again : leave).focus({ preventScroll: true });
    };
    card.append(helpButton(() => { totalNode.textContent = String(score.total); showResult(); }));
    showResult();
  }

  // ---- 開始 -----------------------------------------------------------------------------------------
  // 素材がそろうまでは仮デザインを見せず、読み込み完了後に完成画面を一斉に出す（読み込みが長ければ共通のロード画面へ）。
  const enterInitial = () => {
    if (done) return;
    onRotateGuardChange();
    applyLoadedAssets();
    draw();
    if (tutorial) openRaceGuide(); else if (cups) openCups(); else startRace();
  };
  const menuReady = tutorial && !portrait ? tutorialArt(TUTORIAL[0]) : !tutorial && cups ? cupArt() : null;
  if (camelAssetsReady() && !menuReady) {
    enterInitial();
  } else {
    const assets = Promise.all([loadAllCamelAssets(), menuReady]);
    void preloadCamelRaceSe();
    // ロード画面を開けないときも、素材の準備が終わるまで本体を伏せておく。
    void withMinigameLoading(() => assets, { host, label: "レース場へ向かっています…", signal })
      .catch(() => { if (!done) return assets; })
      .then(enterInitial)
      .catch(error => { cleanup(false); console.error(error); });
  }
  return promise;
}

/** 色を少し暗く／明るくする（#rrggbb）。 */
function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const c = v => clamp(v + amount, 0, 255);
  return `rgb(${c(n >> 16)}, ${c((n >> 8) & 255)}, ${c(n & 255)})`;
}

export { PLAYER_CAMEL, RIVAL_PROFILES };



