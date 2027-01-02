// 本編の相性がよいハガル＋熱管理器を一式で選ぶ。配合の量と炭の数は全員共通。
import { DB, bgUrl } from "../core/data.js";
import { imageReady } from "../core/ui.js";
import { el } from "../core/util.js";
import { duelFaceUrl } from "./duel-face.js";
import { opponentFace } from "./opponent.js";
import { imgFileUrl } from "../core/img-file.js";
import { makingArtwork } from "../core/making-art.js";
import { mountedBowlArtFile } from "../craft/art.js";
import { EQUIPMENT_STYLES } from "../craft/equipment-style.js";
import { warmBenchEntry } from "../craft/session.js";
import { judgesButton } from "./judges-button.js";
import { addActivityTutorial } from "../core/activity-tutorial.js";

const kits = ["silicone_bowl", "hagal_80beat", "suyaki_hagal"]
  .map(id => EQUIPMENT_STYLES.find(style => style.bowl === id));
const tips = {
  silicone_bowl: "熱がゆっくり入る\n初めてならこれ！",
  hagal_80beat: "温まったら\nなかなか冷めない",
  suyaki_hagal: "ひと吸いで\n温度が上がりやすい",
};

// 組み上げた絵の余白を除いた範囲を、見本と選択ボタンの両方に収める。
export function kitArt(equip) {
  const art = makingArtwork(mountedBowlArtFile({ equip }));
  if (!art) return null;
  const { url, box: [x, y, w, h], size: [width, height] } = art;
  return el("span.art", {
    "aria-hidden": "true",
    style: {
      "--ratio": w / h,
      backgroundImage: `url("${url}")`,
      backgroundSize: `${100 * width / w}% ${100 * height / h}%`,
      backgroundPosition: `${100 * x / (width - w)}% ${100 * y / (height - h)}%`,
    },
  });
}

let last = 0;
/** judges は、この一戦の審査員データ（judge-data.js）。 */
export function chooseEquipment(rival, first, sound, judges, player = null, roomEnded) {
  const root = document.getElementById("versus");
  let index = first ? 0 : last;
  const samples = kits.map(kit => el("div.sv-kit-show", [
    el("div.sv-kit-preview", [kitArt(kit)]),
    el("div.sv-kit-details", [
      el("b", kit.name),
      el("span", [el("small", "炭を置く熱管理器"), DB.equipById[kit.hms].name]),
      el("span", [el("small", "葉を詰めるハガル"), DB.equipById[kit.bowl].name]),
    ]),
  ]));
  const items = kits.map((kit, i) => el("button.sv-kit", {
    type: "button", dataset: { bowl: kit.bowl }, onclick: () => select(i),
    "aria-label": [kit.name, DB.equipById[kit.hms].name, DB.equipById[kit.bowl].name].join("、"),
  }, [
    el("span.sv-kit-art", [kitArt(kit)]),
    el("span.sv-kit-name", kit.name),
  ]));
  const line = el("p", { "aria-live": "polite" });
  function select(i) {
    if (i !== index) sound("cursor");
    index = i;
    samples.forEach((sample, slot) => { sample.hidden = slot !== index; });
    items.forEach((button, slot) => button.setAttribute("aria-pressed", String(slot === index)));
    line.textContent = tips[kits[index].bowl];
  }
  select(index);
  return new Promise(resolve => {
    const peek = judgesButton(judges.show);
    peek.dataset.test = "vs-gear-judges";
    let guide;
    const help = el("button.sv-gear-help", { type: "button", text: "?", "aria-label": "機材選びの説明", onclick() {
      // 作業台に入る前の画面。既読や初期選択を変えず、性能の説明は選んだ機材の吹き出しを使う。
      // 初戦はまだココタンを紹介していない。機材の吹き出しと同じく はじめが確認する。
      const self = first && !player;
      guide ??= addActivityTutorial(screen, {
        id: "vs-gear", auto: false, remember: false, signal: roomEnded,
        speaker: self ? "hajime" : "pakki", name: player?.name ?? (self ? "はじめ" : "ココタン"),
        face: player && duelFaceUrl(player.character),
        steps: [
          { target: ".sv-kits", text: "札を押して ハガルと熱管理器をセットで選びます", skippable: true, startLabel: "閉じる" },
          { target: ".sv-gear-tip", text: "熱の入り方を見比べて 選んだら「この機材で水入れへ」" },
        ],
        onClose: () => judges.onPause?.(false),
      });
      if (guide.open({ finishLabel: "閉じる", skipLabel: "" })) judges.onPause?.(true);
    } });
    const cancel = () => {
      if (guide?.showing) judges.onPause?.(false);
      guide?.destroy();
      screen.remove();
      resolve(null);
    };
    const back = !player && el("button.sv-story-back", { type: "button", text: "相手選択へ", onclick: () => {
      sound("cursor");
      cancel();
    } });
    const go = el("button.sv-go", { type: "button", text: "この機材で水入れへ", onclick: () => {
      guide?.destroy();
      roomEnded?.removeEventListener("abort", cancel);
      sound("confirm");
      const { bowl, hms } = kits[index];
      if (!player) last = index;
      root.hidden = true;
      screen.remove();
      resolve({ bowl, hms });
    } });
    const screen = el("section.sv-gear", {
      style: { "--shop": 'url("' + new URL(bgUrl(rival.bg), document.baseURI) + '")' },
      onkeydown: event => {
        if (back && event.key === "Escape" && !event.repeat && !guide?.showing) return back.click();
        const next = event.key === "ArrowRight" || event.key === "ArrowDown";
        if (next || event.key === "ArrowLeft" || event.key === "ArrowUp") {
          event.preventDefault();
          select((index + (next ? 1 : -1) + kits.length) % kits.length);
          go.focus({ preventScroll: true });
        }
      },
    }, [
      el("header", [
        back,
        player ? el("small.vd-gear-side", { dataset: { side: player.side } }, [
          el("b", (player.side + 1) + "P"), rival.shop,
        ]) : el("small", "GEAR SELECT"),
        el("h1", "機材を選べ"), peek,
      ]),
      el("div.sv-kit-stage", samples),
      el("div.sv-kits", { role: "group", "aria-label": "ハガルと熱管理器" }, items),
      el("div.sv-gear-tip", [
        el("img", { src: player ? duelFaceUrl(player.character) : imgFileUrl("ui/face_icons/new/face_hajime.webp"), alt: player?.name ?? "はじめ" }), line, help,
      ]),
      go,
    ]);
    if (roomEnded?.aborted) return cancel();
    roomEnded?.addEventListener("abort", cancel, { once: true });
    root.replaceChildren(screen);
    root.hidden = false;
    go.focus({ preventScroll: true });
    // 機材の見本を先に出し、選んでいる間に作業台と水入れの絵を読む。
    // 先読みが間に合わなくても、機材決定後の通常の入場処理が待つ。
    if (!player) {
      void imageReady(imgFileUrl("ui/served/water_pro.webp"), null, { keep: true });
      void imageReady(imgFileUrl("atelier/lamps/opal.webp"), null);
      void imageReady(opponentFace(rival.id), null);
      void imageReady(imgFileUrl("ui/face_icons/new/face_pakki.webp"), null);
    }
    void warmBenchEntry(first && !player ? "tutorial" : "practice", "water").catch(() => {});
  });
}
