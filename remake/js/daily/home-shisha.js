import { notifyMastery, notifyPracticeLemon } from "../core/mastery-notice.js";
import { gainFlavorExperience, masteryLabel } from "../core/flavor-mastery.js";
// 寝る前の一服（家シーシャ・#638 オーナー依頼）。昼と夜に行動したうえでの“ちょい足し”で、行動の枠は使わない。
// 一日の終わり（帰宅のあと・就寝の前）に聞く。自分の葉を12g決めたら、あとは短い場面が進む。
// くつろいで研究する場（HSN04）: 好きに組み合わせて味の特徴を覚え、組み合わせと割合がレシピの目安に合うとレシピ帳に載る
// （HSN05・判定は home-research.js。近い時は「もう少し○○を」と気づく・HSN06）。見つけたレシピはレシピ帳からも作れる。
// 育つのは配合したフレーバーの熟練度だけ。ステータスは増えず、基本の消費体力は24。
import { homeRigFile } from "../core/scene-art.js";
import { DB, img } from "../core/data.js";
import { state, save } from "../core/state.js";
import { growthLesson, shishaStamina } from "../core/growth-effects.js";
import { addStamina, staminaAfter, maxStamina } from "../core/stats.js";
import { conditionForRatio } from "../core/condition.js";
import { coldRisk } from "../core/illness.js";
import { el } from "../core/util.js";
import { modal, toast } from "../core/ui.js";
import { emit } from "../core/bus.js";
import { play, vnTest } from "../vn/engine.js";
import { flavorStock, addFlavorStock, ownedFlavorIds } from "./shop.js";
import { markNotedMixTried } from "./cafe-ideas.js";
import { evaluateMix, goldenLabel, MIX_BASE_SCORE } from "../craft/steps.js";
import { homeTrials, rememberHomeTrial } from "../core/growth-memory.js";
import { ownRecipes, ownRecipeOf, sameMix } from "../core/own-recipes.js";
import { keepOwnRecipe } from "./own-recipe.js";
import { homeRecipeIdea, learnHomeIdea } from "./recipe-encounters.js";
import { rememberedRatio, isSampleRecipe } from "../core/recipe-book.js";
import { HOME_GRAMS, mixPercents, recipeGrams } from "../craft/mix-ratio.js";
import { homeRig, homeRigXp } from "./home-rig.js";
import { tasteDistant } from "./taste-distant.js";
import { settleResearch } from "./home-research.js";
import { homeCharcoal, homeCoalsReady, useHomeCoals, coalStock, HOME_SHISHA_COALS } from "../core/coal-stock.js";
import { newSession, openBench, waitBenchReady, scoreStep } from "../craft/session.js";
import { stepSetup, stepPack, stepPlace } from "../craft/steps.js";
import { stepWater } from "../craft/water-view.js";
import { runHoles } from "../craft/holes.js";
import { runHeat } from "../craft/heat.js";
import { stepSteamTime } from "../craft/steps.js";
import { runSteamDodge } from "../craft/steam.js";
import { runPull, runCare } from "../craft/pull.js";
import { retireScreen } from "../core/ui.js";
import { isRainy } from "./weather.js";

export { HOME_GRAMS };
export const HOME_STAMINA = -24;
/**
 * 雨の夜の一台（2026-12-11 オーナー「雨の日は作るのは難しいけど、うまく作れたら報われる日」・RNY02）: 雨の日は湿気で熱が入りにくい
 * （craft/steam-climate.js）。作りパートまで作って、吸い出しを適温で出せたら、熟練度の育ちがこの倍になる。
 */
export const HOME_RAIN_MASTERY = 1.5;
/** 作りパートまでの一台が、雨の夜の上乗せに届いたか（雨の日に、吸い出しを適温で出せた）。 */
export const homeRainBonus = (rainy, cs) => !!rainy && !!cs?.pullDone && !cs.failed && cs.pull?.inZone === true;
// 寝る前の一服。卓上台は窓辺、ほかはラグの上へ寄る（core/scene-art.js の HOME_SHISHA_BG）
export const HOME_BG = "res://assets/backgrounds/bg_home_shisha_night.png";

const leafName = (id) => String(DB.flavorById?.[id]?.short_name || DB.flavorById?.[id]?.name || id).split(" ").pop();
const familyOf = (id) => DB.flavorById?.[id]?.family || id;
const dayKey = (s) => `${s.chapter || 1}:${s.day}`;

/** 内部の手応え区分。会話のフレーバー感想には使わない。 */
export function tasteOf(info) {
  if (info?.score >= MIX_BASE_SCORE) return "great";
  if ((info?.score || 0) >= 80) return "fine";
  return "meh";
}

/** レシピ帳から作るときの配合（12g）。黄金比があればそれで、なければ割合の目安（ratio）、どちらも無ければ最初の葉を主役に 2:1:1…。在庫が足りなければ null */
export function recipeMix(recipe, { stockOf = flavorStock, owned = ownedFlavorIds(), entry } = {}) {
  if (!recipe?.flavors?.length) return null;
  const grams = recipeGrams(recipe.flavors, recipe.golden || rememberedRatio(recipe, entry), HOME_GRAMS);
  if (!grams) return null;
  const mix = {};
  for (const [i, fam] of recipe.flavors.entries()) {
    // 同じ系統の銘柄のうち、いちばん在庫のある葉を使う
    const id = owned.filter((x) => familyOf(x) === fam).sort((a, b) => stockOf(b) - stockOf(a))[0];
    if (!id || stockOf(id) < grams[i]) return null;
    mix[id] = grams[i];
  }
  return mix;
}

/** 今夜聞くか。台があり、葉が12gと炭が3個あり、今日まだ吸っておらず、大会前夜でなく、現在体力が緑で、消耗後に風邪リスクがない */
export function homeShishaOffer(s = state, { eve = false, coals = true } = {}) {
  const rig = homeRig(s);
  if (!rig || eve || s.flags?._home_shisha_day === dayKey(s)) return null;
  const stock = ownedFlavorIds().reduce((sum, id) => sum + flavorStock(id), 0);
  if (stock < HOME_GRAMS) return null;
  // 炭は消耗品（COAL01・「家シーシャは３個使用」）。足りない夜は聞かない
  if (coals && !homeCoalsReady(s)) return null;
  if (conditionForRatio(s.stamina / maxStamina({ forCondition: true })).health !== "green") return null;
  if (coldRisk(staminaAfter(shishaStamina(s, HOME_STAMINA)) / maxStamina({ forCondition: true }))) return null;
  return rig;
}

/** 炭だけが足りなくて家シーシャができない夜か（その夜に一度だけ知らせる） */
export const homeShishaCoalShort = (s = state, { eve = false } = {}) => !homeShishaOffer(s, { eve }) && !!homeShishaOffer(s, { eve, coals: false });

/** 一服の結果を反映する（葉を減らす・体力・聞いた配合の記録）。呼び出し側は同じ同期処理で成長も付与してから保存する */
export function applyHomeShisha(mix, rig, s = state, { grantMastery = true, fromBook = false } = {}) {
  const entries = Object.entries(mix || {});
  if (s.flags._home_shisha_day === dayKey(s) || entries.some(([id, g]) => !DB.flavorById[id] || !Number.isFinite(g) || g <= 0 || flavorStock(id) < g)
      || entries.reduce((sum, [, g]) => sum + g, 0) !== HOME_GRAMS || !homeCoalsReady(s)) return null;
  const coals = useHomeCoals(s);
  if (!coals) return null;
  for (const [id, g] of entries) addFlavorStock(id, -g);
  addStamina(shishaStamina(s, HOME_STAMINA));
  // 台ごとの経験値（卓上台6・大会公式モデル7.5・店の台7〜9）。能力・センスは増やさない。
  const masteryGains = grantMastery ? gainFlavorExperience(s, mix, rig.xp || homeRigXp(rig.id) || 6, DB.flavorById) : [];
  s.flags._home_shisha_day = dayKey(s);
  const again = homeTrials(s, DB.flavorById).some(trial => sameMix(trial.mix, mix));
  if (!fromBook) rememberHomeTrial(s, mix, DB.flavorById);
  // つむぎの「安心できる色」: 花の葉（floral 系統。ローズなど）を混ぜた夜。旧セーブのため保存名（_home_lavender_sleep）は維持する。
  if (s.slot >= 1 && growthLesson(s, "M-S3") && entries.some(([id]) => DB.flavorById[id]?.category === "floral")) {
    s.flags._home_lavender_sleep = dayKey(s);
  }
  const info = evaluateMix({ mode: "home", mix, equip: { bowl: s.equip?.bowl || "silicone_bowl" } });
  const taste = tasteOf(info);
  markNotedMixTried(s, info.recipe);
  // 研究（HSN05・HSN06）: 味が遠い間（第2章の味覚不調）は、割合の手応えも分からないので進めない
  const research = tasteDistant(s) ? null : settleResearch(s, mix);
  return { info, taste, masteryGains, research, coals, mix: { ...mix }, again };
}

/**
 * 吸い終わった後に、名前をつけて残すか聞く一杯か（RCP01）。自分で2種類以上を組んだ、まだ名前の無い一杯だけ。
 * レシピ帳から作った夜・もう名前のあるレシピと同じ配合・少し前にも試した同じ配合（一度聞いている）・味が遠い間は聞かない。
 * 聞かない時も、MENU のレシピ帳の「家の試作」からいつでも名前をつけられる。
 */
export function asksOwnName(result, s = state, { fromBook = false } = {}) {
  if (!result || fromBook || result.again || Object.keys(result.mix).length < 2 || tasteDistant(s)) return false;
  const named = result.info.recipe;
  return !(named && (s.recipes?.[named.id] || isSampleRecipe(named))) && !ownRecipeOf(s, result.mix, DB.flavorById);
}

// ---------------------------------------------------------------- 画面

const INTROS = {
  home_rig_set: ["部屋の明かりを落とし、卓上台に今日の葉を詰める。", "一日の終わり。小さな台に今日の葉を詰める。", "寝る前の家シーシャを組む。"],
  home_rig_pro: ["本番と同じ台に今日の葉を詰める。手の感覚が、そのまま残る。", "一日の終わり。大会と同じ台で家シーシャを組む。"],
  stand_stainless: ["ステンレスの台に今日の葉を詰める。引きが軽く、味の輪郭がよく分かる。", "一日の終わり。自分で選んだ台で家シーシャを組む。"],
  stand_walnut: ["くるみ材の台に今日の葉を詰める。煙がなめらかに通っていく。", "一日の終わり。手になじむ木の台で家シーシャを組む。"],
  stand_custom: ["特注の台に今日の葉を詰める。煙の通り道まで、手に合わせてある。", "一日の終わり。一番いい台で、今日の葉と向き合う。"],
};
// data/flavors.json の説明に沿った一口の気づき。技法・温度・分量の講評はしない。
// 銘柄固有の味はfamilyでまとめず、同系統でも別の感想にする。
const FLAVOR_IMPRESSIONS = {
  white_gummy_bear: "パイナップルみたいな、やわらかい甘さなんだ",
  red_gummy_bear: "ベリーの甘酸っぱさがあるんだな",
  cola: "スパイスと柑橘がコーラらしく香るんだな",
  raspberry: "甘さだけじゃなく、酸味もはっきりしてる",
  cassis: "黒い実の酸味と渋みがぎゅっと詰まってる",
  pistachio: "青い香ばしさに、穏やかな甘さがある",
  gum_cinnamon: "ガムの甘さにシナモンの刺激が重なるんだ",
  bombshell: "ベリーと花の香りが重なるんだな",
  white_musk: "白い花みたいな香りがやわらかく残る",
  dark_earlgrey: "紅茶の香りがはっきり立つんだな",
  siga: "葉巻みたいな重い香りなんだな",
  nightside_blast_mint: "鋭い清涼感があるんだな",
  mint: "冴えのある清涼感なんだな",
  double_apple: "アニスとリコリスが重なると、りんごみたいに香るんだな",
  blueberry: "ブルーベリーの果実らしい香りなんだな",
  strawberry: "想像した苺の甘さとは違う。繊細な味なんだ",
  vanilla: "厚みのある、丸い甘さなんだな",
  pineapple: "明るいパイナップルの香りが立つんだな",
  coconut: "甘い余韻が長く残るんだな",
  mango: "トロピカルな甘みが広がるんだな",
  nightside_earlgrey: "ベルガモットの紅茶香が長く残るんだな",
  nightside_earlgrey_release: "ベルガモットの紅茶香がするんだな",
  grape: "熟したぶどうみたいな甘さなんだな",
  rose: "薔薇の華やかな香りが残るんだな",
  peach: "やわらかい桃の甘みが広がるんだな",
  orange: "柑橘の酸味と果実の甘さがあるんだな",
  lemon: "きりっとした酸味なんだな",
  watermelon: "みずみずしい果汁みたいな味なんだな",
  guava: "独特の甘酸っぱさがあるんだな",
  dragonfruit: "見た目より穏やかな甘みなんだな",
  kiwi: "酸味がはっきりしてるんだな",
  melon: "濃厚な甘みがあるんだな",
  banana: "クリーミーな甘さなんだな",
  lychee: "上品な甘みに、ほのかな花の香りがある",
  cool_mint: "ひときわ強い清涼感なんだな",
  peppermint_shake: "ミントの冷たさにミルクみたいな甘さもある",
  ice_grape: "ぶどうの甘酸っぱさと冷たさが重なるんだな",
  ice_lemon: "レモンの酸味に冷涼感が重なるんだな",
  death_by_ice: "突き抜けるような冷涼感なんだな",
  blueberry_mint: "ベリーの果実感にミントの清涼感もある",
  frozen_citrus: "柑橘の酸味と冷涼感が重なるんだな",
  cardamom: "独特のスパイスの香りなんだな",
  cinnamon: "温かみのあるスパイスの香りなんだな",
  clove: "重厚なスパイスの香りなんだな",
  basil: "青い爽やかさとスパイス感があるんだな",
  anise: "ダブルアップルにも使われる、独特の香りだ",
  licorice: "独特の甘苦さが残るんだな",
  nutmeg: "ほんのり甘いスパイスの香りなんだな",
  black_pepper: "ピリッとした辛みがあるんだな",
  ginger: "じんわりした生姜の辛みなんだな",
  lavender: "やさしく残るハーブの香りなんだな",
  jasmine: "上品な花の香りなんだな",
  chamomile: "穏やかなハーブの甘みなんだな",
  sakura: "桜餅みたいな甘い香りなんだな",
  lily: "凛とした百合の花の香りなんだな",
  white_rose: "やわらかい薔薇の甘い香りが残るんだな",
  violet_rose: "深みのある薔薇の香りなんだな",
  gardenia: "濃密で甘い花の香りなんだな",
  chocolate: "甘さとビターな香りがあるんだな",
  dark_chocolate: "苦みの奥に甘さがあるんだな",
  caramel: "焦がし砂糖みたいな濃い甘さなんだな",
  cotton_candy: "綿菓子みたいなふわっとした甘さなんだな",
  mountain_mist: "レモンとライムの軽い酸味なんだな",
  popcorn: "香ばしさと甘さが一緒に来るんだな",
  hazelnut: "ナッツの香ばしさに、ほのかな甘みもある",
  cappuccino: "ミルクの甘さとコーヒーの苦みが重なるんだ",
  coffee: "焙煎した豆の深い苦みなんだな",
  espresso: "ぎゅっと凝縮した苦みと香りなんだな",
  black_tea: "紅茶の渋みと落ち着いた香りなんだな",
  absal_earlgrey: "ベルガモットの柑橘香に紅茶の渋みもある",
  lemon_tea: "落ち着いた紅茶の香りにレモンの酸味もある",
  afsahr_strawberry: "華やかな苺の香りが立つんだな",
  spring_water: "香水みたいな香りに、爽やかな後味もある",
  grapefruit: "皮のほろ苦さが、酸味のあとに残るんだな",
  honey: "とろりとした蜂蜜の甘さが広がるんだな",
  milk: "まろやかな甘さが、煙をやわらかくするんだな",
  cherry: "濃い赤い実の甘酸っぱさなんだな",
  passion_fruit: "華やかな酸味と南国の香りが強いんだな",
  lime: "レモンより青くて、後味が短いんだな",
  biscuit: "焼いた小麦の香ばしさに、バターの甘さがある",
};
// 味覚不調の判定は daily/taste-distant.js（大会での配合の発見・HSN10 と共通）。ここからも読めるよう出し直す
export { tasteDistant };

/** 場面の台本（地の文＋はじめの心の声）。全角48字以内・手動改行なし */
export function homeShishaDialogue(result, rig, random = Math.random, { distant = false, rainy = false, idea = null } = {}) {
  // くじ限定の台（KJ05）は元の台（base）の地の文を使う
  const intros = INTROS[rig.id] || INTROS[DB.equipById?.[rig.id]?.base] || INTROS.home_rig_set;
  const impressions = distant ? ["（……香りが遠い。今は味の輪郭をうまく受け取れない）"]
    : Object.entries(result.mix || {}).filter(([, g]) => Number.isFinite(g) && g > 0)
      .map(([id]) => `（${leafName(id)}。${FLAVOR_IMPRESSIONS[id] || "どんな味か、またゆっくり確かめたい"}）`);
  // 縦画面の一服は吸い口の動きに合わせて炭と水を鳴らす。文字送りでは重ねない。
  const timed = globalThis.document?.documentElement?.dataset?.vt === "on";
  const lines = [{ speaker: "", face: "", text: intros[Math.floor(random() * intros.length)] },
    ...(timed ? [] : [{ type: "sfx", id: "coalPlace" }, { type: "sfx", id: "bubbling" }]),
    ...(impressions.length ? impressions : ["（今夜の味を、またゆっくり確かめたい）"]).map(text => ({ speaker: "hajime", face: "normal", text }))];
  const image = result.info?.recipe?.impression;
  if (!distant && image) lines.push({ speaker: "hajime", face: "normal", text: `（……なんだろう。今、${image}を思い出した）` });
  if (!distant) lines.push(...researchLines(result.research, result.mix));
  // 今夜とは別の一台が浮かぶ夜（RCE06・daily/recipe-encounters.js）。独り言が長くならないよう、雨の一言は次の夜に回す
  if (idea && !distant) lines.push(...idea.lines);
  // 雨の夜は、味が違う気がする（RNY03。本当かどうかは言い切らない）
  else if (rainy && !distant) lines.push({ speaker: "hajime", face: "normal", text: "（雨の夜は、なんだかうまい気がする。……気のせいかな）" });
  lines.push({ type: "sfx", id: "crackle" });
  lines.push({ speaker: "hajime", face: "normal", text: distant
    ? "（また香りを感じられる日に。片付けたら今日は寝よう）"
    : "（この味の感触、覚えておこう。片付けたら今日は寝よう）" });
  // 会話の間だけ夜の曲に替え、終わったら元の曲へ戻る。味覚不調の章は ch2 の既存曲に合わせる
  const bgm = distant ? "bgm_taste_distant" : "kansetsu_shomei_to_black_coffee";
  // 背景は窓辺の卓の寄りで、台は会話の帯より上の天板に置いてある（#2447 item10 の持ち上げ lift_scene_props は要らない）
  return { dialogue_id: "home_shisha_night", metadata: { bg: HOME_BG, bgm }, lines };
}

/** 研究の手応え（HSN05・HSN06）。見つけた・近い・組み合わせは合っている、の一言。全角48字以内・手動改行なし。
 * 自力の発見は「正解に着いた」ではなく、好きに組んだ一杯が名前のある組み合わせと重なった、という言い方にする（RCP02）。
 * 近い・組み合わせの気づきは、ヒントを聞いた一台だけに届く（home-research.js・RCP03）。 */
export function researchLines(research, mix = {}) {
  if (!research?.recipe) return [];
  const leaves = Object.keys(mix).filter((id) => mix[id] > 0);
  const list = leaves.map(leafName).join("と");
  const names = leaves.length <= 3 && list.length <= 24 ? list : "重ねた香り";
  const say = (text, face = "normal") => ({ speaker: "hajime", face, text });
  if (research.level === "found") {
    return research.hinted
      ? [say(`（${names}。試したかったのは、この感じだ）`, "surprise"), say(`（レシピ帳に「${research.recipe.name}」と書いておこう）`, "smile")]
      : [say(`（${names}。これ、もう名前があるのか）`, "surprise"), say(`（「${research.recipe.name}」か。レシピ帳に書いておこう）`, "smile")];
  }
  if (research.level === "near") {
    return [research.short ? say(`（次は${leafName(research.short)}を多めにしたら、どんな香りになるだろう）`)
      : say(`（次は${leafName(research.long)}を控えめにして、ほかの葉の香りを引き立ててみるか）`)];
  }
  return [say(`（${names}。次は配分を変えてみても面白そうだ）`)];
}

/** 本編の舞台を使う検査用。縦だけの時はこの表を組まない。 */
function mixTable(ids, mix, change) {
  const totalLine = el("p.home-mix-total", { dataset: { test: "home-mix-total" } });
  const rows = ids.map((id) => {
    const g = el("b.home-mix-g", { text: "0g" });
    const ratio = el("span.home-mix-ratio", { dataset: { test: `home-ratio-${id}` } });
    const row = el("div.home-mix-row", { dataset: { flavor: id } }, [
      el("span.home-mix-name", { text: `${leafName(id)}（残り${flavorStock(id)}g） ${masteryLabel(state, id, DB.flavorById)}` }),
      el("button.fr-btn", { text: "−", "aria-label": `${leafName(id)}を1g減らす`, dataset: { test: `home-minus-${id}` }, onclick: () => change(id, -1) }),
      g,
      el("button.fr-btn", { text: "＋", "aria-label": `${leafName(id)}を1g足す`, dataset: { test: `home-plus-${id}` }, onclick: () => change(id, 1) }),
      ratio,
    ]);
    return { id, g, ratio, row };
  });
  const body = el("div.home-mix", [el("p", { text: "自分の葉を1gずつ。合計12gで一服する。" }), ...rows.map((r) => r.row), totalLine]);
  function redraw(total) {
    const pct = mixPercents(mix);
    for (const r of rows) { r.g.textContent = `${mix[r.id] || 0}g`; r.ratio.textContent = mix[r.id] ? `${pct[r.id]}%` : ""; }
    totalLine.textContent = `合計 ${total}g ／ ${HOME_GRAMS}g`;
    const ok = body.closest(".modal-box")?.querySelector('[data-test="home-mix-ok"]');
    if (ok) ok.disabled = total !== HOME_GRAMS;
  }
  return { body, redraw };
}

/** 自分で配合する（合計12gちょうど）。決めたら mix、やめたら null */
async function chooseMix(initial = {}) {
  const ids = ownedFlavorIds().filter((id) => flavorStock(id) > 0);
  const mix = { ...initial };
  const total = () => Object.values(mix).reduce((a, b) => a + b, 0);
  const ok = { label: "これで吸う", value: true, primary: true, test: "home-mix-ok" };
  let table;
  function refresh() {
    ok.disabled = total() !== HOME_GRAMS;
    table?.redraw(total());
  }
  function change(id, delta) {
    const next = (mix[id] || 0) + delta;
    if (next < 0 || next > flavorStock(id) || (delta > 0 && total() >= HOME_GRAMS)) return;
    if (next) mix[id] = next; else delete mix[id];
    refresh();
  }
  const picked = modal({ title: "家シーシャ", className: "home-shisha-dialog",
    verticalSheet: { home: { mode: "mix", ids, mix, change } },
    body: () => {
      table = mixTable(ids, mix, change);
      return table.body;
    },
    options: [ok, { label: "やめる", value: false, test: "home-mix-cancel" }] });
  refresh();
  return (await picked) && total() === HOME_GRAMS ? { ...mix } : null;
}

/** 家で使える試作とレシピ。試作と自分の一杯は、銘柄も含めてそのまま戻せるものだけ。 */
function homeOptions() {
  const owned = ownedFlavorIds();
  const inStock = ({ mix }) => Object.entries(mix).every(([id, g]) => owned.includes(id) && flavorStock(id) >= g);
  const own = ownRecipes(state, DB.flavorById).reverse();
  const options = homeTrials(state, DB.flavorById).filter(inStock)
    .map(({ day, mix }, index) => ({ name: `家の試作 DAY ${day}`, id: `trial-${index}`, mix, trial: true }))
    .filter(({ mix }) => !own.some(entry => sameMix(entry.mix, mix)));
  // 自分で名前をつけた一杯。銘柄もそのまま戻す
  options.push(...own.filter(inStock).map(({ id, name, mix }) => ({ id, name, mix, own: true })));
  for (const r of DB.recipes || []) {
    if (!state.recipes?.[r.id] && !isSampleRecipe(r)) continue;
    const mix = recipeMix(r, { owned, entry: state.recipes[r.id] });
    if (mix) options.push({ name: r.name, id: r.id, golden: r.golden, mix });
  }
  return options;
}

async function chooseRecipe(current, entries) {
  const options = entries.map(({ name, id }) => ({ label: name, value: id, test: `home-recipe-${id}` }));
  const id = await modal({ title: "家シーシャ：レシピ帳から作る", className: "home-shisha-dialog", body: "自分の葉で作れる試作とレシピ。",
    verticalSheet: { home: { mode: "recipes", entries } },
    options: [...options, { label: "戻る", value: null, test: "home-recipe-back" }] });
  if (!id || !current()) return null;
  const recipe = entries.find(entry => entry.id === id);
  const mix = recipe?.mix;
  if (!mix || Object.entries(mix).some(([leaf, g]) => flavorStock(leaf) < g)) {
    toast("葉の残量が変わった。もう一度選ぼう");
    return null;
  }
  const stock = Object.entries(mix).map(([id, g]) => {
    const before = flavorStock(id);
    const label = `${DB.flavorById[id].short_name || DB.flavorById[id].name}：${g}g使用 → 残り${before - g}g`;
    return { id, g, before, label };
  });
  const before = state.stamina, after = staminaAfter(shishaStamina(state, HOME_STAMINA)), maximum = maxStamina({ forCondition: true });
  const condition = (n) => conditionForRatio(n / maximum).label;
  const conditionText = `${growthLesson(state, "M-B5") ? "肩の力を抜いて、体力を節約。" : "体力を使う。"}体調：${condition(before)} → ${condition(after)}`;
  const body = () => el("div", { dataset: { test: "home-recipe-confirm" } }, [
    el("p", { text: `自分の葉を合計${HOME_GRAMS}g使う。炭は${HOME_SHISHA_COALS}個（残り${coalStock(homeCharcoal())}個 → ${coalStock(homeCharcoal()) - HOME_SHISHA_COALS}個）。`, dataset: { test: "home-recipe-coals" } }),
    el("ul", stock.map(({ id, g, label }) => el("li", {
      text: label,
      dataset: { test: `home-recipe-leaf-${id}`, flavor: id, grams: g },
    }))),
    el("p", { text: conditionText, dataset: { test: "home-recipe-condition" } }),
  ]);
  const confirmed = await modal({ title: `家シーシャ：${recipe.name}`, className: "home-shisha-dialog", body,
    verticalSheet: { home: { mode: "confirm", name: recipe.name, stock, conditionText } },
    options: [
      { label: "この葉で吸う", value: true, primary: true, test: "home-recipe-confirm-ok" },
      { label: "アレンジする", value: "edit", test: "home-recipe-edit" },
      { label: "戻る", value: false, test: "home-recipe-confirm-back" },
    ] });
  if (!confirmed || !current()) return null;
  // 確認した銘柄・残量・体調のままで決定する。表示中の変更後に別の葉へ差し替えない。
  if (stock.some(({ id, before }) => flavorStock(id) !== before) || state.stamina !== before
      || maxStamina({ forCondition: true }) !== maximum || staminaAfter(shishaStamina(state, HOME_STAMINA)) !== after) {
    toast("葉の残量か体調が変わった。もう一度選ぼう");
    return null;
  }
  return { mix, edit: confirmed === "edit" };
}

let coalNoticeDay = null;
const HOME_CRAFT_STEPS = [["setup", "SETUP"], ["mix", "MIX"], ["pack", "PACK"], ["holes", "FOIL"],
  ["place", "SET"], ["heat", "HEAT"], ["steam", "STEAM"], ["pull", "PULL"],
  ["care1", "調整1回目"], ["care2", "調整2回目"]];

/** 家の配合をそのまま作業台へ渡す。葉・炭・体力は applyHomeShisha で一度だけ使う。作り終えたら作業台の一台（cs）、途中で止まったら null。 */
async function craftHomeShisha(mix, coals, owner) {
  const cs = newSession("home");
  cs.venue = "home";
  cs.eventTitle = "HOME SHISHA";
  cs.eventNote = "寝る前の一台";
  cs.mix = { ...mix };
  cs.mixInfo = evaluateMix(cs);
  cs.homeCoalTypes = Object.entries(coals).flatMap(([id, count]) => Array(count).fill(id));
  cs.coalsUsed = HOME_SHISHA_COALS;
  openBench(cs, { steps: HOME_CRAFT_STEPS });
  await waitBenchReady(cs);
  const current = () => state === owner;
  const steps = [stepSetup, stepWater, async () => scoreStep(cs, "mix", cs.mixInfo.score),
    stepPack, runHoles, stepPlace, runHeat, stepSteamTime, runSteamDodge,
    runPull, (session) => runCare(session, { round: 1 }), (session) => runCare(session, { round: 2 })];
  for (const step of steps) {
    if (!current() || cs.failed) break;
    await step(cs);
  }
  retireScreen();
  return current() && cs.pullDone && !cs.failed ? cs : null;
}
/** 一日の終わりに呼ぶ。吸ったら true（行動の枠は使わない） */
export async function runHomeShisha({ eve = false } = {}) {
  // 自動で進めるテスト（会話のターボ）では聞かない。通しプレイが配合の画面で止まらないように（中身は home_shisha.mjs で確かめる）
  if (vnTest.turbo) return false;
  const rig = homeShishaOffer(state, { eve });
  if (!rig) {
    // 炭だけが足りない夜は、なぜ聞かれないのかを一度だけ知らせる（保存はしない）
    if (homeShishaCoalShort(state, { eve }) && coalNoticeDay !== `${state.cycleId}:${dayKey(state)}`) {
      coalNoticeDay = `${state.cycleId}:${dayKey(state)}`;
      toast(`装備中の炭が${HOME_SHISHA_COALS}個そろわないので、今夜の家シーシャはお休み。炭は Dr.fookah で買える`, { kind: "warn" });
    }
    return false;
  }
  const owner = state;
  const night = dayKey(owner), slot = owner.slot;
  const rainy = isRainy();
  const current = () => state === owner && dayKey(state) === night && state.slot === slot
    && homeShishaOffer(state, { eve })?.id === rig.id;
  let mix = null, makeCraft = false, fromBook = false;
  while (!mix) {
    if (!current()) return false;
    const entries = homeOptions();
    const cost = `葉${HOME_GRAMS}g・${DB.equipById[homeCharcoal(owner)]?.name || "フラット炭"}${HOME_SHISHA_COALS}個（残り${coalStock(homeCharcoal(owner))}個）${growthLesson(owner, "M-B5") ? "。肩の力を抜いて、体力を節約。" : "と体力を使う。"}`;
    const rain = rainy ? "雨の夜は湿気で熱が入りにくい。適温に仕上げると、熟練度が多めに育つ。" : "";
    const how = await modal({ title: "寝る前の家シーシャ", className: "home-shisha-dialog",
      verticalSheet: { home: { mode: "setup", name: rig.name, cost, rain } },
      body: () => {
        const rigArt = homeRigFile(rig.id);
        return el("div.home-shisha-setup", [
          rigArt ? el("img", { src: img("ui/scene_props/" + rigArt), alt: "" }) : null,
          el("div", [el("b", { text: rig.name }), el("p", { text: "明かりを落として、葉の缶を並べる。今夜はどの香りにしよう。" }),
            el("small", { dataset: { test: "home-shisha-cost" }, text: cost }),
            rain ? el("small.home-shisha-rain", { dataset: { test: "home-shisha-rain" }, text: rain }) : null]),
        ]);
      },
      options: [
        { label: "葉を選んで作る（配合だけ）", value: "mix", primary: true, test: "home-shisha-mix" },
        { label: "葉を選んで作る（作りパートまで）", value: "craft", test: "home-shisha-craft" },
        ...(entries.length ? [{ label: "レシピ帳から作る", value: "recipe", test: "home-shisha-recipe" }] : []),
        { label: "今日は寝る", value: null, test: "home-shisha-skip" },
      ] });
    if (!how || !current()) return false;
    const picked = how === "recipe" ? await chooseRecipe(current, entries) : null;
    if (how === "recipe" && !picked) continue;
    fromBook = !!picked && !picked.edit;
    mix = fromBook ? picked.mix : await chooseMix(picked?.mix);
    makeCraft = how === "craft";
    if (!current()) return false;
  }
  const result = applyHomeShisha(mix, rig, state, { grantMastery: !makeCraft, fromBook });
  // 消費・実施済み印・成長を、会話や再読み込みを挟む前に一括で保存する。
  if (!result) return false;
  save();
  notifyPracticeLemon(owner, result.mix);
  if (makeCraft) {
    const crafted = await craftHomeShisha(mix, result.coals, owner);
    if (crafted && state === owner) {
      result.rainBonus = homeRainBonus(rainy, crafted);
      const budget = (rig.xp || homeRigXp(rig.id) || 6) * (result.rainBonus ? HOME_RAIN_MASTERY : 1);
      result.masteryGains = gainFlavorExperience(owner, mix, budget, DB.flavorById);
      save();
    }
  }
  if (result.info.golden === "hit") toast(`✨ 黄金比！ ${goldenLabel(result.info.recipe)}`, { kind: "good", se: "twinkle" });
  if (result.research?.level === "found") toast(`📖 ${result.info.recipe ? "レシピ帳に書き加えた" : "配合の勘で発見"}「${result.research.recipe.name}」`, { kind: "good", se: "page" });
  if (result.rainBonus) toast("☔ 雨の夜に適温で仕上げた。熟練度が多めに育つ", { kind: "good" });
  // 今夜の配合でレシピを見つけた・ヒントの一台に近づいた夜は、別の一台を重ねない
  const idea = result.research ? null : await homeRecipeIdea(result.mix, { rain: rainy });
  if (state !== owner) return true;
  const read = await play(homeShishaDialogue(result, rig, Math.random, { distant: tasteDistant(), rainy, idea }));
  if (state !== owner) return true;
  const notifyIdea = idea && read && !read.cancelled ? learnHomeIdea(owner, idea) : null;
  if (notifyIdea) save();
  // 自動で進める検査（ターボ）では聞かない
  if (!vnTest.turbo && asksOwnName(result, owner, { fromBook })) {
    await keepOwnRecipe(result.mix);
    if (state !== owner) return true;
  }
  notifyIdea?.();
  notifyMastery(result.masteryGains, result.mix);
  save();
  return true;
}
