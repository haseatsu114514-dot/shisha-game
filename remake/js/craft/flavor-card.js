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
// 全メーカー（MAKER_SPECS）を網羅。
// 確定・既存準拠: アルファーヘブン(AH) / ナイトサイド(NS) / フォースフェクタ(FF) / アフサール(AS)
// 暫定（1語メーカーのため RESULT.md に候補を記録・オーナー確定待ち）: ドバジ(DB) / フワリ(FW)
// ジビィエールは箱の JiBiER から JB と略す。
export const FLAVOR_CARD_MAKER_ABBR = Object.freeze({
  "ONE PAN": "OP",
  "アルファーヘブン": "AH",
  "ナイトサイド": "NS",
  "フォースフェクタ": "FF",
  "アフサール": "AS",
  "ドバジ": "DB",
  "ジビィエール": "JB",
  "フワリ": "FW",
});
// 紙の色・インク・欄の文字色。テンプレートは「白い紙」1種だけ（2026-12-07 オーナー決定。色違い・柄違い・暗い紙は全て没）。
// watermarkFilter / watermarkAlpha は左下に小さく置くゲームロゴ透かし用の調整。
export const FLAVOR_CARD_TEMPLATES = Object.freeze([
  { id: "paper", label: "白い紙", table: "#2b2420", tableLight: "#504338", card: "#f7f5ee",
    paperLight: "#fdfbf6", paperShade: "#eeeae0", edge: "#cec7b8",
    ink: "#263447", print: "#3f3a35", accent: "#53687c", rule: "#77746d",
    tonariPlate: "", watermarkAlpha: 0.22, watermarkFilter: "brightness(0.2) contrast(1.15)" },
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
  if (text.startsWith("ONE PAN ")) return { brand: "ONE PAN", name: text.slice(8).trim() };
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

function cardRandom(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 同じ文字列なら毎回同じ位置に置く。ペン字は立てたまま、字送り・基線・筆圧を少しずつ変える。 */
export function handJitter(text, count) {
  let seed = 2166136261;
  for (const char of String(text)) seed = Math.imul(seed ^ char.codePointAt(0), 16777619) >>> 0;
  const next = cardRandom(seed);
  return Array.from({ length: count }, () => ({
    rotate: 0,
    dy: (next() - 0.5) * 0.11,
    scale: 0.98 + next() * 0.04,
    dx: (next() - 0.5) * 0.036,
    pressure: 0.78 + next() * 0.44,
  }));
}

const MAX_ROWS = 6;

// 1200×760 の画像に、1120×680 の Tonari フレーバーカードを置く。
// 左に配合の行（略号＋フレーバー名・右端にグラム数）、右上に DAY / made、右下に Tonari の店ロゴ、
// 左下にうっすら小さくゲームロゴを置く。見出しは印刷風の「MIXED FLAVOR」（大会名は書かない）。
export function layoutFlavorCard(data, measure) {
  const width = 1200, height = 760;
  const card = { x: 40, y: 40, w: 1120, h: 680 };
  const texts = [], rules = [], fieldRules = [];
  const fit = (text, size, maxWidth, font) => {
    const w = measure(text, size, font);
    return w > maxWidth ? Math.max(12, Math.floor(size * maxWidth / w)) : size;
  };
  const put = (kind, text, x, y, size, maxWidth, extra = {}) => {
    if (!text) return;
    texts.push({ kind, text, x, y, size: fit(text, size, maxWidth, kind), maxWidth, ...extra });
  };
  const cx = card.x, cy = card.y;
  put("print", FLAVOR_CARD_HEADER, cx + 56, cy + 62, 33, 464, { ls: 3 });
  const fieldX = cx + 758;
  const fields = [
    { label: "DAY:", value: String(data.day || "").replace(/^DAY(?=\d)/, ""), line: cy + 96 },
    { label: "made:", value: data.made, line: cy + 151 },
  ];
  for (const { label, value, line } of fields) {
    put("label", label, cx + 666, line - 31, 21, 82);
    put("hand", value, fieldX + 9, line - 46, 36, 280);
    fieldRules.push({ x1: fieldX, y1: line, x2: cx + 1064, y2: line });
  }
  const rows = data.rows.length > MAX_ROWS
    ? [...data.rows.slice(0, MAX_ROWS - 1), { brand: "", name: `ほか${data.rows.length - MAX_ROWS + 1}種`, grams: null }]
    : data.rows;
  // 左に4行、あふれた分（5個目以降）は右の2行へ（右下は Tonari ロゴの場所）。罫線の長さは左右で揃える。
  // 使わない行は実物と同じ空の罫線で残す。
  const columns = [
    { x: cx + 56, w: 472, lines: [237, 333, 429, 525], size: 42, gramsSize: 36, gramsMax: 100 },
    { x: cx + 592, w: 472, lines: [237, 333], size: 40, gramsSize: 36, gramsMax: 100 },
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
        texts.push({ kind: "hand", text: label, x: x + 9, y: y - labelSize - 8, size: labelSize, maxWidth: labelMax, row: true });
      }
      if (grams) {
        const gSize = fit(grams, gramsSize, gramsMax, "grams");
        texts.push({ kind: "grams", text: grams, x: x + w - 14, y: y - gSize - 10, size: gSize, maxWidth: gramsMax, align: "right", row: true });
      }
    }
  }
  const tonariLogo = { x: cx + 802, y: cy + 396, w: 262, h: 229 };
  data.note.forEach((text, i) => put("print", text, tonariLogo.x + tonariLogo.w / 2, cy + 588 + i * 30, 22, tonariLogo.w, { align: "center" }));
  // ゲームロゴは左下隅に小さく薄く（透かし・クレジット扱い）。
  const gameLogo = { x: cx + 56, y: cy + 614, w: 144, h: 36 };
  return { width, height, card, texts, rules, fieldRules, logo: tonariLogo, tonariLogo, gameLogo };
}

const fontOf = (kind, size) => kind === "hand" || kind === "grams" ? `400 ${size}px ${HAND_FONT}`
  : `${kind === "label" ? 700 : 500} ${size}px ${PRINT_FONT}`;

function drawHand(ctx, item, color) {
  const chars = Array.from(item.text);
  const jitter = handJitter(item.text, chars.length);
  ctx.font = fontOf(item.kind, item.size);
  const widths = chars.map((char, i) => ctx.measureText(char).width * (1 + jitter[i].dx));
  const total = widths.reduce((sum, w) => sum + w, 0);
  const fit = Math.min(1, item.maxWidth / total);
  let x = item.align === "right" ? item.x - total * fit : item.x;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineJoin = "round";
  ctx.textBaseline = "alphabetic";
  chars.forEach((char, i) => {
    const j = jitter[i];
    const width = widths[i] * fit;
    ctx.save();
    ctx.translate(x + width / 2, item.y + item.size + j.dy * item.size);
    ctx.scale(j.scale * fit, j.scale);
    ctx.textAlign = "center";
    ctx.globalAlpha = 0.94 + (j.pressure - 1) * 0.12;
    ctx.fillText(char, 0, 0);
    ctx.lineWidth = item.size * 0.034 * j.pressure;
    ctx.strokeText(char, 0, 0);
    ctx.restore();
    x += width;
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

function drawPaper(ctx, card, theme) {
  const { x, y, w, h } = card;
  ctx.save();
  ctx.shadowColor = "rgba(10, 7, 5, 0.54)";
  ctx.shadowBlur = 21;
  ctx.shadowOffsetY = 9;
  ctx.fillStyle = theme.edge;
  roundRect(ctx, x, y + 2, w, h, 6);
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRect(ctx, x, y, w, h, 6);
  ctx.clip();
  const light = ctx.createLinearGradient(x, y, x + w, y + h);
  light.addColorStop(0, theme.paperLight);
  light.addColorStop(0.56, theme.card);
  light.addColorStop(1, theme.paperShade);
  ctx.fillStyle = light;
  ctx.fillRect(x, y, w, h);

  // 細かな紙の繊維をうっすら入れる。同じ紙の表面を毎回使い、文字と罫線には掛けない。
  ctx.fillStyle = "#645746";
  ctx.globalAlpha = 0.075;
  const next = cardRandom(4793);
  for (let i = 0; i < 6800; i++) {
    ctx.fillRect(x + next() * w, y + next() * h, 0.4 + next() * 1.7, 0.55);
  }
  ctx.restore();
}

function drawRules(ctx, rules, color, lineWidth) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  for (const rule of rules) {
    ctx.moveTo(rule.x1, rule.y1);
    ctx.lineTo(rule.x2, rule.y2);
  }
  ctx.stroke();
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
  ctx.fillStyle = theme.print;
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
  const table = ctx.createLinearGradient(0, 0, layout.width, layout.height);
  table.addColorStop(0, theme.tableLight);
  table.addColorStop(1, theme.table);
  ctx.fillStyle = table;
  ctx.fillRect(0, 0, layout.width, layout.height);
  drawPaper(ctx, card, theme);
  drawRules(ctx, layout.fieldRules, theme.rule, 1);
  drawRules(ctx, layout.rules, theme.rule, 1.45);
  drawTonariLogo(ctx, tonariLogo, layout.tonariLogo, theme);
  drawGameLogo(ctx, gameLogo || logo, layout.gameLogo, theme);
  ctx.textBaseline = "top";
  for (const item of layout.texts) {
    ctx.save();
    if (item.kind === "hand" || item.kind === "grams") {
      drawHand(ctx, item, theme.ink);
    } else {
      ctx.font = fontOf(item.kind, item.size);
      if ("letterSpacing" in ctx) ctx.letterSpacing = item.ls ? `${item.ls}px` : "0px";
      ctx.fillStyle = item.kind === "label" ? theme.accent : theme.print;
      ctx.textAlign = item.align || "left";
      ctx.fillText(item.text, item.x, item.y, item.maxWidth);
    }
    ctx.restore();
  }
  return canvas;
}
