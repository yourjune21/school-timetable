import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const code=readFileSync(new URL('../src/worker.js',import.meta.url),'utf8')
.replace(/^import .*$/gm,'').replace('export default','const main=').replace('export class','class')
const Class=new Function('DurableObject',code+';return SchoolDO')(class {constructor(ctx){this.ctx=ctx}})
const db=new DatabaseSync(':memory:')
const sql={exec(q,...args){if(q.includes('CREATE TABLE IF NOT EXISTS kv'))return db.exec(q)
const rows=db.prepare(q).all(...args)
rows.toArray=()=>rows;rows.one=()=>rows[0];return rows}}
const sockets=[]
const school=new Class({storage:{sql},setWebSocketAutoResponse(){},getWebSockets:()=>sockets,waitUntil(){}},{})
school.register=async()=>{}
school.setup()
school.kvSet("school",{name:"테스트학교",year:2026,term:"1학기",classCounts:[2,1,1,1,1,1],people:[{id:"t1",name:"가교사",role:"homeroom",cls:"1-1"},{id:"t2",name:"나강사",role:"instructor"}],subjects:[{id:"kr",name:"국어"}],subs:[{pid:"t1",to:"t2",kind:"보강",date:"2026-03-10",cls:"1-1",p:1,note:"private"}],archives:[{secret:true}],finalized:true})
const codes={t1:"TEST12",t2:"TEST34"}
school.kvSet("codes",codes)
for(const [pid,code] of Object.entries({...codes,_admin:'ADMIN12'}))await school.setLock(pid,code)
for(const [i,pid] of ['t1','t2'].entries())sql.exec("INSERT INTO slots VALUES(?,?,?)",pid,JSON.stringify({['1-'+(i+1)+'|1|1']:{s:"kr"}}),Date.now())
const call=async(path,token='',data)=>{const resp=await school.fetch(new Request("http://localhost/"+path,{method:data?'POST':'GET',headers:{"x-tt-tokens":token},body:JSON.stringify(data)}));return {status:resp.status,...await resp.json()}}
const login=(code,pid,key)=>call('login','',{code,pid,key})
assert.equal((await call('state')).status,401)
assert.equal((await call('ticket','',{})).status,401)
const admin=(await login("ADMIN12","_admin")).token,t=(await login("TEST12")).token,i=(await login("TEST34")).token
assert.equal((await call("state",admin)).school.people.length,2)
const view=await call("state",i)
assert.equal(view.school.people.length,1);assert.deepEqual(Object.keys(view.slots),['t2'])
assert.equal(view.school.archives,undefined)
assert(!JSON.stringify(view).includes('private'))
assert.equal((await call("security",t)).status,403)
assert.equal((await call("attendance",i)).status,403)
const manage=async data=>call("security",admin,{...data,rev:(await call("security",admin)).rev})
assert.equal((await call("read","",{cls:'1-1'})).status,403)
const link=(await manage({op:'share',cls:"1-1",password:"ABC123"})).links[0]
const read=()=>call('read','',{key:link.key,cls:'1-2',password:'ABC123'})
const guest=await read()
assert.equal(guest.cls,'1-1');assert.equal(guest.entries.length,1);assert.equal(guest.entries[0].teacher,'')
assert.equal(guest.school,undefined)
await manage({op:"unshare",key:link.key});assert.equal((await read()).status,403)
let closed=false
sockets.push({deserializeAttachment:()=>({token:t}),close(){closed=true},send(data){assert.equal(data,'{"t":"refresh"}')}})
await manage({op:'block',pid:'t1'});assert(closed);assert.equal((await call('state',t)).status,401)
await manage({op:'allow',pid:'t1'})
await manage({op:'save',mode:'device',idle:30})
const key="a".repeat(48)
assert.equal((await login('TEST12','t1',key)).error,'pending')
await manage({op:'approve',key:(await call('security',admin)).devices[0].id})
const token=(await login('TEST12','t1',key)).token
assert.equal((await call('state',token)).status,200)
await manage({op:'save',mode:'personal',idle:30,locked:true})
assert.equal((await call('state',token)).status,401)
assert.equal((await call('state',admin)).status,200)
await manage({op:'save',mode:'common',password:'test-12345',idle:30})
assert.equal((await call('read','',{cls:'1-1'})).password,true)
assert.equal((await call('read','',{cls:'1-1',password:'wrong'})).status,403)
assert.equal((await call('read','',{cls:'1-1',password:'test-12345'})).entries.length,1)
assert.equal((await call('state',token)).status,401)
const expired=(await login('TEST12')).token
const sid='auth:'+expired
school.kvSet(sid,{...school.kvGet(sid),last:Date.now()-31*60000})
assert.equal((await call('state',expired)).status,401)
assert.equal((await call('ticket',expired,{})).status,401)
const active=(await login('TEST12')).token
assert.equal((await call('ticket',active,{})).id.length,40)
await call('logout',active,{token:active})
assert.equal((await call('state',active)).status,401)
for(let n=0;n<5;n++)await login('WRONG')
assert.equal((await login('TEST12')).status,429)
await manage({op:'all'})
assert.equal((await call('state',admin)).status,401)
console.log('security checks passed')
