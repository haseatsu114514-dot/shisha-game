# 水煙VSの対戦中の顔アイコン

個別に試遊した反映候補。基準は main 54ce0cb。#6403 の選択札と同じ表情を正方形に切り出し、160×160 の可逆 WebP にしました。[切り出し位置とハッシュ](faces.json) の sourceBox は左、上、一辺の順です。

[通常との比較](icons.png) ／ [水入れ](six-hajime-water.png) ／ [蒸らし](six-hajime-steam.png)

- 参照先は remake/img/ui/versus/faces/ と remake/js/versus/{duel-face,duel,equipment}.js。対戦前の選手札・データ、ストーリー、本編、スタンプは従来どおり。
- /remake/versus.html?look=vertical の対戦モードで320×568・390×844の各6人について機材選択、審査員、注水、配合を確認。配合中の相手の顔は従来の仕様で非表示。390幅のはじめ対なるは提供、投票、再選択まで確認。穴あけにはテスト自動入力を使用。
- 実機とオンライン、ゴースト、他の5人の全工程は未検証。#6347 が duel.js に触れるため、適用時は直近の差分を確認してください。写真は #6412 や機材案を重ねる前のものです。
