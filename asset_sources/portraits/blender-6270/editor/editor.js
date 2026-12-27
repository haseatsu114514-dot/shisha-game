"use strict";
const $ = (s) => document.getElementById(s),
  W = 896,
  H = 1200,
  screen = $("screen"),
  ctx = screen.getContext("2d");
const names = {
    hair: "髪",
    skin: "肌",
    iris: "瞳",
    clothes: "服",
    ornament: "装飾",
  },
  parts = {
    eyeL: "左目",
    eyeR: "右目",
    browL: "左眉",
    browR: "右眉",
    mouth: "口",
  };
const palette = Object.keys(names),
  features = Object.keys(parts);
const defaults = ["#995984", "#e6a283", "#40c8c3", "#7251bd", "#ffb448"];
const states = new Map();
const fresh = (id) => ({
  id,
  colors: Object.fromEntries(palette.map((k, i) => [k, [defaults[i], 0]])),
  poses: {},
});
const toLinear = Array.from({ length: 256 }, (_, v) =>
  v < 11 ? v / 3294.6 : Math.pow((v / 255 + 0.055) / 1.055, 2.4),
);
const srgb = (x) =>
  Math.round(
    255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055),
  );
const labels = {
  normal: "通常",
  serious: "真剣",
  excited: "興奮",
  smile: "笑顔",
  surprise: "驚き",
  smug: "得意げ",
  sad: "悲しみ",
  sleep: "眠り",
  yawn: "あくび",
  ventriloquism: "腹話術",
  wink: "ウィンク",
  thinking: "考え中",
  laugh: "笑い",
  bow: "お辞儀",
  nervous: "緊張",
  angry: "怒り",
  wild: "ワイルド",
  blush: "照れ",
  evil: "悪い笑顔",
  mouthsmile: "微笑み",
  yandere: "ヤンデレ",
};
function caption(f) {
  return (
    (f.startsWith("swim_")
      ? "水着・"
      : f.startsWith("baito_")
        ? "バイト・"
        : "") + (labels[f.replace(/^(swim|baito)_/, "")] || f)
  );
}
let rows,
  areas,
  cur,
  area,
  state,
  pose,
  raw,
  map,
  after,
  sample,
  seq = 0,
  active = "hair",
  picked = null,
  mask = false,
  held = false,
  zoom = false,
  valid = false;
const buffer = document.createElement("canvas");
buffer.width = W;
buffer.height = H;
const g = buffer.getContext("2d", { willReadFrequently: true });
const read = async (url) => {
  const im = new Image();
  im.src = url;
  await im.decode();
  if (im.width !== W || im.height !== H)
    throw Error("画像のサイズが異なります");
  g.clearRect(0, 0, W, H);
  g.drawImage(im, 0, 0);
  return g.getImageData(0, 0, W, H);
};
const mark = (b, flag) => $(b).setAttribute("aria-pressed", flag);
function status(message, bad = false) {
  $("status").textContent = message;
  $("status").classList.toggle("fail", bad);
}
function failure(e) {
  status(e.message, true);
}
function setZoom(on) {
  zoom = on;
  mark("full", !on);
  mark("zoom", on);
  redraw();
}
function slider(id, title, min, max, step, value, change) {
  const row = document.createElement("div");
  row.className = "slide";
  row.innerHTML =
    '<label for="' +
    id +
    '">' +
    title +
    '</label><input type="range" id="' +
    id +
    '" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '" value="' +
    value +
    '"><output></output>';
  const input = row.querySelector("input"),
    out = row.querySelector("output");
  const label = () =>
    (out.textContent =
      step === 1 ? input.value + " px" : Math.round(input.value * 100) + "%");
  label();
  input.oninput = () => {
    label();
    change(+input.value);
    redraw();
  };
  return row;
}
function controls() {
  $("colors").replaceChildren();
  for (const k of palette) {
    const row = document.createElement("div");
    row.className = "color";
    const text =
      k === "hair" && cur.id === "tetsuko"
        ? "毛並み"
        : k === "clothes" && cur.id === "shisha_9000"
          ? "外装"
          : names[k];
    const c = state.colors[k],
      ok = area.colors.includes(k);
    row.innerHTML =
      "<button>" +
      text +
      '</button><input aria-label="' +
      text +
      'の色" type="color" value="' +
      c[0] +
      '"><input aria-label="' +
      text +
      'の強さ" type="range" min="0" max="100" value="' +
      c[1] +
      '"><output>' +
      c[1] +
      "%</output>";
    const [title, swatch, amount, count] = row.children;
    title.dataset.key = k;
    title.onclick = () => {
      mask = !(mask && active === k);
      active = k;
      redraw();
    };
    if (!ok) continue;
    swatch.oninput = () => {
      c[0] = swatch.value;
      if (!c[1]) amount.value = 45;
      amount.oninput();
    };
    amount.oninput = () => {
      c[1] = +amount.value;
      count.textContent = c[1] + "%";
      active = k;
      mask = false;
      redraw();
    };
    $("colors").append(row);
  }
  $("features").replaceChildren();
  for (const k of area.parts) {
    const bt = document.createElement("button");
    bt.textContent = parts[k];
    bt.dataset.key = k;
    bt.onclick = () => {
      picked = active = k;
      axes();
      setZoom(true);
    };
    $("features").append(bt);
  }
  axes();
}
function axes() {
  $("axes").replaceChildren();
  $("partReset").disabled = !picked;
  if (!picked) {
    $("axes").textContent = "このポーズで調整できる顔パーツはありません。";
    return;
  }
  const v = (pose[picked] ??= [0, 0, 0]);
  ["左右", "上下", "縦の伸縮"].forEach((label, j) => {
    const r = j === 2 ? 0.35 : 3;
    $("axes").append(
      slider("v" + j, label, -r, r, j === 2 ? 0.05 : 1, v[j], (n) => {
        active = picked;
        mask = false;
        v[j] = n;
      }),
    );
  });
}
function redraw() {
  if (!valid) return;
  const m = map.data,
    base = raw.data,
    out = after.data;
  const settings = palette.map((k) => {
    const [hex, t] = state.colors[k];
    return t > 0
      ? [
          ...hex
            .slice(1)
            .match(/../g)
            .map((c) => toLinear[parseInt(c, 16)]),
          t / 100,
        ]
      : null;
  });
  const pos = features.map((k) => pose[k] || [0, 0, 0]);
  const target = palette.indexOf(active) + 1,
    part = features.indexOf(active) + 1;
  let outside = 0,
    changed = 0;
  out.set(base);
  for (const p of sample) {
    const c = settings[m[p] - 1],
      feature = m[p + 1],
      v = pos[feature - 1];
    let q = p;
    if (v) {
      const y = Math.floor(p / 4 / W),
        x = (p / 4) % W;
      const w = m[p + 2] / 255,
        cy = area.centers[features[feature - 1]][1];
      const u = x + Math.round(0.174 - v[0] * w),
        z = y + Math.round((-v[1] - (y - cy) * v[2]) * w);
      if (
        u >= 0 &&
        u < W &&
        z >= 0 &&
        z < H &&
        base[(z * W + u) * 4 + 3] >= 245
      )
        q = (z * W + u) * 4;
    }
    if (c) {
      const y =
        0.12 +
        0.78 *
          (0.2126 * toLinear[base[q]] +
            0.7152 * toLinear[base[q + 1]] +
            0.0722 * toLinear[base[q + 2]]);
      for (let j = 0; j < 3; j++)
        out[p + j] = srgb(toLinear[base[q + j]] * (1 - c[3]) + c[j] * y * c[3]);
    } else if (q !== p) {
      for (let j = 0; j < 3; j++) out[p + j] = base[q + j];
    }
  }
  // Audit the finished buffer independently, including unmasked and transparent pixels.
  const enabled = [false, ...settings.map(Boolean)],
    moved = [false, ...pos.map((v) => v.some(Boolean))];
  const original = new Uint32Array(base.buffer),
    result = new Uint32Array(out.buffer);
  for (let j = 0; j < result.length; j++) {
    if (original[j] === result[j]) continue;
    changed++;
    const p = j * 4;
    if (base[p + 3] !== out[p + 3] || (!enabled[m[p]] && !moved[m[p + 1]]))
      outside++;
  }
  if (held) g.putImageData(raw, 0, 0);
  else if (mask) {
    const overlay = new ImageData(new Uint8ClampedArray(base), W, H);
    for (let p = 0; p < base.length; p += 4) {
      if (target ? m[p] === target : m[p + 1] === part) {
        overlay.data[p] = 255;
        overlay.data[p + 1] = 65;
        overlay.data[p + 2] = 105;
      } else overlay.data[p + 3] *= 0.32;
    }
    g.putImageData(overlay, 0, 0);
  } else g.putImageData(after, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (!zoom) ctx.drawImage(buffer, 0, 0);
  else {
    const marks = Object.values(area.centers);
    const center = (axis) =>
      marks.length
        ? marks.reduce((s, c) => s + c[axis], 0) / marks.length
        : [448, 200][axis];
    const x = Math.max(0, Math.min(606, center(0) - 145)),
      y = Math.max(0, Math.min(812, center(1) - 194));
    ctx.drawImage(buffer, x, y, 290, 388, 0, 0, W, H);
  }
  mark("mask", mask);
  for (const bt of document.querySelectorAll("[data-key]"))
    bt.setAttribute(
      "aria-pressed",
      bt.dataset.key === active ||
        (bt.dataset.key === picked && !(active in parts)),
    );
  $("badge").textContent = held
    ? "調整前"
    : mask
      ? "編集範囲 ｜ " + (names[active] || parts[active])
      : cur.name + "　" + caption(cur.face);
  status(
    outside
      ? "範囲外の変化あり"
      : changed
        ? "範囲外の変化なし　／　変更 " + changed.toLocaleString() + " 画素"
        : "調整前と同じ状態です",
    !!outside,
  );
  $("png").disabled = !!outside;
}
async function select(i) {
  const token = ++seq;
  valid = false;
  held = false;
  mask = false;
  $("badge").textContent = "読込中";
  $("png").disabled = $("save").disabled = true;
  cur = rows[(i + rows.length) % rows.length];
  const key = cur.id + "/" + cur.face;
  $("who").value = cur.id;
  $("face").replaceChildren(
    ...rows
      .filter((r) => r.id === cur.id)
      .map((r) => new Option(caption(r.face), r.face)),
  );
  $("face").value = cur.face;
  const images = await Promise.all([
    read("../" + cur.render),
    read("../masks/" + key + ".png"),
  ]);
  if (token !== seq) return;
  [raw, map] = images;
  after = new ImageData(W, H);
  sample = [];
  for (let j = 0; j < map.data.length; j += 4)
    if (map.data[j] || map.data[j + 1]) sample.push(j);
  if (!states.has(cur.id)) states.set(cur.id, fresh(cur.id));
  state = states.get(cur.id);
  pose = state.poses[cur.face] ??= {};
  area = areas[key];
  active = area.colors[0];
  picked = area.parts[0];
  valid = true;
  $("save").disabled = false;
  controls();
  redraw();
}
function saveFile(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
$("zoom").onclick = () => setZoom(true);
$("full").onclick = () => setZoom(false);
$("mask").onclick = () => {
  mask = !mask;
  redraw();
};
$("hold").onpointerdown = (e) => {
  e.preventDefault();
  $("hold").setPointerCapture(e.pointerId);
  held = true;
  redraw();
};
$("hold").onlostpointercapture = () => {
  held = false;
  redraw();
};
$("hold").oncontextmenu = (e) => e.preventDefault();
$("partReset").onclick = () => {
  if (!picked) return;
  pose[picked] = [0, 0, 0];
  axes();
  redraw();
};
$("reset").onclick = () => {
  if (!valid || !confirm(cur.name + " の全シーンの設定を戻しますか？")) return;
  states.delete(cur.id);
  select(rows.indexOf(cur)).catch(failure);
};
$("save").onclick = () =>
  saveFile(
    new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }),
    cur.id + ".json",
  );
$("png").onclick = () => {
  if (!valid) return;
  const name = cur.id + "-" + cur.face + ".png";
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  c.getContext("2d").putImageData(after, 0, 0);
  c.toBlob((b) => saveFile(b, name));
};
$("open").onchange = async (e) => {
  try {
    const v = JSON.parse(await e.target.files[0].text()),
      i = rows.findIndex((r) => r.id === v.id);
    if (i < 0) throw Error("人物IDを確認してください");
    const clean = fresh(v.id);
    for (const k of palette) {
      const [color, mix] = v.colors[k];
      if (
        !/^#[0-9a-f]{6}$/i.test(color) ||
        !Number.isInteger(mix) ||
        mix < 0 ||
        mix > 100
      )
        throw Error("色の設定を確認してください");
      clean.colors[k] = [color, mix];
    }
    for (const [f, items] of Object.entries(v.poses)) {
      const a = areas[v.id + "/" + f];
      if (!a) throw Error("シーン名を確認してください");
      clean.poses[f] = {};
      for (const [k, vals] of Object.entries(items)) {
        if (
          !a.parts.includes(k) ||
          !Array.isArray(vals) ||
          vals.length !== 3 ||
          vals.some(
            (n, j) => !Number.isFinite(n) || Math.abs(n) > [3, 3, 0.35][j],
          )
        )
          throw Error("表情の設定を確認してください");
        clean.poses[f][k] = vals;
      }
    }
    states.set(v.id, clean);
    await select(i);
  } catch (error) {
    failure(error);
  } finally {
    e.target.value = "";
  }
};
$("who").onchange = () =>
  select(rows.findIndex((r) => r.id === $("who").value)).catch(failure);
$("face").onchange = () =>
  select(
    rows.findIndex((r) => r.id === cur.id && r.face === $("face").value),
  ).catch(failure);
$("prev").onclick = () => select(rows.indexOf(cur) - 1).catch(failure);
$("next").onclick = () => select(rows.indexOf(cur) + 1).catch(failure);
async function load() {
  [rows, areas] = await Promise.all(
    ["list", "areas"].map((k) =>
      fetch("../" + k + ".json").then((r) => r.json()),
    ),
  );
  rows.sort(
    (a, b) =>
      Number(b.face.endsWith("normal")) - Number(a.face.endsWith("normal")) ||
      Number(a.face.startsWith("swim")) - Number(b.face.startsWith("swim")),
  );
  const ids = [...new Set(rows.map((r) => r.id))].sort(
    (a, b) =>
      Number(b === "samechan") - Number(a === "samechan") || a.localeCompare(b),
  );
  rows = ids.flatMap((id) => rows.filter((r) => r.id === id));
  for (const id of ids) {
    const name = rows.find((r) => r.id === id).name;
    const shortName = name.split("（")[0].replace("サイの店の常連", "常連");
    $("who").add(new Option(shortName, id));
  }
  await select(0);
}
load().catch(failure);
