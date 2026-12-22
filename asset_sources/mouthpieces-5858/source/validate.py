from pathlib import Path
from PIL import Image
import json, math
p=Path(__file__).resolve().parent.parent
items=json.loads((p/'render-preview.json').read_text())['items']
assert len(items)==(38 if any('-bond_' in key for key in items) else 20)
for k,v in items.items():
    for block,size in [(v,(480,1280)),(v['side'],(288,760)),(v['rest'],(288,760))]:
        with Image.open(p/block['file']) as im:
            assert im.mode=='RGBA' and im.size==size
            l,t,r,b=im.getchannel('A').getbbox()
            assert min(l,t,size[0]-r,size[1]-b)>0,(k,l,t,r,b)
            tilt = .36 if block is v else (.16 if block is v['rest'] else 0)
            for key, z in [('end',3.44), ('joint',0), ('connection',-3.20)]:
                x,y = block[key]
                assert x == size[0]/2
                assert abs(y-size[1]/2-(.12-z)*size[1]/7.6/math.hypot(1,tilt)) < .006
            assert l<block['connection'][0]<r and t<=block['end'][1]<block['connection'][1]<=b
print(f'{3*len(items)} / {3*len(items)} passes, dimensions, RGBA, clear margins, anchors')
