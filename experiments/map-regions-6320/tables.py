from pathlib import Path
import json
base=Path(__file__).parent
data=json.loads((base/'summary.json').read_text())
rows=[]; water=[]; pins=[]; cam=[]; warm=[]
def picks(s,abc,func):
 return ' / '.join(func(s['modes'][m]) for m in abc)
for label,key in [('東京昼','tokyo-day'),('東京夜','tokyo-night'),('ドバイ昼','dubai-day'),('ドバイ夕','dubai-dusk')]:
 s=data.get('fps-5-'+key+'-390-base')
 if not s or not s['modes']['C']['water']:continue
 r=s['modes']
 rows.append('|'+label+'|'+picks(s,'ABC',lambda o:f"{o['overview']['fps']:.2f}")+f"|{s['fpsDelta']:+.3f}|"+picks(s,'ABC',lambda o:f"{o['taps']['median']:.2f}")+f"|{s['tapDeltaMs']:+.2f}|"+picks(s,'ABC',lambda o:f"{o['taps']['max']:.1f}")+'|')
 water.append('|'+label+'|'+picks(s,'ASC',lambda o:f"{o['water']['fps']:.2f}")+f"|{r['C']['water']['fps']-r['A']['water']['fps']:+.3f}|"+picks(s,'ASC',lambda o:f"{o['water']['timing']['p95']:.1f}")+'|'+picks(s,'ASC',lambda o:f"{o['water']['timing']['max']:.1f}")+'|'+picks(s,'ASC',lambda o:str(o['water']['timing']['over50']))+'|')
 cam.append('|'+label+'|'+picks(s,'ABC',lambda o:f"{o['taps']['camera']['p95']:.1f}")+'|'+picks(s,'ABC',lambda o:f"{o['taps']['camera']['max']:.1f}")+'|'+picks(s,'ABC',lambda o:str(o['taps']['camera']['over50']))+'|')
 warm.append('|'+label+'|'+picks(s,'ABC',lambda o:f"{o['warm']['median']:.2f}")+'|'+picks(s,'ABC',lambda o:f"{o['warm']['passed']}/{o['warm']['n']}")+'|')
 for prefix,size in [('fps','390'),('small','320 初回'),('settled','320 安定後')]:
  a=data.get(prefix+'-5-'+key+'-'+size[:3]+'-base')
  if not a:continue
  pins.append('|'+label+'|'+size+'|'+picks(a,'ABC',lambda o:f"{o['taps']['passed']}/{o['taps']['n']}")+'|'+picks(a,'ABC',lambda o:f"{o['taps']['median']:.2f}")+f"|{a['tapDeltaMs']:+.2f}|"+picks(a,'ABC',lambda o:f"{o['taps']['max']:.1f}")+f"|{max(x['rectPx'] for x in a['hits'].values()):.5f}|{a['hits']['C']['points']}|")
outputs=[('全体表示と選択反応（390×844）','|地域|平均fps A/B/C|C−A fps|選択中央値ms A/B/C|C−A ms|最大ms A/B/C|',rows),
 ('全札の初回選択（390×844、本計測の前）','|地域|中央値ms A/B/C|一致 A/B/C|',warm),
 ('選択直後の拡大中のフレーム間隔（390×844）','|地域|95%点ms A/B/C|最大ms A/B/C|50ms超の回数 A/B/C|',cam),
 ('水面選択時（390×844、各7秒×3周）','|地域|平均fps A/S/C|C−A fps|95%点ms A/S/C|最大ms A/S/C|50ms超の回数 A/S/C|',water),
 ('中央タップと判定範囲','|地域|幅|一致 A/B/C|中央値ms A/B/C|C−A ms|最大ms A/B/C|位置と判定の最大差px|重なりの照合点数|',pins)]
out=['# 第5章　実画面の比較値','','A は現行、B は透明な原寸2面、C は補修あり、S はCの反射を停止。数値はすべて丸め前に差を計算。320の「初回」は他のブラウザ検証が並行した先行試験。「安定後」は素材が揃い、全施設を一度選択し、カメラが止まってからの再試験。初回と安定後は合算しない。','','[評価と手順](SCORE.md) ・ [集計JSON](summary.json) ・ [生データ](runs/) ・ [初期の測定](initial/)','']
if (base/'control.json').exists():
 extra=[]
 for k,row in json.loads((base/'control.json').read_text())['cases'].items():
  if 'fps' not in row:continue
  f=row['fps']
  title={'tokyo-day':'東京昼','tokyo-night':'東京夜','dubai-day':'ドバイ昼','dubai-dusk':'ドバイ夕'}[k]
  extra.append('|'+title+'|'+' / '.join(f'{f[m]:.3f}' for m in 'ABCGE')+'|'+'|'.join(f"{f[m]-f['A']:+.3f}" for m in 'BCGE')+'|')
 if extra:
  outputs.append(('追加の全体表示（390×844、別の起動で各3秒×3周）','|地域|平均fps A/B/C/G/E|B−A|C−A|G−A|E−A|',extra))
  out.extend(['G は #6304 に追記された部分補修、E は C の2面に地図と共通の倍率を適用。追加試験の順序と区間別の時刻は[こちら](control.json)。',''])
for title,header,lines in outputs:
 out.extend(['## '+title,'',header,'|---'+'|---:'*(header.count('|')-2)+'|',*lines,''])
(base/'DATA.md').write_text('\n'.join(out).rstrip()+'\n')
