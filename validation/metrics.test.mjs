import test from 'node:test'
import assert from 'node:assert/strict'
import {survey,voice,risk,extraction} from './metrics.mjs'
import {readFileSync} from 'node:fs'
const make=(n,f)=>Array.from({length:n},(_,i)=>f(i+1))
const forms=make(30,id=>({id,consent:true,need:'listen',mode:'text',memory:'confirm',wearable:'no'}))
test('consent before aggregation',()=>{
 const r=survey([...forms,{id:31,consent:false}])
 assert.equal(r.excluded,1)
 assert.equal(r.counts.need.listen.n,30)
 assert.equal(r.counts.mode.text.percent,100)
})
test('duplicate or incomplete responses fail',()=>{
 assert.throws(()=>survey([...forms,forms[0]]))
 assert.throws(()=>survey([{id:1,consent:true}]))
})
const timing=make(40,id=>({id,network:id<=20?'campus':'hotspot',asr:200,token:700,audio:id===20?1600:1500,end:3000}))
test('voice boundary and outlier',()=>{
 const r=voice(timing)
 assert.equal(r.campus.audio.p95,1500)
 assert.equal(r.campus.violations,1)
 assert.equal(r.hotspot.violations,0)
})
test('network coverage and time order',()=>{
 assert.throws(()=>voice(timing.slice(0,20)))
 assert.throws(()=>voice([...timing,{...timing[0],id:41,token:10}]))
})
const cases=make(120,id=>({id,expected:id<=40?3:1,rules:1,classifier:2,review:3,actual:id>2&&id<=41?3:1}))
test('recall boundary and false alarm count',()=>{
 assert.equal(risk(cases).targetMet,true)
 assert.equal(risk(cases).falseAlarms,1)
 assert.equal(risk(cases.slice(1)).targetMet,false)
 assert.equal(risk(cases.map(r=>r.id===3?{...r,actual:1}:r)).targetMet,false)
})
test('no positives must not pass',()=>assert.throws(()=>risk(cases.slice(40))))
const records=make(300,i=>({id:Math.ceil(i/3),run:1+(i-1)%3,output:i<=15?'bad':i===16?'{}':JSON.stringify({
 subject:'fixture',predicate:'likes',object:'tea',time:'2027-01-01',importance:.5,sensitivity:1})}))
test('JSON validity separate from completeness',()=>{
 assert.deepEqual(extraction(records),{parsed:285,complete:284,parseRate:.95,completeRate:284/300,parseTargetMet:true})
})
test('three distinct runs required',()=>assert.throws(()=>extraction([...records.slice(1),records[1]])))
test('migration contract, static only',()=>{
 const sql=readFileSync(new URL('../server/src/main/resources/db/migration/V1__core.sql',import.meta.url),'utf8')
 const names=[...sql.matchAll(/CREATE TABLE (\w+)/g)].map(m=>m[1])
 assert.equal(names.length,9)
 for(const name of names) assert.ok(sql.split('FOREACH')[1].includes("'"+name+"'"))
 assert.match(sql,/FOREIGN KEY\(user_id,conversation_id\)/)
 assert.match(sql,/vector\(1024\)/)
 assert.match(sql,/vector_cosine_ops/)
})
