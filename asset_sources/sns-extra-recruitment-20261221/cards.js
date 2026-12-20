const cardNames={scene:'02-scene',art:'03-art',news:'04-news',standalone:'single'};
const add=(name,html)=>document.body.insertAdjacentHTML('beforeend','<section data-name="'+cardNames[name]+'" id="'+name+'">'+html+'</section>');
function capture(name,x,y,w,h,sx,sy,scale=1080/390){
  const px=n=>n+'px';
  return '<div class="clip" style="left:'+px(x)+';top:'+px(y)+';width:'+px(w)+';height:'+px(h)+'"><img alt="'+name+'" src="assets/'+name+'.png" style="width:'+px(390*scale)+';left:'+px(-sx*scale)+';top:'+px(-sy*scale)+'"></div>';
}
const full=(name,y,sy,height,scale=1080/390,x=0)=>capture(name,0,y,1080,height,x,sy,scale);
const panel=(name,x,y,w,h,iw,ix,iy,clip='',mask='')=>'<div class="clip" style="left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px;'+(clip?'clip-path:polygon('+clip+');':'')+(mask?'mask-image:linear-gradient('+mask+');':'')+'"><img src="'+(name=='order'?'assets/order.png':'assets/'+name+'.webp')+'" style="width:'+iw+'px;left:'+ix+'px;top:'+iy+'px"></div>';
const mark=(x,y,w)=>'<img src="assets/logo.webp" style="left:'+x+'px;top:'+y+'px;width:'+w+'px;filter:drop-shadow(0 3px 8px #140813)">';
add('scene',full('order',306,47,475,2.77)+capture('order',34,957,1012,278,10,436.5,2.735)+`
<h2 style="top:42px">お客さんは、あなた。</h2>
<p style="top:165px">日常パートでバイトを選ぶと始まる<br>店番のミニゲームにエキストラ出演！</p>
<p style="top:788px">あなたの口調や好きなフレーバーを<br>シーシャを注文するセリフに反映します。</p>
<p class="ex" style="top:1255px">※画面は通常のお客さんの登場例です。</p>`);
const faces='<img src="assets/tonari-walkers-b-2.webp"><img class="rig" src="assets/rig.webp"><img src="assets/tonari-walkers-a-2.webp">';
add('art',`
<img class="room" src="assets/night.webp"><div class="tint"></div>
<h2 style="top:56px">イラストがなくても<br>参加できます。</h2>
<div class="faces">${faces}</div>
<h3 style="top:676px">画像をお持ちの方</h3>
<p style="top:770px">人型の二次元イラストでご応募ください。<br>実写などの三次元画像や、他者が<br>著作権を持つキャラクターは使えません。</p>
<h3 style="top:1045px">画像をお持ちでない方</h3>
<p style="top:1145px">こちらでイラストをご用意できます。<br>ご希望の方は画像なしでご応募ください。</p>`);
add('news',panel('wide_ch2_ageha_lesson',0,0,1080,680,1210,-65,0,'','0deg,transparent 0%,black 23%')+mark(402,535,276)+`
<p style="top:677px;font-size:44px">18名のご応募、ありがとうございます！</p>
<h2 class="big" style="top:779px">募集枠を<b>20</b>名から<b>30</b>名に！</h2>
<h3 style="top:960px">ご応募は専用フォームから</h3>
<p style="top:1061px">ゲーム内での名前や口調、<br>好きなフレーバーなどを記入して送信。<br>詳しい条件もフォームでご確認ください。</p>`);
add('standalone',panel('wide_mashiro_double_apple',0,0,1080,750,1340,-130,0,'','0deg,transparent 1%,black 25%')+mark(50,60,260)+`
<h2 style="top:682px">シーシャのゲームに<br><span class="hook">出たい人、<strong>募集！</strong></span></h2>
<p style="top:980px">店番のミニゲームに、お客さん役で登場。<br>イラストがなくても参加できます。</p>
<h3 style="top:1150px;font-size:53px">エキストラ募集枠を20名から30名に！</h3>
<p style="top:1246px;font-size:40px">現在18名が応募！　詳細は応募フォームへ</p>`);
