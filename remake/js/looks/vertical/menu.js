// 縦画面「煙の舞台」: ボタンが並ぶだけの画面（tonari の行動選びなど daily/tonari.js の .sub-menu、文と選択肢だけの確かめの小窓、
// 第2章以降の場面カード・店頭カード）。上の絵はその場の背景のまま、下に問いのテロップと返事と同じ札を並べる。
// 押したら本編のボタンへの click として中継する（判定・消費・進行は本編のまま）。
import { useHudAction } from "../../daily/hud.js";
import { el } from "../../core/util.js";
import { mirrorBackground, textOf, shown, placeOf, cssUrl, icon } from "./frame.js";
import { readHud, menuChip } from "./hud.js";
import { getVerticalTitle } from "../../scenes/title.js";
import { SE } from "../../core/audio.js";
import { timeOfDay } from "../../core/state.js";

/** いま写す画面と、その中の部品の読み方。 */
function liveMenu() {
  const dialog = document.querySelector("#modal.show > .modal-box");
  if (dialog) return { kind: "dialog", root: dialog, model: dialog.verticalActions };
  const live = document.querySelector("#screen > :not(.done)");
  if (!live) return null;
  if (live.verticalActions) return { kind: live.dataset.verticalActions, root: live, model: live.verticalActions };
  if (live.matches(".sub-menu")) return { kind: "sub", root: live };
  if (live.matches("main.ch2-contest")) return { kind: "card", root: live };
  if (live.matches("main.ch2-stop")) return { kind: "stop", root: live };
  return null;
}

function choicesOf(menu) {
  if (!menu) return [];
  if (menu.model) return menu.model.choices;
  const pick = (selector) => [...menu.root.querySelectorAll(selector)].filter(shown);
  if (menu.kind === "sub") return pick(".sub-choices .big-choice");
  if (menu.kind === "dialog") return pick(":scope > .modal-actions > button");
  if (menu.kind === "stop") return pick(".ch2-actions button");
  return [...pick(".ch3-wayfinding .ch3-wayfinding-map"), ...pick(":scope > .ch2-contest-actions button")];
}

function wordsOf(menu) {
  if (menu.model) {
    const clean = value => value?.replace(/\s+/g, " ").trim() || "";
    return { title: clean(menu.model.title), lead: clean(menu.model.lead) };
  }
  const root = menu.root;
  if (menu.kind === "sub") return { title: textOf(root.querySelector(".sub-title")), lead: textOf(root.querySelector(".sub-lead")) };
  if (menu.kind === "dialog") return { title: textOf(root.querySelector(":scope > h3")), lead: textOf(root.querySelector(":scope > .modal-body")) };
  if (menu.kind === "stop") {
    const card = root.querySelector(".ch2-stop-card");
    return { title: textOf(card?.querySelector("h1")), lead: [...(card?.querySelectorAll(":scope > p:not(.ch2-kicker)") || [])].map(textOf).filter(Boolean).join(" ") };
  }
  return { title: textOf(root.querySelector(".ch2-contest-header h1")), lead: textOf(root.querySelector(":scope > .ch2-contest-description")) };
}

/**
 * タイトルの上に出る確かめの小窓（はじめから・周回の上書きなど）の、上の絵（#4555）。
 * 本編の場の背景はタイトルでは bg_title（1280×720 のドット風の煙とシーシャ台）で、縦に切り抜くと右上の煙が拡大されて粗く見える。
 * タイトルで見ていたキービジュアル（本編の .title-art の絵）をそのまま暗くして写す。タイトル以外の小窓と、絵がまだ無い時は空文字。
 */
function titleDialogArt(menu) {
  if (menu?.kind !== "dialog" || document.body.dataset.screen !== "title") return "";
  const direct = getVerticalTitle();
  if (direct) return direct.artUrl;
  const art = document.querySelector("#screen > .title .title-art.ready");
  return art ? cssUrl(getComputedStyle(art).backgroundImage) : "";
}

function paintTitleArt(host, url) {
  const sig = `title-art|${url}`;
  if (host.dataset.sig === sig) return;
  host.dataset.sig = sig;
  host.replaceChildren(el("div.vt-bgimg.vt-title-dialog-art", { style: { backgroundImage: `url("${url}")` }, dataset: { test: "vt-title-dialog-art" } }));
}

export function createMenuScene(frame) {
  const bg = el("div.vt-bg");
  const name = el("div.vt-name.place");
  const lead = el("p.vt-text");
  const glass = el("div.vt-glass.ask", [lead]);
  const choices = el("div.vt-choices", { dataset: { test: "vt-menu-choices" } });
  let pick = 0, sig = "", lastDetails, lastLead, card = null;

  const usable = (button) => !!button && !button.disabled && button.getAttribute?.("aria-disabled") !== "true";
  const choose = item => item.run ? item.run() : item.click();
  function renderPick() {
    for (const node of choices.children) node.setAttribute("aria-current", String(Number(node.dataset.index) === pick));
    if (frame.root.dataset.prompt && choices.scrollHeight > choices.clientHeight) {
      choices.children[pick]?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }
  choices.addEventListener("click", (event) => {
    const node = event.target.closest(".vt-choice");
    if (!node) return;
    event.stopPropagation();
    pick = Number(node.dataset.index);
    const live = choicesOf(liveMenu())[pick];
    if (usable(live)) choose(live); else renderPick();
  });

  function sync() {
    const menu = liveMenu();
    if (!menu) return;
    const list = choicesOf(menu);
    const words = wordsOf(menu);
    const next = `${menu.kind}\n${words.title}\n${words.lead}\n${list.map((b) => b.run ? JSON.stringify(b) : `${b.dataset.test}|${b.disabled}|${b.className}|${b.textContent}`).join("\n")}`;
    const { renderDetails: details, renderLead } = menu.root;
    const illustration = menu.model?.verticalCard || null;
    if (next !== sig || details !== lastDetails || renderLead !== lastLead || card !== illustration) {
      lastLead = renderLead;
      lastDetails = details;
      if (card !== illustration) {
        card?.remove();
        card = illustration;
        if (card) {
          frame.root.dataset.card = card.dataset.card;
          choices.before(card);
          frame.telop.scrollTop = 0;
        } else delete frame.root.dataset.card;
      }
      sig = next;
      pick = Math.max(0, list.findIndex(usable));
      // 参加票は本文と一緒に収める。地図の仕事選び・専用カードはそれぞれの組版を保つ。
      const detail = details?.();
      const ticket = detail?.classList.contains("participation-ticket");
      const prompt = menu.kind === "dialog" && (words.lead || renderLead || document.body.dataset.screen === "title")
        && !card && (!details || ticket);
      // 裏口は3・5章と「本日済み」で選択肢の数が違う。共通の「そっとしておく」で判別。
      if (prompt && list.some(button => (button.test ?? button.dataset?.test) === "tokyo-tetsuko-no"))
        frame.root.dataset.prompt = `tetsuko-${timeOfDay()}`;
      else if (prompt) frame.root.dataset.prompt = ticket ? "ticket" : list.length === 2 ? "confirm" : "choice";
      else delete frame.root.dataset.prompt;
      name.replaceChildren(el("b", { text: words.title }));
      name.hidden = !words.title;
      name.toggleAttribute("data-long", words.title.length >= 14); // 長い問いは字を少し小さくして、「…でし／た」と1字だけ余らせない
      lead.replaceChildren(renderLead ? renderLead() : words.lead);
      if (prompt) lead.scrollTop = 0;
      glass.replaceChildren(...(detail ? [detail, lead] : [lead]));
      glass.hidden = !words.lead && !details && !renderLead;
      choices.replaceChildren(...list.map((button, index) => {
        const label = button.run ? button.label : textOf(button.querySelector("b")) || textOf(button);
        // 説明の頭の「【新しい話】」は、題の横の小さな印にして説明から外す（2026-12-12 オーナー「2択にしては説明が長すぎる」）
        const said = (button.run ? button.sub : textOf(button.querySelector("small"))) || "", fresh = said.startsWith("【新しい話】");
        const sub = fresh ? said.slice("【新しい話】".length) : said;
        const test = button.run ? button.test : button.dataset.test;
        const mark = button.run ? button.verticalIcon : button.dataset.verticalIcon;
        return el(`button.vt-choice${(button.primary || button.classList?.contains("primary")) ? ".primary" : ""}`, {
          type: "button", style: { "--i": String(index) }, "aria-disabled": usable(button) ? null : "true",
          dataset: { index: String(index), test: `vt-${test || `option-${index}`}`, ...(fresh ? { new: "story" } : {}) },
        }, [mark ? el("i", { html: icon(mark) }) : el("i"), el("span", [
          el("b", { text: label }, fresh ? [el("em.vt-choice-new", { text: "新しい話" })] : []),
          button.badge ? el("strong.vt-choice-badge", { text: button.badge }) : null,
          sub ? el("small", { text: sub }) : null,
        ])]);
      }));
      if (prompt) choices.scrollTop = 0;
      renderPick();
    }
    const titleArt = titleDialogArt(menu);
    if (titleArt) paintTitleArt(bg, titleArt);
    const url = titleArt || mirrorBackground(bg);
    frame.setAmbient(url);
    frame.root.dataset.menu = menu.kind;
    if (titleArt) frame.root.dataset.titleDialog = "on"; else delete frame.root.dataset.titleDialog;
    const back = menu.model?.back || (menu.kind === "sub" ? menu.root.querySelector(".sub-back") : null);
    const hud = readHud();
    frame.setChips([
      back ? { id: "back", icon: "back", label: "もどる", name: back.label || textOf(back) } : null,
      menu.kind === "sub" && (hud?.lime || shown(document.querySelector("#hud .hud-lime"))) ? { id: "lime", icon: "chat", label: "LIME", badge: hud?.unread || "" } : null,
      menu.kind === "sub" && (hud?.menu || shown(document.querySelector("#hud .hud-menu"))) ? menuChip(hud) : null,
    ].filter(Boolean));
    const dirs = card ? ["left", "right", "up", "down"] : ["up", "down"];
    frame.setPad({ dirs: list.length > 1 ? dirs : [], a: { face: "ok", disabled: !usable(list[pick]) } });
    frame.setHud("place", { place: menu.kind === "sub" ? placeOf(url) : "" });
  }

  function move(by) {
    const list = choicesOf(liveMenu());
    if (!list.length) return;
    const before = pick;
    pick = (pick + by + list.length) % list.length;
    // 十字キーで選んでいる札を動かした時の小さな音（決定の音とは別。#4716 2026-12-04 オーナー「カーソル移動にもちょっとした効果音」）
    if (pick !== before) SE.uiCursor?.();
    renderPick();
    sync();
  }

  return {
    name: "menu",
    enter() {
      frame.picture.dataset.kind = "stage";
      frame.picture.append(bg);
      frame.telop.append(name, glass, choices);
      sig = "\u0000"; bg.dataset.sig = "";
    },
    leave() { card?.remove(); card = null; delete frame.root.dataset.card; delete frame.root.dataset.menu; delete frame.root.dataset.prompt; delete frame.root.dataset.titleDialog; },
    sync,
    dir(dir) {
      if (dir === "up") move(-1);
      else if (dir === "down") move(1);
      // 勤務票と勝負の確認は、左に「戻る」、右に決定を並べる。
      else if (card && dir === "left" && pick === 0) move(1);
      else if (card && dir === "right" && pick === 1) move(-1);
    },
    a() { const live = choicesOf(liveMenu())[pick]; if (usable(live)) choose(live); },
    chip(id) {
      if (id === "back") {
        const menu = liveMenu();
        if (menu?.model) menu.model.back?.run();
        else menu?.root.querySelector(".sub-back")?.click();
      }
      else if (id === "lime" || id === "menu") useHudAction(id);
    },
    tap() {},
  };
}
