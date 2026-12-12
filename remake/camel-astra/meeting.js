// 大会・認定の条件と採点は旧記録と共通。訪問を終えるまでの解放と自己ベストはここで保持する。
import { CAMEL_CUPS, camelCupQualified, camelMastered, camelExpert } from "../js/minigames/camel-race-model.js";
import { TIER_LABEL } from "../js/core/play-tiers.js";

const lessons = [
  [
    "車から指示を出そう",
    "hajime.webp",
    "あなたは後部座席のはじめ。運転はハリールに任せて、無線で赤の１番・ハビーバを先頭に導こう。",
  ],
  [
    "輪が重なったら声掛け",
    "suv.webp",
    "背中の輪と白い輪が重なる瞬間に、左の「声掛け」を１回。うまく合うと加速して、スタミナも回復する。",
  ],
  [
    "ムチは長押し",
    "../img/ui/camel_race/ui/howto-whip.webp",
    "右の「ムチ」を押している間は加速。スタミナが20を切る前に離そう。使い切ると30まで回復するのを待つよ。",
  ],
  [
    "競り合いと仕掛けどき",
    "../img/ui/camel_race/ui/howto-tactics.webp",
    "相手は後半に仕掛けてくる。ムチで加速中に声掛けでPERFECTを出すと、さらに加速！ 競り勝つほど終盤に伸びる。",
  ],
];

export function meeting(node, { $, assets, action, change, start }, options) {
  const { cups, cupRecords = {}, best, story, allowRetry = true } = options;
  const open = new Set(cups ?? CAMEL_CUPS.map((cup) => cup.id));
  const records = new Map();
  let page = 0;
  // 既存の大会章と説明イラストはスロットでレース画面に差し込む。
  function picture(slot, path, test) {
    const image = new Image();
    image.slot = slot;
    image.dataset.test = test;
    image.alt = "";
    image.src = assets(path);
    node.append(image);
    return image;
  }
  const buttons = CAMEL_CUPS.map((cup, index) => {
    const button = document.createElement("button");
    button.dataset.test = "camel-cup";
    button.dataset.cup = cup.id;
    const tier = cup.tier || "";
    const caption = tier ? TIER_LABEL[tier] + " · CUP 0" + index : "PRACTICE";
    button.innerHTML =
      '<slot name="' +
      cup.id +
      '"></slot><small data-test="camel-cup-tier" data-tier="' +
      tier +
      '">' +
      caption +
      "</small><strong>" +
      cup.name +
      "</strong><b>" +
      cup.length +
      " m</b><span></span>";
    $(".events").append(button);
    picture(cup.id, "../img/ui/camel_race/world/cup-" + cup.id + ".webp", "camel-cup-badge");
    records.set(cup.id, cupRecords[cup.id]?.best?.total ?? (best?.cup === cup.id ? best.total : null));
    action('[data-cup="' + cup.id + '"]', () => start(index));
    return button;
  });
  function choose() {
    CAMEL_CUPS.forEach(({ id }, i) => {
      const button = buttons[i];
      const record = records.get(id);
      button.disabled = !open.has(id);
      const details = button.disabled
        ? (i === 2 ? "入門" : "標準") + "大会で３位以内に入ると解放"
        : record != null
          ? "自己ベスト  " + record + " 点"
          : ["操作を練習する", "３位以内で標準大会へ", "３位以内で上級大会へ", "１位・Ｓ評価・連打なしで称号"][i];
      button.querySelector("span").textContent = details;
    });
    change("cups");
  }
  function lesson() {
    const [title, file, description] = lessons[page];
    $(".guide").dataset.test = "camel-tutorial";
    $(".page").textContent = "HOW TO PLAY   /   0" + (page + 1);
    $(".guide h2").textContent = title;
    $(".guide p").textContent = description;
    $(".read").textContent = page === lessons.length - 1 ? "練習レース開始" : "次へ";
    node.querySelector('[slot="lesson"]')?.remove();
    picture("lesson", file, "camel-tutorial-art");
    change("guide");
  }
  function practice() {
    delete $(".guide").dataset.test;
    node.querySelector('[slot="lesson"]')?.remove();
    start(0);
  }
  action(".read", () => (++page < lessons.length ? lesson() : practice()));
  action(".skip", practice);
  action(".choose", choose);
  $(".cost").textContent = story
    ? "完走して戻ると昼の１行動を使います。再挑戦は同じ昼のうちに何度でもできます。"
    : "ここでの成績は本編の記録には残りません。";
  $(".paused .home").textContent = "レースをやめる";
  $(".result .home").textContent = "レースを終える";
  if (!allowRetry) {
    $(".result .choices").hidden = true;
    $(".paused .retry").hidden = true;
  }
  return {
    open: options.tutorial ? lesson : choose,
    record(run) {
      const { cup, total } = run;
      const before = records.get(cup);
      const newBest = before != null && total > before;
      records.set(cup, Math.max(before ?? 0, total));
      if (newBest) $(".best").dataset.test = "camel-new-best";
      else delete $(".best").dataset.test;
      $(".best").textContent = newBest ? "自己ベスト更新" : "ベスト " + records.get(cup) + " 点";
      if (camelCupQualified(run)) {
        if (cup === "rookie") open.add("standard");
        if (cup === "standard") open.add("expert");
        if (camelExpert(run)) return "上級クリア　称号「砂漠の名調教師」";
        if (camelMastered(run)) return "中級認定　上級大会に出走できます。";
        if (cup === "standard") return "中級クリア　上級大会に出走できます。";
        if (cup === "rookie") return "初級クリア　標準大会に出走できます。";
        return "上級クリア！";
      }
      if (cup !== "practice") return "３位以内で大会クリア。終盤にムチを残そう。";
      return "入門大会に挑戦できます。";
    },
  };
}
