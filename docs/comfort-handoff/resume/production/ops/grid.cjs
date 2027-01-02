function grid(data,width,height,n,reference){
 if(n===1)return data
 // A two-sample transition across the boundary. Keep the centre of each cell.
 const size=width*n,buf=Buffer.alloc(size*height*n*4)
 function weights(w){
   const a=[]
   for(let i=0;i<w*n;i++){
    const p=Math.max(0,Math.min(w-1,(i+.5)/n-.5)),l=Math.floor(p),f=p-l
    const curve=f*f*(3-2*f)
    const weight = n === 3 ? .28 : .58
    const t=weight*curve+(1-weight)*(f>=.5?1:0)
    a.push([l,Math.min(w-1,l+1),t])
   }
   return a
 }
 const xx=weights(width),yy=weights(height)
 for(let y=0;y<yy.length;y++){
  const [y0,y1,fy]=yy[y]
  for(let x=0;x<size;x++){
   const [x0,x1,fx]=xx[x],i=(y*size+x)*4
   const a=(y0*width+x0)*4,b=(y0*width+x1)*4,c=(y1*width+x0)*4,d=(y1*width+x1)*4
   let u=(1-fx)*(1-fy)*data[a+3],v=fx*(1-fy)*data[b+3],s=(1-fx)*fy*data[c+3],t=fx*fy*data[d+3]
   // On dense displays use the original pixel grid to decide which corners
   // are parts of diagonals. Never round the centre of a cell or line ends.
   if(reference && x>=3 && y>=3 && x<size-3 && y<yy.length-3 && x%3!==1 && y%3!==1){
    const left=fx<.5,top=fy<.5,centre=top?(left?a:b):(left?c:d)
    const dx=left?4:-4,dy=top?4*width:-4*width
    const difference=(i,j)=>Math.max(Math.abs(reference[i+3]-reference[j+3]),
        Math.abs(reference[i]-reference[j]),Math.abs(reference[i+1]-reference[j+1]),Math.abs(reference[i+2]-reference[j+2]))
    const X=centre+dx,Y=centre+dy
    const contrast=Math.min(difference(centre,X),difference(centre,Y))
    if(contrast>17 && difference(X,Y)<.32*contrast && difference(X,centre-dx)>.46*contrast && difference(Y,centre-dy)>.46*contrast){
     const z=.39
     u*=1-z;v*=1-z;s*=1-z;t*=1-z
     if(left===top){v+=z*.5*data[b+3];s+=z*.5*data[c+3]}
     else{u+=z*.5*data[a+3];t+=z*.5*data[d+3]}
    }
   }
   const sum=u+v+s+t
   if(sum<.5)continue
   buf[i+3]=Math.round(sum)
   for(let j=0;j<3;j++)buf[i+j]=Math.round((u*data[a+j]+v*data[b+j]+s*data[c+j]+t*data[d+j])/sum)
  }
 }
 return buf
}
module.exports=grid
