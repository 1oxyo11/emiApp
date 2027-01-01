import test from 'node:test'
import assert from 'node:assert/strict'
import {convert} from './import.mjs'
import {speech} from './report.mjs'
test('text and ordinal options agree',()=>{
 assert.equal(convert('同意\t有人倾听\t都需要\t每条经我确认\t不使用'),convert('1\t1\t3\t2\t2'))
})
test('refusal discards all answers',()=>assert.match(convert('2\t1\t3\t2\t2'),/1,false,,,,$/))
test('extra metadata and missing answers rejected',()=>{
 assert.throws(()=>convert('1\t1\t2\t3\t2\tmetadata'))
 assert.throws(()=>convert('1\t1\t2'))
})
test('standalone voice demo has no model timestamp',()=>{
 const r=speech(JSON.stringify({id:'demo',status:'ok',mode:'demo',network:'campus',asr:50,audio:200,end:800}))
 assert.match(r,/排除模拟记录 1 条/)
 assert.match(r,/双网有效样本不足/)
})
