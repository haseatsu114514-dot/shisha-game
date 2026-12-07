// 大会の一台を、Tonari で渡す紙のフレーバーカードの形にする（#4793）。
// 実物のショップカード（Tonari のロゴ、DAY / made の欄、ペン字の手書きによる「略号＋フレーバー名・グラム数」）に寄せ、
// ゲームロゴは隅の小さな透かしに留める。データと配置は DOM・採点から独立させ、計測関数を差し込んで試験する。
const collator = new Intl.Collator("ja");
// 量の多いフレーバーを一番上（降順）。同量は名前・略号・ID で決まった順に並べる。
const compareRow = (a, b) => (b.grams - a.grams)
  || collator.compare(a.name, b.name)
  || collator.compare(a.brand, b.brand)
  || collator.compare(a.id, b.id);
const PRINT_FONT = '"Suien Gothic", "Noto Sans JP", sans-serif';
// ゲーム同梱のペン字手書き書体（Yomogi・base.css の "Suien Hand"）を正とする。
// Yomogi は細いので、描画側で細い輪郭を重ねて少し太らせる（drawHand）。
const HAND_FONT = '"Suien Hand", "Suien Gothic", "Noto Sans JP", sans-serif';
const WEEKDAYS = "日月火水木金土";

export const FLAVOR_CARD_MAKER = "はじめ";
export const FLAVOR_CARD_HEADER = "MIXED FLAVOR";
// 一言・ハッシュタグはカードに載せない（2026-12-07 オーナー決定）。
export const FLAVOR_CARD_NOTE = [];
// カード表示専用のメーカー略号対応表（ショップ・作り画面の表記とは分離し、ここだけを単一の定義にする）。
// 全6社（MAKER_SPECS）を網羅。
// 確定・既存準拠: アルファーヘブン(AH) / ナイトサイド(NS) / フォースフェクタ(FF) / アフサール(AS)
// 暫定（1語メーカーのため RESULT.md に候補を記録・オーナー確定待ち）: ドバジ(DB) / フワリ(FW)
export const FLAVOR_CARD_MAKER_ABBR = Object.freeze({
  "アルファーヘブン": "AH",
  "ナイトサイド": "NS",
  "フォースフェクタ": "FF",
  "アフサール": "AS",
  "ドバジ": "DB",
  "フワリ": "FW",
});
// 紙の色・インク・欄の文字色。テンプレートは「白い紙」1種だけ（2026-12-07 オーナー決定。色違い・柄違い・暗い紙は全て没）。
// watermarkFilter / watermarkAlpha は左下に小さく置くゲームロゴ透かし用の調整。
export const FLAVOR_CARD_TEMPLATES = Object.freeze([
  { id: "paper", label: "白い紙", table: "#3b2b20", card: "#f6f1e4", ink: "#1c1f2a", accent: "#3a7cc2", rule: "#2b2b2b", edge: "#d9cfb8",
    tonariPlate: "", watermarkAlpha: 0.28, watermarkFilter: "brightness(0.2) contrast(1.15)" },
]);

export const flavorCardTemplate = id => FLAVOR_CARD_TEMPLATES.find(template => template.id === id) || FLAVOR_CARD_TEMPLATES[0];

/** 「12/4(金)」。端末の日付から作る予備表記（通常はゲーム内の日を使う）。 */
export function flavorCardDay(date = new Date()) {
  return `${date.getMonth() + 1}/${date.getDate()}(${WEEKDAYS[date.getDay()]})`;
}

/** ゲーム内の日付表記（「DAY14(土)」）。曜日はゲーム内の通算日で決まる（day 1 = 月曜、spot-hours.js と同じ数え方）。 */
export function flavorCardGameDay(dayCount, chapterDayNum) {
  const wd = WEEKDAYS[((dayCount % 7) + 7) % 7];
  return `DAY${chapterDayNum}(${wd})`;
}

/** 銘柄名の先頭（メーカー名）を分ける。「アルファーヘブン ダーク アールグレイ」→ 銘柄「アルファーヘブン」＋名前「ダーク アールグレイ」。 */
export function splitFlavorName(name) {
  const text = String(name || "").trim();
  const at = text.indexOf(" ");
  return at > 0 ? { brand: text.slice(0, at), name: text.slice(at + 1).trim() } : { brand: "", name: text };
}

/** メーカー名をカード専用の略号へ変換する（未登録名はそのまま返す）。 */
export function abbreviateFlavorMaker(brand) {
  const key = String(brand || "").trim();
  return Object.hasOwn(FLAVOR_CARD_MAKER_ABBR, key) ? FLAVOR_CARD_MAKER_ABBR[key] : key;
}

/** グラム数の表示（「6g」）。0.5 刻みは出さず整数に丸める（2026-12-07 オーナー決定）。% は出さない。 */
export function formatFlavorCardGrams(grams) {
  return Number.isFinite(grams) && grams > 0 ? `${Math.round(grams)}g` : "";
}

/** 配合行の左側に書く文字列（「AH ダブルアップル」など）。 */
export function formatFlavorRowLabel(row) {
  const name = String(row?.name || "").trim();
  const brand = String(row?.brand || "").trim();
  return brand && name ? `${brand} ${name}` : name || brand;
}

export function buildFlavorCardData({ mix = {}, flavors = {}, event = "", date = new Date(), dayText = "", maker = FLAVOR_CARD_MAKER } = {}) {
  const rows = Object.entries(mix || {}).filter(([, grams]) => Number.isFinite(grams) && grams > 0)
    .map(([id, grams]) => {
      const { brand, name } = splitFlavorName(flavors[id]?.name || id);
      return { id, brand: abbreviateFlavorMaker(brand), name, grams };
    })
    .sort(compareRow)
    .map(({ brand, name, grams }) => ({ brand, name, grams }));
  return { event: String(event || ""), day: dayText ? String(dayText) : flavorCardDay(date), made: maker, rows, note: [...FLAVOR_CARD_NOTE] };
}

/** 決まった揺らぎ（同じ文字列なら毎回同じ配置）にするための小さな乱数。
 *  文字の斜め・回転は付けず（rotate は 0）、手書き感は同梱ペン字フォント（Suien Hand）の字形で出す。 */
export function handJitter(text, count) {
  let seed = 2166136261;
  for (const char of String(text)) seed = Math.imul(seed ^ char.codePointAt(0), 16777619) >>> 0;
  const next = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296 - 0.5;
  };
  return Array.from({ length: count }, () => ({
    rotate: 0,
    dy: next() * 0.03,
    scale: 1 + next() * 0.02,
    dx: next() * 0.02,
  }));
}

const MAX_ROWS = 6;

// 1200×760 の画像に、1120×680 の Tonari フレーバーカードを置く。
// 左に配合の行（略号＋フレーバー名・右端にグラム数）、右上に DAY / made、右下に Tonari の店ロゴ、
// 左下にうっすら小さくゲームロゴを置く。見出しは印刷風の「MIXED FLAVOR」（大会名は書かない）。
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
  put("print", FLAVOR_CARD_HEADER, cx + 56, cy + 52, 40, 560, { ls: 12 });
  put("label", "DAY:", cx + 664, cy + 62, 24, 84);
  put("hand", data.day, cx + 762, cy + 48, 38, 302);
  put("label", "made:", cx + 664, cy + 118, 24, 84);
  put("hand", data.made, cx + 762, cy + 104, 38, 302);
  const rows = data.rows.length > MAX_ROWS
    ? [...data.rows.slice(0, MAX_ROWS - 1), { brand: "", name: `ほか${data.rows.length - MAX_ROWS + 1}種`, grams: null }]
    : data.rows;
  // 左に4行、あふれた分（5個目以降）は右の2行へ（右下は Tonari ロゴの場所）。罫線の長さは左右で揃える。
  // 使わない行は実物と同じ空の罫線で残す。
  const columns = [
    { x: cx + 56, w: 472, lines: [248, 342, 436, 530], size: 40, gramsSize: 34, gramsMax: 100 },
    { x: cx + 592, w: 472, lines: [248, 342], size: 36, gramsSize: 32, gramsMax: 88 },
  ];
  let index = 0;
  for (const { x, w, lines, size, gramsSize, gramsMax } of columns) {
    for (const line of lines) {
      const y = cy + line;
      rules.push({ x1: x, y1: y, x2: x + w, y2: y });
      const row = rows[index++];
      if (!row) continue;
      const label = formatFlavorRowLabel(row);
      const grams = formatFlavorCardGrams(row.grams);
      const labelMax = grams ? w - gramsMax - 40 : w - 24;
      if (label) {
        const labelSize = fit(label, size, labelMax, "hand");
        texts.push({ kind: "hand", text: label, x: x + 12, y: y - labelSize - 12, size: labelSize, maxWidth: labelMax, row: true });
      }
      if (grams) {
        const gSize = fit(grams, gramsSize, gramsMax, "grams");
        texts.push({ kind: "grams", text: grams, x: x + w - 12, y: y - gSize - 12, size: gSize, maxWidth: gramsMax, align: "right", row: true });
      }
    }
  }
  const tonariLogo = { x: cx + 592, y: cy + 368, w: 472, h: 284 };
  data.note.forEach((text, i) => put("print", text, tonariLogo.x + tonariLogo.w / 2, cy + 588 + i * 30, 22, tonariLogo.w, { align: "center" }));
  // ゲームロゴは左下隅に小さく薄く（透かし・クレジット扱い）。
  const gameLogo = { x: cx + 56, y: cy + 594, w: 168, h: 48 };
  return { width, height, card, texts, rules, logo: tonariLogo, tonariLogo, gameLogo };
}

const fontOf = (kind, size) => kind === "hand" || kind === "grams" ? `400 ${size}px ${HAND_FONT}`
  : `${kind === "label" ? 700 : 500} ${size}px ${PRINT_FONT}`;

function drawHand(ctx, item, color) {
  const chars = Array.from(item.text);
  const jitter = handJitter(item.text, chars.length);
  ctx.font = fontOf(item.kind, item.size);
  const widths = chars.map((char, i) => ctx.measureText(char).width * (0.99 + jitter[i].dx));
  const total = widths.reduce((sum, w) => sum + w, 0);
  let x = item.align === "right" ? item.x - total : item.align === "center" ? item.x - total / 2 : item.x;
  ctx.fillStyle = color;
  chars.forEach((char, i) => {
    const j = jitter[i];
    ctx.save();
    ctx.translate(x + widths[i] / 2, item.y + item.size / 2 + j.dy * item.size);
    if (j.rotate) ctx.rotate(j.rotate);
    ctx.scale(j.scale, j.scale);
    ctx.textAlign = "center";
    ctx.fillText(char, 0, -item.size / 2);
    // Yomogi は細いので、同じ色の細い輪郭を重ねて少し太らせる。
    ctx.strokeStyle = color;
    ctx.lineWidth = item.size * 0.06;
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

function resolveImageSource(asset) {
  if (!asset) return null;
  const image = asset.image || asset;
  const fullW = image.naturalWidth || image.width;
  const fullH = image.naturalHeight || image.height;
  if (!fullW || !fullH) return null;
  const frame = Array.isArray(asset.frame) && asset.frame.length === 4 ? asset.frame : [0, 0, fullW, fullH];
  return { image, frame };
}

function drawTonariLogo(ctx, tonariLogo, box, theme) {
  const source = resolveImageSource(tonariLogo);
  if (source) {
    const { image, frame: [sx, sy, sw, sh] } = source;
    const pad = theme.tonariPlate ? 14 : 0;
    const scale = Math.min((box.w - pad * 2) / sw, (box.h - pad * 2) / sh);
    const w = sw * scale, h = sh * scale;
    const dx = box.x + (box.w - w) / 2, dy = box.y + (box.h - h) / 2;
    if (theme.tonariPlate) {
      ctx.save();
      ctx.fillStyle = theme.tonariPlate;
      roundRect(ctx, dx - pad, dy - pad, w + pad * 2, h + pad * 2, 12);
      ctx.fill();
      ctx.strokeStyle = theme.rule;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 1.5;
      roundRect(ctx, dx - pad, dy - pad, w + pad * 2, h + pad * 2, 12);
      ctx.stroke();
      ctx.restore();
    }
    ctx.drawImage(image, sx, sy, sw, sh, dx, dy, w, h);
    return;
  }
  ctx.save();
  ctx.font = `700 48px ${PRINT_FONT}`;
  ctx.fillStyle = theme.id === "night" ? theme.accent : theme.ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("tonari", box.x + box.w / 2, box.y + box.h / 2, box.w);
  ctx.restore();
}

function drawGameLogo(ctx, gameLogo, box, theme) {
  const source = resolveImageSource(gameLogo);
  ctx.save();
  ctx.globalAlpha = theme.watermarkAlpha ?? 0.28;
  if (source) {
    const { image, frame: [sx, sy, sw, sh] } = source;
    if (theme.watermarkFilter && "filter" in ctx) ctx.filter = theme.watermarkFilter;
    const scale = Math.min(box.w / sw, box.h / sh);
    const w = sw * scale, h = sh * scale;
    ctx.drawImage(image, sx, sy, sw, sh, box.x, box.y + (box.h - h) / 2, w, h);
  } else {
    ctx.font = `500 16px ${PRINT_FONT}`;
    ctx.fillStyle = theme.ink;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("水煙前線 -EN:CODE-", box.x, box.y + box.h / 2, box.w);
  }
  ctx.restore();
}

/** カードを Canvas に描く。tonariLogo は採用済みの店ロゴ（{ image, frame } または画像）、gameLogo は隅の透かし用タイトルロゴ。 */
export function renderFlavorCard(canvas, data, { template = "paper", tonariLogo = null, gameLogo = null, logo = null } = {}) {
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
  // 実物のショップカードらしい細い内枠。
  ctx.save();
  ctx.strokeStyle = theme.rule;
  ctx.globalAlpha = 0.24;
  ctx.lineWidth = 1;
  roundRect(ctx, card.x + 12, card.y + 12, card.w - 24, card.h - 24, 9);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = theme.rule;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 2;
  for (const rule of layout.rules) {
    ctx.beginPath();
    ctx.moveTo(rule.x1, rule.y1);
    ctx.lineTo(rule.x2, rule.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  drawTonariLogo(ctx, tonariLogo, layout.tonariLogo, theme);
  drawGameLogo(ctx, gameLogo || logo, layout.gameLogo, theme);
  ctx.textBaseline = "top";
  for (const item of layout.texts) {
    if (item.kind === "hand" || item.kind === "grams") {
      ctx.globalAlpha = 0.94;
      drawHand(ctx, item, theme.ink);
      ctx.globalAlpha = 1;
      continue;
    }
    ctx.save();
    ctx.font = fontOf(item.kind, item.size);
    if ("letterSpacing" in ctx) ctx.letterSpacing = item.ls ? `${item.ls}px` : "0px";
    ctx.fillStyle = item.kind === "label" ? theme.accent : theme.ink;
    ctx.textAlign = item.align || "left";
    if (item.rotate) {
      ctx.translate(item.x, item.y);
      ctx.rotate(item.rotate);
      ctx.fillText(item.text, 0, 0, item.maxWidth);
    } else ctx.fillText(item.text, item.x, item.y, item.maxWidth);
    ctx.restore();
  }
  return canvas;
}
