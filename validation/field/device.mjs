import {execFileSync} from 'node:child_process'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {relay} from './relay.mjs'
import {speech} from './report.mjs'

const action=process.argv[2]
const candidate=join(process.env.ANDROID_HOME||join(process.env.LOCALAPPDATA||'','Android','Sdk'),'platform-tools','adb.exe')
function adb(...args){
 return execFileSync(existsSync(candidate)?candidate:'adb',args,{encoding:'utf8',timeout:15000,maxBuffer:4*1024*1024})
}
const stop=()=>adb('reverse','--remove','tcp:8765')
if(action==='export'){
 const text=adb('exec-out','run-as','cn.emi.probe','cat','files/voice.jsonl')
 if(!text.trim())throw Error('没有采样记录')
 const report=speech(text)
 const dir=new URL('private/',import.meta.url)
 mkdirSync(dir,{recursive:true})
 writeFileSync(new URL('voice.jsonl',dir),text)
 writeFileSync(new URL('voice.md',dir),'\uFEFF'+report)
 console.log('已导出 private/voice.md 和 private/voice.jsonl')
}else if(action==='stop')stop()
else if(action==='live'||action==='demo'){
 const key=action==='live'?process.env.DASHSCOPE_API_KEY?.trim():null
 if(action==='live'&&!key)throw Error('请在当前终端设置 DASHSCOPE_API_KEY，不要写入源码。')
 const server=relay(key)
 server.listen(8765,'127.0.0.1',()=>{
  try{adb('reverse','tcp:8765','tcp:8765')}
  catch(e){server.close();throw e}
  console.log(key?'LIVE qwen-plus':'DEMO only')
  process.once('SIGINT',()=>{try{stop()}finally{server.close()}})
 })
}else throw Error('请选择 demo、live、export 或 stop')
