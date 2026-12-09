"""縦画面の配合の器（黒い艶の器と赤い刻み葉）の重ね絵を、既存の2枚から作る（VCP17）。

入力: bowls/vc-normal.webp ＝ remake/img/ui/vertical-craft/ui-bowl-normal.webp（赤い葉・満杯）
      bowls/ps-empty.webp  ＝ remake/previews/portrait-stage/img/ui-bowl-empty.webp（空の器。口の位置が同じ）
出力: bowlsout/ui-bowl-{empty,partial,partial-brown,normal-brown}.png → webp にして remake/img/ui/vertical-craft/ へ
使い方: python3 build_layers.py 257 113 193 100   （口の内側の楕円: 中心x 中心y 横半径 縦半径）
空の器は、赤い葉の絵の口の内側を空の器の内側に置き換え、外側4つの穴を周りの色で埋めて中央の穴だけにする。
茶色は赤い葉の色相をずらしたもの、途中は葉をまだらに残したもの。
"""
import sys
from PIL import Image, ImageFilter, ImageDraw
import numpy as np
cx,cy,rx,ry=[float(v) for v in sys.argv[1:5]]
vc=Image.open('bowls/vc-normal.webp').convert('RGBA'); ps=Image.open('bowls/ps-empty.webp').convert('RGBA')
W,H=vc.size
def ell(cx,cy,rx,ry,blur=1.5):
    m=Image.new('L',(W,H),0); ImageDraw.Draw(m).ellipse([cx-rx,cy-ry,cx+rx,cy+ry],fill=255); return m.filter(ImageFilter.GaussianBlur(blur))
inner=ell(cx,cy,rx,ry)
# interior of empty bowl: ps-empty with outer holes filled using the mirrored ring sample
arr=np.array(ps).astype(float)
hm=Image.new('L',(W,H),0); d=ImageDraw.Draw(hm)
for x,y in [(193,123),(317,123),(193,182),(317,182)]: d.ellipse([x-26,y-16,x+26,y+16],fill=255)
yy0,xx0=np.mgrid[0:H,0:W]
for x,y in [(193,123),(317,123),(193,182),(317,182)]:
    dd=((xx0-x)/26)**2+((yy0-y)/16)**2
    ring=(dd>1.3)&(dd<2.2)
    med=np.median(arr[ring],axis=0)
    arr[dd<=1.15]=med
ps_fixed=Image.composite(Image.fromarray(arr.astype(np.uint8)), ps, hm.filter(ImageFilter.GaussianBlur(4)))
empty=Image.composite(ps_fixed, vc, inner)
hsv=np.array(vc.convert('RGB').convert('HSV')).astype(float)
hsv[...,0]=(hsv[...,0]+18)%256; hsv[...,1]*=0.72; hsv[...,2]=np.clip(hsv[...,2]*0.95,0,255)
brown=vc.copy(); brown.paste(Image.fromarray(hsv.astype(np.uint8),'HSV').convert('RGB'),(0,0),inner)
rng=np.random.default_rng(7)
noise=Image.fromarray((rng.random((H//8,W//8))*255).astype(np.uint8)).resize((W,H),Image.BICUBIC).filter(ImageFilter.GaussianBlur(5))
n=np.array(noise).astype(float)/255; yy=np.arange(H)[:,None]
bias=np.clip((yy-(cy-ry))/(2*ry),0,1)*0.25
sp=Image.fromarray(((n+bias)>0.62).astype(np.uint8)*255).filter(ImageFilter.GaussianBlur(1.5))
sp=Image.fromarray((np.array(sp).astype(float)*np.array(ell(cx,cy,rx-14,ry-10,3)).astype(float)/255).astype(np.uint8))
out={'ui-bowl-empty':empty,'ui-bowl-partial-brown':Image.composite(brown,empty,sp),'ui-bowl-partial':Image.composite(vc,empty,sp),'ui-bowl-normal-brown':brown}
for k,v in out.items(): v.save(f'bowlsout/{k}.png')
z=Image.new('RGBA',(1024,512),(50,40,60,255))
z.alpha_composite(empty.crop((0,0,512,256)).resize((1024,512)))
z.save('shots/_empty_zoom.png')
