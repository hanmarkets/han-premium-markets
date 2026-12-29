const hour=3600000
export function interval(k,n){
 if(!n)return null
 const z=1.96,p=k/n,d=1+z*z/n,m=(p+z*z/(2*n))/d,w=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d
 return [Math.max(0,m-w),Math.min(1,m+w)]
}
function features(rows,symbol){
 const points=[]
 for(let i=6;i<rows.length;i++){
  const window=rows.slice(i-6,i+1)
  if(window.some((r,j)=>r.time!==window[0].time+j*hour||!(r.rate>0&&Number.isFinite(r.rate))))continue
  const a=window.map(r=>r.parts.find(p=>p.symbol===symbol)?.premium)
  if(!a.every(Number.isFinite))continue
  const moves=a.slice(1).map((v,j)=>v-a[j]),mean=(a[6]-a[0])/6
  const vol=Math.sqrt(moves.reduce((s,x)=>s+(x-mean)**2,0)/6)
  const fx=100*(rows[i].rate/window[0].rate-1)
  const next=rows[i+1],value=next?.parts.find(p=>p.symbol===symbol)?.premium
  const y=next?.time===rows[i].time+hour&&Number.isFinite(value)&&value!==a[6]?Number(value>a[6]):null
  points.push({time:rows[i].time,x:[a[6],moves[5],mean,vol,fx],y})
 }
 return points
}
// Only outcomes known by the forecast origin enter scaling and neighbor selection.
function estimate(train,target){
 const scales=target.x.map((_,i)=>{
  const avg=train.reduce((s,p)=>s+p.x[i],0)/train.length
  return Math.max(.001,Math.sqrt(train.reduce((s,p)=>s+(p.x[i]-avg)**2,0)/train.length))
 })
 const dist=p=>p.x.reduce((s,x,i)=>s+((x-target.x[i])/scales[i])**2,0)
 const peers=train.slice().sort((a,b)=>dist(a)-dist(b)).slice(0,30)
 const up=peers.reduce((s,p)=>s+p.y,0)
 return {p:up/peers.length,ci:interval(up,peers.length),up}
}
export function forecast(rows,symbol,now){
 const close=Math.floor(now/hour)*hour
 const pts=features(rows.filter(r=>r.time<=close),symbol)
 if(pts.at(-1)?.time!==close)return null
 const train=[],tests=[]
 for(const point of pts){
  if(train.length>=48){
   const result=estimate(train,point)
   if(point.time===close){
    const hits=tests.filter(t=>t.correct).length
    return {...result,tests,hits,accuracyCI:interval(hits,tests.length),point}
   }
   if(point.y!==null&&result.p!==.5)
    tests.push({time:point.time,p:result.p,y:point.y,correct:Number(result.p>.5)===point.y})
  }
  if(point.y!==null)train.push(point)
 }
 return null
}
export function adjusted(p,book,now){
 if(!book||!(now-book.time>=0&&now-book.time<30000)||![book.a?.imbalance,book.b?.imbalance].every(x=>Number.isFinite(x)&&Math.abs(x)<=100))return null
 return Math.min(1,Math.max(0,p+(book.a.imbalance-book.b.imbalance)/4000))
}
