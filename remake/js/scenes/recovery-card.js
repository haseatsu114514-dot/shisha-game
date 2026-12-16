// 復旧カードはセーブを開く鍵。ゲームのURLや写真のファイル名に鍵を入れない。
import { el } from "../core/util.js";
import { encode } from "../../vendor/qr/uqr.js";

const PREFIX = "SUIEN1:";
const valid = value => typeof value === "string" && /^[a-f0-9]{32}$/i.test(value);
const button = (label, onclick, primary = false) => el("button", {
  type: "button", text: label, onclick, class: primary ? "rc-primary" : "",
});

let styles;
function loadStyles() {
  if (!styles) {
    styles = new Promise((resolve, reject) => {
      const href = new URL("../../css/recovery-card.css", import.meta.url).href;
      const link = el("link", { rel: "stylesheet", href, onload: resolve, onerror: () => {
        link.remove();
        styles = null;
        reject(new Error("recovery-card-style"));
      } });
      document.head.append(link);
    });
  }
  return styles;
}

// 縦画面のシートへの複製を通さず、写真選択とQRの描画を同じ要素で行う。
async function promptCard(title, cancelValue, contents) {
  await loadStyles();
  const dialog = el("dialog.recovery-card", { "aria-label": title, lang: "ja" });
  let result = cancelValue;
  function finish(value) {
    if (!dialog.open) return;
    result = value;
    dialog.close();
  }
  dialog.append(
    el("p.rc-brand", "水煙前線"),
    el("h2", { tabindex: "-1", autofocus: true, text: title }),
    ...contents(finish),
    button("キャンセル", () => finish(cancelValue)),
  );
  dialog.addEventListener("keydown", event => event.stopPropagation());
  document.body.append(dialog);
  try {
    dialog.showModal();
    await new Promise(resolve => dialog.addEventListener("close", resolve, { once: true }));
    return result;
  } finally {
    dialog.remove();
  }
}

export function offerRecoveryCard() {
  return promptCard("セーブデータを守ろう", false, finish => [
    el("p", "X の中では、セーブが消えることがあります。復旧カードを1枚撮影して、続きから遊べるようにしますか？"),
    el("p", "作成すると、セーブするたびに進行をサーバーに保存します。あとでタイトルからも作れます。"),
    el("p.rc-warning", "カードは他の人に見せないでください。"),
    button("復旧カードを作る", () => finish(true), true),
  ]);
}

function drawCode(secret) {
  const { size, data } = encode(PREFIX + secret, { ecc: "Q", border: 4 });
  const canvas = el("canvas", { width: size * 8, height: size * 8, role: "img", "aria-label": "復旧用のQRコード" });
  const ctx = canvas.getContext("2d");
  ctx.scale(8, 8);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#130e20";
  data.forEach((row, y) => row.forEach((dark, x) => {
    if (dark) ctx.fillRect(x, y, 1, 1);
  }));
  return canvas;
}

/** 確認ボタンを押したときだけ true。スクリーンショットの撮影自体はWebから検知できない。 */
export async function showRecoveryCard(secret) {
  if (!valid(secret)) throw new Error("invalid-recovery-key");
  const code = secret.toUpperCase();
  const date = new Date().toLocaleString("ja-JP", { dateStyle: "short", timeStyle: "short" });
  return promptCard("復旧カード", false, finish => [
    el("p", ["この画面をスクリーンショットで保存。", el("br"), "セーブを戻すときに使います。"]),
    el("div.rc-ticket", [
      drawCode(code),
      el("code", code.match(/.{4}/g).join(" ")),
      el("small", date + " 作成"),
    ]),
    el("p.rc-warning", ["見た人もセーブを開けます。", el("br"), "人に送らず、SNSにも載せないでね。"]),
    button("スクリーンショットを撮った", () => finish(true), true),
  ]);
}

// 端末で選んだ画像はこの関数の中だけで扱う。スマホの高解像度画像を縮小してから読み取る。
async function readPhoto(file) {
  if (file.size > 24 * 1024 * 1024 || file.type === "image/svg+xml") return null;
  const { default: decode } = await import("../../vendor/qr/jsqr.js");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 1280 / Math.max(image.naturalWidth, image.naturalHeight));
    const width = Math.round(image.naturalWidth * scale);
    const height = Math.round(image.naturalHeight * scale);
    const ctx = el("canvas", { width, height }).getContext("2d");
    ctx.drawImage(image, 0, 0, width, height);
    const pixels = ctx.getImageData(0, 0, width, height);
    const text = decode(pixels.data, width, height, { inversionAttempts: "dontInvert" })?.data;
    if (!text?.startsWith(PREFIX)) return null;
    const key = text.slice(PREFIX.length);
    return valid(key) ? key.toLowerCase() : null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function pickRecoveryCard() {
  return promptCard("復旧カードを読み込む", null, finish => {
    const status = el("p.rc-warning", { role: "status" });
    const input = el("textarea", {
      rows: 2, spellcheck: "false", autocomplete: "off", autocorrect: "off",
      autocapitalize: "characters", "aria-label": "復旧カードの32文字",
    });
    const manual = button("入力した文字で確認", () => {
      const key = input.value.normalize("NFKC").replace(/[\s-]/g, "").replace(/^SUIEN1:/i, "");
      if (valid(key)) return finish(key.toLowerCase());
      status.textContent = "カードにある32文字（0〜9、A〜F）を確認してください。";
      input.focus();
    });
    const file = el("input", { type: "file", accept: "image/*", hidden: true });
    const choose = button("写真から読み込む", () => file.click(), true);
    file.addEventListener("change", async () => {
      const photo = file.files[0];
      if (!photo) return;
      file.value = "";
      choose.disabled = manual.disabled = true;
      status.textContent = "写真を確認しています…";
      const key = await readPhoto(photo).catch(() => null);
      if (key) return finish(key);
      choose.disabled = manual.disabled = false;
      status.textContent = "QRコードが読めません。別の写真を選ぶか、下に32文字を入力してください。";
    });
    return [
      el("p", "自分の復旧カードのスクリーンショットを選んでください。写真は端末の中だけで読み取ります。"),
      file, choose, status,
      el("label", ["または、カードの32文字を入力", input]),
      manual,
    ];
  });
}
