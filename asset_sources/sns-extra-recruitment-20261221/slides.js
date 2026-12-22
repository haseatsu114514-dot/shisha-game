// 01　大会の2人を中心に、店番とクラフトを下段に
add('01-tournament',
 panel(guest,0,0,346,556,415,-27,-2,'0 0,100% 0,77% 100%,0 100%',fade)+
 panel(stage,272,0,583,556,1102,0,-15,'13% 0,100% 0,85% 100%,0 100%',fade)+
 panel(rio,766,0,314,556,416,-32,-29,'30% 0,100% 0,100% 100%,0 100%',fade)+
 panel(pull,0,838,325,512,489,-110,-89,'0 0,100% 0,83% 100%,0 100%',rise)+
 panel('order',275,838,552,512,525,15,-12,'10% 0,100% 0,91% 100%,0 100%','180deg,transparent 11%,black 22%')+
 panel(coal,782,838,298,512,652,-153,-870,'17% 0,100% 0,100% 100%,0 100%',rise)+
 mark(396,438,288)+head(565))

// 02　ホースを手渡すましろ、窓辺のひより
add('02-duet',
 panel(mash,0,0,574,604,567,0,-7,'0 0,100% 0,83% 100%,0 100%',fade)+
 panel(hiyo,477,0,603,604,633,-22,-14,'17% 0,100% 0,100% 100%,0 100%',fade)+
 panel('water',0,868,309,482,426,-22,-83,'0 0,100% 0,81% 100%,0 100%',rise)+
 panel(pull,252,868,558,482,573,-32,-132,'11% 0,100% 0,89% 100%,0 100%',rise)+
 panel(coal,754,868,326,482,653,-149,-901,'20% 0,100% 0,100% 100%,0 100%',rise)+
 mark(396,470,288)+head(595,0,'#ff9678'),'#120b12')

// 03　屋外ラウンジのパノラマと、吸い出しの立ち絵
add('03-festa',
 panel(party,0,0,1080,683,1250,-32,-3,'','0deg,transparent 0%,black 26%')+
 panel('bg_dubai_alley_cafe_night',0,539,1080,811,1460,-300,0,'','180deg,transparent 0%,#0009 72%')+
 box(0,522,1080,828,'background:linear-gradient(90deg,#190a0cee,transparent 115%);mask-image:linear-gradient(transparent,#000 19%)')+
 mark(49,519,280)+
 img('exhale',538,495,596,'filter:drop-shadow(-10px 8px 22px #12030b99)')+
 box(52,662,590,644,'transform:rotate(-4deg)',lines('シーシャの',0,0,103)+lines('ゲームに',0,122,124)+lines('出たい人、',-2,274,118)+lines('募集！',-5,420,187,'#ff9461',-6),'shadow'),'#180a11')

// 04　縦組みと、りおの夜のテイスティング
add('04-night',
 panel(rio,165,0,915,998,983,-55,-87,'','0deg,transparent,black 15%')+
 box(0,0,435,1042,'background:linear-gradient(90deg,#090c14 55%,transparent)')+
 panel(coal,0,945,328,405,570,-127,-792,'0 0,100% 0,83% 100%,0 100%')+
 panel('pack',279,945,362,405,481,-58,-161,'15% 0,100% 0,84% 100%,0 100%')+
 panel(pull,587,945,493,405,525,-26,-167,'12% 0,100% 0,100% 100%,0 100%')+
 lines(main,160,38,91,white,3,'writing-mode:vertical-rl')+
 lines(call('#f39974'),39,69,100,white,6,'writing-mode:vertical-rl')+
 mark(745,816,289),'#090c14')

// 05　店番の5卓を大きく見せる、上下のカット
add('05-shop',
 panel('order',0,614,1080,736,893,94,-47,'','180deg,transparent 10%,black 16%','mask-composite:intersect;mask-image:linear-gradient(180deg,transparent 10%,black 16%),linear-gradient(90deg,transparent 7%,black 11% 89%,transparent 93%);')+
 panel(clean,0,0,393,444,458,-42,-16,'0 0,100% 0,84% 100%,0 100%',fade)+
 panel(pull,337,0,440,444,465,-65,-122,'14% 0,100% 0,86% 100%,0 100%',fade)+
 panel(shark,721,0,359,444,444,-45,-15,'17% 0,100% 0,100% 100%,0 100%',fade)+
 shade(334,388,'180deg,transparent 0%,#0e0912 23% 86%,transparent')+
 mark(418,316,244)+head(419,0,'#ff9071'))

// 06　アイボリーの斜め帯、客席側からの視点
const butter='#fff3df'
add('06-counter',
 panel('water',0,0,309,484,462,-8,-128,'0 0,100% 0,81% 100%,0 100%')+
 panel(pull,256,0,553,478,572,-33,-181,'11% 0,100% 0,89% 100%,0 100%')+
 panel(coal,755,0,325,484,581,-113,-843,'20% 0,100% 0,100% 100%,0 100%')+
 panel(offer,0,646,1080,704,1193,-58,44)+
 box(-60,374,1200,335,'background:'+butter+';transform:rotate(-4deg)')+
 head(401,-4,'#dd3f1a','#151121')+
 mark(37,1214,318))

// 07　海の青と三つの丸窓
function round(x,y,size,inner,rim){
 return box(x,y,size,size,'border-radius:50%;overflow:hidden;box-shadow:0 0 0 8px '+rim+',0 10px 24px #07132f52;',inner)
}
add('07-shark',
 panel(shark,276,0,804,1350,941,7,-39,'','90deg,transparent 1%,black 39%')+
 box(0,0,640,1350,'background:linear-gradient(90deg,#06152eed,transparent);')+
 shade(900,450,'0deg,#06152ef7,transparent')+
 mark(48,69,290)+
 box(41,249,540,711,'transform:rotate(-5deg)',lines('シーシャの',0,0,96)+lines('ゲームに',0,114,118)+lines('出たい人、',0,258,109)+lines('募集！',-3,412,172,'#62edff',-6),'shadow')+
 round(60,1015,282,img('pack',-76,-156,435),'#f6fbfe')+
 round(399,1015,282,img('pull-aim',-69,-106,412),'#f6fbfe')+
 round(738,1015,282,img(coal,-99,-704,480),'#f6fbfe'),'#06152e')

// 08　見出しから始めて、夜のラウンジを中央に
add('08-lounge',
 panel(lesson,0,338,1080,711,1184,-57,5,'','180deg,transparent,black 15%')+
 shade(770,182,'0deg,#120b11,transparent')+
 panel('finished-shisha',0,938,336,412,483,-85,-137,'0 0,100% 0,86% 100%,0 100%')+
 panel(pull,295,938,494,412,514,-37,-164,'11% 0,100% 0,89% 100%,0 100%')+
 panel(coal,740,938,340,412,579,-105,-845,'17% 0,100% 0,100% 100%,0 100%')+
 mark(405,824,270)+head(44),'#120b11')

// 09　準備する人と吸い出す人を重ねた夜のシーン
add('09-afterhours',
 panel(clean,0,0,805,1120,774,-9,-8,'','90deg,black 65%,transparent')+
 panel('bg_mukai_shop',478,0,602,1120,2040,-755,-56,'','90deg,transparent,black 76%')+
 img('exhale',463,148,677,'filter:drop-shadow(-20px 7px 19px #170b1a8a)')+
 shade(653,697,'0deg,#100a13 0% 40%,#100a13da 56%,transparent 95%')+
 mark(373,801,334)+head(966,-2,'#ffbf71'),'#110910')

// 10　斜めの見出し帯、上段に大会とひより、下段にましろと吸い出し
const fuchsia='#ff7351'
add('10-showtime',
 panel(stage,0,0,698,717,1370,-6,-8,'0 0,100% 0,84% 100%,0 100%')+
 panel(hiyo,582,0,498,719,606,-17,-2,'25% 0,100% 0,100% 100%,0 100%')+
 panel(coal,0,849,356,501,618,-125,-817,'0 0,100% 0,84% 100%,0 100%')+
 panel(pull,290,837,478,513,530,-70,-110,'16% 0,100% 0,85% 100%,0 100%')+
 panel(mash,697,841,383,509,449,-12,2,'16% 0,100% 0,100% 100%,0 100%')+
 box(-72,541,1227,362,'transform:rotate(-6deg);background:#0d0914;border-block:7px solid '+fuchsia)+
 head(575,-6,fuchsia)+mark(401,446,272))

// 11　夕暮れから夜へ、3段の横長カット
const vertical='writing-mode:vertical-rl;'
add('11-panorama',
 panel(drink,293,0,787,442,793,-5,-2)+
 panel('order',293,451,449,418,465,-6,-53,'0 0,100% 0,90% 100%,0 100%')+
 panel(pull,702,451,378,418,470,-77,-150,'13% 0,100% 0,100% 100%,0 100%')+
 panel(party,293,878,787,472,850,-23,-1)+
 lines(main,158,55,107,white,9,vertical)+
 lines(call('#ff8a60'),23,92,121,white,9,vertical)+
 mark(16,1214,261),'#120e16')

// 12　クリーム色の紙面と、フチのあるスナップ
function snap(x,y,w,h,deg,inner){
 return box(x,y,w,h,'transform:rotate('+deg+'deg);background:#fff;box-shadow:0 15px 28px #35131b45,0 0 0 12px white;',inner)
}
add('12-album',
 panel('bg_dubai_festa',0,348,1080,1002,1830,-410,-8,'','180deg,transparent,black 35%')+
 box(0,348,1080,1002,'background:linear-gradient(0deg,#1b0c0a88,#4e181f44 58%,transparent)')+
 head(52,0,'#e43d21','#19101b')+
 snap(45,424,975,549,-3,panel(offer,0,0,975,549,979,-2,-1))+
 snap(42,881,478,402,6,panel(pull,0,0,478,402,503,-13,-156))+
 snap(642,835,379,423,-7,panel('finished-shisha',0,0,379,423,459,-50,-125))+
 mark(75,460,244),'#fff4e2')
