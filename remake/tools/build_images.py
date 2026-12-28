"""リメイク版の表示用に、画像を軽い WebP へ変換して remake/img/ に置く（元の PNG は assets/ のまま・旧版も無変更）。

使い方:  python3 remake/tools/build_manifest.py  （最後にこのスクリプトも自動で走る）
         python3 remake/tools/build_images.py    （WebP だけ作り直すとき）
- 対象: remake/data/manifest.json に載っている 背景・CG・立ち絵・作業台素材 ＋ タイトル絵・ロゴ
- 1枚ずつ「可逆（ドット絵の輪郭がにじまない）」と「非可逆 q90」を作り、小さいほうを採る
- 会話の立ち絵は「可逆」と「非可逆 q92＋劣化なしの透明」の小さいほう。細線がにじむ新版の一部は可逆または q99。
- 作業台素材は長辺 1280px まで縮める（画面上の最大表示より大きい分は通信の無駄）
- 変換済みで元より新しいファイルは作り直さない。作った一覧は manifest.json の "webp" に書く
  （ゲームは一覧にある画像だけ WebP を使い、無いものは assets/ の PNG を読む）
"""
import io
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "assets"
OUT = ROOT / "remake" / "img"
MANIFEST = ROOT / "remake" / "data" / "manifest.json"
MAX_EDGE = {"ui/making": 1280}
# 再描画した自宅は輪郭を保ちながら、晴れ昼夜の合計を旧WebP容量内に収める。
# 橙須の地図は 2560x1440 で、1枚 1.2MB 以下に収める（#4800 オーナー決定。手描きの画風は書き込みが多く、品質80では超えるので76）。
# 橙須の従来の正方形地図（2048x2048・MSV07）も同じ上限に収める。
# 夜は窓や街灯の細かい光で重くなるので、昼より2つ下げる（MSV08 の描き直しで 76・58 では1.2MBを超えた）。
# 東京の正方形地図（2048×2048・#5959 で描き直し）は白線や窓枠を保ちつつ、昼夜各1.2MB以内に収める。
WEBP_QUALITY = {"backgrounds/bg_home_": 74, "backgrounds/bg_tonari_inside_": 62, "backgrounds/bg_street_": 62,
                "backgrounds/bg_osu_map_day": 76, "backgrounds/bg_osu_map_night": 74,
                "backgrounds/bg_osu_map_tall_day": 58, "backgrounds/bg_osu_map_tall_night": 56,
                "backgrounds/bg_tokyo_map_tall_day": 58, "backgrounds/bg_tokyo_map_tall_night": 72}


def targets(m):
    rel = [f"backgrounds/{b}" for b in m["backgrounds"]]
    rel += [f"cgs/{c}" for c in m["cgs"]]
    rel += [f"ui/making/{x}" for x in m["making"]]
    rel += [f"ui/scene_props/{x}" for x in m.get("sceneProps", [])]
    rel += [art["background"] for art in m.get("introArt", {}).values()]
    for ch, p in m["portraits"].items():
        rel += [f"sprites/characters/{ch}/chr_{ch}_{f}.png" for f in p["faces"]]
    for style, characters in m.get("portraitVariants", {}).items():
        for ch, p in characters.items():
            rel += [f"sprites/character_variants/{style}/{ch}/chr_{ch}_{f}.png" for f in p["faces"]]
    rel += ["ui/title_arts/title_art_keyvisual_01.png", "ui/ui_title_logo.png", "ui/ui_title_logo_rich.png"]
    rel += [f"ui/title_arts/{art['file']}" for art in m.get("titleArts", [])]
    rel += ["ui/chapters/ch1_keyart.png"]
    rel += [f"ui/continue/{name}" for name in m.get("continueUI", [])]
    rel += [f"ui/face_icons/{name}" for name in m.get("faceIcons", [])]
    rel += [f"ui/face_icons/{style}/{name}" for style, names in m.get("faceIconVariants", {}).items() for name in names]
    return [r for r in rel if (ASSETS / r).exists()]


PORTRAIT_QUALITY = 92
# #6365 元PNGからの作り直しと、公開時の Blender 出力の変換で同じ設定を使う。
# 金色のマイクや猫のひげ、水着の細い縁は品質を上げても色がにじむので可逆にする。
LOSSLESS_PORTRAITS = (
    "sprites/character_variants/new/pakki/",
    "sprites/character_variants/new/tetsuko/",
    "sprites/character_variants/new/rio/chr_rio_swim_",
)
DETAILED_PORTRAITS = (
    "sprites/character_variants/new/hajime/",
    "sprites/character_variants/new/tsumugi/chr_tsumugi_swim_",
    *(f"sprites/character_variants/new/tsumugi/chr_tsumugi_{face}." for face in (
        "baito_mouthsmile", "bottom", "bow", "dark", "fake_smile", "mouthsmile", "vacant", "vacant_smile",
    )),
)


def is_portrait(rel: str) -> bool:
    """会話で出す立ち絵（旧画風と新画風）。比較用の画風（nanami など）は含めない。"""
    return rel.startswith("sprites/characters/") or rel.startswith("sprites/character_variants/new/")


def encode(src: Path, rel: str) -> bytes:
    im = Image.open(src)
    has_alpha = im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info)
    im = im.convert("RGBA" if has_alpha else "RGB")
    for prefix, edge in MAX_EDGE.items():
        if rel.startswith(prefix) and max(im.size) > edge:
            k = edge / max(im.size)
            im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    # 会話の立ち絵（旧画風・新画風）は、原則として品質92の非可逆＋劣化なしの透明（輪郭の抜けはそのまま）。
    # 劣化なしの約3割の大きさで、スマホの回線でも表情の差し替えが間に合う（2026-11-13 オーナー「品質92に落とすの試してみたい」・LD03）。
    # 元の PNG（assets/）は劣化なしのまま残すので、戻すときはここを外して作り直せばよい。
    if is_portrait(rel):
        lossless = io.BytesIO()
        im.save(lossless, "WEBP", lossless=True, method=6, exact=True)
        if rel.startswith(LOSSLESS_PORTRAITS):
            return lossless.getvalue()
        quality = 99 if rel.startswith(DETAILED_PORTRAITS) else PORTRAIT_QUALITY
        lossy = io.BytesIO()
        im.save(lossy, "WEBP", quality=quality, alpha_quality=100, method=6)
        return min(lossless.getvalue(), lossy.getvalue(), key=len)
    # 比較用の画風（nanami）・チェキの手書き文字・斧投げの絵は、再ビルド時も可逆で保つ。
    if (rel.startswith("sprites/character_variants/")
            or rel == "cgs/cg_minto_first_cheki.png"
            or rel.startswith("ui/axe_throw/")):
        b = io.BytesIO()
        im.save(b, "WEBP", lossless=True, quality=100, method=6, exact=True)
        return b.getvalue()
    facility = rel in (
        "backgrounds/bg_c_station_day.png", "backgrounds/bg_c_station_night.png",
        "backgrounds/bg_c_station_lobby.png", "backgrounds/bg_fookah_showroom.png",
        "backgrounds/bg_c_station_overcast_day.png", "backgrounds/bg_c_station_overcast_night.png",
        "backgrounds/bg_shop.png", "backgrounds/kemurikusa.png",
        "backgrounds/peppermint.png", "backgrounds/bg_tournament_stage.png",
    )
    quality = 62 if facility else next((value for prefix, value in WEBP_QUALITY.items() if rel.startswith(prefix)), 90)
    best = None
    for opts in ({"lossless": True, "method": 6}, {"quality": quality, "method": 6}):
        b = io.BytesIO()
        im.save(b, "WEBP", **opts)
        if best is None or len(b.getvalue()) < len(best):
            best = b.getvalue()
    return best


def main():
    m = json.loads(MANIFEST.read_text(encoding="utf-8"))
    done, before, after = [], 0, 0
    for rel in targets(m):
        src = ASSETS / rel
        dst = OUT / Path(rel).with_suffix(".webp")
        if not (dst.exists() and dst.stat().st_mtime >= src.stat().st_mtime):
            dst.parent.mkdir(parents=True, exist_ok=True)
            dst.write_bytes(encode(src, rel))
        done.append(rel)
        before += src.stat().st_size
        after += dst.stat().st_size
    m["webp"] = sorted(done)
    MANIFEST.write_text(json.dumps(m, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(done)} images: PNG {before / 1e6:.1f}MB -> WebP {after / 1e6:.1f}MB")


if __name__ == "__main__":
    main()
