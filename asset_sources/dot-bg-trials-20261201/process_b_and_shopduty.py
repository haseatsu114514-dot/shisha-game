#!/usr/bin/env python3
"""Pattern B lock-in: update ageha/cinema trials, process shop-duty BGs, contact sheets."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import importlib.util

spec = importlib.util.spec_from_file_location("proc", "/workspace/gbtask-4484/process_trials.py")
proc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(proc)

ROOT = proc.ROOT
SHOP = ROOT / "shopduty"
for d in (SHOP/"clean", SHOP/"game", SHOP/"spots", SHOP/"vertical", SHOP/"contact", SHOP/"raw"):
    d.mkdir(parents=True, exist_ok=True)

CELL, COLORS = 2, 128
SPOTS = [
    ((18.4, 56.7), (25.5, 76), "1 窓際の広い卓"),
    ((35.6, 39.7), (44, 58.5), "2 ソファの卓"),
    ((53.9, 36.3), (55.3, 55.5), "3 奥の卓"),
    ((70.7, 36.3), (70.3, 55), "4 奥の小さな卓"),
    ((64.1, 70.3), (77.5, 76), "5 カウンター"),
]
# vertical portrait remap of medals (of the 16:9 stage)
PORTRAIT = [
    (17.5, 97, "1 窓際"),
    (17.5, 47, "2 ソファ"),
    (50.0, 47, "3 奥"),
    (82.5, 47, "4 奥小"),
    (82.5, 97, "5 カウンタ"),
]

DUTY = {
    "tonari_day": dict(raw="duty_tonari_day.jpg", title="トナリ（昼）", hud="トナリ", adopted=ROOT/"shopduty/ref/tonari_dot_day.png", painted=ROOT/"shopduty/ref/tonari_day.png"),
    "tonari_night": dict(raw="duty_tonari_night.jpg", title="トナリ（夜）", hud="トナリ", adopted=ROOT/"shopduty/ref/tonari_dot_night.png", painted=ROOT/"shopduty/ref/tonari_night.png"),
    "mukai_day": dict(raw="duty_mukai_day.jpg", title="ムカイの店（昼）", hud="mukai", adopted=ROOT/"shopduty/ref/mukai_dot_day.png", painted=ROOT/"shopduty/ref/mukai_day.png"),
    "mukai_night": dict(raw="duty_mukai_night.jpg", title="ムカイの店（夜）", hud="mukai", adopted=ROOT/"shopduty/ref/mukai_dot.png", painted=ROOT/"shopduty/ref/mukai.png"),
    "dubai_day": dict(raw="duty_dubai_day.jpg", title="ドバイのカフェ（昼）", hud="ドバイのカフェ", adopted=ROOT/"shopduty/ref/dubai_dot.png", painted=ROOT/"shopduty/ref/dubai.png"),
}

def to_1280(im):
    im = im.convert("RGB")
    if im.size != (1280, 720):
        # letterbox or exact 16:9 scale
        im = im.resize((1280, 720), Image.LANCZOS)
    return im

def overlay_spots(im, kind="classic"):
    ov = im.copy().convert("RGB")
    d = ImageDraw.Draw(ov)
    w, h = ov.size
    if kind == "classic":
        for (sx,sy),(px,py),label in SPOTS:
            x,y=sx/100*w, sy/100*h
            d.ellipse([x-16,y-16,x+16,y+16], outline=(255,220,70), width=3)
            d.text((x-20, y-34), label, font=proc.font(16, True), fill=(255,220,70))
            qx,qy=px/100*w, py/100*h
            d.rectangle([qx-8,qy-8,qx+8,qy+8], outline=(120,200,255), width=2)
    return ov

def process_duty():
    for key, meta in DUTY.items():
        raw = Image.open(SHOP/"raw"/meta["raw"])
        # snap at native then scale to 1280x720 with nearest if needed
        src = to_1280(raw)
        clean = proc.snap_quantize(src, CELL, COLORS)
        # ensure exact 1280x720 after snap
        if clean.size != (1280, 720):
            # snap may have trimmed 1-2 px
            canvas = Image.new("RGB", (1280, 720), (0,0,0))
            canvas.paste(clean, (0,0))
            if clean.width < 1280:
                canvas.paste(clean.crop((clean.width-1,0,clean.width,clean.height)).resize((1280-clean.width, clean.height), Image.NEAREST), (clean.width,0))
            if clean.height < 720:
                canvas.paste(canvas.crop((0,clean.height-1,1280,clean.height)).resize((1280,720-clean.height), Image.NEAREST), (0,clean.height))
            clean = canvas.crop((0,0,1280,720))
        clean.save(SHOP/"clean"/f"{key}.png")
        clean.save(SHOP/"game"/f"{key}.webp", lossless=True)
        clean.save(SHOP/"game"/f"{key}.png")
        overlay_spots(clean).save(SHOP/"spots"/f"{key}_spots.png")
        # adopted spots if present
        if meta["adopted"].exists():
            ad = to_1280(Image.open(meta["adopted"]))
            overlay_spots(ad).save(SHOP/"spots"/f"{key}_adopted_spots.png")
        print(key, "colors", proc.unique_colors(clean), clean.size)

def minigame_phone(game_im, title, caption, show="portrait"):
    """720x1280 portrait #stage mock of the floor minigame."""
    W, H = 720, 1280
    img = Image.new("RGB", (W, H), (16, 12, 20))
    # top HUD bar
    d = ImageDraw.Draw(img)
    d.rectangle([12, 12, W-12, 78], fill=(22, 16, 28))
    d.text((24, 22), title, font=proc.font(28, True), fill=(255,255,255))
    d.text((24, 52), caption, font=proc.font(16), fill=(200,196,210))
    # 16:9 stage at top:90, width 720, height 405
    stage_top, stage_h = 90, 405
    bg = game_im.convert("RGB").resize((720, 405), Image.NEAREST)
    img.paste(bg, (0, stage_top))
    # veil at bottom of stage
    shade = Image.new("RGBA", (W, H), (0,0,0,0))
    sd = ImageDraw.Draw(shade)
    for i in range(70):
        a = int(180 * (i/70))
        y = stage_top + stage_h - 70 + i
        sd.line([(0,y),(W,y)], fill=(16,12,20,a))
    img = Image.alpha_composite(img.convert("RGBA"), shade).convert("RGB")
    d = ImageDraw.Draw(img)
    # medals
    coords = PORTRAIT if show=="portrait" else [(s[0][0], s[0][1], s[2]) for s in SPOTS]
    for xpct, ypct, label in (PORTRAIT if show=="portrait" else [(s[0][0], s[0][1], s[2]) for s in SPOTS]):
        x = xpct/100*720
        y = stage_top + ypct/100*stage_h
        # seat circle 84px above bubble in portrait mode
        if show=="portrait":
            sy = y - 84
        else:
            sy = y
        r = 28
        d.ellipse([x-r, sy-r, x+r, sy+r], fill=(40, 28, 22), outline=(230, 200, 120), width=3)
        d.text((x-6, sy-12), label.split()[0], font=proc.font(20, True), fill=(255,230,160))
        # plate
        d.rectangle([x-16, (y-16 if show=="portrait" else sy+36)-8, x+16, (y-16 if show=="portrait" else sy+36)+8], fill=(40,28,22), outline=(200,180,100), width=1)
    # presets area
    d.rounded_rectangle([12, 490, W-12, 1160], radius=12, fill=(18,14,24), outline=(80,60,50), width=2)
    d.text((24, 504), "ミックスの一覧（UI）", font=proc.font(18, True), fill=(180,170,160))
    for i in range(4):
        x0, y0 = 24 + (i%2)*348, 540 + (i//2)*120
        d.rounded_rectangle([x0,y0,x0+330,y0+100], radius=10, fill=(28,20,32), outline=(100,80,60), width=1)
    d.rounded_rectangle([12, 1174, 480, 1264], radius=10, fill=(18,14,24), outline=(80,60,50), width=1)
    d.rounded_rectangle([496, 1174, W-12, 1264], radius=10, fill=(50,30,70), outline=(180,140,220), width=1)
    d.text((520, 1208), "フィーバー", font=proc.font(18, True), fill=(230,210,255))
    return img

def labeled(im, caption):
    bar = 48
    c = Image.new("RGB", (im.width, im.height+bar), (16,12,20))
    c.paste(im, (0, bar))
    ImageDraw.Draw(c).text((12, 12), caption, font=proc.font(22, True), fill=(255,255,255))
    return c

def make_duty_comparisons():
    for key, meta in DUTY.items():
        new = Image.open(SHOP/"game"/f"{key}.png")
        ad_path = meta["adopted"]
        ad = to_1280(Image.open(ad_path)) if ad_path.exists() else Image.new("RGB",(1280,720),(20,16,24))
        phones = [
            labeled(minigame_phone(ad, meta["hud"], "現行（採用済みドット）"), "現行（採用済み）"),
            labeled(minigame_phone(new, meta["hud"], "パターンB・新規描き起こし"), "パターンB ハード"),
        ]
        gap=20
        w=sum(p.width for p in phones)+gap+48
        header=100
        h=max(p.height for p in phones)+header+20
        canvas=Image.new("RGB",(w,h),(12,10,16))
        d=ImageDraw.Draw(canvas)
        d.text((24,16), f"{meta['title']}　バイト接客（縦画面の店内・16:9ステージ）", font=proc.font(28, True), fill=(255,255,255))
        d.text((24,56), "札の位置は縦画面用の配置（奥3・手前2）。背景は16:9のままステージに載せています。", font=proc.font(16), fill=(200,196,210))
        x=24
        for p in phones:
            canvas.paste(p,(x,header)); x+=p.width+gap
        canvas.save(SHOP/"vertical"/f"cmp_{key}.png")
        minigame_phone(new, meta["hud"], "パターンB").save(SHOP/"vertical"/f"new_{key}.png")
        minigame_phone(ad, meta["hud"], "現行").save(SHOP/"vertical"/f"adopted_{key}.png")
        print("cmp", key, canvas.size)

def make_duty_contact():
    keys=list(DUTY.keys())
    thumb_w, thumb_h = 640, 360
    pad, header, col_h, row_label = 16, 130, 40, 36
    cols=["adopted","new"]
    titles={"adopted":"現行（採用済みドット）","new":"パターンB ハード（新規）"}
    width=pad*2+(thumb_w+pad)*2
    height=header+col_h+(thumb_h+row_label+pad)*len(keys)+pad
    canvas=Image.new("RGB",(width,height),(12,10,16))
    d=ImageDraw.Draw(canvas)
    d.text((pad,20), "バイト接客ゲーム背景　パターンB（ハード）で新規描き起こし", font=proc.font(28, True), fill=(255,255,255))
    d.text((pad,60), "トナリは昼→夜の通し営業があるので昼夜の2枚（卓の位置は揃えてあります）。ムカイは昼の版と夜の店内画を別ファイルで使います。ドバイは昼の絵＋夜の暗転のみなので昼1枚です。", font=proc.font(16), fill=(200,196,210))
    d.text((pad,88), "既存絵の変換ではありません。卓5つの位置は現行の classic ステージ（％）に合わせて家具を置いています。", font=proc.font(16), fill=(200,196,210))
    for ci,col in enumerate(cols):
        d.text((pad+ci*(thumb_w+pad), header), titles[col], font=proc.font(20, True), fill=(255,255,255))
    for ri,key in enumerate(keys):
        y=header+col_h+ri*(thumb_h+row_label+pad)
        d.text((pad, y+thumb_h+8), DUTY[key]["title"], font=proc.font(18, True), fill=(230,226,240))
        ad=to_1280(Image.open(DUTY[key]["adopted"])) if DUTY[key]["adopted"].exists() else Image.new("RGB",(1280,720),(20,16,24))
        nw=Image.open(SHOP/"game"/f"{key}.png")
        canvas.paste(ad.resize((thumb_w,thumb_h), Image.LANCZOS),(pad,y))
        canvas.paste(nw.resize((thumb_w,thumb_h), Image.NEAREST),(pad+thumb_w+pad,y))
    out=SHOP/"contact"/"_shopduty.png"
    canvas.save(out)
    small=canvas.resize((1600, int(canvas.height*1600/canvas.width)), Image.LANCZOS)
    small.save(SHOP/"contact"/"_shopduty.jpg", quality=90)
    print("shopduty contact", canvas.size)
    # spots contact
    sw,sh=640,360
    h2=header+(sh+8)*len(keys)+pad
    spots=Image.new("RGB",(pad*2+sw*2+pad, h2),(12,10,16))
    ds=ImageDraw.Draw(spots)
    ds.text((pad,20), "接客の卓位置（黄＝客の札、青＝番号札）　左：現行　右：新規B", font=proc.font(24, True), fill=(255,255,255))
    for ri,key in enumerate(keys):
        y=header+ri*(sh+8)
        a=Image.open(SHOP/"spots"/f"{key}_adopted_spots.png") if (SHOP/"spots"/f"{key}_adopted_spots.png").exists() else Image.new("RGB",(1280,720),(20,16,24))
        n=Image.open(SHOP/"spots"/f"{key}_spots.png")
        spots.paste(a.resize((sw,sh), Image.LANCZOS),(pad,y))
        spots.paste(n.resize((sw,sh), Image.NEAREST),(pad+sw+pad,y))
    spots.save(SHOP/"contact"/"_shopduty_spots.png")
    print("spots contact", spots.size)

def update_trials_b():
    """Re-process pB ageha + cinema (small B-grade) + space composite, rebuild contacts."""
    # ageha + cinema from new raw
    for place, crop in (("ageha", (30,290)), ("cinema", (50,270))):
        raw=Image.open(ROOT/"trials/raw"/f"pB_{place}.jpg").convert("RGB")
        clean=proc.snap_quantize(raw, CELL, COLORS)
        tall, game = proc.make_tall_and_game(clean, *crop, CELL, COLORS)
        stem=f"pB_{place}"
        clean.save(proc.CLEAN/f"{stem}.png")
        tall.save(proc.TALL/f"{stem}.png")
        game.save(proc.GAME/f"{stem}.png")
        game.save(proc.GAME/f"{stem}.webp", lossless=True)
        print("trial", stem, "colors", proc.unique_colors(clean), unique_t:=proc.unique_colors(tall))
    # space onto new cinema
    space=Image.open(ROOT/"trials/raw/space_screen.jpg").convert("RGB")
    shark=Image.open(proc.CLEAN/"pB_cinema.png").convert("RGB")
    box=proc.find_screen_box(shark)
    x0,y0,x1,y1=box
    x0=(x0//CELL)*CELL; y0=(y0//CELL)*CELL
    x1=min(shark.width, ((x1+CELL-1)//CELL)*CELL)
    y1=min(shark.height, ((y1+CELL-1)//CELL)*CELL)
    lw,lh=max(1,(x1-x0)//CELL), max(1,(y1-y0)//CELL)
    patch=space.resize((lw,lh), Image.BOX).resize((x1-x0,y1-y0), Image.NEAREST)
    out=shark.copy(); out.paste(patch,(x0,y0))
    out.save(proc.CLEAN/"pB_cinema_space.png")
    # map to tall/game like before
    top,bot=50,270
    sx,sy=540/720, 720/960
    tbox=(int(round(x0*sx)), int(round((y0-top)*sy)), int(round(x1*sx)), int(round((y1-top)*sy)))
    for kind, im, box, dest in (
        ("tall", Image.open(proc.TALL/"pB_cinema.png").convert("RGB"), tbox, proc.TALL/"pB_cinema_space.png"),
        ("game", Image.open(proc.GAME/"pB_cinema.png").convert("RGB"), (tbox[0]+370,tbox[1],tbox[2]+370,tbox[3]), proc.GAME/"pB_cinema_space.png"),
    ):
        a,b,c,d=box
        a=(a//CELL)*CELL; b=(b//CELL)*CELL
        c=((c+CELL-1)//CELL)*CELL; d=((d+CELL-1)//CELL)*CELL
        a,b=max(0,a),max(0,b)
        c,d=min(im.width,c),min(im.height,d)
        lw,lh=max(1,(c-a)//CELL),max(1,(d-b)//CELL)
        patch=space.resize((lw,lh),Image.BOX).resize((c-a,d-b),Image.NEAREST)
        o=im.copy(); o.paste(patch,(a,b)); o.save(dest)
        if kind=="game":
            o.save(proc.GAME/"pB_cinema_space.webp", lossless=True)
        print("space", kind, (a,b,c,d))
    # vertical mocks for ageha/cinema/cinema_space (B and adopted)
    # reuse comparison builders for those places only + full contact
    for place, meta in proc.PLACES.items():
        if place not in ("ageha","cinema","cinema_space"):
            # still rebuild all so contact uses new B
            pass
    # rebuild all vertical comparisons and contact (uses current clean/game)
    # For tonari A/C unchanged; B tonari conversation trial is still the earlier one (good).
    proc.make_vertical_comparisons()
    proc.make_contact_sheet()
    proc.make_cinema_same_angle_proof()
    # extra chosen-B banner on a compact contact of just B
    print("trials updated")

if __name__=="__main__":
    process_duty()
    make_duty_comparisons()
    make_duty_contact()
    update_trials_b()
    print("ALL DONE")
