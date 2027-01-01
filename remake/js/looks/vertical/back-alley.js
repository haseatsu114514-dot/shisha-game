// 侠煙堂の裏。地図とアワードから同じ取引を開き、合言葉はこの場限りで扱う。
import { el } from "../../core/util.js";
import { imgFileUrl } from "../../core/img-file.js";
import { rewardMark } from "../../core/reward-marks.js";
import { CH2_CITY_NAME, CH2_SENTO_NAME } from "../../core/city-locations.js";
import { STORE_LOGOS } from "../../core/store-logos.js";
import { SE } from "../../core/audio.js";
import { state } from "../../core/state.js";
import {
  BATH_GIFT, ENTRY_GIFT, checkGiftCode, checkVersusGift, hasGift, receivedGiftCount, redeemGiftCode, redeemVersusGift,
} from "../../core/gift-code.js";
import { KUJI_TICKET_YEN } from "../../core/rules.js";
import { RAMUNE } from "../../core/ramune.js";
import { rigPreview } from "./rig-preview.js";

export const ALLEY_LOCATION = STORE_LOGOS.ch2_kumicho.name + "の裏";

function parcelContents({ label, reward: { skins, ramune, tickets } }) {
  const item = ramune && RAMUNE[ramune.id];
  return el("div.alley-goods", [
    el("strong", skins ? `${label}　台スキン「${skins[0].name}」` : label),
    ...(skins || []).map(rig => el("div.alley-rig", { dataset: { finish: rig.finish } }, [
      el("b", rig.finish), el("i", { html: rigPreview(rig, null) }),
    ])),
    item ? el("span", [el("img", { src: item.image, alt: "" }), item.name + " ×" + ramune.count]) : null,
    tickets ? el("span", [rewardMark("kuji"), "くじ券 ×" + tickets]) : null,
    el("small", skins ? "持ち物 → シーシャ用品で着せ替えできます"
      : tickets ? `どのくじにも使えます（1枚${KUJI_TICKET_YEN}円分）` : item.effect),
  ]);
}

// 聞かれたら本編の手がかりだけを教える。合言葉そのものは現地で見つける。
function hintLine(save) {
  if (!hasGift(save, ENTRY_GIFT)) return "……アワードの「エントリー完了」だ\n三日月のメモが挟まってる";
  if (!hasGift(save, BATH_GIFT)) {
    return save.flags._kumicho_sento_introduced
      ? `……${CH2_SENTO_NAME}の貼り紙 見たか？\n三日月が目印だ`
      : "侠煙堂の店主 竜二に湯処を教わりな\nそこに妙な貼り紙があるらしいぜ";
  }
  return "……たまに 催しの知らせに混じってる\n聞き逃すなよ";
}

export function openBackAlley(available, onReceived) {
  const owner = state;
  if (!owner || !available() || document.querySelector(".vt-back-alley[open]")) return;
  const line = el("p#alley-line", { role: "status" });
  const back = el("button", { type: "button", text: "立ち去る", onclick: () => dialog.close() });
  const action = el("button.alley-action", { type: "button", text: "耳打ちする", disabled: true });
  const versus = el("button.alley-versus", { type: "button", text: "水煙VS特典" });
  const input = el("input", {
    type: "text", "aria-label": "合言葉", placeholder: "合言葉を入力", "aria-describedby": "alley-line",
    autocomplete: "off", spellcheck: "false", enterkeyhint: "done",
  });
  const controls = el("div.alley-controls", [back, action]);
  const hint = el("button.alley-hint", {
    type: "button", text: "手がかりを聞く",
    onclick: () => { line.textContent = hintLine(owner); SE.select(); },
  });
  const dialogue = el("div.alley-talk", [
    el("div.alley-speaker", [el("h2", { tabindex: "-1", autofocus: true, text: "フードの男" }), hint]),
    line, versus, input, controls,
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
  let offer = null;
  function greeting() {
    if (!versus.hidden) return "……水煙VSの包み 預かってるぜ\nほかに合言葉はあるか？";
    return receivedGiftCount(owner) ? "……またあんたか\n今度の合言葉は？" : "……声を落とせ 上に聞こえる\n合言葉は？";
  }
  function ask() {
    offer = null;
    dialog.dataset.step = "ask";
    dialogue.querySelector(".alley-goods")?.remove();
    const result = checkVersusGift();
    versus.hidden = !result.ok && result.reason !== "full";
    line.textContent = greeting();
    hint.hidden = input.hidden = false;
    input.value = "";
    input.removeAttribute("aria-invalid");
    action.textContent = "耳打ちする";
    action.disabled = true;
    back.textContent = "立ち去る";
  }
  ask();
  input.addEventListener("input", () => {
    if (input.hasAttribute("aria-invalid")) line.textContent = greeting();
    input.removeAttribute("aria-invalid");
    action.disabled = !input.value.trim();
  });
  function received(gift, already) {
    dialog.dataset.step = "received";
    line.textContent = already ? "……その包みなら もう渡したろ" : "……いいか 俺とは会ってない";
    hint.hidden = input.hidden = versus.hidden = true;
    back.textContent = already ? "立ち去る" : "包みをしまう";
    action.textContent = "別の合言葉";
    controls.before(parcelContents(gift));
    back.focus({ preventScroll: true });
  }
  action.addEventListener("click", proceed);
  versus.addEventListener("click", proceed);
  function proceed({ currentTarget }) {
    if (!dialog.open || currentTarget.hidden || currentTarget.disabled) return;
    if (owner !== state || !available()) return dialog.close();
    if (dialog.dataset.step === "received") {
      ask();
      input.focus();
      return;
    }
    const fromClear = offer?.fromClear ?? (currentTarget === versus);
    const result = fromClear
      ? (offer ? redeemVersusGift() : checkVersusGift())
      : (offer ? redeemGiftCode(offer.gift.phrase) : checkGiftCode(input.value));
    if (result.reason === "owned") return received(result.gift, true);
    if (result.reason === "unavailable") {
      ask();
      line.textContent = "このブラウザで水煙VSのクリア記録を確認できません";
      back.focus();
      return;
    }
    if (result.reason === "invalid" || result.reason === "full") {
      if (offer) ask();
      line.textContent = result.reason === "invalid" ? "……そいつは違う\n誰に聞いたんだ そんなの"
        : result.gift.reward.tickets ? "……くじ券がいっぱいだ\n少し使ってから来な"
        : "……ラムネはもう持てないな\n少し減らしてから来な";
      if (fromClear) return back.focus();
      input.setAttribute("aria-invalid", "true");
      input.focus();
      input.select();
      return;
    }
    if (!result.ok) {
      line.textContent = result.reason === "conflict"
        ? "別のタブでセーブが更新されました 最新のセーブを読み込んでください"
        : "保存できませんでした 空き容量や保存設定を確認して もう一度お試しください";
      return;
    }
    if (!offer) {
      offer = { gift: result.gift, fromClear };
      dialog.dataset.step = "offer";
      hint.hidden = input.hidden = versus.hidden = true;
      if (fromClear) {
        const { skins, ramune } = offer.gift.reward;
        line.textContent = `……台の着せ替え「${skins[0].name}」白と黒だ\n${RAMUNE[ramune.id].name}も${ramune.count}つ 入れといたぜ`;
      } else line.textContent = "……あんたか ほら 例のブツだ\n表の通りじゃ開けるなよ";
      action.textContent = "包みを受け取る";
      action.disabled = false;
      action.focus({ preventScroll: true });
      SE.card();
      return;
    }
    received(offer.gift, false);
    onReceived?.();
    SE.get?.();
  }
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
