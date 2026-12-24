// 場所への移動を覆ったところで、その店の採用ロゴを短く見せる。
// 地図へ寄る移動（transition-moves.js の zoom・bareLogo）では、ふくらんで消えながら店内へ抜ける。縦では専用の演出の舞台で看板を見せる。
import { el, sleep } from "./util.js";
import { move } from "./transition-kit.js";
import { hasStoreLogo, storeLogo } from "./store-logos.js";
import { SE } from "./audio.js";
import { mountMotion } from "./motion-frame.js";
import { portraitOnly } from "./portrait-mode.js";
import { renderObject, motionOK } from "./atelier.js";

const signs = {
  tonari: "sign-tonari", adam: "sign-eden", minto: "sign-minto",
  ch2_ageha: "sign-ageha", ch2_kumicho: "sign-kanzaki", ch2_rei: "sign-kuraudo",
};

/** 大きなロゴ。縦の地図から入ってまだ届いていない時は、地図に出ていた小さい看板の絵でつなぐ（#6012）。 */
function arrivalLogo(id) {
  const box = { width: 360, height: 208 };
  const full = storeLogo(id, box), image = full.firstElementChild;
  if (!portraitOnly() || image.complete) return full;
  const sign = storeLogo(id, { ...box, mapPin: true });
  image.decode().then(() => sign.replaceWith(full), () => {});
  return sign;
}

export function withStoreArrival(host, curtain, opts, { fast = false, reduced = false } = {}) {
  const logoId = opts?.logoId || opts?.spotId;
  if (opts?.anonymous || !hasStoreLogo(logoId)) return curtain; // 名前を伏せた行き先ではロゴで明かさない
  const bare = !!curtain.bareLogo && !fast && !reduced;
  // 匿名の移動は上で除外済み。移動中に看板を読み、台紙の下に地図と同じロゴを残す。
  const sign = !fast && !reduced && portraitOnly() && Object.hasOwn(signs, logoId) && motionOK()
    ? renderObject(signs[logoId]) : null;
  let node = null, card = null, aura = null, shownAt = 0, released = false;
  const covered = curtain.covered.then(() => {
    card = el("div.store-arrival-card", [
      sign, arrivalLogo(logoId),
    ]);
    node = el(bare ? "div.store-arrival.bare" : "div.store-arrival", {
      "aria-hidden": "true", dataset: { test: "store-arrival", store: opts.spotId },
    }, [card]);
    const { frame } = mountMotion(node, { host, portrait: true });
    if (bare && frame.portrait) {
      aura = el("i.store-arrival-aura", { "aria-hidden": "true" });
      node.prepend(aura);
    }
    if (!fast) SE.door?.(); // 店のロゴが出るのに合わせて扉の音（早送り中は鳴らさない）
    shownAt = performance.now();
    if (bare) {
      if (frame.portrait) {
        move(node, [{ opacity: 0 }, { opacity: 1 }], 200, { easing: "ease-out" });
        if (aura) move(aura, [{ opacity: 0, transform: "scale(.55)" }, { opacity: 1, transform: "scale(1.06)" }], 380, { easing: "cubic-bezier(.16,1,.3,1)" });
        move(card, [
          { opacity: 0, transform: "translateY(22px) scale(.76)" },
          { opacity: 1, transform: "translateY(-3px) scale(1.03)", offset: 0.7 },
          { opacity: 1, transform: "none" },
        ], 320, { easing: "cubic-bezier(.16,1,.3,1)" });
      } else {
        move(node, [
          { opacity: 0, transform: "scale(.86)" },
          { opacity: 1, transform: "scale(1.02)", offset: 0.72 },
          { opacity: 1, transform: "none" },
        ], 260, { easing: "cubic-bezier(.16,1,.3,1)" });
      }
    } else if (!fast && !reduced) {
      move(node, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], 160, { easing: "ease-out" });
    }
  });
  // 煙のにじみ（transitions.js smokeCurtain）と地図へ寄る移動は、前の背景を受け取る dissolve() も中継する
  return { covered, ...(curtain.dissolve ? { dissolve: (nodes) => curtain.dissolve(nodes) } : {}), async release() {
    if (released) return;
    released = true;
    try {
      await covered;
      await sleep(Math.max(0, 700 - (performance.now() - shownAt))); // ロゴの保持時間はスキップ（早送り）でも縮めない（#4825）
      if (bare) {
        // ロゴがふくらんで消えるのと同時に、光が引いて店内が見えはじめる
        const portrait = node.classList.contains("mo-portrait");
        const scale = portrait ? 1.14 : 1.18;
        const exit = portrait && card
          ? Promise.all([
            move(card, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: `scale(${scale})` }], 300, { easing: "ease-in" }),
            move(node, [{ opacity: 1 }, { opacity: 0 }], 320, { easing: "ease-in" }),
          ])
          : move(node, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: `scale(${scale})` }], 300, { easing: "ease-in" });
        await Promise.all([exit, curtain.release()]);
        return;
      }
      if (!fast && !reduced) await move(node, [{ opacity: 1 }, { opacity: 0 }], 130, { easing: "ease-in" });
      node.remove();
      await curtain.release();
    } finally { node?.remove(); }
  } };
}
