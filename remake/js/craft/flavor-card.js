// 大会の一台を、店で渡す紙のフレーバーカードの形にする（#4793）。
// 実物のカード（フレーバー名＋グラム数の手書き、DAY / made の欄、店ロゴと一言）に寄せ、
// はじめのサインとゲームロゴを入れる。データと配置は DOM・採点から独立させ、計測関数を差し込んで試験する。
const number = new Intl.NumberFormat("ja-JP", { maximumFractionDigits: 2 });
const PRINT_FONT = '"Suien Gothic", "Noto Sans JP", sans-serif';
// 端末に丸い・手書きの書体があればそれを使い、無ければ本編のゴシックに揺らぎを付けて手書きに見せる。
const HAND_FONT = '"Klee One", "Yomogi", "Zen Kurenaido", "Hiragino Maru Gothic ProN", "Suien Gothic", "Noto Sans JP", sans-serif';
const SIGN_FONT = '"Snell Roundhand", "Segoe Script", "Brush Script MT", "Suien Name", cursive';
const WEEKDAYS = "日月火水木金土";

export const FLAVOR_CARD_MAKER = "はじめ";
export const FLAVOR_CARD_SIGN = "Hajime";
export const FLAVOR_CARD_NOTE = ["今日のMIX、また作ります。", "#水煙前線"];
// 紙の色・インク・欄の文字色。本編の配色（夜の店）と、実物に近い白い紙・クラフト紙の3種。
export const FLAVOR_CARD_TEMPLATES = Object.freeze([
// plate はロゴ（銀色の題字）の下に敷く札。明るい紙の上でも題字が沈まないようにする。
  { id: "paper", label: "白い紙", table: "#3b2b20", card: "#f6f1e4", ink: "#1c1f2a", accent: "#3a7cc2", rule: "#2b2b2b", edge: "#d9cfb8", plate: "#1d2230" },
  { id: "kraft", label: "クラフト紙", table: "#1f2a2e", card: "#c9a77c", ink: "#2a1b10", accent: "#7b3a1a", rule: "#4f3824", edge: "#a88457", plate: "#2a1b10" },
  { id: "night", label: "夜の店", table: "#090d14", card: "#18202d", ink: "#f2e7d0", accent: "#e3bd6e", rule: "#c9a866", edge: "#3a4558", plate: "" },
]);

export const flavorCardTemplate = id => FLAVOR_CARD_TEMPLATES.find(template => template.id === id) || FLAVOR_CARD_TEMPLATES[0];

/** 「12/4(金)」。実物のカードと同じく、作った日（端末の日付）を書く。 */
export function flavorCardDay(date = new Date()) {
  return `${date.getMonth() + 1}/${date.getDate()}(${WEEKDAYS[date.getDay()]})`;
}

/** 銘柄名の先頭（メーカー名）を小さい欄へ分ける。「アルファーヘブン ダーク アールグレイ」→ 銘柄「アルファーヘブン」＋名前「ダーク アールグレイ」。 */
export function splitFlavorName(name) {
  const text = String(name || "").trim();
  const at = text.indexOf(" ");
  return at > 0 ? { brand: text.slice(0, at), name: text.slice(at + 1).trim() } : { brand: "", name: text };
}

export function buildFlavorCardData({ mix = {}, flavors = {}, event = "", date = new Date(), maker = FLAVOR_CARD_MAKER } = {}) {
  const rows = Object.entries(mix || {}).filter(([, grams]) => Number.isFinite(grams) && grams > 0)
    .sort(([, a], [, b]) => b - a)
    .map(([id, grams]) => ({ ...splitFlavorName(flavors[id]?.name || id), grams: `${number.format(grams)}g` }));
  return { event: String(event || ""), day: flavorCardDay(date), made: maker, rows, sign: FLAVOR_CARD_SIGN, note: [...FLAVOR_CARD_NOTE] };
}

/** 決まった揺らぎ（同じ文字列なら毎回同じ字形）にするための小さな乱数。 */
export function handJitter(text, count) {
  let seed = 2166136261;
  for (const char of String(text)) seed = Math.imul(seed ^ char.codePointAt(0), 16777619) >>> 0;
  const next = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296 - 0.5;
  };
  // 一字ずつの傾き・上下・大きさ・字間を少しずつ崩し、ペンで書いた並びに見せる。
  return Array.from({ length: count }, () => ({ rotate: next() * 0.3, dy: next() * 0.16, scale: 1 + next() * 0.2, dx: next() * 0.1 }));
}

const MAX_ROWS = 6;

// 1200×760 の画像に、1120×680 のカードを置く。欄の配置は実物（左に配合の行、右上に DAY / made、右下に店ロゴと一言）に寄せる。
export function layoutFlavorCard(data, measure) {
  const width = 1200, height = 760;
  const card = { x: 40, y: 40, w: 1120, h: 680 };
  const texts = [], rules = [];
  const fit = (text, size, maxWidth, font) => {
    const w = measure(text, size, font);
    return w > maxWidth ? Math.max(12, Math.floor(size * maxWidth / w)) : size;
  };
  const put = (kind, text, x, y, size, maxWidth, extra = {}) => {
    if (!text) return;
    texts.push({ kind, text, x, y, size: fit(text, size, maxWidth, kind), maxWidth, ...extra });
  };
  const cx = card.x, cy = card.y;
  put("hand", data.event, cx + 70, cy + 58, 44, 560);
  put("label", "DAY:", cx + 700, cy + 70, 24, 80);
  put("hand", data.day, cx + 800, cy + 54, 40, 260);
  put("label", "made:", cx + 700, cy + 130, 24, 80);
  put("hand", data.made, cx + 800, cy + 114, 40, 260);
  const rows = data.rows.length > MAX_ROWS
    ? [...data.rows.slice(0, MAX_ROWS - 1), { brand: "", name: `ほか${data.rows.length - MAX_ROWS + 1}種`, grams: "" }]
    : data.rows;
  // 左に4行、あふれた分は右の2行へ（右下は店ロゴと一言の場所）。使わない右の行は実物と同じ空の罫線で残す。
  const columns = [{ x: cx + 60, w: 560, lines: [250, 350, 450, 550] }, { x: cx + 680, w: 380, lines: [250, 350] }];
  let index = 0;
  for (const { x, w, lines } of columns) {
    for (const line of lines) {
      const y = cy + line;
      rules.push({ x1: x, y1: y, x2: x + w, y2: y });
      const row = rows[index++];
      if (!row) continue;
      const gramsWidth = row.grams ? 96 : 0;
      put("brand", row.brand, x + 10, y - 86, 22, w - 20);
      put("hand", row.name, x + 14, y - 60, 46, w - 28 - gramsWidth);
      put("hand", row.grams, x + w - 10, y - 60, 44, gramsWidth, { align: "right" });
    }
  }
  const logo = { x: cx + 700, y: cy + 420, w: 360, h: 140 };
  data.note.forEach((text, i) => put("print", text, logo.x + logo.w / 2, cy + 590 + i * 30, 22, logo.w, { align: "center" }));
  // サインは配合の最後の行の下、左下に少し傾けて書く（宣伝として目に入るよう、ロゴと対角に置く）。
  put("sign", data.sign, cx + 360, cy + 588, 64, 300, { rotate: -0.12 });
  return { width, height, card, texts, rules, logo, sign: { x: cx + 330, y: cy + 662, w: 320 } };
}

const fontOf = (kind, size) => kind === "sign" ? `italic 700 ${size}px ${SIGN_FONT}`
  : kind === "hand" || kind === "brand" ? `400 ${size}px ${HAND_FONT}`
  : `${kind === "label" ? 700 : 500} ${size}px ${PRINT_FONT}`;

function drawHand(ctx, item, color) {
  const chars = Array.from(item.text);
  const jitter = handJitter(item.text, chars.length);
  ctx.font = fontOf(item.kind, item.size);
  const widths = chars.map((char, i) => ctx.measureText(char).width * (0.96 + jitter[i].dx));
  const total = widths.reduce((sum, w) => sum + w, 0);
  let x = item.align === "right" ? item.x - total : item.align === "center" ? item.x - total / 2 : item.x;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, item.size * 0.02);
  chars.forEach((char, i) => {
    const j = jitter[i];
    ctx.save();
    // 行の終わりへ向かって少しずつ右上がりにする（手書きの癖）。
    ctx.translate(x + widths[i] / 2, item.y + item.size / 2 + j.dy * item.size - i * item.size * 0.012);
    ctx.rotate(j.rotate);
    ctx.transform(1, 0, -0.12, 1, 0, 0);
    ctx.scale(j.scale, j.scale);
    ctx.textAlign = "center";
    ctx.fillText(char, 0, -item.size / 2);
    ctx.strokeText(char, 0, -item.size / 2);
    ctx.restore();
    x += widths[i];
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** カードを Canvas に描く。logo は読み込み済みの画像（無ければ題名の文字で代える）。 */
export function renderFlavorCard(canvas, data, { template = "paper", logo = null } = {}) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  const theme = flavorCardTemplate(template);
  const layout = layoutFlavorCard(data, (text, size, kind) => {
    ctx.font = fontOf(kind, size);
    return ctx.measureText(text).width;
  });
  canvas.width = layout.width;
  canvas.height = layout.height;
  const { card } = layout;
  ctx.fillStyle = theme.table;
  ctx.fillRect(0, 0, layout.width, layout.height);
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = theme.card;
  roundRect(ctx, card.x, card.y, card.w, card.h, 14);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = theme.edge;
  ctx.lineWidth = 2;
  roundRect(ctx, card.x, card.y, card.w, card.h, 14);
  ctx.stroke();
  ctx.strokeStyle = theme.rule;
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = 2;
  for (const rule of layout.rules) {
    ctx.beginPath();
    ctx.moveTo(rule.x1, rule.y1);
    ctx.lineTo(rule.x2, rule.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const { logo: box } = layout;
  if (theme.plate) {
    ctx.fillStyle = theme.plate;
    roundRect(ctx, box.x - 8, box.y - 8, box.w + 16, box.h + 16, 10);
    ctx.fill();
  }
  if (logo) {
    const pad = theme.plate ? 10 : 0;
    const scale = Math.min((box.w - pad * 2) / (logo.naturalWidth || logo.width), (box.h - pad * 2) / (logo.naturalHeight || logo.height));
    const w = (logo.naturalWidth || logo.width) * scale, h = (logo.naturalHeight || logo.height) * scale;
    ctx.drawImage(logo, box.x + (box.w - w) / 2, box.y + (box.h - h) / 2, w, h);
  } else {
    ctx.font = `700 40px ${PRINT_FONT}`;
    ctx.fillStyle = theme.plate ? "#f2e7d0" : theme.accent;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("水煙前線 -EN:CODE-", box.x + box.w / 2, box.y + box.h / 2, box.w);
  }
  ctx.textBaseline = "top";
  for (const item of layout.texts) {
    if (item.kind === "hand" || item.kind === "brand") {
      ctx.globalAlpha = item.kind === "brand" ? 0.7 : 0.94;
      drawHand(ctx, item, theme.ink);
      ctx.globalAlpha = 1;
      continue;
    }
    ctx.save();
    ctx.font = fontOf(item.kind, item.size);
    ctx.fillStyle = item.kind === "label" ? theme.accent : theme.ink;
    ctx.textAlign = item.align || "left";
    if (item.rotate) {
      ctx.translate(item.x, item.y);
      ctx.rotate(item.rotate);
      ctx.fillText(item.text, 0, 0, item.maxWidth);
    } else ctx.fillText(item.text, item.x, item.y, item.maxWidth);
    ctx.restore();
  }
  // サインの下に、一筆で引いた払いの線。
  const { sign } = layout;
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(sign.x, sign.y);
  ctx.bezierCurveTo(sign.x + sign.w * 0.35, sign.y - 18, sign.x + sign.w * 0.7, sign.y + 6, sign.x + sign.w, sign.y - 26);
  ctx.stroke();
  return canvas;
}
