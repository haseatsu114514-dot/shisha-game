// 大会・認定の条件と採点は旧記録と共通。訪問を終えるまでの解放と自己ベストはここで保持する。
import { CAMEL_CUPS, camelCupQualified, camelMastered, camelExpert } from "../js/minigames/camel-race-model.js";
import { TIER_LABEL } from "../js/core/play-tiers.js";

const lessons = [
  [
    "車から指示を出そう",
    "hajime.webp",
    "後部座席のはじめが、無線で赤の１番・ハビーバに指示を出すよ。運転はハリールに任せよう。",
  ],
  [
    "輪が重なったら声掛け",
    "../img/ui/camel_race/ui/howto-voice.webp",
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
    "２頭が大きく映ったら勝負！ 金色のムチを長押しで応戦。スタミナ消費が最大１秒止まるよ。そのまま輪にぴったり声を合わせて超加速！",
  ],
];

// ファーリスの案内は、タイトルで話しかけた分だけ表情を読み込む。
const greetings = [
  ["smile", "ハジメ、こっちこっち！", "赤い１番、ハビーバの出番だよ。"],
  ["wink", "背中の輪が重なったら、声掛け！", "俺？　俺は隣で応援する。"],
  ["normal", "ムチは長押し。でも、ほどほどに。", "スタミナが20を切る前に離してね。"],
  ["normal", "先にムチを使ってもいいんだ。", "金色に光ったら、押し直して応戦！"],
  ["excited", "並んだら、ムチを押しながら声掛け！", "ぴったり合えば、超加速だよ！"],
];

export function meeting(node, { $, assets, action, change, start, train }, options) {
  const { cups, cupRecords = {}, best, story, allowRetry = true } = options;
  const open = new Set(cups ?? CAMEL_CUPS.map((cup) => cup.id));
  const records = new Map();
  let page = 0, illustrations;
  const faris = $(".faris img");
  let greeting = 0;
  function speak() {
    const [face, first, second] = greetings[greeting];
    faris.onload = () => { faris.dataset.face = face; };
    faris.src = assets(`../img/sprites/character_variants/new/handdrawn/faris/chr_faris_${face}.webp`);
    $(".faris .lines").innerHTML = `<span>${first}</span><span>${second}</span>`;
    $(".faris small span").textContent = greeting === 0 ? "コツを聞く" : greeting === greetings.length - 1 ? "最初に戻る" : "次のコツ";
  }
  speak();
  action(".faris", () => {
    greeting = (greeting + 1) % greetings.length;
    speak();
  });

  // 既存の大会章と説明イラストはスロットでレース画面に差し込む。
  function picture(slot, path, test) {
    const image = new Image();
    image.slot = slot;
    image.dataset.test = test;
    image.alt = "";
    image.src = assets(path);
    return image;
  }
  function lesson(index) {
    page = index;
    // 説明を開いたときにだけ４枚を読み、ページを戻っても同じ絵を使う。
    illustrations ??= lessons.map(([, file]) => picture("lesson", file, "camel-tutorial-art"));
    const [title, , description] = lessons[page];
    $(".guide").dataset.test = "camel-tutorial";
    $(".page").textContent = "チュートリアル　" + (page + 1) + " / " + lessons.length;
    Array.from($(".dots").children).forEach((dot, i) => dot.classList.toggle("on", i <= page));
    $(".guide h2").textContent = title;
    $(".guide p").textContent =
      page === 0 && story
        ? "後部座席のはじめが、無線で赤の１番・ハビーバに指示を出すよ。操作練習だけなら昼の行動は使わないよ。"
        : description;
    const last = page === lessons.length - 1;
    $(".read").textContent = last ? "操作を試す" : "次へ";
    $(".rewind").hidden = page === 0;
    $(".skip").hidden = last;
    node.querySelector('[slot="lesson"]')?.remove();
    node.append(illustrations[page]);
    change("guide");
  }
  function closeGuide() {
    delete $(".guide").dataset.test;
    node.querySelector('[slot="lesson"]')?.remove();
  }
  action(".learn", () => lesson(0));
  action(".read", () => (page + 1 < lessons.length ? lesson(page + 1) : train()));
  action(".rewind", () => lesson(page - 1));
  action(".skip", train);
  action(".return-title", () => change("title"));
  action(".again", train);
  action(".practice", () => start(0));
  $(".notice").textContent = story
    ? "操作練習は記録されません。練習レースを完走して戻ると昼の１行動を使います。"
    : "次は４頭で走る、1000 m の練習レース。";
  // 単体版ではタイトル上のコース切り替えを使う。本編の大会記録とは共有しない。
  const canEnter = (id) => open.has(id);
  if (!options.onExit) return { closeGuide, canEnter };

  const unlockedHere = new Set();
  const cleared = new Set(CAMEL_CUPS.filter(({ id }) => cupRecords[id]?.qualified).map(({ id }) => id));
  const mastered = new Set(CAMEL_CUPS.filter(({ id }) => cupRecords[id]?.mastered).map(({ id }) => id));
  const certification = document.createElement("div");
  certification.className = "certification";
  certification.innerHTML = "<strong>中級認定</strong><span>標準大会で3位以内・連打1回以内<br>声掛けとスタミナが各20点以上</span>";
  const buttons = CAMEL_CUPS.map((cup, index) => {
    const button = document.createElement("button");
    button.dataset.test = "camel-cup";
    button.dataset.cup = cup.id;
    const tier = cup.tier || "";
    const caption = tier ? TIER_LABEL[tier] + " · CUP 0" + index : "PRACTICE";
    button.innerHTML = `
      <slot name="${cup.id}"></slot>
      <small data-test="camel-cup-tier" data-tier="${tier}">${caption}</small><em></em>
      <strong>${cup.name}</strong><b>${cup.length} m</b><span></span>`;
    $(".events").append(button);
    if (cup.id === "standard") $(".events").append(certification);
    node.append(picture(cup.id, "../img/ui/camel_race/world/cup-" + cup.id + ".webp", "camel-cup-badge"));
    records.set(cup.id, cupRecords[cup.id]?.best?.total ?? (best?.cup === cup.id ? best.total : null));
    action('[data-cup="' + cup.id + '"]', () => {
      unlockedHere.delete(cup.id);
      start(index);
    });
    return button;
  });
  function cupGoal(id, index) {
    if (!canEnter(id)) return index > 1 ? CAMEL_CUPS[index - 1].name + "で3位以内に入る" : "出走できません";
    if (id === "practice") return "完走して絆を深めよう";
    if (id === "expert") return mastered.has(id) ? "称号獲得済み　砂漠の名調教師" : "1着・S評価・連打なしで称号";
    if (mastered.has(id)) return "クリア済み　中級認定済み";
    if (cleared.has(id)) return "クリア済み　3位以内";
    const next = CAMEL_CUPS[index + 1];
    return canEnter(next.id) ? "3位以内でクリア" : "3位以内で" + next.name + "解放";
  }
  function choose() {
    certification.hidden = !canEnter("standard") || mastered.has("standard");
    CAMEL_CUPS.forEach(({ id }, i) => {
      const button = buttons[i];
      const record = records.get(id);
      button.disabled = !canEnter(id);
      const fresh = unlockedHere.has(id);
      button.classList.toggle("unlocked", fresh);
      button.querySelector("em").textContent = fresh ? "解放！" : record == null ? "" : "ベスト " + record + "点";
      button.querySelector("span").textContent = cupGoal(id, i);
    });
    change("cups");
  }
  $(".pick").hidden = true;
  $(".club").hidden = false;
  if (story) {
    $(".club").classList.add("practice-note");
    $(".club span").textContent = "操作練習は記録も昼の消費もなし";
  }
  $(".leave").hidden = false;
  $(".start span").textContent = "レースを選ぶ";
  if (options.tutorial) $(".learn").autofocus = true;
  action(".start", choose);
  action(".choose", choose);
  $(".cost").textContent = story
    ? "練習レースも完走すると昼の1行動を消費\n同じ昼なら何度でも再挑戦できます"
    : "本編の記録には残りません。";
  $(".paused .home").textContent = "レースをやめる";
  $(".result .home").textContent = "レースを終える";
  if (!allowRetry) {
    $(".result .choices").hidden = true;
    $(".paused .retry").hidden = true;
  }
  return {
    closeGuide,
    canEnter,
    // 毎回ひとつ、次の走りで狙える条件を示す。認定済みなら再度求めない。
    nextTarget(run) {
      if (run.cup !== "standard" || mastered.has(run.cup)) return "";
      if (run.rank > 3) return "中級認定へ　まずは3位以内";
      if (run.stats.spam > 1) return "中級認定へ　連打をあと" + (run.stats.spam - 1) + "回減らそう";
      if (run.parts.timing < 20) return "中級認定へ　声掛けあと" + (20 - run.parts.timing) + "点";
      if (run.parts.stamina < 20) return "中級認定へ　スタミナあと" + (20 - run.parts.stamina) + "点";
      return "";
    },
    record(run) {
      const { cup, total } = run;
      const before = records.get(cup);
      const newBest = before != null && total > before;
      records.set(cup, Math.max(before ?? 0, total));
      if (newBest) $(".rating small").dataset.test = "camel-new-best";
      else delete $(".rating small").dataset.test;
      $(".result").classList.toggle("new-best", newBest);
      $(".best").textContent = records.get(cup) + " 点";
      if (camelCupQualified(run)) {
        cleared.add(cup);
        if (camelExpert(run) || camelMastered(run)) mastered.add(cup);
        if (camelExpert(run)) return "上級クリア　称号「砂漠の名調教師」";
        if (cup === "expert") return "上級クリア";
        const next = cup === "rookie" ? "standard" : "expert";
        const unlocked = !open.has(next);
        if (unlocked) unlockedHere.add(next);
        open.add(next);
        const badge = cup === "rookie" ? "初級クリア" : camelMastered(run) ? "中級認定" : "中級クリア";
        return unlocked ? badge + "　" + CAMEL_CUPS.find((c) => c.id === next).name + "解放" : badge;
      }
      return "";
    },
  };
}
