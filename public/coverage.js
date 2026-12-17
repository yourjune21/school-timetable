window.Coverage = (() => {
const escape = v => String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const day = () => new Date(Date.now()+32400000).toISOString().slice(0,10)
function summarize(s,marks,start,end){
 const teachers=new Map(s.people.map(p=>[p.id,{p,done:new Set(),out:new Set(),dates:new Set(),abs:new Set(),future:new Set(),detail:[]}]))
 const today=day()
 for(const x of s.subs||[]){
  if(x.date<start||x.date>end)continue
  const k=x.date+'|'+x.p, a=teachers.get(x.pid), b=teachers.get(x.to)
  if(x.date>today){if(b&&x.kind==='보강')b.future.add(k);continue}
  if(a){a.out.add(k);a.dates.add(x.date);a.detail.push([x.date,x.p+'교시',x.cls,'빠진 수업',b?.p.name||x.kind])}
  if(b&&x.kind==='보강'){b.done.add(k);b.detail.push([x.date,x.p+'교시',x.cls,'보결',a?.p.name||'이전 교사'])}
 }
 for(const m of marks){
  const a=teachers.get(m.pid)
  if(!a||m.date<start||m.date>end||m.date>today)continue
  a.dates.add(m.date)
  if(m.kind==='결근')a.abs.add(m.date)
  a.detail.push([m.date,'','','부재 등록',m.kind])
 }
 return [...teachers.values()]
}
function panel(title){
 const d=document.createElement('dialog')
 d.style.cssText='box-sizing:border-box;width:min(940px,96vw);max-width:96vw;max-height:88dvh;overflow:auto;border:1px solid #859ab4;border-radius:18px;padding:18px;color:CanvasText;background:Canvas;color-scheme:light dark'
 d.innerHTML='<div class="row-between"><h2 class="h2">'+title+'</h2><button class="btn" type="button">닫기</button></div><article></article>'
 d.querySelector('button').onclick=()=>d.close()
 d.onclose=()=>d.remove()
 document.body.append(d);d.showModal()
 return d.querySelector('article')
}
function bulk(s,TT,apply){
 const root=panel('교사 명단 붙여넣기')
 root.innerHTML='<p>엑셀에서 이름, 직위, 담임 학급 순으로 복사하세요. 한 줄에 한 명씩 입력합니다. 직위를 생략하면 교과전담으로 등록됩니다.</p><textarea style="width:100%;min-height:180px" aria-label="교사 명단" placeholder="김하늘&#9;담임&#9;4-1&#10;이바다&#9;교과전담&#10;박나무&#9;강사"></textarea><p class="hint">빈 담임 자리는 이름만 채웁니다. 같은 이름과 직위, 학급은 건너뜁니다. 동명이인은 개별 추가하세요.</p><button class="btn primary">설정 초안에 반영</button><p role="alert"></p>'
 root.querySelector('button').onclick=()=>{
 const people=TT.clone(s.people), classes=TT.classList(s).map(c=>c.id)
 let count=0,skip=0
 try{
 root.querySelector('textarea').value.split(/\r?\n/).forEach((line,i)=>{
  if(!line.trim())return
  const [name,title,group,extra]=line.split(/\t|,/).map(v=>v.trim())
  if(!i&&['성명','이름'].includes(name))return
  const role=new Map([['담임','homeroom'],['교과전담','subject'],['전담','subject'],['강사','instructor']]).get(title||'전담')
  const cls=group||''
  if(!name||!role||extra!==undefined||(role==='homeroom'?!classes.includes(cls):!!cls))throw Error((i+1)+'행의 이름, 직위 또는 학급을 확인하세요.')
  if(people.some(p=>p.name===name&&p.role===role&&(p.cls||'')===cls)){skip++;return}
  const old=cls&&people.find(p=>p.role==='homeroom'&&p.cls===cls)
  if(old?.name)throw Error((i+1)+'행 '+cls+'에 이미 담임이 있습니다.')
  if(old)old.name=name
  else people.push({id:TT.uid('p'),name,role,cls,subject:'',room:''})
  count++
 })
 if(!count)throw Error('추가할 교사가 없습니다. 중복 '+skip+'명')
 s.people=people;root.closest('dialog').close();apply();TT.toast(count+'명 반영 · 중복 '+skip+'명 제외. 설정을 저장하세요.')
 }catch(e){root.querySelector('[role=alert]').textContent=e.message}
 }
}
let cache
function absent(sid,date,pid){return cache?.sid===sid&&cache.marks.some(m=>m.date===date&&m.pid===pid)}
async function refresh(store,sid,rerender){
 if(cache?.sid===sid && Date.now()-cache.time<30000)return
 try{
 const marks=store.mode==='cloud'?(await store.api(sid,'GET','/attendance')).marks:JSON.parse(localStorage.getItem('tt-demo-attendance:'+sid)||'[]')
 cache={sid,time:Date.now(),marks};rerender()
 }catch{}
}
async function open(s,TT,store,sid,date,pid,active,rerender){
 const root=panel('교사별 보결·부재 현황'), today=day()
 root.closest('dialog').addEventListener('close',()=>{if(active()){cache=null;rerender()}})
 const year=Number(s.year)||Number(today.slice(0,4))-(today.slice(5,7)<'03'?1:0)
 const start=year+'-03-01',end=new Date(Date.UTC(year+1,2,0)).toISOString().slice(0,10)
 const label=p=>[TT.personName(s,p.id),p.cls||TT.ROLES[p.role],p.id.slice(-4)].join(' · ')
 const api=async data=>{
  if(!active())throw Error('관리자로 다시 접속하세요.')
  if(store.mode==='cloud')return store.api(sid,data?'POST':'GET','/attendance',data)
  const key='tt-demo-attendance:'+sid
  let marks=JSON.parse(localStorage.getItem(key)||'[]')
  if(data){marks=marks.filter(m=>m.pid!==data.pid||m.date!==data.date);if(data.kind)marks.push(data);localStorage.setItem(key,JSON.stringify(marks))}
  return {marks}
 }
 root.textContent='기록을 불러오는 중…'
 let marks
 try{marks=(await api()).marks}catch(e){root.textContent=e.message;return}
 if(!active()){root.closest('dialog').close();return}
 root.innerHTML=`<style>.cvRow{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:14px 0}.cvRow>*{max-width:100%;min-height:38px}.cvTbl{border-collapse:collapse;width:100%;white-space:nowrap}.cvTbl td,.cvTbl th{padding:9px;text-align:right;border-bottom:1px solid #8999ab55}.cvTbl :first-child{text-align:left}</style>
 <div class="cvRow"><select aria-label="조회 기간"><option>학년도 전체</option><option>1학기 (3~8월)</option><option>2학기 (9~2월)</option><option>선택일이 속한 달</option><option>직접 선택</option></select>
 <input type="date" aria-label="시작일" value="${start}"> ~ <input type="date" aria-label="종료일" value="${end}">
 <input type="search" placeholder="교사 이름 또는 학급" aria-label="교사 검색"><button class="btn">CSV 저장</button></div>
 <p class="hint">오늘까지 시간표에 등록된 차시 기준입니다. 자습·없음은 빠진 수업에만 포함됩니다. 부재일은 같은 날 한 번만 세며 결근은 직접 등록한 날만 셉니다.</p>
 <details><summary style="cursor:pointer;padding:10px 0">하루 전체 부재·결근 등록 및 정정</summary>
 <div class="cvRow"><select aria-label="교사">${s.people.map(p=>'<option value="'+escape(p.id)+'">'+escape(label(p))+'</option>').join('')}</select>
 <input type="date" aria-label="부재일" max="${today}" value="${date>today?today:date}"><select aria-label="구분"><option>부재</option><option>결근</option><option value="">등록 취소</option></select><button class="btn primary">저장</button></div>
 <p role="status"></p></details><div id="cvTable" style="overflow:auto;max-height:44vh"></div><div id="cvDetail" style="overflow:auto"></div>`
 const [period,person,kind]=root.querySelectorAll('select'),[from,to,search,when]=root.querySelectorAll('input'),[csv,save]=root.querySelectorAll('button')
 if(pid&&s.people.some(p=>p.id===pid))person.value=pid
 const table=(rows,click)=>'<table class="cvTbl">'+rows.map((r,i)=>'<tr>'+r.map((v,j)=>!i?'<th>'+escape(v)+'</th>':'<td>'+(!j&&click?'<button class="btn sm" data-index="'+(i-1)+'">'+escape(v)+'</button>':escape(v))+'</td>').join('')+'</tr>').join('')+'</table>'
 let rows,selected=''
 function draw(){
 const list=summarize(s,marks,from.value,to.value).filter(r=>label(r.p).includes(search.value.trim())).sort((a,b)=>b.done.size-a.done.size||label(a.p).localeCompare(label(b.p),'ko'))
 rows=[['교사 · 소속 · ID','보결 차시','빠진 차시','부재일','결근일','예정 보결'],...list.map(r=>[label(r.p),r.done.size,r.out.size,r.dates.size,r.abs.size,r.future.size])]
 const grid=root.querySelector('#cvTable'),detail=root.querySelector('#cvDetail')
 detail.innerHTML=''
 csv.disabled=!from.value||!to.value||from.value>to.value
 if(csv.disabled){grid.textContent='조회 기간을 확인하세요.';return}
 grid.innerHTML=table(rows,true)
 function show(r){selected=r.p.id;person.value=selected;detail.innerHTML='<h3>'+escape(label(r.p))+'</h3>'+(r.detail.length?table([['날짜','교시','학급','구분','상대 교사 / 처리'],...r.detail.sort((a,b)=>b[0].localeCompare(a[0]))]):'이 기간에 기록이 없습니다.');detail.scrollIntoView({block:'nearest'})}
 grid.querySelectorAll('button').forEach(b=>b.onclick=()=>show(list[b.dataset.index]))
 const current=list.find(r=>r.p.id===selected);if(current)show(current)
 }
 period.onchange=()=>{
 const m=date.slice(0,7),last=new Date(Date.UTC(+m.slice(0,4),+m.slice(5),0)).toISOString().slice(0,10)
 ;[from.value,to.value]=[[start,end],[start,year+'-08-31'],[year+'-09-01',end],[m+'-01',last],[from.value,to.value]][period.selectedIndex];draw()
 }
 from.onchange=to.onchange=()=>{period.selectedIndex=4;draw()};search.oninput=draw
 save.onclick=async()=>{
 const status=root.querySelector('[role=status]')
 if(!when.value||when.value>today||!person.value){status.textContent='교사와 오늘까지의 날짜를 선택하세요.';return}
 save.disabled=true
 try{marks=(await api({pid:person.value,date:when.value,kind:kind.value})).marks;selected=person.value;draw();status.textContent='저장했습니다.'}catch(e){status.textContent=e.message}finally{save.disabled=false}
 }
 csv.onclick=()=>{
 const content=rows.map(r=>r.map(v=>'"'+String(v).replace(/^([\s]*[=+@-])/,"'$1").replace(/"/g,'""')+'"').join(',')).join('\r\n')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+content],{type:'text/csv;charset=utf-8'}));a.download='보결현황_'+from.value+'_'+to.value+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 }
 draw()
}
function pending(s,idx,marks,date){
 const dow=new Date(date+'T00:00:00Z').getUTCDay(),out=[]
 for(const m of marks.filter(m=>m.date===date)){
  const slots=idx.personDay[m.pid]?.[dow]||[]
  const count=new Set(slots.filter(q=>!(s.subs||[]).some(v=>v.date===date&&v.cls===q.cls&&v.p===q.p)).map(q=>q.cls+'|'+q.p)).size
  if(count)out.push({pid:m.pid,count})
 }
 return out
}
async function notice(s,idx,store,sid,go){
 const el=document.getElementById('cvPending')
 if(!el||el.dataset.loaded)return
 el.dataset.loaded='1'
 try{
 const marks=store.mode==='cloud'?(await store.api(sid,'GET','/attendance')).marks:JSON.parse(localStorage.getItem('tt-demo-attendance:'+sid)||'[]')
 const missing=pending(s,idx,marks,day())
 if(missing.length){
 const b=document.createElement('button')
 b.className='btn primary'
 b.textContent='오늘 미배정 보결 '+missing.reduce((sum,x)=>sum+x.count,0)+'건 · 배정하기'
 b.onclick=()=>go(missing[0].pid,day());el.append(b)
 }
 }catch{el.textContent='오늘 미배정 현황을 불러오지 못했습니다.'}
}
return {open,bulk,summarize,pending,notice,absent,refresh}
})()
