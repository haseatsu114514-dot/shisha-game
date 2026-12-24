// 会話で使う2書体（名前の明朝・本文のゴシック）をタイトルの裏で先読みし、会話開始時にも同じ読み込みを待つ。
// どちらも「最初の場面と地図で要る字」（計約370KB）と「全部入り」（計約1.4MB）に分けてある（remake/tools/build_font.py --core・#6012）。
// ここで待つのは小さい方だけ。小さい方に無い字は、その字が出る時にブラウザが全部入りから読む（会話は行ごとに待つ・vn/engine.js）。
let vnFontsPromise;
const FONT_WAIT_MS = 4000;
const SMALL_FONTS = ['700 20px "Suien Name"', '700 20px "Suien Gothic"'];
const loadSmallFonts = () => Promise.all(SMALL_FONTS.map(font => document.fonts.load(font, "あいうえお"))); // かなは小さい方に必ず入っている

// A stalled font request must not hold a scene indefinitely.
// The browser keeps downloading it and swaps it in when it arrives.
function withinWait(fonts) {
  let timer;
  return Promise.race([
    fonts,
    new Promise(resolve => { timer = setTimeout(() => resolve([]), FONT_WAIT_MS); }),
  ]).finally(() => clearTimeout(timer));
}

const wholeFaces = family => [...(globalThis.document?.fonts || [])].filter(face => family.test(face.family));

export function loadVnFonts() {
  if (!vnFontsPromise) {
    vnFontsPromise = Promise.resolve().then(() => {
      if (!globalThis.document?.fonts?.load) return [];
      return withinWait(loadSmallFonts());
    }).catch((error) => {
      vnFontsPromise = null; // 先読み失敗後は会話開始時に再試行できる
      throw error;
    });
  }
  return vnFontsPromise;
}

/** 残り（全部入り）を裏で1つずつ読む。lineQuiet は、いま要る読み込みが無くなるまで待つ関数（core/loading-prefetch.js）。 */
export async function loadRestOfVnFonts(lineQuiet) {
  if (!globalThis.document?.fonts?.load || globalThis.navigator?.connection?.saveData) return;
  // 小さい方が先。本編を読み終える前に「つづきから」を押すと、小さい方も地図の絵もまだの時にここへ来て、
  // 全部入り（計約1.4MB）が回線を分け合い、4Gで地図の絵が7秒遅れていた（#6012）。
  await loadSmallFonts().catch(() => {});
  for (const face of wholeFaces(/Suien (Gothic|Name)/)) {
    await lineQuiet();
    await face.load().catch(() => {}); // 読めなくても、その字が出る時にもう一度読む
  }
}

/** 絵（canvas）に本文のゴシックで字を描く前に待つ。canvas は、書体が後から届いても描き直さないため、全部入りまで読む。 */
export const canvasFontReady = () => withinWait(Promise.all(wholeFaces(/Suien Gothic/).map(face => face.load().catch(() => {}))));
