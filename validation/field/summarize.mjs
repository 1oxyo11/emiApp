import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {analyze,speech} from './report.mjs'

const root=new URL('private/',import.meta.url)
mkdirSync(root,{recursive:true})
const result=[]
for(const kind of ['survey','interview','voice']){
 const file=new URL(kind+(kind==='voice'?'.jsonl':'.csv'),root)
 if(!existsSync(file))continue
 const content=readFileSync(file,'utf8').replace(/^\uFEFF/,'')
 const summary=kind==='voice'?speech(content):analyze(content,kind)
 result.push([kind,summary])
}
if(!result.length){
 console.error('请把 survey.csv、interview.csv 或 voice.jsonl 放入 private 文件夹。')
 process.exitCode=1
}
for(const [name,report] of result){
 writeFileSync(new URL(name+'.md',root),'\uFEFF'+report+'\n','utf8')
 console.log('已生成 private/'+name+'.md')
}
