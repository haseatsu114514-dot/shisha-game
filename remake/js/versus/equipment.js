// 本編の相性がよいハガル＋熱管理器を一式で選ぶ。配合の量と炭の数は全員共通。
import { DB, bgUrl } from "../core/data.js";
import { el } from "../core/util.js";
import { imgFileUrl } from "../core/img-file.js";
import { makingArtwork } from "../core/making-art.js";
import { mountedBowlArtFile } from "../craft/art.js";
import { EQUIPMENT_STYLES } from "../craft/equipment-style.js";
import { openJudgesSheet } from "./judges.js";
import { judgesButton } from "./judges-button.js";

const kits = ["silicone_bowl", "hagal_80beat", "suyaki_hagal"]
  .map(id => EQUIPMENT_STYLES.find(style => style.bowl === id));
const tips = {
  silicone_bowl: "熱がゆっくり入る。\n初めてならこれ！",
  hagal_80beat: "温まったら、\nなかなか冷めない。",
  suyaki_hagal: "ひと吸いで\n温度が上がりやすい。",
};

// 組み上げた絵の余白を除いた範囲を、見本と選択ボタンの両方に収める。
function kitArt(equip) {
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
export function chooseEquipment(rival, first, sound, onPause) {
  const root = document.getElementById("versus");
  let index = first ? 0 : last;
  let sheet = null;
  const samples = kits.map(kit => el("div.sv-kit-show", [
    el("div.sv-kit-preview", [kitArt(kit)]),
    el("div.sv-kit-details", [
      el("b", kit.name),
      el("span", [el("small", "熱管理器"), DB.equipById[kit.hms].name]),
      el("span", [el("small", "ハガル"), DB.equipById[kit.bowl].name]),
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
    const peek = judgesButton(event => {
      sheet = openJudgesSheet(rival, {
        sound, onPause, pauseBench: false, trigger: peek, keyboard: event?.detail === 0,
      });
    });
    peek.classList.add("sv-gear-judges");
    peek.setAttribute("aria-label", "審査員の好みを見る");
    peek.setAttribute("aria-haspopup", "dialog");
    peek.dataset.test = "vs-gear-judges";
    const go = el("button.sv-go", { type: "button", text: "この機材で水入れへ", onclick: () => {
      sheet?.close();
      sound("confirm");
      const { bowl, hms } = kits[index];
      last = index;
      root.hidden = true;
      screen.remove();
      resolve({ bowl, hms });
    } });
    const screen = el("section.sv-gear", {
      style: { "--shop": 'url("' + new URL(bgUrl(rival.bg), document.baseURI) + '")' },
      onkeydown: event => {
        const next = event.key === "ArrowRight" || event.key === "ArrowDown";
        if (next || event.key === "ArrowLeft" || event.key === "ArrowUp") {
          event.preventDefault();
          select((index + (next ? 1 : -1) + kits.length) % kits.length);
          go.focus({ preventScroll: true });
        }
      },
    }, [
      el("header", [el("small", "GEAR SELECT"), el("h1", "機材を選べ"), peek]),
      el("div.sv-kit-stage", samples),
      el("div.sv-kits", { role: "group", "aria-label": "ハガルと熱管理器" }, items),
      el("div.sv-gear-tip", [
        el("img", { src: imgFileUrl("ui/face_icons/new/face_hajime.webp"), alt: "はじめ" }), line,
      ]),
      go,
    ]);
    root.replaceChildren(screen);
    root.hidden = false;
    go.focus({ preventScroll: true });
  });
}
