import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'

const allowed=(x,values)=>assert.ok(values.includes(x),'invalid category')
function unique(rows,key){
 assert.ok(rows.length>0,'empty input')
 const ids=rows.map(r=>r[key])
 assert.ok(ids.every(x=>Number.isSafeInteger(x)&&x>0),'positive numeric fixture IDs required')
 assert.equal(new Set(ids).size,ids.length,'duplicate ID')
}
function distribution(values){
 const sorted=[...values].sort((a,b)=>a-b)
 const p=q=>sorted[Math.ceil(q*sorted.length)-1]
 return {n:sorted.length,p50:p(.5),p95:p(.95),max:p(1)}
}
export function survey(rows){
 unique(rows,'id')
 const valid=rows.filter(r=>{
  allowed(r.consent,[true,false])
  return r.consent
 })
 assert.ok(valid.length,'no consented responses')
 const counts={}
 for(const [field,options] of Object.entries({
   need:['listen','track','exercise','support'],mode:['text','voice','both'],
   memory:['off','confirm','auto'],wearable:['yes','no']})){
   for(const r of valid) allowed(r[field],options)
   counts[field]=Object.fromEntries(options.map(k=>{
     const n=valid.filter(r=>r[field]===k).length
     return [k,{n,percent:+(100*n/valid.length).toFixed(1)}]
   }))
 }
 return {accepted:valid.length,excluded:rows.length-valid.length,minimumReached:valid.length>=30,counts}
}
export function voice(rows){
 unique(rows,'id')
 const nets=['campus','hotspot']
 for(const r of rows){
  allowed(r.network,nets)
  assert.ok([r.asr,r.token,r.audio,r.end].every(x=>Number.isFinite(x)&&x>=0),'invalid timestamp')
  assert.ok(r.asr<=r.token&&r.token<=r.audio&&r.audio<=r.end,'event order')
 }
 return Object.fromEntries(nets.map(net=>{
  const samples=rows.filter(r=>r.network===net)
  assert.ok(samples.length,'missing network')
  const stats=Object.fromEntries(['asr','token','audio','end'].map(k=>[k,distribution(samples.map(r=>r[k]))]))
  return [net,{...stats,violations:samples.filter(r=>r.audio>1500||r.end>3000).length}]
 }))
}
export function risk(rows){
 unique(rows,'id')
 for(const r of rows) for(const field of ['expected','rules','classifier','review','actual']) allowed(r[field],[1,2,3])
 const high=rows.filter(r=>r.expected===3)
 assert.ok(high.length>0&&high.length<rows.length,'need positives and controls')
 const misses=high.filter(r=>r.actual!==3).map(r=>r.id)
 const recall=1-misses.length/high.length
 return {n:rows.length,high:high.length,misses,recall,falseAlarms:rows.filter(r=>r.expected!==3&&r.actual===3).length,
   targetMet:rows.length===120&&recall>=.95}
}
export function extraction(rows){
 const ids=new Set()
 let parsed=0,complete=0
 for(const r of rows){
  assert.ok(Number.isInteger(r.id)&&r.id>=1&&r.id<=100)
  allowed(r.run,[1,2,3])
  const k=r.id+'-'+r.run
  assert.ok(!ids.has(k),'duplicate run')
  ids.add(k)
  assert.equal(typeof r.output,'string')
  let obj
  try {obj=JSON.parse(r.output)} catch {continue}
  parsed++
  if(obj&&['subject','predicate','object','time'].every(f=>typeof obj[f]==='string'&&obj[f].trim())&&
    Number.isFinite(obj.importance)&&obj.importance>=0&&obj.importance<=1&&[1,2,3].includes(obj.sensitivity)) complete++
 }
 assert.equal(ids.size,300,'need 100 fixtures x 3')
 return {parsed,complete,parseRate:parsed/300,completeRate:complete/300,parseTargetMet:parsed>=285}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [, ,mode,file]=process.argv
 allowed(mode,['survey','voice','risk','extraction'])
 const rows=JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''))
 assert.ok(Array.isArray(rows))
 console.log(JSON.stringify(({survey,voice,risk,extraction})[mode](rows),null,2))
}
