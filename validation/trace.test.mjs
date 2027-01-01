import test from 'node:test'
import assert from 'node:assert/strict'
import {collect} from './trace.mjs'
const events=['campus','hotspot'].flatMap((network,i)=>['stop','asr','token','audio','end']
 .map((event,j)=>({network,id:i+1,event,at:9000+i*5000+j*300})))
test('use per-session clock origin',()=>{
 const stats=collect(events)
 assert.equal(stats.campus.audio.p95,900)
 assert.equal(stats.hotspot.end.max,1200)
})
test('reject missing or duplicate events',()=>{
 assert.throws(()=>collect(events.slice(1)))
 assert.throws(()=>collect([...events,events[0]]))
})
test('reject extra identifying fields',()=>{
 assert.throws(()=>collect([{...events[0],text:'fixture'},...events.slice(1)]))
})
