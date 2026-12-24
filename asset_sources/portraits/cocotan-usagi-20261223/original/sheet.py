"""一覧（6案）と、6の表情4つを並べる。"""
import re
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import draw
H=Path(__file__).resolve().parent; F='/usr/share/fonts/opentype/ipafont-gothic/ipagp.ttf'
f=lambda s: ImageFont.truetype(F, s)
def sheet(keys, cols, out):
    W,Q=600,760; rows=-(-len(keys)//cols); o=Image.new('RGB',(W*cols,Q*rows),(232,226,218)); g=ImageDraw.Draw(o)
    for i,k in enumerate(keys):
        x,y=(i%cols)*W,(i//cols)*Q; g.rectangle((x+8,y+8,x+W-8,y+Q-8),fill=(250,246,239))
        g.text((x+28,y+24),(k+'  ' if len(k)==1 else '')+draw.A[k][0],font=f(38),fill=(45,32,28)); g.text((x+28,y+74),draw.A[k][1],font=f(24),fill=(110,92,82))
        im=Image.open(H/f'n{k}.png').convert('RGBA'); a=im.resize((500,534),Image.LANCZOS); o.paste(a,(x+50,y+112),a)
        for j,h in enumerate((76,44)): t=im.resize((round(h*880/940),h),Image.LANCZOS); o.paste(t,(x+28+j*84,y+Q-24-h),t)
    o.save(H/out)
sheet(list('123456'),3,'compare-original.png'); sheet(['6','6b','6c','6d'],2,'faces-6.png')
