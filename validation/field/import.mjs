import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {analyze} from './report.mjs'

const fields=[
 [['同意','不同意，结束问卷'],['true','false']],
 [['有人倾听','了解情绪变化','调节压力','寻找现实支持'],['listen','track','exercise','support']],
 [['文字','语音','都需要'],['text','voice','both']],
 [['不保存长期记忆','每条经我确认','授权后自动记忆'],['off','confirm','auto']],
 [['使用','不使用'],['yes','no']]
]
export function convert(text){
 const out=['id,consent,need,mode,memory,wearable']
 for(const [index,line] of text.replace(/^\uFEFF/,'').split(/\r?\n/).entries()){
  if(!line.trim())continue
  const values=line.split('\t').map(x=>x.trim())
  if(values.length>5)throw Error('只允许五列匿名选项，第 '+(index+1)+' 行含多余列')
  const answers=[]
  for(const [i,[labels,codes]] of fields.entries()){
   const v=values[i]
   const offset=/^[1-4]$/.test(v)?Number(v)-1:labels.indexOf(v)
   if(!codes[offset])throw Error('第 '+(index+1)+' 行第 '+(i+1)+' 列无法识别，请核对选项顺序和授权')
   answers.push(codes[offset])
   if(i===0&&answers[0]==='false'){answers.push('','','','');break}
  }
  out.push([out.length,...answers].join(','))
 }
 return out.join('\n')
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const dir=new URL('private/',import.meta.url)
 mkdirSync(dir,{recursive:true})
 const csv=convert(readFileSync(new URL('answers.tsv',dir),'utf8'))
 const report=analyze(csv,'survey')
 writeFileSync(new URL('survey.csv',dir),csv,{flag:'wx'})
 writeFileSync(new URL('survey.md',dir),'\uFEFF'+report)
 console.log(report)
}
