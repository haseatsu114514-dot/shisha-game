"""OpenAI 画像API（images/edits）を呼ぶ共通部品。鍵は書かない（クラウド環境ではプロキシが付ける）。"""
import base64, io, json, os, sys, time, urllib.error, urllib.request, uuid
from pathlib import Path
from PIL import Image
MODEL=os.environ.get('OPENAI_IMAGE_MODEL','gpt-image-2.6-sunburst')
def png(src,maxw=1600,bg=None):
    im=Image.open(src) if not isinstance(src,Image.Image) else src
    if im.mode in('RGBA','LA','P'):
        im=im.convert('RGBA'); b=Image.new('RGBA',im.size,bg or (255,255,255,255)); b.alpha_composite(im); im=b
    im=im.convert('RGB'); im.thumbnail((maxw,maxw),Image.LANCZOS); o=io.BytesIO(); im.save(o,'PNG'); return o.getvalue()
def edit(images,prompt,out,size='1024x1536',extra=None):
    b=uuid.uuid4().hex; body=bytearray()
    for k,v in {'model':MODEL,'prompt':prompt,'size':size,'quality':'high','n':'1',**(extra or {})}.items():
        body+=f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode()
    for n,i in enumerate(images):
        body+=f'--{b}\r\nContent-Disposition: form-data; name="image[]"; filename="in{n}.png"\r\nContent-Type: image/png\r\n\r\n'.encode()+i+b'\r\n'
    body+=f'--{b}--\r\n'.encode()
    for a in range(3):
        r=urllib.request.Request('https://api.openai.com/v1/images/edits',data=bytes(body),method='POST')
        r.add_header('Content-Type',f'multipart/form-data; boundary={b}')
        r.add_header('Authorization','Bearer '+os.environ.get('OPENAI_API_KEY','proxy-injected'))
        try:
            with urllib.request.urlopen(r,timeout=900) as x: d=json.loads(x.read())
            break
        except urllib.error.HTTPError as e:
            m=e.read().decode(errors='replace'); print(out,'HTTP',e.code,m[:300],flush=True)
            if 'insufficient_quota' in m or (e.code<500 and e.code!=429): return False
            time.sleep(20*(a+1))
        except Exception as e: print(out,type(e).__name__,e,flush=True); time.sleep(10)
    else: return False
    Path(out).write_bytes(base64.b64decode(d['data'][0]['b64_json'])); Path(str(out)[:-4]+'.prompt.txt').write_text(prompt+'\n'); print('OK',out,flush=True); return True
