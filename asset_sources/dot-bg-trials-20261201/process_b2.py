#!/usr/bin/env python3
"""#4484 b2 redo: process only pattern-B ageha + compact cinema. Do not touch shop-duty."""
from __future__ import annotations
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import sys
sys.path.insert(0, "/workspace/gbtask-4484")
from process_trials import (
    RAW, CLEAN, TALL, GAME, VERT, CONTACT, ADOPTED,
    PATTERNS, PLACES, PLACE_CROP,
    snap_quantize, unique_colors, find_screen_box,
    crop_to_34, make_tall_and_game, vertical_mock, labeled_phone,
    make_contact_sheet, font,
)

CELL, COLORS = 2, 128


def composite_pB_space():
    shark = Image.open(RAW / "pB_cinema.jpg").convert("RGB")
    space = Image.open(RAW / "pB_cinema_b2_space_gen.jpg").convert("RGB")
    sx0, sy0, sx1, sy1 = find_screen_box(shark)
    tx0, ty0, tx1, ty1 = find_screen_box(space)
    print(f"shark screen=({sx0},{sy0})-({sx1},{sy1}) size={sx1-sx0}x{sy1-sy0}")
    print(f"space screen=({tx0},{ty0})-({tx1},{ty1}) size={tx1-tx0}x{ty1-ty0}")
    # inset to stay inside the frame
    if sx1 - sx0 > 8 and sy1 - sy0 > 8:
        ix0, iy0, ix1, iy1 = sx0 + 2, sy0 + 2, sx1 - 2, sy1 - 2
    else:
        ix0, iy0, ix1, iy1 = sx0, sy0, sx1, sy1
    # extract space screen with a slight inset too
    if tx1 - tx0 > 8 and ty1 - ty0 > 8:
        src = space.crop((tx0 + 2, ty0 + 2, tx1 - 2, ty1 - 2))
    else:
        src = space.crop((tx0, ty0, tx1, ty1))
    fitted = src.resize((ix1 - ix0, iy1 - iy0), Image.BOX)
    lw, lh = max(1, fitted.width // 2), max(1, fitted.height // 2)
    fitted = fitted.resize((lw, lh), Image.BOX).resize(fitted.size, Image.NEAREST)
    out = shark.copy()
    out.paste(fitted, (ix0, iy0))
    dest = RAW / "pB_cinema_space.jpg"
    out.save(dest, quality=95)
    a, b = np.array(shark), np.array(out)
    mask = np.ones(a.shape[:2], dtype=bool)
    mask[iy0:iy1, ix0:ix1] = False
    diff = np.abs(a[mask].astype(int) - b[mask].astype(int)).sum()
    changed = (a != b).any(axis=2).mean()
    print(f"space composite outside-diff={diff} (expect 0) changed_frac={changed:.4f}")
    return dest


def process_pB(place, top, bot):
    raw = Image.open(RAW / f"pB_{place}.jpg").convert("RGB")
    clean = snap_quantize(raw, CELL, COLORS)
    tall, game = make_tall_and_game(clean, top, bot, CELL, COLORS)
    stem = f"pB_{place}"
    clean.save(CLEAN / f"{stem}.png")
    tall.save(TALL / f"{stem}.png")
    game.save(GAME / f"{stem}.png")
    game.save(GAME / f"{stem}.webp", lossless=True)
    print(f"{stem}: raw={raw.size} clean_colors={unique_colors(clean)} tall_colors={unique_colors(tall)} crop=({top},{bot})")
    return clean, tall, game


def crop_preview_strip(clean, place, candidates, out_path):
    """Show several 3:4 crops side by side for QA."""
    phones = []
    for top, bot, label in candidates:
        tall, game = make_tall_and_game(clean, top, bot, CELL, COLORS)
        phones.append(labeled_phone(game, "路地裏シネマ" if "cinema" in place else "あげはの店", f"{label}  crop {top}/{bot}", scale=2))
    gap, header = 16, 70
    w = sum(p.width for p in phones) + gap * (len(phones) - 1) + 40
    h = max(p.height for p in phones) + header + 16
    canvas = Image.new("RGB", (w, h), (12, 10, 16))
    d = ImageDraw.Draw(canvas)
    d.text((20, 16), f"{place} crop previews (keep smallness / shop in the vertical band)", font=font(24, bold=True), fill=(255, 255, 255))
    x = 20
    for p in phones:
        canvas.paste(p, (x, header))
        x += p.width + gap
    canvas.save(out_path)
    print("wrote", out_path, canvas.size)


def two_col_cmp(place, meta, out_name):
    adopted = Image.open(ADOPTED / meta["adopted"]).convert("RGB")
    game = Image.open(GAME / f"pB_{place}.png")
    phones = [
        labeled_phone(adopted, meta["hud"], "現行（採用済み）", scale=2),
        labeled_phone(game, meta["hud"], "パターンB　ハード（描き直し）", scale=2),
    ]
    gap, header = 24, 110
    w = sum(p.width for p in phones) + gap * (len(phones) - 1) + 48
    h = max(p.height for p in phones) + header + 20
    canvas = Image.new("RGB", (w, h), (12, 10, 16))
    d = ImageDraw.Draw(canvas)
    d.text((24, 16), f"{meta['title']}　縦画面　現行 vs パターンB（描き直し）", font=font(28, bold=True), fill=(255, 255, 255))
    d.text((24, 54), "ABC帯ではありません。左が現行の採用済み、右が今回の新規描き起こし（ハード）。", font=font(16), fill=(200, 196, 210))
    if place == "ageha":
        note = "MELTY PUFF（シーシャ店）。入口の実寸プリクラブース、豹柄ソファ、レジ、商店街の窓。"
    else:
        note = "小さなB級館。席は2列ほどの少数、天井は低く、スクリーンは近い。同じアングル。"
    d.text((24, 78), note, font=font(16), fill=(200, 196, 210))
    x = 24
    for p in phones:
        canvas.paste(p, (x, header))
        x += p.width + gap
    dest = VERT / out_name
    canvas.save(dest)
    print("wrote", dest, canvas.size)


def rebuild_abc_cmp(place):
    meta = PLACES[place]
    adopted = Image.open(ADOPTED / meta["adopted"]).convert("RGB")
    phones = [labeled_phone(adopted, meta["hud"], "現行（採用済み）", scale=2)]
    for pat, spec in PATTERNS.items():
        game = Image.open(GAME / f"{pat}_{place}.png")
        phones.append(labeled_phone(game, meta["hud"], spec["title"], scale=2))
    for label, im, cap in (
        ("adopted", adopted, "現行（採用済み）"),
        ("pA", Image.open(GAME / f"pA_{place}.png"), "パターンA"),
        ("pB", Image.open(GAME / f"pB_{place}.png"), "パターンB"),
        ("pC", Image.open(GAME / f"pC_{place}.png"), "パターンC"),
    ):
        vertical_mock(im, meta["hud"], cap, scale=2).save(VERT / f"{label}_{place}.png")
    gap, header = 24, 90
    w = sum(p.width for p in phones) + gap * (len(phones) - 1) + 48
    h = max(p.height for p in phones) + header + 20
    canvas = Image.new("RGB", (w, h), (12, 10, 16))
    d = ImageDraw.Draw(canvas)
    d.text((24, 18), f"{meta['title']}　縦画面（実フレーム相当）", font=font(32, bold=True), fill=(255, 255, 255))
    d.text((24, 56), "左が現行の採用済み。Bは描き直したハード。AとCは比較用の前回試作のまま。", font=font(18), fill=(200, 196, 210))
    x = 24
    for p in phones:
        canvas.paste(p, (x, header))
        x += p.width + gap
    canvas.save(VERT / f"cmp_{place}.png")
    print("wrote", VERT / f"cmp_{place}.png", canvas.size)


def cinema_swap_sheet():
    shark = labeled_phone(Image.open(GAME / "pB_cinema.png"), "路地裏シネマ", "パターンB　サメ", scale=2)
    space = labeled_phone(Image.open(GAME / "pB_cinema_space.png"), "路地裏シネマ", "パターンB　宇宙（スクリーンのみ）", scale=2)
    gap, header = 24, 90
    w = shark.width + space.width + gap + 48
    h = max(shark.height, space.height) + header + 20
    canvas = Image.new("RGB", (w, h), (12, 10, 16))
    d = ImageDraw.Draw(canvas)
    d.text((24, 18), "路地裏シネマ　スクリーンだけ差し替え（同じ小さな部屋・同じアングル）", font=font(26, bold=True), fill=(255, 255, 255))
    d.text((24, 56), "部屋のピクセルは同一。変わっているのはスクリーンの中だけ。", font=font(16), fill=(200, 196, 210))
    canvas.paste(shark, (24, header))
    canvas.paste(space, (24 + shark.width + gap, header))
    dest = VERT / "cinema_screen_swap_pB.png"
    canvas.save(dest)
    print("wrote", dest, canvas.size)


if __name__ == "__main__":
    composite_pB_space()
    # first snap 9:16 and preview cinema crops
    raw_c = Image.open(RAW / "pB_cinema.jpg").convert("RGB")
    clean_c = snap_quantize(raw_c, CELL, COLORS)
    crop_preview_strip(
        clean_c, "cinema",
        [
            (50, 270, "旧crop（床多め）"),
            (80, 240, "床やや残す"),
            (120, 200, "均衡"),
            (160, 160, "均等"),
            (200, 120, "手前の席を残す"),
        ],
        VERT / "_cinema_crop_previews.png",
    )
    raw_a = Image.open(RAW / "pB_ageha.jpg").convert("RGB")
    clean_a = snap_quantize(raw_a, CELL, COLORS)
    crop_preview_strip(
        clean_a, "ageha",
        [
            (30, 290, "旧crop"),
            (40, 280, "やや天井"),
            (80, 240, "袋を残す"),
            (120, 200, "床多め残す"),
        ],
        VERT / "_ageha_crop_previews.png",
    )
    print("previews only; official process after QA")
