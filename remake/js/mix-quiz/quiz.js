// お店で頼みやすい2種の見本を data/recipes.json から選び、ミントは最後に好みで加える。
// 同じ甘さでも、3案の主役と後味がなるべく重ならないようにする。
const menu = {
  fruit: {
    light: ["mix_037", "mix_022", "leaf_114"],          // 瓜、キウイとベリー、ライチと柑橘
    medium: ["leaf_110", "festa_punch", "mix_029"],     // 桃と苺、南国果実、ぶどうと蜜柑
    sweet: ["mix_052", "mix_059", "mix_039"],           // 熟れ桃、メロンとぶどう、苺バナナ
  },
  citrus: {
    light: ["lime_second_puff", "mix_007", "mix_330"], // ライムソーダ、花と柑橘、ほろ苦いスイカ
    medium: ["last_point", "leaf_111", "leaf_016"],    // はちみつレモン、南国の果汁、カシス
    sweet: ["leaf_039", "mix_008", "mix_015"],         // 蜂蜜漬け、苺飴、蜜柑のアイス
  },
  tea: {
    light: ["mix_014", "mix_009", "leaf_147"],         // レモンティー、ジャスミンと桃、バラとザクロ
    medium: ["leaf_106", "perfume", "mix_036"],        // オレンジティー、バラとライチ、花とレモン
    sweet: ["leaf_004", "pink_cat_ear", "mix_024"],    // 蜂蜜紅茶、バラと桃、キャラメルティー
  },
  dessert: {
    light: ["leaf_011", "leaf_056", "leaf_103"],       // カプチーノ、苺と木の実、オレンジチョコ
    medium: ["leaf_057", "mix_041", "south_breeze"],   // 蜜がけナッツ、苺クリーム、パインと椰子
    sweet: ["last_draw", "leaf_013", "tropical_noon"], // チョコソフト、焼きバナナ、マンゴープリン
  },
};

export const questions = [
  {
    prompt: "今日はどんな香りの気分？",
    choices: [
      { value: "fruit", label: "フルーツ", hint: "みずみずしい桃やベリー", art: ["peach", "blueberry"] },
      { value: "citrus", label: "柑橘", hint: "キリッと弾ける甘酸っぱさ", art: ["orange", "lemon"] },
      { value: "tea", label: "紅茶・花", hint: "茶葉や花のやさしい余韻", art: ["earlgrey", "jasmine"] },
      { value: "dessert", label: "スイーツ", hint: "クリームや焼き菓子のコク", art: ["chocolate", "vanilla"] },
    ],
  },
  {
    prompt: "甘さはどれくらい？",
    choices: [
      { value: "light", label: "甘さ控えめ", order: "甘さは控えめに", hint: "後味はすっきり軽く", art: ["grapefruit"] },
      { value: "medium", label: "ほどよい甘さ", order: "甘さはほどよく", hint: "香りも甘みも楽しみたい", art: ["strawberry"] },
      { value: "sweet", label: "しっかり甘め", order: "しっかり甘めに", hint: "口の中に甘みが残るくらい", art: ["honey"] },
    ],
  },
  {
    prompt: "ミントは入れる？",
    choices: [
      { value: 0, label: "ミントなし", order: "ミントは抜きで", hint: "素材の香りをそのまま", art: [] },
      { value: 10, label: "ほんのりミント", order: "ミントは少なめで", hint: "後味に少しだけ清涼感を", art: ["mint"] },
      { value: 20, label: "しっかりミント", order: "ミントは強めで", hint: "スーッと爽快な吸い心地", art: ["mint", "mint"] },
    ],
  },
];

// 見本が入れ替わった版を読み込んだときに、注文前の画面で止まらないようにする。
export function recipeBook(recipes, ingredients) {
  const book = new Map(recipes.map(recipe => [recipe.id, recipe]));
  for (const group of Object.values(menu)) {
    for (const id of Object.values(group).flat()) {
      const recipe = book.get(id);
      if (recipe?.flavors.length !== 2 || !recipe.flavors.every(key =>
        key !== "mint" && ingredients[key] && recipe.ratio[key] > 0)) {
        throw new Error(`ミックス診断に使えないレシピ ${id}`);
      }
    }
  }
  return book;
}

// 店頭で伝えやすいように5%刻みに丸め、端数はもう一方で吸収する。
export function recommend(recipes, [family, sweetness, mint]) {
  return menu[family][sweetness].map(id => {
    const recipe = recipes.get(id);
    const [a, b] = recipe.flavors;
    const base = 100 - mint;
    const first = 5 * Math.round(base * recipe.ratio[a] / (recipe.ratio[a] + recipe.ratio[b]) / 5);
    const parts = [[a, first], [b, base - first]].sort((x, y) => y[1] - x[1]);
    if (mint) parts.push(["mint", mint]);
    return { impression: recipe.impression, parts };
  });
}
