from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import json
ink='#EAF0FC';mute='#B6BFD6';bg='#141B2A';c1='#3DFDFF';c2='#EF3660';c3='#FFDB64'
def txt(draw,p,s,sz=20,color=ink):
 f=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',sz,index=0)
 draw.text(p,s,fill=color,font=f,anchor='lt')
def delta(x,k):
 return max(abs(a-b) for id in x['A']['pins'] for t in ['anchor','hit','body'] for a,b in zip(x['A']['pins'][id][t],x[k]['pins'][id][t]))
def overlay(canvas,d,x,X,Y):
 for mode in ['A','C']:
  for pin in x[mode]['pins'].values():
   a,b,w,h=pin['hit']
   l,t,r,f=round(X+a),round(Y+b),round(X+a+w),round(Y+b+h)
   if mode=='A':d.rectangle((l,t,r,f),outline=c1,width=2)
   else:
    for h0 in [t,f-1]:
     for j in range(l,r,8):d.line((j,h0,min(j+3,r),h0),fill=c2,width=2)
    for v0 in [l,r-1]:
     for j in range(t,f,8):d.line((v0,j,v0,min(j+3,f)),fill=c2,width=2)
    a,b,_,_=pin['anchor']
    d.ellipse((X+a-2,Y+b-2,X+a+2,Y+b+2),fill=c3,outline='black')
def sheet(label,keylist):
 if any(not Path(k+'.json').exists() for k in keylist):return
 xs=[json.load(open(k+'.json')) for k in keylist]
 w,h=Image.open(keylist[0]+'-A.png').size
 gap=15
 canvas=Image.new('RGB',(gap*4+w*3,94+(h+65)*len(xs)),bg)
 d=ImageDraw.Draw(canvas)
 txt(d,(gap,13),f'縦マップ　{w} × {h}　｜　札とタップ範囲',23)
 txt(d,(gap,49),'水色の実線は現行、赤の破線は補修後のタップ範囲。黄色の点は補修後の札の基準点。',16,mute)
 for i,x in enumerate(xs):
  k=x['file']
  city='東京' if 'tokyo' in k else 'ドバイ'
  time='昼' if 'day' in k else ('夕方' if 'dusk' in k else '夜')
  time+='・雨' if x['info']['rain'] else ''
  y=88+(h+65)*i
  v=delta(x,'C')
  for j,(name,suffix) in enumerate([('現行','A'),('補修後' if k[0]=='5' else '候補を実行','C'),(f"判定　{len(x['A']['pins'])}札　最大差 {v:g} px",'C')]):
   col=gap+(w+gap)*j
   if j==0:name=f'第{k[0]}章　{city} {time}　｜　'+name
   txt(d,(col,y),name,19)
   canvas.paste(Image.open(k+'-'+suffix+'.png'),(col,y+34))
   if j==2:overlay(canvas,d,x,col,y+34)
 canvas.save(label+'.jpg',quality=95,subsampling=0)
for w in [390,320]:
 for city in ['tokyo','dubai']:
  sheet(f'{city}-{w}',[f'5-{city}-{time}-{w}' for time in ['day','night' if city=='tokyo' else 'dusk']])
 sheet(f'rain-{w}',[f'5-tokyo-day-{w}-rain'])
sheet('ch4',['4-dubai-day-390','4-dubai-dusk-390'])
for path in sorted(Path('.').glob('[45]-*.json')):
 x=json.loads(path.read_text())
 if 'file' not in x:continue
 print(path.name,delta(x,'B'),delta(x,'C'),len(x['A']['pins']),len(x['C']['canvas']),[len(x[k]['animations']) for k in ['C','focus','reduced','resumed','returned','other'] if k in x],x['bad'])
