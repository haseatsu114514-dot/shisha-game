// タイムはカードと同じ秒単位で判定。どのペースでも、好みの葉で二つ名が変わる。
const titles = {
  blueberry: "ブルーベリー使い", lemon: "レモン使い", peach: "白桃使い",
  cola: "コーラ職人", rose: "薔薇の騎士", chocolate: "ショコラティエ",
  lavender: "ラベンダー使い", mountain_mist: "山霧使い",
  vanilla: "バニラ職人", white_gummy_bear: "しろくま使い",
  double_apple: "双林檎使い", mint: "ミント使い",
  midsummer: "ミッドサマー使い", blue_guava: "ブルーグァバ使い", final_free: "ファイナルフリー使い",
};

export function titleRecord({ elapsedMs, gramsUsed, mix }) {
  const sec = elapsedMs == null ? null : Math.floor(elapsedMs / 1000);
  const pace = sec == null ? "伝説の" : sec <= 1200 ? "閃光の" : sec <= 1800 ? "疾風の"
    : sec <= 2700 ? "宵闇の" : "悠久の";
  // 累計が並んだら決勝で多く入れた方。そこまで同量ならブレンドの腕を称える。
  const grams = gramsUsed ?? mix;
  const ranked = Object.keys(titles).filter(id => grams[id] > 0)
    .sort((a, b) => grams[b] - grams[a] || (mix[b] ?? 0) - (mix[a] ?? 0));
  const [a, b] = ranked;
  const tied = b && grams[a] === grams[b];
  const blend = tied && (mix[a] ?? 0) === (mix[b] ?? 0);
  const name = pace + (!a ? "煙使い" : blend ? "調香師" : titles[a]);
  const reason = !a ? "配合の記録がありません" : blend ? "使用量が同じで、決勝でも同量！"
    : tied ? "同量の中で、決勝に多く使った味" : "いちばん使った味";
  const favorites = ranked.filter(id => grams[id] === grams[a] && (mix[id] ?? 0) === (mix[a] ?? 0));
  return { name, reason, ranked, grams, favorites };
}

export const epithet = progress => titleRecord(progress).name;
