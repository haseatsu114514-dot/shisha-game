from pathlib import Path
from PIL import Image
import json
p=Path(__file__).resolve().parent.parent
items=json.loads((p/'render-preview.json').read_text())['items']
assert len(items)==20
for k,v in items.items():
    for block,size in [(v,(480,1280)),(v['side'],(256,680)),(v['rest'],(256,680))]:
        with Image.open(p/block['file']) as im:
            assert im.mode=='RGBA' and im.size==size
            l,t,r,b=im.getchannel('A').getbbox()
            assert min(l,t,size[0]-r,size[1]-b)>0,(k,l,t,r,b)
            assert l<block['connection'][0]<r and t<=block['end'][1]<block['connection'][1]<=b
print('60 / 60 passes, dimensions, RGBA, clear margins, anchors')
