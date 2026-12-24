// 侠煙堂の裏。地図とアワードから同じ取引を開き、合言葉はこの場限りで扱う。
import { el } from "../../core/util.js";
import { imgFileUrl } from "../../core/img-file.js";
import { CH2_CITY_NAME } from "../../core/city-locations.js";
import { STORE_LOGOS } from "../../core/store-logos.js";
import { SE } from "../../core/audio.js";
import { state } from "../../core/state.js";
import { checkGiftCode, redeemGiftCode, hasVersusGift } from "../../core/gift-code.js";
import { VS_RIG_SKINS, VS_RAMUNE } from "../../core/versus-gift.js";
import { RAMUNE } from "../../core/ramune.js";
import { rigPreview } from "./rig-preview.js";

export const ALLEY_LOCATION = STORE_LOGOS.ch2_kumicho.name + "の裏";

function parcelContents() {
  const { name, image } = RAMUNE[VS_RAMUNE.id];
  return el("div.alley-goods", [
    el("strong", `水煙VS特典　台スキン「${VS_RIG_SKINS[0].name}」`),
    ...VS_RIG_SKINS.map(rig => el("div.alley-rig", { dataset: { finish: rig.finish } }, [
      el("b", rig.finish), el("i", { html: rigPreview(rig, null) }),
    ])),
    el("span", [el("img", { src: image, alt: "" }), name + " ×" + VS_RAMUNE.count]),
    el("small", "持ち物 → シーシャ用品で着せ替えできます"),
  ]);
}

export function openBackAlley(available, onReceived) {
  const owner = state;
  if (!owner || !available() || document.querySelector(".vt-back-alley[open]")) return;
  const line = el("p#alley-line", { role: "status" });
  const back = el("button", { type: "button", text: "立ち去る", onclick: () => dialog.close() });
  const action = el("button.alley-action", { type: "button", text: "耳打ちする", disabled: true });
  const input = el("input", {
    type: "text", "aria-label": "合言葉", placeholder: "合言葉を入力", "aria-describedby": "alley-line",
    autocomplete: "off", spellcheck: "false", enterkeyhint: "done",
  });
  const controls = el("div.alley-controls", [back, action]);
  const dialogue = el("div.alley-talk", [
    el("h2", { tabindex: "-1", autofocus: true, text: "フードの男" }), line, input, controls,
  ]);
  const dialog = el("dialog.vt-back-alley", {
    "aria-label": ALLEY_LOCATION, dataset: { test: "back-alley" },
    onclose: () => { dialog.remove(); SE.cancel(); },
    // 地図の決定やアワードの閉じる操作にキーを渡さない。
    onkeydown: event => {
      event.stopPropagation();
      if (event.isComposing || event.keyCode === 229) return;
      if (event.key === "Enter" && (event.target === input || event.repeat)) {
        event.preventDefault();
        if (!event.repeat) action.click();
      }
    },
  }, [
    el("div.alley-art", [el("img", { alt: "", src: imgFileUrl("ui/back-alley-gift.webp") }),
      el("span", CH2_CITY_NAME + "　" + ALLEY_LOCATION)]),
    dialogue,
  ]);
  const greeting = "……声を落とせ。上に聞こえる。\n合言葉は？";
  line.textContent = greeting;
  input.addEventListener("input", () => {
    input.removeAttribute("aria-invalid");
    line.textContent = greeting;
    action.disabled = !input.value.trim();
  });
  function received(already) {
    dialog.dataset.step = "received";
    line.textContent = already ? "……その包みなら、もう渡したろ。" : "……いいか。俺とは会ってない。";
    input.remove();
    action.remove();
    back.textContent = already ? "戻る" : "包みをしまう";
    controls.before(parcelContents());
    if (dialog.open) back.focus({ preventScroll: true });
  }
  if (hasVersusGift(owner)) received(true);
  action.addEventListener("click", () => {
    if (!dialog.open || action.disabled || !action.isConnected) return;
    if (owner !== state || !available()) return dialog.close();
    if (dialog.dataset.step !== "offer") {
      const check = checkGiftCode(input.value);
      if (check.reason === "owned") return received(true);
      if (!check.ok) {
        line.textContent = "……そいつは違う。\n誰に聞いたんだ、そんなの。";
        input.setAttribute("aria-invalid", "true");
        input.focus();
        input.select();
        return;
      }
      dialog.dataset.step = "offer";
      input.hidden = true;
      line.textContent = "……あんたか。ほら、例のブツだ。\n表の通りじゃ開けるなよ。";
      action.textContent = "包みを受け取る";
      action.focus({ preventScroll: true });
      SE.card();
      return;
    }
    const result = redeemGiftCode(input.value);
    if (result.ok) {
      received(false);
      onReceived?.();
      SE.get?.();
    } else if (result.reason === "owned") {
      received(true);
    } else {
      line.textContent = result.reason === "conflict"
        ? "別のタブでセーブが更新されました。最新のセーブを読み込んでください。"
        : "保存できませんでした。空き容量や保存設定を確認して、もう一度お試しください。";
    }
  });
  // スマホのキーボードが表示領域だけを縮めたときも、入力欄と決定を一緒に見せる。
  const viewport = window.visualViewport;
  if (viewport) {
    const fit = () => {
      dialog.style.setProperty("--alley-height", viewport.height + "px");
      dialog.style.setProperty("--alley-top", viewport.offsetTop + "px");
    };
    fit();
    viewport.addEventListener("resize", fit);
    viewport.addEventListener("scroll", fit);
    dialog.addEventListener("close", () => {
      viewport.removeEventListener("resize", fit);
      viewport.removeEventListener("scroll", fit);
    });
  }
  document.body.append(dialog);
  dialog.showModal();
  SE.select();
}
