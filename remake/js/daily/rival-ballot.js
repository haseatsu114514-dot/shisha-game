// 地図の一台勝負。申込みから投票まで同じ3人。大会の得票や勝敗には触らない。
import { MOB_ART } from "../../previews/portrait-stage/mob-art.mjs";
import { clamp, pick, seeded } from "../core/util.js";
import { mixExpression } from "../craft/flavor-profile.js";

// #5449 の相手別の得意分野。顔と呼び名は今の各地域の店番から取る。
const strengths = {
  naru: ["sweet", "heat"], adam: ["lasting", "sweet"], minto: ["cool", "light"],
  ageha: ["light", "sweet"], kumicho: ["first", "light"], kuraudo: ["lasting", "sour"],
  ayatori: ["first", "sour"], steve: ["sour", "light"], volk: ["cool", "care"],
  sheikh: ["lasting", "care"], master_hookah: ["smoke", "heat"], dr_charcoal: ["care", "smoke"],
};
const guests = {
  sweet: ["甘い香り", "ふわっと甘い香りがしたよ。", "nose", "coffee_lover", "souq_shopper"],
  cool: ["清涼感", "すっと抜ける涼しさが好き。", "reader", "remote", "traveler"],
  sour: ["酸味", "キリッとした酸味がいいね。", "first", "new_tokyo", "majlis-a"],
  smoke: ["煙の量", "ひと吸いで煙がたっぷり出たね。", "train-b", "after_work-a", "pair_tour-a"],
  light: ["軽さ", "こっちの方が軽く吸えたよ。", "walkers-a", "night_pair-a", "pair_tour-b"],
  lasting: ["余韻", "あとまで味が残ったのはこっち。", "elder", "critic", "local_regular"],
  heat: ["炭焼き", "炭を上げる頃合いが見事だった。", "worker", "office", "business"],
  first: ["一口目", "最初の一口からちょうどよかった。", "friends-a", "after_work-b", "majlis-b"],
  care: ["熱調整", "二度の調整で温度を保ててたね。", "talkers-a", "night_pair-b", "vip"],
};
const groups = [["sweet", "cool", "sour"], ["smoke", "light", "lasting"], ["heat", "first", "care"]];
const colors = ["#ff9aca", "#86dcd0", "#f4c684"];

export function rivalPanel(who, s) {
  if (!Object.hasOwn(strengths, who)) return null;
  const chapter = s?.chapter || 1;
  const region = s?.flags?._ch2_region ?? (chapter === 4 ? "dubai" : chapter === 3 ? "tokyo" : "home");
  const venue = region === "dubai" ? "dubai" : region === "tokyo" ? "mukai" : "tonari";
  const salt = (chapter * 100 + (s?.day || 1)) * 100 + Object.keys(strengths).indexOf(who) * 3;
  const [specialty] = strengths[who];
  return groups.map((group, i) => {
    const kind = group.includes(specialty) ? specialty : group[Math.floor(seeded(s?.weatherSeed, salt + i) * group.length)];
    const [preference, , home, tokyo, dubai] = guests[kind];
    const art = MOB_ART[venue][{ tonari: home, mukai: tokyo, dubai }[venue]][0];
    return { id: art.id, name: art.name, idle: art.idle, preference, kind, color: colors[i] };
  });
}

function tasting(cs, shisha) {
  const first = cs.pull?.impression;
  const values = first && !first.outside ? first : cs.mix && mixExpression(cs, cs.pull?.temp).values;
  const flavor = (n, target) => 50 + Math.min(1, n / target) * 50;
  return {
    sweet: flavor(values?.sweetness, 5.4), cool: flavor(values?.cooling, 4.5), sour: flavor(values?.sourness, 5),
    smoke: Math.min(100, shisha?.smoke * 1.25), light: { 軽い: 100, 普通: 82, 重い: 65 }[shisha?.drawFeel],
    lasting: Math.min(100, shisha?.duration * 1.15), heat: cs.heat?.score, first: cs.pull?.score,
    care: (cs.careHistory?.[0]?.score + cs.careHistory?.[1]?.score) / 2,
  };
}

/** steady: 出来の差がそのまま勝敗になる（第1章のなる）。好みは、誰が迷わず入れるかにだけ効く。 */
export function castRivalBallots({ who, cs, shisha, score, baseline, margin, state, steady = false }) {
  const panel = rivalPanel(who, state);
  const [specialty, second] = strengths[who];
  const cup = tasting(cs, shisha);
  // 好みだけで票が固定されないようにする。出来の差が1点以内なら好みで逆転でき、
  // 1点を超えてリードすれば苦手な味でも見送りに持ち込める（第5章は単体12g指定）。
  const limit = 2 * margin + 1;
  const workGap = score - baseline;
  const tasteOf = kind => clamp(cup[kind] - (kind === specialty ? 96 : kind === second ? 90 : 82), -limit, limit);
  const tastes = panel.map(guest => tasteOf(guest.kind)).filter(Number.isFinite);
  const tasteMean = tastes.reduce((sum, gap) => sum + gap, 0) / (tastes.length || 1);
  const ballots = panel.map(guest => {
    // 出来と好みを半々で比較。好みの記録がない場合だけ、両者とも出来だけで比べる。
    const kind = guest.kind;
    const tasteGap = tasteOf(kind);
    // steady では3人の好みを平均0にならし、1票の幅より小さく足す。出来で上回った側に必ず1票以上入り、相手には入らない。
    const lean = Number.isFinite(tasteGap) ? Math.round(clamp(tasteGap - tasteMean, 1 - margin, margin - 1) * 100) / 100 : 0;
    const diff = steady ? workGap + lean : Number.isFinite(tasteGap) ? (workGap + tasteGap) / 2 : workGap;
    // 従来の僅差の幅は一人ごと。点が並んでも挑戦者に加票しない。
    const winner = diff >= margin ? "hajime" : diff <= -margin ? who : null;
    const line = !winner ? "どっちもいいね。今日は選べないな。"
      : (steady ? lean : tasteGap - workGap) * Math.sign(diff) > 0 ? guests[kind][1] : "一台のまとまりで、こっちかな。";
    return { ...guest, winner, line };
  });
  const hajime = ballots.filter(v => v.winner === "hajime").length;
  const rival = ballots.filter(v => v.winner === who).length;
  // 1対0でも得票の多い側が勝つ。1対1・0対0は実票を変えず、記録前に一度だけ決選する。
  const runoff = hajime === rival;
  const result = runoff ? pick(["win", "lose"]) : hajime > rival ? "win" : "lose";
  return { ballots, counts: { hajime, rival, abstain: ballots.length - hajime - rival }, runoff, result };
}
