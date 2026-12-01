#!/usr/bin/env python3
"""#4484: snap-to-grid cleanup of NEW pixel-art drawings, pack, vertical mockups, contact sheet.

These images were drawn as new compositions (not conversions of the adopted
or painted backgrounds). Cleanup only snaps a newly generated image to a
pixel grid and a color budget.
"""
from __future__ import annotations

from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path("/workspace/gbtask-4484")
RAW = ROOT / "trials" / "raw"
CLEAN = ROOT / "trials" / "clean"
TALL = ROOT / "trials" / "tall"
GAME = ROOT / "trials" / "game"
VERT = ROOT / "vertical"
CONTACT = ROOT / "contact"
ADOPTED = ROOT / "ref" / "adopted"

for d in (CLEAN, TALL, GAME, VERT, CONTACT):
    d.mkdir(parents=True, exist_ok=True)

FONT_REG = "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"
FONT_BOLD = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"

def font(size, bold=False):
    path = FONT_BOLD if bold else FONT_REG
    try:
        return ImageFont.truetype(path, size=size, index=0)
    except Exception:
        return ImageFont.load_default()

# Pattern cleanup specs
PATTERNS = {
    "pA": dict(label="A", title="パターンA　細やか", sub="セル 2px / 約192色 / 柔らかい階調", cell=2, colors=192, crop_top=40, crop_bot=280),
    "pB": dict(label="B", title="パターンB　ハード", sub="セル 2px / 約128色 / 輪郭はっきり", cell=2, colors=128, crop_top=40, crop_bot=280),
    "pC": dict(label="C", title="パターンC　やや大粒", sub="セル 3px / 約160色 / 絵具的なかたまり", cell=3, colors=160, crop_top=40, crop_bot=280),
}

PLACES = {
    "tonari": dict(title="トナリ（昼）", file="tonari", adopted="bg_tonari_inside_day.png", hud="トナリ"),
    "ageha": dict(title="あげはの店", file="ageha", adopted="bg_ageha_shop.png", hud="あげはの店"),
    "cinema": dict(title="路地裏シネマ", file="cinema", adopted="bg_rojiura_cinema.png", hud="路地裏シネマ"),
    "cinema_space": dict(title="シネマ（宇宙・スクリーンのみ）", file="cinema_space", adopted="bg_rojiura_cinema_space.png", hud="路地裏シネマ"),
}

# Cinema uses a slightly more balanced crop so the screen stays centered.
for key in PATTERNS:
    if True:
        PATTERNS[key] = dict(PATTERNS[key])  # already set; per-place crop below

PLACE_CROP = {
    "tonari": (40, 280),
    "ageha": (30, 290),
    "cinema": (50, 270),
    "cinema_space": (50, 270),
}


def unique_colors(im: Image.Image) -> int:
    a = np.array(im.convert("RGB"))
    return int(len(np.unique(a.reshape(-1, 3), axis=0)))


def snap_quantize(im: Image.Image, cell: int, colors: int) -> Image.Image:
    """Light snap-to-grid + palette cleanup of a newly drawn image."""
    im = im.convert("RGB")
    w, h = im.size
    lw, lh = max(1, w // cell), max(1, h // cell)
    # Center-crop so the logical size times cell fits
    fit_w, fit_h = lw * cell, lh * cell
    x0 = (w - fit_w) // 2
    y0 = (h - fit_h) // 2
    src = im.crop((x0, y0, x0 + fit_w, y0 + fit_h))
    lo = src.resize((lw, lh), Image.BOX)
    q = lo.quantize(colors, method=Image.Quantize.MEDIANCUT, kmeans=2, dither=Image.Dither.NONE)
    rgb = q.convert("RGB")
    out = rgb.resize((fit_w, fit_h), Image.NEAREST)
    if (fit_w, fit_h) != (w, h):
        canvas = Image.new("RGB", (w, h), (0, 0, 0))
        canvas.paste(out, (x0, y0))
        # fill leftover edges with nearest pixel
        if x0:
            canvas.paste(out.crop((0, 0, 1, fit_h)).resize((x0, fit_h), Image.NEAREST), (0, y0))
        right = w - (x0 + fit_w)
        if right:
            canvas.paste(out.crop((fit_w - 1, 0, fit_w, fit_h)).resize((right, fit_h), Image.NEAREST), (x0 + fit_w, y0))
        if y0:
            canvas.paste(canvas.crop((0, y0, w, y0 + 1)).resize((w, y0), Image.NEAREST), (0, 0))
        bot = h - (y0 + fit_h)
        if bot:
            canvas.paste(canvas.crop((0, y0 + fit_h - 1, w, y0 + fit_h)).resize((w, bot), Image.NEAREST), (0, y0 + fit_h))
        return canvas
    return out


def find_screen_box(im: Image.Image):
    a = np.array(im.convert("RGB"))
    r, g, b = a[:, :, 0].astype(int), a[:, :, 1].astype(int), a[:, :, 2].astype(int)
    # Bluish (shark) OR purplish (space) picture area, not brown wood / red seats
    blue = (b > r + 15) & (b > g) & (b > 70)
    purple = (b > 80) & (r > 40) & (r < b + 40) & (g < b - 10) & (b > r)
    mask = blue | purple
    # Restrict to upper 60% (the screen lives there)
    H, W = mask.shape
    mask[int(H * 0.62):, :] = False
    row_frac = mask.mean(axis=1)
    col_frac = mask.mean(axis=0)
    rows = np.where(row_frac > 0.22)[0]
    cols = np.where(col_frac > 0.22)[0]
    if len(rows) == 0 or len(cols) == 0:
        ys, xs = np.where(mask)
        if len(xs) == 0:
            raise RuntimeError("screen not found")
        return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1
    return int(cols[0]), int(rows[0]), int(cols[-1]) + 1, int(rows[-1]) + 1


def composite_space_screens():
    space = Image.open(RAW / "space_screen.jpg").convert("RGB")
    for pat in ("pA", "pB", "pC"):
        cinema = Image.open(RAW / f"{pat}_cinema.jpg").convert("RGB")
        x0, y0, x1, y1 = find_screen_box(cinema)
        # Inset 1px to sit inside the black mat if present
        if x1 - x0 > 8 and y1 - y0 > 8:
            x0, y0, x1, y1 = x0 + 1, y0 + 1, x1 - 1, y1 - 1
        fitted = space.resize((x1 - x0, y1 - y0), Image.BOX)
        # Snap the inserted screen to the same cell as later cleanup roughly 2px
        lw, lh = max(1, fitted.width // 2), max(1, fitted.height // 2)
        fitted = fitted.resize((lw, lh), Image.BOX).resize(fitted.size, Image.NEAREST)
        out = cinema.copy()
        out.paste(fitted, (x0, y0))
        dest = RAW / f"{pat}_cinema_space.jpg"
        out.save(dest, quality=95)
        print(f"space composite {pat}: screen box=({x0},{y0})-({x1},{y1}) -> {dest}")
        # sanity: pixels outside the box must be identical
        a = np.array(cinema)
        b = np.array(out)
        mask = np.ones(a.shape[:2], dtype=bool)
        mask[y0:y1, x0:x1] = False
        diff = np.abs(a[mask].astype(int) - b[mask].astype(int)).sum()
        print(f"  outside-screen pixel diff sum={diff} (expect 0)")


def crop_to_34(im: Image.Image, top: int, bot: int) -> Image.Image:
    """720x1280 (9:16) -> 720x960 (3:4) by trimming floor (and a little ceiling)."""
    w, h = im.size
    target_h = int(round(w / 0.75))  # 960 if w=720
    # honor preferred top/bot if they sum to the excess
    excess = h - target_h
    if excess <= 0:
        return im
    t, b = top, bot
    if t + b != excess:
        # scale the preferred split
        if t + b == 0:
            t, b = 0, excess
        else:
            t = int(round(excess * t / (t + b)))
            b = excess - t
    return im.crop((0, t, w, h - b))


def make_tall_and_game(clean_9x16: Image.Image, top: int, bot: int, cell: int, colors: int):
    """Build 540x720 tall (game's vertical band) and 1280x720 packed file."""
    c34 = crop_to_34(clean_9x16, top, bot)  # ~720x960 already snapped at 9:16
    # Re-snap after the 3:4 crop/scale so the tall band is grid-aligned
    tall_hi = c34.resize((540, 720), Image.BOX) if c34.size != (540, 720) else c34
    # Prefer an integer-cell scale: first to logical, then nearest
    lw, lh = 540 // cell, 720 // cell
    logical = c34.resize((lw, lh), Image.BOX)
    q = logical.quantize(colors, method=Image.Quantize.MEDIANCUT, kmeans=2, dither=Image.Dither.NONE).convert("RGB")
    tall = q.resize((540, 720), Image.NEAREST)
    game = Image.new("RGB", (1280, 720))
    x0 = (1280 - 540) // 2  # 370
    game.paste(tall, (x0, 0))
    left = tall.crop((0, 0, 1, 720)).resize((x0, 720), Image.NEAREST)
    right = tall.crop((539, 0, 540, 720)).resize((1280 - x0 - 540, 720), Image.NEAREST)
    game.paste(left, (0, 0))
    game.paste(right, (x0 + 540, 0))
    return tall, game


def cover_crop(game_1280x720: Image.Image, box_w: int, box_h: int, focus_x=0.5, focus_y=0.4) -> Image.Image:
    """Simulate CSS background-size:cover + background-position on a 1280x720 image."""
    src_w, src_h = 1280, 720
    scale = max(box_w / src_w, box_h / src_h)
    sw, sh = int(round(src_w * scale)), int(round(src_h * scale))
    scaled = game_1280x720.resize((sw, sh), Image.NEAREST)
    # background-position percentages: the focus point of the image sits at the focus point of the box
    left = int(round(focus_x * sw - focus_x * box_w))
    top = int(round(focus_y * sh - focus_y * box_h))
    left = max(0, min(left, sw - box_w))
    top = max(0, min(top, sh - box_h))
    return scaled.crop((left, top, left + box_w, top + box_h))


def vertical_mock(game_im: Image.Image, place_name: str, caption: str, scale=2) -> Image.Image:
    """In-game vertical framing mock (iPhone-like 390x844, CSS --u and --top-h)."""
    W, H = 390 * scale, 844 * scale
    u = 10 * scale
    bottom_h = int(round(22.092 * u / scale) * scale)  # keep even
    # Recompute from CSS units exactly at this scale
    chips_h = int(6.4 * u)
    pad_gap = int(0.4 * u)
    ring = int(20.4 * 0.73 * u)
    pad_top = chips_h + pad_gap
    bottom_h = pad_top + ring + pad_gap
    shell_h = H
    top_h = shell_h - bottom_h
    img = Image.new("RGB", (W, H), (11, 8, 18))
    pic = cover_crop(game_im, W, top_h)
    img.paste(pic, (0, 0))
    # top shade
    shade = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shade)
    for i in range(int(10 * u)):
        a = int(180 * (1 - i / (10 * u)))
        sd.line([(0, i), (W, i)], fill=(11, 8, 18, a))
    # mask fade at bottom 14% of pic
    fade_h = int(top_h * 0.14)
    for i in range(fade_h):
        a = int(255 * (i / fade_h))
        y = top_h - fade_h + i
        sd.line([(0, y), (W, y)], fill=(11, 8, 18, a))
    # veil from 42% of top-h
    veil0 = int(top_h * 0.42)
    for y in range(veil0, top_h + 8):
        t = (y - veil0) / max(1, top_h - veil0)
        # approximate #0b0812 from 0% / 32% / 58% / 100% with alphas 0, 0x80, 0xb8, 0xd9
        if t < 0.32:
            a = int((t / 0.32) * 0x80)
        elif t < 0.58:
            a = int(0x80 + (t - 0.32) / 0.26 * (0xb8 - 0x80))
        else:
            a = int(0xb8 + min(1, (t - 0.58) / 0.42) * (0xd9 - 0xb8))
        sd.line([(0, y), (W, y)], fill=(11, 8, 18, min(230, a)))
    # bottom pad already deep
    sd.rectangle([0, top_h, W, H], fill=(11, 8, 18, 255))
    img = Image.alpha_composite(img.convert("RGBA"), shade).convert("RGB")
    d = ImageDraw.Draw(img)
    # HUD place
    d.rectangle([int(1.5 * u), int(1.6 * u), int(1.5 * u) + max(4, u // 8), int(1.6 * u) + int(3.4 * u)], fill=(195, 176, 255))
    d.text((int(2.4 * u), int(1.4 * u)), place_name, font=font(int(2.15 * u), bold=True), fill=(255, 255, 255))
    # dialogue box near bottom of pic
    bx0, by0 = int(1.2 * u), top_h - int(11.2 * u)
    bx1, by1 = W - int(1.2 * u), top_h - int(1.6 * u)
    d.rounded_rectangle([bx0, by0, bx1, by1], radius=int(0.6 * u), fill=(12, 9, 20, 230) if False else (18, 14, 28))
    d.rounded_rectangle([bx0, by0, bx1, by1], radius=int(0.6 * u), outline=(255, 255, 255, 40) if False else (70, 62, 90), width=max(1, scale))
    d.text((bx0 + int(1.0 * u), by0 + int(0.9 * u)), "……", font=font(int(1.9 * u)), fill=(255, 255, 255))
    # caption under the phone content, we'll add later on the comparison canvas
    # simple action ring hint
    cx, cy = W // 2, top_h + pad_top + ring // 2
    r = int(ring * 0.22)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(195, 176, 255), width=max(2, scale))
    return img


def labeled_phone(game_im, place_name, caption, w=390, scale=2):
    phone = vertical_mock(game_im, place_name, caption, scale=scale)
    # add caption bar
    bar_h = int(36 * scale / 2) * 2
    canvas = Image.new("RGB", (phone.width, phone.height + bar_h), (16, 14, 22))
    canvas.paste(phone, (0, bar_h))
    d = ImageDraw.Draw(canvas)
    d.text((12, 8), caption, font=font(int(15 * scale / 1.5) if scale == 2 else 16, bold=True), fill=(255, 255, 255))
    return canvas


def process_all():
    composite_space_screens()
    manifest = []
    for pat, spec in PATTERNS.items():
        for place, meta in PLACES.items():
            raw_path = RAW / f"{pat}_{place}.jpg"
            if not raw_path.exists():
                raise FileNotFoundError(raw_path)
            raw = Image.open(raw_path).convert("RGB")
            # 9:16 cleanup
            clean = snap_quantize(raw, spec["cell"], spec["colors"])
            top, bot = PLACE_CROP[place]
            tall, game = make_tall_and_game(clean, top, bot, spec["cell"], spec["colors"])
            stem = f"{pat}_{place}"
            clean.save(CLEAN / f"{stem}.png")
            tall.save(TALL / f"{stem}.png")
            game.save(GAME / f"{stem}.png")
            game.save(GAME / f"{stem}.webp", lossless=True)
            print(f"{stem}: raw={raw.size} clean_colors={unique_colors(clean)} tall_colors={unique_colors(tall)} game={game.size}")
            manifest.append((pat, place, stem, unique_colors(clean), unique_colors(tall)))
    return manifest


def make_vertical_comparisons():
    # Per-place comparison: adopted | A | B | C  as in-game phones
    scale = 2
    for place, meta in PLACES.items():
        phones = []
        adopted = Image.open(ADOPTED / meta["adopted"]).convert("RGB")
        phones.append(labeled_phone(adopted, meta["hud"], "現行（採用済み）", scale=scale))
        for pat, spec in PATTERNS.items():
            game = Image.open(GAME / f"{pat}_{place}.png")
            phones.append(labeled_phone(game, meta["hud"], spec["title"], scale=scale))
        gap = 24
        # also save individual vertical shots (phone only, no caption bar) 
        # extract back... easier to re-render
        for label, im, cap in (
            ("adopted", adopted, "現行（採用済み）"),
            ("pA", Image.open(GAME / f"pA_{place}.png"), "パターンA"),
            ("pB", Image.open(GAME / f"pB_{place}.png"), "パターンB"),
            ("pC", Image.open(GAME / f"pC_{place}.png"), "パターンC"),
        ):
            shot = vertical_mock(im, meta["hud"], cap, scale=scale)
            shot.save(VERT / f"{label}_{place}.png")
        # comparison strip
        w = sum(p.width for p in phones) + gap * (len(phones) - 1) + 48
        header = 90
        h = max(p.height for p in phones) + header + 20
        canvas = Image.new("RGB", (w, h), (12, 10, 16))
        d = ImageDraw.Draw(canvas)
        d.text((24, 18), f"{meta['title']}　縦画面（実フレーム相当）", font=font(32, bold=True), fill=(255, 255, 255))
        d.text((24, 56), "左が現行の採用済み。右の3つが今回の新規描き起こし試作。構図は縦前提で新しくしています。", font=font(18), fill=(200, 196, 210))
        x = 24
        for p in phones:
            canvas.paste(p, (x, header))
            x += p.width + gap
        canvas.save(VERT / f"cmp_{place}.png")
        print("wrote", VERT / f"cmp_{place}.png", canvas.size)


def make_contact_sheet():
    """Grid: rows=places, cols=adopted + A + B + C. Show 9:16 clean (or tall for adopted)."""
    # Use tall 540x720 for a consistent cell, plus a small zoom tile
    thumb_w, thumb_h = 405, 720  # 9:16-ish display of tall? We'll letterbox 9:16 into 405x720? 
    # Better: show the cleaned 9:16 scaled to height 640, width 360, consistent.
    cell_w, cell_h = 360, 640
    zoom = 120
    pad = 16
    header_h = 140
    row_label = 48
    col_header = 72
    cols = ["adopted", "pA", "pB", "pC"]
    col_titles = {
        "adopted": ("現行（採用済み）", "4px相当・96色・既存絵由来"),
        "pA": ("パターンA　細やか", "2px / 192色 / 柔らかい"),
        "pB": ("パターンB　ハード", "2px / 128色 / 輪郭はっきり"),
        "pC": ("パターンC　やや大粒", "3px / 160色 / 絵具的"),
    }
    rows = list(PLACES.keys())
    width = pad * 2 + (cell_w + pad) * 4
    height = header_h + (col_header + (cell_h + zoom + row_label + pad) ) * len(rows) + pad
    canvas = Image.new("RGB", (width, height), (12, 10, 16))
    d = ImageDraw.Draw(canvas)
    d.text((pad, 24), "ドット背景の試作パターン（#4484）　新規描き起こし・縦画面前提", font=font(32, bold=True), fill=(255, 255, 255))
    d.text((pad, 68), "既存絵の変換・減色ではありません。場所の要素（トナリ＝トルコランプと緑のソファ、あげは店＝店内のプリクラ、映画館＝アングル共通でスクリーンだけ差し替え）は残し、構図は縦用に新しくしています。", font=font(18), fill=(200, 196, 210))
    d.text((pad, 96), "ドット感は少しだけ。この3方向から選んでもらい、その後に全体へそろえます。量産はしていません。", font=font(18), fill=(200, 196, 210))

    def fit_portrait(im, w, h):
        im = im.convert("RGB")
        s = min(w / im.width, h / im.height)
        r = im.resize((max(1, int(im.width * s)), max(1, int(im.height * s))), Image.NEAREST)
        c = Image.new("RGB", (w, h), (20, 18, 26))
        c.paste(r, ((w - r.width) // 2, (h - r.height) // 2))
        return c, r

    for ci, col in enumerate(cols):
        x = pad + ci * (cell_w + pad)
        y = header_h
        t1, t2 = col_titles[col]
        d.text((x, y), t1, font=font(20, bold=True), fill=(255, 255, 255))
        d.text((x, y + 28), t2, font=font(14), fill=(180, 176, 196))

    for ri, place in enumerate(rows):
        base_y = header_h + col_header + ri * (cell_h + zoom + row_label + pad)
        d.text((pad, base_y + cell_h + zoom + 8), PLACES[place]["title"], font=font(20, bold=True), fill=(230, 226, 240))
        for ci, col in enumerate(cols):
            x = pad + ci * (cell_w + pad)
            y = base_y
            if col == "adopted":
                # Use adopted tall (540x720), which is already the vertical band
                src = Image.open(ROOT / "ref" / "adopted_tall" / (PLACES[place]["adopted"].replace(".png", "_tall.png")))
            else:
                src = Image.open(CLEAN / f"{col}_{place}.png")
            tile, shown = fit_portrait(src, cell_w, cell_h)
            canvas.paste(tile, (x, y))
            # zoom of mid-upper (identity props)
            sw, sh = shown.size
            # map a box from the shown image
            cx, cy = sw // 2, int(sh * 0.38)
            box = 40
            # get from original src in normalized coords
            # easier: zoom the tile's own mid
            zx0 = max(0, min(tile.width - 80, tile.width // 2 - 40))
            zy0 = max(0, min(tile.height - 80, int(tile.height * 0.40) - 40))
            z = tile.crop((zx0, zy0, zx0 + 80, zy0 + 80)).resize((zoom, zoom), Image.NEAREST)
            # place zoom at bottom-right of the tile, overlapping slightly into zoom strip
            canvas.paste(z, (x + cell_w - zoom, y + cell_h))
            d.rectangle([x + cell_w - zoom, y + cell_h, x + cell_w - 1, y + cell_h + zoom - 1], outline=(255, 255, 255), width=1)

    out = CONTACT / "_patterns.png"
    canvas.save(out)
    print("contact", out, canvas.size)
    # a slightly smaller jpeg for chatting
    small = canvas.copy()
    if canvas.width > 2000:
        small = canvas.resize((2000, int(canvas.height * 2000 / canvas.width)), Image.LANCZOS)
    small.convert("RGB").save(CONTACT / "_patterns.jpg", quality=90)
    return out


def make_cinema_same_angle_proof():
    """Side-by-side shark vs space for each pattern, plus a difference image."""
    tiles = []
    for pat, spec in PATTERNS.items():
        a = Image.open(CLEAN / f"{pat}_cinema.png").convert("RGB")
        b = Image.open(CLEAN / f"{pat}_cinema_space.png").convert("RGB")
        # resize to same if needed
        if a.size != b.size:
            b = b.resize(a.size, Image.NEAREST)
        aa = np.array(a).astype(int)
        bb = np.array(b).astype(int)
        diff = np.abs(aa - bb).max(axis=2)
        # visualize
        heat = np.zeros_like(aa)
        heat[..., 0] = np.clip(diff * 4, 0, 255)
        heat[..., 1] = np.clip(diff, 0, 40)
        heat[..., 2] = np.clip(diff, 0, 40)
        heat_im = Image.fromarray(heat.astype(np.uint8))
        changed = int((diff > 0).sum())
        total = diff.size
        print(f"{pat} cinema space vs shark: changed pixels {changed}/{total} ({100*changed/total:.2f}%)")
        row = Image.new("RGB", (a.width * 3 + 40, a.height + 60), (12, 10, 16))
        row.paste(a, (0, 60))
        row.paste(b, (a.width + 20, 60))
        row.paste(heat_im, (a.width * 2 + 40, 60))
        d = ImageDraw.Draw(row)
        d.text((8, 8), f"{spec['title']}  左:通常（サメ）  中:宇宙（スクリーンのみ差し替え）  右:差分（赤いところだけ違う）", font=font(22, bold=True), fill=(255, 255, 255))
        d.text((8, 34), f"変わった画素 {changed:,} / {total:,}（{100*changed/total:.2f}%）　部屋のアングルは同じ絵のスクリーンだけを差し替えています", font=font(16), fill=(200, 196, 210))
        tiles.append(row)
        row.save(VERT / f"cinema_screen_swap_{pat}.png")
    # stack
    w = max(t.width for t in tiles)
    h = sum(t.height for t in tiles) + 16 * (len(tiles) - 1) + 24
    canvas = Image.new("RGB", (w + 24, h), (12, 10, 16))
    y = 12
    for t in tiles:
        canvas.paste(t, (12, y))
        y += t.height + 16
    canvas.save(VERT / "cinema_screen_swap_all.png")
    print("wrote cinema proof", canvas.size)


if __name__ == "__main__":
    man = process_all()
    make_vertical_comparisons()
    make_contact_sheet()
    make_cinema_same_angle_proof()
    print("DONE")
