// 章ごとの機能スイッチ。章番号はセーブの数値をそのまま照合する。
// ひよりの日常（寄り道・問い）は第1・2章、LINEの画像・スタンプは第1〜5章、あげはの通いは第2章、ましろの絆は第3章と第5章の東京（RMC05）、サメちゃんの恋愛は第2〜5章（#5293・SMC05・RMC01）、早期の台譲渡とバイトの伏線登場は第1章のみ。文字列や未定義の章を開放しない。
// 友人LIME: 日常の朝は第1・2・5章、旧場面カードの入口は第3〜5章。場面カードでは雑談だけ。
// ひよりの地元外出とスミの本筋シフト（DAY3/8・大会前まで）は第1章のみ。
// 凛想の地元外出（問屋街の豆屋）は第1・2章、綾取の締めくくり（煙幕）・スティーブの締めくくり（Smoke & Glory）・ヴォルクの締めくくり（鉄の煙）は第3章、つむぎの締めくくりを本筋の応募節目で待たせるゲートは第1章のみ。
const CHAPTER_FEATURES = new Map([
  [1, { earlyHomeRig: true, baitoCameos: true, hiyoriDaily: true, hiyoriHomeOuting: true, rioHomeOuting: true, sumiStoryShifts: true, tsumugiContestGate: true, lineMedia: true, friendDailyLime: true }],
  [2, { hiyoriDaily: true, rioHomeOuting: true, lineMedia: true, agehaVisit: true, samechanRomance: true, friendDailyLime: true }],
  [3, { lineMedia: true, mashiroBond: true, sakuBond: true, steveBond: true, volkBond: true, samechanRomance: true, friendSceneLime: true }],
  [4, { lineMedia: true, friendSceneLime: true, samechanRomance: true }],
  [5, { lineMedia: true, friendDailyLime: true, friendSceneLime: true, mashiroBond: true, samechanRomance: true }],
]);

export const chapterFeatureEnabled = (chapter, feature) => CHAPTER_FEATURES.get(chapter)?.[feature] === true;

