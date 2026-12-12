import { SE } from "../../core/audio.js";
import { el } from "../../core/util.js";
import { flavorPackageArt } from "../../daily/shop-product-art.js";

function caption({ kind, level, levelUp, delta, hearts, sub }) {
  if (kind === "mastery") return sub;
  if (kind === "relationship") return "恋人になった";
  if (kind === "bond") return delta >= 3 ? "心の距離が近づいた" : "心の距離が少し近づいた";
  if (levelUp) return `仲が深まった（♥${level}）`;
  if (hearts.from.every(fill => fill === 100)) return "交流を重ねた";
  return "仲が少し深まった";
}

function gainRow(notice, compact) {
  const { name, kind, face, level, levelUp, delta } = notice;
  const mastery = kind === "mastery";
  const { from, to } = mastery ? notice.stars : notice.hearts;
  const label = mastery ? "熟練度" : kind === "affinity" ? "好感度" : "恋人の絆";
  const sub = caption(notice);
  const rank = mastery && level === to.length ? " MAX" : levelUp && (mastery || kind === "affinity") ? " UP" : "";
  const badge = mastery ? flavorPackageArt(notice.leaf, 3.25, { unit: "em", fallback: () => [...name][0] })
    : face ? el("img", { src: face, alt: "", draggable: "false", onerror(e) { e.target.replaceWith([...name][0]); } }) : [...name][0];
  return [
    el("span.vt-affinity-face", { "aria-hidden": "true" }, [badge]),
    el("div.vt-affinity-copy", [
      el("strong", { text: name, style: { "--name-chars": [...name].length } }),
      sub ? el("span.vt-affinity-caption", { text: sub }) : null,
    ]),
    el("span.vt-affinity-hearts", { role: "img", "aria-label": `${label} ${mastery ? "★" : "♥"}${level}` },
      to.map((fill, i) => {
        const gained = fill > from[i];
        return el("i.vt-affinity-heart", {
          "aria-hidden": "true", class: gained && fill === 100 ? "pulse" : "",
          style: { "--from": `${from[i]}%`, "--to": `${fill}%` },
        }, gained ? [el("b.vt-affinity-delta")] : []);
      })),
    !compact ? el("span.vt-gain-label", [
      label + rank,
      mastery && delta > 0 ? el("b", { text: `+${Number(delta.toFixed(3))}` }) : null,
    ]) : null,
  ];
}

/** 出入り・塗り・弾みは同じ要素のアニメーションで進める。 */
export function playAffinityCard(host, notice, { compact = false, onEnd, pair } = {}) {
  const { kind, levelUp, delta, bell } = notice;
  const card = el("div.vt-affinity-card", {
    role: "status",
    dataset: { test: compact ? "vt-lime-affinity" : kind === "mastery" ? "vt-mastery" : "vt-affinity", kind, rank: String(!!levelUp),
      ...(kind === "bond" ? { light: delta >= 3 ? "wide" : "small" } : {}) },
  }, pair ? [notice, pair].map(n => el("div.vt-gain-pair", gainRow(n))) : gainRow(notice, compact));
  card.classList.toggle("compact", compact);
  let chime = kind === "mastery" ? levelUp : bell;
  card.addEventListener("animationend", (event) => {
    if (event.target !== card || !card.isConnected) return;
    if (event.animationName === "vt-affinity-in" && chime) {
      chime = false;
      if (kind === "mastery") SE.twinkle();
      else SE.affinity();
    }
    if (event.animationName === "vt-affinity-out") {
      card.remove();
      onEnd?.();
    }
  });
  host.append(card);
  return card;
}

/** 表示済みの札は保持し、表示前の同じ相手・同じ味の加算だけを合算する。 */
export function createAffinityNotices(host, wake) {
  const waiting = new Map();
  let card = null;
  return {
    enqueue(notice) {
      const key = `${notice.id}:${notice.kind}`;
      const previous = waiting.get(key);
      const meter = notice.kind === "mastery" ? "stars" : "hearts";
      waiting.set(key, previous ? {
        ...notice,
        levelUp: previous.levelUp || notice.levelUp,
        bell: previous.bell || notice.bell,
        sub: notice.sub || previous.sub,
        delta: (previous.delta || 0) + (notice.delta || 0),
        [meter]: { from: previous[meter].from, to: notice[meter].to },
      } : notice);
      wake();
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
        // 混ぜた味の小さな伸びは一枚に二つ。★が増えた味には、分かったことを一枚ずつ添える。
        const [nextKey, next] = waiting.entries().next().value || [];
        const pair = notice.kind === "mastery" && !notice.levelUp && next?.kind === "mastery" && !next.levelUp ? next : null;
        if (pair) waiting.delete(nextKey);
        card = playAffinityCard(host, notice, { pair, onEnd: () => { card = null; wake(); } });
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
