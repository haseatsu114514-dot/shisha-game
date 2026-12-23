"""検討案を1枚に並べる。上段＝全身、右下に小さい表示と影。"""
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
H=Path(__file__).resolve().parent; R=sys.argv[1] if len(sys.argv)>1 else 'designs'; d=json.loads((H/'prompts.json').read_text(encoding='utf-8'))[R]
P=H/sys.argv[2] if len(sys.argv)>2 else H
F='/usr/share/fonts/opentype/ipafont-gothic/ipagp.ttf'
def L(p,h,w):
    im=Image.open(p).convert('RGBA'); im=im.crop(im.getchannel('A').point(lambda a:255 if a>12 else 0).getbbox())
    k=min(h/im.height,w/im.width); return im.resize((round(im.width*k),round(im.height*k)),Image.LANCZOS)
W,HH=640,800; ks=[k for k in d if (P/f'{k}.png').exists()]
rows=(len(ks)+2)//3; o=Image.new('RGB',(W*3,HH*rows),(238,228,236)); g=ImageDraw.Draw(o)
for i,k in enumerate(ks):
    x,y=(i%3)*W,(i//3)*HH; g.rectangle((x+8,y+8,x+W-8,y+HH-8),fill=(250,245,248))
    g.text((x+30,y+26),f"{k.split('-')[0].upper()}  {d[k]['name']}",font=ImageFont.truetype(F,38),fill=(50,25,50))
    im=L(P/f'{k}.png',540,W-60); o.paste(im,(x+(W-im.width)//2,y+90+540-im.height),im)
    g.rounded_rectangle((x+30,y+650,x+W-30,y+780),16,fill=(36,26,48))
    s=L(P/f'{k}.png',110,150); o.paste(s,(x+70,y+660),s)
    s=L(P/f'{k}.png',60,90); o.paste(s,(x+260,y+690),s)
    s=L(P/f'{k}.png',110,150); m=Image.new('RGBA',s.size,'white'); m.putalpha(s.getchannel('A')); o.paste(m,(x+430,y+660),m)
o.save(H/('compare.png' if R=='designs' else f'compare-{R}{"-"+sys.argv[2] if len(sys.argv)>2 else ""}.png')); print(o.size)
