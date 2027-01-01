// SNSの挑戦状。顔は解放済みの選手から選べる。味の得手不得手は実際の作り手のもの。
import { el } from "../core/util.js";
import { duelFaceUrl } from "./duel-face.js";
import { expressionFrame } from "./duel-portraits.js";
import { buildShareText, buildXIntentUrl, exportFilename, IMAGE_DOWNLOAD_STARTED,
  saveCanvasImage, shareCanvasImage } from "../core/share-image.js";
import { voices } from "./ghost-designs.js";
import { cardPortrait, displayActor } from "./ghost-portraits.js";
import { mountEditor, banner, revealNow, recipeList, mixTitle } from "./ghost-cards.js";
import { drawGhostCard } from "./ghost-card.js";
import { castArt } from "./cast.js";
import { FIGHTER_NAMES, canSelectFighter, loadProgress } from "./rules.js";
import { GHOST_ICONS, ghostUrl, readGhost } from "./ghost-link.js";
import { ghostBoost, GHOST_SUPPORT } from "./duel-rules.js";

const headline = "俺のミックスを倒してみろ！";
const format = "3本勝負・2本先取";

const button = (cls, text, onclick) => el("button." + cls, { type: "button", text, onclick });
const quote = ghost => "「" + voices[ghost.icon].lines[ghost.line] + "」";
function portrait(icon, serious = false) {
  const face = voices[icon].faces[Number(serious)];
  const frame = expressionFrame(icon, face, cardPortrait);
  const fallback = () => castArt(icon, ".vg-portrait", face);
  if (!frame) return fallback();
  const { src, eye: [x, y], side } = frame;
  return displayActor(el("img.sv-cast.vg-portrait", {
    src, alt: "", draggable: false, dataset: { character: icon, face },
    style: { "--x": x * 100 / 896, "--y": y * 100 / 896, "--h": side * 100 / 896 },
    onerror(event) { event.target.replaceWith(fallback()); },
  }));
}
const emblem = () => el("span.vg-mark", { "aria-hidden": "true", html:
  '<svg viewBox="0 0 40 40" fill="currentColor"><path fill-rule="evenodd" d="M4 36V19a16 16 0 1 1 32 0v17l-8-5-8 6-8-6zM9 14q0 13 10 7v-3zm22 0-10 4v3q10 6 10-7z"/></svg>' });

// 顔札は、送る側ではアイコン、受けた側では自分の選手を選ぶ。
function faces(label, current, choose, canSelect) {
  const group = el("div", { role: "group", "aria-label": label });
  let row;
  for (const [index, id] of GHOST_ICONS.entries()) {
    if (index % 7 === 0) {
      row = el("div.vg-faces");
      group.append(row);
    }
    const name = FIGHTER_NAMES[id];
    const locked = !canSelect(id);
    const pick = el("button", { type: "button", disabled: locked, "aria-pressed": String(id === current),
      "aria-label": locked ? "未解放の選手 ケムキングで解放" : name,
      onclick: !locked && (() => {
        for (const item of group.querySelectorAll("button")) item.setAttribute("aria-pressed", String(item === pick));
        choose(id);
      }),
    }, locked ? "？" : [el("img", { src: duelFaceUrl(id), alt: "" })]);
    row.append(pick);
  }
  return group;
}

export function openChallenge(player, entry, shop, sound, canSelect) {
  if (!canSelect) {
    const progress = loadProgress();
    canSelect = id => canSelectFighter(progress, id);
  }
  const icon = GHOST_ICONS.includes(player.character) && canSelect(player.character) ? player.character : "hajime";
  const dialog = el("dialog.vg-editor.g14.shell", { "aria-label": "挑戦状を作る" });
  const close = () => dialog.close();
  dialog.addEventListener("close", () => {
    dialog.querySelector("dialog[open]")?.close();
    dialog.remove();
    sound("cursor");
  }, { once: true });
  document.body.append(dialog);
  mountEditor(dialog, {
    player, entry, shop, sound, canSelect, icon, close,
    square: () => {
      close();
      openSquare(player, entry, shop, sound, canSelect, icon);
    },
  });
  dialog.showModal();
}

function openSquare(player, entry, shop, sound, canSelect, icon) {
  const ghost = { name: player.name, character: player.character, entry, shop, icon, line: 0, reveal: false };
  const icons = faces("挑戦状の顔", ghost.icon, id => {
    ghost.icon = id;
    update();
  }, canSelect);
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
  // 画像の実寸は1080px。プレビューだけ画面の幅に収める。
  const preview = el("div.vg-card", { lang: "ja", role: "img" });
  let cardSeq = 0;
  let card, exporting = false;
  const saveCard = button("vg-card-save.vg-copy", "画像を保存", () => exportCard(false));
  const shareCard = button("vg-card-share.vg-copy", "画像付きで共有", () => exportCard(true));
  saveCard.disabled = shareCard.disabled = true;
  async function exportCard(postIt) {
    if (!card || exporting) return;
    const seq = cardSeq;
    exporting = true;
    sound("confirm");
    status.textContent = "";
    saveCard.disabled = shareCard.disabled = true;
    try {
      const options = { filename: exportFilename("suien-vs-ghost"), hashtag: "#水煙VS",
        text: buildShareText({ lead: postLead(), hashtag: "#水煙VS", url: manual.value }) };
      const result = postIt ? await shareCanvasImage(card, options) : await saveCanvasImage(card, options);
      if (seq !== cardSeq) return;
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
      if (seq === cardSeq) status.textContent = "カードを書き出せませんでした もう一度お試しください";
    } finally {
      exporting = false;
      saveCard.disabled = shareCard.disabled = !card;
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
    card = null;
    preview.replaceChildren();
    preview.setAttribute("aria-label", FIGHTER_NAMES[ghost.icon] + "　" + ghost.name + " " + quote(ghost));
    saveCard.disabled = shareCard.disabled = true;
    drawGhostCard({ name: ghost.name, icon: ghost.icon,
      face: voices[ghost.icon].faces[0], quote: quote(ghost), headline, format }, () => seq === cardSeq)
      .then(canvas => {
        if (!canvas || seq !== cardSeq) return;
        card = canvas;
        canvas.style.width = "min(100%, 300px)";
        preview.replaceChildren(canvas);
        saveCard.disabled = shareCard.disabled = exporting;
      })
      .catch(() => { if (seq === cardSeq) status.textContent = "カードを描けませんでした 本文の共有は使えます"; });
  }
  const close = button("vg-close", "戻る", () => dialog.close());
  const dialog = el("dialog.vg-editor.vg-classic", { "aria-label": "挑戦状を作る" }, [
    el("div.vg-editor-head", [emblem(), el("h2", "挑戦状を作る"), close]),
    el("div.vg-editor-body", [
      el("b.vg-lead", headline),
      el("bdi", ghost.name), icons, number, el("div.vg-lines", [arrow(-1), speech, arrow(1)]),
      el("label", [el("input", { type: "checkbox", onchange(e) { ghost.reveal = e.target.checked; update(); } }),
        "3本勝負の決着後に配合を公開"]),
      el("p", "名前と一台の記録をURLに含めます 配合は画面で伏せても URLを解析すると読めます"),
      preview,
      el("div.vg-share", [post, copy]),
      el("div.vg-share.vg-share-card", [saveCard, shareCard]), manual, status,
    ]),
  ]);
  dialog.addEventListener("close", () => { cardSeq++; dialog.remove(); sound("cursor"); }, { once: true });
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
    if (ghost.card) {
      const start = button("sv-go", "挑む", () => { sound("enter"); finish(true); });
      const rules = el("div.g14rules", ["記録にひとりで挑戦", el("b", format)]);
      const info = revealNow(ghost) ? recipeList(ghost) : el("div.g14private",
        ghost.reveal ? "配合は3本勝負の決着後に公開" : "このミックスの配合は非公開");
      const hero = banner(ghost);
      show(el("section.vg-invite.g14invite", [
        el("div.vg-ribbon", [el("img.g14logo", {src:"img/ui/versus/logo.svg", alt:"水煙VS"}),el("b","ゴーストからの挑戦状")]),
        hero,
        el("div.g14bar", [el("div",[el("bdi",mixTitle(ghost)),el("small",ghost.card.title ? ghost.name + "のミックス" : "作り手　" + FIGHTER_NAMES[ghost.character])]), start]),
        rules, info,
        el("div.g14links", [back]),
      ]));
      start.focus({ preventScroll:true });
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
