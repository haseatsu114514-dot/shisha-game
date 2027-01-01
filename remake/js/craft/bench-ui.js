// 制作中に常時見せる情報は短く。詳しい説明は必要なときだけ開く。
import { el } from "../core/util.js";
import { imgFileUrl } from "../core/img-file.js";

export const STEP_BRIEFS = {
  setup: "この一台に使う道具を選ぶ",
  water: "水量で吸い感を選ぶ",
  mix: "葉を選び ＋と−で1gずつ調整 長押しもできる",
  pack: "ボウルを見比べ 詰め方を選んで決める",
  holes: "針が目印に重なったら 押し込んで刺す",
  heat: "フラッシュした炭をタッチして取る",
  place: "焼く炭の数を選ぶ",
  steam: "雑念をよける 困ったらリフレッシュ",
  pull: "針を止めて吸い 温度計の虹を狙う",
  care: "消耗した炭を交換して 吸って整える",
};

export const HEAT_PICK_CUE = "白く光った瞬間に その炭を取るぞ";

export const WATER_LESSON_LINES = Object.freeze([
  "煙は水をくぐって冷える",
  "黄色い点線の間が右のゲージだ 下から軽い・普通・重いの順だ",
  "「注ぐ」は長押し 離すと止まる 大会では手際も見られるぞ",
  "満タンで注ぎ続けるとあふれるぞ こぼした分もあふれた分も減点だ",
  "吸い感の好みは人それぞれだ 少しずれても大丈夫だぞ",
  "「軽い」が好きな審査員も 「普通」なら加点してくれるぞ",
  "水で決めた吸い感は 詰め方と穴あけでも動くぞ",
]);

/**
 * 初回レッスンだけ、用語の意味と次の操作を簡潔に見せる。
 * 抽選・採点・通常練習には影響させず、既存の「?」ガイドを再利用する。
 * detail の改行は、縦画面の説明の段の区切り（looks/vertical/craft/tutorial.js の sayLines）。
 */
export const TUTORIAL_STEP_HELP = Object.freeze({
  lightWater: { detail: "スミ「「軽い」が光るまで「注ぐ」を長押し 指を離して決定だ」" },
  water: { brief: "吸い感を見て 狙った水位で離す",
    detail: `スミ「${WATER_LESSON_LINES.join("\n")}」` },
  mix: { brief: "葉を選び ＋と−で量を調整 長押しもできる", detail: "スミ「配合は葉の組み合わせと量だ\nダブルアップル9g ミント3gを試せ」" },
  pack: { brief: "詰め方を見比べて決めよう 迷ったらノーマル", detail: "スミ「ハガルは葉を入れる器 ボウルとも呼ぶ 水で決めた吸い感に 詰め方が加わる ふんわりなら軽く 密にすると重くなる」" },
  holes: { brief: "空気を通す穴 配置を選び 針が目印に重なったら押し込む", detail: "スミ「穴が多いほど吸いは軽く 少ないほど重くなる 狙う吸い感に合わせて 配置を選べ 針先の輪がひし形に重なったら押せ 見送ってもまた狙えるぞ 金色で離せ 押す長さを揃えるんだ 白い点が今の吸い感 点線の輪が完成予想だ」" },
  place: { brief: "焼く炭は3個", detail: "スミ「コンロで炭を三つ焼くぞ」" },
  heat: {
    brief: "取り頃の合図でフラッシュした炭をタッチして取り出す",
    detail: `スミ「炭の全面に火を入れる工程だ このフラット炭みたいに白っぽい灰をかぶれば 火が通った証拠だ ${HEAT_PICK_CUE} 三つとも焼くぞ」`,
    image: {
      src: imgFileUrl("ui/making/heat_flat_lit.webp"),
      alt: "白っぽい灰をかぶり、全面に火が入った薄いフラット炭",
      width: 320,
      height: 267,
    },
  },
  timer: { brief: "温度計の目安を見て 3〜10分の範囲で蒸らし時間を決める", detail: "スミ「葉全体に熱をなじませる工程だ 分は1分 秒は10秒ずつ 熱の目安を見て 3〜10分の範囲で時間を決めろ」" },
  steam: {
    brief: "ハートを動かして雑念をよける",
    detail: `スミ「${[
      "ハート中央の白丸に雑念が触れると当たる",
      "ハートは画面やスティックのドラッグで動かせる",
      "狭い隙間は『精密』でゆっくり もう一度押せば戻る",
      "囲まれたらリフレッシュで周りの雑念を払え",
      "ハートが当たると心が乱れ 次の吸い出しにペナルティが出る",
    ].join("\n")}」`,
  },
  pull: {
    brief: "針を止めて温度を合わせ 2口での提供を目指す",
    detail: `スミ「${[
      // 9文から6文に（2026-12-19 オーナー・TRIM13）: 止める目盛り（白金・星の虹）と、提供（最低2口・虹で提供・3口目から下がる）をまとめた。
      // 最低2口は「あと2口で提供」の表示で分かる
      "「吸う」で針を止め 左の下げ吸いで冷まし 右の上げ吸いで温めろ",
      "真ん中は温度をキープ 中央の少し左で下げ 少し右で上げられる",
      "星の虹で止めれば一口で最適温 金色の白金でも虹に近い温度だ",
      "今の温度から一口で届く色だけ出る 出なければ温度を寄せろ",
      "虹に入ったら2口で「提供」が一番だ 3口目から評価は少し下がる",
      "蒸らしで被弾すると暴走マスが出て 止めると温度が乱れ葉が傷む",
    ].join("\n")}」`,
  },
  care: { brief: "炭の数を選び 温度計の点線を見て決定", detail: "スミ「吸われた一台は冷えていく\n焼き足す炭の数を決めろ\n一気に替えると 葉が傷む\n吸っても そのまま戻してもいい」" },
});

export function buildGuide() {
  const note = el("p");
  const summary = el("summary", { text: "?", "aria-label": "操作の説明（開くと時間が止まる）", title: "操作の説明（開くと時間が止まる）" });
  const close = el("button.btn.primary", {
    type: "button", text: "説明を閉じて進む", "aria-label": "説明を閉じて進む", dataset: { test: "bench-guide-close" },
    style: { display: "block", marginTop: "12px", maxWidth: "100%", whiteSpace: "normal",
      minHeight: "calc(44px / var(--k, 1))", fontSize: "calc(16px / var(--k, 1))" },
    onclick: () => {
      // 初回説明の待機と時計の再開は、既存のtoggle経路に任せる。
      root.open = false;
      summary.focus({ preventScroll: true });
    },
  });
  const root = el("details.bench-guide", [
    summary,
    el("div.bench-guide-tip", [el("b", { text: "操作の説明" }), note,
      el("small", { text: "開くと時間が止まり 閉じると再開します" }), close]),
  ]);
  root.addEventListener("toggle", () => {
    const bench = root.closest(".bench"), panel = bench?.querySelector(".bench-panel");
    if (panel) panel.inert = root.open;
    if (bench) bench.dataset.helpPaused = String(root.open);
    if (root.open) close.focus({ preventScroll: true });
  });
  return { root, note };
}
