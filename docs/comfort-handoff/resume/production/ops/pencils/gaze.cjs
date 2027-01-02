// Tuples locate each iris, the visible half-height of the pupil and the curve through the mouth.
// A zero denotes a closed eyelid. Slopes are preserved on the tilted poses.
module.exports=function pen(ctx,palette,geometry,bodyStrokes){
 const {ink,body,stage,r}=ctx
 if(stage===1)return
 const [x,y,a,u,v,b,...smile]=geometry[r.face],tilt=(v-y)/(u-x)
 const [edge,iris,lamp,skin]=palette
 for(const [cx,cy,h] of [[x,y,a],[u,v,b]]){
  const L=(color,size,...p)=>ink.line(color,size,...p.map((q,k)=>k%2?cy+q+tilt*p[k-1]:cx+q))
  if(!h){L(edge,1.4,-8,2,-4,-1,2,-2,7,-.9,9,.74);continue}
  const wide=h>3
  L(edge,1.32,-8,-h+1.15,-4,-h-.66,3,-h-.88,8,-h+.26)
  ink.oval(iris,cx,cy,wide?3.16:2.62,h)
  ink.oval('25191c',cx-.1,cy-.31,1.21,.76*h)
  L(lamp,wide?1.22:.88,-1.25,-.41*h,-.44,-.46*h)
 }
 if(stage===2||['normal','serious','thinking'].includes(r.face))ink.line(skin,.79,...smile)
 if(stage<3)return
 bodyStrokes(ink.line,body.line,r.face)
}
