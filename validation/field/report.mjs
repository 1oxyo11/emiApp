import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {survey,voice} from '../metrics.mjs'

const dictionaries={
 need:['最需要的帮助',{listen:'倾听',track:'情绪记录',exercise:'压力调节',support:'现实求助'}],
 mode:['沟通方式',{text:'文字',voice:'语音',both:'两者都要'}],
 memory:['记忆偏好',{off:'关闭',confirm:'逐条确认',auto:'授权后自动'}],
 wearable:['穿戴设备',{yes:'使用',no:'不使用'}],
 context:['场景',{study:'学业',relation:'人际',sleep:'睡眠',other:'其他'}],
 barrier:['主要顾虑',{privacy:'隐私',quality:'回复质量',access:'使用不便',other:'其他'}],
 priority:['优先功能',{listen:'倾听',track:'情绪记录',exercise:'压力调节',support:'现实求助'}]
}
export function analyze(csv,kind){
 const fields=kind==='survey'?['need','mode','memory','wearable']:['context','barrier','priority']
 const lines=csv.replace(/^\uFEFF/,'').trim().split(/\r?\n/)
 assert.equal(lines.shift(),['id','consent',...fields].join(','))
 const ids=new Set(),rows=[]
 for(const [i,line] of lines.entries()){
  const [raw,consent,...values]=line.split(',').map(x=>x.trim())
  const id=Number(raw)
  const valid=Number.isSafeInteger(id)&&id>0&&!ids.has(id)&&['true','false'].includes(consent)&&
    values.length===fields.length&&fields.every((f,j)=>consent==='false'?values[j]==='':Object.hasOwn(dictionaries[f][1],values[j]))
  assert.ok(valid,'请检查第 '+(i+2)+' 行的编号、授权及选项')
  ids.add(id)
  if(consent==='true')rows.push({id,consent:true,...Object.fromEntries(fields.map((f,j)=>[f,values[j]]))})
 }
 const n=rows.length
 const counts=n&&kind==='survey'?survey(rows).counts:null
 const [title,min,max]=kind==='survey'?['问卷',30,50]:['访谈',5,8]
 const out=['## '+title+'汇总','', '有效 '+n+' 份，排除 '+(ids.size-n)+' 份。计划 '+min+'–'+max+' 份。'+(n<min?'样本不足，暂不作总体推断。':'仅描述本次样本。'),'']
 if(n) for(const f of fields){
  const [name,options]=dictionaries[f]
  out.push('### '+name,'','|选项|人数|样本占比|','|---|---:|---:|')
  for(const [k,label] of Object.entries(options)){
   const c=counts?counts[f][k].n:rows.filter(r=>r[f]===k).length
   out.push('|'+label+'|'+c+'|'+(100*c/n).toFixed(1)+'%|')
  }
  out.push('')
 }
 return out.join('\n')
}
export function speech(text){
 const rows=text.trim().split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line))
 const ids=new Set(), result=['## 语音测量','']
 for(const r of rows){
  assert.ok(['campus','hotspot'].includes(r.network)&&['live','demo'].includes(r.mode))
  assert.ok(typeof r.id==='string'&&r.id.length>0&&!ids.has(r.id))
  ids.add(r.id)
  assert.ok(['ok','failed'].includes(r.status))
 }
 const live=rows.filter(r=>r.mode==='live')
 const good=live.filter(r=>r.status==='ok').map((r,i)=>({...r,id:i+1}))
 result.push('排除模拟记录 '+(rows.length-live.length)+' 条。')
 for(const network of ['campus','hotspot']){
  const group=live.filter(r=>r.network===network)
  result.push(network+' 尝试 '+group.length+' 次，失败 '+group.filter(r=>r.status==='failed').length+' 次。')
 }
 if(!['campus','hotspot'].every(net=>good.some(r=>r.network===net)))return result.concat('双网有效样本不足。').join('\n\n')
 const metrics=voice(good)
 result.push('以下仅统计成功请求，单位为毫秒。首音采用首段合成 PCM 回调，整句采用播放结束回调，均为代理指标。')
 for(const [net,m] of Object.entries(metrics)){
  result.push('### '+net+'（成功 '+m.audio.n+' 次）','|阶段|P50|P95|最大值|','|---|---:|---:|---:|')
  for(const [k,title] of Object.entries({asr:'识别定稿',token:'模型首字',audio:'首段音频',end:'播放结束'})){
   result.push('|'+title+'|'+[m[k].p50,m[k].p95,m[k].max].join('|')+'|')
  }
  result.push('首字超过 1500 ms 的次数为 '+good.filter(r=>r.network===net&&r.token>1500).length+'，首音超过 1500 ms 或播放超过 3000 ms 的次数为 '+m.violations+'。','')
 }
 return result.join('\n')
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [, ,kind,path]=process.argv
 assert.ok(['survey','interview','voice'].includes(kind))
 const data=readFileSync(path,'utf8').replace(/^\uFEFF/,'')
 console.log(kind==='voice'?speech(data):analyze(data,kind))
}
