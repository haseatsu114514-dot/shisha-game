import { el } from "../core/util.js";
import { displayName, portraitBoxStyle, portraitUrl } from "./presentation.js";
import { recruitmentStatus, joinTrpgClub } from "./campaign.js";

/** A face-to-face invitation, shared by actual visits and the disposable demo. */
export function mountTrpgRecruitment(host, { getState, personId, catalog, characters, manifest, club,
  save = () => {}, signal, useVn = false } = {}) {
  const owner = getState(), person = catalog.participants.find(p => p.id === personId);
  const stamp = owner && `${owner.chapter}:${owner.day}:${owner.slot}`;
  const previousFocus = document.activeElement;
  let root, observer, disposed = false, step = -1, resolve;
  const finished = new Promise(r => { resolve = r; });
  const current = () => !disposed && getState() === owner
    && `${owner.chapter}:${owner.day}:${owner.slot}` === stamp;
  const close = (joined = false, dialogue = null) => {
    if (disposed) return;
    disposed = true; observer?.disconnect(); root?.remove();
    signal?.removeEventListener("abort", cancel); window.removeEventListener("pagehide", cancel);
    window.removeEventListener("keydown", keyboard);
    if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    resolve({ joined, cancelled: !joined && !dialogue, dialogue });
  };
  const cancel = () => close();
  const keyboard = event => {
    if (event.key === "Escape") { event.preventDefault(); cancel(); }
    if (event.key === "Tab") {
      const buttons = [...root.querySelectorAll("button")];
      const index = buttons.indexOf(document.activeElement);
      event.preventDefault(); buttons[(index + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length]?.focus();
    }
  };
  if (signal?.aborted || !recruitmentStatus(owner, person, catalog, { allowUnheard: true }).ok) { close(); return { finished, destroy: cancel }; }
  const name = displayName(characters, personId);
  const exchange = club.branches["exchange_" + personId];
  const lines = [...club.branches[personId], ...(exchange || [])];
  function invite() {
    // 本編の掛け合いはカードを閉じて通常会話へ。試遊では同じ台詞をカードで読み、本編の既読を付けない。
    if (useVn && exchange) { close(false, { dialogue_id: "trpg_recruit_" + personId, lines }); return; }
    step = 0; render();
  }
  const button = (text, test, action) => el("button.trpg-button", { type: "button", text, dataset: { test }, onclick: () => {
    if (!current()) { cancel(); return; }
    action();
  } });
  root = el("section.trpg-club-dialog", { role: "dialog", "aria-modal": "true", "aria-label": name + "を部活に誘う" });
  function render() {
    const unheard = !owner.flags?.[`_trpg_topic_${personId}`]
      && !(personId === "kuraudo" && owner.flags?._kuraudo_trpg_introduced);
    const line = unheard ? club.branches["topic_" + personId][0]
      : step < 0 ? (club.branches["invite_" + personId] || club.branches.invite)[0] : lines[step];
    // はじめの返事の間も、向かいにいる相手の表情を保つ。
    const face = line.speaker === personId ? line.face : lines[step - 1]?.face;
    const title = exchange ? name + "と部活の話" : name;
    const content = el("div.trpg-club-dialog-card", [
      el("span.trpg-kicker", { text: catalog.club.name + " / 仲間に声をかける" }),
      el("h2", { text: unheard ? name + "の部活の話" : step < 0 ? name + "を部活に誘う？" : title }),
      el("div.trpg-club-conversation", [
        el("div.trpg-club-portrait", el("img", { src: portraitUrl(manifest, personId, face), alt: name,
          style: portraitBoxStyle(manifest, personId, { face, faceFrac: 0.25, eyeFrac: 0.39, fallbackWidth: 300, fallbackHeadY: 4, fitStandingPortrait: true }) })),
        el("div", [el("small", { text: displayName(characters, line.speaker) }),
          el("p", { text: line.text, dataset: { test: "trpg-recruit-line" } })]),
      ]),
    ]);
    const actions = el("div.trpg-club-actions");
    if (unheard) actions.append(button("話を聞く", "trpg-topic-hear", () => {
      owner.flags ||= {}; owner.flags[`_trpg_topic_${personId}`] = true; save(); render();
    }), button("また今度", "trpg-recruit-later", cancel));
    else if (step < 0) actions.append(button("部活に誘う", "trpg-recruit-invite", invite),
      button("今日は誘わない", "trpg-recruit-later", cancel));
    else actions.append(button(step === lines.length - 1 ? "また店で会おう" : exchange ? "次へ" : "話を聞く", "trpg-recruit-next", () => {
      if (step < lines.length - 1) { step++; render(); return; }
      if (joinTrpgClub(owner, catalog, personId)) { save(); close(true); } else close();
    }));
    content.append(actions); root.replaceChildren(content);
    actions.querySelector("button")?.focus({ preventScroll: true });
  }
  host.append(root); render();
  observer = new MutationObserver(() => { if (!root.isConnected) cancel(); });
  observer.observe(host, { childList: true });
  signal?.addEventListener("abort", cancel, { once: true }); window.addEventListener("pagehide", cancel, { once: true });
  window.addEventListener("keydown", keyboard);
  return { finished, destroy: cancel };
}
