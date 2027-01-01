import {voice} from './metrics.mjs'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

// Input contains only event metadata from a monotonic device clock.
export function collect(events){
 const sessions=new Map()
 for(const e of events){
  assert.deepEqual(Object.keys(e).sort(),['at','event','id','network'])
  assert.ok(['stop','asr','token','audio','end'].includes(e.event))
  assert.ok(Number.isSafeInteger(e.at)&&e.at>=0)
  const row=sessions.get(e.id)??{id:e.id,network:e.network}
  assert.equal(e.network,row.network)
  assert.ok(!Object.hasOwn(row,e.event),'duplicate event')
  row[e.event]=e.at
  sessions.set(e.id,row)
 }
 const rows=Array.from(sessions.values(),r=>({id:r.id,network:r.network,
  asr:r.asr-r.stop,token:r.token-r.stop,audio:r.audio-r.stop,end:r.end-r.stop}))
 return voice(rows)
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const events=readFileSync(process.argv[2],'utf8').trim().split(/\r?\n/).map(line=>JSON.parse(line))
 console.log(JSON.stringify(collect(events),null,2))
}
