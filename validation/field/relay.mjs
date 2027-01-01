import {createServer} from 'node:http'
import {pathToFileURL} from 'node:url'
export async function* stream(body){
 let pending=''
 for await(const text of body.pipeThrough(new TextDecoderStream())){
  const parts=(pending+text).split('\n')
  pending=parts.pop()
  for(const line of parts){
   if(!line.startsWith('data:'))continue
   const payload=line.slice(5).trim()
   if(payload==='[DONE]')return
   const packet=JSON.parse(payload)
   if(packet.error)throw Error('provider error')
   const token=packet.choices?.[0]?.delta?.content
   if(typeof token==='string'&&token)yield token
  }
 }
 if(pending.trim()!=='data: [DONE]')throw Error('truncated stream')
}
export function relay(key,request=fetch){
 let busy=false
 return createServer(async(req,res)=>{
  // Never accept transcripts, audio or arbitrary prompts.
  if(req.method!=='POST'||req.url!=='/fixture'||req.headers['x-emi-test']!=='1'||req.headers.origin||
    req.headers['transfer-encoding']||Number(req.headers['content-length']??0)!==0){
   res.writeHead(400).end();return
  }
  const mode=key?'live':'demo'
  if(req.headers['x-emi-mode']!==mode){res.writeHead(409).end();return}
  if(busy){res.writeHead(429).end();return}
  busy=true
  const controller=new AbortController()
  res.on('close',()=>controller.abort())
  const timer=setTimeout(()=>controller.abort(),12000)
  try{
   res.setHeader('Content-Type','application/x-ndjson; charset=utf-8')
   res.setHeader('Cache-Control','no-store')
   const send=x=>res.write(JSON.stringify({mode,...x})+'\n')
   if(!key){send({token:'我在听。'});send({done:true});res.end();return}
   const result=await request('https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',{
    method:'POST',signal:controller.signal,headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
    body:JSON.stringify({model:'qwen-plus',stream:true,max_tokens:32,messages:[
      {role:'system',content:'语音延迟测试。仅回复一句不超过十个汉字的简短鼓励，不要表情或标点以外的符号。'},
      {role:'user',content:'今天学习有点累'}]})
   })
   if(!result.ok)throw Error('model unavailable')
   let count=0
   for await(const token of stream(result.body)){send({token});count+=token.trim().length}
   if(!count)throw Error('empty')
   send({done:true});res.end()
  }catch{
   if(!res.headersSent)res.writeHead(502)
   res.end('{"error":true}\n')
  }finally{clearTimeout(timer);busy=false}
 })
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const key=process.env.DASHSCOPE_API_KEY?.trim()
 relay(key).listen(8765,'127.0.0.1',()=>console.log(key?'LIVE qwen-plus':'DEMO only'))
}
