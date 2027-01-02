// local coordinates from the 168x136 face window and 168x225 silhouette
const plan={
 axe_rage:[99,58,59,67,[81,88,86,85,92,89,98,83,105,87],[74,45,69,53,66,58]],
 axe_rage_tears:[66,70,97,63,[74,97,81,99,88,95,94,97,101,92],[70,36,73,32,78,32]],
 axe_laugh:[65,76,99,57,[92,85,95,87,98,83],[78,85,82,84,86,88]],
 axe_normal:[67,69,101,56,[89,83,94,84,99,81],[103,99,108,97,111,102]],
 axe_shout:[65,71,101,55,[86,84,93,81,97,78],[68,76,72,70,75,72]],
 axe_throw:[63,68,101,54,[83,82,88,79,94,83],[36,34,42,29,46,31]],
 love_blush:[67,70,101,56,[88,82,92,82,98,79],[107,71,111,70,114,75]],
 office_mukii:[66,70,101,57,[87,84,91,81,98,82],[64,92,67,89,71,92]],
 student_smile:[69,73,107,55,[87,83,95,80,102,78],[61,65,64,67,68,65]],
 swim_normal:[67,69,101,56,[89,83,95,82,99,79],[105,71,108,69,112,70]],
 swim_sad:[67,70,101,57,[86,87,92,84,98,85],[106,71,110,68,112,72]],
 swim_serious:[67,70,101,57,[87,88,94,86,102,85],[106,72,108,69,111,70]],
 swim_smile:[67,72,101,57,[83,87,90,86,97,82],[104,72,107,69,111,70]],
 swim_surprise:[66,70,102,55,[87,84,90,82,94,82,97,85],[105,71,109,68,112,71]]
}
module.exports=({ink,body,r,stage})=>{
 const f=r.face,[x,y,x2,y2,lip,detail]=plan[f]
 if(stage<2)return
 const {line:L,oval:E}=ink
 const closed=['axe_laugh','student_smile','swim_smile'].includes(f)
 for(const [a,b] of [[x,y],[x2,y2]]){
  if(closed||(f==='axe_rage'&&a===59)){
   L('331d23',1.6,a-7,b+3.3,a-4,b-.4,a+1,b-2.2,a+6,b-2.4)
  }else{
   E('754419',a,b,2.2,2.2);E('32212b',a,b-1,1.45,1.79);E('fbd587',a+1.1,b+1.6,1.24,.65)
   if(!f.includes('rage'))E('fffbe7',a-1.3,b-1.3,.91,.84)
   if(f==='axe_rage_tears'&&stage<3)L('f0f4fe',1.5,a-6,b+5,a,b+5,a+5,b+3)
  }
 }
 if(stage<3||!["axe_rage_tears","swim_surprise","swim_smile","swim_serious","swim_sad"].includes(f))L(f==='axe_rage'?'97403a':'a34d53',1.08,...lip)
 if(stage<3)return
 if(!f.startsWith('swim_')&&f!=='student_smile')L('dfb665',1.25,136,69,136,77,137,81)
 if(f==='swim_sad'){L('c4ebf0',1.16,112,65,111,70,111,78);L('fae8d8',1.12,111,82,110,86)}
 if(f==='axe_rage_tears'){E('eefbff',50,81,2,2);E('ffffef',120,66,1.8,1.62)}
 body.line(f==='axe_throw'?'cabca3':'f5c7a8',.72,...detail)
 if(f==='axe_rage'||f==='axe_rage_tears'||f==='axe_throw')body.line('e7d9bf',.47,...({axe_rage:[66,50,62,56,57,64],axe_rage_tears:[69,31,73,25,79,21],axe_throw:[16,19,22,24,29,29]}[f]))
}
