const add=(i,html,title='')=>document.body.insertAdjacentHTML('beforeend','<section id="s'+i+'">'+html+(title?'<h2>'+title+'</h2>':'')+'</section>')
const box=(x,y,w,h,inside,css='')=>'<div class="clip" style="left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px;'+css+'">'+inside+'</div>'
const label=text=>text?'<div class="label">'+text+'</div>':''
const src=(name,type='art')=>type==='art'?'img/'+name+'.webp':'shots/'+name+'.png'
function art(name,x,y,w,h,z=1,px=.5,py=.5,text='',css=''){
 return box(x,y,w,h,'<img style="width:'+z*100+'%;height:'+z*100+'%;left:'+(-100*(z-1)*px)+'%;top:'+(-100*(z-1)*py)+'%;object-fit:cover;object-position:'+100*px+'% '+100*py+'%" src="'+src(name)+'">'+label(text),css)
}
function shot(name,x,y,w,h,sy,sw=390,sx=(390-sw)/2,text='',css=''){
 const k=w/sw
 return box(x,y,w,h,'<img src="'+src(name,'shot')+'" style="width:'+390*k+'px;left:'+-sx*k+'px;top:'+-sy*k+'px">'+label(text),css)
}
const cut=poly=>'clip-path:polygon('+poly+');'
const fade=stops=>'mask-image:linear-gradient('+stops+');'
const panel=(name,x,y,w,h,sy,sw=390,sx=(390-sw)/2,css='')=>box(x,y,w,h,'<img src="img/'+name+'.webp" style="width:'+390*w/sw+'px;left:'+-sx*w/sw+'px;top:'+-sy*w/sw+'px">',css)

const title=(value,x,y,size,css='')=>'<h1 style="font-size:'+size+'px;top:'+y+'px;left:'+x+'px;'+css+'">'+value+'</h1>'
const mark=(x,y,w)=>'<img class="logo" style="top:'+y+'px;left:'+x+'px;width:'+w+'px;" src="img/logo.webp">'
const tone=bg=>'<div style="inset:0;background:'+bg+'"></div>'
const rule=(y,x,w)=>box(x,y,w,2,'','background:linear-gradient(90deg, transparent,#f8d298 18%,#ffecb9 50%,#f8d298 82%,transparent)')
const gold=txt=>'<span class="gold">'+txt+'</span>'
// A  店内の本編CGとプレイ画面
add(1,
 art('cg_oneesan_first_smoke',0,0,1080,610,1,.57,0)+
 panel('ageha-break',0,750,390,600,75,238,74,cut('0 0,100% 0,89% 100%,0 100%'))+
 panel('cps-heat-flash',358,750,365,600,32,390,0,cut('12% 0,100% 0,88% 100%,0 100%'))+
 panel('city-night',691,750,389,600,52,377,5,cut('11% 0,100% 0,100% 100%,0 100%'))+
 tone('linear-gradient(transparent 33%,#10091644 39%,#100916fc 45%,#100916 55%,#10091690 57%,transparent 61%),linear-gradient(transparent 90%,#100916bb)')+
 rule(583,24,1032)+rule(763,24,1032)+
 title('シーシャ屋の'+gold('日常'),0,608,120,'text-align:center;width:100%;letter-spacing:.01em;')+mark(35,1223,292))
// B  大会の四人
add(11,
 panel('cps-heat-flash',0,0,543,800,0,384,0,cut('0 0,100% 0,87% 100%,0 100%'))+
 shot('atHome',497,0,583,800,56,373,7,'',cut('10% 0,100% 0,100% 100%,0 100%'))+
 art('cg_ch1_tournament_battle',0,785,1080,565,1,.5,.45)+
 tone('linear-gradient(transparent 27%,#11091a78 37%,#11081afc 47%,#100818 58%,#12081a44 61%,transparent 65%),linear-gradient(transparent 86%,#100916c9)')+
 title('大会まで、',58,442,106,'transform:rotate(-4deg);')+
 title(gold('何する？'),339,529,177,'letter-spacing:-.06em;transform:rotate(-4deg);')+mark(36,1222,302))
// C  人に会いに行く日
add(12,
 art('cg_minto_confession',0,0,823,947,1,.49,.29,'',cut('0 0,100% 0,88% 100%,0 100%'))+
 panel('ageha-break',775,0,305,503,86,220,89,cut('19% 0,100% 0,100% 100%,0 100%'))+
 shot('vis_ask2',725,513,355,410,67,257,52,'',cut('14% 0,100% 0,100% 100%,0 100%'))+
 box(0,843,1080,507,'','background:#0f0b16;'+cut('0 12%,100% 0,100% 100%,0 100%'))+
 box(0,855,1080,495,art('cg_ch2_ageha_lesson',0,0,1080,495,1,.5,.042),'background:#120b18;border-top:0;'+cut('0 12%,100% 0,100% 100%,0 100%'))+
 tone('linear-gradient(90deg,#080717f5,#080515af 13%,transparent 32%),linear-gradient(transparent 85%,#070412bf)')+
 title('今日は、'+gold('誰に会う？'),24,35,114,'writing-mode:vertical-rl;letter-spacing:.026em;')+mark(722,1226,310))
// D  プレイ画面で見せる昼と夜
add(13,
 art('shop',0,0,1080,657,1,.36,.44)+
 box(300,0,780,673,'<img style="width:750px;top:12px;left:60px" src="'+src('craft-coal-hajime')+'">')+
 shot('loaded',0,235,545,390,428,390,0,'',cut('0 0,100% 0,92% 100%,0 100%'))+
 panel('smoke-window',0,708,535,642,63,378,1,cut('0 0,100% 0,89% 100%,0 100%'))+
 panel('city-night',487,708,593,642,51,357,11,cut('10% 0,100% 0,100% 100%,0 100%'))+
 tone('linear-gradient(transparent 30%,#100717ef 40%,#120919 55%,transparent 62%),linear-gradient(transparent 86%,#110717a6)')+
 title('シーシャ屋の',45,545,76,'letter-spacing:.045em;')+title(gold('昼')+'と<span style="color:#ffd5ec">夜</span>',512,591,166,'letter-spacing:-.045em')+mark(32,1225,285))

add(2,
 art('shop',0,171,1080,593,1,.5,.6)+
 box(0,168,405,603,'<img style="width:449px;top:8px;left:-23px" src="'+src('craft-coal-hajime')+'">',fade('black 86%,transparent'))+
 shot('loaded',369,186,711,590,414,390,0,'',cut('0 6%,100% 0,100% 100%,0 100%'))+
 shot('cup_detail',0,767,350,583,6,363,13,'葉を仕入れる')+
 shot('puri',360,767,360,583,0,390,0,'プリを撮る')+
 shot('showcase1',730,767,350,583,5,390,0,'B級映画館'),'店番する？　街に出る？')

add(3,
 art('first-contest',0,173,540,1177)+
 panel('loose-leaves',553,173,527,493,87,390,0)+
 panel('cps-heat-flash',553,678,527,153,614,390,0)+
 panel('finished-shisha',553,843,527,507,99,390,0),'初戦、レモンに何を足す？')
add(4,
 panel('city-day',0,173,475,552,60,342,21,cut('0 0,100% 0,89% 100%,0 100%'))+
 shot('vis_ask2',436,173,644,552,81,329,20,'',cut('8% 0,100% 0,100% 100%,0 100%'))+
 shot('vis_bluff',0,709,1080,368,503,390,0,'',fade('transparent,black 7%,black 94%,transparent'))+
 shot('zoom',0,1066,1080,284,663,390,0,'',fade('black 87%,transparent')),'ライバルの店を視察')

add(5,
 shot('tet6',0,173,616,409,441,390,0,'てつこといっしょ',cut('0 0,100% 0,91% 100%,0 100%'))+
 shot('hit',570,173,510,409,75,277,53,'斧投げ',cut('11% 0,100% 0,100% 100%,0 100%'))+
 shot('dj2',0,593,363,316,439,349,9,'DJ',cut('0 0,100% 0,90% 100%,0 100%'))+
 shot('pot3',337,593,394,316,281,336,31,'ろくろ',cut('10% 0,100% 0,90% 100%,0 100%'))+
 shot('camel2',704,593,376,316,189,350,14,'ラクダレース',cut('10% 0,100% 0,100% 100%,0 100%'))+
 shot('jump2',0,919,637,431,250,368,9,'サンドボード',cut('0 0,100% 0,90% 100%,0 100%'))+
 art('scene_race',587,919,493,431,1,.5,.175,'',cut('11% 0,100% 0,100% 100%,0 100%')),'ミニゲームもいろいろ')

add(6,
 art('yuzu_sento',0,173,1080,363,1,.5,.45)+
 art('hi_sento',0,547,1080,516,1,.5,0,'',fade('black 86%,transparent'))+
 shot('vis_sweet',0,890,1080,460,460,390,0,'',fade('transparent,black 10%,black 94%,transparent')),'湯上がり、ふたりで。')

add(7,
 shot('special',0,173,539,620,95,235,77)+
 shot('closer',551,173,529,620,97,235,78)+
 box(0,668,539,305,'はじめくんだけ、特別♡<br>……あ、今の、<br>営業に聞こえた？','padding:90px 0 0 32px;background:linear-gradient(transparent,#160d1af5 32%);font-size:41px;line-height:1.5')+
 box(551,668,529,305,'……今のは、<br>営業じゃないからね','padding:108px 0 0 38px;background:linear-gradient(transparent,#160d1af5 32%);font-size:45px;line-height:1.48;color:#ffe1ae')+
 shot('stay',0,985,1080,365,504,390,0,'',fade('transparent,black 7%,black 95%,transparent')),'お客さんから、恋人へ。')

// E  差し出すホースの先に、シーシャを作る手元
const pink=txt=>'<span style="color:#ffcedf">'+txt+'</span>'
const center='width:100%;text-align:center;'
add(14,
 art('cg_mashiro_double_apple',0,0,1080,657,1,.53,.44)+
 panel('loose-leaves',0,678,515,455,62,390,0,cut('0 0,100% 0,93% 100%,0 100%'))+
 panel('cft-coal-count',0,1144,475,206,580,343,21,cut('0 0,100% 0,96% 100%,0 100%'))+
 panel('cft-pull-serve',468,680,612,670,55,390,0,cut('10% 0,100% 0,100% 100%,0 100%'))+
 tone('linear-gradient(transparent 29%,#10071677 37%,#0e0915 48%,#0e0915c8 52%,transparent 61%),linear-gradient(transparent 91%,#07020fb8)')+
 title('君なら、',54,437,89,'letter-spacing:.05em')+title('何を'+gold('混ぜる？'),109,525,146,'letter-spacing:-.042em')+mark(737,1228,306))
// F  同じ街の昼と夜
add(15,
 art('cg_minto_casual',0,0,775,706,1,.405,.22,'',cut('0 0,100% 0,88% 100%,0 100%'))+
 panel('city-day',688,0,392,700,42,350,25,cut('25% 0,100% 0,100% 100%,0 100%'))+
 art('cg_hiyori_confession',305,729,775,621,1,.434,.17,'',cut('12% 0,100% 0,100% 100%,0 100%'))+
 panel('city-night',0,662,391,688,66,360,6,cut('0 0,100% 0,75% 100%,0 100%'))+
 box(-60,523,1200,222,'','transform:rotate(-4deg);background:#120c19;border: solid #c8975a;border-width:2px 0;box-shadow:0 0 0 9px #120c19,0 6px 28px #09041299;')+
 box(0,485,1080,270,title(gold('１日２コマ。'),29,86,79,'letter-spacing:-.08em')+title('どこ行く？',478,60,117,'letter-spacing:-.055em'),'transform:rotate(-4deg)')+
 tone('linear-gradient(transparent 85%,#060215b5)')+mark(743,1226,303))
// G  大会前夜・実際の選択肢
add(16,
 art('cg_minto_lover_balcony',0,0,1080,1132,1.032,.42,.071)+
 tone('linear-gradient(90deg,#07041cdb,transparent 24%),linear-gradient(transparent 47%,#0e071d82 64%,#100b16 76%)')+
 title('大会前夜、',39,55,113,'writing-mode:vertical-rl;letter-spacing:.04em')+
 title(pink('ふたりきり。'),197,769,138,'letter-spacing:.02em')+
 shot('stay',0,961,1080,364,501,390,0,'',fade('transparent,black 8%,black 94%,transparent'))+mark(778,24,274))
// H  てつこと寄り道
add(17,
 shot('tet6',0,0,747,599,415,390,0,'',cut('0 0,100% 0,92% 100%,0 100%'))+
 shot('hit',699,0,381,586,155,263,54,'',cut('15% 0,100% 0,100% 100%,0 100%'))+
 shot('jump2',0,745,724,605,173,390,0,'',cut('0 0,100% 0,91% 100%,0 100%'))+
 shot('dj2',676,772,404,301,436,346,17,'',cut('15% 0,100% 0,100% 100%,7.6% 100%'))+
 shot('camel2',663,1084,417,266,219,344,20,'',cut('8% 0,100% 0,100% 100%,0 100%'))+
 tone('linear-gradient(transparent 30%,#150819d4 42%,#100718 46%,#100718 56%,#130815ce 59%,transparent 68%),linear-gradient(transparent 88%,#120617b6)')+
 box(0,423,1080,452,title(gold('寄り道')+'が、',50,50,127)+title('止まらない。',251,184,142,'letter-spacing:-.045em;'),'transform:rotate(-5deg)')+
 mark(29,1226,308))
// I  ステージの龍と、そこに挑む日々
add(18,
 art('cg_ch4_dragon_smoke',0,0,1080,736,1,.497,.27)+
 art('cg_naru_after_hours',0,758,525,592,1,.523,.15,'',cut('0 0,100% 0,90% 100%,0 100%'))+
 panel('cft-d-discover',483,758,597,592,75,390,0,cut('9% 0,100% 0,100% 100%,0 100%'))+
 tone('linear-gradient(transparent 33%,#0a071471 42%,#0a0511 52%,#0a0715e6 57%,transparent 69%),linear-gradient(transparent 91%,#04071bc0)')+
 title('あの煙に、',64,527,96,'letter-spacing:.046em;')+title(gold('勝てるか。'),260,630,165,'letter-spacing:-.052em;')+
 mark(34,1226,288))
// J  あげはと過ごす時間
const snap=(x,y,w,h,name,deg)=>box(x,y,w,h,name,'background:#fff6ed;box-shadow:3px 9px 30px #330e28ab;transform:rotate('+deg+'deg);')
add(19,
 art('cg_ageha_lover_backhug',134,0,975,1350,1,.55,.27)+
 tone('linear-gradient(90deg,#59224199,transparent 47%),linear-gradient(transparent 56%,#300c1f77 68%,#2a0c1af5 86%,#170c1a)')+
 snap(51,65,388,425,art('cg_ageha_lover_aan',14,14,360,384,1,.5,.25),-7)+
 snap(45,447,426,356,shot('puri',13,13,400,325,133,360,15),6)+
 box(0,833,1080,440,title('シーシャ屋で、',46,7,100,'letter-spacing:.006em;')+title(pink('恋をした。'),190,117,174,'letter-spacing:.012em;'),'transform:rotate(-5deg);')+
 mark(371,1208,338))
// K  訪ねてみたくなる対戦相手
add(20,
 art('cg_ch5_adam_two_bowls',0,0,1080,548,1,.5,.12)+
 shot('vis_ask2',0,524,566,826,56,264,46,'',cut('0 0,100% 0,81% 100%,0 100%'))+
 art('bond',473,524,607,826,1,.5,.48,'',cut('18% 0,100% 0,100% 100%,0 100%'))+
 tone('linear-gradient(transparent 22%,#0d06169a 29%,#0d0715 38%,#0d0715bf 42%,transparent 52%),linear-gradient(transparent 84%,#0b0719bf)')+
 title('今日は'+gold('客？　偵察？'),0,420,119,center+'letter-spacing:-.063em;')+
 mark(43,1218,305))
// L  夜にできることを３つ
add(21,
 art('cg_hiyori_after_work',0,0,698,1350,1,.49,.37)+
 box(0,0,698,1350,'','background:linear-gradient(transparent 35%,#240e2480 52%,#16091ad1 76%,#100819ea);')+
 title('今夜、',40,665,137,'letter-spacing:.028em;')+title(gold('どうする？'),45,835,128,'letter-spacing:-.062em;')+
 art('yuzu_sento',708,0,372,397,1,.5,.5,'温泉')+
 shot('showcase1',708,407,372,487,118,346,22,'B級映画館')+
 shot('atHome',708,904,372,446,91,348,22,'家で試作')+
 mark(51,1206,326))
