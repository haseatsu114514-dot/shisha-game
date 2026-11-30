// 通常のスポット定義に含まれない地域では、その章の行き先カタログを読む。
// 章のコードは該当の地図が開かれるまで読み込まない。
export async function regionSpots(chapter, region) {
  if (chapter === 5) {
    const daily = await import("../../chapters/ch5-daily.js");
    if (region === "tokyo") return daily.chapterFiveTokyoSpots;
    if (region === "dubai") return daily.chapterFiveDubaiSpots;
    if (region === "widehanga") return daily.chapterFiveCitySpots;
    return daily.chapterFiveHomeSpots;
  }
  if (region === "tokyo" && chapter === 3) {
    return (await import("../../chapters/ch3-tokyo-daily.js")).chapterThreeTokyoSpots;
  }
  if (region === "dubai" && chapter === 4) {
    return (await import("../../chapters/ch4-dubai-daily.js")).chapterFourDubaiSpots;
  }
  if (region === "widehanga") {
    const [{ PREPARATION_SPOTS }, { CITY_SHOP, CITY_CHAIN, CITY_OUTINGS }] = await Promise.all([
      import("../../chapters/ch2-preparation.js"), import("../../chapters/ch2-outings.js"),
    ]);
    const spots = [...PREPARATION_SPOTS, CITY_SHOP, CITY_CHAIN, ...CITY_OUTINGS];
    return () => spots;
  }
  return null;
}
