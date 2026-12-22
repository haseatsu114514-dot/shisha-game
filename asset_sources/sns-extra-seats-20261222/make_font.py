# 見出しの使用字だけの Dela Gothic One を作り直す（文言を変えたとき用。要 fonttools・brotli）
#   python3 make_font.py <@fontsource/dela-gothic-one を展開したフォルダ>
import re,sys,subprocess,os,tempfile
from fontTools.ttLib import TTFont
from fontTools.merge import Merger
from fontTools import subset
S=os.path.join(sys.argv[1],'')
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'')
text=set(re.sub(r'<[^>]+>','',open(D+'slides.html').read()))|set('0123456789、。？！・ーあいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんがぎぐげござじずぜぞだでどばびぶべぼぱぴぷぺぽっゃゅょ日大会前夜当日一二三台昼')
want={ord(c) for c in text if not c.isspace()}
css=open(S+'400.css').read(); parts=[]; tmp=tempfile.mkdtemp(); got=set()
for block in re.findall(r'@font-face\s*{(.*?)}',css,re.S):
    f=re.search(r'files/([^)]*?woff2)',block).group(1); r=re.search(r'unicode-range:\s*([^;]+)',block)
    if not r: continue
    cps=set()
    for t in r.group(1).split(','):
        a,_,b=t.strip()[2:].partition('-'); cps|=set(range(int(a,16),int(b or a,16)+1))
    hit=(cps&want)-got
    if not hit: continue
    ft=TTFont(S+'files/'+f); hit&=set(ft.getBestCmap())
    if not hit: continue
    o=subset.Options(); o.layout_features=[]; o.notdef_outline=True; o.drop_tables+=['GSUB','GPOS','GDEF','BASE','vhea','vmtx']
    s=subset.Subsetter(o); s.populate(unicodes=hit); s.subset(ft); ft.flavor=None; p=f'{tmp}/{len(parts)}.ttf'; ft.save(p); parts.append(p); got|=hit
m=Merger().merge(parts); m.flavor='woff2'; m.save(D+'fonts/DelaGothicOne-Extra.woff2')
print(len(parts),len(got),'missing',''.join(chr(c) for c in want-got))
