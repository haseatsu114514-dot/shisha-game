import { meterBand, playRewardCard } from "./reward-notice.js";
import { reducedMotion } from "../../daily/growth-fx.js";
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

function affinityTitle({ kind, level, levelUp, hearts }) {
  if (kind === "relationship") return "LOVERS!!";
  if (kind === "bond") return "BOND UP!!";
  if (levelUp && level === hearts.to.length) return "AFFINITY MAX!!";
  return hearts.from.every(fill => fill === 100) ? "AFFINITY" : "AFFINITY UP!!";
}

/** 一度に複数のハートにまたがる時も、元の塗りから順に増えた分だけを満たす。 */
function heartMeter({ kind, level, hearts }, compact) {
  const fillMs = 940;
  const gains = hearts.to.map((to, i) => Math.max(0, to - hearts.from[i]));
  const total = gains.reduce((sum, gain) => sum + gain, 0);
  let filled = 0;
  return el("span.vt-affinity-hearts", { role: "img", "aria-label": `好感度 ♥${level}` },
    hearts.to.map((to, i) => {
      const from = hearts.from[i];
      const style = { "--from": `${from}%`, "--to": `${to}%` };
      if (!compact && gains[i]) {
        style["--fill-delay"] = `${fillMs * filled / total}ms`;
        style["--fill-time"] = `${fillMs * gains[i] / total}ms`;
        filled += gains[i];
      }
      const complete = kind === "affinity" && to === 100 && from < 100;
      return el("i.vt-affinity-heart", {
        "aria-hidden": "true", class: complete ? "pulse" : "", style,
      }, gains[i] ? [el("b.vt-affinity-delta")] : []);
    }));
}

function masteryRow(notice) {
  const { name, leaf, level, levelUp, delta, stars } = notice;
  const { from, to } = stars;
  const sub = caption(notice);
  const rank = level === to.length ? " MAX" : levelUp ? " UP" : "";
  const badge = flavorPackageArt(leaf, 3.25, { unit: "em", fallback: () => [...name][0] });
  return [
    el("span.vt-affinity-face", { "aria-hidden": "true" }, [badge]),
    el("div.vt-affinity-copy", [
      el("strong", { text: name, style: { "--name-chars": [...name].length } }),
      sub ? el("span.vt-affinity-caption", { text: sub }) : null,
    ]),
    el("span.vt-affinity-hearts", { role: "img", "aria-label": `熟練度 ★${level}` },
      to.map((fill, i) => {
        const gained = fill > from[i];
        return el("i.vt-affinity-heart", {
          "aria-hidden": "true", class: gained && fill === 100 ? "pulse" : "",
          style: { "--from": `${from[i]}%`, "--to": `${fill}%` },
        }, gained ? [el("b.vt-affinity-delta")] : []);
      })),
    el("span.vt-gain-label", [
      `熟練度${rank}`,
      delta > 0 ? el("b", { text: `+${Number(delta.toFixed(3))}` }) : null,
    ]),
  ];
}

export function playAffinityCard(host, notice, { compact = false, onEnd, pair } = {}) {
  const { kind, name, face, level, levelUp, delta, bell } = notice;
  if (kind === "mastery") {
    const card = el("div.vt-affinity-card", {
      role: "status",
      dataset: { test: "vt-mastery", kind, rank: String(!!levelUp) },
    }, pair ? [notice, pair].map(n => el("div.vt-gain-pair", masteryRow(n))) : masteryRow(notice));
    let chime = !!levelUp;
    card.addEventListener("animationend", (event) => {
      if (event.target !== card || !card.isConnected) return;
      if (event.animationName === "vt-affinity-in" && chime) {
        chime = false;
        SE.twinkle();
      }
      if (event.animationName === "vt-affinity-out") {
        card.remove();
        onEnd?.();
      }
    });
    host.append(card);
    return card;
  }
  const row = heartMeter(notice, compact);
  const portrait = el("span.vt-affinity-face", { "aria-hidden": "true" }, [
    face ? el("img", { src: face, alt: "", draggable: "false", onerror(e) { e.target.replaceWith([...name][0]); } }) : [...name][0],
  ]);
  const message = caption(notice);
  const special = kind === "relationship" || (kind === "affinity" && levelUp && level === notice.hearts.to.length);
  // LIMEの短い通知は会話の幅に合わせ、段階が上がった場合は本編に戻ってから大きく出す。
  const card = el("div.vt-affinity-card", {
    role: "status", class: compact ? "compact" : special ? "vt-ink-card special" : "vt-ink-card",
    "aria-label": `${name} ${message}${kind === "affinity" && !levelUp ? ` 好感度 ♥${level}` : ""}`,
    dataset: { test: compact ? "vt-lime-affinity" : "vt-affinity", kind, rank: String(!!levelUp),
      ...(kind === "bond" ? { light: delta >= 3 ? "wide" : "small" } : {}) },
  }, compact ? [
    portrait,
    el("div.vt-affinity-copy", [
      el("strong", { text: name }),
      el("span.vt-affinity-caption", { text: message }),
    ]),
    row,
  ] : [meterBand({
    art: portrait, title: affinityTitle(notice), name, meter: row,
    label: kind === "affinity" && levelUp ? `好感度 ♥${level}` : message,
  })]);
  let chime = bell;
  const ring = () => {
    if (!chime) return;
    chime = false;
    if (levelUp) SE.affinityUp();
    else SE.affinity();
  };
  card.addEventListener("animationend", (event) => {
    if (!card.isConnected) return;
    if (event.animationName === (compact ? "vt-affinity-in" : "vt-ink-enter")) ring();
    if (event.target === card && event.animationName === (compact ? "vt-affinity-out" : "vt-ink-end")) {
      card.remove();
      onEnd?.();
    }
  });
  host.append(card);
  if (!compact && reducedMotion()) ring(); // 動きを減らす場合は帯の入場がない。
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
        if (typeof key === "symbol") {
          card = playRewardCard(host, notice, { onEnd: () => { card = null; wake(); } });
        } else {
          // 混ぜた味の小さな伸びは一枚に二つ。段上がりは専用の帯で一枚ずつ見せる。
          const [nextKey, next] = waiting.entries().next().value || [];
          const pair = typeof nextKey !== "symbol" && notice.kind === "mastery" && !notice.levelUp
            && next?.kind === "mastery" && !next.levelUp ? next : null;
          if (pair) waiting.delete(nextKey);
          card = playAffinityCard(host, notice, { pair, onEnd: () => { card = null; wake(); } });
        }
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
