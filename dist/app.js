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
function drawPieces(c,moving){
 for(const o of coins)if(o!==tagged&&o.p!==moving)drawPiece(c,o.p,o.dark)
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
 button.textContent='Shoot'
}
function playShot(canvas,button,s){
 if(playingShot){const same=playingShot.button===button;stopShot();if(same)return}
 if(!s||s.blocked||drag||editing||marking)return
 const route=shotPath(s)
 if(!route.legs.length)return
 const snapshot=document.createElement('canvas'),base=document.createElement('canvas')
 for(const cv of [snapshot,base]){cv.width=w;cv.height=h}
 snapshot.getContext('2d').drawImage(canvas,0,0)
 const bg=base.getContext('2d'),c=canvas.getContext('2d'),u=Math.min(w,h)/750
 bg.drawImage(img,0,0,w,h)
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
$('shoot').onclick=()=>playShot(board,$('shoot'),boardShot)
$('shootFull').onclick=()=>playShot(full,$('shootFull'),shots[current])
$('viewer').addEventListener('close',stopShot)
document.addEventListener('pointerdown',e=>{if(playingShot&&!playingShot.button.contains(e.target))stopShot()},true)
document.addEventListener('keydown',e=>{if(playingShot&&e.key==='Escape')stopShot()})
}
const $=id=>document.getElementById(id),board=$('board'),ctx=board.getContext('2d'),yellow='#ffdb44',mint='#42ffcb'
let manualCoins=false
function applySize(){
 const width=Math.round(Number($('widthCm').value||74)*10)
 const height=Math.round(Number($('heightCm').value||74)*10)
 $('dimensions').textContent=(width/10)+' × '+(height/10)+' cm'
 $('sizePanel').open=false
 if(width===bw&&height===bh)return
 const oldWidth=span,oldProj=proj
 setSize(width,height)
 if(!oldProj)return
 pending=drag=null
 if(fixed!==null)fixed=snap(fixed*span/oldWidth)
 if(manualCoins||tagged){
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
let fixed=null, marking=false, tagged=null, resumeAim=null
const slide=$('slide'),grip=$('grip')
let drag=null,frame=0,pending=null
const snap=x=>x<leftEnd+19?leftEnd:x>rightEnd-19?rightEnd:Math.max(lo,Math.min(hi,Math.round(x)))
// Preview an available spot without changing automatic placement.
function editStrikerPosition(x){
 const preferred=snap(x??span/2)
 const free=pos=>!coins.some(o=>o!==tagged&&D(startPoint(pos),o.p)<37)
 if(free(preferred))return preferred
 const positions=[leftEnd,rightEnd]
 for(let pos=lo;pos<=hi;pos++)positions.push(pos)
 return positions.sort((a,b)=>Math.abs(a-preferred)-Math.abs(b-preferred)).find(free)
}
function syncSlider(x){
 const off=editing||marking||!proj
 $('rail').hidden=off
 if(editing&&proj&&!drag)x=editStrikerPosition(x)
 grip.hidden=marking||!proj||x==null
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
  if(coins.some(o=>o!==tagged&&D(startPoint(x),o.p)<37)){
   $('hint').textContent='Blocked by a coin'
   syncSlider(fixed??shots[0]?.x)
   return
  }
  if(x===fixed)return
  fixed=x
  if(manual){refreshAnglePosition();return}
  clear();placement()
  shots=solve(coins.filter(o=>o!==tagged),$('color').selectedIndex===0,x,focusCoin)
  paint(ctx,shots[0])
  $('title').textContent=shots.length?heading(shots[0]):'No clear route'
  $('msg').textContent=shots.length?aim(shots[0])+' · '+pocketName(shots[0])+' pocket':'Slide to another position.'
 })
}
function refreshAnglePosition(){
 restoreX=fixed
 placement()
 shots=solve(coins.filter(o=>o!==tagged),$('color').selectedIndex===0,fixed)
 drawAim()
}
function finishSlide(){
 if(pending===null)return
 let x=pending
 if(!coins.some(o=>o!==tagged&&D(startPoint(x),o.p)<37))fixed=x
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
  grip.style.left=Math.max(0,Math.min(100,100*x/w))+'%'
  grip.style.top=Math.max(0,Math.min(100,100*y/h))+'%'
  $('hint').textContent='Drop on a highlighted stripe'
  paint(ctx)
  return
 }
 const changed=target.side!==stripe||drag.free
 drag.free=false
 if(target.side!==stripe)chooseSide(target.side)
 if(coins.some(o=>o!==tagged&&D(startPoint(target.pos),o.p)<37)){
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
 if(stripe!==original.origin&&!manualCoins&&!tagged){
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
 if(!manualCoins&&!tagged){
  coins=detectPhoto()
 }
 if(fixed!==null&&coins.some(o=>o!==tagged&&D(startPoint(fixed),o.p)<37))fixed=null
 if(focusCoin)focusCoin=coins.find(o=>o.dark===focusCoin.dark&&D(o.p,focusCoin.p)<16)||null
 if(manual&&fixed!==null){
  refreshAnglePosition();return
 }
 if(marking){placement();paint(ctx)}
 else if(editing)correct()
 else recalc()
}
function placement(){
 targetHint()
 $('manual').disabled=editing||marking||!proj
 syncSlider(fixed??shots[0]?.x)
 $('mark').disabled=editing||!proj
 $('mark').textContent=marking?'Cancel':fixed===null?'Mark striker':'Move striker'
 $('mark').setAttribute('aria-pressed',String(marking))
 $('auto').hidden=marking||fixed===null||!proj
 $('hint').textContent=editing?(!proj?'Set the board corners':grip.hidden?'No clear striker position':fixed===null?'Striker · Auto':'Striker · Fixed'):marking?'Tap the yellow line or either end ring.':fixed===null?'Automatic placement':(fixed/10).toFixed(1)+' cm from your left · Fixed'
}
$('mark').onclick=()=>{
 if(marking){recalc();return}
 resumeAim=manual?{bearing}:null
 marking=true;clear();placement();paint(ctx)
 $('status').textContent='Striker position'
 $('title').textContent='Mark the centre'
 $('msg').textContent='Tap where the centre of your striker sits. The marker snaps to the baseline. All shots will start there.'
 $('edit').hidden=true
}
$('auto').onclick=()=>{fixed=null;if(editing)previewCorrection();else recalc()}
// Draw the cushion normal through each rebound in board coordinates.
function drawGuides(c,s,u){
 const {line,seq}=s.trace||s
 if(!seq.length)return
 const size=Math.max(1.4,2.2*u)
 c.save()
 c.lineCap='round'
 c.lineWidth=size
 c.strokeStyle='rgba(45,105,83,.88)'
 c.setLineDash([0.1,3.5*size])
 c.beginPath()
 seq.forEach((wall,i)=>{
  const [x,y]=line[i+1]
  const horizontal=wall<2
  c.moveTo(...proj(horizontal?[0,y]:[x,0]))
  c.lineTo(...proj(horizontal?[bw,y]:[x,bh]))
 })
 c.stroke()
 c.restore()
}
function paint(c,s){
 if(playingShot?.canvas===c.canvas)stopShot()
 if(c===ctx&&editing&&proj&&!drag&&!coinDrag)syncSlider(fixed??shots[0]?.x)
 if(c===ctx){boardShot=s;$('shoot').disabled=!!s?.blocked||!(s?.line?.length>1||s?.trace?.line?.length>1)}
 c.canvas.width=w;c.canvas.height=h;c.drawImage(img,0,0,w,h)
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
 if(!proj){for(let [i,p] of corners.entries())label(p,String(i+1),yellow,-18);return}
 if(s?.trace||s?.line?.length>1)drawGuides(c,s,u)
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
 if(focusCoin&&!marking)ring(focusCoin.p,23,'#ffffff')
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
 if(marking){
 path([proj(startPoint(lo)),proj(startPoint(hi))],yellow,4)
 for(let x of [leftEnd,rightEnd])ring(startPoint(x),20.5,yellow)
 if(fixed!==null)ring(startPoint(fixed),20.5,mint)
 return
 }
 if(s?.trace){
  const t=s.trace,points=t.line.map(proj),red='#ff785f'
  const segment=(a,b,col)=>{if(D(a,b)>1)arrow(a,b,col)}
  for(let i=1;i<points.length;i++)segment(points[i-1],points[i],yellow)
  if(c!==ctx)ring(t.line[0],20.5,yellow)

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
  t.angles.forEach((a,i)=>{ring(t.line[i+1],6,yellow);label(points[i+1],a.toFixed(1)+'°',yellow,t.seq[i]===2?35:-62)})
  return
 }
 if(!s){if(c!==ctx&&fixed!==null&&!editing)ring(startPoint(fixed),20.5,yellow);path([...square,square[0]].map(proj),'white',2);return}
 let pts=s.line.map(proj)
 for(let i=1;i<pts.length;i++)arrow(pts[i-1],pts[i],yellow)
 arrow(proj(s.p),proj(s.pocket),mint);if(c!==ctx)ring(s.line[0],20.5,yellow);ring(s.p,16,mint);c.setLineDash([5*u,6*u]);ring(s.line.at(-1),20.5,'white');c.setLineDash([])
 label(pts[0],aim(s),yellow,stripe==='top'?48:-84);label(proj(s.p),'Cut '+s.cut.toFixed(1)+'°',mint,44)
 s.angles.forEach((a,i)=>{ring(s.line[i+1],6,yellow);label(pts[i+1],a.toFixed(1)+'°',yellow,s.seq[i]===2?35:-62)})
}
function clear(){cancelPieceTap();if(manual)stopAim();version++;observer?.disconnect();$('collection').hidden=true;board.classList.remove('zoomable');board.tabIndex=-1;board.removeAttribute('aria-label');$('ask').hidden=true;$('gallery').replaceChildren();$('result').innerHTML='';$('msg').textContent='';$('save').disabled=true}
function targetHint(){
 const own=$('color').selectedIndex===0?'black':'gold'
 $('targetHint').textContent=editing?(proj?(recolor?'Tap a coin to switch its colour.':focusCoin?'Tap the selected coin to clear it or choose another '+own+' coin.':'Tap a '+own+' coin to see its trajectory. Drag a coin or the striker to move it.'):'Mark the four board corners to show the striker.'):marking?'Choose a striker position.':focusCoin?'Target selected. Tap it again to clear or choose another '+own+' coin.':'Tap a '+own+' coin to target it. Drag any coin to move it.'
}
function chooseTarget(piece){
 if(!piece||marking)return
 if(piece.dark!==($('color').selectedIndex===0)){
  $('targetHint').textContent=(piece.dark?'Black':'Gold')+' coins block your shot. Select a '+(piece.dark?'gold':'black')+' coin.'
  return
 }
 if(viewer.open)viewer.close()
 focusCoin=focusCoin===piece?null:piece
 if(editing)return previewCorrection()
 if(!manual)return recalc()
 drawAim()
 if(focusCoin&&closest)updateBearing(closest.angle)
}
function recalc(){
 if(focusCoin&&(!coins.includes(focusCoin)||focusCoin===tagged))focusCoin=null
 const previous=marking&&resumeAim
 resumeAim=null
 pending=null;drag=null
 clear();editing=false;$('edit').hidden=false;$('tools').hidden=true
 marking=false;placement()
 if(previous){
  $('manual').click()
  updateBearing(previous.bearing,true)
  return
 }
 const active=coins.filter(o=>o!==tagged)
 shots=solve(active,$('color').selectedIndex===0,fixed,focusCoin)
 let s=shots[0];syncSlider(fixed??s?.x);paint(ctx,s)
 $('status').textContent=active.length+' coin'+(active.length===1?'':'s')+' detected'
 if(!s){$('title').textContent='No clear route';$('msg').textContent=focusCoin?'No clear route to this coin. Move the striker or choose another target.':fixed!==null?'No route found here. Move the striker or choose Auto to search the baseline.':'Check your colour and correct any missed or extra coins.';return}
 board.classList.add('zoomable');board.tabIndex=0;board.setAttribute('aria-label','Open shot carousel');$('title').textContent=heading(s)
 $('save').disabled=false
 $('result').innerHTML='<p>Aim for the '+pocketName(s)+' pocket in the photo. Drag the yellow marker along this stripe or onto another one.</p><article>'+[['From your left',(s.x/10).toFixed(1)+' cm'],['Aim from baseline',aim(s)],['Cut angle',s.cut.toFixed(1)+'°'],...(s.seq.length?[['Cushions (photo)',s.seq.map(i=>names[i]).join(' → ')]]:[])].map(([k,v])=>'<div class=row><span>'+k+'</span><b>'+v+'</b></div>').join('')+'</article>'
 if(shots.length>1){$('ask').hidden=false;$('ask').innerHTML='<b>See '+(shots.length-1)+' more shot '+(shots.length===2?'image':'images')+'?</b><br><button id=yes class=primary>Show all shot cards</button>';$('yes').onclick=more}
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
 if(editing||marking||!shots.length)return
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
 if(!editing&&!marking&&(e.key==='Enter'||e.key===' ')){e.preventDefault();viewShot(0)}
}
function more(){
 $('collection').hidden=false
 $('ask').innerHTML='<button class="primary" id="jump">View all '+shots.length+' shots ↓</button>'
 $('jump').onclick=()=>$('collection').scrollIntoView()
 $('count').textContent='All shots ('+shots.length+')'
 $('hide').onclick=()=>{recalc();board.focus()}
 const token=version
 observer=new IntersectionObserver(entries=>{
  if(token!==version)return
  for(let entry of entries){
   let cv=entry.target
   if(!entry.isIntersecting){cv.width=0;cv.height=0;continue}
   paint(scratch.getContext('2d'),shots[Number(cv.dataset.index)])
   let scale=Math.min(1,600/Math.max(w,h))
   cv.width=Math.round(w*scale);cv.height=Math.round(h*scale)
   cv.getContext('2d').drawImage(scratch,0,0,cv.width,cv.height)
  }
 },{rootMargin:'400px'})
 let list=document.createDocumentFragment()
 shots.forEach((s,i)=>{
  let el=document.createElement('article')
  el.innerHTML='<button class="shot" aria-label="Open shot '+(i+1)+'"><canvas width="0" height="0"></canvas><span class="num">'+(i+1)+'</span><b>'+heading(s)+'</b><span class="info">'+describe(s)+'</span></button><button class="download">Save image ↓</button>'
  el.firstChild.onclick=()=>viewShot(i)
  el.lastChild.onclick=()=>saveShot(i)
  let cv=el.querySelector('canvas')
  cv.dataset.index=i
  observer.observe(cv)
  list.append(el)
 })
 $('gallery').replaceChildren(list)
 $('jump').onclick()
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
 const side=$('color').selectedIndex===0
 const active=coins.filter(o=>o!==tagged)
 if(focusCoin&&(!active.includes(focusCoin)||focusCoin.dark!==side))focusCoin=null
 shots=solve(active,side,fixed,focusCoin,true)
 const best=shots[0]
 placement()
 paint(ctx,best)
 $('status').textContent=focusCoin?'Selected target':'Auto target'
 $('title').textContent=best?heading(best):'No clear route'
 $('msg').textContent=best?aim(best)+' · '+pocketName(best)+' pocket':
  !active.some(o=>o.dark===side)?'Add a coin of your colour or switch sides.':
  focusCoin?'No clear path to this coin. Move the striker or select another coin.':'Move the striker or adjust the coins to open a path.'
}
function correct(){
 if(!editing||!proj)focusCoin=null
 pending=null;drag=null
 clear();marking=false;editing=true;setRecolor(false)
 $('edit').hidden=true;$('tools').hidden=false;$('done').disabled=$('recolor').disabled=!proj
 if(proj){
  $('result').textContent='Choose Black or Gold and tap an empty spot to add a coin. Double-tap or double-click a coin to remove it.'
  previewCorrection()
  return
 }
 shots=[]
 placement()
 $('status').textContent='Adjust photo'
 $('title').textContent='Mark the corners'
 $('msg').textContent='Tap the inner playing corners clockwise, starting at top left. Next point '+(corners.length+1)+' of 4.'
 paint(ctx)
}
function calibrate(){
 proj=map4(square,corners);back=map4(corners,square)
 if(!Number.isFinite(proj([bw/2,bh/2])[0])||corners.some((a,i)=>{let b=corners[(i+1)%4],d=corners[(i+2)%4];return (b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0])<.025*w*h})){reset();return}
 manualCoins=false;coins=detectPhoto();recalc()
}
function reset(){fixed=tagged=null;proj=null;corners=[];coins=[];correct()}
// Wait only on hits to existing pieces so a second tap can cancel the single action.
let pieceTap=null
function cancelPieceTap(){
 clearTimeout(pieceTap?.timer)
 pieceTap=null
}
document.addEventListener('pointerdown',e=>{
 if(pieceTap&&pieceTap.canvas!==e.target)cancelPieceTap()
},true)
function removePiece(piece){
 stopShot()
 if(viewer.open)viewer.close()
 manualCoins=true
 coins=coins.filter(o=>o!==piece)
 if(focusCoin===piece)focusCoin=null
 if(manual)refreshAnglePosition()
 else if(editing)previewCorrection()
 else if(marking)paint(ctx)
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
 if(skipCoinClick){skipCoinClick=false;return}
 if(manual)return
 pieceClick(board,e,piece=>{
  if(piece&&editing&&recolor){
   piece.dark=!piece.dark
   manualCoins=true
   setRecolor(false)
   previewCorrection()
  }else if(piece&&!marking)chooseTarget(piece)
  else boardClick(e)
 })
}
function boardClick(e){if(manual)return;if(!editing&&!marking){viewShot(0);return}let r=board.getBoundingClientRect(),p=[(e.clientX-r.left)*w/r.width,(e.clientY-r.top)*h/r.height];if(marking){
 let [x,y]=playerPoint(back(p))
 if(Math.abs(y-baseY)>45||x<leftEnd-24||x>rightEnd+24){$('hint').textContent='Tap closer to the highlighted baseline.';return}
 let next=snap(x)
 let spot=startPoint(next),at=tagged||coins.find(o=>D(o.p,spot)<16)
 if(coins.some(o=>o!==tagged&&o!==at&&D(o.p,spot)<37)){$('hint').textContent='Too close to a coin. Pick a clear spot.';return}
 if(!tagged&&at)tagged=at
 fixed=next;recalc()
 if(at&&D(at.p,spot)<16)$('msg').textContent+=' The piece at your mark is treated as the striker.'
 return
 }
 if(!proj){corners.push(p);if(corners.length===4)calibrate();else correct();return}
 p=back(p);if(p.some((x,i)=>x<0||x>(i?bh:bw)))return
 if(recolor)return
 if(fixed!==null&&D(startPoint(fixed),p)<37)return
 if(coins.some(o=>D(o.p,p)<31.8))return
 manualCoins=true;coins.push({p,dark:mode===0});previewCorrection()}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=+b.dataset.mode;if(editing)setRecolor(false);document.querySelectorAll('[data-mode]').forEach(a=>a.classList.toggle('active',a===b))})
document.querySelector('[data-mode]').click()
$('edit').onclick=correct;$('done').onclick=recalc;$('reset').onclick=reset;$('color').onchange=()=>{cancelPieceTap();focusCoin=null;targetHint();if(manual){refreshAnglePosition()}else if(proj&&editing)previewCorrection();else if(proj)recalc()}
$('save').onclick=()=>{
 stopShot()
 let output=document.createElement('canvas')
 output.width=w;output.height=h
 const target=output.getContext('2d')
 target.drawImage(board,0,0)
 const pos=fixed??shots[0]?.x
 if(pos!=null){
  target.beginPath()
  for(let i=0;i<=48;i++)target.lineTo(...proj(plus(startPoint(pos),[Math.cos(i*Math.PI/24),Math.sin(i*Math.PI/24)],20.5)))
  target.lineWidth=3*Math.min(w,h)/750;target.strokeStyle=yellow;target.stroke()
 }
 let a=document.createElement('a');a.href=output.toDataURL('image/png');a.download='StrikeMaster.png';a.click()}
function load(f){
 let n=++loading,pic=new Image(),url=f?URL.createObjectURL(f):'example.webp'
 pic.onload=()=>{if(f)URL.revokeObjectURL(url);if(n!==loading)return
 focusCoin=fixed=tagged=null;marking=false;img=pic;let scale=Math.min(1,1000/Math.max(img.width,img.height));w=Math.round(img.width*scale);h=Math.round(img.height*scale);proj=null;coins=[];corners=[];paint(ctx);$('drop').textContent=f?'Your board · Choose your baseline':'Sample photo · Drop your board photo here'
 corners=locate(ctx.getImageData(0,0,w,h).data,w,h)||[];if(corners.length)calibrate();else correct()}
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
 shots=solve(coins.filter(o=>o!==tagged),$('color').selectedIndex===0,fixed)
 $('status').textContent='Live aim'
 $('result').innerHTML='<p>Aim past the front edge of your stripe before hitting a coin or cushion. A rebound can then bring the striker back. Drag the teal arrow or tap the photo to aim. Each dotted green line crosses the board at 90° to the cushion through the rebound point. Tap a gold mark on the slider or select an angle below it. Tap a coin of your colour to lock the target. Tap it again to unlock.</p><p>From your seat, 0° points right, 90° forward, 180° left and 270° back. Nearest shot aligns to the closest calculated angle for this position.</p><p>Ideal rebounds only. The trace stops after three striker rebounds or the first obstacle on the coin path.</p>'
 updateBearing(shots[0]?.angle??90,true)
}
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
 const items=coins.filter(o=>o!==tagged),side=$('color').selectedIndex===0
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
$('minus').onclick=()=>updateBearing(bearing-.1)
$('plus').onclick=()=>updateBearing(bearing+.1)
$('align').onclick=()=>{if(closest)updateBearing(closest.angle)}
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
 return coins.filter(o=>o!==tagged&&D(point,o.p)<=22)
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
 d.valid=d.next.every(Number.isFinite)&&!coins.some(o=>o!==d.piece&&o!==tagged&&D(o.p,d.next)<31.8)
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
board.onlostpointercapture=e=>finishCoin(e,true)
for(const handle of [board,$('aimGrip')]){
 handle.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||coinDrag||drag)return
  if(handle===board){
   skipCoinClick=false
   if(proj&&!marking){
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
  if(coinDrag)return moveCoin(e)
  if(aimPointer?.id!==e.pointerId)return
  if(Math.hypot(e.clientX-aimPointer.x,e.clientY-aimPointer.y)>3)aimPointer.moved=true
  if(aimPointer.moved){cancelPieceTap();steer(e)}
 }
 handle.onpointerup=e=>{
  if(finishCoin(e))return
  if(aimPointer?.id!==e.pointerId)return
  if(handle!==board&&!aimPointer.moved){aimPointer=null;return}
  const tapped=!aimPointer.moved&&handle===board
  aimPointer=null
  if(tapped)pieceClick(board,e,piece=>piece?chooseTarget(piece):steer(e))
  else {cancelPieceTap();steer(e)}
 }
 handle.onpointercancel=e=>{finishCoin(e,true);aimPointer=null}
}

setupPlayback()
load()
