# つむぎ サービス試し（#4468）

つむぎだけ先に5パターン作った試し。残す・捨てるかはオーナー確認後。他の7人はまだ作らない。

枝は `grok/4468-service-preview-tsumugi`（`origin/main` から分岐。`_b` 枠は main に既にあるため、#4470 の `grok/romance-doki` には乗せていない）。

## プレビューの開き方

リポジトリの根（worktree なら `/tmp/wt-4468-svc`）で:

```
python3 -m http.server 8765
```

- 一覧: http://localhost:8765/remake/previews/service-tsumugi/
- 縦画面で連続: http://localhost:8765/remake/previews/portrait-stage/index.html?view=play&scene=stills&set=svc
- 1本だけ: 同じ URL に `&still=cg_tsumugi_lover_tablet`（hands / door / paint / towel）

本編のセーブは変わらない。恋人ルートでは各 `_b` が一度ずつ流れる。

## 5パターン

1. **キュン・同じタブレット** `lover_tsumugi_lv1_b` / `cg_tsumugi_lover_tablet` — つむぎの部屋で同じ画面を覗き、額が触れそうになる。
2. **キュン・手の輪郭** `lover_tsumugi_lv2_b` / `cg_tsumugi_lover_hands` — 公園のベンチで手の輪郭を描き、帰りまで離さないでと頼む。
3. **エッチ・ドアの部屋着** `lover_tsumugi_lv3_b` / `cg_tsumugi_lover_door` — 少し早く訪ねるとキャミソールで出てきて、肩紐がずれている。
4. **エッチ・絵の具** `lover_tsumugi_lv4_b` / `cg_tsumugi_lover_paint` — 紫の絵の具が襟の内側へ。シャツを開けてキャミの上から確認する。
5. **エッチ上限・風呂上がり** `lover_tsumugi_lv5_b` / `cg_tsumugi_lover_towel` — タオル姿で戻り、「顔だけ見て」「近いのは嫌いじゃない」と言う。

## ファイル

- ゲーム用スチル: `remake/img/cgs/portrait/cg_tsumugi_lover_*.webp`（1024×1536、LFS 例外の実ファイル）
- こちらの作業コピー: `game/*.png` `game/*.webp`
- コンタクトシート: `contact-sheet.png`
- 縦画面スクリーンショット: `screenshots/`
- 生成プロンプト: `prompts/`

お祭り・浴衣は使っていない。季節は変えていない。
