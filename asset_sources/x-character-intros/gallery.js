// characters.json から render.cjs で生成。
const data = [
  {
    "num": "01",
    "name": "逢縁 はじめ",
    "title": "tonariの見習い",
    "fact": "相手が照れて顔を赤くすると「火が強かったかな？」",
    "updated": true,
    "art": [
      {
        "pose": "F",
        "label": "シーシャのボトルを据える",
        "card": "cards/01_hajime_F.png",
        "paper": "source/sketches/01_hajime_F.png"
      },
      {
        "pose": "G",
        "label": "笑顔で腕まくり",
        "card": "cards/01_hajime_G.png",
        "paper": "source/sketches/01_hajime_G.png"
      }
    ]
  },
  {
    "num": "02",
    "name": "炭吉 丈一郎",
    "title": "はじめの師匠",
    "fact": "若い頃に通い詰めた葉巻バーを、今は自分の店に。",
    "updated": false,
    "art": [
      {
        "pose": "C",
        "label": "首に手を当てて笑う",
        "card": "cards/02_sumi_C.png",
        "paper": "source/sketches/02_sumi_C.png"
      },
      {
        "pose": "D",
        "label": "両手でカップを差し出す",
        "card": "cards/02_sumi_D.png",
        "paper": "source/sketches/02_sumi_D.png"
      }
    ]
  },
  {
    "num": "03",
    "name": "鳴切 亮太（なる）",
    "title": "お菓子系の理論派店主",
    "fact": "商店街の洋菓子屋で育った。",
    "updated": false,
    "art": [
      {
        "pose": "D",
        "label": "焼き菓子を皿に並べる",
        "card": "cards/03_naru_D.png",
        "paper": "source/sketches/03_naru_D.png"
      },
      {
        "pose": "E",
        "label": "悔しさに頭を抱える",
        "card": "cards/03_naru_E.png",
        "paper": "source/sketches/03_naru_E.png"
      }
    ]
  },
  {
    "num": "04",
    "name": "アダム",
    "title": "ダブルアップルの伝道師",
    "fact": "実は、カップ麺の作り方がわからない。",
    "updated": true,
    "art": [
      {
        "pose": "F",
        "label": "両手にリンゴをひとつずつ",
        "card": "cards/04_adam_F.png",
        "paper": "source/sketches/04_adam_F.png"
      },
      {
        "pose": "G",
        "label": "リンゴをひとかじり",
        "card": "cards/04_adam_G.png",
        "paper": "source/sketches/04_adam_G.png"
      }
    ]
  },
  {
    "num": "05",
    "name": "みんと",
    "title": "PEPPERMINT人気No.1キャスト",
    "fact": "実家の喫茶店で使っていた古いトングを今も愛用。",
    "updated": true,
    "art": [
      {
        "pose": "F",
        "label": "グラスにミントを添える",
        "card": "cards/05_minto_F.png",
        "paper": "source/sketches/05_minto_F.png"
      },
      {
        "pose": "G",
        "label": "ウインクして両手でハート",
        "card": "cards/05_minto_G.png",
        "paper": "source/sketches/05_minto_G.png"
      }
    ]
  },
  {
    "num": "06",
    "name": "棘 つむぎ",
    "title": "tonariの常連芸大生",
    "fact": "長いメッセージを送っては消し、結局スタンプひとつ。",
    "updated": false,
    "art": [
      {
        "pose": "B",
        "label": "薔薇を描く",
        "card": "cards/06_tsumugi_B.png",
        "paper": "source/sketches/06_tsumugi_B.png"
      },
      {
        "pose": "D",
        "label": "ペンを立てて構図を測る",
        "card": "cards/06_tsumugi_D.png",
        "paper": "source/sketches/06_tsumugi_D.png"
      }
    ]
  },
  {
    "num": "07",
    "name": "円頓寺 凛想",
    "title": "問屋街の魔女",
    "fact": "実家は商店街のおにぎり屋。具は端までぎっしり。",
    "updated": true,
    "art": [
      {
        "pose": "F",
        "label": "傘の下で振り返る",
        "card": "cards/07_rio_F.png",
        "paper": "source/sketches/07_rio_F.png"
      },
      {
        "pose": "G",
        "label": "同意書とペンを差し出す",
        "card": "cards/07_rio_G.png",
        "paper": "source/sketches/07_rio_G.png"
      },
      {
        "pose": "H",
        "label": "実家の大きなおにぎりを両手に",
        "card": "cards/07_rio_H.png",
        "paper": "source/sketches/07_rio_H.png"
      }
    ]
  },
  {
    "num": "08",
    "name": "泡沫 ひより",
    "title": "儚げな元スタッフ",
    "fact": "実は斧投げバーの常連。的に刺さると思わず大声が。",
    "updated": true,
    "art": [
      {
        "pose": "F",
        "label": "帰り道に腕時計を確かめる",
        "card": "cards/08_hiyori_F.png",
        "paper": "source/sketches/08_hiyori_F.png"
      },
      {
        "pose": "G",
        "label": "小さなマスコットを頬に寄せる",
        "card": "cards/08_hiyori_G.png",
        "paper": "source/sketches/08_hiyori_G.png"
      }
    ]
  },
  {
    "num": "09",
    "name": "サメちゃん",
    "title": "サメの王の側近",
    "fact": "サメ映画は大好き。怖い場面だけは目をそらす。",
    "updated": true,
    "art": [
      {
        "pose": "F",
        "label": "コロちゃんの王冠を直す",
        "card": "cards/09_samechan_F.png",
        "paper": "source/sketches/09_samechan_F.png"
      },
      {
        "pose": "G",
        "label": "コロちゃんと敬礼",
        "card": "cards/09_samechan_G.png",
        "paper": "source/sketches/09_samechan_G.png"
      }
    ]
  },
  {
    "num": "10",
    "name": "あげは",
    "title": "バイブスの天才",
    "fact": "店にプリクラがあるのに、ひとりで撮ったことはない。",
    "updated": true,
    "art": [
      {
        "pose": "F",
        "label": "グミをつまんでウインク",
        "card": "cards/10_ageha_F.png",
        "paper": "source/sketches/10_ageha_F.png"
      },
      {
        "pose": "G",
        "label": "スマホで自撮り",
        "card": "cards/10_ageha_G.png",
        "paper": "source/sketches/10_ageha_G.png"
      }
    ]
  },
  {
    "num": "11",
    "name": "神崎 竜二",
    "title": "水煙の龍",
    "fact": "サウナの話になると、水風呂の温度まで熱く語る。",
    "updated": false,
    "art": [
      {
        "pose": "B",
        "label": "小さな杯で一服",
        "card": "cards/11_kumicho_B.png",
        "paper": "source/sketches/11_kumicho_B.png"
      },
      {
        "pose": "E",
        "label": "眼鏡をずらして見つめる",
        "card": "cards/11_kumicho_E.png",
        "paper": "source/sketches/11_kumicho_E.png"
      }
    ]
  },
  {
    "num": "12",
    "name": "†黒羅雨℃†",
    "title": "爆煙の堕天使",
    "fact": "実家は農家。毎月、野菜が届く。",
    "updated": false,
    "art": [
      {
        "pose": "A",
        "label": "音楽に耳を傾ける",
        "card": "cards/12_kuraudo_A.png",
        "paper": "source/sketches/12_kuraudo_A.png"
      },
      {
        "pose": "D",
        "label": "指先で静かに拍を取る",
        "card": "cards/12_kuraudo_D.png",
        "paper": "source/sketches/12_kuraudo_D.png"
      }
    ]
  },
  {
    "num": "13",
    "name": "お姉さん",
    "title": "静かな煙を楽しむ常連",
    "fact": "「身分証、お願いします」と言われて一瞬固まった。",
    "updated": false,
    "art": [
      {
        "pose": "C",
        "label": "髪を耳にかけて振り向く",
        "card": "cards/13_oneesan_C.png",
        "paper": "source/sketches/13_oneesan_C.png"
      },
      {
        "pose": "E",
        "label": "口元を隠してくすっと笑う",
        "card": "cards/13_oneesan_E.png",
        "paper": "source/sketches/13_oneesan_E.png"
      }
    ]
  },
  {
    "num": "14",
    "name": "千翠 豪",
    "title": "C.STATION会長・審査員長",
    "fact": "会長だと明かさず、自分の店に客として現れる。",
    "updated": false,
    "art": [
      {
        "pose": "C",
        "label": "ネクタイを緩めて微笑む",
        "card": "cards/14_sensu_C.png",
        "paper": "source/sketches/14_sensu_C.png"
      },
      {
        "pose": "D",
        "label": "片手を差し出して開幕を告げる",
        "card": "cards/14_sensu_D.png",
        "paper": "source/sketches/14_sensu_D.png"
      }
    ]
  },
  {
    "num": "15",
    "name": "上園 文太郎",
    "title": "HOOKAH PRESS編集長",
    "fact": "ＳＮＳでは本業よりも、出張先のグルメ投稿が人気。",
    "updated": false,
    "art": [
      {
        "pose": "D",
        "label": "カメラを構えて狙いを定める",
        "card": "cards/15_uezono_D.png",
        "paper": "source/sketches/15_uezono_D.png"
      },
      {
        "pose": "E",
        "label": "満面の笑みで親指を立てる",
        "card": "cards/15_uezono_E.png",
        "paper": "source/sketches/15_uezono_E.png"
      }
    ]
  },
  {
    "num": "16",
    "name": "チャコール博士",
    "title": "シーシャ機材発明家",
    "fact": "発明品を自慢するときだけ「私」が「俺」になる。",
    "updated": false,
    "art": [
      {
        "pose": "C",
        "label": "自慢の発明品を披露",
        "card": "cards/16_dr_charcoal_C.png",
        "paper": "source/sketches/16_dr_charcoal_C.png"
      },
      {
        "pose": "D",
        "label": "鉛筆を片手に考え込む",
        "card": "cards/16_dr_charcoal_D.png",
        "paper": "source/sketches/16_dr_charcoal_D.png"
      }
    ]
  },
  {
    "num": "17",
    "name": "パッキー",
    "title": "大会名物MC兼マスコット",
    "fact": "笑い声は「ぷぷぷっ！」。年齢は謎のまま。",
    "updated": false,
    "art": [
      {
        "pose": "B",
        "label": "マイクを持って実況",
        "card": "cards/17_pakki_B.png",
        "paper": "source/sketches/17_pakki_B.png"
      },
      {
        "pose": "C",
        "label": "両頬に手を添えて笑う",
        "card": "cards/17_pakki_C.png",
        "paper": "source/sketches/17_pakki_C.png"
      }
    ]
  },
  {
    "num": "18",
    "name": "黒葉 ましろ",
    "title": "mukaiの眠たげな店員",
    "fact": "炭が「ぱちっ」と鳴ると、うたた寝から目を覚ます。",
    "updated": false,
    "art": [
      {
        "pose": "C",
        "label": "腕を枕にうたた寝",
        "card": "cards/18_mashiro_C.png",
        "paper": "source/sketches/18_mashiro_C.png"
      },
      {
        "pose": "D",
        "label": "あくびをしながら伸びをする",
        "card": "cards/18_mashiro_D.png",
        "paper": "source/sketches/18_mashiro_D.png"
      }
    ]
  },
  {
    "num": "19",
    "name": "ヴォルク・イヴァノフ",
    "title": "熱と部屋を測る職人",
    "fact": "氷点下の開店初日。客３人が全員、手袋を忘れた。",
    "updated": false,
    "art": [
      {
        "pose": "B",
        "label": "温度計の表示を読む",
        "card": "cards/19_volk_B.png",
        "paper": "source/sketches/19_volk_B.png"
      },
      {
        "pose": "E",
        "label": "ジャムをひとさじすくう",
        "card": "cards/19_volk_E.png",
        "paper": "source/sketches/19_volk_E.png"
      }
    ]
  },
  {
    "num": "20",
    "name": "洞吹 陣",
    "title": "噂を自分で流す店主",
    "fact": "嘘をつくときは、先に笑ってしまう。",
    "updated": false,
    "art": [
      {
        "pose": "D",
        "label": "唇に指を当てて笑う",
        "card": "cards/20_ayatori_D.png",
        "paper": "source/sketches/20_ayatori_D.png"
      },
      {
        "pose": "E",
        "label": "グラスを拭く",
        "card": "cards/20_ayatori_E.png",
        "paper": "source/sketches/20_ayatori_E.png"
      }
    ]
  },
  {
    "num": "21",
    "name": "スティーブ・A・アッシュ",
    "title": "柑橘の研究家",
    "fact": "実家はテキサスで祖父の代から続くバーベキュー屋。",
    "updated": false,
    "art": [
      {
        "pose": "C",
        "label": "ピザを片手に笑う",
        "card": "cards/21_steve_C.png",
        "paper": "source/sketches/21_steve_C.png"
      },
      {
        "pose": "D",
        "label": "笑顔でオーケーサイン",
        "card": "cards/21_steve_D.png",
        "paper": "source/sketches/21_steve_D.png"
      }
    ]
  },
  {
    "num": "22",
    "name": "斧崎 マキ",
    "title": "斧投げBarの店主",
    "fact": "斧を力任せに投げると「斧に仕事をさせな」。",
    "updated": false,
    "art": [
      {
        "pose": "B",
        "label": "投げ斧を点検する",
        "card": "cards/22_maki_B.png",
        "paper": "source/sketches/22_maki_B.png"
      },
      {
        "pose": "E",
        "label": "口元に手を添えて声援を送る",
        "card": "cards/22_maki_E.png",
        "paper": "source/sketches/22_maki_E.png"
      }
    ]
  },
  {
    "num": "23",
    "name": "六角 サイ",
    "title": "笑顔のボドゲカフェ店長",
    "fact": "昼は海外のボードゲームの説明書を訳している。",
    "updated": false,
    "art": [
      {
        "pose": "B",
        "label": "カードを一枚配る",
        "card": "cards/23_sai_B.png",
        "paper": "source/sketches/23_sai_B.png"
      },
      {
        "pose": "E",
        "label": "ルールブックを開く",
        "card": "cards/23_sai_E.png",
        "paper": "source/sketches/23_sai_E.png"
      }
    ]
  },
  {
    "num": "24",
    "name": "針間 ヨル",
    "title": "クラブSEAMのオーナーDJ",
    "fact": "自分のクラブで、誰でもＤＪになれる夜を開く。",
    "updated": false,
    "art": [
      {
        "pose": "D",
        "label": "レコードを取り出す",
        "card": "cards/24_yoru_D.png",
        "paper": "source/sketches/24_yoru_D.png"
      },
      {
        "pose": "E",
        "label": "人差し指でリズムを取る",
        "card": "cards/24_yoru_E.png",
        "paper": "source/sketches/24_yoru_E.png"
      }
    ]
  },
  {
    "num": "25",
    "name": "王煙楼",
    "title": "マスターフーカー",
    "fact": "勝負を受けるときだけ、袖をひと折りする。",
    "updated": false,
    "art": [
      {
        "pose": "C",
        "label": "ひげに触れて大笑い",
        "card": "cards/25_master_hookah_C.png",
        "paper": "source/sketches/25_master_hookah_C.png"
      },
      {
        "pose": "E",
        "label": "拳に手のひらを重ねて礼をする",
        "card": "cards/25_master_hookah_E.png",
        "paper": "source/sketches/25_master_hookah_E.png"
      }
    ]
  },
  {
    "num": "26",
    "name": "シェイク・ナジュム",
    "title": "砂漠の現王者",
    "fact": "修業の最初の一年は、炭起こしと片づけだけ。",
    "updated": false,
    "art": [
      {
        "pose": "A",
        "label": "胸に手を当てて微笑む",
        "card": "cards/26_sheikh_A.png",
        "paper": "source/sketches/26_sheikh_A.png"
      },
      {
        "pose": "E",
        "label": "頬杖をついて耳を傾ける",
        "card": "cards/26_sheikh_E.png",
        "paper": "source/sketches/26_sheikh_E.png"
      }
    ]
  },
  {
    "num": "27",
    "name": "SHISHA-9000",
    "title": "王者の一手を再現する調煙AI",
    "fact": "「キューセン」と呼ぶのは、開発した博士だけ。",
    "updated": false,
    "art": [
      {
        "pose": "C",
        "label": "首をかしげて手を振る",
        "card": "cards/27_shisha_9000_C.png",
        "paper": "source/sketches/27_shisha_9000_C.png"
      },
      {
        "pose": "E",
        "label": "耳元のセンサーに指を当てる",
        "card": "cards/27_shisha_9000_E.png",
        "paper": "source/sketches/27_shisha_9000_E.png"
      }
    ]
  },
  {
    "num": "28",
    "name": "ダ・シルヴァ・太陽",
    "title": "祭りの店主",
    "fact": "「カカッテコイ！」は彼なりの「いらっしゃい」。",
    "updated": false,
    "art": [
      {
        "pose": "B",
        "label": "シェイカーを振る",
        "card": "cards/28_da_silva_B.png",
        "paper": "source/sketches/28_da_silva_B.png"
      },
      {
        "pose": "D",
        "label": "パッションフルーツを放り上げる",
        "card": "cards/28_da_silva_D.png",
        "paper": "source/sketches/28_da_silva_D.png"
      }
    ]
  },
  {
    "num": "29",
    "name": "エミル・ユルマズ",
    "title": "トプハーネの元職人",
    "fact": "一度割れた吸い口を、金属の輪で直して愛用中。",
    "updated": false,
    "art": [
      {
        "pose": "A",
        "label": "数珠を手に見据える",
        "card": "cards/29_emil_A.png",
        "paper": "source/sketches/29_emil_A.png"
      },
      {
        "pose": "C",
        "label": "腕を組み、目を閉じる",
        "card": "cards/29_emil_C.png",
        "paper": "source/sketches/29_emil_C.png"
      }
    ]
  },
  {
    "num": "30",
    "name": "向井 然",
    "title": "mukaiの店長",
    "fact": "店の棚には、自分専用のシロップがこっそり一本。",
    "updated": false,
    "art": [
      {
        "pose": "A",
        "label": "帽子のつばに手を添える",
        "card": "cards/30_mukai_master_A.png",
        "paper": "source/sketches/30_mukai_master_A.png"
      },
      {
        "pose": "B",
        "label": "コーヒーを注ぐ",
        "card": "cards/30_mukai_master_B.png",
        "paper": "source/sketches/30_mukai_master_B.png"
      }
    ]
  },
  {
    "num": "31",
    "name": "ヌール・ザイン・ムハンマド",
    "title": "シーシャカフェと砂漠ガイド",
    "fact": "砂漠の地図の×印は、車が砂に埋まった場所。",
    "updated": false,
    "art": [
      {
        "pose": "C",
        "label": "ボードにもたれて笑う",
        "card": "cards/31_noor_C.png",
        "paper": "source/sketches/31_noor_C.png"
      },
      {
        "pose": "D",
        "label": "親指で後ろを示して誘う",
        "card": "cards/31_noor_D.png",
        "paper": "source/sketches/31_noor_D.png"
      }
    ]
  },
  {
    "num": "32",
    "name": "鉄仮面さん",
    "title": "tonariの寡黙な常連",
    "fact": "仕事帰りに見えて、たいていは仕事をサボっている。",
    "updated": true,
    "art": [
      {
        "pose": "F",
        "label": "仕事鞄をそっと置く",
        "card": "cards/32_salaryman_F.png",
        "paper": "source/sketches/32_salaryman_F.png"
      },
      {
        "pose": "G",
        "label": "目を閉じてひと息つく",
        "card": "cards/32_salaryman_G.png",
        "paper": "source/sketches/32_salaryman_G.png"
      }
    ]
  },
  {
    "num": "33",
    "name": "瀬戸 メグル",
    "title": "客を選ぶ陶芸家",
    "fact": "きれいに焼けすぎた器は、自分で割ってしまう。",
    "updated": false,
    "art": [
      {
        "pose": "B",
        "label": "ろくろで土を挽く",
        "card": "cards/33_meguru_B.png",
        "paper": "source/sketches/33_meguru_B.png"
      },
      {
        "pose": "C",
        "label": "ゆがんだ器を眺める",
        "card": "cards/33_meguru_C.png",
        "paper": "source/sketches/33_meguru_C.png"
      }
    ]
  }
]
