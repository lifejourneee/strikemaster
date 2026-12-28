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
const heading=s=>s.seq.length?['','Single','Double','Triple'][s.seq.length]+' rebound':'Direct shot'
const aim=s=>(Math.min(Math.abs(s.angle),180-Math.abs(s.angle))).toFixed(1)+'° '+(s.angle<0?'back':'forward')+' '+(Math.abs(s.angle)>90?'left':'right')
const pocketName=s=>['top left','top right','bottom right','bottom left'][s.pi]
let fixed=null, marking=false, tagged=null, resumeAim=null
const slide=$('slide'),grip=$('grip')
let drag=null,frame=0,pending=null
const snap=x=>x<leftEnd+19?leftEnd:x>rightEnd-19?rightEnd:Math.max(lo,Math.min(hi,Math.round(x)))
function syncSlider(x){
 const off=editing||marking||!proj
 $('rail').hidden=off
 grip.hidden=off||x==null
 if(off)return
 let pos=x??Math.round(span/2),[a,b]=proj(startPoint(pos))
 grip.style.left=100*a/w+'%'
 grip.style.top=100*b/h+'%'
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
  shots=solve(coins.filter(o=>o!==tagged),$('color').selectedIndex===0,x)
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
 if(e.type!=='pointerup'||original.free||original.blocked){
  chooseSide(original.origin);fixed=original.originalX;if(manual)refreshAnglePosition();else recalc();return
 }
 if(stripe!==original.origin&&!manualCoins&&!tagged){
  const next=pending
  paint(ctx)
  const detected=detect(ctx.getImageData(0,0,w,h).data,w,h,proj)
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
  paint(ctx)
  coins=detect(ctx.getImageData(0,0,w,h).data,w,h,proj)
 }
 if(fixed!==null&&coins.some(o=>o!==tagged&&D(startPoint(fixed),o.p)<37))fixed=null
 if(manual&&fixed!==null){
  if(focusCoin)focusCoin=coins.find(o=>o.dark===focusCoin.dark&&D(o.p,focusCoin.p)<16)||null
  refreshAnglePosition();return
 }
 if(marking){placement();paint(ctx)}
 else if(editing)correct()
 else recalc()
}
function placement(){
 $('manual').disabled=editing||marking||!proj
 syncSlider(fixed??shots[0]?.x)
 $('mark').disabled=editing||!proj
 $('mark').textContent=marking?'Cancel':fixed===null?'Mark striker':'Move striker'
 $('mark').setAttribute('aria-pressed',String(marking))
 $('auto').hidden=editing||marking||fixed===null
 $('hint').textContent=editing?'Finish detection first':marking?'Tap the yellow line or either end ring.':fixed===null?'Automatic placement':(fixed/10).toFixed(1)+' cm from your left · Fixed'
}
$('mark').onclick=()=>{
 if(marking){recalc();return}
 resumeAim=manual?{bearing,focusCoin}:null
 marking=true;clear();placement();paint(ctx)
 $('status').textContent='Striker position'
 $('title').textContent='Mark the centre'
 $('msg').textContent='Tap where the centre of your striker sits. The marker snaps to the baseline. All shots will start there.'
 $('edit').hidden=true
}
$('auto').onclick=()=>{fixed=null;recalc()}
function paint(c,s){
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
  if(focusCoin)ring(focusCoin.p,23,'#ffffff')
  if(t.coin){
   const col=s.eligible?mint:red
   ring(t.coin.p,16,col)
   segment(proj(t.coin.p),proj(t.end.p),col)
   if(t.end.coin)ring(t.end.coin.p,16,red)
   if(t.end.pocket!=null)ring(pockets[t.end.pocket],22,col)
   c.setLineDash([5*u,6*u]);ring(t.line.at(-1),20.5,'white');c.setLineDash([])
  }else ring(t.line.at(-1),8,red)
  label(points[0],s.angle,yellow,stripe==='top'?48:-84)
  if(t.coin)label(proj(t.coin.p),'Cut '+t.cut.toFixed(1)+'°',s.eligible?mint:red,44)
  t.angles.forEach((a,i)=>{ring(t.line[i+1],6,yellow);label(points[i+1],a.toFixed(1)+'°',yellow,t.seq[i]===2?35:-62)})
  return
 }
 if(!s){if(c!==ctx&&fixed!==null&&!editing)ring(startPoint(fixed),20.5,yellow);path([...square,square[0]].map(proj),'white',2);for(let o of coins.filter(o=>o!==tagged))ring(o.p,17,o.dark===null?'orange':o.dark?mint:'white');return}
 let pts=s.line.map(proj)
 for(let i=1;i<pts.length;i++)arrow(pts[i-1],pts[i],yellow)
 arrow(proj(s.p),proj(s.pocket),mint);if(c!==ctx)ring(s.line[0],20.5,yellow);ring(s.p,16,mint);c.setLineDash([5*u,6*u]);ring(s.line.at(-1),20.5,'white');c.setLineDash([])
 label(pts[0],aim(s),yellow,stripe==='top'?48:-84);label(proj(s.p),'Cut '+s.cut.toFixed(1)+'°',mint,44)
 s.angles.forEach((a,i)=>{ring(s.line[i+1],6,yellow);label(pts[i+1],a.toFixed(1)+'°',yellow,s.seq[i]===2?35:-62)})
}
function clear(){if(manual)stopAim();version++;observer?.disconnect();$('collection').hidden=true;board.classList.remove('zoomable');board.tabIndex=-1;board.removeAttribute('aria-label');$('ask').hidden=true;$('gallery').replaceChildren();$('result').innerHTML='';$('msg').textContent='';$('save').disabled=true}
function recalc(){
 const previous=marking&&resumeAim
 resumeAim=null
 pending=null;drag=null
 clear();editing=false;$('edit').hidden=false;$('tools').hidden=true
 marking=false;placement()
 if(previous){
  $('manual').click()
  focusCoin=previous.focusCoin===tagged?null:previous.focusCoin
  updateBearing(previous.bearing,true)
  return
 }
 const active=coins.filter(o=>o!==tagged)
 shots=solve(active,$('color').selectedIndex===0,fixed)
 let s=shots[0];syncSlider(fixed??s?.x);paint(ctx,s)
 $('status').textContent=active.length+' coin'+(active.length===1?'':'s')+' detected'
 if(!s){$('title').textContent='No clear route';$('msg').textContent=fixed!==null?'No route found here. Move the striker or choose Auto to search the baseline.':'Check your colour and correct any missed or extra coins.';return}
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
function correct(){
 pending=null;drag=null
 clear();marking=false;editing=true;placement();$('edit').hidden=true;$('tools').hidden=false;$('done').disabled=!proj;$('status').textContent='Adjust photo';$('title').textContent=proj?'Check the coins':'Mark the corners'
 $('msg').textContent=proj?'Select a tool, then tap the photo. Green rings mark black coins, white rings mark white coins.':'Tap the inner playing corners clockwise, starting at top left. Next point '+(corners.length+1)+' of 4.'
 paint(ctx)
}
function calibrate(){
 proj=map4(square,corners);back=map4(corners,square)
 if(!Number.isFinite(proj([bw/2,bh/2])[0])||corners.some((a,i)=>{let b=corners[(i+1)%4],d=corners[(i+2)%4];return (b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0])<.025*w*h})){reset();return}
 manualCoins=false;paint(ctx);coins=detect(ctx.getImageData(0,0,w,h).data,w,h,proj);recalc()
}
function reset(){fixed=tagged=null;proj=null;corners=[];coins=[];correct()}
board.onclick=e=>{if(manual)return;if(!editing&&!marking){viewShot(0);return}let r=board.getBoundingClientRect(),p=[(e.clientX-r.left)*w/r.width,(e.clientY-r.top)*h/r.height];if(marking){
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
 manualCoins=true;coins=coins.filter(z=>D(z.p,p)>26);if(mode!==3)coins.push({p,dark:[true,false,null][mode]});paint(ctx)}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=+b.dataset.mode;document.querySelectorAll('[data-mode]').forEach(a=>a.classList.toggle('active',a===b))})
document.querySelector('[data-mode]').click()
$('edit').onclick=correct;$('done').onclick=recalc;$('reset').onclick=reset;$('color').onchange=()=>{if(manual){focusCoin=null;refreshAnglePosition()}else if(proj&&!editing)recalc()}
$('save').onclick=()=>{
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
 fixed=tagged=null;marking=false;img=pic;let scale=Math.min(1,1000/Math.max(img.width,img.height));w=Math.round(img.width*scale);h=Math.round(img.height*scale);proj=null;coins=[];corners=[];paint(ctx);$('drop').textContent=f?'Your board · Choose your baseline':'Sample photo · Drop your board photo here'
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
 manual=false;aimPointer=null;focusCoin=null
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
 $('result').innerHTML='<p>Drag the teal arrow or tap the photo to aim. Gold markers on the blue slider show available shots. Tap one or select an angle below the slider. Tap a coin of your colour to lock the target. Tap it again to unlock.</p><p>From your seat, 0° points right, 90° forward, 180° left and 270° back. Nearest shot aligns to the closest calculated angle for this position.</p><p>Ideal rebounds only. The trace stops after three striker rebounds or the first obstacle on the coin path.</p>'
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
  if(!eligible)status='Another piece blocks the shot'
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
 paint(ctx,{trace:t,angle,eligible})
}
$('degrees').oninput=e=>updateBearing(Number(e.target.value))
$('minus').onclick=()=>updateBearing(bearing-.1)
$('plus').onclick=()=>updateBearing(bearing+.1)
$('align').onclick=()=>{if(closest)updateBearing(closest.angle)}
function pointAt(e){
 const r=board.getBoundingClientRect()
 return back([(e.clientX-r.left)*w/r.width,(e.clientY-r.top)*h/r.height])
}
function steer(e){
 const [x,y]=playerPoint(pointAt(e))
 if(Math.hypot(baseY-y,x-fixed)>8)updateBearing(Math.atan2(baseY-y,x-fixed)/rad)
}
for(const handle of [board,$('aimGrip')]){
 handle.onpointerdown=e=>{
  if(!manual||!e.isPrimary||e.button!==0)return
  handle.setPointerCapture(e.pointerId)
  aimPointer={id:e.pointerId,x:e.clientX,y:e.clientY}
 }
 handle.onpointermove=e=>{
  if(aimPointer?.id!==e.pointerId)return
  if(Math.hypot(e.clientX-aimPointer.x,e.clientY-aimPointer.y)>3)aimPointer.moved=true
  if(aimPointer.moved)steer(e)
 }
 handle.onpointerup=e=>{
  if(aimPointer?.id!==e.pointerId)return
  if(handle!==board&&!aimPointer.moved){aimPointer=null;return}
  const point=pointAt(e)
  const target=!aimPointer.moved&&handle===board&&coins.filter(o=>o!==tagged&&o.dark===($('color').selectedIndex===0)&&D(point,o.p)<25).sort((a,b)=>D(point,a.p)-D(point,b.p))[0]
  aimPointer=null
  if(target){
   focusCoin=focusCoin===target?null:target
   drawAim()
   if(focusCoin&&closest)updateBearing(closest.angle)
  }else steer(e)
 }
 handle.onpointercancel=()=>{aimPointer=null}
}

load()
