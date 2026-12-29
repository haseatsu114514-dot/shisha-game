// 画面の文字を、語の途中で折らない（#6356）。
// base.css の word-break: auto-phrase（文節で折る）は Safari が対応しておらず、iPhone では会話以外の文字がどの字の間でも折れていた。
// 対応しているブラウザでも、欄より長い片仮名の名前は途中で折れる（「マウンテンミス／ト」）。
// 表示してみて変な所で折れた文字だけ、折ってよい所に <wbr> を入れた <ph-w> へ置き換え、ほかでは折らせない。
// textContent・innerText は変わらない。1語が欄より長い時は、語の中の切れ目で折り、それでも入らなければ字を少し縮める。
import { inShortGroup, phraseChunks } from "../vn/text.js";

const MIN_FONT = 12; // 読ませる文字の下限（text-style スキル）
const LONG_CODE = /[0-9A-Za-z]{24}/; // 引き継ぎコードなどの文字列。どこで折れてもよい
const WORTH = /[\u3040-\u30ff\u3400-\u9fff]|[0-9A-Za-z][0-9A-Za-z,.]{4}/;
// 自分で行を組む文字（会話本文とスポットライトの説明。選ぶ場面の問いかけ .ask は組まれない）と、文字として読ませない物
// VSの短い操作ラベルは棚の折り返しと個別の行指定を使う。棚を出した直後に文節で測り直さない。
const OWN_LINES = ".vt-text:not(.ask > .vt-text), .vt-inner, .vn-text, .vn-inner, .vtc-tut-text, ph-w, ruby, script, style, textarea, option, noscript, #vt-measure"
  + ", .versus :is(.vtc-say-text, .vtc-leaf-name, .vtc-genres, .vtc-vs-flavor, .vtc-mix-list, .vtc-mix-ok)";
const KATAKANA = /[ァ-ヴー]/, WORD = /[0-9A-Za-z]/;
// 前の語から離さない数字と記号（「ミント 1」「5 / 9」）と、空白の後ろの金額（「歩合 1,500円・」）。後ろに単位の付く数字（「3個」）は別の語
const FIGURE_HEAD = /^(\s*[0-9０-９:：=＝×→／/・,.%％]+\s*$|\s*[0-9０-９,.]+\s*[:：／/]\s*(?![0-9０-９])|\s+¥?[0-9０-９,.]+円?\s*(?:[・／]\s*|$))(.*)$/s;
const FIGURE_NEXT = /^\s*(?:[0-9０-９,.]+\s*(?:[:：=＝×→／/・,%％]|\s|$)|[:：=＝×→／/・,%％])|^\s+¥?[0-9０-９,.]+円?\s*(?:[・／]|\s|$)/;
const PUNCTUATION = /[\s、。，．・！？!?…‥」』）】〉》♪♡→]/g;
const LINE_END = /^[、。，．・！？!?…‥ー〜」』）】〉》♪♡]/; // 行の頭に置かない字
// 閉じかっこ・英数字の後ろに残った助詞（「『設定』／の説明」「（S）／が全3走」）。後ろに平仮名が続く時は語の頭かもしれないので「の」「を」だけ
const PARTICLE = /^(\s?(?:[のを]|(?:から|まで|より|[がにはでともへや])(?![ぁ-ゖー]))、?)(.*)$/s;
// 長い片仮名を分ける、後ろ側の語。
const TAILS = ("ペパーミント ミント ミスト シェーク シェイク ウォーター シトラス フロスト ローズ キャンディ フルーツ ペッパー ミックス ムスク ヘイヴン サマー フリー グァバ " +
  "ティー グレープ レモン オレンジ チェリー グミ シナモン アップル グラス チョコ チョコレート ナッツ バター シロップ ソース バニラ ミルク コーヒー コーラ ラテ スパイス ハニー " +
  "ハガル リッド タヌキッシュ プラス ボウル ファンネル アマバースト ストレート ロング パイプ トング スカッシュ ジェラート タルト ケーキ クッキー プリン ムース パフェ パンチ ポンチ ソーダ クリーム フロート " +
  "カフェ ラウンジ ランド タイム カード ノート スタンプ セット ボーナス モード モデル タイプ レシピ ゲージ ボタン ロール シート コール アート ナンバー マスター スロット ゲーム バトル バーサス " +
  "スタッフ チャンス スパート オーダー エンド ホール パーティー ポップコーン シーシャ チェーン プレイヤー フレーバー マネジメント システム").split(" ").sort((a, b) => b.length - a.length);

const cached = (make, map = new Map()) => (text) => {
  if (!map.has(text)) { if (map.size > 2000) map.clear(); map.set(text, make(text)); }
  return map.get(text);
};

/** 片仮名の続きを、後ろ側の語で分ける。「ブルーベリーミント」→ ブルーベリー・ミント。 */
function katakanaParts(run) {
  const tail = run.length > 5 && !TAILS.includes(run) && TAILS.find((word) => run.endsWith(word) && run.length - word.length > 1);
  return tail ? [...katakanaParts(run.slice(0, -tail.length)), tail] : [run];
}
/** 1文節の中で、欄に入らない時だけ折ってよい所。短すぎる断片は作らない。katakana は片仮名の続きの分け方。 */
const splitter = (katakana) => cached((chunk) => {
  const runs = chunk.match(/[ァ-ヴー]+|[ぁ-ゖ]+|[一-龠々〆]+|[0-9A-Za-z.,]+|\s+|[^ァ-ヴーぁ-ゖ一-龠々〆0-9A-Za-z.,\s]+/g) || [chunk];
  const parts = [];
  let last = "";
  runs.forEach((run, i) => {
    const [first, ...rest] = KATAKANA.test(run) ? katakana(run) : [run];
    // 送り仮名・助詞・記号・数字の後ろの単位・片仮名に付く1字（「シーシャ台」「レモン味」）は、前の語から離さない
    const starts = KATAKANA.test(run) || /^[（「『〈【A-Za-z]/.test(run)
      || /[一-龠]/.test(run) && (/[のがをにはでとたなへも・＋／：]$/.test(last) || /[ァ-ヴーA-Za-z]$/.test(last) && (run.length > 1 || /^[ぁ-ゖ]/.test(runs[i + 1] || "")));
    if (!starts || /[（「『〈【]$/.test(last)) parts.push((parts.pop() || "") + first);
    else parts.push(first);
    parts.push(...rest);
    last = run;
  });
  return tidy(parts, 2);
});
export const wordParts = splitter(katakanaParts);
const words = splitter((run) => [run]);
const AMOUNT = /^(.*\S)(\s+(?:¥[0-9０-９,.]+|[0-9０-９,.]+円)\s*[・／]?\s*)$/s;
/** 1段だけ細かく分ける。金額の前、かっこの中の文節、語の境の順で、片仮名の語の中は最後（「育てた／マウンテンミスト専用ハガル」）。 */
const finer = (piece) => AMOUNT.exec(piece)?.slice(1)
  || [phraseChunks(piece).length > 1 ? [piece] : phraseChunks(piece, true), words(piece)].find((parts) => parts.length > 1) || wordParts(piece);
const dictionary = typeof Intl?.Segmenter === "function" ? new Intl.Segmenter("ja", { granularity: "word" }) : null;
// 文節の途中で折る時に、次の行の頭へ送ってよい語（「道のり／でした」「待つことも／できる」）
const HEADS = /^(?:です|でし|だっ|だろ|でき|なら|なっ|なる|いい|いる|くだ|くれ|もら|よう|こと|もの|ほし|みた|みる|みせ|ある|あり|あっ|する|して|しま|され|させ|つい|ため|とき|ところ|うち|どこ|かも)/;
const COPULA = /^でし[たょ]/; // 辞書は「で・した」と分ける。「道のりで／した？」にしない
const NDESU = /^ん(?:です|でし|だ)/, AFTER_N = /[いうくるたな]ん$/; // 「じゃないん／です」ではなく「じゃない／んです」
/** 欄より長い文節を、辞書の語の境で2つに分ける。上の語の前か、助詞の後ろを選び、なければ真ん中に近い境。 */
const halves = cached((piece) => {
  const cuts = (dictionary ? [...dictionary.segment(piece)] : [])
    .map(({ index, segment }) => ({ at: index, head: piece.slice(0, index), rest: piece.slice(index), segment }))
    .filter(({ head, rest, segment }) => size(head) > 1 && size(rest) > 1 && !LINE_END.test(rest) && !/^\s*[×=＝：]/.test(rest) && !/[×=＝]\s*$/.test(head)
      && !(AFTER_N.test(head) && NDESU.test("ん" + rest))
      && (COPULA.test(rest) || NDESU.test(rest) && AFTER_N.test(head + "ん") || !/^(?:[っゃゅょん]|[のをがにはでとへもやかねよ]$)/.test(segment)) && !(/で$/.test(head) && COPULA.test("で" + rest)))
    .sort((a, b) => Math.abs(piece.length / 2 - a.at) - Math.abs(piece.length / 2 - b.at));
  const cut = cuts.find(({ head, rest }) => HEADS.test(rest) || NDESU.test(rest) || /[のをがにはでとへもか、]$/.test(head) && /^[^ぁ-ゖ]/.test(rest)) || cuts[0];
  return cut ? [cut.head, cut.rest] : [piece];
});
/** 折ってよい所で区切った断片。数字や記号だけの断片は、前の語に付ける（「ミント 1」「炭は3個」）。 */
export const phrasePieces = cached((text) => (text.match(/[^\n]*\n|[^\n]+$/g) || [text]).flatMap((line) => {
  const pieces = [];
  // 見出しの「：」の後ろは切れ目（「10：00」のように数字が続く時は切らない）
  const sections = line.match(/(?:[^：]|：(?=[0-9０-９\s]))*：?/g).filter(Boolean);
  for (let chunk of sections.flatMap((section) => phraseChunks(section))) {
    const before = (pieces.at(-1) || "").trimEnd(), gap = (pieces.at(-1) || "").slice(before.length);
    // 数字や助詞を前の語へ付けるかは、間の空白も合わせて見る
    if (gap && (FIGURE_HEAD.test(gap + chunk) || PARTICLE.test(gap + chunk))) { pieces[pieces.length - 1] = before; chunk = gap + chunk; }
    const [, tied = "", word = ""] = before && FIGURE_HEAD.exec(chunk)
      || (/^\s/.test(chunk) || /[」』）】〉》0-9A-Za-z%％]$/.test(before)) && PARTICLE.exec(chunk)
      || [, , chunk];
    if (tied) pieces.push(pieces.pop() + tied);
    if (word) pieces.push(word);
  }
  return tidy(pieces, 1);
}));
const size = (part) => part.replace(PUNCTUATION, "").length;
/** 1字だけの断片は次の語へ、最後の短い断片は前の語へ付ける（「…削り出しの／台」にしない）。 */
function tidy(parts, shortest) {
  const out = [];
  for (const part of parts) out.push(out.length && size(out.at(-1)) < 2 ? out.pop() + part : part);
  while (out.length > 1 && size(out.at(-1)) <= shortest) out.push(out.splice(-2).join(""));
  return out;
}

const range = globalThis.document?.createRange?.();
/** 文字の先頭から end 字までが、いくつの行にまたがるか。 */
function rows(node, end = node.length) {
  range.setStart(node, 0);
  range.setEnd(node, end);
  let count = 0;
  for (const rect of range.getClientRects()) if (rect.width > .01 && rect.height > .01) count++;
  return count;
}
/** ブラウザが折った位置（次の行の先頭の字）。 */
function foldsOf(node, count) {
  const folds = [];
  let from = 0;
  for (let row = 1; row < count; row++) {
    let low = from + 1, high = node.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (rows(node, mid) > row) high = mid; else low = mid + 1;
    }
    from = low - 1;
    folds.push(from);
  }
  return folds;
}
/**
 * 空白や句読点の後ろで折れているか。短いかっこの中、1字の後の「・」（「ダ・シルヴァ」）、数字だけや助詞からの行（「ミント／5」「（赤）／は6点」）、
 * 閉じかっこや句読点からの行（「でした？／』。」）は数えない。
 */
function soft(text, at) {
  const before = text.slice(0, at), after = text.slice(at);
  if (inShortGroup(text, at) || FIGURE_NEXT.test(/\s$/.test(before) ? " " + after : after) || LINE_END.test(after) || /[」』）】〉》]$/.test(before) && PARTICLE.test(after)) return false;
  return /^\s/.test(after) || /(?:[\s、。，．／：…！？!?」』）】〉》]|[^\s・（「『]{2}・)$/.test(before);
}
/** その折り方を直すか。折ってよい所のほかで折れている時と、最後の行に1字だけ残る時。 */
function needsWrap(text, folds) {
  const starts = new Set();
  phrasePieces(text).reduce((at, piece) => { starts.add(at); return at + piece.length; }, 0);
  return text.slice(folds.at(-1)).replace(PUNCTUATION, "").length === 1
    || folds.some((at) => !starts.has(at) && !soft(text, at) && !(WORD.test(text[at - 1]) && WORD.test(text[at]) && LONG_CODE.test(text)));
}

const wrapped = new WeakMap(); // 元の文字（<ph-w> の先頭の断片にして残す）→ { host, text, head, mine }
const sources = new WeakMap(); // <ph-w> → 元の文字
const seen = new WeakMap(); // 文字を入れた箱 → 前に測った時の幅
let tries = new WeakMap(); // 箱 → 幅が変わって測り直した回数。隣どうしで幅を取り合って終わらない時は、途中でやめる
const watched = new Set(); // sizes で見張っている箱
let observer = null, sizes = null, moved = false;
let stage = null, view = null, stageHidden = false; // 舞台の外枠と、画面に合わせて拡大縮小する中身

// 文字の部品を作り直さずに使い回す所（sheet-mirror.js）が見比べるのに使う。
/** 元の文字の代わりに置いてある要素。包んでいなければ、その文字自身。 */
export const phraseHost = (node) => wrapped.get(node)?.host || node;
/** phraseHost の逆。 */
export const phraseSource = (node) => sources.get(node) || node;
/** 折る前の全文。 */
export function phraseText(node) {
  const now = wrapped.get(node);
  return now && node.data === now.head ? now.text : node.data;
}

/** 入れた部品を外して、元の1つの文字に戻す。持ち主が書き換えた後（changed）なら、先頭の断片と同じ文字でも新しい文字を残す。 */
function restore(node, changed = false) {
  const { host, text, head, mine } = wrapped.get(node), kept = host.contains(node);
  moved = true;
  wrapped.delete(node);
  if (!changed && node.data === head) node.data = text;
  for (const part of mine) if (part !== node) part.remove(); // 持ち主がよそへ移した文字は、移した先に残す
  host.replaceWith(...new Set(kept ? [node, ...host.childNodes] : host.childNodes));
}
// 書式は要素に直接付ける。シャドウDOM（ラクダレース・フロア営業）や iframe（DJなど）でも、CSS を足さずに効く
function make(name, style) {
  const node = document.createElement(name);
  node.style.cssText = style;
  return node;
}
const breakLine = () => document.createElement("wbr");
function fold(node) {
  const text = node.data;
  const pieces = phrasePieces(text);
  const host = make("ph-w", "word-break: keep-all; overflow-wrap: anywhere");
  moved = true;
  node.replaceWith(host);
  node.data = pieces[0];
  host.append(node, ...pieces.slice(1).flatMap((piece) => [breakLine(), piece]));
  tighten(host);
  wrapped.set(node, { host, text, head: node.data, mine: [...host.childNodes] });
  sources.set(host, node);
}
const width = (one) => one.getBoundingClientRect().width;
/** one が room に入るまで host の字を縮める。least まで縮めても入らなければ、元の大きさに戻す。 */
function shrink(host, one, room, least) {
  const before = host.style.fontSize;
  let size = parseFloat(getComputedStyle(host).fontSize);
  while (size > least && width(one) > room) {
    size = Math.max(least, Math.min(size - .3, Math.floor(size * room / width(one) * 10) / 10));
    host.style.fontSize = `${size}px`;
  }
  if (width(one) <= room) return true;
  host.style.fontSize = before;
  return false;
}
/**
 * まだ途中で折れる断片を直す。1行に入る長さなら、折らせない箱（ph-n）に入れて次の行へ送る。
 * 欄より長ければ語の切れ目で分ける。名前などの1語が入らなければ、入るまで字を縮める。
 */
function tighten(host) {
  const style = getComputedStyle(host), horizontal = style.writingMode.startsWith("horizontal");
  const box = blockOf(host), inner = getComputedStyle(box), flexible = /flex|grid/.test(inner.display);
  const least = MIN_FONT / (view?.contains(box) ? width(view) / view.offsetWidth : 1);
  // 札の題のような短い文は、1文節が少しだけ長いなら1割まで縮める（「休みたいの／かも」にしない）
  const gentle = horizontal && host.textContent.length < 15 && Math.max(least, parseFloat(style.fontSize) * .9);
  const loose = new Set();
  for (let turn = 0; turn < 8; turn++) { // 1つ直すと行がずれて、ほかの断片が新しく折れることがある
    const broken = [...host.childNodes].filter((piece) => {
      const count = piece.nodeType === 3 && !loose.has(piece) ? rows(piece) : 1;
      return count > 1 && foldsOf(piece, count).some((at) => !soft(piece.data, at));
    });
    if (!broken.length) return;
    // はみ出しを隠す箱は、端数だけ広くても「…」になるので余裕を見ない
    const room = !horizontal ? 0 : (inner.overflowX === "visible" ? .5 : 0) + (flexible ? width(host)
      : (box.clientWidth - parseFloat(inner.paddingLeft) - parseFloat(inner.paddingRight)) * (width(box) / (box.offsetWidth || 1)));
    for (const piece of broken) {
      const one = make("ph-n", "white-space: nowrap");
      piece.replaceWith(one);
      one.append(piece);
      if (horizontal && width(one) <= room) continue;
      let parts = finer(piece.data);
      if (parts.length < 2 && gentle && shrink(host, one, room, gentle)) continue;
      if (parts.length < 2 && /[ぁ-ゖ]{2}/.test(piece.data)) parts = halves(piece.data); // 文の途中なら、字は縮めない
      if (parts.length < 2 && horizontal) {
        if (shrink(host, one, room, least)) continue;
        parts = halves(piece.data);
      }
      if (parts.length < 2) loose.add(piece);
      piece.data = parts[0];
      one.replaceWith(piece, ...parts.slice(1).flatMap((part) => [breakLine(), part]));
    }
  }
}

function blockOf(node) {
  let at = node.parentElement;
  while (at && /^(inline|contents)$/.test(getComputedStyle(at).display)) at = at.parentElement;
  return at;
}
const ignored = (node) => !(node.parentElement instanceof HTMLElement) || node.length < 2 || !WORTH.test(node.data)
  || !!node.parentElement.closest(OWN_LINES) || (stageHidden && stage?.contains(node));
function textsIn(root) {
  if (root.nodeType === 3) return ignored(root) ? [] : [root];
  if (root.nodeType !== 1 && root.nodeType !== 11 || stageHidden && stage?.contains(root)) return [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), found = [];
  while (walker.nextNode()) if (!ignored(walker.currentNode)) found.push(walker.currentNode);
  return found;
}

function settle(box) {
  const width = box.clientWidth;
  if (!box.isConnected) { sizes.unobserve(box); watched.delete(box); return; }
  if (!width || seen.get(box) === width) return;
  const count = (tries.get(box) || 0) + 1;
  tries.set(box, count);
  if (count > 20) return;
  for (const host of box.querySelectorAll("ph-w")) if (wrapped.has(sources.get(host)) && blockOf(host) === box) restore(sources.get(host));
  for (const node of textsIn(box)) {
    if (blockOf(node) !== box) continue;
    const lines = rows(node);
    if (lines > 1 && needsWrap(node.data, foldsOf(node, lines))) fold(node);
  }
  seen.set(box, box.clientWidth);
}
/** 自分で入れた分は、変化として受け取らない。 */
function quietly(run) {
  collect(observer.takeRecords());
  run();
  observer.takeRecords();
}
/** 文字の入った箱を測り直してもらう。ResizeObserver は見張り始めた箱を必ず1回知らせるので、次の描画の直前、配置が決まった後に測れる。 */
function ask(nodes) {
  const boxes = new Set();
  for (const node of nodes) if (node.isConnected) boxes.add(blockOf(node));
  boxes.delete(null);
  for (const box of boxes) {
    seen.delete(box);
    tries.delete(box);
    sizes.unobserve(box);
    sizes.observe(box);
    watched.add(box);
  }
  return boxes;
}
/** 折り直すと箱の大きさが変わる。見張ったまま変えるとブラウザが「ResizeObserver loop」のエラーを出すので、次の描画まで見張りを外す。 */
function rest() {
  for (const box of watched) sizes.unobserve(box);
  requestAnimationFrame(() => {
    for (const box of watched) if (box.isConnected) sizes.observe(box); else watched.delete(box);
  });
}
function collect(records) {
  const nodes = [], changed = new Set(records.filter(({ type }) => type === "characterData").map(({ target }) => target));
  for (const { type, target, removedNodes, addedNodes } of records) {
    if (type === "characterData") {
      if (wrapped.has(target)) quietly(() => restore(target, true));
      nodes.push(...textsIn(target));
    }
    // 持ち主が元の文字だけを付け替えたり外したりしたら、残りの断片も片付ける
    for (const node of removedNodes) if (wrapped.has(node) && !wrapped.get(node).host.contains(node)) quietly(() => restore(node, changed.has(node)));
    for (const node of addedNodes) if (node.isConnected) nodes.push(...textsIn(node));
  }
  if (nodes.length) ask(nodes);
}

/** 今すぐ直す。文字の高さを測ってから大きさを決める部品が、測る前に呼ぶ。 */
export function wrapPhrases(root) {
  if (!observer) return;
  collect(observer.takeRecords());
  const boxes = ask(textsIn(root));
  quietly(() => boxes.forEach(settle));
}

const roots = new Set(); // 見ている範囲（WeakRef。閉じた遊びのシャドウDOMを残さない）
/** ページごとに一度呼ぶ。文字が増えた・変わった時と、箱の幅が変わった時に測り直す。シャドウDOMは、作った時にその根を渡す。 */
export function installPhraseWrap(root = document.body) {
  if (typeof ResizeObserver === "undefined" || typeof WeakRef === "undefined" || !range?.getClientRects) return;
  if (!observer) start();
  observer.observe(root, { subtree: true, childList: true, characterData: true });
  roots.add(new WeakRef(root));
  ask(textsIn(root));
}
function start() {
  stage = document.getElementById("viewport");
  view = document.getElementById("stage");
  observer = new MutationObserver(collect);
  sizes = new ResizeObserver((entries) => {
    const boxes = new Set(entries.map((entry) => entry.target));
    // 縦の外枠が代わりに描いている間、元の舞台は表示されない。戻った時にまとめて測る
    if (boxes.delete(stage)) {
      stageHidden = !stage.clientWidth;
      ask(textsIn(stage));
    }
    moved = false;
    quietly(() => boxes.forEach(settle));
    if (moved) rest();
  });
  if (stage) sizes.observe(stage);
  addEventListener("resize", () => { tries = new WeakMap(); });
  document.fonts?.addEventListener?.("loadingdone", () => {
    for (const ref of roots) if (ref.deref()) ask(textsIn(ref.deref())); else roots.delete(ref);
  });
}
