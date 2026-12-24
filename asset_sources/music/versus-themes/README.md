# 水煙VSの対戦相手別BGM

#6060・#6050。OpenAI Soundで生成したインストゥルメンタルを編集した。作業中の手元に合うようロック色を抑えたD案も含め、5人それぞれ4案から選曲中。ここでは接続確認用に各キャラクターのA案を使う。

| 相手 | 曲名 | マスター | 聴きどころ |
| --- | --- | --- | --- |
| なる | 真っ向勝負 | [naru.flac](naru.flac) | 二本のギターが重なり、終盤は弦の返しから頭へ戻る |
| あげは | シュガーステップ | [ageha.flac](ageha.flac) | 跳ねるベースに高い弦の短いフレーズが乗る |
| アダム | 楽園の王冠 | [adam.flac](adam.flac) | 重いギターと鍵盤が交互に前に出る |
| みんと | 薄荷一閃 | [minto.flac](minto.flac) | 笛の旋律をギターが引き継ぐ |
| チャコール博士 | 臨界点 | [dr_charcoal.flac](dr_charcoal.flac) | 機械的な低音に高いシンセが切り込む |

## 再生の範囲

[水煙VSの作業台](../../../remake/js/versus/craft.js)で、8秒のVS開幕演出と機材選択を終えて水入れに進むと、その対戦相手の曲を流す。専用曲は制作ランクの第1段階（D・C・B）だけ。A・Sは「Coast Light」、SS・SSSは「Solar Tide」。B以下に下がったときは、相手の曲の末尾2小節から頭につなぐ。通常の本編では第1段階に「After Hours」を使う。選んだ相手の音源が読めない場合も通常の3曲を使う。

穴あけ・炭焼き・蒸らしの終了時に、完了した工程の平均点を[水煙VSの結果と同じ境目](../../../remake/js/versus/rules.js)で評価する。80点で第2段階、90点で第3段階に入る。吸い出し後は作業台を閉じて曲を止める。結果の評価には完成品質と吸い出しの点も含め、93点からSSSとする。店主の味のボーナスは投票だけに効く。

## 収録と書き出し

各マスターは126 BPM、4拍子16小節、ステレオ44.1 kHz、片チャンネル1,344,000サンプル（約30.476秒）。次の周の最初の打音を残してつなぎ、音量を約−15.5 LUFSに合わせた。[既存のランク曲](../../../assets/audio/craft/README.md)と同じく、ゲーム用MP3にはループ前後に各100 msの循環余白を入れる。再生時に余白を外す。

リポジトリのルートで、例えばなる戦の音源を再出力する場合は以下を実行する。

```sh
ffmpeg -i asset_sources/music/versus-themes/naru.flac -af 'aloop=loop=2:size=1344000,atrim=start_sample=1339590:end_sample=2692410,asetpts=PTS-STARTPTS' -map_metadata -1 -c:a libmp3lame -b:a 192k assets/audio/craft/themes/naru.mp3
```
