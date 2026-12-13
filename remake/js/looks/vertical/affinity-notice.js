import { playRewardCard } from "./reward-notice.js";
import { SE } from "../../core/audio.js";
import { el } from "../../core/util.js";

function caption({ kind, level, levelUp, delta, hearts }) {
  if (kind === "relationship") return "恋人になった";
  if (kind === "bond") return delta >= 3 ? "心の距離が近づいた" : "心の距離が少し近づいた";
  if (levelUp) return `仲が深まった（♥${level}）`;
  if (hearts.from.every(fill => fill === 100)) return "交流を重ねた";
  return "仲が少し深まった";
}

/** 出入り・塗り・弾みは同じ要素のアニメーションで進める。 */
export function playAffinityCard(host, notice, { compact = false, onEnd } = {}) {
  const { kind, name, face, level, levelUp, delta, hearts, bell } = notice;
  const pulse = kind === "affinity" && levelUp ? level - 1 : -1;
  const row = el("span.vt-affinity-hearts", { role: "img", "aria-label": `好感度 ♥${level}` },
    hearts.to.map((to, i) => {
      const from = hearts.from[i];
      return el("i.vt-affinity-heart", {
        "aria-hidden": "true", class: i === pulse ? "pulse" : "",
        style: { "--from": `${from}%`, "--to": `${to}%` },
      }, to > from ? [el("b.vt-affinity-delta")] : []);
    }));
  const card = el("div.vt-affinity-card", {
    role: "status",
    dataset: { test: compact ? "vt-lime-affinity" : "vt-affinity", kind, rank: String(!!levelUp),
      ...(kind === "bond" ? { light: delta >= 3 ? "wide" : "small" } : {}) },
  }, [
    el("span.vt-affinity-face", { "aria-hidden": "true" }, [
      face ? el("img", { src: face, alt: "", draggable: "false" }) : [...name][0],
    ]),
    el("div.vt-affinity-copy", [
      el("strong", { text: name }),
      el("span.vt-affinity-caption", { text: caption(notice) }),
    ]),
    row,
  ]);
  card.classList.toggle("compact", compact);
  let chime = bell;
  card.addEventListener("animationend", (event) => {
    if (event.target !== card || !card.isConnected) return;
    if (event.animationName === "vt-affinity-in" && chime) {
      chime = false;
      SE.affinity();
    }
    if (event.animationName === "vt-affinity-out") {
      card.remove();
      onEnd?.();
    }
  });
  host.append(card);
  return card;
}

/** 表示済みの札は保持し、表示前の同じ相手・同じ種別の加算だけを合算する。 */
export function createAffinityNotices(host, wake) {
  const waiting = new Map();
  let card = null;
  return {
    enqueue(notice) {
      const key = `${notice.id}:${notice.kind}`;
      const previous = waiting.get(key);
      waiting.set(key, previous ? {
        ...notice,
        levelUp: previous.levelUp || notice.levelUp,
        bell: previous.bell || notice.bell,
        delta: (previous.delta || 0) + (notice.delta || 0),
        hearts: { from: previous.hearts.from, to: notice.hearts.to },
      } : notice);
      wake();
    },
    // 同じ場所を使うため、成長・好感度を受け取った順に1枚ずつ出す。
    enqueueReward(notice) {
      waiting.set(Symbol(notice.kind), notice);
      wake();
    },
    get rewardNext() {
      return card ? card.classList.contains("vt-reward") : typeof waiting.keys().next().value === "symbol";
    },
    get pending() { return !!card || waiting.size > 0; },
    sync(placement) {
      host.toggleAttribute("data-paused", !placement);
      if (!placement) return false;
      const { y, dialogue } = placement;
      const anchor = `${y}px`;
      if (host.style.getPropertyValue("--affinity-anchor") !== anchor) host.style.setProperty("--affinity-anchor", anchor);
      host.toggleAttribute("data-dialogue", dialogue);
      if (!card && waiting.size) {
        const [key, notice] = waiting.entries().next().value;
        waiting.delete(key);
        const play = typeof key === "symbol" ? playRewardCard : playAffinityCard;
        card = play(host, notice, { onEnd: () => { card = null; wake(); } });
      }
      return !!card;
    },
    clear() {
      waiting.clear();
      card?.remove();
      card = null;
    },
  };
}
