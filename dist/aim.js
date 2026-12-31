// Forward trace in physical board coordinates, independent of camera perspective.
function rayEntry(p,v,q,r){
 const delta=sub(q,p),along=dot(delta,v)
 const disc=r*r-dot(delta,delta)+along*along
 if(along<=0||disc<0)return Infinity
 return Math.max(0,along-Math.sqrt(disc))
}
function firstEvent(p,v,items,r,skip){
 let distance=Infinity,event
 function take(d,e){if(d<distance){distance=d;event=e}}
 for(let axis=0;axis<2;axis++){
  if(Math.abs(v[axis])<1e-9)continue
  let far=v[axis]>0
  take(((far?(axis?bh:bw)-r:r)-p[axis])/v[axis],{wall:axis*2+Number(far)})
 }
 for(let o of items)if(o!==skip)take(rayEntry(p,v,o.p,r+15.9),{coin:o})
 pockets.forEach((q,i)=>take(rayEntry(p,v,q,r===20.5?24:22),{pocket:i}))
 return {...event,p:plus(p,v,distance)}
}
function direction(deg){
 const x=Math.cos(deg*rad),y=-Math.sin(deg*rad)
 return {bottom:[x,y],top:[-x,-y],left:[-y,x],right:[y,-x]}[stripe]
}
function traceAim(x,deg,items){
 let p=startPoint(x),v=direction(deg)
 const out={line:[p],seq:[],angles:[],v:v.slice()}
 if(items.some(o=>D(p,o.p)<36.4))return {...out,reason:'Position blocked'}
 for(let i=0;i<=3;i++){
  let hit=firstEvent(p,v,items,20.5)
  if(i===0&&!crossesFrontEdge(hit.p)){
   return {...out,reason:'Cross your front baseline before hitting a coin or cushion'}
  }
  p=hit.p;out.line.push(p)
  if(hit.pocket!=null)return {...out,reason:'Striker enters pocket'}
  if(hit.coin){
   let n=unit(p,hit.coin.p)
   const end=firstEvent(hit.coin.p,n,items,15.9,hit.coin)
   const cut=Math.acos(Math.max(-1,Math.min(1,dot(v,n))))/rad
   return {...out,coin:hit.coin,end,cut}
  }
  const axis=hit.wall>>1
  if(i===3)return {...out,reason:'No hit within 3 rebounds'}
  if(p[1-axis]<46||p[1-axis]>(axis?bw:bh)-46)return {...out,reason:'Near pocket edge'}
  out.seq.push(hit.wall)
  out.angles.push(Math.acos(Math.min(1,Math.abs(v[axis])))/rad)
  v[axis]*=-1
 }
}
