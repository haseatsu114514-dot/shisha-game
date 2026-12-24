// 本編の相性がよい器＋熱管理器を一式で選ぶ。配合の量と炭の数は全員共通。
import { DB, bgUrl } from "../core/data.js";
import { el } from "../core/util.js";
import { imgFileUrl } from "../core/img-file.js";
import { mountedBowlArt } from "../craft/art.js";
import { EQUIPMENT_STYLES } from "../craft/equipment-style.js";

const kits = ["silicone_bowl", "hagal_80beat", "suyaki_hagal"]
  .map(id => EQUIPMENT_STYLES.find(style => style.bowl === id));
const tips = {
  silicone_bowl: "熱がゆっくり入る。\n初めてならこれ！",
  hagal_80beat: "温まったら、\nなかなか冷めない。",
  suyaki_hagal: "ひと吸いで\n温度が上がりやすい。",
};

let last = 0;
export function chooseEquipment(rival, first, sound) {
  const root = document.getElementById("versus");
  let index = first ? 0 : last;
  const items = kits.map(({ bowl, hms, name }, i) => el("button.sv-kit", {
    type: "button", dataset: { bowl }, onclick: () => select(i),
  }, [
    el("span.sv-kit-art", [mountedBowlArt({ equip: { bowl, hms } }, 53)]),
    el("span.sv-kit-name", [
      el("b", name),
      el("span", DB.equipById[bowl].name),
      el("span", DB.equipById[hms].name),
    ]),
  ]));
  const line = el("p", { "aria-live": "polite" });
  function select(i) {
    if (i !== index) sound("cursor");
    index = i;
    items.forEach((button, slot) => button.setAttribute("aria-pressed", String(slot === index)));
    line.textContent = tips[kits[index].bowl];
  }
  select(index);
  return new Promise(resolve => {
    const go = el("button.sv-go", { type: "button", text: "この機材で水入れへ", onclick: () => {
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
        if (event.key === "ArrowUp" || event.key === "ArrowDown") {
          event.preventDefault();
          select((index + (event.key === "ArrowDown" ? 1 : -1) + kits.length) % kits.length);
          go.focus({ preventScroll: true });
        }
      },
    }, [
      el("header", [el("small", "GEAR SELECT"), el("h1", "機材を選べ")]),
      el("div.sv-kits", { role: "group", "aria-label": "器と熱管理器" }, items),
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
