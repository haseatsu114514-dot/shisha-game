import { el } from "./util.js";
import { LOADING_FLAVORS } from "./loading-flavors.js";

// ゲーム側の乱数・セーブ・漫画の読了記録を使わず、一巡するまで同じ箱を出さない。
let remaining = [], previous;
function pickFlavor(bootId) {
  if (!remaining.length) remaining = [...LOADING_FLAVORS];
  const choices = remaining.filter(item => item !== previous);
  const index = crypto.getRandomValues(new Uint32Array(1))[0] % choices.length;
  const item = LOADING_FLAVORS.find(item => item.id === bootId) || choices[index] || remaining[0];
  remaining = remaining.filter(candidate => candidate !== item);
  previous = item;
  return item;
}

// 会話と同じように名前の横線と一言目の色を替える。
const skies = {
  citrus: ["lemon", "pineapple", "orange", "mango", "banana", "honey", "passion_fruit", "grapefruit", "ginger"],
  leaf: ["mint", "kiwi", "lime", "cardamom", "melon", "basil", "pistachio", "mountain_mist", "peppermint_shake", "bombshell"],
  blossom: ["double_apple", "strawberry", "watermelon", "guava", "rose", "peach", "dragonfruit", "cotton_candy", "raspberry", "lychee", "afsahr_strawberry", "sakura", "red_gummy_bear"],
  frost: ["spring_water", "white_musk", "milk", "death_by_ice", "coconut", "jasmine", "white_gummy_bear"],
  dusk: ["cinnamon", "gum_cinnamon", "chocolate", "cola", "caramel", "popcorn", "hazelnut", "cappuccino", "coffee", "biscuit", "siga", "clove", "black_pepper", "black_tea", "absal_earlgrey"],
};

// 起動中の #boot と本編で同じ組版を使う。通信中も解説を読めるよう、画像の領域は先に確保する。
export function showFlavor(gate, bootId) {
  const item = pickFlavor(bootId);
  const card = gate.querySelector(".loading-card");
  card.dataset.flavor = item.id;
  gate.dataset.sky = Object.keys(skies).find(key => skies[key].includes(item.id)) || "violet";
  const image = el("img.loading-flavor-art", { alt: "", decoding: "async", fetchpriority: "high" });
  image.onerror = () => { image.hidden = true; };
  // 512px タイルの余白は箱・缶・袋ごとに違う。絵柄の中心と底をそろえ、正面から見せる。
  const [left, top, width, height] = item.box;
  const scale = Math.min(350 / width, 413 / height);
  const x = (256 - left - width / 2) * scale / 512;
  const y = .94 - (top + height) * scale / 512;
  image.style.transform = `translate(${100 * x}%, ${100 * y}%) scale(${scale})`;
  image.src = item.src;
  const number = String(LOADING_FLAVORS.indexOf(item) + 1).padStart(2, "0");
  card.replaceChildren(
    el("div.loading-flavor-display", [el("div.loading-flavor-pack", [image])]),
    el("div.loading-flavor-meta", [
      el("p.loading-flavor-maker", { text: item.maker }),
      el("div.loading-flavor-index", { "aria-label": `フレーバー No. ${number}` }, [
        el("span", { text: "FLAVOR" }), el("strong", { text: number }),
      ]),
    ]),
    el("h2.loading-flavor-name", { text: item.name }),
    el("div.loading-flavor-dialogue", [
      el("p.loading-flavor-lead", { text: item.lead }),
      el("p.loading-flavor-note", { text: item.note }),
    ]),
  );
}

export function setupFlavorGate(gate) {
  gate.classList.add("is-flavor");
  const gauge = gate.querySelector(".loading-gauge");
  // 火の粉の寿命はCSS側でずらす。ゲートを閉じると描画も終わる。
  const sparks = el("div.loading-sparks", Array.from({ length: 6 }, () => el("i")));
  gauge.append(el("div.loading-tongs", { "aria-hidden": "true" }, [el("div.loading-coal"), sparks]));
  const fire = el("div.loading-fire");
  gauge.before(fire);
  fire.append(gate.querySelector(".loading-status"), gauge);
  gate.querySelector(".loading-proceed").after(el("p.loading-countdown", { "aria-hidden": "true" }));
}
