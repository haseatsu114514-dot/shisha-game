// 審査員・大会実況・自主練の心の声を、いま話す一人だけ左下に表示する。
import { el } from "../core/util.js";
import { displayName, portraitInfo, faceIconUrl, faceFrame } from "../core/data.js";
import { state } from "../core/state.js";
import { evaluationOf, feedbackLine, commentaryLine, tutorialGuide, innerVoiceLine, watchLine } from "./feedback.js";
import { autoWrap } from "../vn/text.js";
import { growthSkill } from "../core/growth-effects.js";
import { imageReady, modal } from "../core/ui.js";

/**
 * 吹き出しと同じ文節単位の改行で、枠の幅に合わせて折る（TH91: 「見なが／ら」のような語の途中の改行を防ぐ）。
 * <br>は textContent に入らないので、読み上げ・判定用の本文はそのまま。
 */
function wrapNote(note) {
  // 縦の蒸らしで裏にある札は本文だけ更新する。再表示時の幅は ResizeObserver が拾う。
  if (note.closest?.(".bench[data-portrait-dodge]")) return;
  const raw = note.dataset.raw ?? note.textContent;
  const size = parseFloat(getComputedStyle(note).fontSize) || 16;
  if (!note.clientWidth) return;
  const limit = Math.max(6, Math.floor(note.clientWidth / size));
  const maxLines = visibleNoteLines(note);
  const signature = `${limit}/${maxLines}`;
  if (note.dataset.limit === signature && note.dataset.wrapped === raw) return;
  note.dataset.limit = signature; note.dataset.wrapped = raw;
  let lines = autoWrap(raw, limit).split("\n");
  // 2行に収まる短い一言は、両側が枠に入るなら最後の読点・句点で折る（「少しずつ／整えよう」より「見ながら、／少しずつ」）。
  if (lines.length === 2 && !raw.includes("\n")) {
    const at = Math.max(...["、", "。", "！", "？"].map((p) => raw.lastIndexOf(p, limit - 1)));
    if (at > 0 && at < raw.length - 1 && raw.length - at - 1 <= limit) lines = [raw.slice(0, at + 1), raw.slice(at + 1)];
  }
  clearTimeout(notePagers.get(note)); notePagers.delete(note);
  const broken = (rows) => rows.flatMap((line, i) => (i ? [el("br"), line] : [line]));
  if (lines.length <= maxLines) {
    delete note.dataset.pages; delete note.dataset.page;
    note.replaceChildren(...broken(lines));
    return;
  }
  // 札に収まらない長い一言（PHN）: 行の右端に「続き」の印の場所を1字ぶん空けて折り直し、同じ場所で数行ずつ送る。
  lines = autoWrap(raw, Math.max(6, limit - 1)).split("\n");
  const count = Math.ceil(lines.length / maxLines), per = Math.ceil(lines.length / count);
  const pages = Array.from({ length: count }, (_, i) => lines.slice(i * per, (i + 1) * per)).filter((rows) => rows.length);
  const nodes = pages.map((rows, i) => el("span.audience-page", { dataset: { on: String(i === 0) } }, broken(rows)));
  note.replaceChildren(...nodes);
  note.dataset.pages = String(pages.length); note.dataset.page = "1";
  let page = 0;
  const show = (next) => {
    page = next % nodes.length;
    nodes.forEach((node, i) => { node.dataset.on = String(i === page); });
    note.dataset.page = String(page + 1);
    schedule();
  };
  // 読む速さ: 1ページ 2.2秒＋1字0.11秒。札が外れたら止める。
  const schedule = () => {
    clearTimeout(notePagers.get(note));
    notePagers.set(note, setTimeout(() => { if (note.isConnected && nodes[0].parentNode === note) show(page + 1); },
      2200 + 110 * pages[page].join("").length));
  };
  note.onpointerdown = () => { if (nodes[0].parentNode === note) show(page + 1); };
  schedule();
}

// 送り中の札と、そのタイマー
const notePagers = new WeakMap();

/**
 * 札に一度に出せる行数。一言の札は下端を固定して上へ伸びるので、行が増えると右上が熱の柱の根元の裏に入り、
 * 1行目の右側が読めなくなる（一枚の舞台。スマホ横で顕著）。柱の根元より下に収まる行数を返す。柱が無い配置では制限しない。
 */
function visibleNoteLines(note) {
  const bench = note.closest?.(".bench"), plate = note.closest?.(".bench-audience"), spine = bench?.querySelector(".bench-right .thermo-housing");
  if (!plate || !spine || !globalThis.document?.body?.classList.contains("craft-stage")) return Infinity;
  // スマホ横持ちは札を低く保つ（PHN17）: 行が増えるほど、札がはじめの絵（手元・シーシャ台）を下から覆う。
  // ふだんは2行、レッスンは札の字の列が細い（1行6字ほど）ので3行まで。超える分は同じ場所で送る。
  const cap = globalThis.document.documentElement?.dataset?.density === "phone" ? (bench.dataset?.mode === "tutorial" ? 3 : 2) : Infinity;
  const plateBox = plate.getBoundingClientRect(), spineBox = spine.getBoundingClientRect();
  if (!plateBox.width || !spineBox.height || spineBox.left > plateBox.right) return cap;
  const style = getComputedStyle(note), k = plateBox.width / (plate.offsetWidth || plateBox.width);
  const line = (parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.3) * k;
  const bottom = plateBox.bottom - (parseFloat(getComputedStyle(plate).paddingBottom) || 0) * k;
  // 1行目が柱の根元の下端より少し（行の3割半）上までなら、字は隠れない（行の上の余白ぶん）
  return Math.min(cap, Math.max(2, Math.floor((bottom - spineBox.bottom) / line + .35)));
}

export function audienceFor(mode, chapter) {
  if (mode === "tournament") return chapter === 3 ? ["sensu", "emil", "dr_charcoal"]
    : chapter === 4 ? ["sensu", "emil", "da_silva"]
    : chapter === 2 ? ["sensu", "samechan", "dr_charcoal"]
    : chapter === 1 ? ["sensu", "uezono", "dr_charcoal"] : [];
  if (mode === "drill") return ["hajime"];
  return mode === "tutorial" || mode === "rehearsal" ? ["sumi"] : [];
}

const STEP_JUDGE = { setup: "dr_charcoal", mix: "uezono", pack: "dr_charcoal", holes: "dr_charcoal", vent: "dr_charcoal", heat: "dr_charcoal", place: "dr_charcoal", steam: "uezono", pull: "uezono", care: "dr_charcoal" };
const STEP_JUDGE_CH3 = { ...STEP_JUDGE, mix: "emil", steam: "emil", pull: "emil", care: "sensu" };
// 第4章 GRAND SMOKE: 世界大会では太陽が準備の手元を見守る。
const STEP_JUDGE_CH4 = { ...STEP_JUDGE_CH3, setup: "da_silva", pack: "da_silva", holes: "da_silva", vent: "da_silva", heat: "da_silva", place: "da_silva" };
const MOODS = { watch: "手元を見守る", nod: "小さくうなずく", concern: "手元を気にかける", think: "静かに考える" };
// 採用済みの顔アイコンと同じ頭部の切り取り（tools/make_face_icons.py の face_box → manifest の faceFrames）。
// 通常絵の x / y / 辺を画像幅で正規化。胴体の中心へ寄せず、表情差分の原画をこの枠へ表示する。
// 2026-11-02 立ち絵の規格（docs/portrait_standard.md）で顔の大きさを測った枠にそろえ、エミルも加えた。
// 2026-11-06 設定で新バージョンの立ち絵を選んでいる時は、新バージョンの絵で測った枠を使う（現行の枠のままだと顔が枠からずれた）。
// 太陽は通常だけ腕を上げていて表情ごとに頭の位置が違うので、ここには入れず本体から枠を決める。
// パッキーだけは実況の顔として巻き毛・目・口・蝶ネクタイに寄せた手調整（画風ごと。新バージョンは本体の外枠の比で写した値）。
const BODY_FRAMED = new Set(["da_silva"]);
const MASCOT_CROPS = { classic: { pakki: [.23549, .40848, .62388] }, new: { pakki: [.24679, .4304, .58246] } };
function faceCrop(portrait) {
  const style = portrait.style || "classic";
  const mascot = MASCOT_CROPS[style]?.[portrait.folder];
  if (mascot) return mascot;
  const box = !BODY_FRAMED.has(portrait.folder) && faceFrame(portrait.folder, style)?.box;
  return box ? box.map((v) => v / 896) : null;
}
const faceFor = (id, mood, kind) => id === "sensu" ? mood === "think" ? "thinking" : "serious"
  : mood === "nod" ? id === "uezono" && ["perfect", "just"].includes(kind) ? "excited" : id === "dr_charcoal" ? "normal" : "smile"
    : mood === "concern" || mood === "think" ? "serious" : "normal";

/** 今この一台を見ている人と実況の、実際に使う表情だけ。 */
export function audienceAssetUrls(cs) {
  const ids = cs.audienceIds || audienceFor(cs.mode, cs.chapter ?? state.chapter);
  if (!ids.length) return [];
  return [...new Set([...ids, ...(cs.mode === "tournament" ? ["pakki"] : [])].flatMap(id =>
    ["watch", "nod", "concern", "think"].flatMap(mood => ["just", "good"].map(kind =>
      portraitInfo(id, faceFor(id, mood, kind))?.src))).filter(Boolean))];
}

function audienceView(cs, ids, recordReception) {
  const image = el("img", { alt: "", draggable: false, decoding: "async" });
  const fallbackName = el("span.audience-face-label", { hidden: true });
  const name = el("figcaption");
  const speaker = el("b.audience-name");
  const person = el("figure.audience-person", { role: "img" }, [el("div.audience-face", [image, fallbackName]), name]);
  const mark = el("b.audience-rating", { hidden: true, dataset: { test: "craft-rating" } });
  const caption = el("span.audience-caption", { text: ids[0] === "hajime" ? "心の声" : "" });
  const reception = recordReception ? el("button.btn.ghost.small", { text:"手応え", title:"ここまでの審査員の受け止め", style:{fontSize:"10px",padding:"1px 4px",minHeight:"0",minWidth:"0",flexShrink:"0"}, disabled:true, dataset:{test:"judge-reception"}, onclick: () => {
    const names = {mix:"配合",holes:"穴あけ",heat:"炭焼き",steam:"蒸らし",pull:"吸い出し",care:"熱管理",care1:"調整1",care2:"調整2",care3:"調整3"};
    const rows = Object.entries(cs.judgeReception || {}).map(([key,r]) => el("p", {text:`${names[key]||key}：${displayName(r.judge,state)} ${evaluationOf(r.score).mark}　${r.text}`}));
    modal({title:"ここまでの審査員の手応え",body:el("div",rows)});
  } }) : null;
  const note = el("p.audience-note", { dataset: { test: "craft-feedback" } });
  const setNote = (text) => { note.dataset.raw = text; delete note.dataset.wrapped; note.textContent = text; wrapNote(note); };
  setNote(ids[0] === "hajime" ? innerVoiceLine("default", "watch") : watchLine(ids[0], "default"));
  if (typeof ResizeObserver === "function") new ResizeObserver(() => wrapNote(note)).observe(note);
  const root = el("aside.bench-audience.audience-single", { "aria-label": cs.mode === "drill" ? "はじめの心の声" : cs.mode === "tournament" ? "審査員と大会実況" : "見守る人", dataset: { test: "craft-audience" } }, [
    el("div.audience-people", [person]), el("div.audience-speech", { "aria-live": "polite" }, [el("div.audience-heading", [mark, speaker, caption, reception]), note]),
  ]);
  const showPerson = (id, mood, kind) => {
    const label = displayName(id, state), portrait = portraitInfo(id, faceFor(id, mood, kind));
    name.textContent = speaker.textContent = label; person.dataset.person = id; person.dataset.mood = mood; root.dataset.speaker = id;
    root.dataset.voice = id === "hajime" ? "inner" : id === "pakki" ? "mc" : "audience";
    person.title = `${label}：${MOODS[mood]}`; person.setAttribute("aria-label", person.title);
    if (portrait) {
      fallbackName.hidden = true;
      image.hidden = false; image.classList.remove("audience-icon"); image.src = portrait.src;
      const crop = faceCrop(portrait);
      if (crop) {
        // 顔の枠を、実際の顔の座（一枚の舞台は56px、旧配置は82px）いっぱいに合わせる（#3815）。
        // 80px決め打ちだと、小さい座では枠の左上だけが写り、顔が右下へずれて見えた。座は正方形なので、上も幅の比で置く。
        const scale = 100 / crop[2];
        image.style.width = `${scale}%`;
        image.style.left = `${-crop[0] * scale}%`;
        image.style.top = `${-crop[1] * scale}%`;
      } else {
        const width = 380;
        image.style.width = `${width}px`;
        image.style.left = `calc(50% - ${portrait.ax * width}px)`;
        image.style.top = `${6 - (1 - portrait.h - portrait.b) * width / portrait.aspect}px`;
      }
    } else {
      const fallback = faceIconUrl(id, state); image.hidden = !fallback;
      if (fallback) image.src = fallback;
      image.classList.add("audience-icon");
      fallbackName.hidden = !!fallback;
      fallbackName.textContent = label;
    }
  };
  audienceAssetUrls(cs).forEach(url => imageReady(url, 15000, { keep: true, pin: true }));
  return { root, showPerson, mark, caption, reception, setNote };
}

// 縦の作業台では見守る人の札・立ち絵を出さない。いま誰が見ているかと、審査員の手応えは同じように記録する。
export function buildAudience(cs, { direct = false } = {}) {
  const ids = cs.audienceIds || audienceFor(cs.mode, cs.chapter ?? state.chapter);
  if (!ids.length) return null;
  const recordReception = cs.mode === "tournament" && growthSkill(state, "K10");
  const view = direct ? null : audienceView(cs, ids, recordReception);
  let primary = ids[0], active = primary, step = "", current = "", changedAt = -Infinity;
  const showPerson = (id, mood, kind = "") => {
    active = id; current = mood; changedAt = performance.now();
    view?.showPerson(id, mood, kind);
  };
  showPerson(active, "watch");
  return {
    root: view?.root,
    setStep(hint, id) {
      step = id;
      let judge = cs.chapter === 4 ? STEP_JUDGE_CH4[id] : cs.chapter === 3 ? STEP_JUDGE_CH3[id] : STEP_JUDGE[id];
      if (cs.chapter === 4 && ids.includes("dr_charcoal") && (id === "heat" || id === "care")) judge = "dr_charcoal";
      if (cs.chapter === 3 && ids.includes("uezono") && id === "mix") judge = "uezono";
      const speakerId = judge === "uezono" && ids.includes("samechan") ? "samechan" : judge;
      primary = ids.includes(speakerId) ? speakerId : ids[0];
      showPerson(primary, "watch");
      if (!view) return;
      const { root, mark, caption, setNote } = view;
      mark.hidden = true; caption.textContent = active === "hajime" ? "心の声" : ""; delete root.dataset.tone;
      setNote(active === "hajime" ? innerVoiceLine(step, "watch") : cs.mode === "tutorial" && active === "sumi"
        ? (hint.startsWith("スミ「") ? hint.slice(3, -1) : tutorialGuide(step) || watchLine("sumi", step))
        : watchLine(active, step));
    },
    say(text) {
      if (cs.mode !== "tournament") return;
      showPerson("pakki", "nod", "good");
      if (!view) return;
      const { root, mark, caption, setNote } = view;
      mark.hidden = true; caption.textContent = "実況"; delete root.dataset.tone;
      setNote(text.replace(/^パッキー「([\s\S]*)」$/, "$1"));
    },
    react(kind, { judge = null, force = false, score = null, text = "", title = "", final = false } = {}) {
      const id = ids.includes(judge) ? judge : ids.includes(active) ? active : primary;
      const positive = ["just", "perfect", "great", "good"].includes(kind), negative = ["bad", "miss", "close", "rough"].includes(kind);
      if (!positive && !negative && kind !== "watch") return;
      const mood = id === "sensu" ? positive ? "think" : "watch" : positive ? "nod" : negative ? "concern" : "watch";
      if (!force && id === active && (mood === current || performance.now() - changedAt < 350)) return;
      showPerson(id, mood, kind);
      if (final && recordReception && Number.isFinite(score)) {
        const key = step === "care" && cs.careRound ? `care${cs.careRound}` : step;
        cs.judgeReception ??= {};
        cs.judgeReception[key] = { judge: id, score, text: text || feedbackLine(id, step, evaluationOf(score)) };
        if (view) view.reception.disabled = false;
      }
      if (!view) return;
      const { root, mark, caption, setNote } = view;
      if (!final) {
        mark.hidden = true; caption.textContent = id === "hajime" ? "心の声" : ""; delete root.dataset.tone;
        setNote(text || (kind === "watch" ? id === "hajime" ? innerVoiceLine(step, "watch") : watchLine(id, step) : commentaryLine(id, step, positive, { tutorial: cs.mode === "tutorial" })));
      } else {
        const evaluation = evaluationOf(score ?? (kind === "just" || kind === "perfect" ? 100 : positive ? 75 : 40));
        mark.hidden = false; mark.textContent = evaluation.mark;
        mark.setAttribute("aria-label", evaluation.label); root.dataset.tone = evaluation.tone;
        caption.textContent = [id === "hajime" ? "心の声" : "", title.replace(/\s*結果$/, "")].filter(Boolean).join("・");
        // 穴あけのレッスンから深さの助言が届いたら、札の最初のページに直し方まで収める。
        const shallowLesson = cs.mode === "tutorial" && id === "sumi" && step === "holes"
          && text && cs.holes?.holeSizes?.shallow > 0;
        setNote(shallowLesson ? "穴が浅いな。少し長く押せ" : text || feedbackLine(id, step, evaluation));
      }
    },
  };
}
