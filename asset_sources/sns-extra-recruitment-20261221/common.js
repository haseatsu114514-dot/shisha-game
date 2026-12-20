// 1080 × 1350。座標値はすべて書き出しサイズのピクセル。
const ink='#0e0912',white='#fffaf2',coral='#ff8965'
const jpg=(key)=>'assets/'+key+(key=='order'?'.png':'.webp')
const rect=(x,y,w,h)=>'left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px;'
const box=(x,y,w,h,css='',content='',cl='')=>'<div class="'+cl+'" style="'+rect(x,y,w,h)+css+'">'+content+'</div>'
const img=(name,x,y,w,css='',cl='')=>'<img src="'+jpg(name)+'" alt="" class="'+cl+'" style="left:'+x+'px;top:'+y+'px;width:'+w+'px;'+css+'">'
const panel=(name,x,y,w,h,iw,ix,iy,clip='',mask='',css='')=>box(x,y,w,h,(clip?'clip-path:polygon('+clip+');':'')+(mask?'mask-image:linear-gradient('+mask+');':'')+css,img(name,ix,iy,iw),'clip')
const mark=(x,y,w)=>img('logo',x,y,w,'','brand')
const shade=(y,h,grad)=>box(0,y,1080,h,'background:linear-gradient('+grad+');')
const lines=(txt,x,y,sz,col=white,sp=0,css='')=>'<div class="words" style="left:'+x+'px;top:'+y+'px;font-size:'+sz+'px;color:'+col+';letter-spacing:'+sp+'px;'+css+'">'+txt+'</div>'
const bright=(txt,col=coral)=>'<span style="color:'+col+'">'+txt+'</span>'
const main='シーシャのゲームに'
const call=(color)=>'出たい人、'+bright('募集！',color)
const head=(y,deg=0,c=coral,t=white,css='',x=0)=>box(x,y,1080,284,'transform:rotate('+deg+'deg);'+css,lines(main,0,0,106,t,.55,'width:1080px;')+lines(call(c),20,140,126,t,.4,'width:1060px;'))
const add=(name,html,bg=ink)=>document.body.insertAdjacentHTML('beforeend','<section id="p'+name.slice(0,2)+'" data-name="'+name+'" style="background:'+bg+'">'+html+'</section>')
const fade='0deg,transparent 5%,black 27%',rise='180deg,transparent 5%,black 24%'
const names={
  mash:'mashiro_double_apple', hiyo:'hiyori_02_window_pause', rio:'rio_01_night_tasting',
  shark:'samechan_01_shishark_test_run', clean:'minto_06_after_hours_glasscare', guest:'oneesan_first_smoke',
  stage:'tournament', pull:'pull-aim', coal:'heat-flash', drink:'wide_oneesan_first_smoke',
  lesson:'wide_ch2_ageha_lesson', offer:'wide_mashiro_double_apple', party:'wide_ch4_festa_welcome'
}
const {mash,hiyo,rio,shark,clean,guest,stage,pull,coal,drink,lesson,offer,party}=names
