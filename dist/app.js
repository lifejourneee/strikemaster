// Share the projected disc geometry between the board, still exports and playback.
function drawPiece(c,p,dark,r=15.9){
 if(r<.2)return
 const [x,y]=proj(p),size=D([x,y],proj([p[0]+r,p[1]]))
 if(!Number.isFinite(size)||size<=0)return
 const [light,face,edge,rim]=dark?['#595c60','#393b40','#292b30','#15171b']
       :['#ffe780','#ffbf12','#d68804','#744009']
 c.save()
 c.beginPath()
 for(let i=0;i<48;i++){
  const a=i*Math.PI/24
  c.lineTo(...proj([p[0]+r*Math.cos(a),p[1]+r*Math.sin(a)]))
 }
 c.closePath()
 const g=c.createRadialGradient(x-size*.32,y-size*.38,0,x,y,size)
 g.addColorStop(0,light);g.addColorStop(.72,face);g.addColorStop(1,edge)
 c.fillStyle=g
 c.shadowColor='#160e064d';c.shadowOffsetY=size*.14;c.shadowBlur=size*.22
 c.fill()
 c.shadowColor='transparent';c.lineWidth=Math.max(.6,size*.085);c.strokeStyle=rim;c.stroke()
 if(!dark&&size>1.5){
  // Project the spiral with the coin so both follow the board perspective.
  c.lineCap='round'
  c.lineJoin='round'
  c.beginPath()
  for(let i=0;i<=72;i++){
   const t=i/72,a=3.6*Math.PI*t-.8,rho=r*(.035+.69*t)
   c.lineTo(...proj([p[0]+rho*Math.cos(a),p[1]+rho*Math.sin(a)]))
  }
  c.strokeStyle='#ffed94'
  c.lineWidth=size*.235
  c.stroke()
  c.strokeStyle='#854408'
  c.lineWidth=size*.15
  c.stroke()
 }
 c.restore()
}
// Draw the starting disc in photo coordinates, including the two grip chevrons.
function drawStriker(c,p){
 c.save()
 c.setLineDash([])
 const radius=D(proj(p),proj([p[0]+20.5,p[1]]))
 c.beginPath()
 for(let i=0;i<48;i++){
  const a=i*Math.PI/24
  c.lineTo(...proj(plus(p,[Math.cos(a),Math.sin(a)],20.5)))
 }
 c.closePath()
 c.fillStyle=yellow
 c.fill()
 c.lineWidth=Math.max(1,radius*.24);c.strokeStyle='#fff9db';c.stroke()
 c.lineWidth=Math.max(.8,radius*.14);c.strokeStyle='#102720';c.stroke()
 c.lineCap=c.lineJoin='round'
 c.beginPath()
 for(const sign of [-1,1]){
  for(const [i,[a,b]] of [[6,-6],[12,0],[6,6]].entries()){
   const point=proj(plus(p,['left','right'].includes(stripe)?[b,sign*a]:[sign*a,b]))
   if(i)c.lineTo(...point);else c.moveTo(...point)
  }
 }
 c.stroke()
 c.restore()
}
function drawPieces(c,moving){
 for(const o of coins)if(o.p!==moving)drawPiece(c,o.p,o.dark)
}
// Detect exclusively from the camera pixels, without any drawn markings.
function detectPhoto(){
 const raw=document.createElement('canvas')
 raw.width=w;raw.height=h
 const source=raw.getContext('2d')
 source.drawImage(img,0,0,w,h)
 return detect(source.getImageData(0,0,w,h).data,w,h,proj)
}
// Distances are in board millimetres. Project each frame onto the original photo.
function shotPath(s){
 const t=s.trace, line=t?t.line:s.line
 const coin=t?t.coin?.p:s.p
 const pocket=t?t.end?.pocket:s.pi
 const end=pocket!=null?pockets[pocket]:t?.end?.p
 let distance=0
 const legs=[]
 for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i],length=D(a,b)
  if(length>0)legs.push({a,b,length,start:distance})
  distance+=length
 }
 const hit=Math.max(440,Math.min(3000,distance/0.63))
 const roll=coin?Math.max(390,Math.min(1700,D(coin,end)/0.46)):0
 return {line,legs,coin,end,pocket,hit,roll,distance,
  color:t&&!s.eligible?'#ff785f':mint,foul:t?.reason==='Striker enters pocket'}
}
function shotFrame(route,ms){
 const {line,legs,coin,end,hit,roll,distance}=route
 const travel=Math.min(1,ms/route.hit),d=distance*travel*(1.12-.12*travel)
 const leg=legs.find(l=>d<l.start+l.length)
 const striker=leg?plus(leg.a,sub(leg.b,leg.a),(d-leg.start)/leg.length):line.at(-1)
 const q=roll?Math.max(0,Math.min(1,(ms-hit)/roll)):0
 return {striker,marker:coin&&plus(coin,sub(end,coin),q*(1.45-.45*q)),after:ms-hit-roll}
}
let playingShot=null,boardShot=null
function stopShot(){
 if(!playingShot)return
 const {button,canvas,snapshot,id}=playingShot
 playingShot=null
 cancelAnimationFrame(id)
 canvas.getContext('2d').drawImage(snapshot,0,0)
 $('surface').classList.remove('playing')
 button.classList.remove('playing')
 button.textContent='Strike'
}
function playShot(canvas,button,s){
 if(playingShot){const same=playingShot.button===button;stopShot();if(same)return}
 if(!s||s.blocked||drag||(editing&&canvas===board))return
 const route=shotPath(s)
 if(!route.legs.length)return
 const snapshot=document.createElement('canvas'),base=document.createElement('canvas')
 for(const cv of [snapshot,base]){cv.width=w;cv.height=h}
 snapshot.getContext('2d').drawImage(canvas,0,0)
 const bg=base.getContext('2d'),c=canvas.getContext('2d'),u=Math.min(w,h)/750
 bg.drawImage(img,0,0,w,h)
 drawGuides(bg,s,u)
 function guide(points,col){
  bg.beginPath()
  for(const p of points)bg.lineTo(...proj(p))
  bg.strokeStyle='#102720';bg.lineWidth=5*u;bg.stroke()
  bg.strokeStyle=col;bg.lineWidth=3*u;bg.stroke()
 }
 bg.globalAlpha=.68
 guide(route.line,yellow)
 if(route.coin)guide([route.coin,route.end],route.color)
 bg.globalAlpha=1
 drawPieces(bg,route.coin)
 const moving=coins.find(o=>o.p===route.coin)
 function disk(p,r,fill,stroke){
  if(r<=0)return
  c.beginPath()
  for(let i=0;i<48;i++)c.lineTo(...proj(plus(p,[Math.cos(Math.PI*i/24),Math.sin(Math.PI*i/24)],r)))
  c.closePath()
  c.fillStyle=fill;c.fill()
  c.strokeStyle='#102720';c.lineWidth=6*u;c.stroke()
  c.strokeStyle=stroke;c.lineWidth=3*u;c.stroke()
 }
 const state=playingShot={canvas,button,snapshot}
 if(canvas===board)$('surface').classList.add('playing')
 button.classList.add('playing')
 button.textContent='Stop'
 function tick(time){
  if(playingShot!==state)return
  state.start??=time
  const ms=time-state.start
  const {striker,marker,after}=shotFrame(route,ms)
  if(after>740){stopShot();return}
  c.drawImage(base,0,0)
  const sink=Math.max(0,Math.min(1,1-after/190))
  disk(striker,20.5*(route.foul?sink:1),'#ffdb44ee','#fff5af')
  if(marker){
   const col=route.color
   const scale=route.pocket!=null?sink:1
   drawPiece(c,marker,moving?moving.dark:true,15.9*scale)
   if(scale>.1)disk(marker,17.5*scale,'transparent',col)
   if(ms>=route.hit&&ms<route.hit+180){
    c.globalAlpha=1-(ms-route.hit)/180
    disk(route.coin,17+(ms-route.hit)*.11,'transparent','#ffffff')
    c.globalAlpha=1
   }
   if(route.pocket!=null&&after>=0)disk(route.end,23,'transparent',col)
  }
  state.id=requestAnimationFrame(tick)
 }
 state.id=requestAnimationFrame(tick)
}
function setupPlayback(){
$('strike').onclick=()=>playShot(board,$('strike'),boardShot)
$('strikeFull').onclick=()=>playShot(full,$('strikeFull'),shots[current])
$('viewer').addEventListener('close',stopShot)
document.addEventListener('pointerdown',e=>{if(playingShot&&!playingShot.button.contains(e.target))stopShot()},true)
document.addEventListener('keydown',e=>{if(playingShot&&e.key==='Escape')stopShot()})
}
const $=id=>document.getElementById(id),board=$('board'),ctx=board.getContext('2d'),yellow='#ffdb44',mint='#42ffcb'
let manualCoins=false,frameWidth=60
function applySize(){
 const width=Math.round(Number($('widthCm').value||74)*10)
 const height=Math.round(Number($('heightCm').value||74)*10)
 $('dimensions').textContent=(width/10)+' × '+(height/10)+' cm'
 $('sizePanel').open=false
 const oldFrame=frameWidth
 frameWidth=Math.round(Number($('frameCm').value||6)*10)
 if(width===bw&&height===bh){
  if(proj&&oldFrame!==frameWidth){
   paint(ctx,boardShot)
   if(!$('collection').hidden)more()
  }
  return
 }
 const oldWidth=span,oldProj=proj
 setSize(width,height)
 if(!oldProj)return
 pending=drag=null
 if(fixed!==null)fixed=snap(fixed*span/oldWidth)
 if(manualCoins){
  proj=map4(square,corners);back=map4(corners,square)
  for(let coin of coins)coin.p=back(oldProj(coin.p))
  if(editing)correct();else recalc()
 }else{
  const resume=editing
  calibrate()
  if(resume&&proj)correct()
 }
}
$('sizeForm').onsubmit=e=>{e.preventDefault();applySize()}
$('defaults').onclick=()=>{$('sizeForm').reset();applySize()}
let img,w,h,proj,back,coins=[],corners=[],shots=[],mode=0,editing=false,version=0,loading=0
const heading=s=>(s.seq.length?['','Single','Double','Triple'][s.seq.length]+' rebound':'Direct shot')
const aim=s=>(Math.min(Math.abs(s.angle),180-Math.abs(s.angle))).toFixed(1)+'° '+(s.angle<0?'back':'forward')+' '+(Math.abs(s.angle)>90?'left':'right')
const pocketName=s=>['top left','top right','bottom right','bottom left'][s.pi]
let fixed=null
const slide=$('slide'),grip=$('grip')
let drag=null,frame=0,pending=null,gripPos=null
const snap=x=>x<leftEnd+19?leftEnd:x>rightEnd-19?rightEnd:Math.max(lo,Math.min(hi,Math.round(x)))
// Preview an available spot without changing automatic placement.
function editStrikerPosition(x){
 const preferred=snap(x??span/2)
 const free=pos=>!coins.some(o=>D(startPoint(pos),o.p)<37)
 if(free(preferred))return preferred
 const positions=[leftEnd,rightEnd]
 for(let pos=lo;pos<=hi;pos++)positions.push(pos)
 return positions.sort((a,b)=>Math.abs(a-preferred)-Math.abs(b-preferred)).find(free)
}
function syncSlider(x){
 const off=editing||!proj
 $('rail').hidden=off
 if(editing&&proj&&!drag)x=editStrikerPosition(x)
 grip.hidden=!proj||x==null
 gripPos=grip.hidden?null:x
 if(off&&grip.hidden)return
 let pos=x??Math.round(span/2),[a,b]=proj(startPoint(pos))
 grip.style.left=100*a/w+'%'
 grip.style.top=100*b/h+'%'
 if(off)return
 slide.max=steps;slide.value=pos===leftEnd?0:pos===rightEnd?steps:pos-lo+1
 let distance=(pos/10).toFixed(1)+' cm from your left'
 $('readout').textContent=distance
 slide.setAttribute('aria-valuetext',distance)
}
function preview(x){
 pending=x
 if(frame)return
 frame=requestAnimationFrame(()=>{
  frame=0
  if(pending===null)return
  let x=pending
  if(coins.some(o=>D(startPoint(x),o.p)<37)){
   $('hint').textContent='Blocked by a coin'
   syncSlider(fixed??shots[0]?.x)
   return
  }
  if(x===fixed)return
  fixed=x
  if(manual){refreshAnglePosition();return}
  clear();placement()
  shots=solve(coins,$('color').selectedIndex===0,x,focusCoin)
  paint(ctx,shots[0])
  $('title').textContent=shots.length?heading(shots[0]):'No clear route'
  $('msg').textContent=shots.length?aim(shots[0])+' · '+pocketName(shots[0])+' pocket':'Slide to another position.'
 })
}
function refreshAnglePosition(){
 closeGallery()
 restoreX=fixed
 placement()
 shots=solve(coins,$('color').selectedIndex===0,fixed,focusCoin)
 drawAim()
}
function finishSlide(){
 if(pending===null)return
 let x=pending
 if(!coins.some(o=>D(startPoint(x),o.p)<37))fixed=x
 if(manual){pending=null;refreshAnglePosition();return}
 recalc()
}
slide.oninput=()=>{let i=Number(slide.value);preview(i===0?leftEnd:i===steps?rightEnd:i+lo-1)}
slide.onchange=finishSlide
slide.onpointercancel=finishSlide
grip.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return

 e.preventDefault()
 grip.setPointerCapture(e.pointerId)
 const box=grip.getBoundingClientRect()
 drag={clientX:e.clientX,clientY:e.clientY,origin:stripe,originalX:fixed,id:e.pointerId,offset:e.clientX-box.left-box.width/2,dy:e.clientY-box.top-box.height/2}
}
function chooseSide(side){
 setStripe(side)
 document.querySelector('#stripes input[value="'+side+'"]').checked=true
 grip.querySelector('svg').style.transform=['left','right'].includes(side)?'rotate(90deg)':''
}
chooseSide(stripe)
window.addEventListener('pageshow',()=>chooseSide(stripe))
function nearestStripe(point){
 const currentSide=stripe
 let best=null
 for(const side of ['bottom','left','top','right']){
  setStripe(side)
  const [x,y]=playerPoint(point)
  const pos=snap(x)
  const distance=Math.hypot(x-pos,y-baseY)
  // Give the current stripe a small advantage near two adjacent end circles.
  const score=distance+(side===currentSide?0:10)
  if(distance<=55&&(!best||score<best.score))best={side,pos,score}
 }
 setStripe(currentSide)
 return best
}
function moveGrip(e){
 if(!drag||drag.id!==e.pointerId)return
 if(!drag.moved&&Math.hypot(e.clientX-drag.clientX,e.clientY-drag.clientY)<3)return
 drag.moved=true
 const box=board.getBoundingClientRect()
 const x=(e.clientX-drag.offset-box.left)*w/box.width
 const y=(e.clientY-drag.dy-box.top)*h/box.height
 const target=nearestStripe(back([x,y]))
 if(!target){
  pending=null
  $('aimGrip').hidden=true
  drag.free=true
  gripPos=null
  grip.style.left=Math.max(0,Math.min(100,100*x/w))+'%'
  grip.style.top=Math.max(0,Math.min(100,100*y/h))+'%'
  $('hint').textContent='Drop on a highlighted stripe'
  paint(ctx)
  return
 }
 const changed=target.side!==stripe||drag.free
 drag.free=false
 if(target.side!==stripe)chooseSide(target.side)
 if(coins.some(o=>D(startPoint(target.pos),o.p)<37)){
  $('aimGrip').hidden=true
  pending=null;drag.blocked=true
  syncSlider(target.pos)
  $('hint').textContent='Blocked by a coin'
  paint(ctx)
  return
 }
 if(editing){
  drag.blocked=false
  pending=target.pos
  syncSlider(target.pos)
  paint(ctx)
  return
 }
 if(changed||drag.blocked)fixed=null
 drag.blocked=false
 preview(target.pos)
}
grip.onpointermove=moveGrip
grip.onpointerup=grip.onlostpointercapture=grip.onpointercancel=e=>{
 if(!drag||drag.id!==e.pointerId)return
 if(e.type==='pointerup')moveGrip(e)
 const original=drag
 drag=null
 if(!original.moved)return
 if(editing){
  if(e.type==='pointerup'&&!original.free&&!original.blocked&&pending!==null){
   fixed=pending
  }else chooseSide(original.origin)
  pending=null
  previewCorrection()
  return
 }
 if(e.type!=='pointerup'||original.free||original.blocked){
  chooseSide(original.origin);fixed=original.originalX;if(manual)refreshAnglePosition();else recalc();return
 }
 if(stripe!==original.origin&&!manualCoins){
  const next=pending
  const detected=detectPhoto()
  if(detected.some(o=>D(startPoint(next),o.p)<37)){
   chooseSide(original.origin);fixed=original.originalX;if(manual)refreshAnglePosition();else recalc()
   $('msg').textContent='That position is occupied. Try another spot.'
   return
  }
  if(focusCoin)focusCoin=detected.find(o=>o.dark===focusCoin.dark&&D(o.p,focusCoin.p)<16)||null
  coins=detected
 }
 finishSlide()
}
$('stripes').onchange=e=>{
 const ratio=fixed===null?null:fixed/span
 chooseSide(e.target.value)
 pending=drag=null
 fixed=ratio===null?null:snap(ratio*span)
 if(!proj)return
 if(!manualCoins){
  coins=detectPhoto()
 }
 if(fixed!==null&&coins.some(o=>D(startPoint(fixed),o.p)<37))fixed=null
 if(focusCoin)focusCoin=coins.find(o=>o.dark===focusCoin.dark&&D(o.p,focusCoin.p)<16)||null
 if(manual&&fixed!==null){
  refreshAnglePosition();return
 }
 if(editing)correct()
 else recalc()
}
function placement(){
 targetHint()
 $('manual').disabled=editing||!proj
 syncSlider(fixed??shots[0]?.x)
 $('hint').textContent=!proj?'Select board area':fixed===null?'Drag the striker':(fixed/10).toFixed(1)+' cm from your left'
}
// Project both the starting position and rebound normals to the wooden edges.
function drawGuides(c,s,u,position=null){
 if(!guidesVisible)return
 const route=s?.trace||s
 const start=route?.line[0]??(position==null?null:startPoint(position))
 if(!start)return
 const size=Math.max(1.6,2.6*u)
 c.save()
 c.lineCap='butt'
 function normal([x,y],wall){
  const f=frameWidth
  const a=proj(wall<2?[-f,y]:[x,-f])
  const b=proj(wall<2?[bw+f,y]:[x,bh+f])
  const length=D(a,b)
  if(!Number.isFinite(length)||length<1)return
  // Fit whole dashes between the two projected outer edges.
  const count=Math.max(2,Math.round((length/size+3)/9))
  const unit=length/(9*count-3)
  c.setLineDash([6*unit,3*unit])
  c.beginPath()
  c.moveTo(...a)
  c.lineTo(...b)
  c.lineWidth=size*1.55
  c.strokeStyle='rgba(31,24,14,.32)'
  c.stroke()
  c.lineWidth=size
  c.strokeStyle='#fff'
  c.stroke()
 }
 normal(start,['left','right','top','bottom'].indexOf(stripe))
 route?.seq.forEach((wall,i)=>normal(route.line[i+1],wall))
 c.restore()
}
function paint(c,s){
 if(playingShot?.canvas===c.canvas)stopShot()
 if(c===ctx&&editing&&proj&&!drag&&!coinDrag)syncSlider(fixed??shots[0]?.x)
 if(c===ctx){boardShot=s;$('strike').disabled=!!s?.blocked||!(s?.line?.length>1||s?.trace?.line?.length>1)}
 c.canvas.width=w;c.canvas.height=h;c.drawImage(img,0,0,w,h)
 if(c===ctx){
  syncDragZones()
  $('showShots').disabled=!proj||!shots.length||!!coinDrag?.moved
  updateSolutionNav()
 }
 let u=Math.min(w,h)/750
 c.lineCap='round';c.lineJoin='round'
 function path(points,col,size,fill=false){
 c.beginPath();for(let p of points)c.lineTo(...p)
 c.lineWidth=(size+2.6)*u;c.strokeStyle='#09221fd9';c.stroke();c.lineWidth=size*u;c.strokeStyle=col;c.stroke();if(fill){c.fillStyle=col;c.fill()}}
 function ring(p,r,col){path(Array.from({length:49},(_,i)=>proj(plus(p,[Math.cos(i*Math.PI/24),Math.sin(i*Math.PI/24)],r))),col,2.8)}
 let boxes=[]
 function label(p,t,col,offset=-56){
 c.font='bold '+22*u+'px Arial';let l=c.measureText(t).width+20*u,x=Math.max(2,Math.min(w-l-2,p[0]-l/2)),y=Math.max(3,Math.min(h-38*u,p[1]+offset*u))
 for(let j=0;j<6&&boxes.some(([a,b,d])=>x<a+d&&x+l>a&&Math.abs(y-b)<39*u);j++)y=y>45*u?y-41*u:y+85*u
 boxes.push([x,y,l]);c.fillStyle='#102720';c.beginPath();c.roundRect(x,y,l,35*u,7*u);c.fill();c.fillStyle=col;c.fillText(t,x+10*u,y+25*u)}
 function arrow(a,b,col){
 path([a,b],col,3.5);let v=unit(a,b),m=plus(a,v,D(a,b)*.59),z=plus(m,v,-13*u),n=[v[1],-v[0]]
 path([plus(z,n,6*u),m,plus(z,n,-6*u),plus(z,n,6*u)],col,1.5,true)}
 if(!proj){if(area)drawArea(c);return}
 drawGuides(c,s,u,gripPos)
 if(c===ctx&&coinDrag?.moved){
  const {piece,next,valid}=coinDrag
  drawPieces(c,piece.p)
  if(next.every(Number.isFinite)){
   drawPiece(c,next,piece.dark)
   ring(next,20,valid?mint:'#ff785f')
  }
  return
 }
 drawPieces(c)
 if(focusCoin)ring(focusCoin.p,23,'#ffffff')
 if(drag&&c===ctx){
  const active=stripe
  for(const side of ['bottom','left','top','right']){
   setStripe(side)
   const col=side===active&&!drag.free?(drag.blocked?'#ff754f':mint):'#ffffffbd'
   path([proj(startPoint(lo)),proj(startPoint(hi))],col,3)
   for(const pos of [leftEnd,rightEnd])if(side!==active||pos!==fixed)ring(startPoint(pos),20.5,col)
  }
  setStripe(active)
  if(drag.free||drag.blocked)return
 }
 if(s?.trace){
  const t=s.trace,points=t.line.map(proj),red='#ff785f'
  const segment=(a,b,col)=>{if(D(a,b)>1)arrow(a,b,col)}
  for(let i=1;i<points.length;i++)segment(points[i-1],points[i],yellow)


  if(s.blocked){
   ring(t.coin.p,17,red)
   ring(t.line.at(-1),7,red)
  }else if(t.coin){
   const col=s.eligible?mint:red
   ring(t.coin.p,16,col)
   segment(proj(t.coin.p),proj(t.end.p),col)
   if(t.end.coin)ring(t.end.coin.p,16,red)
   if(t.end.pocket!=null)ring(pockets[t.end.pocket],22,col)
   c.setLineDash([5*u,6*u]);ring(t.line.at(-1),20.5,'white');c.setLineDash([])
  }else ring(t.line.at(-1),8,red)
  label(points[0],s.angle,yellow,stripe==='top'?48:-84)
  if(t.coin&&!s.blocked)label(proj(t.coin.p),'Cut '+t.cut.toFixed(1)+'°',s.eligible?mint:red,44)
  if(c!==ctx)drawStriker(c,t.line[0])
  t.angles.forEach((a,i)=>{ring(t.line[i+1],6,yellow);label(points[i+1],a.toFixed(1)+'°',yellow,t.seq[i]===2?35:-62)})
  return
 }
 if(!s){if(c!==ctx&&fixed!==null&&!editing)drawStriker(c,startPoint(fixed));path([...square,square[0]].map(proj),'white',2);return}
 let pts=s.line.map(proj)
 for(let i=1;i<pts.length;i++)arrow(pts[i-1],pts[i],yellow)
 arrow(proj(s.p),proj(s.pocket),mint);ring(s.p,16,mint);c.setLineDash([5*u,6*u]);ring(s.line.at(-1),20.5,'white');c.setLineDash([])
 label(pts[0],aim(s),yellow,stripe==='top'?48:-84);label(proj(s.p),'Cut '+s.cut.toFixed(1)+'°',mint,44)
 if(c!==ctx)drawStriker(c,s.line[0])
 s.angles.forEach((a,i)=>{ring(s.line[i+1],6,yellow);label(pts[i+1],a.toFixed(1)+'°',yellow,s.seq[i]===2?35:-62)})
}
function clear(){cancelPieceTap();if(manual)stopAim();closeGallery();board.classList.remove('zoomable');board.tabIndex=-1;board.removeAttribute('aria-label');$('result').innerHTML='';$('msg').textContent='';$('save').disabled=true}
function targetHint(){
 const own=$('color').selectedIndex===0?'black':'gold'
 $('targetHint').textContent=editing?(proj?(recolor?'Tap a coin to switch its colour.':focusCoin?'Tap the selected coin to clear it or choose another '+own+' coin.':'Tap a '+own+' coin to see its trajectory. Drag a coin or the striker to move it.'):'Drag the centre to move the frame or a corner to adjust it. Swipe elsewhere to scroll.'):focusCoin?'Target selected. Tap it again to clear or choose another '+own+' coin.':'Tap a '+own+' coin to target it. Drag any coin to move it.'
}
function chooseTarget(piece){
 if(!piece)return
 if(piece.dark!==($('color').selectedIndex===0)){
  $('targetHint').textContent=(piece.dark?'Black':'Gold')+' coins block your shot. Select a '+(piece.dark?'gold':'black')+' coin.'
  return
 }
 if(viewer.open)viewer.close()
 focusCoin=focusCoin===piece?null:piece
 if(editing)return previewCorrection()
 if(!manual)return recalc()
 closeGallery()
 shots=solve(coins,$('color').selectedIndex===0,fixed,focusCoin)
 drawAim()
 if(focusCoin&&closest)updateBearing(closest.angle)
}
function recalc(){
 if(focusCoin&&(!coins.includes(focusCoin)))focusCoin=null
 pending=null;drag=null
 clear();editing=false;$('edit').hidden=false;$('tools').hidden=true
 placement()
 const active=coins
 shots=solve(active,$('color').selectedIndex===0,fixed,focusCoin)
 let s=shots[0];syncSlider(fixed??s?.x);paint(ctx,s)
 $('status').textContent=active.length+' coin'+(active.length===1?'':'s')+' detected'
 if(!s){$('title').textContent='No clear route';$('msg').textContent=focusCoin?'No clear route to this coin. Move the striker or choose another target.':fixed!==null?'No route found here. Drag the striker to another position.':'Check your colour and correct any missed or extra coins.';return}
 board.classList.add('zoomable');board.tabIndex=0;board.setAttribute('aria-label','Open shot carousel');$('title').textContent=heading(s)
 $('save').disabled=false
 $('result').innerHTML='<p>Aim for the '+pocketName(s)+' pocket in the photo. Drag the yellow marker along this stripe or onto another one.</p><article>'+[['From your left',(s.x/10).toFixed(1)+' cm'],['Aim from baseline',aim(s)],['Cut angle',s.cut.toFixed(1)+'°'],...(s.seq.length?[['Cushions (photo)',s.seq.map(i=>names[i]).join(' → ')]]:[])].map(([k,v])=>'<div class=flexrow><span>'+k+'</span><b>'+v+'</b></div>').join('')+'</article>'

}
const viewer=$('viewer'),full=$('full'),scratch=document.createElement('canvas')
let current=0,observer
function describe(s){
 return stripe+' baseline · '+aim(s)+' · '+(s.x/10).toFixed(1)+' cm from your left · '+pocketName(s)+' pocket (photo)'
}
function saveShot(i){
 paint(scratch.getContext('2d'),shots[i])
 let link=document.createElement('a')
 link.download='StrikeMaster-'+(i+1)+'.png'
 link.href=scratch.toDataURL('image/png')
 link.click()
}
function viewShot(i){
 stopShot()
 if(!shots.length)return
 current=(i+shots.length)%shots.length
 let s=shots[current]
 $('counter').textContent=(current+1)+' / '+shots.length
 $('shotTitle').textContent=heading(s)
 $('caption').textContent=describe(s)
 $('previous').disabled=$('forward').disabled=shots.length<2
 paint(full.getContext('2d'),s)
 if(!viewer.open)viewer.showModal()
}
$('dismiss').onclick=()=>viewer.close()
$('storeImage').onclick=()=>saveShot(current)
$('previous').onclick=()=>viewShot(current-1)
$('forward').onclick=()=>viewShot(current+1)
viewer.onkeydown=e=>{
 if(['ArrowLeft','ArrowRight'].includes(e.key)){
  e.preventDefault()
  viewShot(current+(e.key==='ArrowLeft'?-1:1))
 }
}
let startTouch
full.ontouchstart=e=>startTouch=e.touches.length===1?e.touches[0]:null
full.ontouchend=e=>{
 if(!startTouch)return
 let t=e.changedTouches[0],dx=t.clientX-startTouch.clientX,dy=t.clientY-startTouch.clientY
 if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4)viewShot(current+(dx<0?1:-1))
 startTouch=null
}
board.onkeydown=e=>{if(manual)return;
 if(!editing&&(e.key==='Enter'||e.key===' ')){e.preventDefault();viewShot(0)}
}
function closeGallery(){
 version++
 observer?.disconnect()
 $('collection').hidden=true
 $('showShots').setAttribute('aria-expanded','false')
 $('gallery').replaceChildren()
}
$('showShots').onclick=()=>more()
$('hide').onclick=()=>{
 closeGallery()
 $('showShots').focus()
 $('placement').scrollIntoView({block:'center'})
}
function drawCard(cv){
   paint(scratch.getContext('2d'),shots[Number(cv.dataset.index)])
   let scale=Math.min(1,600/Math.max(w,h))
   cv.width=Math.round(w*scale);cv.height=Math.round(h*scale)
   cv.getContext('2d').drawImage(scratch,0,0,cv.width,cv.height)
}
const guideKey='strikemaster.whiteGuides'
let guidesVisible=true
try{guidesVisible=localStorage.getItem(guideKey)!=='off'}catch{}
function syncGuides(){
 $('guides').checked=$('guidesFull').checked=guidesVisible
 $('guideLegend').hidden=!guidesVisible
}
syncGuides()
$('guides').onchange=$('guidesFull').onchange=e=>{
 guidesVisible=e.target.checked
 syncGuides()
 try{localStorage.setItem(guideKey,guidesVisible?'on':'off')}catch{}
 stopShot()
 if(!img||!proj)return
 paint(ctx,boardShot)
 if(viewer.open)paint(full.getContext('2d'),shots[current])
 if(!$('collection').hidden){
  for(const cv of document.querySelectorAll('#gallery canvas[data-index]')){
   if(cv.width&&shots[Number(cv.dataset.index)])drawCard(cv)
  }
 }
}
function more(){
 if(!shots.length)return
 closeGallery()
 $('collection').hidden=false
 $('showShots').setAttribute('aria-expanded','true')
 $('count').textContent='All shots ('+shots.length+')'
 const token=version
 observer=new IntersectionObserver(entries=>{
  if(token!==version)return
  for(let entry of entries){
   let cv=entry.target
   if(!entry.isIntersecting){cv.width=0;cv.height=0;continue}
   drawCard(cv)
  }
 },{rootMargin:'400px'})
 let list=document.createDocumentFragment()
 shots.forEach((s,i)=>{
  let el=document.createElement('article')
  el.innerHTML='<button class="shot" aria-label="Open shot '+(i+1)+'"><canvas width="0" height="0"></canvas><span class="num">'+(i+1)+'</span><b>'+heading(s)+'</b><span class="info">'+describe(s)+'</span></button><button class="download">Save image ↓</button>'
  el.firstChild.onclick=()=>openShotOnBoard(shots[i])
  el.lastChild.onclick=()=>saveShot(i)
  let cv=el.querySelector('canvas')
  cv.dataset.index=i
  observer.observe(cv)
  list.append(el)
 })
 $('gallery').replaceChildren(list)
 $('collection').scrollIntoView({block:'start'})
}
let recolor=false
function setRecolor(value){
 recolor=value
 $('recolor').setAttribute('aria-pressed',String(value))
 $('recolor').classList.toggle('active',value)
 targetHint()
}
$('recolor').onclick=()=>setRecolor(!recolor)
function previewCorrection(){
 closeGallery()
 const side=$('color').selectedIndex===0
 const active=coins
 if(focusCoin&&(!active.includes(focusCoin)||focusCoin.dark!==side))focusCoin=null
 shots=solve(active,side,fixed,focusCoin,true)
 const best=shots[0]
 placement()
 paint(ctx,best)
 $('status').textContent=focusCoin?'Selected target':'Suggested target'
 $('title').textContent=best?heading(best):'No clear route'
 $('msg').textContent=best?aim(best)+' · '+pocketName(best)+' pocket':
  !active.some(o=>o.dark===side)?'Add a coin of your colour or switch sides.':
  focusCoin?'No clear path to this coin. Move the striker or select another coin.':'Move the striker or adjust the coins to open a path.'
}
function correct(){
 if(!editing||!proj)focusCoin=null
 pending=null;drag=null
 clear();editing=true;setRecolor(false)
 $('edit').hidden=true;$('tools').hidden=false;$('done').disabled=$('recolor').disabled=!proj
 if(proj){
  $('result').textContent='Choose Black or Gold and tap an empty spot to add a coin. Double-tap or double-click a coin to remove it.'
  previewCorrection()
  return
 }
 shots=[]
 placement()
 $('status').textContent='Adjust photo'
 $('title').textContent='Select board area'
 $('msg').textContent='Keep the pockets inside the outline and the wooden frame outside.'
 paint(ctx)
}
function calibrate(){
 proj=map4(square,corners);back=map4(corners,square)
 if(!Number.isFinite(proj([bw/2,bh/2])[0])||corners.some((a,i)=>{let b=corners[(i+1)%4],d=corners[(i+2)%4];return (b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0])<.025*w*h})){reset();return}
 manualCoins=false;coins=detectPhoto();recalc()
}
function reset(){proj=null;corners=[];beginArea()}
// Wait only on hits to existing pieces so a second tap can cancel the single action.
let pieceTap=null
function cancelPieceTap(){
 clearTimeout(pieceTap?.timer)
 pieceTap=null
}
document.addEventListener('pointerdown',e=>{
 if(pieceTap&&pieceTap.canvas!==(e.target.parentNode===$('dragZones')?board:e.target))cancelPieceTap()
},true)
function removePiece(piece){
 stopShot()
 if(viewer.open)viewer.close()
 manualCoins=true
 coins=coins.filter(o=>o!==piece)
 if(focusCoin===piece)focusCoin=null
 if(manual)refreshAnglePosition()
 else if(editing)previewCorrection()
 else recalc()
}
function pieceClick(canvas,e,single){
 const previous=pieceTap
 cancelPieceTap()
 if(!proj)return single()
 const point=pointAt(e,canvas)
 const piece=coinAt(point)
 if(!piece)return single()
 if(previous?.piece===piece&&previous.canvas===canvas&&previous.version===version){
  removePiece(piece)
  return
 }
 const tap=pieceTap={piece,canvas,version}
 tap.timer=setTimeout(()=>{
  if(pieceTap!==tap)return
  pieceTap=null
  if(version===tap.version&&coins.includes(piece))single(piece)
 },380)
}
full.onclick=e=>pieceClick(full,e,chooseTarget)
board.onclick=e=>{
 if(area)return
 if(skipCoinClick){skipCoinClick=false;return}
 if(manual)return
 pieceClick(board,e,piece=>{
  if(piece&&editing&&recolor){
   piece.dark=!piece.dark
   manualCoins=true
   setRecolor(false)
   previewCorrection()
  }else if(piece)chooseTarget(piece)
  else boardClick(e)
 })
}
function boardClick(e){
 if(manual||!proj)return
 if(!editing){viewShot(0);return}
 const p=pointAt(e)
 if(p.some((x,i)=>x<0||x>(i?bh:bw)))return
 if(recolor)return
 if(fixed!==null&&D(startPoint(fixed),p)<37)return
 if(coins.some(o=>D(o.p,p)<31.8))return
 manualCoins=true;coins.push({p,dark:mode===0});previewCorrection()}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=+b.dataset.mode;if(editing)setRecolor(false);document.querySelectorAll('[data-mode]').forEach(a=>a.classList.toggle('active',a===b))})
document.querySelector('[data-mode]').click()
$('edit').onclick=correct;$('done').onclick=recalc;$('reset').onclick=beginArea;$('color').onchange=()=>{cancelPieceTap();focusCoin=null;targetHint();if(manual){refreshAnglePosition()}else if(proj&&editing)previewCorrection();else if(proj)recalc()}
$('save').onclick=()=>{
 stopShot()
 let output=document.createElement('canvas')
 output.width=w;output.height=h
 const target=output.getContext('2d')
 target.drawImage(board,0,0)
 const pos=boardShot?.trace?.line[0]??boardShot?.line?.[0]??(gripPos!=null?startPoint(gripPos):null)
 if(pos)drawStriker(target,pos)
 let a=document.createElement('a');a.href=output.toDataURL('image/png');a.download='StrikeMaster.png';a.click()}
// Keep the source separate until the player accepts the crop.
const cropDialog=$('cropDialog'),cropView=$('cropView')
let cropSource=null,cropPoints,cropDrag=null
let turns=0,tilt=0,currentPhoto=null
$('realign').onclick=()=>{
 if(!currentPhoto)return
 openCrop(currentPhoto.original,true)
 turns=currentPhoto.turns
 cropPoints=currentPhoto.points.map(p=>p.slice())
 updateLevel(currentPhoto.tilt)
}
function photoRotation(){
 const angle=(turns*90+tilt)*Math.PI/180
 const cos=Math.abs(Math.cos(angle)),sin=Math.abs(Math.sin(angle))
 const {width:w,height:h}=cropSource
 return {angle,width:Math.ceil(w*cos+h*sin-1e-8),height:Math.ceil(w*sin+h*cos-1e-8)}
}
// Both the preview and the final crop sample the original, never a previous rotation.
function renderAligned(c,W,H,rect,points){
 const {angle,width,height}=photoRotation()
 const [x,y,rw,rh]=rect||[0,0,width,height]
 c.save()
 c.fillStyle='#081c18'
 c.fillRect(0,0,W,H)
 if(points){
  c.beginPath()
  points.forEach(([px,py],i)=>{
   const point=[(px*width-x)*W/rw,(py*height-y)*H/rh]
   if(i)c.lineTo(...point);else c.moveTo(...point)
  })
  c.closePath()
  c.clip()
 }
 c.scale(W/rw,H/rh)
 c.translate(width/2-x,height/2-y)
 c.rotate(angle)
 c.drawImage(cropSource,-cropSource.width/2,-cropSource.height/2)
 c.restore()
}
function updateLevel(value){
 if(!cropSource)return
 cropDrag=null
 tilt=Math.max(-45,Math.min(45,Math.round(value*10)/10))
 $('level').value=tilt
 $('levelValue').textContent=tilt.toFixed(1)+'°'
 drawCrop()
}
function turnPhoto(dir){
 const rotated=cropPoints.map(([x,y])=>dir>0?[1-y,x]:[y,1-x])
 cropPoints=rotated.map((_,i)=>rotated[(i+(dir>0?3:1))%4])
 turns=(turns+dir+4)%4
 updateLevel(tilt)
}
$('turnLeft').onclick=()=>turnPhoto(-1)
$('turnRight').onclick=()=>turnPhoto(1)
$('level').oninput=e=>updateLevel(Number(e.target.value))
$('tiltLeft').onclick=()=>updateLevel(tilt-.1)
$('tiltRight').onclick=()=>updateLevel(tilt+.1)
function autoSnip(){
 if(!cropSource)return
 const photo=cropSource,scale=Math.min(1,1000/Math.max(photo.width,photo.height))
 const raw=document.createElement('canvas')
 raw.width=Math.max(1,Math.round(photo.width*scale))
 raw.height=Math.max(1,Math.round(photo.height*scale))
 const c=raw.getContext('2d')
 c.drawImage(photo,0,0,raw.width,raw.height)
 const edges=outerBoard(c.getImageData(0,0,raw.width,raw.height).data,raw.width,raw.height,frameWidth)
 if(!edges){
  $('cropHint').textContent='Could not find the board. Drag the orange corners to crop the photo manually.'
  return
 }
 const {width,height,angle}=photoRotation(),co=Math.cos(angle),si=Math.sin(angle)
 const points=edges.map(([x,y])=>{
  const dx=(x/raw.width-.5)*photo.width,dy=(y/raw.height-.5)*photo.height
  return [.5+(dx*co-dy*si)/width,.5+(dx*si+dy*co)/height]
 })
 const center=[0,1].map(i=>points.reduce((sum,p)=>sum+p[i],0)/4)
 const expanded=points.map(p=>p.map((v,i)=>v+Math.sign(v-center[i])*.006))
 const next=expanded.map(p=>p.map(v=>Math.max(0,Math.min(1,v))))
 if(!validCrop(next)){
  $('cropHint').textContent='Could not find a usable board outline. Drag the orange corners to crop manually.'
  return
 }
 cropDrag=null
 cropPoints=next
 $('cropHint').textContent=expanded.some(p=>p.some(v=>v<0||v>1))?'The frame may reach the photo edge. Check the crop before continuing.':'Check the wooden border. Adjust the orange corners if needed, then tap Snip & continue.'
 drawCrop()
}
$('autoSnip').onclick=autoSnip
function resetCrop(){
 $('cropHint').textContent='Use Auto snip to find the wooden border, or drag the orange corners to crop manually.'
 turns=0
 cropPoints=[[0,0],[1,0],[1,1],[0,1]]
 updateLevel(0)
}
let editingPhoto=false
function openCrop(photo,existing=false){
 editingPhoto=existing
 stopShot()
 cancelPieceTap()
 cropSource=photo
 if(!cropDialog.open)cropDialog.showModal()
 resetCrop()
}
function selectedPixels(){
 const {width,height}=photoRotation()
 const xs=cropPoints.map(p=>p[0]*width),ys=cropPoints.map(p=>p[1]*height)
 const l=Math.max(0,Math.min(width-1,Math.floor(Math.min(...xs))))
 const t=Math.max(0,Math.min(height-1,Math.floor(Math.min(...ys))))
 const r=Math.min(width,Math.ceil(Math.max(...xs))),b=Math.min(height,Math.ceil(Math.max(...ys)))
 return [l,t,Math.max(1,r-l),Math.max(1,b-t)]
}
function cropCross(a,b,c){return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])}
function cropEdgesCross(a,b,c,d){
 return cropCross(a,b,c)*cropCross(a,b,d)<0&&cropCross(c,d,a)*cropCross(c,d,b)<0
}
function cropDistance(p,a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1],length=dx*dx+dy*dy
 const t=length?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/length)):0
 return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)
}
function cropContains(points,p,tolerance=0){
 let inside=false
 for(let i=0,j=points.length-1;i<points.length;j=i++){
  const a=points[j],b=points[i]
  if(cropDistance(p,a,b)<=tolerance)return true
  if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside
 }
 return inside
}
function validCrop(points){
 const area=points.reduce((sum,p,i)=>sum+p[0]*points[(i+1)%4][1]-p[1]*points[(i+1)%4][0],0)
 const touches=(a,b,c,d)=>cropEdgesCross(a,b,c,d)||
  [cropDistance(a,c,d),cropDistance(b,c,d),cropDistance(c,a,b),cropDistance(d,a,b)].some(d=>d<1e-8)
 return Math.abs(area)>.0001&&points.every((p,i)=>D(p,points[(i+1)%4])>.001)&&
  !touches(points[0],points[1],points[2],points[3])&&
  !touches(points[1],points[2],points[3],points[0])
}
// Where the photo sits inside the canvas, in CSS pixels. The margin keeps corner handles whole.
function cropFrame(){
 const {left,top,width,height}=cropView.getBoundingClientRect()
 const photo=photoRotation(),margin=16
 const scale=Math.max(0,Math.min((width-2*margin)/photo.width,(height-2*margin)/photo.height))
 const w=photo.width*scale,h=photo.height*scale,x=(width-w)/2,y=(height-h)/2
 return {left:left+x,top:top+y,x,y,width:w,height:h,viewWidth:width,viewHeight:height}
}
function drawCrop(){
 if(!cropSource)return
 const frame=cropFrame(),k=Math.min(2,window.devicePixelRatio||1)
 if(!frame.width||!frame.height)return
 cropView.width=Math.round(frame.viewWidth*k)
 cropView.height=Math.round(frame.viewHeight*k)
 const c=cropView.getContext('2d'),W=frame.width*k,H=frame.height*k
 const points=cropPoints.map(([x,y])=>[x*W,y*H])
 c.translate(frame.x*k,frame.y*k)
 renderAligned(c,W,H)
 c.beginPath();c.rect(0,0,W,H)
 points.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath()
 c.fillStyle='rgba(3,18,14,.68)';c.fill('evenodd')
 c.save()
 c.beginPath();points.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();c.clip()
 c.beginPath()
 const along=(a,b,f)=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]
 for(const f of [1/6,2/6,3/6,4/6,5/6]){
  c.moveTo(...along(points[0],points[1],f));c.lineTo(...along(points[3],points[2],f))
  c.moveTo(...along(points[0],points[3],f));c.lineTo(...along(points[1],points[2],f))
 }
 c.lineWidth=k;c.strokeStyle='#ffffff66';c.stroke()
 c.restore()
 c.beginPath();points.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath()
 c.lineWidth=3*k;c.strokeStyle='#42ffcb';c.stroke()
 for(const [x,y] of points){
  c.beginPath();c.arc(x,y,7*k,0,2*Math.PI)
  c.fillStyle='#ff8a00';c.fill();c.lineWidth=2*k;c.strokeStyle='#10392c';c.stroke()
 }
 const [,,width,height]=selectedPixels()
 $('cropSize').textContent=width+' × '+height+' px'
}
function cropPoint(e){
 const rect=cropFrame()
 return [(e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height]
}
function cropHit([x,y]){
 const {width,height}=cropFrame()
 const p=[x*width,y*height],points=cropPoints.map(([u,v])=>[u*width,v*height])
 const distances=points.map(q=>D(p,q)),nearest=Math.min(...distances)
 if(nearest<=21)return [distances.indexOf(nearest)]
 const edges=points.map((q,i)=>cropDistance(p,q,points[(i+1)%4])),edge=Math.min(...edges)
 if(edge<=12){const i=edges.indexOf(edge);return [i,(i+1)%4]}
 return cropContains(points,p)?[0,1,2,3]:null
}
cropView.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0||cropDrag)return
 const start=cropPoint(e),hit=cropHit(start)
 if(!hit)return
 cropView.setPointerCapture(e.pointerId)
 cropDrag={id:e.pointerId,start,hit,points:cropPoints.map(p=>p.slice())}
}
cropView.onpointermove=e=>{
 const point=cropPoint(e)
 if(!cropDrag){
  const hit=cropHit(point)
  if(!hit){cropView.style.cursor='default';return}
  cropView.style.cursor=hit.length===4?'move':'crosshair'
  return
 }
 if(cropDrag.id!==e.pointerId)return
 const {points,start,hit}=cropDrag
 const clamp=(v,min,max)=>Math.max(min,Math.min(v,max))
 const shift=[0,1].map(i=>{
  const values=hit.map(j=>points[j][i])
  return clamp(point[i]-start[i],-Math.min(...values),1-Math.max(...values))
 })
 const next=points.map((p,i)=>hit.includes(i)?plus(p,shift):p)
 if(validCrop(next))cropPoints=next
 drawCrop()
}
cropView.onpointerup=e=>{
 if(cropDrag?.id!==e.pointerId)return
 cropView.onpointermove(e);cropDrag=null
}
cropView.onpointercancel=cropView.onlostpointercapture=e=>{
 if(cropDrag?.id!==e.pointerId)return
 cropPoints=cropDrag.points;cropDrag=null;drawCrop()
}
new ResizeObserver(drawCrop).observe(cropView)
$('cropReset').onclick=resetCrop
function closeCrop(){
 cropSource=cropDrag=null
 cropDialog.close()
 cropView.width=cropView.height=1
}
$('cropCancel').onclick=closeCrop
cropDialog.oncancel=e=>{e.preventDefault();closeCrop()}
$('cropSkip').onclick=()=>commitPhoto(false)
$('cropApply').onclick=()=>commitPhoto(true)
// Transform the calibrated board between two crops of the same original photo.
function reframe(photo,next){
 const old=currentPhoto
 const delta=next.angle-old.angle,co=Math.cos(delta),si=Math.sin(delta)
 const points=(area?.points||corners).map(([x,y])=>{
  const dx=old.rect[0]+x*old.rect[2]/w-old.width/2
  const dy=old.rect[1]+y*old.rect[3]/h-old.height/2
  return [(next.width/2+co*dx-si*dy-next.rect[0])*photo.width/next.rect[2],
          (next.height/2+si*dx+co*dy-next.rect[1])*photo.height/next.rect[3]]
 })
 const steps=(next.turns-old.turns+4)%4
 const ordered=points.map((_,i)=>points[(i+4-steps)%4])
 const outline=next.points.map(([x,y])=>[(x*next.width-next.rect[0])*photo.width/next.rect[2],(y*next.height-next.rect[1])*photo.height/next.rect[3]])
 const clipped=ordered.some(p=>!cropContains(outline,p,1))||ordered.some((p,i)=>
  outline.some((q,j)=>cropEdgesCross(p,ordered[(i+1)%4],q,outline[(j+1)%4])))
 const partial=clipped&&proj
 if(partial){
  $('cropHint').textContent='This crop cuts into the playing surface. Widen the crop to keep your board and coins.'
  return false
 }
 closeCrop()
 currentPhoto=next
 if(!proj){
  usePhoto(photo,true)
  if(area&&!clipped&&fits(ordered)){
   area.points=ordered
   syncAreaSize()
   paint(ctx)
  }
  return true
 }
 const sides=['top','right','bottom','left']
 if(steps){
  const side=sides[(sides.indexOf(stripe)+steps)%4]
  for(const coin of coins){
   const [x,y]=coin.p
   coin.p=[null,[bh-y,x],[bw-x,bh-y],[y,bw-x]][steps]
  }
  if(steps%2&&bw!==bh){
   setSize(bh,bw)
   $('widthCm').value=bw/10;$('heightCm').value=bh/10
   $('dimensions').textContent=(bw/10)+' × '+(bh/10)+' cm'
  }
  chooseSide(side)
 }
 img=photo;w=photo.width;h=photo.height
 corners=ordered.map(([x,y])=>[Math.max(0,Math.min(w,x)),Math.max(0,Math.min(h,y))])
 proj=map4(square,corners);back=map4(corners,square)
 $('drop').textContent='Aligned photo'
 if(editing)previewCorrection()
 else if(manual){placeAimGrip(startPoint(fixed),direction(bearing));drawAim()}
 else recalc()
 return true
}
function commitPhoto(snip){
 if(!cropSource)return
 const source=photoRotation()
 const rect=snip?selectedPixels():[0,0,source.width,source.height]
 const [,,width,height]=rect
 const scale=Math.min(1,1000/Math.max(width,height))
 const photo=document.createElement('canvas')
 photo.width=Math.max(1,Math.round(width*scale))
 photo.height=Math.max(1,Math.round(height*scale))
 const points=snip?cropPoints.map(p=>p.slice()):[[0,0],[1,0],[1,1],[0,1]]
 renderAligned(photo.getContext('2d'),photo.width,photo.height,rect,snip?points:null)
 const next={...source,original:cropSource,turns,tilt,rect,points}
 if(editingPhoto)return reframe(photo,next)
 currentPhoto=next
 closeCrop()
 usePhoto(photo,true)
}
function usePhoto(pic,f){
 if(!f)currentPhoto={original:pic,turns:0,tilt:0,angle:0,width:pic.width,height:pic.height,rect:[0,0,pic.width,pic.height],points:[[0,0],[1,0],[1,1],[0,1]]}
 $('realign').disabled=false
 manualCoins=false
 if(area)closeArea()
 focusCoin=fixed=null;img=pic;let scale=Math.min(1,1000/Math.max(img.width,img.height));w=Math.round(img.width*scale);h=Math.round(img.height*scale);proj=null;coins=[];corners=[];paint(ctx);$('drop').textContent=f?'Your board · Choose your baseline':'Sample photo · Drop your board photo here'
 corners=locate(ctx.getImageData(0,0,w,h).data,w,h)||[];if(!f&&fits(corners))calibrate();else beginArea()}
function load(f){
 let n=++loading,pic=new Image(),url=f?URL.createObjectURL(f):'example.webp'
 pic.onload=()=>{if(f)URL.revokeObjectURL(url);if(n!==loading)return
 if(f)openCrop(pic);else usePhoto(pic,false)}
 pic.onerror=()=>{if(f)URL.revokeObjectURL(url);$('msg').textContent='Unable to read this photo. Try a JPEG, PNG or WebP.'};pic.src=url
}
// Keep native capture separate so gallery access is always available.
for(const [button,input] of [['upload','file'],['takePhoto','cameraPhoto']]){
 const picker=$(input)
 $(button).onclick=()=>picker.click()
 picker.onchange=()=>{
  const photo=picker.files[0]
  picker.value=''
  if(photo)load(photo)
 }
}
document.ondragover=e=>e.preventDefault();document.ondrop=e=>{e.preventDefault();if(e.dataTransfer.files[0])load(e.dataTransfer.files[0])}
let manual=false,bearing=90,aimFrame=0,focusCoin=null,closest=null,aimPointer=null,restoreX=null
const circleAngle=a=>(a%360+360)%360
function stopAim(){
 manual=false;aimPointer=null
 $('aimPanel').hidden=$('aimGrip').hidden=true
 $('manual').textContent='Aim manually'
 $('surface').classList.remove('aiming')
}
$('manual').onclick=()=>{
 if(manual){fixed=restoreX;stopAim();recalc();return}
 restoreX=fixed
 fixed=fixed??shots[0]?.x??snap(Math.round(span/2))
 clear();placement()
 manual=true
 $('surface').classList.add('aiming')
 $('manual').textContent='Back to suggested shots'
 $('aimPanel').hidden=false
 shots=solve(coins,$('color').selectedIndex===0,fixed,focusCoin)
 $('status').textContent='Live aim'
 $('result').innerHTML='<p>Aim past the front edge of your stripe before hitting a coin or cushion. A rebound can then bring the striker back. Drag the teal arrow or tap the photo to aim. Use the white dashed line through the striker to line it up with the wooden frame. Other dashed lines mark the rebound points. Tap a gold mark on the slider or select an angle below it. Tap a coin of your colour to lock the target. Tap it again to unlock.</p><p>From your seat, 0° points right, 90° forward, 180° left and 270° back. Nearest shot aligns to the closest calculated angle for this position.</p><p>Ideal rebounds only. The trace stops after three striker rebounds or the first obstacle on the coin path.</p>'
 updateBearing(shots[0]?.angle??90,true)
}
// Show a gallery shot on the live board with the striker and angle it was solved for.
function openShotOnBoard(shot,scroll=true){
 if(!shot)return
 stopShot()
 const previous=manual?restoreX:fixed
 fixed=shot.x
 if(manual)refreshAnglePosition()
 else $('manual').onclick()
 restoreX=previous
 updateBearing(shot.angle,true)
 if(scroll)board.scrollIntoView({block:'center',behavior:'smooth'})
}
// Step through every solution for the current coins, whatever the striker position.
let solutionCache={key:'',list:[]}
function allSolutions(){
 const side=$('color').selectedIndex===0
 const key=[stripe,bw,bh,side,focusCoin?.p.join(),...coins.map(o=>o.p.join()+o.dark)].join('|')
 if(solutionCache.key!==key)solutionCache={key,list:solve(coins,side,null,focusCoin)}
 return solutionCache.list
}
function solutionIndex(list){
 const at=manual?{x:fixed,angle:bearing}:boardShot?.line?boardShot:null
 if(at?.x==null)return -1
 let index=-1,gap=.05
 list.forEach((s,i)=>{
  const diff=Math.abs(circleAngle(s.angle-at.angle+180)-180)
  if(s.x===at.x&&diff<gap){index=i;gap=diff}
 })
 return index
}
function updateSolutionNav(){
 const nav=$('solutionNav')
 nav.hidden=!proj||editing||!!area
 if(nav.hidden)return
 const list=allSolutions(),i=solutionIndex(list)
 $('prevSolution').disabled=i<0?!list.length:i<1
 $('nextSolution').disabled=i<0?!list.length:i>=list.length-1
 $('solutionCount').textContent=!list.length?'No solution':i<0?list.length+' solutions':(i+1)+' / '+list.length
}
function stepSolution(dir){
 const list=allSolutions(),i=solutionIndex(list)
 openShotOnBoard(list[i<0?(dir>0?0:list.length-1):i+dir],false)
}
$('prevSolution').onclick=()=>stepSolution(-1)
$('nextSolution').onclick=()=>stepSolution(1)
function updateBearing(a,now=false){
 bearing=a===360?360:circleAngle(a)
 if(now){drawAim();return}
 if(!aimFrame)aimFrame=requestAnimationFrame(()=>{aimFrame=0;if(manual)drawAim()})
}
let markedShots,markedTarget,ordered=[],highlighted
function renderTicks(){
 if(markedShots!==shots||markedTarget!==focusCoin){
  markedShots=shots;markedTarget=focusCoin;highlighted=null
  ordered=shots.filter(s=>!focusCoin||s.p===focusCoin.p)
   .map(s=>({s,a:circleAngle(s.angle)})).sort((a,b)=>a.a-b.a)

  const list=$('angleCount')
  const summary=ordered.length?ordered.length+(ordered.length===1?' shot':' shots')+' · Select angle':'No shots here'
  list.replaceChildren(new Option(summary,''))
  list.disabled=!ordered.length
  for(const item of ordered){
   const title=item.a.toFixed(1)+'° · '+heading(item.s)+' · '+pocketName(item.s)
   item.index=list.length
   list.add(new Option(item.index+'/'+ordered.length+' · '+title,String(item.a)))
  }
  $('shotSummary').textContent=ordered.length?ordered.length+' shot angle'+(ordered.length===1?'':'s')+' · Tap a tick to aim':focusCoin?'No route for this coin. Tap it to unlock.':'No shots here. Slide the striker or check your colour.'
  list.onchange=()=>{if(list.value!=='')updateBearing(Number(list.value),true)}
  $('prevAngle').disabled=$('nextAngle').disabled=!ordered.length
 }
 const selected=ordered.find(o=>o.s===closest&&Math.abs(circleAngle(o.a-bearing+180)-180)<0.05)
 $('angleCount').selectedIndex=selected?.index??0
 highlighted=selected
 drawScale()
}
function drawScale(){
 const cv=$('shotTicks'),width=cv.clientWidth
 if(!width)return
 const scale=Math.min(3,window.devicePixelRatio||1)
 cv.width=Math.round(width*scale);cv.height=Math.round(58*scale)
 const pen=cv.getContext('2d')
 pen.scale(scale,scale)
 const at=a=>10+(width-20)*a/360
 function line(x,y,endX,endY,color,size){
  pen.beginPath();pen.moveTo(x,y);pen.lineTo(endX,endY)
  pen.strokeStyle=color;pen.lineWidth=size;pen.lineCap='round';pen.stroke()
 }
 function dotAt(x,y,r,color){
  pen.beginPath();pen.arc(x,y,r,0,2*Math.PI);pen.fillStyle=color;pen.fill()
 }
 line(10,36,width-10,36,'#50baff',6)
 function mark(item){
  const x=at(item.a),color=item===highlighted?'#ffffff':'#ffdb44'
  line(x,12,x,45,'#112b26',5)
  line(x,12,x,45,color,3)
  dotAt(x,12,6,'#112b26');dotAt(x,12,4.6,color)
 }
 for(const item of ordered)if(item!==highlighted)mark(item)
 if(highlighted)mark(highlighted)
 dotAt(at(bearing),36,10,'#0d3f65')
 dotAt(at(bearing),36,8,'white')
 dotAt(at(bearing),36,4,'#167fc8')
}
new ResizeObserver(()=>{if(manual)drawScale()}).observe($('shotTicks'))
function stepAngle(dir){
 if(!ordered.length)return
 let item
 if(highlighted)item=ordered[(ordered.indexOf(highlighted)+dir+ordered.length)%ordered.length]
 else if(dir===1)item=ordered.find(o=>o.a>bearing)||ordered[0]
 else item=ordered.slice().reverse().find(o=>o.a<bearing)||ordered.at(-1)
 updateBearing(item.a,true)
}
$('prevAngle').onclick=()=>stepAngle(-1)
$('nextAngle').onclick=()=>stepAngle(1)
$('tickTrack').onclick=e=>{
 if(e.target.closest('button')||!ordered.length)return
 const box=$('shotTicks').getBoundingClientRect()
 const angle=360*(e.clientX-box.left-10)/(box.width-20)
 const pick=ordered.reduce((a,b)=>Math.abs(b.a-angle)<Math.abs(a.a-angle)?b:a)
 updateBearing(pick.a,true)
}
// Use screen pixels so photo perspective and board size don't move the handle away.
function placeAimGrip(origin,vector){
 const handle=$('aimGrip')
 const {width,height}=board.getBoundingClientRect()
 const [x,y]=proj(origin),[u,v]=proj(plus(origin,vector,10))
 const dx=(u-x)*width/w,dy=(v-y)*height/h
 const length=Math.hypot(dx,dy)
 if(!length||drag?.free||drag?.blocked){handle.hidden=true;return}
 const distance=36
 handle.style.setProperty('--aim-direction',Math.atan2(dy,dx)+'rad')
 handle.style.left=(x*width/w+distance*dx/length)+'px'
 handle.style.top=(y*height/h+distance*dy/length)+'px'
 handle.hidden=false
}
new ResizeObserver(()=>{
 if(manual&&fixed!=null)placeAimGrip(startPoint(fixed),direction(bearing))
}).observe(board)
function drawAim(){
 targetHint()
 const items=coins,side=$('color').selectedIndex===0
 const t=traceAim(fixed,bearing,items)
 const angle=bearing.toFixed(1)+'°'
 $('degrees').value=bearing
 $('bearing').textContent=angle
 let best=Infinity,delta=0
 closest=null
 for(const s of shots){
  if(focusCoin&&s.p!==focusCoin.p)continue
  const diff=circleAngle(s.angle-bearing+180)-180
  if(Math.abs(diff)<best){best=Math.abs(diff);delta=diff;closest=s}
 }
 renderTicks()
 const eligible=t.coin&&t.coin.dark===side&&(!focusCoin||focusCoin===t.coin)
 let status=t.reason
 if(t.coin){
  if(!eligible)status=t.coin.dark!==side?'Blocked by an opposing coin':'Another coin blocks your target'
  else if(t.end.coin)status='Coin path blocked'
  else if(t.end.pocket!=null)status='Pocket possible · '+pocketName({pi:t.end.pocket})
  else status='Coin hits cushion'
 }
 $('live').textContent=status
 $('title').textContent=status
 $('msg').textContent=(focusCoin?'Target locked. ':'')+(closest?(best<0.05?'Aligned at '+angle:'Turn '+best.toFixed(1)+'° '+(delta>0?'anticlockwise':'clockwise')+' to '+circleAngle(closest.angle).toFixed(1)+'°'):'No matching route. Try another position.')
 $('align').disabled=!closest
 $('save').disabled=false
 placeAimGrip(t.line[0],t.v)
 paint(ctx,{trace:t,angle,eligible,blocked:!!t.coin&&!eligible})
}
$('degrees').oninput=e=>updateBearing(Number(e.target.value))
// One 0.1° step per press; holding repeats it, one step per tick, until release.
for(const [id,step] of [['minus',-.1],['plus',.1]]){
 const button=$(id)
 let timer=0
 const stop=()=>{clearTimeout(timer);timer=0}
 const tick=delay=>{
  if(!manual)return stop()
  updateBearing(bearing+step)
  timer=setTimeout(tick,delay,60)
 }
 button.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  stop();button.setPointerCapture(e.pointerId);tick(350)
 }
 button.onpointerup=button.onpointercancel=button.onlostpointercapture=button.onblur=stop
 // Pointer presses already stepped; this handles keyboard activation only.
 button.onclick=e=>{if(!e.detail)updateBearing(bearing+step)}
 button.oncontextmenu=e=>e.preventDefault()
}
$('align').onclick=()=>{if(closest)updateBearing(closest.angle)}
// Down arrow while part of the board card is still below the screen.
const card=document.querySelector('figure'),cue=$('scrollCue')
function updateScrollCue(){
 const r=card.getBoundingClientRect()
 cue.hidden=r.bottom<=innerHeight+8
 cue.style.left=r.left+r.width/2+'px'
}
addEventListener('scroll',updateScrollCue,{passive:true})
addEventListener('resize',updateScrollCue)
new ResizeObserver(updateScrollCue).observe(card)
new ResizeObserver(updateScrollCue).observe(document.body)
cue.onclick=()=>scrollBy({top:Math.min(card.getBoundingClientRect().bottom-innerHeight,innerHeight*.8),behavior:'smooth'})
function pointAt(e,canvas=board){
 const r=canvas.getBoundingClientRect()
 return back([(e.clientX-r.left)*w/r.width,(e.clientY-r.top)*h/r.height])
}
function steer(e){
 const [x,y]=playerPoint(pointAt(e))
 if(Math.hypot(baseY-y,x-fixed)>8)updateBearing(Math.atan2(baseY-y,x-fixed)/rad)
}
// Keep the original position until release, so cancellation never edits the board.
let coinDrag=null,skipCoinClick=false
function coinAt(point){
 return coins.filter(o=>D(point,o.p)<=22)
  .sort((a,b)=>D(point,a.p)-D(point,b.p))[0]
}
function moveCoin(e){
 const d=coinDrag
 if(!d||d.id!==e.pointerId)return
 if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<4)return
 if(!d.moved){
  cancelPieceTap()
  d.moved=true
  board.style.cursor='grabbing'
 }
 const p=plus(pointAt(e),d.offset)
 d.next=p.map((a,i)=>Math.max(15.9,Math.min((i?bh:bw)-15.9,a)))
 d.valid=d.next.every(Number.isFinite)&&!coins.some(o=>o!==d.piece&&D(o.p,d.next)<31.8)
  &&(fixed===null||D(startPoint(fixed),d.next)>=37)
 paint(ctx)
}
function finishCoin(e,cancelled=false){
 if(!coinDrag||coinDrag.id!==e.pointerId)return false
 if(!cancelled)moveCoin(e)
 const d=coinDrag
 coinDrag=null
 board.style.cursor=''
 if(!d.moved&&!cancelled){
  if(manual)pieceClick(board,e,piece=>piece&&chooseTarget(piece))
  return true
 }
 skipCoinClick=true
 if(!d.moved)return true
 if(!cancelled&&d.valid&&coins.includes(d.piece)){
  d.piece.p=d.next
  manualCoins=true
 }
 if(editing)previewCorrection()
 else if(manual)refreshAnglePosition()
 else recalc()
 if(!cancelled&&!d.valid)$('targetHint').textContent='That spot is occupied. The coin stayed in place.'
 return true
}
// Touch-action is decided before pointerdown. Only real drag targets own vertical gestures.
const zones=[]
function areaCenter(){
 return [0,1].map(i=>area.points.reduce((sum,p)=>sum+p[i]/4,0))
}
function syncDragZones(){
 if(coinDrag||drag||area?.gesture)return
 const points=area?[...area.points,areaCenter()]:proj?coins.map(o=>proj(o.p)):[]
 while(zones.length>points.length)zones.pop().remove()
 points.forEach(([x,y],i)=>{
  let zone=zones[i]
  if(!zone){
   zone=document.createElement('div')
   zone.onpointerdown=e=>board.onpointerdown(e)
   zone.onclick=e=>board.onclick(e)
   $('dragZones').append(zone)
   zones.push(zone)
  }
  const size=area?44:28
  zone.style.width=zone.style.height=size+'px'
  zone.style.left=100*x/w+'%'
  zone.style.top=100*y/h+'%'
 })
}
function openBoardTouch(e){
 return e.pointerType==='touch'&&e.target===board
}
board.onlostpointercapture=e=>area?areaEnd(e,true):finishCoin(e,true)
for(const handle of [board,$('aimGrip')]){
 handle.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||coinDrag||drag)return
  if(handle===board){
   if(area)return openBoardTouch(e)?undefined:areaDown(e)
   skipCoinClick=false
   if(proj&&!openBoardTouch(e)){
    const point=pointAt(e),piece=coinAt(point)
    if(piece){
     board.setPointerCapture(e.pointerId)
     coinDrag={piece,id:e.pointerId,x:e.clientX,y:e.clientY,offset:sub(piece.p,point)}
     return
    }
   }
  }
  if(!manual)return
  handle.setPointerCapture(e.pointerId)
  aimPointer={id:e.pointerId,x:e.clientX,y:e.clientY}
 }
 handle.onpointermove=e=>{
  if(area)return areaMove(e)
  if(coinDrag)return moveCoin(e)
  if(aimPointer?.id!==e.pointerId)return
  if(handle===board&&e.pointerType==='touch'&&!aimPointer.moved){
   const dx=Math.abs(e.clientX-aimPointer.x),dy=Math.abs(e.clientY-aimPointer.y)
   if(dx<8||dy>dx)return
  }
  if(Math.hypot(e.clientX-aimPointer.x,e.clientY-aimPointer.y)>3)aimPointer.moved=true
  if(aimPointer.moved){cancelPieceTap();steer(e)}
 }
 handle.onpointerup=e=>{
  if(area)return areaEnd(e)
  if(finishCoin(e))return
  if(aimPointer?.id!==e.pointerId)return
  if(handle!==board&&!aimPointer.moved){aimPointer=null;return}
  const tapped=!aimPointer.moved&&handle===board
  aimPointer=null
  if(tapped)pieceClick(board,e,piece=>piece?chooseTarget(piece):steer(e))
  else {cancelPieceTap();steer(e)}
 }
 handle.onpointercancel=e=>{if(area)return areaEnd(e,true);finishCoin(e,true);aimPointer=null}
}

// Coordinates stay in the original photo's canvas space until Apply.
let area=null
function centeredSquare(){
 const size=.82*Math.min(w,h),x=(w-size)/2,y=(h-size)/2
 return [[x,y],[x+size,y],[x+size,y+size],[x,y+size]]
}
function fits(points){
 return points.length===4&&points.every(([x,y],i)=>{
  const [u,v]=points[(i+1)%4],[a,b]=points[(i+2)%4]
  return x>=0&&x<=w&&y>=0&&y<=h&&
   (u-x)*(b-v)-(v-y)*(a-u)>.025*Math.min(w,h)**2
 })
}
function areaUI(on){
 $('areaTools').hidden=!on
 $('tools').hidden=on
 $('stripes').hidden=$('placement').hidden=$('sizePanel').hidden=on
 board.style.cursor=on?'move':''
}
function beginArea(){
 const saved=proj?{proj,back,corners,fixed,coins,manualCoins,focusCoin}:null
 area={saved,points:fits(corners)?corners:centeredSquare(),gesture:null}
 proj=null
 correct()
 areaUI(true)
 syncAreaSize()
 $('areaCancel').hidden=!saved
}
function closeArea(){
 area=null
 areaUI(false)
}
$('areaCancel').onclick=()=>{
 if(!area?.saved)return
 ;({proj,back,corners,fixed,coins,manualCoins,focusCoin}=area.saved)
 closeArea()
 correct()
}
$('areaReset').onclick=()=>{
 area.points=centeredSquare()
 syncAreaSize()
 area.gesture=null
 paint(ctx)
}
$('areaApply').onclick=()=>{
 if(!area||!fits(area.points))return
 const {saved,points}=area
 closeArea()
 corners=points
 proj=map4(square,corners)
 back=map4(corners,square)
 fixed=focusCoin=null
 if(saved&&points===saved.corners){
  ;({fixed,coins,manualCoins,focusCoin}=saved)
 }else if(saved?.manualCoins){
  // Keep manually corrected pieces anchored to the photograph.
  coins=saved.coins
   .map(o=>({...o,p:back(saved.proj(o.p))}))
   .filter(o=>o.p.every((x,i)=>x>=0&&x<=(i?bh:bw)))
  manualCoins=true
 }else{
  manualCoins=false
  coins=detectPhoto()
 }
 correct()
}
function areaBounds(){
 return [0,1].map(i=>{
  const xs=area.points.map(p=>p[i]),min=Math.min(...xs),max=Math.max(...xs)
  return {center:(min+max)/2,span:max-min}
 })
}
function syncAreaSize(){
 const [x,y]=areaBounds()
 $('areaSize').max=Math.floor(100*Math.max(x.span,y.span)*Math.min(w/x.span,h/y.span)/Math.min(w,h))
 $('areaSize').value=Math.round(100*Math.max(x.span,y.span)/Math.min(w,h))
}
$('areaSize').oninput=e=>{
 if(!area)return
 const bounds=areaBounds(),[x,y]=bounds
 const factor=Math.min(w/x.span,h/y.span,Number(e.target.value)*Math.min(w,h)/(100*Math.max(x.span,y.span)))
 const next=area.points.map(p=>p.map((v,i)=>{
  const {center,span}=bounds[i],half=span*factor/2,limit=i?h:w
  return Math.min(limit,Math.max(0,(v-center)*factor+Math.max(half,Math.min(limit-half,center))))
 }))
 if(fits(next))area.points=next
 syncAreaSize()
 paint(ctx)
}
function areaScale(){return w/(board.getBoundingClientRect().width||w)}
function drawArea(c){
 const pts=area.points,k=areaScale(),r=Math.min(9*k,Math.min(w,h)*.04)
 c.save()
 c.beginPath()
 c.rect(0,0,w,h)
 for(const [i,p] of pts.entries())i?c.lineTo(...p):c.moveTo(...p)
 c.closePath()
 c.fillStyle='rgba(5,25,21,.63)'
 c.fill('evenodd')
 c.beginPath()
 for(const p of pts)c.lineTo(...p)
 c.closePath()
 c.lineWidth=4*k;c.strokeStyle='#092d26';c.stroke()
 c.lineWidth=2*k;c.strokeStyle=mint;c.stroke()
 for(const [x,y] of pts){
  c.beginPath();c.arc(x,y,r,0,2*Math.PI)
  c.fillStyle='#fff';c.fill();c.lineWidth=2*k;c.strokeStyle='#104c40';c.stroke()
  c.beginPath();c.arc(x,y,r*.47,0,2*Math.PI);c.fillStyle='#00866b';c.fill()
 }
 const [cx,cy]=areaCenter()
 c.beginPath();c.arc(cx,cy,15*k,0,Math.PI*2)
 c.fillStyle='#103e35eb';c.fill();c.strokeStyle='white';c.lineWidth=1.5*k;c.stroke()
 c.beginPath()
 for(let i=0;i<4;i++){
  const a=i*Math.PI/2,dx=k*Math.cos(a),dy=k*Math.sin(a)
  c.moveTo(cx,cy);c.lineTo(cx+9*dx,cy+9*dy)
  c.moveTo(cx+6*dx-3*dy,cy+6*dy+3*dx);c.lineTo(cx+9*dx,cy+9*dy);c.lineTo(cx+6*dx+3*dy,cy+6*dy-3*dx)
 }
 c.stroke();c.restore()
}
function photoPoint(e){
 const box=board.getBoundingClientRect()
 return [(e.clientX-box.left)*w/box.width,(e.clientY-box.top)*h/box.height]
}
function handleAt(p){
 const distances=area.points.map(q=>D(p,q)),min=Math.min(...distances)
 return min<=22*areaScale()?distances.indexOf(min):-1
}
function areaDown(e){
 const start=photoPoint(e),index=handleAt(start)
 board.setPointerCapture(e.pointerId)
 area.gesture={id:e.pointerId,start,index,original:area.points}
 board.style.cursor=index<0?'grabbing':'crosshair'
}
function areaMove(e){
 const g=area.gesture
 if(!g&&e.pointerType==='touch')return
 if(!g){board.style.cursor=handleAt(photoPoint(e))<0?'move':'crosshair';return}
 if(g.id!==e.pointerId)return
 const delta=sub(photoPoint(e),g.start)
 const moving=g.index<0?g.original:[g.original[g.index]]
 const shift=delta.map((d,i)=>{
  const coords=moving.map(p=>p[i])
  return Math.min((i?h:w)-Math.max(...coords),Math.max(-Math.min(...coords),d))
 })
 const next=g.original.map((p,i)=>g.index<0||g.index===i?plus(p,shift):p)
 if(fits(next))area.points=next
 paint(ctx)
}
function areaEnd(e,cancel=false){
 if(!area?.gesture||area.gesture.id!==e.pointerId)return
 if(cancel)area.points=area.gesture.original
 else areaMove(e)
 area.gesture=null
 syncAreaSize()
 board.style.cursor='move'
 paint(ctx)
}

setupPlayback()
load()
