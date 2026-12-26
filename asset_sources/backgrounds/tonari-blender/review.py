"""Match game screenshots and native render to the measured anime reference."""
import json
import numpy as np
from PIL import Image, ImageDraw, ImageFont

FONT = "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"


def rgb(src):
    with Image.open(src) as x:
        return x.convert("RGB")


def diff(a,b):
    d = np.array(b,dtype=np.float32)-np.array(a,dtype=np.float32)
    y = d[:,:,0]*.2126 + d[:,:,1]*.7152 + d[:,:,2]*.0722
    return dict(rgb=round(float(np.abs(d).mean()),3),
                luma=round(float(np.abs(y).mean()),3),
                bias=round(float(y.mean()),3),
                p99=round(float(np.percentile(np.abs(y),99)),3))


def sheet(title, pairs, out):
    # Preserve native pixel sizes. Never rescale a reference or a trial.
    w = max(a.width for _,a,b in pairs)
    h = sum(a.height for _,a,b in pairs)
    page = Image.new("RGB",(w*2+44,h+len(pairs)*40+58),"#f9f5ec")
    pen = ImageDraw.Draw(page)
    face = ImageFont.truetype(FONT,16)
    pen.text((16,9), title,font=ImageFont.truetype(FONT,21), fill="#422618")
    pen.line((16,43,page.width-16,43),fill="#d0c3aa")
    y = 44
    for label,a,b in pairs:
        assert a.size == b.size
        x = 16+(w-a.width)
        for offset,name,img in [(0,"旧アニメ版",a),(a.width+12,"Blender 試作",b)]:
            pen.text((x+offset,y+7),name+"　"+label,font=face,fill="#583d2d")
            page.paste(img,(x+offset,y+40))
        y += a.height+40
    page.save(out,lossless=True,method=0)
    if rgb(out).tobytes() != page.tobytes():
        raise ValueError("Comparison encoding changed pixels")


def compare(spec, record, root, folder, shots):
    x,w,h = spec["frame"]
    original = rgb(root/spec["url"]).crop((x,0,x+w,h))
    new = rgb(folder/"portrait.webp")
    measured = {"full":diff(original,new)}
    sheet(spec["id"],[(f"{w} × {h}",original,new)],folder/"full.webp")
    src,trial = [json.loads((shots/v/"meta.json").read_text())["views"] for v in ["old","new"]]
    for a,b in zip(src,trial):
        assert a["sha256"]==spec["sha256"] and b["sha256"]==record["webp_sha256"]
        for k in ("width","height","position","picture","props","filter","avatar","line","size","weather","windows","camera"):
            if a[k] != b[k]:
                raise ValueError((k,a[k],b[k]))
        assert b["source"] == [w,h] and "sumi" in b["avatar"]
        pairs = []
        for part,label in [("background","背景"),("sumi","立ち絵")]:
            key = part+"-"+str(a["width"])
            ref,candidate = [rgb(shots/v/(key+".png")) for v in ("old","new")]
            measured[key] = diff(ref,candidate)
            pairs.append((label,ref,candidate))
        sheet(spec["id"]+f'    {a["width"]} × {a["height"]}',pairs,
              folder/f'game-{a["width"]}.webp')
    record.update(difference=measured,source_views=src,trial_views=trial)
    (folder/"inspection.json").write_text(json.dumps(record,ensure_ascii=False,indent=2)+"\n")
    print("DELTA",spec["id"],[v["rgb"] for v in measured.values()])
    if any(d["rgb"]>2.5 or d["luma"]>1.75 or abs(d["bias"])>.25 or d["p99"]>9 for d in measured.values()):
        raise ValueError("Review difference map before proceeding")
