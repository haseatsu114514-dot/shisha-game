// 制作中に常時見せる情報は短く。詳しい説明は必要なときだけ開く。
import { el } from "../core/util.js";
import { imgFileUrl } from "../core/img-file.js";

export const STEP_BRIEFS = {
  setup: "この一台に使う道具を選ぶ",
  water: "ボトルに水を注ぎ、目安の帯で止める",
  mix: "合計12g以上で配合を決める",
  pack: "ボウルを見比べ、詰め方を選んで決める",
  holes: "針が目印に重なったら、押し込んで刺す",
  heat: "ふちが光った炭をタップして取る",
  place: "炭を置いて、熱を均等に届ける",
  steam: "雑念をよける。困ったらリフレッシュ",
  pull: "針を止めて吸い、温度計の虹を狙う",
  care: "消耗した炭を交換して、吸って整える",
};

export const WATER_LESSON_LINES = Object.freeze([
  "煙は水をくぐって冷える",
  "細い線に水面を合わせろ。合ったら「理想」と出る",
  "注ぐのは長押し。大会では手際も見られてる。一度で止めろ",
  "こぼすほど減点だ。入れすぎたら短く押して戻せ",
  "水位を合わせたら決定だ",
]);

/**
 * 初回レッスンだけ、用語の意味と次の操作を簡潔に見せる。
 * 抽選・採点・通常練習には影響させず、既存の「?」ガイドを再利用する。
 */
export const TUTORIAL_STEP_HELP = Object.freeze({
  water: { brief: "細い線で離して、理想の水位に合わせる",
    detail: `スミ「${WATER_LESSON_LINES.join("。")}」` },
  mix: { brief: "香り付きの葉を「＋」で足し、合計12g以上にする", detail: "スミ「配合は葉の組み合わせと量だ。ダブルアップル9g、ミント3gを試せ」" },
  pack: { brief: "詰め方を見比べて決めよう。迷ったらノーマル", detail: "スミ「ハガルは葉を入れる器、ボウルとも呼ぶ。詰め方で空気の通り道を作れ」" },
  holes: { brief: "空気を通す穴。配置を選び、針が目印に重なったら押し込む", detail: "スミ「アルミは葉を覆うふた、穴は空気と熱の入口だ。目印に針を合わせて、同じ加減で刺せ。押しすぎると穴が大きくなる」" },
  place: { brief: "三角に3個置く配置で、熱を均等に届ける", detail: "スミ「炭は葉を温める熱源だ。三角に間隔をあけて置くと、熱が偏りにくい」" },
  heat: {
    brief: "取り頃の合図でふちが光った炭をタップして取り出す",
    detail: "スミ「炭の全面に火を入れる工程だ。このフラット炭みたいに白っぽい灰をかぶれば、火が通った証拠だ。ふちが光ったら押して取れ。三つとも焼くぞ」",
    image: {
      src: imgFileUrl("ui/making/heat_flat_lit.webp"),
      alt: "白っぽい灰をかぶり、ふちが赤く光る薄いフラット炭",
      width: 320,
      height: 267,
    },
  },
  timer: { brief: "温度計の目安を見て、3〜10分の範囲で蒸らし時間を決める", detail: "スミ「葉全体に熱をなじませる工程だ。分は1分、秒は10秒ずつ。熱の目安を見て、3〜10分の範囲で時間を決めろ」" },
  steam: {
    brief: "ハートを動かして雑念をよける",
    detail: `スミ「${[
      "ハート中央の白丸に雑念が触れると当たる",
      "ハートは画面やスティックのドラッグで動かせる",
      "狭い隙間は『精密』でゆっくり、もう一度押せば戻る",
      "囲まれたらリフレッシュで周りの雑念を払え",
      "ハートが当たると心が乱れ、次の吸い出しにペナルティが出る",
    ].join("。")}」`,
  },
  pull: {
    brief: "針を止めて温度を合わせ、2口での提供を目指す",
    detail: `スミ「${[
      "「吸う」で針を止め、左の下げ吸いで冷まし、右の上げ吸いで温めろ",
      "真ん中は温度をキープ、中央の少し左で下げ、少し右で上げられる",
      "金色の目盛りは白金だ、止めれば一口で虹に近い適温になる",
      "星のついた虹の目盛りで止めれば、一口で最適温に届く",
      "今の温度から一口で届く色だけ出る、出なければ温度を寄せろ",
      "提供には最低2口、温度が合ったら2口で出すのが理想だ",
      "虹に入ったら「提供」で終えろ。一番だ",
      "蒸らしで被弾すると暴走マスが出て、止めると温度が乱れ葉が傷む",
      "3口目から評価が少し下がり、吸いすぎると葉も傷む",
    ].join("。")}」`,
  },
  care: { brief: "交換する炭の数を選び、焼いておいた炭に替えて熱を整える", detail: "スミ「吸われた一台は冷えていく。炭を替え、最低1回吸って煙を確かめろ」" },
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
      el("small", { text: "開くと時間が止まり、閉じると再開します。" }), close]),
  ]);
  root.addEventListener("toggle", () => {
    const bench = root.closest(".bench"), panel = bench?.querySelector(".bench-panel");
    if (panel) panel.inert = root.open;
    if (bench) bench.dataset.helpPaused = String(root.open);
    if (root.open) close.focus({ preventScroll: true });
  });
  return { root, note };
}
