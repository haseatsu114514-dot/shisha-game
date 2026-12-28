from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import json,os
bg='#141B2A'
base=Path(os.environ.get('FRAMES','/workspace/scratch/map-recording'))
canvas=Image.new('RGB',(1320,704),bg)
d=ImageDraw.Draw(canvas)
f=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',20,index=0)
def text(x,y,s):
 d.text((x,y),s,font=f,fill='white',anchor='lt')
text(18,14,'選択後の水面　｜　録画フレームの同じ範囲を4倍で比較。数値は反射アニメーションの経過時間。')
for j,(s,area,caption) in enumerate([('5-tokyo-night-390',(207,219,285,277),'東京夜　公園の池'),('5-dubai-dusk-390',(10,295,88,353),'ドバイ夕方　クリーク')]):
 meta=json.load(open(s+'-recording.json'))
 times=meta['frames']
 x=meta['samples']
 y=58+318*j
 text(18,y,caption)
 for idx,sample in enumerate([x[0],max(x,key=lambda z:float(z['layers'][0][-1])),max(x,key=lambda z:float(z['layers'][1][-1])),x[-1]]):
    elapsed=sample['animations'][0][1]/1000
    # Approximate sample time from observed last frame and relative animation times.
    t=times[-1]+elapsed-x[-1]['animations'][0][1]/1000
    i=min(range(len(times)),key=lambda i:abs(times[i]-t))
    img=Image.open(base/s/f'{i}.jpg').crop(area).resize((312,232),Image.Resampling.NEAREST)
    xx=18+idx*324
    canvas.paste(img,(xx,y+34))
    text(xx,y+276,f'約 {elapsed:.1f} 秒  /  frame {i}')
canvas.save('water.png')
