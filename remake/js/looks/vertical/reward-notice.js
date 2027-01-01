// 縦の舞台で好感度と同じ空き帯に出す。保存済みの獲得結果だけを受け取る。
import { el } from "../../core/util.js";
import { SE } from "../../core/audio.js";
import { imgFileUrl } from "../../core/img-file.js";
import { MAX_LEVEL } from "../../core/rules.js";
import { levelGrowth } from "../../core/growth-mode.js";
import { state } from "../../core/state.js";
import { levelRewards, REVIEW_EXP } from "../../core/level-skills.js";
import { bump, calmFx, flyHidane, hidaneIcon, igniteOn, reducedMotion } from "../../daily/growth-fx.js";

// 飛び級や連続した通知でも、途中のステータス上昇と習得を一緒に知らせる。
function levelReward(notice) {
  const { skills, stats, extras, reviews } = levelRewards(notice.from, notice.to, state?.growth);
  const labels = stats.map(s => s.label);
  const text = [...labels, ...reviews.map(s => `${s.name}を復習 経験値＋${REVIEW_EXP}`), ...skills.map(s => `「${s.name}」を習得${s.id === "K06" ? " " + s.short : ""}`), ...extras.map(e => e.short)].join(" ");
  const growth = `能力${stats.length}項目アップ`;
  const learned = skills.length === 1 ? skills[0].name : `スキル${skills.length}件習得`;
  const radius = stats.find(item => item.key === "breath");
  const wind = skills.find(item => item.id === "K06");
  let title, reward;
  if (notice.to === MAX_LEVEL && skills.length) {
    title = "奥義習得";
    reward = skills.at(-1).name;
  } else if (wind || (radius && skills.length)) {
    // 飛び級でも範囲・回数を件数だけにしない。読み上げには全件を残す。
    title = radius?.label ?? "返し風を習得";
    reward = wind ? "リフレッシュ＋1回" : learned;
  } else if (skills.length) {
    title = stats.length ? growth : "スキル習得";
    reward = learned;
  } else if (reviews.length) {
    title = "技を復習";
    reward = `経験値＋${reviews.length * REVIEW_EXP}`;
  } else if (labels.length === 2) {
    [title, reward] = labels;
  } else {
    title = "ステータスUP";
    reward = growth;
  }
  const summary = el("small.vt-skill-name", [el("span", { text: title }), el("b", { text: reward })]);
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

// 卓内のTRPG経験値と、星3などで得る本編のボーナスを区別する。
function minigamePoints({ name, xp }) {
  return (name?.startsWith("TRPG") ? "本編経験値" : "経験値") + " ＋" + xp;
}

function minigameBand(notice) {
  return meterBand({
    art: el("img.vt-exp-icon", { src: imgFileUrl("ui/awards/reward-exp-gold.webp"), alt: "" }),
    title: "BONUS!!", name: notice.name, label: minigamePoints(notice),
  });
}

function masteryBand({ name, level, before, total, delta, packageArt }) {
  const stars = Array.from({ length: total }, (_, i) =>
    el("i", { text: i < level ? "★" : "☆", class: i < level ? i < before ? "lit" : "lit new" : "",
      style: { "--i": i } }));
  return meterBand({
    art: packageArt(), name, title: level === total ? "FLAVOR MASTER!!" : "MASTERY UP!!",
    label: delta > 0 ? `熟練度 +${delta}pt` : "熟練度アップ", meter: el("span.vt-ink-stars", stars),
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
  if (level && levelGrowth()) notice = levelReward(notice);
  const minigame = notice.kind === "minigame";
  const special = level ? notice.milestone : !minigame && notice.level === notice.total;
  const label = level
    ? `レベルアップ Lv.${notice.from} → Lv.${notice.to} ${notice.text || (notice.capped ? "火種は受け取り済み" : "")}`
    : minigame ? `${notice.text}　${minigamePoints(notice)}`
    : `${notice.name} 熟練度アップ ${notice.delta > 0 ? "+" + notice.delta + "pt" : ""} 星${notice.level} / ${notice.total}${special ? " 最大" : ""}`;
  const card = el("div.vt-reward.vt-ink-card", {
    class: special ? "special" : "", role: "status", "aria-label": label,
    dataset: { test: `vt-${notice.kind}-reward`, kind: notice.kind },
  }, [level ? el("div.vt-ink-band", { "aria-hidden": "true" }, levelArt(notice)) : minigame ? minigameBand(notice) : masteryBand(notice)]);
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
