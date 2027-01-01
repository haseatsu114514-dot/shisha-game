# shisha-game

水煙前線 -EN:CODE-（シーシャ屋アドベンチャー＆シミュレーション）。

本編は **`remake/`**。第1〜5章とエンディングを遊べます。起動・操作・テストは [本編の案内](remake/README.md) を参照してください。
公式プロモーションサイトは `promo/`（`promo/README.md`。公開先は GitHub Pages の `/promo/`）。
AI向けの入口は `AGENTS.md`（Claude Code は `CLAUDE.md`）、資料の地図は `docs/current_documentation_guide.md` です。

本編は縦画面「煙の舞台」を採用しています。ローカルで遊ぶときは `python3 remake/tools/serve_preview.py --port 8123` を実行し、スマホの縦持ちかPCの縦長ウィンドウで開いてください。[ローカルの本編](http://127.0.0.1:8123/remake/) · [起動手順](remake/README.md)

既存のPlaywright回帰テストを実行する場合は、テスト用サーバーの起動手順を参照してください。[ブラウザ回帰検証](docs/tools/remake_browser_checks.md)

## 水煙VS（シーシャバーサス）

[水煙VSを遊ぶ](https://haseatsu114514-dot.github.io/shisha-game/remake/versus.html) · ストーリーとCPU対戦は同じタイトルから選べます。CPU戦で作った一台は、挑戦状にして友達に送れます。

公開・試遊ともに `main` の `remake/versus.html` を使います。動作確認も同じリンクで行い、旧試遊ブランチは配布しません。合言葉で同時に遊ぶ場合のみ[対戦サーバー](tools/versus-room/README.md)が必要です。

## ブラウザ版のセーブと配布

同じプレイ用リンクを渡すだけで、受け取った人はそれぞれのブラウザ（プロファイル）で進行を自動保存できます。通常は端末に保存します。希望する場合は、タイトルの **DATA（引き継ぎ＆バックアップ）** からGoogleでオンラインバックアップを使えます。同じ端末・同じブラウザプロファイルを複数人で使う場合は、セーブも共有されます。

- 配布には更新後も同じサイトのプレイ用リンクを使ってください。配布先のドメイン・HTTP/HTTPS・ポートを変えると、元のセーブは自動では表示されません。
- 普段使うブラウザで開くことを勧めてください。シークレットモードやサイトデータの削除でセーブが消えることがあります。
- 機種変更、別ブラウザ、iPhoneのホーム画面版などに移る前は、タイトルの **DATA（引き継ぎ＆バックアップ）** から、セーブをコピーするかファイルとして保存してください。移行先でもDATAから取り込みます。[セーブとオンラインバックアップの仕様](docs/spec/cloud_save.md)を参照してください。

## Git Safety

This project has extra guardrails to reduce unrelated-history PRs and
"ancestor reversion" accidents.

### One-time setup per clone

Run this once after cloning:

```bash
./tools/enable_git_hooks.sh
```

This enables the repo-managed `pre-commit` / `pre-push` hooks in `.githooks/`
and records this folder as the canonical checkout. Worktrees made from it
(`git worktree add`) pass the checks too.

### Before creating a PR

Run:

```bash
./tools/check_git_safety.sh
```

The check fails if:

- the folder is not the canonical checkout (or a worktree of it)
- `project.godot` exists — the Godot version was deleted on 2026-06-15,
  so such a folder is a stale copy
- `data/`, `assets/` or `remake/` is missing
- `origin/main` is missing or unrelated to the current branch
- the working copy is pointed at the wrong repository by mistake

It warns when the branch is behind `origin/main`.

### Workflow rules

- GitHub (`origin`) is the only source of truth. Do not leave work only
  on a PC folder, in `outputs/`, in a stash, or in an image library.
- Start each task with `git fetch origin` and a new branch from the latest
  `origin/main`.
- Commit and push to the work branch at every checkpoint. If a push is
  blocked, stop and report instead of saving patch files locally.
- Commit generated images/audio right away (`assets/` or `asset_sources/`).
- Do not push directly to `main`.
- Do not use `git push --force` on shared branches.
- If `./tools/check_git_safety.sh` fails, stop and fix the Git layout first.
