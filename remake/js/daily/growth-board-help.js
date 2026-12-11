// 心得の盤の「？」（絵つきの見方。2026-11-11 オーナー「UIが文字が多くてごちゃついてる。基本アイコンとか絵でシンプルにして、
// その代わり？や、チュートリアルを充実させる」SBD116）。
// 盤・レベルアップの画面から外した説明（凡例・火種の使い道・効く場面・決まり）をここに集め、絵と短い一行で、ページをめくって読む。
// 絵は盤と同じ画像（remake/img/ui/growth_board/）。読めない時は形だけが出る。規則・保存には触れない。
import { el } from "../core/util.js";
import { modal } from "../core/ui.js";
import { SE } from "../core/audio.js";
import { BOARD_JA, BOARD_WHERE, HIDANE_NAME, PERK_TIERS, GATE_TIER, SQUARE_PERKS, perkIcon } from "../core/growth-board-data.js";
import { HIDANE_PER_LEVEL, KEY_GIFT, COLORED_GIFT, WIN_HIDANE, BOARD_TOTAL, COLOR_LIMIT } from "../core/growth.js";

const ART = "img/ui/growth_board/";
const pic = (file, cls = "") => {
  const img = el(`img.gh-pic${cls}`, { src: `${ART}${file}`, alt: "", draggable: "false" });
  img.addEventListener("error", () => img.classList.add("missing"));
  return img;
};
/** 見本のマス（形と状態だけ。押せない） */
const sample = (kind, state = "", inner = null) => el(`span.gh-node.k-${kind}${state ? `.s-${state}` : ""}`, { "aria-hidden": "true" }, [inner,
  state === "lit" ? el("i.gh-mark", { text: "✓" }) : state === "pending" ? el("i.gh-mark", { text: "+" }) : null]);
const fire = (kind) => el(`span.gh-fire.k-${kind}`, { "aria-hidden": "true" }, [pic(`hidane_${kind}.webp`)]);
const row = (art, title, text) => el("li.gh-row", [el("span.gh-art", [].concat(art)), el("div.gh-text", [el("b", { text: title }), text ? el("span", { text }) : null])]);
const gain = (label, fires) => el("li.gh-gain", [el("span.gh-gain-label", { text: label }), el("span.gh-gain-fires", fires)]);
const n = (kind, count) => el("span.gh-count", [fire(kind), el("b", { text: `×${count}` })]);
/** 「ながれ」の手順（GB05・SBD124）: 丸い台に手順の絵（flow_1〜4.webp）。番号は台の右下の小さな札。絵が読めない時は今までの番号の丸だけ */
const step = (i) => el("span.gh-step", [pic(`flow_${i}.webp`, ".gh-step-pic"), el("i.gh-step-no", { text: String(i) })]);

/** 能力のアイコンの意味（盤の右の横棒・能力のマスの絵）。数字は盤の右に出るので、ここは何が伸びるかだけ */
export const PERK_HELP = Object.freeze({
  stamina: "最大体力が増える", sleep: "寝た時の体力の戻りが増える", charm: "好感度が上がりやすい", stage: "大会の審査員の第一印象が上がる",
  heat: "炭焼き・熱管理のジャスト帯が広がる", pull: "吸い出しのジャスト帯が広がる", dodge: "蒸らしで雑念に当たりにくくなる", breath: "リフレッシュの範囲が広がる",
  floorRare: "店番にレア客が来やすくなる", floorTop: "店番でトップ替えを頼まれやすくなる",
  floorMatch: "店番のシャッフルで注文に合うミックスが出やすくなる",
  gauge: "作りのゲージがゆっくりになる", leaf: "吸いすぎても葉が傷みにくい", tongue: "フレーバーの熟練度が伸びやすい", coal: "炭の熱が下がりにくい",
  exp: "もらえる経験値が増える（レベルが早く上がる）", luck: "パッキースロットで揃った時の経験値が増える",
});

/** ページ（題・絵つきの行）。id は開く場所の指定に使う */
export const HELP_PAGES = Object.freeze([
  { id: "flow", title: "ながれ", build: () => el("ol.gh-flow", [
    el("li", [step(1), el("div", [el("b", { text: "経験値をためる" }), el("span", { text: "人と会う・出かける・作る・大会" })])]),
    el("li", [step(2), el("div", [el("b", { text: "たまると、その場でレベルアップ" }), el("span.gh-inline", [n("any", HIDANE_PER_LEVEL), el("span", { text: "火種が手持ちに入る" })])])]),
    el("li", [step(3), el("div", [el("b", { text: "観音堂などで振り返る" }), el("span", { text: "手持ちの火種を盤に灯す（時間は進まない）" })])]),
    el("li", [step(4), el("div", [el("b", { text: "灯したマスの分だけ、力が伸びる" }), el("span", { text: "観音堂で内省した後は、地図のメニューからも灯せる。" })])]),
  ]) },
  { id: "fire", title: "火種", build: () => el("div", [
    el("ul.gh-list", [
      row(fire("any"), HIDANE_NAME.any, "白いマス（能力・スキル・人のマス）に使える。色のマスには使えない"),
      row([fire("body"), fire("sense"), fire("wisdom")], `色の火（${HIDANE_NAME.body}・${HIDANE_NAME.sense}・${HIDANE_NAME.wisdom}）`, "ひし形の「色のマス」だけに使う。どの色でも灯せる"),
    ]),
    // 火種はふつうのマス、色の火は色のマスだけ（2026-12-11 SBD169）。色の火が使い道なく余らないよう、持てる数を決めてある（core/growth-color.js）
    el("p.gh-note", { text: "色の火は、まだ灯していない色のマスの数まで持てる。超える分は火種でもらう。" }),
    el("p.gh-note", { text: `色の火は各色${COLOR_LIMIT}個まで。それより後の報酬は火種になる。くじの色の火は、通常の箱のラストワン賞で一度だけ。` }),
    el("h4.gh-sub", { text: "もらえる時" }),
    el("ul.gh-gains", [
      gain("レベルが1つ上がる", [n("any", HIDANE_PER_LEVEL)]),
      gain("節目（Lv.10ごと）", [n("body", KEY_GIFT.color), n("any", KEY_GIFT.any)]),
      gain("♥5になった人から", [n("sense", KEY_GIFT.color), n("any", KEY_GIFT.any)]),
      gain("大会で一台を仕上げる", [n("wisdom", COLORED_GIFT)]),
      gain("大会で優勝", [n("any", WIN_HIDANE)]),
      gain("遊びのご褒美・くじ", [n("body", 1)]),
    ]),
  ]) },
  { id: "kinds", title: "マスの種類", build: () => el("ul.gh-list", [
    row(sample("stat", "", pic("icons/perk_stamina.webp")), "能力のマス", "火種1。灯すたびに少し伸びる"),
    row(sample("stat", "notable", pic("icons/perk_charm.webp")), "金のマス", "金の輪。同じ火種1で、伸びが2倍"),
    row(sample("stat", "feature", pic("icons/perk_heat.webp")), "✦のマス", "灯すと、できることが1つ増える"),
    row(sample("skill", "", pic("frame_skill.webp")), "スキル", "六角。火種2〜7。新しい技や便利"),
    row(sample("lesson", "", pic("frame_lesson.webp")), "人のマス", "顔の札。その人と♥5になると火種1で灯せて、すぐ身につく"),
    row(sample("gate", "", pic("hidane_body.webp")), "色のマス", "ひし形。色の火1つで灯す。先の道が開き、このマスの力も入る"),
  ]) },
  // 人のマス（旧 授業。SBD140→SBD163）: 灯すまでの順番と札の下の印。盤の右のパネルの図と同じ順番
  { id: "lesson", title: "人のマス", build: () => el("ul.gh-list.gh-plain.gh-lesson", [
    row(el("span.gh-key", { text: "1" }), "出会う", "会うまでは「?」の影絵。誰のマスかは伏せてある"),
    row(el("span.gh-key", { text: "2" }), "♥5まで仲良くなる", "スミさんなど、仲の良さを問わない人もいる"),
    row(el("span.gh-key", { text: "3" }), "盤で灯す", "道をつなげて火種1で灯す。灯したらすぐ身につく"),
    row(el("span.gh-tag.gb-lesson-tag.t-heart", { text: "♥4/5" }), "仲良くなる途中", "札の下の印。♥が届くと灯せる"),
    row(el("span.gh-tag.gb-lesson-tag.t-heart.only", { text: "あと♥1" }), "あとは♥だけ", "道は届いた。札が桃色に脈打つ"),
    row(el("span.gh-tag.gb-lesson-tag.t-road", { text: "♥達成" }), "あとは道だけ", "仲は足りた。盤の道をつなごう"),
    row(el("span.gh-tag.gb-lesson-tag.t-now", { text: "今" }), "今灯せる", "内省の時に、札を選んで「灯す」"),
  ]) },
  { id: "perks", title: "能力", build: () => el("div.gh-perks", Object.keys(BOARD_JA).map((k) => el(`section.gh-perk-col.b-${k}`, [
    el("h4", { text: `${BOARD_JA[k]}盤` }),
    el("ul", Object.entries(SQUARE_PERKS[k].perks).map(([key, p]) => el("li", { dataset: { perk: key } }, [
      el("span.gh-perk-icon", { "aria-hidden": "true" }, [pic(`icons/${perkIcon(key)}.webp`)]),
      el("div.gh-text", [el("b", { text: p.name }), el("span", { text: PERK_HELP[key] || "" })]),
    ]))),
  ]))) },
  { id: "states", title: "マスの状態", build: () => el("ul.gh-list", [
    row(sample("stat", "lit"), "灯した", "盤の色に光る"),
    row(sample("stat", "pending"), "組み直しで灯した", "組み直しの「決定」で確定する"),
    row(sample("stat", "ready"), "今灯せる", "明滅して、上に小さな火"),
    row(sample("stat", "far"), "道がまだ", "線でつながった隣を先に灯す。どの道から進んでもいい"),
    row(sample("lesson", "sealed", pic("silhouette_unknown.webp")), "まだ灯せない・影絵", "まだ会っていない／♥が足りない"),
  ]) },
  { id: "how", title: "操作", build: () => el("ul.gh-list.gh-plain", [
    row(el("span.gh-key", { text: "1" }), "マスを押す", "右に、灯すと何が変わるかが出る"),
    row(el("span.gh-key", { text: "2" }), "「灯す」", "その場で灯って身につく。選んだマスをもう一度押しても灯る"),
    row(el("span.gh-key", { text: "◎" }), "目標にする", "欲しいマスに印。「目標まで灯す」で道をまとめて"),
    row(el("span.gh-key", { text: "→" }), "近い目的地", "何も選んでいない時、右に近いスキルが3つ"),
    row(el("span.gh-key", { text: "＋" }), "拡大・移動", "− 全体 ＋ と、ドラッグ・スクロール"),
  ]) },
  { id: "rules", title: "決まり", build: () => el("ul.gh-list.gh-plain", [
    row(el("span.gh-key", { text: "帯" }), "遠いマスほど大きい", `近く ×${PERK_TIERS[1].mult}、中ほど ×${PERK_TIERS[2].mult}、色のマスの先 ×${PERK_TIERS[3].mult}、色のマス ×${GATE_TIER.mult}`),
    ...Object.keys(BOARD_JA).map((k) => row(el(`span.gh-key.b-${k}`, { text: BOARD_JA[k].slice(0, 1) }), `${BOARD_JA[k]}盤`, BOARD_WHERE[k])),
    row(el("span.gh-key", { text: "才" }), "行動の疲れ", "才能盤の能力マスを灯すほど行動で疲れにくくなり、体調の基準となる基礎体力も増える。"),
    row(el("span.gh-key", { text: "直" }), "組み直し", "章・周回のはじめ、最初の行動まで（メニューからも）。人のマスで覚えたスキルは忘れない"),
    row(el("span.gh-key", { text: "数" }), `火種と色の火で全部で${BOARD_TOTAL}`, "盤の全部のぶん。受け取り終えた後は火種でも色のマスを灯せる"),
  ]) },
]);

/** 見方を開く。page は開くページの id（省略で最初）。閉じるまで待つ */
export async function openBoardHelp({ page = "flow" } = {}) {
  let index = Math.max(0, HELP_PAGES.findIndex((p) => p.id === page));
  const title = el("h3.gh-title"), body = el("div.gh-page"), dots = el("div.gh-dots", { role: "tablist" });
  const prev = el("button.btn.small.gh-prev", { type: "button", text: "前へ", dataset: { test: "board-help-prev" } });
  const next = el("button.btn.small.primary.gh-next", { type: "button", text: "次へ", dataset: { test: "board-help-next" } });
  const draw = () => {
    const p = HELP_PAGES[index];
    title.textContent = `${index + 1}/${HELP_PAGES.length}　${p.title}`;
    body.replaceChildren(p.build());
    body.dataset.page = p.id;
    dots.replaceChildren(...HELP_PAGES.map((x, i) => el(`button.gh-dot${i === index ? ".on" : ""}`, { type: "button", role: "tab", title: x.title, "aria-label": x.title,
      "aria-selected": String(i === index), dataset: { test: `board-help-tab-${x.id}` }, onclick: () => go(i) }, [el("span", { text: x.title })])));
    prev.disabled = index === 0; next.disabled = index === HELP_PAGES.length - 1;
  };
  const go = (i) => { index = Math.max(0, Math.min(HELP_PAGES.length - 1, i)); SE.click?.(); draw(); };
  prev.addEventListener("click", () => go(index - 1));
  next.addEventListener("click", () => go(index + 1));
  draw();
  await modal({
    title: "心得の盤の見方", className: "gboard-help",
    body: el("div.gh", { dataset: { test: "board-help-pages" } }, [dots, el("div.gh-head", [title, el("div.gh-nav", [prev, next])]), body]),
    options: [{ label: "閉じる", value: true, primary: true, test: "board-help-close" }],
  });
}
