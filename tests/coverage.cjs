const window = {}
new Function('window',require('node:fs').readFileSync(__dirname+'/../public/coverage.js','utf8'))(window)
const {Coverage}=window
const date="2024-03-04",marks=[{pid:"a",date,kind:"결근"}]
const s={people:[{id:"a",name:"김"},{id:"b",name:"김"},{id:"c"}],subs:[1,2,3].map(p=>({pid:"a",to:p<3?"b":"",p,date,cls:"1-1",kind:p<3?"보강":"자습"}))}
s.subs.push({...s.subs[0],date:"2099-03-04"})
const [a,b,c]=Coverage.summarize(s,marks,"2024-01-01","2099-12-31")
if(a.out.size!==3||a.dates.size!==1||a.abs.size!==1||b.done.size!==2||b.future.size!==1||c.done.size!==0)throw Error("집계")
if(Coverage.pending(s,{personDay:{a:{1:[1,2,3,4].map(p=>({p,cls:"1-1"}))}}},marks,date)[0].count!==1)throw Error("미배정")
if(Coverage.summarize(s,[],"2024-04-01","2024-04-30")[0].dates.size)throw Error("기간")
