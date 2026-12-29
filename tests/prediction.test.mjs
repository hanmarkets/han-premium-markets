import {test} from 'node:test'
import assert from 'node:assert/strict'
import {forecast,interval,adjusted} from '../predict.mjs'
const h=3600000,rows=Array.from({length:150},(_,i)=>({time:i*h,rate:1300+i%7,parts:[{symbol:'SOL',premium:Math.sin(i/2)}]}))
test('future prices do not affect earlier calls',()=>{
 const early=forecast(rows,'SOL',100*h)
 const late=forecast(rows,'SOL',149*h)
 assert.ok(early.tests.length>=30)
 assert.deepEqual(early.tests,late.tests.filter(t=>t.time<100*h))
 assert.deepEqual(early,forecast(rows.slice(0,101),'SOL',100*h))
 assert.equal(early.p,early.up/30)
})
test('gaps, stale closes and insufficient samples suppress forecasts',()=>{
 for(const data of [rows.slice(120),rows.slice(0,-1),rows.filter((_,i)=>i!==146)])assert.equal(forecast(data,'SOL',149*h),null)
})
test('Wilson interval and book guardrails',()=>{
 const [lo,hi]=interval(50,100)
 assert.ok(Math.abs(lo-.404)<.001&&Math.abs(hi-.596)<.001)
 const b={a:{imbalance:100},b:{imbalance:-100},time:1000}
 assert.equal(adjusted(.5,b,2000),.55)
 assert.equal(adjusted(.98,b,2000),1)
 assert.equal(adjusted(.5,b,31000),null)
})
