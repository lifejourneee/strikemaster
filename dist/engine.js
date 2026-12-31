const D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),plus=(a,b,k=1)=>[a[0]+k*b[0],a[1]+k*b[1]],sub=(a,b)=>plus(a,b,-1),dot=(a,b)=>a[0]*b[0]+a[1]*b[1],unit=(a,b)=>sub(b,a).map(x=>x/D(a,b)),rad=Math.PI/180
function map4(from,to){
 let M=from.flatMap(([x,y],i)=>{let [u,v]=to[i];return [[x,y,1,0,0,0,-u*x,-u*y,u],[0,0,0,x,y,1,-v*x,-v*y,v]]})
 for(let i=0;i<8;i++){
 let p=M.slice(i).sort((a,b)=>Math.abs(b[i])-Math.abs(a[i]))[0];M[M.indexOf(p)]=M[i];M[i]=p.map(x=>x/p[i]);for(let j=0;j<8;j++)if(j!=i)M[j]=M[j].map((x,k)=>x-M[j][i]*M[i][k])}
 let [a,b,c,d,e,f,g,h]=M.map(r=>r[8]);return ([x,y])=>[(a*x+b*y+c)/(g*x+h*y+1),(d*x+e*y+f)/(g*x+h*y+1)]
}
// Dimensions are millimetres. Scale printed markings, keeping piece sizes fixed.
let bw,bh,square,pockets,walls,baseY,leftEnd,rightEnd,lo,hi,steps,marks
let stripe='bottom',span
function setStripe(side){
 stripe=side
 const vertical=side==='left'||side==='right'
 span=vertical?bh:bw
 baseY=Math.round((vertical?bw:bh)*623/740)
 leftEnd=Math.round(span*149/740);rightEnd=span-leftEnd
 lo=leftEnd+38;hi=rightEnd-38;steps=hi-lo+2
}
// Distances and aim are local to the seated player. Paths stay in photo coordinates.
function startPoint(x){
 switch(stripe){
 case 'top':return [bw-x,bh-baseY]
 case 'left':return [bw-baseY,x]
 case 'right':return [baseY,bh-x]
 default:return [x,baseY]
 }
}
function playerPoint([x,y]){
 switch(stripe){
 case 'top':return [bw-x,bh-y]
 case 'left':return [y,bw-x]
 case 'right':return [bh-y,x]
 default:return [x,y]
 }
}
// The first leg must clear the player's half-stripe. Later legs may return.
function crossesFrontEdge(contact){
 const depth=stripe==='left'||stripe==='right'?bw:bh
 return playerPoint(contact)[1] < baseY-15.9*depth/740-1e-8
}
function setSize(width=740,height=740){
 bw=width;bh=height
 square=[[0,0],[bw,0],[bw,bh],[0,bh]]
 pockets=[[22,22],[bw-22,22],[bw-22,bh-22],[22,bh-22]]
 walls=[20.5,bw-20.5,20.5,bh-20.5]
 setStripe(stripe)
 marks=[117,623].flatMap(a=>[149,591].flatMap(b=>[[a*bw/740,b*bh/740],[b*bw/740,a*bh/740]]))
}
setSize()
function locate(data,w,h){
 let mask=new Uint8Array(w*h),dots=[]
 for(let i=0;i<w*h;i++){let r=data[i*4],g=data[i*4+1],b=data[i*4+2];mask[i]=r>90&&r>g*1.62&&r>b*1.5}
 for(let i=0;i<mask.length;i++)if(mask[i]){
 let q=[i],x=0,y=0;mask[i]=0;for(let j=0;j<q.length;j++){let v=q[j];x+=v%w;y+=Math.floor(v/w);for(let k of [v-1,v+1,v-w,v+w])if(mask[k]){mask[k]=0;q.push(k)}}
 let n=q.length;if(n>w*h*.000055&&n<w*h*.002)dots.push([x/n,y/n,Math.sqrt(n)])}
 let pairs=[]
 for(let a of dots){let b=dots.filter(x=>x!==a).sort((x,y)=>D(a,x)-D(a,y))[0];if(b&&a[0]<b[0]&&D(a,b)<3*a[2]&&D(a,b)>1.4*a[2]&&Math.abs(a[2]-b[2])<a[2]*.45)pairs.push(plus(a,b).map(x=>x/2))}
 let pts=square.map(([x,y])=>pairs.filter(p=>(p[0]>w/2)==!!x&&(p[1]>h/2)==!!y).sort((a,b)=>D(a,[w*x/bw,h*y/bh])-D(b,[w*x/bw,h*y/bh]))[0])
 if(pts.every(Boolean)){let project=map4([[133,133],[607,133],[607,607],[133,607]].map(([x,y])=>[x*bw/740,y*bh/740]),pts);return square.map(project)}
}
function detect(data,w,h,proj){
 let gray=new Float32Array(bw*bh),list=[]
 for(let i=0;i<gray.length;i++){let [x,y]=proj([i%bw,i/bw|0]),j=4*(Math.round(x)+Math.round(y)*w);gray[i]=(data[j]+2*data[j+1]+data[j+2])/4}
 let offsets=r=>Array.from({length:24},(_,i)=>Math.round(r*Math.cos(i*15*rad))+bw*Math.round(r*Math.sin(i*15*rad)))
 let inner=offsets(11),outer=offsets(21)
 for(let y=16;y<bh-15;y+=2)for(let x=16;x<bw-15;x+=2){
 let p=[x,y],i=x+y*bw;if(pockets.some(a=>D(a,p)<34)||D(p,[bw/2,bh/2])<22||marks.some(m=>D(p,m)<20))continue
 let v=gray[i],dark=v<141,sg=dark?1:-1,n=0,s=0
 for(let k=0;k<24;k++){let a=gray[i+inner[k]],b=gray[i+outer[k]],delta=sg*(b-a);if(delta>(dark?36:18)&&Math.abs(a-v)<65){n++;s+=Math.min(delta,95)}}
 if(n>=(dark?16:18))list.push({p,n,s:n+s/180,dark})
 }
 for(let c of list){let [x,y]=proj(c.p),j=4*(Math.round(x)+Math.round(y)*w);if(data[j]>data[j+1]*1.9&&data[j]>data[j+2]*1.7&&data[j]>110)c.dark=null}
 return list.sort((a,b)=>b.s-a.s).reduce((l,c)=>{if(!l.some(a=>D(a.p,c.p)<31)&&!(Math.abs(playerPoint(c.p)[1]-baseY)<23&&!c.dark))l.push(c);return l},[])
}

// Estimate a pale playing field when the printed red markings aren't visible.
function fieldOutline(data,w,h){
 const n=w*h,mask=new Uint8Array(n),queue=new Int32Array(n)
 for(let i=0;i<n;i++){
  const j=i*4,r=data[j],g=data[j+1],b=data[j+2]
  mask[i]=r>118&&g>90&&r>=g-8&&g>=b-8&&r-b>=12&&r-g<85
 }
 let best=null,size=n*.09
 for(let i=0;i<n;i++){
  if(!mask[i])continue
  let count=1
  mask[i]=0;queue[0]=i
  const pts=[],min=[Infinity,Infinity,Infinity,Infinity]
  for(let k=0;k<count;k++){
   const j=queue[k],x=j%w,y=Math.floor(j/w)
   const diag=[x+y,y-x,-x-y,x-y]
   for(let t=0;t<4;t++)if(diag[t]<min[t]){min[t]=diag[t];pts[t]=[x,y]}
   for(const z of [x?j-1:-1,x<w-1?j+1:-1,j-w,j+w])if(mask[z]){mask[z]=0;queue[count++]=z}
  }
  if(count>size&&count<n*.93){best=pts;size=count}
 }
 return best
}
function outerBoard(data,w,h,frame){
 let inner=locate(data,w,h)
 const plausible=pts=>pts?.length===4&&pts.every(([x,y],i)=>{
  const [u,v]=pts[(i+1)%4],[a,b]=pts[(i+2)%4]
  return x>=-.12*w&&x<=1.12*w&&y>=-.12*h&&y<=1.12*h&&
    (u-x)*(b-v)-(v-y)*(a-u)>.045*w*h
 })
 if(!plausible(inner))inner=fieldOutline(data,w,h)
 if(!plausible(inner))return null
 const project=map4(square,inner)
 const point=(side,t,d)=>project([[-d,t*bh],[bw+d,t*bh],[t*bw,-d],[t*bw,bh+d]][side])
 function contrast(a,b){
  if([a,b].some(([x,y])=>!(x>=0&&x<w&&y>=0&&y<h)))return 0
  const at=([x,y])=>4*(Math.floor(y)*w+Math.floor(x))
  const i=at(a),j=at(b)
  return Math.max(...[0,1,2].map(k=>Math.abs(data[i+k]-data[j+k])))
 }
 // Find a consistent colour transition across each rail, ignoring local clutter.
 function rail(side){
  let best=frame,score=0
  for(let d=Math.max(14,frame*.48);d<=Math.max(95,frame*1.5);d+=2){
   let strength=0,hits=0
   for(let i=0;i<21;i++){
    const t=.08+i*.042
    const delta=contrast(point(side,t,d-4),point(side,t,d+4))
    if(delta>=14){hits++;strength+=Math.min(70,delta)}
   }
   strength/=1+Math.abs(frame-d)/95
   if(hits>=8&&strength>score){best=d;score=strength}
  }
  return best
 }
 const [l,r,t,b]=[0,1,2,3].map(rail)
 const outer=[[-l,-t],[bw+r,-t],[bw+r,bh+b],[-l,bh+b]].map(project)
 return outer.every(p=>p.every(Number.isFinite))?outer:null
}
