import { scenes, readMood } from "./scenes.js";

// 各行は data/recipes.json の見本。気分に合わせて選ぶ理由は実際の組み合わせごとに用意する。
const menu = {
  fruit: {
    light: {
      reset: ["mix_022", "ベリーの甘みをキウイの酸味で引き締めて。"],
      rest: ["mix_037", "メロンとスイカ。瓜のみずみずしさがじんわり。"],
      talk: ["mix_335", "スイカの中に、ふっと顔を出す苺を探して。"],
      explore: ["leaf_114", "ライチの花っぽさに、柑橘のほろ苦さをひとさじ。"],
    },
    medium: {
      reset: ["mix_325", "キウイに南国の酸味を重ねて、鮮やかなひと口に。"],
      rest: ["leaf_110", "桃の丸い甘みに、苺の酸味を少しだけ。"],
      talk: ["festa_punch", "パインが主役の、みんなで囲むフルーツポンチ。"],
      explore: ["mix_029", "ぶどう飴にオレンジの皮をひねったような後味。"],
    },
    sweet: {
      reset: ["mix_039", "濃いバナナの甘みを、苺の酸味で軽やかに。"],
      rest: ["mix_052", "熟した桃とマンゴーが重なる、とろりとした甘さ。"],
      talk: ["mix_059", "ぶどう派もメロン派も、半分ずつ楽しめる一台。"],
      explore: ["before_the_gate", "ベリージャムの奥にカルダモンがふわり。"],
    },
  },
  citrus: {
    light: {
      reset: ["lime_second_puff", "レモンにライムを搾って、後味までキリッと。"],
      rest: ["mix_330", "ほろ苦い柑橘をスイカのやさしい甘さで包んで。"],
      talk: ["leaf_016", "会話の合間に、甘さ控えめのカシスソーダ気分。"],
      explore: ["leaf_148", "ザクロの渋みとライムの酸味が入れ替わる。"],
    },
    medium: {
      reset: ["leaf_111", "オレンジとパインの搾りたてを思わせる酸味。"],
      rest: ["last_point", "レモンの角を、ひとしずくの蜂蜜で丸く。"],
      talk: ["leaf_014", "乾杯したくなる、カシスオレンジの甘酸っぱさ。"],
      explore: ["leaf_047", "ライムの鋭さと、まろやかなココナッツが半々。"],
    },
    sweet: {
      reset: ["mix_008", "苺飴をかじると、中からレモンが弾ける感じ。"],
      rest: ["leaf_039", "蜂蜜に漬けたみかんの、懐かしい甘さ。"],
      talk: ["mix_015", "どこかで食べたオレンジアイスの味を一緒に。"],
      explore: ["orangette", "オレンジにシナモンを足すと、焼き菓子のよう。"],
    },
  },
  tea: {
    light: {
      reset: ["mix_007", "柑橘のほろ苦さが引くと、白い花がふわり。"],
      rest: ["mix_014", "飲み慣れたレモンティーに、皮の香りまで。"],
      talk: ["mix_036", "話の合間にレモン水とジャスミンが軽く香る。"],
      explore: ["leaf_147", "ザクロの酸味を追いかけてくるバラの余韻。"],
    },
    medium: {
      reset: ["leaf_106", "茶葉とオレンジの皮で、すっと輪郭のある香り。"],
      rest: ["peach_afternoon", "いつもの紅茶に白桃を浮かべて、ゆっくりと。"],
      talk: ["perfume", "花に感じるか果物に感じるか、聞いてみたくなる。"],
      explore: ["mix_044", "ダブルアップルのアニスが紅茶の奥から香る。"],
    },
    sweet: {
      reset: ["mix_009", "熟れた桃にジャスミンを添えて、後口は軽く。"],
      rest: ["leaf_004", "紅茶に蜂蜜を溶かしたような、ほっとする甘み。"],
      talk: ["pink_cat_ear", "バラを主役にした、華やかな桃のデザート。"],
      explore: ["mix_024", "茶葉の渋みと、焦がしキャラメルの香ばしさ。"],
    },
  },
  dessert: {
    light: {
      reset: ["leaf_103", "チョコのコクをオレンジの皮で引き締めて。"],
      rest: ["leaf_011", "カプチーノにシナモンを振った、夜のカフェの味。"],
      talk: ["leaf_056", "苺と木の実、どっちが先に香るか当ててみて。"],
      explore: ["mix_050", "パインにシナモン少々で、焼いた果物の香りに。"],
    },
    medium: {
      reset: ["south_breeze", "パインの酸味で、ココナッツの甘みを軽く。"],
      rest: ["leaf_012", "バニラを落としたラテのように、まろやか。"],
      talk: ["mix_041", "苺にクリーム。味を伝えやすい王道のおやつ。"],
      explore: ["leaf_057", "蜂蜜をまとったピスタチオの香ばしい余韻。"],
    },
    sweet: {
      reset: ["tropical_noon", "濃厚なマンゴーと椰子の甘さで、南国気分に。"],
      rest: ["last_draw", "バニラを多めにした、やわらかなチョコの甘さ。"],
      talk: ["leaf_013", "屋台の焼きバナナを思い出す、甘い焦げ目の香り。"],
      explore: ["luqaimat", "蜂蜜の中から、カルダモンが顔を出す。"],
    },
  },
};

const preferences = [
  {
    lead: "最後に、味の好みを3つだけ。",
    prompt: "ベースの香りはどうする？",
    choices: [
      { value: "auto", label: "気分から選んでほしい" },
      { value: "fruit", label: "フルーツ", hint: "みずみずしい桃やベリー", art: ["peach", "blueberry"] },
      { value: "citrus", label: "柑橘", hint: "キリッと弾ける甘酸っぱさ", art: ["orange", "lemon"] },
      { value: "tea", label: "紅茶・花", hint: "茶葉や花のやさしい余韻", art: ["earlgrey", "jasmine"] },
      { value: "dessert", label: "スイーツ", hint: "クリームや焼き菓子のコク", art: ["chocolate", "vanilla"] },
    ],
  },
  {
    lead: "甘いものが恋しい日も、そうでない日も。",
    prompt: "甘さはどれくらい？",
    choices: [
      { value: "auto", label: "甘さはおまかせ" },
      { value: "light", label: "甘さ控えめ", order: "甘さは控えめに", hint: "後味はすっきり軽く", art: ["grapefruit"] },
      { value: "medium", label: "ほどよい甘さ", order: "甘さはほどよく", hint: "香りも甘みも楽しみたい", art: ["strawberry"] },
      { value: "sweet", label: "しっかり甘め", order: "しっかり甘めに", hint: "口の中に甘みが残るくらい", art: ["honey"] },
    ],
  },
  {
    lead: "最後に、後味を決めよう。",
    prompt: "ミントは入れる？",
    choices: [
      { value: 0, label: "ミントなし", order: "ミントは抜きで", hint: "素材の香りをそのまま", art: ["grape", "peach"] },
      { value: 10, label: "ほんのりミント", order: "ミントは少なめで", hint: "後味に少しだけ清涼感を", art: ["mint"] },
      { value: 20, label: "しっかりミント", order: "ミントは強めで", hint: "スーッと爽快な吸い心地", art: ["mint", "mint"] },
    ],
  },
];

export const questions = [...scenes, ...preferences];

export function recipeBook(recipes, ingredients) {
  const book = new Map(recipes.map(recipe => [recipe.id, recipe]));
  for (const group of Object.values(menu)) {
    for (const row of Object.values(group)) {
      for (const [id] of Object.values(row)) {
        const recipe = book.get(id);
        if (recipe?.flavors.length !== 2 || !recipe.flavors.every(key =>
          key !== "mint" && ingredients[key] && recipe.ratio[key] > 0)) {
          throw new Error(`ミックス診断に使えないレシピ ${id}`);
        }
      }
    }
  }
  return book;
}

// 店頭で伝えやすいように5%刻みに丸め、端数はもう一方で吸収する。
function blend({ flavors: [a, b], ratio }, mint) {
  const base = 100 - mint;
  const first = 5 * Math.round(base * ratio[a] / (ratio[a] + ratio[b]) / 5);
  const parts = [[a, first], [b, base - first]].sort((x, y) => y[1] - x[1]);
  if (mint) parts.push(["mint", mint]);
  return parts;
}

export function recommend(recipes, answers) {
  const reading = readMood(answers.slice(0, scenes.length), Object.keys(menu));
  const [family, sweetness, mint] = answers.slice(scenes.length);
  const sweet = sweetness.value === "auto"
    ? preferences[1].choices.find(choice => choice.value === reading.sweetness)
    : sweetness;
  const mixes = reading.moods.map(({ id, tag }, i) => {
    const base = family.value === "auto" ? reading.families[i] : family.value;
    const [key, reason] = menu[base][sweet.value][id];
    const recipe = recipes.get(key);
    return { tag, reason, impression: recipe.impression, parts: blend(recipe, mint.value) };
  });
  const summary = [family.value === "auto" ? "香りおまかせ" : family.label, sweet.label, mint.label];
  return { reading, mixes, summary, request: `${sweet.order}、\n${mint.order}お願いします。` };
}
