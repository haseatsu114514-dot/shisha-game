// 縦の舞台で好感度と同じ空き帯に出す。保存済みの獲得結果だけを受け取る。
import { el } from "../../core/util.js";
import { SE } from "../../core/audio.js";
import { levelTrial } from "../../core/growth-mode.js";
import { basicAtLevel, skillsAtLevel } from "../../core/level-skills.js";
import { bump, calmFx, flyHidane, hidaneIcon, igniteOn, reducedMotion } from "../../daily/growth-fx.js";

// 経験値をまとめて受け取った時は、途中のレベルで覚えた技も拾う。
function levelSkills(notice) {
  const names = [];
  for (let level = notice.from + 1; level <= notice.to; level++) {
    for (const skill of skillsAtLevel(level)) names.push(skill.name);
  }
  const list = names.join("・");
  const text = list ? `「${list}」を習得` : basicAtLevel(notice.to)?.short || "";
  const learned = list.length > 15 ? `${names[0]} ほか${names.length - 1}件` : list;
  const summary = learned
    ? el("small.vt-skill-name", [el("span", { text: "スキル習得" }), el("b", { text: learned })])
    : text ? el("small", { text }) : null;
  return { ...notice, fires: [], capped: false, text, summary };
}

function levelArt({ from, to, milestone, fires, capped, summary }) {
  const title = el("strong.vt-ink-title", [..."LEVEL UP!!"].map((letter, i) =>
    el("i", { text: letter === " " ? "\u00a0" : letter, style: { "--i": i } })));
  const rewards = fires.map(({ kind, n }, i) =>
    el("span.vt-fire-count", { dataset: { kind }, style: { "--i": i } }, [hidaneIcon(kind), `×${n}`]));
  return [
    milestone ? el("i.vt-eye-cut") : null,
    el("div.vt-level-copy", [
      title,
      el("div.vt-level-count", [
        el("small", { text: `Lv.${from}` }), el("span", { text: "→" }),
        el("b.vt-new-level", { text: `Lv.${to}` }),
      ]),
    ]),
    el("div.vt-fire-reward", [
      milestone && fires.length ? el("strong", { text: "SPECIAL BONUS" }) : null,
      ...rewards,
      summary,
      !fires.length && capped ? el("small", { text: "火種は受け取り済み" }) : null,
    ]),
  ];
}

// 熟練度と好感度は同じ切り抜き。左は箱か顔、右は星かハートを置く。
export function meterBand({ art, title, name, label, meter }) {
  return el("div.vt-ink-band", { "aria-hidden": "true" }, [
    el("div.vt-ink-icon", [art]),
    el("div.vt-ink-copy", [
      el("strong.vt-ink-title", { text: title }),
      el("b.vt-ink-name", { text: name }),
    ]),
    el("div.vt-ink-meter", [
      el("strong.vt-points", { text: label }),
      meter,
    ]),
  ]);
}

function masteryBand({ name, level, before, total, delta, packageArt }) {
  const stars = Array.from({ length: total }, (_, i) =>
    el("i", { text: i < level ? "★" : "☆", class: i < level ? i < before ? "lit" : "lit new" : "",
      style: { "--i": i } }));
  return meterBand({
    art: packageArt(), name, title: level === total ? "FLAVOR MASTER!!" : "MASTERY UP!!",
    label: delta > 0 ? `熟練度 +${delta}` : "熟練度アップ", meter: el("span.vt-ink-stars", stars),
  });
}

// 同じ一杯に複数色が含まれる時は全色を先に1粒ずつ飛ばす。上限は8粒。
function flyToMenu(card, fires) {
  const menu = document.querySelector('.vt-shell:not([hidden]) .vt-chip[data-id="menu"]');
  if (!menu || reducedMotion() || !menu.getClientRects().length) return;
  const trail = el("div.vt-fire-trail", { "aria-hidden": "true" });
  card.append(trail);
  let index = 0;
  const remaining = fires.map(fire => fire.n);
  while (index < 8 && remaining.some(n => n > 0)) {
    for (const [i, { kind }] of fires.entries()) {
      if (remaining[i] <= 0 || index >= 8) continue;
      remaining[i]--;
      const source = card.querySelector(`[data-kind="${kind}"] .hidane-icon`);
      void flyHidane(trail, source, menu.querySelector(".fire") || menu, { kind, delay: index++ * 70, duration: 530 })
        .then(() => {
          if (card.isConnected && menu.isConnected && !card.closest("[data-paused]")) bump(menu.querySelector(".fire") || menu);
        });
    }
  }
}

export function playRewardCard(host, notice, { onEnd }) {
  const level = notice.kind === "level";
  if (level && levelTrial()) notice = levelSkills(notice);
  const special = level ? notice.milestone : notice.level === notice.total;
  const label = level
    ? `レベルアップ Lv.${notice.from} → Lv.${notice.to} ${notice.text || (notice.capped ? "火種は受け取り済み" : "")}`
    : `${notice.name} 熟練度アップ ${notice.delta > 0 ? "+" + notice.delta : ""} 星${notice.level} / ${notice.total}${special ? " 最大" : ""}`;
  const card = el("div.vt-reward.vt-ink-card", {
    class: special ? "special" : "", role: "status", "aria-label": label,
    dataset: { test: `vt-${notice.kind}-reward`, kind: notice.kind },
  }, [level ? el("div.vt-ink-band", { "aria-hidden": "true" }, levelArt(notice)) : masteryBand(notice)]);
  // 数字か最初の新しい星が出た時に一度だけ鳴らす。覆いの裏で音だけを先に進めない。
  let sounded = false;
  const sound = () => {
    if (sounded || !card.isConnected) return;
    sounded = true;
    if (level) SE.levelUp(special);
    else if (special) SE.jingle();
    else SE.perfect();
  };
  card.addEventListener("animationstart", event => {
    if (event.animationName === "vt-ink-land") sound();
  });
  card.addEventListener("animationend", event => {
    if (!card.isConnected) return;
    if (event.animationName === "vt-ink-land" && !calmFx() && (level || !event.target.nextElementSibling?.classList.contains("new"))) {
      igniteOn(card, event.target, { color: "#ffbb45", big: special });
    }
    if (event.animationName === "vt-fire-launch" && level && notice.fires.length) flyToMenu(card, notice.fires);
    if (event.target === card && event.animationName === "vt-ink-end") {
      card.remove();
      onEnd();
    }
  });
  host.append(card);
  if (reducedMotion()) sound();
  return card;
}
