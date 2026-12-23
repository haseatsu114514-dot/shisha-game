"""SNSの丸いアイコンと、タイムラインの大きさでの見え方を比べる。"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
H=Path(__file__).resolve().parent; F='/usr/share/fonts/opentype/ipafont-gothic/ipagp.ttf'
C=[('f3-kataore','F3 ちびころ・片耳たれ'),('f1-tongs','F1 ちびころ・両耳が上'),('b2-kataore','B2 片耳たれ・丸い目'),('b1-tongs','B1 両耳たれ')]
def crop(k):
    im=Image.open(H/'no-pink'/f'{k}.png').convert('RGBA'); return im.crop(im.getchannel('A').point(lambda a:255 if a>12 else 0).getbbox())
def icon(k,s,col):
    n=s*4; o=Image.new('RGBA',(n,n),col); im=crop(k); z=min(n*.80/im.width,n*.80/im.height); im=im.resize((round(im.width*z),round(im.height*z)),Image.LANCZOS)
    o.alpha_composite(im,((n-im.width)//2,(n-im.height)//2)); m=Image.new('L',(n,n),0); ImageDraw.Draw(m).ellipse((0,0,n-1,n-1),fill=255); o.putalpha(m); return o.resize((s,s),Image.LANCZOS)
W=440; o=Image.new('RGB',(W*4,640),'white'); g=ImageDraw.Draw(o)
for i,(k,t) in enumerate(C):
    x=i*W; g.text((x+30,18),t,font=ImageFont.truetype(F,30),fill=(40,20,45))
    a=icon(k,340,(255,205,120,255)); o.paste(a,(x+50,70),a)
    for j,(bg,fg) in enumerate((('white',(20,20,20)),((21,32,43),'white'))):
        y=440+j*96; g.rectangle((x+20,y,x+W-20,y+88),fill=bg,outline=(205,205,205)); b=icon(k,64,(255,205,120,255)); o.paste(b,(x+34,y+12),b)
        g.text((x+112,y+16),'ココタン',font=ImageFont.truetype(F,24),fill=fg); g.text((x+112,y+48),'会場は満席御礼だぜッ！',font=ImageFont.truetype(F,22),fill=fg)
o.save(H/'sns-icons.png')
