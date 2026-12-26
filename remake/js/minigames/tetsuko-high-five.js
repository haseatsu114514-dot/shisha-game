import { poseUrl } from "./tetsuko-art.js";
import { TETSUKO_VOICE_LEVEL } from "./tetsuko-voice.js";

// シールがそろった日の、おまけのふれあい。時間制限も、回数やごきげんの消費もない。
export function highFive({ el, session, reduced, SE, close, onComplete }) {
  let round = 0, count = 0;
  const stamps = Array.from({ length: 3 }, () => el("i"));
  const title = el("h3", "てつことハイタッチ");
  const message = el("p.tt-five-line", { role: "status", "aria-live": "polite" });
  const cat = el("img.tt-five-cat", { src: poseUrl("reach"), alt: "", draggable: "false" });
  const cheer = el("img.tt-five-cat", { src: poseUrl("mew"), alt: "", draggable: "false" });
  const button = (id, label, click) => el("button.tt-five-" + id, {
    type: "button", dataset: { test: "tetsuko-five-" + id }, onclick: click, text: label,
  });
  const paw = button("paw", "", touch);
  const replay = button("replay", "もう一度", () => {
    SE.click?.();
    round++;
    count = 0;
    render();
    paw.focus({ preventScroll: true });
  });
  const leave = button("close", "戻る", close);
  const scene = el("div.tt-five-scene", [
    el("div.tt-five-stamps", { "aria-hidden": "true" }, stamps), cat, cheer, paw,
  ]);
  const card = el("section.tt-five-card", {
    "aria-label": title.textContent, dataset: { test: "tetsuko-five", reduced: String(reduced) },
  }, [title, scene, message, el("div.tt-five-controls", [replay, leave])]);

  function render() {
    const finished = count === 3;
    const left = (count + round) % 2 === 1;
    card.dataset.count = String(count);
    card.dataset.side = left ? "left" : "right";
    stamps.forEach((stamp, i) => stamp.classList.toggle("filled", i < count));
    cat.hidden = paw.hidden = finished;
    cheer.hidden = replay.hidden = !finished;
    leave.textContent = finished ? "おしまい" : "戻る";
    if (!finished) paw.setAttribute("aria-label", `${count + 1}回目。${left ? "左" : "右"}の肉球にタッチ`);
    const thoughts = ["（この手だ。俺の好きなやつ）", "（きみの肉球、あったかいな）", "（次は俺から、な）"];
    const endings = ["ひときわ高い声で、にゃっ！", "てつこが、もう一回と鳴いた。", "手のひらに、肉球のぬくもり。"];
    const line = (session.day + round) % 3;
    message.textContent = finished
      ? (session.bondLevel >= TETSUKO_VOICE_LEVEL ? thoughts : endings)[line]
      : ["上げた前足にタッチしよう。", "ぽんっ！　今度は反対の手。", "あと一回。せーの……"][count];
    title.textContent = finished ? "息ぴったり！" : "てつことハイタッチ";
  }

  function touch() {
    if (count >= 3) return;
    const x = paw.offsetLeft, y = paw.offsetTop;
    count++;
    render();
    const finish = count === 3;
    (finish ? SE.twinkle : count === 1 ? SE.pon : SE.good)?.();
    if (finish) {
      onComplete();
      leave.focus({ preventScroll: true });
    }
    if (reduced) return;
    const stamp = stamps[count - 1];
    stamp.animate([{ scale: "1.6", rotate: "-18deg" }, { scale: "1" }], { duration: 290, easing: "ease-out" });
    (finish ? cheer : cat).animate([{ translate: "0 4%" }, { translate: "0 -1%" }, { translate: "0" }], 270);
    // 当たった場所から星が散る。最後だけ、てつこを囲んでハートが弾ける。
    const total = finish ? 12 : 6;
    for (let i = 0; i < total; i++) {
      const angle = Math.PI * 2 * i / total;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const bit = el("i.tt-five-bit", { "aria-hidden": "true", style: {
        left: finish ? (50 + dx * 35) + "%" : x + "px",
        top: finish ? (53 + dy * 32) + "%" : y + "px",
      } });
      scene.append(bit);
      bit.animate([{ transform: "scale(.3)" }, { opacity: 1, offset: .6 },
        { transform: `translate(${dx * 175}%, ${(dy - .6) * 175}%) rotate(18deg)`, opacity: 0 }],
        { duration: finish ? 1050 : 530, easing: "ease-out" }).onfinish = () => bit.remove();
    }
  }
  render();
  return card;
}
