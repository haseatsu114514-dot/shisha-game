// 提供と各調整が終わった時点のゲーム内の印象。重さや実物の香りの持続を推定しない。
import { ballotTastingRound, careRecords } from "./tournament-format.js";
import { DB } from "../core/data.js";
import { mixExpression } from "./flavor-profile.js";
import { recordedTemperatureState } from "./temperature-records.js";

const NOTES = {
  sweetness: "甘さ", cooling: "清涼感", sourness: "酸味", floral: "花の香り", spiciness: "スパイス感",
};
const axes = Object.keys(NOTES);

// 葉の残量などで後から適温帯が変わる。講評で過去の一口を再計算しない。
export function captureImpression(cs, record) {
  const ids = Object.keys(cs?.mix || {}).filter(id => Number.isFinite(cs.mix[id]) && cs.mix[id] > 0);
  if (!ids.length || ids.some(id => !DB.flavorById[id]) || recordedTemperatureState(record) === null) return null;
  if (!record.inZone) return { outside: true };
  const { values } = mixExpression(cs, record.temp);
  return Object.fromEntries(axes.map(key => [key, Math.round(values[key] * 10) / 10]));
}

function reading(record) {
  const saved = record?.impression;
  if (!saved) return null;
  const ideal = recordedTemperatureState(record);
  if (ideal === false && saved.outside) return saved;
  return ideal && axes.every(key => Number.isFinite(saved[key]) && saved[key] >= 0 && saved[key] <= 10) ? saved : null;
}

function prominentNote(now) {
  const [first, second] = axes.filter(key => now[key] >= 4).sort((a, b) => now[b] - now[a]);
  return second && now[first] - now[second] <= 1 ? NOTES[first] + "と" + NOTES[second] : NOTES[first];
}

function compare(now, earlier) {
  if (!earlier) return null;
  if (earlier.outside) return { label: "立て直し" };
  const difference = key => Math.round((now[key] - earlier[key]) * 10);
  const key = axes.slice().sort((a, b) => Math.abs(difference(b)) - Math.abs(difference(a)))[0];
  // 0.1刻みの小さな違いには触れない。変化の有無や向きに点差は付けない。
  return Math.abs(difference(key)) >= 10
    ? { label: "表情の変化", note: NOTES[key], up: difference(key) > 0 }
    : { label: "安定感" };
}

const stages = cs => [cs?.pull, ...careRecords(cs)];

/** 配合の仕上げ。適温で終えた回のうち上位2つまでを配合点に加える（各最大5）。
 * 量や強さ、銘柄、レシピ一致は加点条件にしない。未記録・失敗・練習の貸出台は対象外。 */
function mixHighlights(cs) {
  if (cs?.failed || !cs?.pullDone || !reading(cs.pull)) return [];
  const records = stages(cs);
  const highlights = [];
  for (const [index, record] of records.entries()) {
    const now = reading(record);
    if (!now || now.outside) continue;
    const change = compare(now, reading(records[index - 1]));
    const label = change?.label || (index ? "調整" : "一口目");
    const points = Math.round(5 * Math.min(100, Math.max(0, record.score)) / 100);
    if (points) highlights.push({ index, label, points });
  }
  return highlights.sort((a, b) => b.points - a.points).slice(0, 2);
}

export function mixFinish(cs) {
  const highlights = mixHighlights(cs);
  if (!highlights.length || !Number.isFinite(cs.mixInfo?.score)) return null;
  const mixScore = Math.min(100, cs.mixInfo.score + highlights.reduce((sum, h) => sum + h.points, 0));
  return { mixScore, highlights };
}

// 調整の記録が履歴に入るのは結果の札を閉じた後。今の一口までで採点する。
export function mixFinishLine(cs) {
  if (!cs.careRound || cs.mode === "tutorial") return null;
  const careHistory = (cs.careHistory || []).slice(0, cs.careRound - 1);
  careHistory[cs.careRound - 1] = cs.care;
  const finish = mixFinish({ ...cs, careHistory });
  if (!finish) return null;
  const labels = [...new Set(finish.highlights.map(h => h.label))];
  return `配合 ${finish.mixScore}点　${labels.join("・")}`;
}

/** 投票は1=準備、2=提供、3/4=調整。個人の感想として、画面に収まる一文だけ話す。 */
export function mixImpressionComment(judge, round, cs) {
  if (!cs?.pullDone || cs.failed || round < 2 || round > 4) return null;
  const records = stages(cs), index = ballotTastingRound(cs, round) - 1;
  const last = index === records.length - 1;
  const now = reading(records[index]);
  if (!now || now.outside) return null;
  const change = compare(now, reading(records[index - 1]));
  if (judge === "sensu" && last) {
    const draw = cs.stats?.drawFeel;
    if (draw === "軽い") return "……私には少し軽いが、気楽に吸えるな";
    if (draw === "重い") return "……私にはやや重いが、ゆっくり吸いたくなる";
  }
  if (judge === "dr_charcoal") {
    if (change?.label === "立て直し") return "先ほどより、今の熱加減が私には合います";
    if (last && records.every(r => recordedTemperatureState(r) === true)) return "最後まで、熱の加減が私にはちょうどいいです";
    if (index === 1 && change) return "調整の前も後も、私には心地よい熱加減です";
    if (!index) return "一口目の熱加減、私にはちょうどいいですね";
    return null;
  }
  if (!["uezono", "samechan", "emil"].includes(judge)) return null;

  const image = cs.mixInfo?.recipe?.impression;
  const note = prominentNote(now);
  if (change?.label === "立て直し") return {
    uezono: "さっきより、今の一口のほうが僕は好きだねえ",
    samechan: "わしには今のほうがしっくりくるのう",
    emil: "私なら、今の一口をもう一度頼むよ",
  }[judge];
  if (change?.note) {
    const shift = change.up ? "はっきり" : "穏やかに";
    return {
      uezono: `さっきより${change.note}を${shift}感じるねえ`,
      samechan: `今のほうが${change.note}を${shift}感じるのう`,
      emil: `私にはさっきより${change.note}が${change.up ? "際立って" : "穏やかに"}感じられたよ`,
    }[judge];
  }
  if (change && last && note && note === prominentNote(reading(records[index - 1]))) return {
    uezono: `さっきの${note}、今も感じるねえ`,
    samechan: `わしには今も${note}が印象に残るのう`,
    emil: `もう一度吸っても、${note}が印象に残るよ`,
  }[judge];
  if (image && !index) return {
    uezono: `おや、僕は${image}を思い出したよ`,
    samechan: `ふむ、わしは${image}を思い出したぞ`,
    emil: `私にはどこか${image}を思わせる一口だ`,
  }[judge];
  if (!note || index) return null;
  return {
    uezono: `一口目は${note}が印象に残ったねえ`,
    samechan: `わしにはまず${note}が来たのう`,
    emil: `私は${note}が印象に残ったよ`,
  }[judge];
}
