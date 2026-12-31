function near(a,b,c,r){
 let v=sub(b,a),t=Math.max(0,Math.min(1,dot(sub(c,a),v)/(dot(v,v)||1)));return D(plus(a,v,t),c)<r
}
const names=['Left','Right','Top','Bottom']
function reflect(p,i){let t=p.slice();t[i>>1]=2*walls[i]-t[i>>1];return t}
function paths(seq=[],all=[]){all.push(seq);if(seq.length<3)for(let i=0;i<4;i++)if(i!==seq.at(-1))paths([...seq,i],all);return all}
const sequences=paths()
function legalStart(x){
 return x===leftEnd||x===rightEnd||(x>=lo&&x<=hi)
}
function solve(coins,side,fixed=null,target=null,nearest=false){
 let results=[],starts=[leftEnd,rightEnd];for(let x=lo;x<=hi;x+=3)starts.push(x)
 if(fixed!==null)starts=legalStart(fixed)?[fixed]:[]
 for(let c of coins){
 if((target&&c!==target)||c.dark!==side||pockets.some(q=>D(c.p,q)<15))continue
 const p=c.p
 for(let [pi,pocket] of pockets.entries()){
 const dir=unit(p,pocket),others=coins.filter(o=>o!==c)
 if(others.some(o=>near(p,pocket,o.p,32.5)))continue
 const g=plus(p,dir,-36.4)
 if(g.some((x,i)=>x<20.5||x>walls[2*i+1]))continue
 for(let seq of sequences){
 let end=seq.reduceRight(reflect,g),best
 for(let x of starts){
 let start=startPoint(x);if(D(start,p)<37)continue
 let a=start,b=end,line=[start],valid=true,angles=[]
 for(let i of seq){
 let j=i>>1,t=(walls[i]-a[j])/(b[j]-a[j])
 if(!(t>0&&t<1)){valid=false;break}
 let hit=plus(a,sub(b,a),t)
 if(hit[1-j]<46||hit[1-j]>(j===0?bh:bw)-46){valid=false;break}
 angles.push(Math.acos(Math.min(1,Math.abs(unit(a,hit)[j])))/rad)
 line.push(hit);a=hit;b=reflect(b,i)
 }
 if(!valid||!crossesFrontEdge(line[1]??g)||D(a,g)<1)continue
 let cos=dot(unit(a,g),dir)
 if(!(cos>.19))continue
 line.push(g)
 if(line.slice(1).some((z,i)=>pockets.some(q=>near(line[i],z,q,24))||others.some(o=>near(line[i],z,o.p,37))||(i<line.length-2&&near(line[i],z,p,36.5))))continue
 let cut=Math.acos(Math.min(cos,1))/rad,score=D(start,end)+D(p,pocket)+(nearest?0:seq.length*550+cut*10)
 if(!best||score<best.score){
 let [dx,dy]=sub(playerPoint(line[1]),playerPoint(start)),angle=Math.atan2(-dy,dx)/rad
 best={score,line,angles,angle,cut,seq,p,pi,pocket,x}
 }
 }
 if(best)results.push(best)
 }
 }
 }
 return results.sort((a,b)=>a.score-b.score)
}
