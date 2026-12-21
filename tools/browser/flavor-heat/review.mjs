import { $, el } from "../../../remake/js/core/util.js";
import { flavorPackageArt } from "../../../remake/js/daily/shop-product-art.js";
import { heatPreference, MAKER_SPECS, temperatureBands } from "../../../remake/js/craft/temperature-model.js";
import { flavorFeatures } from "../../../remake/js/craft/flavor-profile.js";
import { applyDecisions, audit, choices, exportDecisions, market, readDecisions, target } from "./model.mjs";

const storageKey = "suien.flavor-heat.v1";
const pct = n => (100 * n).toFixed(1) + "%";
const interval = ends => ends.map(n => pct(n).slice(0, -1)).join("–") + "%";
const category = { sweet: "スイート", fruit: "フルーツ", cooling: "清涼", spice: "スパイス", floral: "フローラル" };
const label = (id, text) => { $("#" + id).textContent = text; };

async function load(path) {
  const res = await fetch(path, { cache: "no-store" });
  if (!res.ok) throw Error(path);
  return res.json();
}

function download(file, data) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2) + "\n"], { type: "application/json" }));
  el("a", { href: url, download: file }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function start(data, sources) {
  const flavors = data.flavors;
  const catalog = Object.fromEntries(flavors.map(f => [f.id, f]));
  const order = [...new Set([...Object.keys(sources), ...flavors.map(f => f.id)])]
    .filter(id => catalog[id] && market(catalog[id]));
  let current = order[0], decisions = {}, adjusted, rows, pairs;
  const instructions = () => exportDecisions(flavors, decisions);
  const relevant = id => pairs.filter(p => p.weaker.id === id || p.better.id === id);
  const pairText = p => p.weaker.short_name + " は " + p.better.short_name + " に「" +
    p.advantages.join("・") + "」で劣ります" + (p.maxOnly ? "（最大熟練時）" : "（初期熟練時）");

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ ...instructions(), current }));
      label("save", "端末に保存済み");
    } catch {
      label("save", "保存不可・JSONを保存してください");
    }
  }

  function calculate() {
    adjusted = applyDecisions(flavors, decisions);
    const result = audit(adjusted);
    rows = Object.fromEntries(result.rows.map(row => [row.f.id, row]));
    pairs = result.pairs;
    label("check", "下位候補 " + pairs.length + "組");
    $("#check").classList.toggle("warn", pairs.length > 0);
    label("progress", "選別 " + Object.keys(decisions).length + " / " + order.length);
    $("#meter").max = order.length;
    $("#meter").value = Object.keys(decisions).length;
  }

  function filtered() {
    const q = $("#search").value.trim().toLowerCase();
    const maker = $("#maker").value, filter = $("#filter").value;
    return order.filter(id => {
      const f = catalog[id];
      if (maker && maker !== f.maker) return false;
      if (![f.name, f.short_name, id].join(" ").toLowerCase().includes(q)) return false;
      switch (filter) {
        case "": return true;
        case "現在は低温": case "現在は中温": case "現在は高温":
          return filter === "現在は" + heatPreference(f.heat_tolerance);
        case "未選別": return !decisions[id];
        case "指示あり": return !!decisions[id];
        case "出典あり": return !!sources[id];
        case "出典なし": return !sources[id];
        case "要比較": return relevant(id).length > 0;
        default: return decisions[id]?.choice === filter;
      }
    });
  }

  function list() {
    const ids = filtered();
    const buttons = ids.map(id => {
      const f = catalog[id];
      return el("button", { "aria-current": String(id === current), onclick: () => select(id) }, [
        el("span", [f.short_name, el("small", { text: heatPreference(f.heat_tolerance) + "　" +
          (sources[id] ? "出典あり" : "未調査") })]),
        el("em", { class: relevant(id).length ? "flag" : "", text:
          (relevant(id).length ? "要比較 " : "") + (decisions[id]?.choice || "未選別") }),
      ]);
    });
    $("#list").replaceChildren(...(buttons.length ? buttons : ["該当する銘柄がありません"]));
    for (const [selector, delta] of [["#prev", -1], ["#next", 1]]) {
      const id = neighbor(ids, delta);
      $(selector).disabled = !id;
      $(selector).onclick = () => select(id);
    }
  }

  // 未選別で絞って選んだ直後も、元の位置から次の未選別へ移れる。
  function neighbor(ids, delta) {
    const index = order.indexOf(current);
    for (let i = 1; i < order.length; i++) {
      const id = order[(index + delta * i + order.length) % order.length];
      if (ids.includes(id)) return id;
    }
  }

  function browse(open) {
    $("aside").classList.toggle("open", open);
    $("#browse").setAttribute("aria-expanded", String(open));
  }

  function select(id) {
    current = id;
    $("#search").value = "";
    browse(false);
    save();
    render();
    window.scrollTo(0, 0);
    const active = $("#list [aria-current=true]");
    if (active && active.offsetParent) active.scrollIntoView({ block: "nearest" });
  }

  function update() {
    const { bands, leaves } = rows[current];
    const before = temperatureBands({ mix: { [current]: 12 } }, catalog);
    label("center", (before.t === bands.t ? heatPreference(before.t) + " " : pct(before.center) + " → ") + pct(bands.center));
    label("ideal", "適温 " + interval(bands.ideal));
    label("peak", "虹 " + interval(bands.rainbow));
    label("life", "葉 " + leaves + "枚");
    for (const key of ["ideal", "rainbow"]) {
      const [lo, hi] = bands[key];
      const bar = key === "ideal" ? $("#band") : $("#rainbow");
      bar.style.left = lo * 100 + "%";
      bar.style.width = (hi - lo) * 100 + "%";
    }
    $("#marker").style.left = bands.center * 100 + "%";
    for (const button of $("#choices").children) {
      button.setAttribute("aria-pressed", String(button.dataset.choice === decisions[current]?.choice));
    }
    $("#clear").disabled = !decisions[current];
    label("conflict", relevant(current).map(pairText).join("。"));
    list();
  }

  function choose(choice) {
    if (choice) decisions[current] = { choice, note: $("#note").value };
    else {
      if ($("#note").value && !confirm("この銘柄の指示とメモを消しますか？")) return;
      delete decisions[current];
      $("#note").value = "";
    }
    save();
    calculate();
    update();
  }

  function render() {
    const f = catalog[current], source = sources[current];
    const name = f.short_name.slice(f.short_name.indexOf(" ") + 1);
    label("name", name);
    label("meta", MAKER_SPECS[f.maker].label + "　/　" + category[f.category]);
    label("desc", f.description);
    $("#art").replaceChildren(flavorPackageArt(current, 110, { fallback: () => el("span", { text: name[0] }) }));
    label("thermal", flavorFeatures(f).thermalNote);
    $("#choices").replaceChildren(...choices.map(choice => {
      const button = el("button", { dataset: { choice }, text: choice, onclick: () => choose(choice) });
      if (choice !== "現状維持" && choice !== "保留") {
        const trial = { ...catalog, [current]: { ...f, heat_tolerance: target(f, choice) } };
        button.append(el("small", { text: pct(temperatureBands({ mix: { [current]: 12 } }, trial).center) }));
      }
      return button;
    }));
    $("#link").hidden = !source;
    if (source) {
      $("#link").href = source.url;
      label("link", source.source + " ↗");
    }
    label("observation", source?.observation ?? "まだ参照記事がありません。手元の知見や参考URLをメモに残せます。");
    label("proposal", source ? "ゲーム案：" + source.proposal + "　" + source.reason : "");
    $("#note").value = decisions[current]?.note || "";
    update();
  }

  for (const maker of Object.values(MAKER_SPECS)) $("#maker").add(new Option(maker.label, maker.id));
  for (const selector of ["#search", "#maker", "#filter"]) $(selector).oninput = list;
  $("#browse").onclick = () => browse(!$("aside").classList.contains("open"));
  $("#clear").onclick = () => choose(null);
  $("#note").oninput = () => {
    if (!decisions[current]) choose("保留");
    else {
      decisions[current].note = $("#note").value;
      save();
    }
  };
  $("#check").onclick = () => {
    $("#pairs").replaceChildren(...pairs.map(p => el("button", { text: pairText(p), onclick: () => {
      $("#balance").close();
      select(p.weaker.id);
    } })));
    if (!pairs.length) label("pairs", "この条件で下位互換の候補はありません。");
    $("#balance").showModal();
  };

  $("#transfer").onclick = () => {
    $("#plain").hidden = true;
    const count = instructions().decisions;
    label("count", "選別 " + count.length + "件 ／ 適温の変更 " + count.filter(d => d.original !== d.target).length + "件");
    $("#catalog").disabled = !!pairs.length;
    label("message", pairs.length ? "下位候補を解消すると、本編用データを保存できます。指示の共有は可能です。" : "");
    $("#share").showModal();
  };
  $("#download").onclick = () => download("flavor-directions.json", instructions());
  $("#catalog").onclick = () => download("flavors.json", { ...data, flavors: adjusted });
  $("#copy").onclick = async () => {
    const text = instructions().decisions.map(d => d.name + "（" + d.id + "） " + d.choice + " " + d.note).join("\n");
    if (!text) return label("message", "先に銘柄を選別してください。");
    try {
      await navigator.clipboard.writeText(text);
      label("message", "コピーしました");
    } catch {
      $("#plain").hidden = false;
      $("#plain").value = text;
      $("#plain").select();
    }
  };
  $("#import").onchange = async event => {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = "";
    try {
      const incoming = readDecisions(JSON.parse(await file.text()), flavors);
      if (Object.keys(decisions).length && !confirm("端末の指示を読み込んだ内容で置き換えますか？")) return;
      decisions = incoming;
      calculate();
      $("#share").close();
      select(Object.keys(decisions)[0] || order[0]);
    } catch (e) { label("message", "読込失敗　" + e.message); }
  };

  try {
    const stored = JSON.parse(localStorage.getItem(storageKey));
    if (stored) {
      decisions = readDecisions(stored, flavors);
      if (order.includes(stored.current)) current = stored.current;
    }
  } catch (e) { label("save", "復元不可　" + e.message); }
  calculate();
  render();
  $("article").hidden = false;
  $("#error").hidden = true;
}

Promise.all([load("../../../data/flavors.json"), load("./sources.json")])
  .then(([data, sources]) => start(data, sources))
  .catch(e => label("error", "読み込めませんでした。リポジトリのルートからプレビューサーバーを起動してください。 " + e.message));
