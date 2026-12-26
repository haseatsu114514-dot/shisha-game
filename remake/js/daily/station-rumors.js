// C.STATIONの客席で聞く噂。参加登録・下見では記録せず、有料の来店1回で1件だけ。
import { JUDGE_TASTING, stationJudgeSeats } from "../core/judge-preferences.js";
import { tournamentFinished } from "../core/story-context.js";

// 店頭タブレットと同じ公開席だけ。吸い感と味の好み（core/judge-preferences.js）と、その作り方を客同士の会話にする。
const draw = id => JUDGE_TASTING[id].draw;
const judges = {
  1: {
    uezono: `上園さんはフルーティが大好きだよ。ふんわり詰めるなら、水を少し多めで『${draw("uezono")}』にね`,
    dr_charcoal: `チャコール博士は刺激系が大好きだよ。ふんわり詰めて『${draw("dr_charcoal")}』にすると喜ぶね`,
    sensu: `千翠さんは最後の一点を残しとくんだ。吸い感が『${draw("sensu")}』だと、もう一口ほしくなるってさ`,
  },
  2: {
    sensu: `千翠さん好みの『${draw("sensu")}』を狙うなら、水位は真ん中、詰め方はノーマル、アルミは標準の二十四穴だよ`,
    dr_charcoal: "チャコール博士は刺激系が大好きで、スイートも好き。苺にコーラとミントなんてどうだい",
  },
  3: {
    emil: `エミルさん好みの『${draw("emil")}』にするなら、水位は真ん中、詰め方はノーマルでも、外周十二穴でいけるよ`,
    uezono: "上園さんはフルーティも刺激も好きだよ。チョコに果物やミントを足してみな",
    sensu: "千翠さんはリラックス系が大好きだよ。チョコにお茶や木の香りを足してみな",
    dr_charcoal: `チャコール博士は『${draw("dr_charcoal")}』のが好きだよ。水位を黄色い点線の内側で低めにしてみな`,
  },
  4: {
    da_silva: `ダ・シルヴァさんもエミルさんも『${draw("da_silva")}』吸い心地が好きだよ。水位は黄色い点線の内側で高めにね`,
    emil: "エミルさんはスイートが大好きで、刺激は苦手だって。甘い葉を軸にすると喜ぶよ",
    dr_charcoal: `チャコール博士だけは『${draw("dr_charcoal")}』のが好きだよ。刺激系の葉を足しても喜ぶね`,
    sensu: `千翠さん好みの『${draw("sensu")}』にしたい？　デンスパックなら、水位を黄色い点線の内側で低めにしてみな`,
  },
};

const tips = [
  { id: "shift", text: "tonariの店番、好調だと手当が千円つくんだって。前の晩はしっかり休んどきなよ" },
  { id: "rain", text: "雨の夜は家で練習してるよ。湿気で熱が入りにくい分、適温で吸い出せたときは上達が早いんだ" },
  { id: "visits", text: "同じ店に毎日通うと、四日目から学びが減るんだ。たまには一日空けてみな" },
  { id: "chains", when: s => s.chapter === 2, text: "柚ヶ谷の支店で三回吸ったら、次に行ったとき新人さんに声をかけられたよ" },
  { id: "screenings", when: s => s.chapter === 2 && s.flags?._samechan_cinema_introduced, text: "路地裏シネマで『空飛ぶホホジロ』をもう一度観たら、前は気づかなかった場面が目に入ったよ" },
];

function nextRumor(s) {
  const { chapter, flags } = s;
  const read = flags?._c_station_rumors;
  if (judges[chapter] && !tournamentFinished(s, chapter)) {
    const seats = stationJudgeSeats(chapter);
    for (const [judge, text] of Object.entries(judges[chapter])) {
      const id = `ch${chapter}_${judge}`;
      if (seats.includes(judge) && read?.[id] !== true) return { id, text };
    }
  }
  return tips.find(({ id, when }) => read?.[id] !== true && (!when || when(s)));
}

const isStation = id => id === "c_station" || id === "ch2_c_station";

export function stationRumorLabel(s, spotId) {
  if (!isStation(spotId)) return "";
  // 客席の噂をすべて聞いた後も、通常の来店で店頭タブレットは読み返せる。
  if (judges[s.chapter]) return "審査員情報";
  return nextRumor(s) ? "攻略の噂" : "新着なし";
}

export function takeStationRumor(s, spotId) {
  if (!isStation(spotId)) return "";
  const next = nextRumor(s);
  if (!next) return "";
  const flags = s.flags ||= {};
  const read = flags._c_station_rumors;
  if (!read || typeof read !== "object" || Array.isArray(read)) flags._c_station_rumors = {};
  flags._c_station_rumors[next.id] = true;
  return `「${next.text}」`;
}
