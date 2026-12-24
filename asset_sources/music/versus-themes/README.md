# 水煙VSの対戦相手別BGM

#6060・#6050。OpenAI Soundで生成したインストゥルメンタル5曲を編集し、ここにループ用のマスターを収録した。

| 相手 | 曲名 | マスター | 聴きどころ |
| --- | --- | --- | --- |
| なる | 真っ向勝負 | [naru.flac](naru.flac) | 二本のギターが重なり、終盤は弦の返しから頭へ戻る |
| あげは | シュガーステップ | [ageha.flac](ageha.flac) | 跳ねるベースに高い弦の短いフレーズが乗る |
| アダム | 楽園の王冠 | [adam.flac](adam.flac) | 重いギターと鍵盤が交互に前に出る |
| みんと | 薄荷一閃 | [minto.flac](minto.flac) | 笛の旋律をギターが引き継ぐ |
| チャコール博士 | 臨界点 | [dr_charcoal.flac](dr_charcoal.flac) | 機械的な低音に高いシンセが切り込む |

## 再生の範囲

[水煙VSの作業台](../../../remake/js/versus/craft.js)で、8秒のVS開幕演出が終わり配合を始めると、その対戦相手の曲を流す。専用曲は制作ランクの第1段階（D・C・B）だけ。A・Sは「Coast Light」、SS・SSSは「Solar Tide」。B以下に下がったときは、相手の曲の末尾2小節から頭につなぐ。通常の本編では第1段階に「After Hours」を使う。選んだ相手の音源が読めない場合も通常の3曲を使う。

水煙VSの作業台には総合ランク表示がない。音楽に限り、炭焼きが終わったらその点、蒸らしが終わったら（炭焼きの点×2＋蒸らしの点）÷3を[第1章と同じ境目](../../../remake/js/craft/cumulative-rank.js)で評価する。投票と同じ比率で完了済みの工程だけを使う。吸い出し後は作業台を閉じて曲を止める。投票、経験値、セーブにはこの評価を使わない。

## 収録と書き出し

各マスターは126 BPM、4拍子16小節、ステレオ44.1 kHz、片チャンネル1,344,000サンプル（約30.476秒）。次の周の最初の打音を残してつなぎ、音量を約−15.5 LUFSに合わせた。[既存のランク曲](../../../assets/audio/craft/README.md)と同じく、ゲーム用MP3にはループ前後に各100 msの循環余白を入れる。再生時に余白を外す。

リポジトリのルートで、例えばなる戦の音源を再出力する場合は以下を実行する。

```sh
ffmpeg -i asset_sources/music/versus-themes/naru.flac -af 'aloop=loop=2:size=1344000,atrim=start_sample=1339590:end_sample=2692410,asetpts=PTS-STARTPTS' -map_metadata -1 -c:a libmp3lame -b:a 192k assets/audio/craft/themes/naru.mp3
```
