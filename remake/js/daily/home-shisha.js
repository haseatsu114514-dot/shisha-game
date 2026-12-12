import { masteryLeaf, notifyMastery } from "../core/mastery-notice.js";
import { gainFlavorExperience, masteryLabel, masteryDelta } from "../core/flavor-mastery.js";
// 寝る前の一服（家シーシャ・#638 オーナー依頼）。昼と夜に行動したうえでの“ちょい足し”で、行動の枠は使わない。
// 一日の終わり（帰宅のあと・就寝の前）に聞く。自分の葉を12g決めたら、あとは短い場面が進む。
// くつろいで研究する場（HSN04）: 好きに組み合わせて味の特徴を覚え、組み合わせと割合がレシピの目安に合うとレシピ帳に載る
// （HSN05・判定は home-research.js。近い時は「もう少し○○を」と気づく・HSN06）。見つけたレシピはレシピ帳からも作れる。
// 育つのは配合したフレーバーの熟練度だけ。消費は自分の葉12gだけ。
import { homeRigFile } from "../core/scene-art.js";
import { DB, img } from "../core/data.js";
import { state, save } from "../core/state.js";
import { growthLesson } from "../core/growth-effects.js";
import { el } from "../core/util.js";
import { modal, toast } from "../core/ui.js";
import { play, vnTest } from "../vn/engine.js";
import { flavorStock, addFlavorStock, ownedFlavorIds } from "./shop.js";
import { markNotedMixTried } from "./cafe-ideas.js";
import { evaluateMix } from "../craft/steps.js";
import { mixPercents } from "../craft/mix-ratio.js";
import { homeRig, homeRigXp } from "./home-rig.js";
import { tasteDistant } from "./taste-distant.js";
import { HOME_GRAMS, settleResearch, splitHomeLeaves } from "./home-research.js";
import { isRainy } from "./weather.js";

export { HOME_GRAMS };
// 窓辺のローテーブルの寄り。その夜に使う台を天板の真ん中に置く（core/scene-art.js の HOME_SHISHA_BG）
export const HOME_BG = "res://assets/backgrounds/bg_home_shisha_night.png";

const leafName = (id) => String(DB.flavorById?.[id]?.short_name || DB.flavorById?.[id]?.name || id).split(" ").pop();
const familyOf = (id) => DB.flavorById?.[id]?.family || id;
const dayKey = (s) => `${s.chapter || 1}:${s.day}`;

/** 内部の手応え区分。会話のフレーバー感想には使わない。 */
export function tasteOf(info) {
  if (info?.count === 1 && info.score >= 80) return "great";
  if (info?.recipe && info.score >= 95) return "great";
  if ((info?.score || 0) >= 80) return "fine";
  return "meh";
}

/** レシピ帳から作るときの配合（12g）。黄金比があればそれで、なければ割合の目安（ratio）、どちらも無ければ最初の葉を主役に 2:1:1…。在庫が足りなければ null */
export function recipeMix(recipe, { stockOf = flavorStock, owned = ownedFlavorIds() } = {}) {
  if (!recipe?.flavors?.length) return null;
  const table = recipe.golden || recipe.ratio;
  const weights = table ? recipe.flavors.map((f) => table[f] || 0) : recipe.flavors.map((_, i) => (i === 0 ? 2 : 1));
  const total = weights.reduce((a, b) => a + b, 0);
  if (!(total > 0)) return null;
  // 最大剰余法で合計を必ず12gに
  const raw = weights.map((w) => (HOME_GRAMS * w) / total);
  const grams = raw.map(Math.floor);
  raw.map((r, i) => [r - grams[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1])
    .slice(0, HOME_GRAMS - grams.reduce((a, b) => a + b, 0)).forEach(([, i]) => { grams[i] += 1; });
  const mix = {};
  for (const [i, fam] of recipe.flavors.entries()) {
    // 同じ系統の銘柄のうち、いちばん在庫のある葉を使う
    const id = owned.filter((x) => familyOf(x) === fam).sort((a, b) => stockOf(b) - stockOf(a))[0];
    if (!id || stockOf(id) < grams[i]) return null;
    mix[id] = grams[i];
  }
  return mix;
}

export function homeShishaOffer(s = state, { eve = false } = {}) {
  const rig = homeRig(s);
  if (!rig || eve || s.flags?._home_shisha_day === dayKey(s)) return null;
  const stock = ownedFlavorIds().reduce((sum, id) => sum + flavorStock(id), 0);
  return stock >= HOME_GRAMS ? rig : null;
}

const homeMasteryBudget = rig => rig.xp || homeRigXp(rig.id) || 6;

// 途中の配合も、すでに入れた分だけを12gの予算から見積もる。系統の合算・心得・上限は本番と共通。
export function homeMasteryPreview(mix, rig, s = state) {
  const copy = { ...s, flavorMastery: { ...s.flavorMastery } };
  const grams = Object.values(mix).reduce((sum, g) => sum + g, 0);
  const gains = gainFlavorExperience(copy, mix, homeMasteryBudget(rig) * (grams / HOME_GRAMS), DB.flavorById);
  return gains.map(gain => {
    const id = masteryLeaf(mix, gain.id);
    const delta = masteryDelta(gain);
    const rank = gain.level > gain.before ? ` ★${gain.before}→★${gain.level}` : "";
    return `${leafName(id)} ${delta ? "+" + delta : "MAX"}${rank}`;
  });
}

/** 葉・熟練度・研究をここで一度だけ反映する。会話と演出からは加算しない。 */
export function applyHomeShisha(mix, rig, s = state) {
  const entries = Object.entries(mix || {});
  if (s !== state || !rig || s.flags._home_shisha_day === dayKey(s)
      || entries.some(([id, g]) => !DB.flavorById[id] || !Number.isInteger(g) || g <= 0 || flavorStock(id) < g)
      || entries.reduce((sum, [, g]) => sum + g, 0) !== HOME_GRAMS) return null;
  for (const [id, g] of entries) addFlavorStock(id, -g);
  const masteryGains = gainFlavorExperience(s, mix, homeMasteryBudget(rig), DB.flavorById);
  s.flags._home_shisha_day = dayKey(s);
  if (s.slot >= 1 && growthLesson(s, "M-S3") && entries.some(([id]) => familyOf(id) === "lavender")) {
    s.flags._home_lavender_sleep = dayKey(s);
  }
  const info = evaluateMix({ mode: "home", mix, equip: { bowl: s.equip?.bowl || "silicone_bowl" } });
  const taste = tasteOf(info);
  markNotedMixTried(s, info.recipe);
  // 研究（HSN05・HSN06）: 味が遠い間（第2章の味覚不調）は、割合の手応えも分からないので進めない
  const research = tasteDistant(s) ? null : settleResearch(s, mix);
  return { info, taste, masteryGains, research, mix: { ...mix } };
}

// ---------------------------------------------------------------- 画面

const INTROS = {
  home_rig_set: ["窓辺の卓上台で、ひと口吸う。", "水の音を聞きながら吸う。"],
  home_rig_pro: ["大会と同じ台で、のんびり吸う。", "今夜は時間を気にせず吸う。"],
  stand_stainless: ["銀色の台で、静かにひと口吸う。", "窓の外を眺めて、ひと口吸う。"],
  stand_walnut: ["くるみ材の台で、ゆっくり吸う。", "灯りを落として、ひと口吸う。"],
  stand_custom: ["特注の台で、ゆっくり吸う。", "特注の台で、静かにひと口吸う。"],
};
// data/flavors.json に沿った香りの覚え書き。同じ系統でも、銘柄による違いを残す。
const FLAVOR_NOTES = {
  white_gummy_bear: "パインに似た甘さ",
  red_gummy_bear: "ベリーの甘酸っぱさ",
  cola: "柑橘とスパイスの香り",
  raspberry: "くっきりした酸味",
  cassis: "深い甘酸っぱさ",
  pistachio: "青い香ばしさ",
  gum_cinnamon: "甘さの奥の刺激",
  bombshell: "森を思わせる木の香り",
  white_musk: "白い花の余韻",
  dark_earlgrey: "はっきりした紅茶の香り",
  siga: "葉巻のような重い香り",
  nightside_blast_mint: "鋭い清涼感",
  mint: "すっと抜ける清涼感",
  double_apple: "アニスとリコリスの香り",
  blueberry: "くっきりした果実感",
  strawberry: "ほのかな甘さ",
  vanilla: "丸みのある甘さ",
  pineapple: "明るい果実の香り",
  coconut: "長く続く甘い余韻",
  mango: "南国の果実の甘み",
  nightside_earlgrey: "ベルガモットの余韻",
  nightside_earlgrey_release: "ベルガモットの香り",
  grape: "熟したぶどうの甘さ",
  rose: "華やかな花の香り",
  peach: "やわらかな甘み",
  orange: "甘みの中の酸味",
  lemon: "きりっとした酸味",
  watermelon: "みずみずしい果汁感",
  guava: "独特の甘酸っぱさ",
  dragonfruit: "穏やかな甘み",
  kiwi: "はっきりした酸味",
  melon: "濃い甘み",
  banana: "クリーミーな甘さ",
  lychee: "ほのかな花の香り",
  cool_mint: "強い清涼感",
  peppermint_shake: "ミルクの甘み",
  ice_grape: "冷たい甘酸っぱさ",
  ice_lemon: "冷たい酸味",
  death_by_ice: "突き抜ける冷たさ",
  blueberry_mint: "涼しい果実感",
  frozen_citrus: "冷たい柑橘の香り",
  cardamom: "独特のスパイスの香り",
  cinnamon: "温かみのある香り",
  clove: "重いスパイスの香り",
  basil: "青く爽やかな香り",
  anise: "ダブルアップルに似た香り",
  licorice: "後に残る甘苦さ",
  nutmeg: "ほんのり甘い香り",
  black_pepper: "ぴりっとした辛み",
  ginger: "じんわり残る辛み",
  lavender: "やさしいハーブの香り",
  jasmine: "上品な花の香り",
  chamomile: "穏やかなハーブの甘み",
  sakura: "桜餅に似た香り",
  lily: "凛とした百合の香り",
  white_rose: "やわらかい花の甘み",
  violet_rose: "濃い花の香り",
  gardenia: "濃い花の甘み",
  chocolate: "甘さとほろ苦さ",
  dark_chocolate: "苦みの奥の甘さ",
  caramel: "焦がし砂糖の甘さ",
  cotton_candy: "ふわっとした甘さ",
  mountain_mist: "柑橘の軽い酸味",
  popcorn: "甘い香ばしさ",
  hazelnut: "ナッツの香ばしさ",
  cappuccino: "ミルクの甘みと豆の苦み",
  coffee: "焙煎した豆の苦み",
  espresso: "ぎゅっと濃い苦み",
  black_tea: "紅茶の渋み",
  absal_earlgrey: "柑橘の香りと渋み",
  lemon_tea: "紅茶に混じる酸味",
  dobaj_double_apple: "クリーミーな甘さ",
  absal_double_apple: "強いアニスの香り",
  dobaj_mint: "飴みたいな甘さ",
  absal_mint: "ハーブの苦み",
  afsahr_strawberry: "華やかな苺の香り",
  spring_water: "香水に似た香り",
  grapefruit: "皮のほろ苦さ",
  honey: "とろりとした甘さ",
  milk: "まろやかな甘さ",
  cherry: "濃い甘酸っぱさ",
  passion_fruit: "華やかな酸味",
  lime: "青く鋭い酸味",
  biscuit: "小麦の香ばしさ",
};

// 二つの香りをひと言で振り返れるよう、長い表現は短くする。
const MIX_NOTES = { mint: "清涼感", lemon: "酸味", double_apple: "アニスの香り", blueberry: "果実感", peach: "甘み" };
function flavorThought(mix) {
  const [first, second] = Object.keys(mix || {}).filter(id => Number.isFinite(mix[id]) && mix[id] > 0)
    .sort((a, b) => mix[b] - mix[a]);
  if (!first || !FLAVOR_NOTES[first]) return "（この香り、またゆっくり確かめたいな）";
  const a = leafName(first);
  if (!second || !FLAVOR_NOTES[second]) return `（${a}って、${FLAVOR_NOTES[first]}があるんだな）`;
  const b = leafName(second);
  const note = MIX_NOTES[first] || FLAVOR_NOTES[first], other = MIX_NOTES[second] || FLAVOR_NOTES[second];
  if (a === b) return `（同じ${a}でも、${note}と${other}。違いが分かってきた）`;
  if (note === other) return `（${a}にも${b}にも、${note}があるんだな）`;
  return `（${a}の${note}に、${b}の${other}が重なるな）`;
}
// 味覚不調の判定は daily/taste-distant.js（大会での配合の発見・HSN10 と共通）。ここからも読めるよう出し直す
export { tasteDistant };

/** 場面の台本（地の文＋はじめの心の声）。全角48字以内・手動改行なし */
export function homeShishaDialogue(result, rig, random = Math.random, { distant = false, rainy = false } = {}) {
  // くじ限定の台（KJ05）は元の台（base）の地の文を使う
  const intros = INTROS[rig.id] || INTROS[DB.equipById?.[rig.id]?.base] || INTROS.home_rig_set;
  const intro = intros[Math.floor(random() * intros.length)];
  const lines = [{ speaker: "", face: "", text: intro + "煙を吐くと、肩の力が抜けた。" },
    { speaker: "hajime", face: "normal", text: distant ? "（……まだ香りが遠いな。今夜は水の音を聞いていよう）" : flavorThought(result.mix) }];
  if (!distant) lines.push(...researchLines(result.research));
  lines.push({ type: "sfx", id: "crackle" });
  lines.push({ speaker: "hajime", face: "normal", text: distant
    ? "（ふう……。少しのんびりできたな。そろそろ寝よう）"
    : rainy ? "（雨音を聞いてると、落ち着くな。そろそろ寝よう）"
    : "（ふう……。またひとつ覚えたな。そろそろ寝よう）" });
  // 会話の間だけ夜の曲に替え、終わったら元の曲へ戻る。味覚不調の章は ch2 の既存曲に合わせる
  const bgm = distant ? "bgm_taste_distant" : "kansetsu_shomei_to_black_coffee";
  // 背景は窓辺の卓の寄りで、台は会話の帯より上の天板に置いてある（#2447 item10 の持ち上げ lift_scene_props は要らない）
  return { dialogue_id: "home_shisha_night", metadata: { bg: HOME_BG, bgm }, lines };
}

/** 研究の手応え（HSN05・HSN06）。見つけた・近い・組み合わせは合っている、の一言。全角48字以内・手動改行なし */
export function researchLines(research) {
  if (!research?.recipe) return [];
  const say = (text, face = "normal") => ({ speaker: "hajime", face, text });
  if (research.level === "found") {
    return [say(`（「${research.recipe.name}」か。この組み合わせ、書いておこう）`, "smile")];
  }
  if (research.level === "near") {
    return [research.short ? say(`（次は${leafName(research.short)}をもう少し足したら、どう変わるかな）`)
      : say(`（次は${leafName(research.long)}を少し控えたら、どう変わるかな）`)];
  }
  return [say("（この組み合わせ、今度は割合を変えて試してみよう）")];
}

/** 自分で配合する（合計12gちょうど）。決めたら mix、やめたら null */
async function chooseMix(rig) {
  const ids = ownedFlavorIds().filter((id) => flavorStock(id) > 0);
  const mix = {};
  const total = () => Object.values(mix).reduce((a, b) => a + b, 0);
  const preview = el("p.home-mix-mastery", { dataset: { test: "home-mix-mastery" } });
  const totalLine = el("p.home-mix-total", { dataset: { test: "home-mix-total" } });
  const rows = ids.map((id) => {
    const g = el("b.home-mix-g", { text: "0g" });
    const ratio = el("span.home-mix-ratio", { dataset: { test: `home-ratio-${id}` } });
    const change = (d) => {
      const next = (mix[id] || 0) + d;
      if (!d || next < 0 || next > flavorStock(id) || total() + d > HOME_GRAMS) return;
      if (next) mix[id] = next; else delete mix[id];
      redraw();
    };
    const row = el("div.home-mix-row", { dataset: { flavor: id } }, [
      el("span.home-mix-name", { text: `${leafName(id)}（残り${flavorStock(id)}g） ${masteryLabel(state, id, DB.flavorById)}` }),
      el("button.fr-btn", { text: "−", "aria-label": `${leafName(id)}を1g減らす`, dataset: { test: `home-minus-${id}` }, onclick: () => change(-1) }),
      g,
      el("button.fr-btn", { text: "＋", "aria-label": `${leafName(id)}を1g足す`, dataset: { test: `home-plus-${id}` }, onclick: () => change(1) }),
      ratio,
    ]);
    row.addEventListener("home-fill", () => change(Math.min(HOME_GRAMS - total(), flavorStock(id) - (mix[id] || 0))));
    return { id, g, ratio, row };
  });
  const redraw = () => {
    const pct = mixPercents(mix); // 比率（#638）: グラムだけでなく今の割合も見せる
    for (const r of rows) { r.g.textContent = `${mix[r.id] || 0}g`; r.ratio.textContent = mix[r.id] ? `${pct[r.id]}%` : ""; }
    preview.textContent = homeMasteryPreview(mix, rig).join(" ／ ");
    totalLine.textContent = `合計 ${total()}g ／ ${HOME_GRAMS}g`;
    const ok = document.querySelector('[data-test="home-mix-ok"]');
    if (ok) ok.disabled = total() !== HOME_GRAMS;
  };
  const body = el("div.home-mix", [el("p", { text: "葉をタップして1gずつ。何種類でも合計12gまで。" }), ...rows.map((r) => r.row), totalLine, preview]);
  body.addEventListener("home-share", ({ detail }) => {
    const leaves = detail.filter(id => ids.includes(id));
    for (const id of Object.keys(mix)) delete mix[id];
    Object.assign(mix, splitHomeLeaves(leaves, flavorStock));
    redraw();
  });
  const picked = modal({ title: "家シーシャ", className: "home-shisha-dialog", body, options: [
    { label: "この葉で一服", value: true, primary: true, test: "home-mix-ok" },
    { label: "戻る", value: false, test: "home-mix-cancel" },
  ] });
  redraw();
  return (await picked) && total() === HOME_GRAMS ? { ...mix } : null;
}

/** レシピ帳から作る。作れるレシピがなければ null */
async function chooseRecipe(current, rig) {
  const options = (DB.recipes || []).filter((r) => state.recipes?.[r.id] && recipeMix(r))
    .map((r) => ({ label: r.name, value: r.id, test: `home-recipe-${r.id}` }));
  if (!options.length) return null;
  const id = await modal({ title: "家シーシャ：レシピ帳から選ぶ", className: "home-shisha-dialog", body: "手持ちの葉で楽しめるレシピ。気になる味を選ぼう。",
    options: [...options, { label: "戻る", value: null, test: "home-recipe-back" }] });
  if (!id || !current()) return null;
  const recipe = DB.recipes.find((r) => r.id === id);
  const mix = recipeMix(recipe);
  if (!mix) {
    toast("葉の残量が変わった。もう一度選ぼう");
    return null;
  }
  const stock = Object.entries(mix).map(([id, g]) => ({ id, g, before: flavorStock(id) }));
  const body = el("div", { dataset: { test: "home-recipe-confirm" } }, [
    el("p", { text: `自分の葉を合計${HOME_GRAMS}g使う。` }),
    el("ul", stock.map(({ id, g, before }) => el("li", {
      text: `${DB.flavorById[id].short_name || DB.flavorById[id].name}：${g}g使用 → 残り${before - g}g`,
      dataset: { test: `home-recipe-leaf-${id}`, flavor: id, grams: g },
    }))),
    el("p", { text: `熟練度 ${homeMasteryPreview(mix, rig).join(" ／ ")}`, dataset: { test: "home-recipe-mastery" } }),
  ]);
  const confirmed = await modal({ title: `家シーシャ：${recipe.name}`, className: "home-shisha-dialog", body,
    options: [
      { label: "この葉で一服", value: true, primary: true, test: "home-recipe-confirm-ok" },
      { label: "戻る", value: false, test: "home-recipe-confirm-back" },
    ] });
  if (!confirmed || !current()) return null;
  // 確認した銘柄・残量のままで決定する。表示中の変更後に別の葉へ差し替えない。
  if (stock.some(({ id, before }) => flavorStock(id) !== before)) {
    toast("葉の残量が変わった。もう一度選ぼう");
    return null;
  }
  return mix;
}

/** 一日の終わりに呼ぶ。吸ったら true（行動の枠は使わない） */
export async function runHomeShisha({ eve = false } = {}) {
  // 自動で進めるテスト（会話のターボ）では聞かない。通しプレイが配合の画面で止まらないように（中身は home_shisha.mjs で確かめる）
  if (vnTest.turbo) return false;
  const rig = homeShishaOffer(state, { eve });
  if (!rig) return false;
  const owner = state;
  const night = dayKey(owner), slot = owner.slot;
  const rainy = isRainy();
  const current = () => state === owner && dayKey(state) === night && state.slot === slot
    && homeShishaOffer(state, { eve })?.id === rig.id;
  let mix = null;
  while (!mix) {
    if (!current()) return false;
    const canRecipe = (DB.recipes || []).some((r) => state.recipes?.[r.id] && recipeMix(r));
    const rigArt = homeRigFile(rig.id);
    const how = await modal({ title: "寝る前の家シーシャ", className: "home-shisha-dialog",
      body: el("div.home-shisha-setup", [
        rigArt ? el("img", { src: img("ui/scene_props/" + rigArt), alt: "" }) : null,
        el("div", [el("b", { text: rig.name }), el("p", { text: "今夜は、どの香りにしよう。" }),
          el("small", { dataset: { test: "home-shisha-cost" },
            text: `葉は合計${HOME_GRAMS}g。使った量に応じて熟練度が上がる。` })]),
      ]),
      options: [
        { label: "自分で分量を決める", value: "mix", primary: true, test: "home-shisha-mix" },
        ...(canRecipe ? [{ label: "レシピ帳から", value: "recipe", test: "home-shisha-recipe" }] : []),
        { label: "今日は寝る", value: null, test: "home-shisha-skip" },
      ] });
    if (!how || !current()) return false;
    mix = how === "recipe" ? await chooseRecipe(current, rig) : await chooseMix(rig);
    if (!current()) return false;
  }
  const result = applyHomeShisha(mix, rig, state);
  // 消費・実施済み印・成長を、会話や再読み込みを挟む前に一括で保存する。
  if (!result) return false;
  save();
  if (result.research?.level === "found") toast(`📖 レシピ帳に書き加えた「${result.research.recipe.name}」`, { kind: "good", se: "page" });
  // 縦画面では、ひと口吸って煙を吐いたところでこの通知を見せる。
  notifyMastery(result.masteryGains, result.mix);
  await play(homeShishaDialogue(result, rig, Math.random, { distant: tasteDistant(), rainy }));
  if (state === owner) save();
  return true;
}
