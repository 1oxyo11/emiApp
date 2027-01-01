import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {analyze,speech} from './report.mjs'
import {relay,stream} from './relay.mjs'
const header=readFileSync(new URL('./survey-template.csv',import.meta.url),'utf8').trim()
const input=header+'\n1,true,listen,text,off,no\n2,false,,,,'
test('empty template never becomes real results',()=>assert.match(analyze(header,'survey'),/有效 0/))
test('consent and counts',()=>assert.match(analyze(input,'survey'),/有效 1 份，排除 1/))
test('reject duplicates, free text and retained opt-outs',()=>{
 for(const line of ['1,true,listen,text,off,no','3,true,unknown,text,off,no','4,false,listen,,,'])
  assert.throws(()=>analyze(input+'\n'+line,'survey'))
})
test('interview categories',()=>assert.match(analyze('id,consent,context,barrier,priority\n1,true,study,privacy,track','interview'),/隐私\|1/))
const base={network:'campus',id:'1',mode:'live',status:'ok',asr:300,token:500,audio:900,end:1500}
const traces=(...extra)=>[base,...extra].map(x=>JSON.stringify(x)).join('\n')
test('demo excluded and missing network blocked',()=>assert.match(speech(traces({...base,id:'2',mode:'demo',network:'hotspot'})),/不足/))
test('failure counts and thresholds',()=>{
 const report=speech(traces({...base,id:'2',status:'failed'},{...base,id:'3',network:'hotspot',end:3001}))
 assert.match(report,/失败 1 次/);assert.match(report,/3000 ms 的次数为 1/)
})
test('bad ordering rejected',()=>assert.throws(()=>speech(traces({...base,id:'2',network:'hotspot',audio:0}))))
test('split UTF8 across events',async()=>{
 const buf=Buffer.from('data: {"choices":[{"delta":{"content":"你好"}}]}\r\n\r\ndata: [DONE]\n')
 const body=new ReadableStream({start(c){for(const byte of buf)c.enqueue(Uint8Array.of(byte));c.close()}})
 assert.deepEqual(await Array.fromAsync(stream(body)),['你好'])
})
test('truncated response',async()=>await assert.rejects(Array.fromAsync(stream(new Response('data: {}\n').body))))
async function serve(key,handler,fn){
 const server=relay(key,handler)
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 const url='http://127.0.0.1:'+server.address().port+'/fixture'
 try{await fn((body,mode=key?'live':'demo')=>fetch(url,{method:'POST',headers:{'x-emi-test':'1','x-emi-mode':mode},body}))}
 finally{server.close()}
}
test('demo never calls cloud and rejects body',async()=>serve('',()=>assert.fail(),async call=>{
 assert.equal((await call(undefined,'live')).status,409)
 assert.equal((await call('private')).status,400)
 assert.match(await (await call()).text(),/"mode":"demo"/)
}))
test('live protocol with simulated provider',async()=>serve('fixture',async()=>new Response('data: {"choices":[{"delta":{"content":"好"}}]}\ndata: [DONE]\n'),async call=>{
 const lines=(await (await call()).text()).trim().split('\n').map(x=>JSON.parse(x))
 assert.equal(lines[0].token,'好');assert.equal(lines[1].done,true)
}))
test('provider failure never returns a demo result',async()=>serve('fixture',async()=>new Response('',{status:503}),async call=>assert.equal((await call()).status,502)))
