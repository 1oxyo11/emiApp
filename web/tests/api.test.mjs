import test from 'node:test'
import assert from 'node:assert/strict'
import {createApi} from '../src/api/client.ts'
import {mockApi} from '../src/api/mock.ts'
import {mondayOf, shanghaiDate} from '../src/dates.ts'
import {ApiError, describeError} from '../src/api/types.ts'

globalThis.window = {location:{origin:'http://localhost:5173'}}
const client = createApi({baseUrl:'/api/v1/',token:'fixture'})
test('six HTTP operations match Spring contract including 204', async t=>{
  const calls=[]
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    assert.equal(init.headers.Authorization,'Bearer fixture')
    assert.equal(init.redirect,'error')
    calls.push([init.method??'GET',new URL(url).pathname+new URL(url).search])
    if(init.body){
      assert.deepEqual(JSON.parse(init.body),{rating:4,tags:['CALM']})
      assert.equal(init.headers['Content-Type'],'application/json')
      return Response.json({energy:75},{status:201})
    }
    return init.method ? new Response(null,{status:204}) : Response.json([])
  })
  await client.grantConsent()
  assert.equal((await client.createCheckIn(4,['CALM'])).energy,75)
  await client.listCheckIns('2026-12-28','2027-01-04')
  await client.getWeekly('2026-12-28')
  await client.revokeConsent()
  await client.deleteCheckIn('a/b')
  assert.deepEqual(calls,[
    ['PUT','/api/v1/consents/emotion'],['POST','/api/v1/check-ins'],
    ['GET','/api/v1/check-ins?from=2026-12-28&until=2027-01-04'],
    ['GET','/api/v1/weekly?start=2026-12-28'],['DELETE','/api/v1/consents/emotion'],
    ['DELETE','/api/v1/check-ins/a%2Fb']])
})
test('invalid credentials and HTTP errors reach UI',async t=>{
  for(const status of [400,401,403,404,500]){
    const mock=t.mock.method(globalThis,'fetch',async()=>new Response(null,{status}))
    await assert.rejects(client.grantConsent(),err=>err instanceof ApiError&&err.status===status&&!!describeError(err))
    mock.mock.restore()
  }
})
test('do not transmit an empty token or send to insecure remote HTTP',async t=>{
  const fetch=t.mock.method(globalThis,'fetch',async()=>assert.fail())
  await assert.rejects(createApi({baseUrl:'/api/v1',token:''}).grantConsent(),{status:401})
  await assert.rejects(createApi({baseUrl:'http://example.invalid',token:'fixture'}).grantConsent())
  assert.equal(fetch.mock.callCount(),0)
})
test('calendar uses Shanghai midnight across year boundary',()=>{
  assert.equal(shanghaiDate('2026-12-31T16:00:00Z'),'2027-01-01')
  assert.equal(mondayOf('2027-01-01'),'2026-12-28')
})
test('consent, score zero, empty days and post-revocation deletion',async t=>{
  const data = new Map()
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)
  }})
  t.mock.timers.enable({apis:['Date'],now:Date.parse('2027-01-01T05:00:00Z')})
  const list=()=>mockApi.listCheckIns('2026-12-28','2027-01-04')
  await assert.rejects(list(),{status:403})
  await mockApi.grantConsent()
  await assert.rejects(mockApi.getWeekly('2027-01-01'),{status:400})
  await assert.rejects(mockApi.listCheckIns('2027-01-01','2027-02-02'),{status:400})
  const first=await mockApi.createCheckIn(1,['CALM'])
  assert.equal(first.energy,0)
  await mockApi.createCheckIn(5,['HAPPY'])
  const report=await mockApi.getWeekly('2026-12-28')
  assert.equal(report.days[4].meanEnergy,50)
  assert.equal(report.days[0].meanEnergy,null)
  assert.equal((await list()).length,2)
  await mockApi.revokeConsent()
  await assert.rejects(list(),{status:403})
  await mockApi.deleteCheckIn(first.id)
  await mockApi.grantConsent()
  assert.equal((await list()).length,1)
})
