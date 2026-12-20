// C.STATIONの客席で聞く噂。参加登録・下見では記録せず、有料の来店1回で1件だけ。
import { JUDGE_TASTING, stationJudgeSeats } from "../core/judge-preferences.js";
import { tournamentFinished } from "../core/story-context.js";

// 店頭タブレットと同じ公開席だけ。得意な試喫の時点と専門評価（craft/tasting.js）を、客同士の会話にする。
const draw = id => JUDGE_TASTING[id].draw;
const judges = {
  1: {
    uezono: `上園さん好みの一口目なら、ふんわり詰めると香りが立つよ。水を少し多めにして吸い心地は『${draw("uezono")}』にね`,
    dr_charcoal: "チャコール博士は炭を動かした後をよく見てるよ。一度目の調整で、きっちり適温に戻せるかだな",
    sensu: "千翠さんは最後の一点を残しとくんだ。もう一口吸いたくなるくらい、最後まで味が持つといいね",
  },
  2: {
    sensu: `千翠さん好みの『${draw("sensu")}』を狙うなら、水位は真ん中、詰め方はノーマル、アルミは標準の二十四穴だよ`,
    dr_charcoal: "県大会の投票は最後に一度だけ。でもチャコール博士は、一度目の調整で熱が落ち着いたかも見てるよ",
  },
  3: {
    emil: `エミルさん好みの『${draw("emil")}』にするなら、水位は真ん中、詰め方はノーマルでも、外周十二穴でいけるよ`,
    uezono: "全国大会の投票は最後に一度だけだろ。それでも上園さんは、出したての一口の香りを覚えてるんだ",
    sensu: "千翠さんの票を狙うなら、二度目の調整まで気を抜けないよ。熱が外れると味の持ちまで落ちるんだ",
    dr_charcoal: "チャコール博士は軽い台も重い台もいけるって。吸い心地の好みに合わせるより、熱を安定させたほうがいいよ",
  },
  4: {
    da_silva: `ダ・シルヴァさんもエミルさんも『${draw("da_silva")}』吸い心地が好きだよ。水位は黄色い点線の内側で高めにね`,
    emil: "エミルさんが気にするのは香りの持ちだって。最後の調整で温度が外れると、香りまで引っ込むよ",
    dr_charcoal: "チャコール博士は熱の安定に加えて、煙の量も見るんだ。冷えすぎて煙が薄くならないようにね",
    sensu: `千翠さん好みの『${draw("sensu")}』にしたい？　デンスパックなら、水位を黄色い点線の内側で低めにしてみな`,
  },
};

const tips = [
  { id: "shift", text: "tonariの店番、好調だと手当が千円つくんだって。前の晩はしっかり休んどきなよ" },
  { id: "rain", text: "雨の夜は家で練習してるよ。湿気で熱が入りにくい分、適温で吸い出せたときは上達が早いんだ" },
  { id: "visits", text: "同じ店に通い詰めると、だんだん覚えることが減るだろ。五日ほど空けてみな。新しい発見があるよ" },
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
