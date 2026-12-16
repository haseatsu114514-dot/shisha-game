// 一台勝負。常連は香味、吸い心地、火の扱いから一人ずつ。
// 日付と対戦相手が同じなら、申込みを閉じても、負けてやり直しても好みは変わらない。
import { seeded } from "../core/util.js";
import { BATTLE_ROSTER } from "../core/battle-roster.js";
import { mixExpression } from "../craft/flavor-profile.js";
import { drawFeel } from "../craft/draw-feel.js";

// 看板の味は brand/character_profiles.md に合わせる。相手の得意なところで
// 一票を取り返すか、ほかの二人に合わせるかは作り手に任せる。
const rival = (style, specialty, second, skill, specialtyPoints = 96) =>
  Object.freeze({ style, specialty, second, skill, specialtyPoints });
export const RIVALS = Object.freeze({
  naru: rival("バニラの甘い香り", "sweet", "heat", 92),
  adam: rival("ダブルアップルの深い余韻", "lasting", "sweet", 92),
  minto: rival("チョコミントの清涼感", "cool", "light", 91.5, 95),
  ageha: rival("しろくまグミの軽い吸い心地", "light", "sweet", 92),
  kumicho: rival("ドラゴンフルーツの立ち上がり", "first", "light", 92.5, 98),
  kuraudo: rival("カシスの余韻", "lasting", "sour", 92.5),
  ayatori: rival("柑橘の一口目とお茶の余韻", "first", "sour", 93, 98),
  steve: rival("レモンライムの酸味", "sour", "light", 92.5),
  volk: rival("ブラストミントと緻密な火加減", "cool", "care", 93, 95),
  da_silva: rival("パッションフルーツの弾ける酸味", "sour", "smoke", 93),
  master_hookah: rival("ライチの厚い煙", "smoke", "heat", 93.5),
  sheikh: rival("最後まで続く葡萄の香り", "lasting", "care", 93.5),
  dr_charcoal: rival("博士の記録・コーラの熱管理", "care", "smoke", 93.5),
});

// 店番の常連と同じ顔と呼び名。列は地元、東京、ドバイの順。
const PREFERENCES = {
  sweet: ["甘い香り", "ふわっと甘い香りがしたよ", "tonari-nose-1", "お団子ヘアの方", "mukai-coffee_lover-1", "珈琲ニット帽", "dubai-souq_shopper-1", "市場の橙シャツ"],
  cool: ["すっと抜ける清涼感", "すっと抜ける涼しさが好き", "tonari-reader-1", "丸眼鏡の読書班", "mukai-remote-1", "黒縁ノマド", "dubai-traveler-1", "寄り道の白帽子"],
  sour: ["キリッとした酸味", "キリッとした酸味がいいね", "tonari-first-1", "水色の髪留め", "mukai-new_tokyo-1", "お団子ふたつ", "dubai-majlis-a-1", "金の耳飾りの方"],
  smoke: ["たっぷりの煙", "ひと吸いで煙がたっぷり出たね", "tonari-train-b-2", "青いヘッドホン", "mukai-after_work-a-1", "黒キャップの方", "dubai-pair_tour-a-1", "金髪の地図係"],
  light: ["軽い吸い心地", "こっちのほうが軽く吸えたよ", "tonari-walkers-a-1", "黄緑パーカー隊長", "mukai-night_pair-a-1", "長めポニテ", "dubai-pair_tour-b-1", "赤毛の方"],
  lasting: ["長く続く味", "あとまで味が残ったのはこっち", "tonari-elder-1", "中折れ帽の方", "mukai-critic-3", "銀縁の通", "dubai-local_regular-1", "白グトラ"],
  heat: ["炭の焼き加減", "炭を上げる頃合いが見事だった", "tonari-worker-1", "定時の青シャツ", "mukai-office-1", "スーツの方", "dubai-business-1", "スーツで一服の方"],
  first: ["一口目の温度", "一口目がちょうどいい温度だった", "tonari-friends-a-1", "茶髪ポニーの方", "mukai-after_work-b-1", "黒髪ボブの方", "dubai-majlis-b-1", "緑のヒジャブ"],
  care: ["二度の熱調整", "二度の調整で温度を保ててたね", "tonari-talkers-a-2", "口ひげの語り手", "mukai-night_pair-b-1", "黒髪ロングの方", "dubai-vip-1", "なでつけ髪"],
};
const GROUPS = [["sweet", "cool", "sour"], ["smoke", "light", "lasting"], ["heat", "first", "care"]];

function regular(kind, region) {
  const row = PREFERENCES[kind];
  const index = region === "dubai" ? 6 : region === "tokyo" ? 4 : 2;
  const id = row[index];
  const image = new URL(`../../previews/portrait-stage/img/mob/${id}.webp`, import.meta.url).href;
  return { id, name: row[index + 1], image, kind, preference: row[0] };
}

export function rivalPlan(who, s) {
  if (!Object.hasOwn(RIVALS, who) || (who === "dr_charcoal" && s?.chapter !== 5)) return null;
  const opponent = RIVALS[who];
  const chapter = s?.chapter || 1;
  const region = chapter === 5 ? s?.flags?._ch2_region : chapter === 4 ? "dubai" : chapter === 3 ? "tokyo" : "home";
  const salt = (chapter * 100 + (s?.day || 1)) * 100 + BATTLE_ROSTER.indexOf(who) * 3;
  const guests = GROUPS.map((group, i) => {
    const kind = group.includes(opponent.specialty) ? opponent.specialty
      : group[Math.floor(seeded(s?.weatherSeed, salt + i) * group.length)];
    return regular(kind, region);
  });
  // 伸びは序盤から徐々に緩め、Lv99でも得意分野と苦手分野の差を保つ。
  const level = Math.max(1, Math.min(99, s?.growth?.level || 1));
  const skill = opponent.skill + 2 * (Math.sqrt(level) - Math.sqrt(5)) / (Math.sqrt(99) - Math.sqrt(5));
  return { who, style: opponent.style, guests, skill };
}

// 出来と好みを半々で見る。表示した小数第1位までの点で投票し、同点は挑戦者へ。
const rating = (work, preference) => Math.round((work + preference) * 5) / 10;
const points = value => Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;

// 好みは香りが強ければ良いという採点にせず、目安で頭打ちにする。
// 甘さ・清涼感・酸味は手持ちがなくてもダブルアップル・ミント・レモンで狙える。
function cupProfile(cs, shisha) {
  // 調整で葉が傷んでも、一口目に記録した香味は変えない。
  const impression = cs.pull?.impression;
  const values = impression && !impression.outside ? impression : mixExpression(cs, cs.pull?.temp).values;
  const flavor = (value, target) => 50 + points(value / target * 100) / 2;
  const care = (points(cs.careHistory?.[0]?.score) + points(cs.careHistory?.[1]?.score)) / 2;
  const heat = points(cs.heat?.score), first = points(cs.pull?.score);
  const draw = shisha.drawFeel || drawFeel(cs);
  // どの常連もまず、実際に操作した工程と完成品を味わう。大会専用の加点や順位は使わない。
  const work = .10 * points(cs.waterResult?.score) + .20 * points(cs.holes?.score) + .25 * heat
    + .10 * points(cs.steam?.score) + .10 * first + .15 * care + .10 * points(shisha.craftQuality);
  return {
    work, heat, first, care,
    sweet: flavor(values.sweetness, 5.4), cool: flavor(values.cooling, 4.5), sour: flavor(values.sourness, 5),
    smoke: points(shisha.smoke * 1.25), light: draw === "軽い" ? 100 : draw === "普通" ? 82 : 65,
    lasting: points(shisha.duration * 1.15),
  };
}

// いちばん惜しかった票に対し、好みで負けたらその好みを、出来で負けたら今回の弱い工程を案内する。
function nextTry(cs, judges) {
  const [near] = judges.filter(j => j.winner !== "hajime").sort((a, b) => (a.rival - a.mine) - (b.rival - b.mine));
  const steps = { water: cs.waterResult, holes: cs.holes, heat: cs.heat, steam: cs.steam,
    first: cs.pull, care1: cs.careHistory?.[0], care2: cs.careHistory?.[1] };
  const weakest = keys => keys.filter(key => Number.isFinite(steps[key]?.score))
    .sort((a, b) => steps[a].score - steps[b].score)[0];
  const reason = near.reason === "work" ? weakest(Object.keys(steps))
    : near.reason === "care" ? weakest(["care1", "care2"]) : near.reason;
  if (["sweet", "cool", "sour"].includes(reason) && cs.pull?.inZone === false) {
    return "香りを引き出すには、適温に合わせてから提供しよう。";
  }
  switch (reason) {
    case "sweet": return "甘い香りを狙うなら、ダブルアップルを主役に。";
    case "cool": return "清涼感を狙うなら、ミントの割合を増やそう。";
    case "sour": return "酸味をきかせるなら、レモンを多めに。";
    case "smoke": return cs.pack === "fluffy" ? "煙を増やすなら、炭の取り頃を逃さずに。" : "煙を増やすなら、葉をふんわり詰めてみよう。";
    case "light": return cs.pack === "fluffy" ? "軽く吸えるように、穴あけで「軽くする」を試そう。" : "軽く吸えるように、葉をふんわり詰めよう。";
    case "lasting": return cs.pack === "firm" ? "味を長持ちさせるには、外周の穴を等間隔に。" : "味を長持ちさせるなら、葉を固めに詰めよう。";
    case "water": return cs.waterResult.spilled ? "水をこぼさないよう、注ぎすぎる手前で止めよう。" : "水入れは6秒以内に仕上げよう。";
    case "holes": return cs.holes.holeSizes?.shallow ? "浅い穴があったよ。押してすぐに離さず、少し待とう。" : "穴あけは針が目印に重なる瞬間を狙おう。";
    case "heat": return cs.heat?.early ? "炭を早く取りすぎた。光るまで待ってみよう。" : "炭が光ったら、待たずに取り出そう。";
    case "steam": return "蒸らし中、雑念に囲まれる前にリフレッシュを。";
    case "first": return "吸い出しは適温帯の真ん中で仕上げよう。";
    case "care1": return "1回目の調整で、適温に戻してから仕上げよう。";
    case "care2": return "2回目の調整でも、適温に戻してから仕上げよう。";
    default: return `次の狙いは「${near.preference}」。`;
  }
}

const FAILURE_ADVICE = {
  leaf: "葉が尽きた。適温に入ったら、吸い足さずに仕上げよう。",
  burnt: "焦げてしまった。熱が上がり切る前に下げ吸いを。",
  cold: "冷え切った。調整では温度が下がり切る前に炭を替えよう。",
};
const WORK_LINES = [
  "一台のまとまりで、こっちかな",
  "通して吸うと、仕上がりに差があったね",
  "手順が丁寧だったのが決め手だよ",
];
const FAILED_LINES = [
  "最後まで吸い比べたかったな",
  "もう一台、次の機会にね",
  "最後まで仕上がったほうに一票",
];

export function judgeRivalBattle(cs, shisha, who, s, plan = rivalPlan(who, s)) {
  if (!plan || plan.who !== who || !Object.hasOwn(RIVALS, who)) return null;
  const opponent = RIVALS[who];
  const failed = !cs || !!cs.failed || !shisha;
  const cup = failed ? null : cupProfile(cs, shisha);
  const judges = plan.guests.map((guest, index) => {
    const kind = guest.kind;
    const target = kind === opponent.specialty ? opponent.specialtyPoints : kind === opponent.second ? 90 : 82;
    const rival = rating(plan.skill, target);
    if (failed) return { ...guest, mine: 0, rival, winner: who, reason: "failed", line: FAILED_LINES[index] };
    const mine = rating(cup.work, cup[kind]);
    // 同点の一票は挑戦者へ。講評は実際に勝者が大きくリードした項目を選ぶ。
    const winner = mine >= rival ? "hajime" : who;
    const sign = winner === "hajime" ? 1 : -1;
    const byTaste = (cup[kind] - target) * sign > (cup.work - plan.skill) * sign;
    const reason = mine === rival ? "tie" : byTaste ? kind : "work";
    const line = reason === "tie" ? "同点なら挑戦者に一票！"
      : byTaste ? PREFERENCES[kind][1] : WORK_LINES[index];
    return { ...guest, mine, rival, winner, reason, line };
  });
  const mine = judges.filter(judge => judge.winner === "hajime").length;
  const advice = failed ? FAILURE_ADVICE[cs?.failed] || "次は温度と葉の残りに気をつけよう。"
    : mine < 2 ? nextTry(cs, judges) : "";
  return { result: mine >= 2 ? "win" : "lose", failed, mine, rival: judges.length - mine, judges, advice };
}
