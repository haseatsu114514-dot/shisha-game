// 実物は通販の商品リンクのプレビュー（各ページの og:image、非アフィリエイト）。
// 外部画像を保存したり、投稿画像や本編の素材として再利用したりしない。
const af = (id, file) => ({
  brand: "AL FAKHER", source: "Shisha Mart",
  url: "https://www.shisha-mart.com/product/" + id,
  photo: "https://www.shisha-mart.com/data/shisha-mart/product/" + file,
});
const dozaj = (slug, file) => ({
  brand: "Dozaj", source: "Dr.Shisha",
  url: "https://drshisha.jp/products/dozaj-" + slug + "-50g",
  photo: "https://drshisha.jp/cdn/shop/" + file + "&width=400",
});

// 投稿済みのリンクを保つため、公開後は英名を変更しない。
export const flavorSlug = flavor => flavor.english.toLowerCase().replaceAll(" ", "-");

// 題名は空白の所でだけ折る（「初対面でも な／ぜか幼なじみ」と、語の途中で割れていた）。紹介ページと共用。
export const titleHtml = ({ title }) => title.includes(" ")
  ? title.split(" ").map(part => `<span>${part}</span>`).join(" ") : title;

// ひと言や絵を変えたら remake/tools/build_flavor_quiz.mjs でリンク先も更新する。
// シェア専用の植物画。crop はショップの flavors.webp、tile は ingredients.webp の左上からの順番。
export const flavors = {
  冒人直: {
    name: "パイナップル", english: "Pineapple", color: "#f5b84c", crop: [1487, 28, 270, 296],
    product: dozaj("pineapple", "products/DSC09728.jpg?v=1672534396"),
    title: "みんなの「初めて」を連れてくる人",
    quip: "「行く人いる？」の時点でもう靴履いてる",
    story: "「面白そう！」のひと言で 誰かの背中まで押してしまうあなた パインの弾ける甘酸っぱさみたいに いつもの集まりをちょっとした冒険に変えます",
  },
  冒人考: {
    name: "マンゴー", english: "Mango", color: "#ffc47e", crop: [311, 335, 296, 271],
    product: af(1691, "20220901_4c9790.jpg"),
    title: "旅のしおりを作る冒険家",
    quip: "旅行のしおり 雨の日バージョンもある",
    story: "知らない街へ行く前に もう友達の好きそうな店を見つけている人 完熟マンゴーの濃い甘さのように あなたと出かけた一日は密度が違います",
  },
  冒両直: {
    name: "パッションフルーツ", english: "Passion Fruit", color: "#ffac86", tile: 10,
    product: dozaj("passionfruits", "products/DSC09784.jpg?v=1672535773"),
    title: "好奇心に正直な旅人",
    quip: "車窓から海が見えて 次の駅で降りちゃう",
    story: "予定にない寄り道ほど 心が弾むあなた 華やかな酸味がぱっと広がるパッションフルーツみたいに 出会ったばかりの場所にもすぐに溶け込みます",
  },
  冒両考: {
    name: "カルダモン", english: "Cardamom", color: "#d4da89", tile: 3,
    product: af(1354, "20261027_f4b00f.jpg"),
    title: "小さな謎を見逃さない人",
    quip: "読めない地名 気づけば由来まで調べてる",
    story: "「これ どうなってるの？」が口ぐせ 一粒で香りを変えるカルダモンのように あなたが気づいた小さな違和感から 誰も知らなかった物語が始まります",
  },
  冒独直: {
    name: "レモン", english: "Lemon", color: "#ffdc67", crop: [607, 334, 283, 272],
    product: af(2443, "20220901_ad1820.jpg"),
    title: "行き止まりに抜け道を見つける人",
    quip: "夜が全員ダメなら 朝ごはんで集まろう",
    story: "みんなが同じ地図を眺めている間に ひとりで別の道を発見 搾りたてのレモンのように あなたのひらめきが煮詰まった空気を一瞬で変えます",
  },
  冒独考: {
    name: "ダブルアップル", english: "Two Apples", color: "#ff8973", crop: [322, 78, 277, 242],
    product: af(1332, "20220901_27bf91.jpg"),
    title: "知るほどクセになる探究者",
    quip: "調べ物ひとつで タブが27個開いてる",
    story: "気になることを調べ始めたら 気づけば夜明け リンゴの奥にアニスが香るダブルアップルのように あなたの意外なこだわりは 話すほど人を引き込みます",
  },
  絆人直: {
    name: "ピーチ", english: "Peach", color: "#ff979e", crop: [893, 336, 291, 266],
    product: af(1744, "20220901_0e2a5b.jpg"),
    title: "初対面でも なぜか幼なじみ",
    quip: "初対面の人と もう次に会う約束してる",
    story: "気づくと隣の人が 昔の話までしてくれる 桃のやわらかな甘みのように あなたの飾らない相づちには 相手の緊張をほどく力があります",
  },
  絆人考: {
    name: "バニラ", english: "Vanilla", color: "#ffd6a2", crop: [1180, 83, 304, 246],
    product: dozaj("vanilla", "products/DSC09733.jpg?v=1672534467"),
    title: "誰かの「ただいま」になれる人",
    quip: "遅れてくる子に「奥の右側だよ」って送る",
    story: "話の輪に入れずにいる人のために さりげなく席を空けるあなた いろんな香りを丸くつなぐバニラのように みんなが素でいられる場所を作ります",
  },
  絆両直: {
    name: "ストロベリー", english: "Strawberry", color: "#ff8998", crop: [891, 75, 286, 244],
    product: dozaj("strawberry", "products/DSC09735.jpg?v=1672534511"),
    title: "うれしい気持ちをおすそ分け",
    quip: "夕焼けがきれいだと 誰かに「空見て！」",
    story: "いいことがあると 誰かの顔が浮かぶあなた イチゴの甘酸っぱい香りのように ふいに届く「これ見て！」の一言で相手の一日を明るくします",
  },
  絆両考: {
    name: "ハニー", english: "Honey", color: "#ffbf69", tile: 15,
    product: dozaj("honey", "products/DSC09709.jpg?v=1672534053"),
    title: "ちょうどいい言葉を探す人",
    quip: "「大丈夫？」の後の絵文字に5分悩む",
    story: "落ち込んだ友達への返信を 何度も書き直すタイプ ゆっくりと広がるハチミツの甘さのように 選び抜いた言葉がじんわり心に残ります",
  },
  絆独直: {
    name: "ココナッツ", english: "Coconut", color: "#ffe1b4", crop: [10, 335, 285, 265],
    product: af(1329, "20220901_cbabfb.jpg"),
    title: "大切な人のためなら即行動",
    quip: "「迎えに行こっか？」と聞く頃にはもう車の中",
    story: "普段は自分のペースを守るのに 誰かが困ると真っ先に動く 硬い殻の中にまろやかな甘さを隠したココナッツみたいな人です",
  },
  絆独考: {
    name: "シナモン", english: "Cinnamon", color: "#f9ab83", crop: [889, 609, 288, 247],
    product: dozaj("cinnamon", "products/DSC09701.jpg?v=1672533844"),
    title: "心を温める聞き上手",
    quip: "「あと5分だけ」の電話がだいたい2時間",
    story: "相手が言いよどんだときも 次の言葉を急かさずに待てるあなた シナモンのぬくもりのような安心感が 本音を話せる時間を作ります",
  },
  美人直: {
    name: "チェリー", english: "Cherry", color: "#ff8da7", tile: 0,
    product: af(1549, "20220901_396140.jpg"),
    title: "ときめきの伝道師",
    quip: "推しの話になると 字幕がいるほど早口",
    story: "素敵なものを見つけると つい声が弾む人 真っ赤なチェリーが目を引くように あなたが夢中で話す姿につられて 周りの人までその世界を好きになります",
  },
  美人考: {
    name: "ローズ", english: "Rose", color: "#ff7da8", crop: [1183, 606, 309, 255],
    product: af(1471, "20220902_70680f.jpg"),
    title: "サプライズを仕込む演出家",
    quip: "スマホのメモに友達の好きなお菓子一覧",
    story: "友達がふともらした「好き」を覚えていて 忘れた頃に贈り物に変える人 帰り道にふわっと香るバラのように あなたの気遣いは後から効いてきます",
  },
  美両直: {
    name: "グレープフルーツ", english: "Grapefruit", color: "#ffb1a1", tile: 4,
    product: dozaj("grapefruit", "products/DSC09743.jpg?v=1672534661"),
    title: "甘さにひとさじの辛口",
    quip: "「かわいい！」と「自分で着る？」は別の話",
    story: "流行を楽しみながら 自分の「好き」も譲らないあなた 爽やかな果汁の後にほろ苦さが残るように ふと口にする本音が魅力です",
  },
  美両考: {
    name: "カシス", english: "Blackcurrant", color: "#d4a3ff", tile: 11,
    product: dozaj("blackcurrant", "products/DSC09697.jpg?v=1672533585"),
    title: "細部までこだわる美意識の持ち主",
    quip: "写真1枚撮るのにスプーンを3回ずらす",
    story: "写真を撮る前に 光が差す角度をそっと選び直す人 深い色と酸味を持つカシスのように さりげない工夫で何気ない日常に奥行きを出します",
  },
  美独直: {
    name: "ライチ", english: "Lychee", color: "#ffbfda", crop: [1485, 602, 281, 260],
    product: dozaj("lychee", "files/DSC07464.jpg?v=1741059832"),
    title: "ひらめきを信じる感覚派",
    quip: "一周して 最初に目が合った服を買う",
    story: "理由はまだ言えなくても 心に響くものは一瞬でわかるあなた ライチの果汁にふわっと花が香るように 独特のセンスが顔を出します",
  },
  美独考: {
    name: "ジャスミン", english: "Jasmine", color: "#eceaaa", tile: 9,
    product: dozaj("jasmine", "products/DSC09715.jpg?v=1672534186"),
    title: "静けさの中に美を見つける人",
    quip: "みんなが花火を撮る中 水面を撮ってる",
    story: "にぎやかな夜に 窓辺の花が開いたことに気づく人 ジャスミンの澄んだ香りのように あなたの視点には人の心を静める美しさがあります",
  },
  遊人直: {
    name: "オレンジ", english: "Orange", color: "#ffad68", crop: [1185, 337, 301, 268],
    product: af(1693, "20220909_f4919d.jpg"),
    title: "笑いの連鎖を起こす人",
    quip: "転んだ瞬間 もう誰に話そうか考えてる",
    story: "道に迷ったことさえ すぐ笑い話にできるあなた オレンジの皮をむいた瞬間みたいに その場にいる全員へ明るい空気が広がります",
  },
  遊人考: {
    name: "キウイ", english: "Kiwi", color: "#c6e486", tile: 1,
    product: dozaj("kiwi", "files/KIWI1.jpg?v=1720883515"),
    title: "遊びのルールを発明する人",
    quip: "行列に並ぶと しりとりに縛りを足す",
    story: "待ち時間が長いと みんなで遊べるゲームを考え始めるあなた 地味な皮の中に鮮やかな断面を隠したキウイのように 思いがけない仕掛けが得意です",
  },
  遊両直: {
    name: "メロン", english: "Melon", color: "#beeba7", crop: [19, 608, 280, 252],
    product: af(1472, "20220902_d117a4.jpg"),
    title: "楽しむ才能の持ち主",
    quip: "「今日ちゃんと起きたし」でケーキ買う",
    story: "天気がいいだけで 今日はお祝いにしようと思える人 メロンのひと切れが食卓を華やかにするように いつもの日をちょっと豪華にします",
  },
  遊両考: {
    name: "チョコレート", english: "Chocolate", color: "#ebb494", tile: 6,
    product: dozaj("chocolate", "products/DSC09731.jpg?v=1672534429"),
    title: "オチを温めている人",
    quip: "真顔でボケすぎて たまに心配される",
    story: "黙って話を聞いていたかと思うと 最後にぽつりと絶妙な一言 チョコがゆっくりとろけるように あなたの冗談は思い返すたびに笑えます",
  },
  遊独直: {
    name: "バナナ", english: "Banana", color: "#ffe48b", crop: [607, 600, 281, 259],
    product: af(2428, "20220901_06700e.jpg"),
    title: "ひとり遊びの天才",
    quip: "横断歩道 今でもたまに白いとこだけ踏む",
    story: "見慣れた道にも 自分だけの小さな遊びを見つける人 バナナの素朴でまろやかな甘みのように 気取らない楽しさがそばにいる人にも伝わります",
  },
  遊独考: {
    name: "ピスタチオ", english: "Pistachio", color: "#ccdf94", tile: 13,
    product: dozaj("pistachio", "files/01.jpg?v=1728621506"),
    title: "趣味を極める凝り性",
    quip: "体験教室の帰り道 もう道具を調べてる",
    story: "何気なく始めた遊びが いつの間にか得意技に 殻を割るたび香ばしさが広がるピスタチオのように 掘り下げるほど楽しみを見つける人です",
  },
  憶人直: {
    name: "スイカ", english: "Watermelon", color: "#ffa0ab", crop: [310, 607, 288, 251],
    product: af(1335, "20220901_1a5536.jpg"),
    title: "一瞬であの夏に戻れる人",
    quip: "10年ぶりでも 呼び方はあの頃のまま",
    story: "久しぶりに会った相手とも 昨日の続きのように笑えるあなた 冷えたスイカをかじったときみたいに 懐かしい景色が一気によみがえります",
  },
  憶人考: {
    name: "グレープ", english: "Grape", color: "#dca1ff", crop: [1490, 329, 275, 276],
    product: af(2434, "20220901_671783.jpg"),
    title: "離れた仲間をつなぐ人",
    quip: "「また集まろうね」に候補日を3つ返す",
    story: "昔の写真を見つけると 久々に集まれる日を考え始めるあなた 一粒ずつが房になるブドウのように それぞれの思い出をつなぎ直します",
  },
  憶両直: {
    name: "カプチーノ", english: "Cappuccino", color: "#f4c599", tile: 5,
    product: dozaj("cappuccino", "files/83.jpg?v=1728878993"),
    title: "いつもの席に幸せを見つける人",
    quip: "新作目当てで来たのに 気づけばいつもの",
    story: "ふと懐かしくなったら その日のうちに思い出の店へ カプチーノの泡に包まれたほろ苦さのように ちょっと切ない記憶まで楽しめる人です",
  },
  憶両考: {
    name: "ベルガモットティー", english: "Bergamot Tea", color: "#e6d484", tile: 8,
    product: dozaj("bergamot-tea", "files/DSC02925.jpg?v=1683782549"),
    title: "余韻を楽しむ手紙好き",
    quip: "何年も前の「助かったよ」でまだ頑張れる",
    story: "一日の終わりに 誰かの言葉をゆっくり思い返す人 紅茶に重なる柑橘の香りのように 時間がたってから気づく優しさを大切にします",
  },
  憶独直: {
    name: "ミント", english: "Mint", color: "#7de4c7", crop: [24, 76, 270, 241],
    product: af(1334, "20220902_a480e2.jpg"),
    title: "ひとり時間で風向きを変える人",
    quip: "ひとりで散歩してたら だいたい復活",
    story: "自分に必要なひと休みを ちゃんと知っているあなた ミントの涼しさの奥に甘みがあるように さらっとした距離感の奥に 親しい人だけが知る優しさがあります",
  },
  憶独考: {
    name: "ブルーベリー", english: "Blueberry", color: "#afaafa", crop: [609, 89, 280, 229],
    product: af(2422, "20220901_8a58e7.jpg"),
    title: "小さな思い出の収集家",
    quip: "財布の中に 去年ふたりで観た映画の半券",
    story: "何気ない会話や帰り道の空まで 心の引き出しにしまっておく人 ブルーベリーの甘みと酸味みたいに 嬉しさも切なさも大事にできるのがあなたです",
  },
};
