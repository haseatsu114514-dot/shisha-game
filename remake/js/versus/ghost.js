// SNSの挑戦状。見せる顔は自由に選べる。味の得手不得手は実際の作り手のもの。
import { el } from "../core/util.js";
import { faceIconUrl } from "../core/data.js";
import { buildShareText, buildXIntentUrl, exportFilename, IMAGE_DOWNLOAD_STARTED,
  saveCanvasImage, shareCanvasImage } from "../core/share-image.js";
import { drawGhostCard } from "./ghost-card.js";
import { castArt } from "./cast.js";
import { FIGHTER_NAMES } from "./rules.js";
import { GHOST_ICONS, ghostUrl, readGhost } from "./ghost-link.js";
import { ghostBoost, GHOST_SUPPORT } from "./duel-rules.js";

const headline = "俺のミックスを倒してみろ！";
const format = "3本勝負・2本先取";
// 公開済みURLのひとことが変わらないよう、並び順は固定。
const voices = {
  hajime: {
    faces: ["smug", "serious"], serious: "ここからは 俺だって本気だ！",
    lines: ["俺の一台 超えられる？", "今までで一番の出来だ！", "最後のひと吸いまで勝負だ！", "一緒に一台 作ってみようよ", "負けたら 皿洗いは俺で！"],
  },
  naru: {
    faces: ["smile", "serious"], serious: "……やるじゃねえか こっからだぞ",
    lines: ["おい 勝ち方は考えてきたか？", "こいつはちょっと自信あるぞ", "遠慮すんな 全力で来いよ！", "お前の一台も吸わせてくれよ", "負けたらおやつ抜きかよ……"],
  },
  ageha: {
    faces: ["smile", "serious"], serious: "うち 負けず嫌いなんだよね！",
    lines: ["うちに勝てるってホント？", "今日のうち 絶好調だよ♪", "真っ向勝負といこうよ！", "どんな香りか楽しみだなっ", "負けたら反省会ね 朝まで！"],
  },
  adam: {
    faces: ["smile", "intense"], serious: "……少し 見くびっていたようだ",
    lines: ["ほう 勝てると思って来たのか？", "敗北を知りたいものだ", "全力で来い こちらも全力だ", "君の一台 楽しみにしているぞ", "負けたら今日はもう帰る"],
  },
  minto: {
    faces: ["wink", "normal"], serious: "……もう 手加減しないからねっ",
    lines: ["みんとに勝つ気で来たの？", "この香り 忘れられないよ♡", "本気の一台 見せてねっ！", "来てくれたんだ うれしいなっ", "負けたら泣いちゃうかも うそ♡"],
  },
  kuraudo: {
    faces: ["normal", "serious"], serious: "……いいな 次は俺が取る",
    lines: ["キミの一台も 吸ってみたい", "この余韻 気に入ってる", "二口目まで 待ってくれ", "好きな曲 一曲かけていいか", "負けたら もう一戦 頼む"],
  },
  dr_charcoal: {
    faces: ["smile", "evil"], serious: "まさかの誤差だ 再計算しようか",
    lines: ["君にこの一台を超えられるかな？", "勝利は計算済みだよ", "さあ 限界を超えてみたまえ！", "君の仮説を聞かせてくれるかい？", "負けたら論文を書き直すよ"],
  },
};

const button = (cls, text, onclick) => el("button." + cls, { type: "button", text, onclick });
const quote = ghost => "「" + voices[ghost.icon].lines[ghost.line] + "」";
const portrait = (icon, serious = false) => castArt(icon, ".vg-portrait", voices[icon].faces[Number(serious)]);
const emblem = () => el("span.vg-mark", { "aria-hidden": "true", html:
  '<svg viewBox="0 0 40 40" fill="currentColor"><path fill-rule="evenodd" d="M4 36V19a16 16 0 1 1 32 0v17l-8-5-8 6-8-6zM9 14q0 13 10 7v-3zm22 0-10 4v3q10 6 10-7z"/></svg>' });

// 顔札は、送る側ではアイコン、受けた側では自分の選手を選ぶ。
function faces(label, current, choose, canSelect = () => true) {
  const group = el("div.vg-faces", { role: "group", "aria-label": label });
  for (const id of GHOST_ICONS) {
    const name = FIGHTER_NAMES[id];
    const locked = !canSelect(id);
    const pick = el("button", { type: "button", disabled: locked, "aria-pressed": String(id === current),
      "aria-label": locked ? name + "はくじで解放" : name,
      onclick: !locked && (() => {
        for (const item of group.children) item.setAttribute("aria-pressed", String(item === pick));
        choose(id);
      }),
    }, [el("img", { src: faceIconUrl(id), alt: "" })]);
    group.append(pick);
  }
  return group;
}

export function openChallenge(player, entry, shop, sound) {
  const icon = GHOST_ICONS.includes(player.character) ? player.character : "hajime";
  const ghost = { name: player.name, character: player.character, entry, shop, icon, line: 0, reveal: false };
  const icons = faces("挑戦状の顔", ghost.icon, id => {
    ghost.icon = id;
    update();
  });
  const speech = el("b", { "aria-live": "polite" });
  const number = el("small");
  const arrow = step => el("button", {
    type: "button", "aria-label": step < 0 ? "前のひとこと" : "次のひとこと",
    onclick() {
      const n = voices[ghost.icon].lines.length;
      ghost.line = (ghost.line + step + n) % n;
      update();
    },
  }, step < 0 ? "◀" : "▶");
  const status = el("p.vg-status", { role: "status" });
  const manual = el("input", { type: "text", readonly: true, "aria-label": "挑戦用URL", hidden: true, onclick: e => e.target.select() });
  const post = el("a", { target: "_blank", rel: "noopener noreferrer" }, "Xで共有");
  // 挑戦状カード。顔・ひとことを替えるたびに描き直し、投稿文は現行のまま添える。
  const card = el("canvas.vg-card", { width: 1080, height: 1080, lang: "ja", role: "img",
    "aria-label": headline + "　" + ghost.name + "の挑戦状カード" });
  let cardSeq = 0;
  let cardReady = false;
  const saveCard = button("vg-card-save", "カードを保存", () => exportCard(false));
  const shareCard = button("vg-card-share", "カードで投稿", () => exportCard(true));
  saveCard.disabled = shareCard.disabled = true;
  async function exportCard(postIt) {
    if (!cardReady) return;
    sound("confirm");
    saveCard.disabled = shareCard.disabled = true;
    try {
      const options = { filename: exportFilename("suien-vs-ghost"), hashtag: "#水煙VS",
        text: buildShareText({ lead: postLead(), hashtag: "#水煙VS", url: manual.value }) };
      const result = postIt ? await shareCanvasImage(card, options) : await saveCanvasImage(card, options);
      if (result.method === "download") status.textContent = IMAGE_DOWNLOAD_STARTED;
      if (result.method === "web-share" && !result.withText) {
        status.textContent = "共有は画像のみ 投稿文はXで共有から";
      }
      if (result.method === "fallback") {
        status.textContent = "保存した画像を添付";
        if (!result.popupOpened) status.append(el("a", {
          href: result.intentUrl, target: "_blank", rel: "noopener noreferrer", text: "Xで開く",
        }));
      }
    } catch {
      status.textContent = "カードを書き出せませんでした もう一度お試しください";
    } finally {
      saveCard.disabled = shareCard.disabled = !cardReady;
    }
  }
  const postLead = () => "👻 " + headline + "\n" + ghost.name + " " + quote(ghost) + "\n" + format;
  const copy = button("vg-copy", "URLをコピー", async () => {
    const url = manual.value;
    sound("confirm");
    try {
      await navigator.clipboard.writeText(url);
      if (url === manual.value) status.textContent = "挑戦用URLをコピーしました";
    } catch {
      manual.hidden = false;
      manual.select();
      status.textContent = "上のURLをコピーしてください";
    }
  });
  function update() {
    sound("cursor");
    speech.textContent = quote(ghost);
    number.textContent = "ひとこと　" + (ghost.line + 1) + " / " + voices[ghost.icon].lines.length;
    manual.hidden = true;
    manual.value = ghostUrl(ghost);
    post.href = buildXIntentUrl(buildShareText({ lead: postLead(), hashtag: "#水煙VS", url: manual.value }), "#水煙VS");
    status.textContent = "";
    // 描き直しの競合では最後の選択だけを残す。失敗しても本文共有はそのまま使える。
    const seq = ++cardSeq;
    cardReady = false;
    saveCard.disabled = shareCard.disabled = true;
    drawGhostCard(card, { name: ghost.name, icon: ghost.icon,
      face: voices[ghost.icon].faces[0], quote: quote(ghost), headline, format })
      .then(() => {
        if (seq !== cardSeq) return;
        cardReady = true;
        saveCard.disabled = shareCard.disabled = false;
      })
      .catch(() => { if (seq === cardSeq) status.textContent = "カードを描けませんでした 本文の共有は使えます"; });
  }
  const close = button("vg-close", "戻る", () => dialog.close());
  const dialog = el("dialog.vg-editor", { "aria-label": "挑戦状を作る" }, [
    el("div.vg-editor-head", [emblem(), el("h2", "挑戦状を作る"), close]),
    el("div.vg-editor-body", [
      el("b.vg-lead", headline),
      el("bdi", ghost.name), icons, number, el("div.vg-lines", [arrow(-1), speech, arrow(1)]),
      el("label", [el("input", { type: "checkbox", onchange(e) { ghost.reveal = e.target.checked; update(); } }),
        "3本勝負の決着後に配合を公開"]),
      el("p", "名前と一台の記録をURLに含めます 配合は画面で伏せても URLを解析すると読めます"),
      card,
      el("div.vg-share", [post, copy]),
      el("div.vg-share.vg-share-card", [saveCard, shareCard]), manual, status,
    ]),
  ]);
  dialog.addEventListener("close", () => { dialog.remove(); sound("cursor"); }, { once: true });
  document.body.append(dialog);
  update();
  dialog.showModal();
}

// 読み込み中も含め、受諾前は最後に開いたURLを表示する。
export async function playChallenges(ui, play) {
  while (location.hash.startsWith("#ghost=")) {
    const current = location.hash;
    const ghost = readGhost(current);
    const accepted = await acceptChallenge(ui, ghost, current);
    if (location.hash !== current) continue;
    if (!accepted) return;

    // 受諾後は選手選択・制作・開票を中断しない。自分で勝負を抜けた時だけ次の一通へ。
    let pending, timeout;
    const notice = el("div.vg-notice", { role: "status" });
    function receive(event) {
      // 連続で貼られても一通ずつ検証する。後から届いた別のURLを上書きしない。
      const hash = new URL(event.newURL).hash;
      if (hash === current || (hash && !hash.startsWith("#ghost="))) return;
      if (location.hash === hash) ui.replaceInviteHash(current);
      if (!hash) return; // タイトルの履歴に戻っても勝負と保留中の一通は維持する。
      const next = readGhost(hash);
      if (next) pending = hash;
      notice.textContent = next
        ? next.name + "の挑戦状を受け取りました\n「挑戦状へ」か「終了」で開きます"
        : "新しい挑戦状を読み取れません 今の勝負を続けます";
      document.body.append(notice);
      clearTimeout(timeout);
      timeout = setTimeout(() => notice.remove(), 4500);
    }
    window.addEventListener("hashchange", receive);
    try {
      await play(ghost);
    } finally {
      window.removeEventListener("hashchange", receive);
      clearTimeout(timeout);
      notice.remove();
    }
    // 退出が hashchange より早い場合も、無効なURLで保留を捨てない。
    const hash = location.hash;
    if (hash && !hash.startsWith("#ghost=")) return;
    const next = hash !== current && readGhost(hash) ? hash : pending ?? current;
    if (next !== hash) ui.replaceInviteHash(next);
  }
}

// 店・作り手・審査員は受諾後に初めて見せる。無効なURLも攻略に入らずタイトルへ。
function acceptChallenge({ show, sound }, ghost, current) {
  return new Promise(resolve => {
    // 連続で貼られた古いイベントでは、いま表示している挑戦状を閉じない。
    const changed = () => { if (location.hash !== current) finish(false); };
    function finish(accepted) {
      window.removeEventListener("hashchange", changed);
      resolve(accepted);
    }
    window.addEventListener("hashchange", changed);
    const back = button("vg-back", "タイトルへ", () => { sound("cursor"); finish(false); });
    if (!ghost) {
      show(el("section.vg-invalid", [emblem(), el("h1", "挑戦状を読み取れません"), el("p", "URLの末尾までコピーして もう一度開いてください"), back]));
      back.focus();
      return;
    }
    const start = button("sv-go", "勝つつもりで来た", () => { sound("enter"); finish(true); });
    show(el("section.vg-invite", [
      el("div.vg-ribbon", [emblem(), "水煙VS", el("b", "ゴーストからの挑戦状")]),
      el("div.vg-poster", [
        el("div.vg-burst", [portrait(ghost.icon)]),
        el("h1", [el("span", "俺のミックスを"), el("strong", "倒してみろ！")]),
      ]),
      el("div.vg-speech", [el("bdi", ghost.name), el("p", quote(ghost))]),
      el("p.vg-format", format), start, back,
    ]));
    start.focus({ preventScroll: true });
  });
}

export function ghostRound({ show, sound, canSelect }, { ghost, series, stage, player, makerTag }) {
  const serious = series.wins[0] > 0;
  const round = series.shops.length;
  const owner = FIGHTER_NAMES[ghost.character];
  return new Promise(resolve => {
    const current = el("div.vg-maker", [makerTag(player.character, 0)]);
    const select = round === 1 && faces("自分の選手を選ぶ", player.character, id => {
      sound("cursor");
      player.character = id;
      current.replaceChildren(makerTag(id, 0));
    }, canSelect);
    const start = button("sv-go", "勝負開始", () => { sound("confirm"); resolve(true); });
    const back = button("sv-back", "挑戦状へ", () => { sound("cursor"); resolve(false); });
    show(el("section.vd-menu.vg-round", { class: serious && "is-serious" }, [
      el("header", [el("b", round === 3 ? "最終戦" : "第" + round + "戦"), el("span", "あなた　" + series.wins.join(" ─ ") + "　ゴースト")]),
      el("div.vd-body", [
        el("div.vg-rival", [el("div.vg-burst", [portrait(ghost.icon, serious)]),
          el("strong", serious ? "本気モード" : "ゴースト戦")]),
        el("p.vg-call", serious ? "「" + voices[ghost.icon].serious + "」" : "審査員の好みを読んで 2票を狙え！"),
        el("p.vg-bonus", ["作り手　" + owner + "　技術＋" + ghostBoost(series) + "点", el("br"),
          "審査員Bだけ ゴーストにさらに＋" + GHOST_SUPPORT + "点"]),
        stage, current, select,
      ]),
      el("footer", [back, start]),
    ]));
    start.focus({ preventScroll: true });
  });
}
