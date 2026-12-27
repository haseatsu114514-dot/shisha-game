# 水煙VS 操作と進行

57a103f、Chromium 390×844、versus.html?look=vertical。新規の店主に挑戦 → なる → 堅実 → 水21% → コーラ12g → ノーマル → 24穴まで。Playwrightで実際のボタンを押し、光る炭やメーターの針を見て操作。セーブの注入、時刻や判定の変更、テスト用の工程スキップは使用していない。

## 未解消

0件。最終通しでも新規の詰まりは見つからなかった。

## 発見時の状況と修正方針

1. 水入れで注ぎ直そうとした時、点線より下でも「決定」が点灯。21%で押すと取り消せず配合に進む。範囲外の決定に過不足を明記する。[水量](docs/vs-flow/pour.png)・[決定後](docs/vs-flow/mix.png)
2. 穴あけで続けて刺そうと連打すると、押し直すたびに針が戻り「早すぎる」のまま0/24。手を離して次の重なりを待つよう連続ミス時に案内する。間隔を取ると24/24まで進めた。[連打後](docs/vs-flow/afterhole.png)
3. [敗北](docs/vs-flow/retry.png)から[コンティニュー](docs/vs-flow/continue1.png)に進んで再戦を選ぶとき、補足に目が移り、カウントとの関係に迷った。ボタンの上の説明を外し、台詞と選択肢に絞る。

4. [初戦の蒸らし設定](docs/vs-flow/timerlock.png)。博士戦で使えた10秒にしてもスタートできない。候補の3分・5分・8分は出るが初戦で3分以上必要なことが分からない。開始可能な下限を案内する。

## 初回の通しプレイ

なるに0対3で敗北。再戦は水約54%、チョコレート12g、12穴、5分、2口で[なるに2対1](docs/vs-flow/naru.png)。あげは戦へ。

[あげはに2対0](docs/vs-flow/ageha.png)。配合はピーチ5g、ブルーベリー4g、バニラ3g。アダム戦ではローズ8gとしろくまグミ4gを配合。

[アダム戦は3対0](docs/vs-flow/adam.png)。3口目で最適温に合わせ、提供。みんと戦はレモン8gとダブルアップル4g。

[みんと戦は3対0](docs/vs-flow/minto.png)。[4店撃破後](docs/vs-flow/finalselect.png)の勝負ボタンから博士に挑戦。

博士は4店の葉を各3g。吸い感は普通、蒸らし5分、5被弾。最適温で提供したが[0対4で敗北](docs/vs-flow/drlose.png)。蒸らし時間を変えて再戦。

再戦はタイマーの秒を1回押して10秒、被弾0、4口で最適温。[博士に4対0で全員撃破](docs/vs-flow/bossretry.png)。初回20分46秒。

## 修正ごとの再プレイ

### 再プレイ 1
2を解消。初戦のチョコレート12g→ノーマル→12穴で連打を再現。[空打ち直後](docs/vs-flow/fixedhole.png)から指を離し、ひし形に重なるのを待って押し直すと[完走](docs/vs-flow/holeok.png)。炭焼きへ遷移。最初の空打ちから案内する。

### 再プレイ 2
1を解消。タイトル→なる→堅実で[21%](docs/vs-flow/low.png)、[65%](docs/vs-flow/high.png)、[49%](docs/vs-flow/ideal.png)の順に確認。過不足が決定の下にも出て、適量で消えた。[320×568](docs/vs-flow/shortwater.png)で再度注ぐ→こぼす→決定→配合まで確認。

### 再プレイ 3
3を解消。初回は補足を言い換えたが、依頼に合わせて水煙VSの補足自体を削除。なるに0対3で敗北後、320×568で[カウント終了後](docs/vs-flow/cleanend.png)に「相手選択に戻る」を押し、[4店の一覧](docs/vs-flow/cleanback.png)へ戻った。

### 再プレイ 4
4を解消。なる戦前のつづきから再開。未勝利時の短い解説でも[10秒の時に3分以上と明示](docs/vs-flow/timerfix.png)。320×568で[3分を選ぶ](docs/vs-flow/timershort.png)と開始の案内に変わり、[蒸らし結果](docs/vs-flow/timerclear.png)まで確認。初勝利後の自由な時間指定は維持。

## 関連検査（初回修正時）

ローカルで22件通過。初回の first-water-coaching-while-pouring は実プレイと同時に走らせた際、排水停止後に43.12%となり失敗。実プレイを閉じ、同じコード・同じ判定で単独再実行して通過。原因は未確定。

- Nodeで battle_trial、versus_duel、water、water_comfort、water_pour、pull_water、foil_holes、continue_context と対戦ルームの rooms.test
- Chromiumで continue_screen、continue_vertical
- look_vertical の水入れ6件、穴あけ2件、VSタイトルと配合長押し、詰め方から蒸らし設定の計11件

## 初回修正後の通しプレイ

967dbba の新規プロフィールでタイトルから「店主に挑戦」を選択。

[なる 2対1](docs/vs-flow/lastnaru.png)。堅実、チョコレート12g、12穴、3分、5口。吸い出し中の提供は受け付けない。完了の案内後に提供できた。

[あげは 3対0](docs/vs-flow/lastageha.png)。初勝利後は10秒の蒸らしを開始できた。被弾0、5口で最適温。

[アダム 3対0](docs/vs-flow/lastadam.png)。ローズとしろくまグミを配合し、ダブルアップルを獲得。

[みんと 3対0](docs/vs-flow/lastminto.png)。レモンとダブルアップルで4店目を撃破。

[チャコール博士 4対0、全員撃破](docs/vs-flow/lastdoctor.png)。4店の報酬を各3g、吸い感は普通、10秒で被弾0、5口で提供。91.4点、クリアタイム10分18秒。4件すべて解消し、最終周で追加の詰まりなし。

## 補足削除後の最終周

60ce62509。mainの本編案内と採点変更を取り込んだ後、新規の店主に挑戦でなるに0対3。[390×844のコンティニュー](docs/vs-flow/newcontinue.png)で補足がないことを確認。320×568で「なると再戦」から[機材選択](docs/vs-flow/newgear.png)に戻れた。時限のある回の読み上げと本編の説明は維持。

[なる再戦は3対0](docs/vs-flow/newnaru.png)。3分を選択し3口目で最適温。[あげはは3対0](docs/vs-flow/newageha.png)。10秒、被弾なし。

[アダムは3対0](docs/vs-flow/newadam.png)。ダブルアップルを受け取って次の店へ。

[みんとは3対0](docs/vs-flow/newminto.png)。4店撃破、ボス戦へ。

[博士は4対0で全員撃破](docs/vs-flow/newdoctor.png)。報酬の葉を各3g、蒸らし10秒、4口目で最適温。92.6点、12分03秒。補足を外した最終周でも新規の詰まりなし。
