window.Access=(()=>{
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),x=>x.toString(16).padStart(2,'0')).join('')
const saved=(store,key)=>store.getItem(key)||((store.setItem(key,random())),store.getItem(key))
const device=()=>/Android|iPhone|iPad/.test(navigator.userAgent)?'모바일':navigator.platform+' · '+(/Edg/.test(navigator.userAgent)?'Edge':/Chrome/.test(navigator.userAgent)?'Chrome':/Firefox/.test(navigator.userAgent)?'Firefox':'웹')
const style=document.createElement('style')
style.textContent=`
dialog.sec{background:var(--card,Canvas);color:var(--ink,CanvasText);border:1px solid #91a4b866;border-radius:20px;width:min(94vw,780px);padding:clamp(16px,3vw,30px);max-height:91dvh;overflow:auto;box-sizing:border-box;box-shadow:0 22px 80px #102f4930}
.sec::backdrop{background:#122d49aa;backdrop-filter:blur(5px)}
.sec h2,.sec h3{margin:0 0 12px;line-height:1.4}.sec h3{margin-top:18px;font-size:16px}
.sec small{opacity:.82}.sec p{margin:10px 0;line-height:1.6;overflow-wrap:anywhere}
.sec .line{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:10px 0}
.sec label{display:flex;gap:7px;align-items:center;min-height:38px;flex-wrap:wrap}
.sec input:not([type=checkbox]),.sec select{border:1px solid #91a4b888;border-radius:9px;padding:9px;color:inherit;background:transparent;min-height:42px;min-width:0;max-width:100%;box-sizing:border-box}
.sec [role=alert]{color:var(--bad-ink,#ba4135)}.sec section{border-top:1px solid #8397ae50;margin-top:16px;padding-top:10px}
.sec table{width:100%;border-collapse:collapse;font-size:14px}.sec td,.sec th{border:1px solid #8397ae50;padding:9px;text-align:center}
.sec .wide{width:100%}.sec .tagline{color:var(--brand-ink,#2466b4);font-weight:700;letter-spacing:.05em;font-size:13px}
html.guarded [data-act^=pub-],html.noExcel [data-act=export][data-kind=xlsx]{display:none!important}
`
document.head.append(style)
function modal(gate=false){
 const d=document.createElement('dialog');d.className='sec'
 if(gate)d.oncancel=e=>e.preventDefault()
 document.body.append(d);d.onclose=()=>d.remove();d.showModal();return d
}
const home=()=>{location.hash='/';location.reload()}
function forget(sid){for(const storage of [sessionStorage,localStorage])storage.removeItem('tt-tok-'+sid)}
function tokens(sid){try{return JSON.parse(sessionStorage.getItem('tt-tok-'+sid)||localStorage.getItem('tt-tok-'+sid)||'{}')}catch{return {}}}
function set(sid,pid,token,days=0){
 const prev=tokens(sid)
 if(!token&&!prev[pid])return
 forget(sid)
 if(token)(days?localStorage:sessionStorage).setItem('tt-tok-'+sid,JSON.stringify({[pid]:token}))
}
function lock(sid){
 if(active!==sid)return
 active=null;const token=Object.values(tokens(sid))[0];forget(sid)
 if(token)fetch('/api/s/'+sid+'/logout',{method:'POST',body:JSON.stringify({token}),keepalive:true}).catch(()=>{})
 document.body.replaceChildren();location.reload()
}
let active=null,last=Date.now(),idle=60,sent=0
for(const k of ['pointerdown','keydown','scroll','touchstart'])addEventListener(k,()=>{if(active&&idle&&Date.now()-last>=idle*60000)return lock(active);last=Date.now()},{capture:true,passive:true})
setInterval(async()=>{
 if(!active)return
 const sid=active
 if(idle&&Date.now()-last>=idle*60000)return lock(sid)
 if(last<=sent)return
 sent=Date.now()
 try{idle=(await current.api(sid,'POST','/touch',{})).idle}catch(e){if(e.status===401)lock(sid)}
},15000)
addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
addEventListener('storage',e=>{if(active&&e.key==='tt-tok-'+active)location.reload()})
let current
async function enter(store,sid,pending){
 document.documentElement.classList.add('guarded')
 const info=await store.api(sid,'GET','/entry')
 const result=await store.api(sid,'GET','/check')
 const start=(pid,days)=>{active=sid;current=store;idle=result.idle;sent=0;last=Date.now();return {pid:pid==='_admin'?null:pid,admin:pid==='_admin',simple:false}}
 if(result.pids.length&&!pending)return start(result.pids[0])
 async function login(pid,code,days){
   const client=saved(sessionStorage,'tt-client')
   const r=await store.api(sid,'POST','/login',{pid,code,days,client,key:info.mode==='device'?saved(localStorage,'tt-device-'+sid):'',device:device()})
   if(!r.ok)throw Error('인증코드를 확인하세요.')
   set(sid,r.pid,r.token,days);return start(r.pid)
 }
 let message=''
 if(pending)try{return await login(pending.pid,pending.code,0)}catch(e){message=e.message}
 if(result.pids.length&&!message)return start(result.pids[0])
 const d=modal(true);d.style.width='min(94vw,430px)'
 d.innerHTML=`<div class="tagline">함께 짜는 시간표 · ${esc(sid)}</div><h2 style="margin-top:12px">시간표 열람 인증</h2>
 <p>${info.locked?'비상 잠금 중입니다. 학교관리자만 입장할 수 있습니다.':info.mode==='device'?'처음 사용하는 기기는 학교관리자 승인이 필요합니다.':'학교에서 발급한 인증코드를 입력하세요.'}</p>
 <form><select class="wide" aria-label="로그인 유형" name="who">${info.locked?'':'<option value="">교사 · 강사</option>'}<option value="_admin">학교관리자</option></select>
 <div class="line"><input style="flex:1" required type="password" name="code" autocomplete="current-password" placeholder="인증코드" aria-label="인증코드"><button type="button" class="btn">보기</button></div>
 <select class="wide" name="days" aria-label="로그인 유지"><option value="0">공용 기기 · 탭을 닫으면 로그아웃</option>${[1,7,30].map(x=>'<option value="'+x+'">개인 기기 · '+x+'일간 유지</option>').join('')}</select>
 <p role="alert">${esc(message)}</p><button class="btn primary wide" type="submit">인증하고 입장하기</button></form>
 <div class="line"><button class="btn" id="secBack">학교 선택</button>${['common','open'].includes(info.mode)?'<button class="btn" id="guest">학급 시간표 열람</button>':''}</div>`
 const f=d.querySelector('form');f.code.focus()
 f.querySelector('button').onclick=e=>{const visible=f.code.type==='password';f.code.type=visible?'text':'password';e.target.textContent=visible?'숨기기':'보기'}
 d.querySelector('#secBack').onclick=home
 if(d.querySelector('#guest'))d.querySelector('#guest').onclick=()=>read(store,sid,'')
 return new Promise(resolve=>{f.onsubmit=async e=>{
   e.preventDefault();const button=f.querySelector('[type=submit]');button.disabled=true
   try{const me=await login(f.who.value,f.code.value,+f.days.value);d.close();resolve(me)}
   catch(err){f.querySelector('[role=alert]').textContent=err.message;button.disabled=false;f.code.select()}
 }})
}
async function read(store,sid,key){
 const d=modal(true)
 d.innerHTML='<h2>학급 시간표</h2><div class="result"></div><p role="alert"></p><button class="btn">돌아가기</button>'
 d.querySelector('button').onclick=()=>key?home():d.close()
 const root=d.querySelector('.result'),error=d.querySelector('[role=alert]')
 let password='',timer
 d.addEventListener('close',()=>clearTimeout(timer))
 async function show(cls){
  try{
   error.textContent=''
   const r=await store.api(sid,'POST','/read',{key,cls,password})
   if(r.password){
    root.innerHTML='<form class="line"><input required type="password" placeholder="열람 비밀번호" aria-label="열람 비밀번호"><button class="btn primary">열기</button></form>'
    root.querySelector('form').onsubmit=e=>{e.preventDefault();password=root.querySelector('input').value;show()};return
   }
   if(r.classes){root.innerHTML='<div class="line">'+r.classes.map(c=>'<button class="btn">'+esc(c)+'</button>').join('')+'</div>';root.querySelectorAll('button').forEach(b=>b.onclick=()=>show(b.textContent));return}
   const days=Math.max(5,...r.entries.map(x=>x.day||0)),periods=Math.max(6,...r.entries.map(x=>x.period||0))
   const range=n=>Array.from({length:Math.min(n,10)},(_,i)=>i+1)
   root.innerHTML='<h3>'+esc(r.name)+' · '+esc(r.cls)+'</h3><div style="overflow:auto"><table><tr><th>교시</th>'+range(days).map(day=>'<th>'+'일월화수목금토'[day]+'</th>').join('')+'</tr>'+range(periods).map(n=>'<tr><th>'+n+'</th>'+range(days).map(day=>'<td>'+r.entries.filter(x=>x.day===day&&x.period===n).map(x=>esc(x.subject)+(x.teacher?'<br><small>'+esc(x.teacher)+'</small>':'')).join('<br>')+'</td>').join('')+'</tr>').join('')+'</table></div>'
   clearTimeout(timer)
   if(d.open)timer=setTimeout(()=>show(r.cls),60000)
  }catch(e){if(!root.querySelector('form'))root.replaceChildren();error.textContent=e.message}
 }
 await show()
}
async function manage(store,sid,school){
 const d=modal();d.innerHTML='<div class="line" style="justify-content:space-between"><h2>열람 보안</h2><button class="btn">닫기</button></div><p role="alert"></p><main>불러오는 중…</main>'
 d.querySelector('button').onclick=()=>d.close()
 const root=d.querySelector('main'),error=d.querySelector('[role=alert]')
 let state
 const who=id=>{const x=state.people.find(p=>p.id===id);return id==='_admin'?'학교관리자':x?[x.name,x.cls||window.TT.ROLES[x.role],id.slice(-4)].join(' · '):'이전 교사'}
 const check=(key,label,yes=state[key])=>'<label><input type="checkbox" name="'+key+'" '+(yes?'checked':'')+'>'+label+'</label>'
 const btn=(op,label,key='')=>'<button type="button" class="btn sm" data-op="'+op+'" data-key="'+esc(key)+'">'+label+'</button>'
 const opts=(items,value)=>items.map(([k,v])=>'<option value="'+esc(k)+'" '+(k===value?'selected':'')+'>'+esc(v)+'</option>').join('')
 async function update(data){
  try{
   error.textContent=''
   state=await store.api(sid,data?'POST':'GET','/security',data?{...data,rev:state.rev}:undefined)
   if(data?.op==='all')return lock(sid)
   if(data?.op==='rotate'){window.TT.A.set.codes=await store.getCodes(sid);window.TT.A.set.codesFor=sid}
   render()
   if(data)window.TT.toast('보안 설정을 반영했습니다.')
  }catch(e){error.textContent=e.message;d.scrollTop=0}
 }
 function render(){
  const p=state
  root.innerHTML=`<form id="rules">
  <div class="line"><label>열람 방식<select name="mode">${opts([['personal','개인 인증'],['device','개인 인증 + 기기 승인'],['common','학급 시간표 공통 비밀번호'],['open','학급 시간표 전체 공개']],p.mode)}</select></label>
  <label>자동 잠금<select name="idle">${opts([[30,'30분'],[60,'1시간'],[120,'2시간'],[0,'사용 안 함']],p.idle)}</select></label></div>
  <input name="password" type="password" autocomplete="new-password" placeholder="공통 비밀번호 8자 이상" aria-label="공통 비밀번호">
  <p class="hint">공통·전체 공개는 모든 학급의 과목만 보여 줍니다. 로그인 유지 기간 중에도 사용하지 않으면 자동 잠금됩니다.</p>
  ${check('locked','비상 잠금 · 학교관리자만 허용')}
  <h3>교직원 열람 범위</h3>
  <div class="line">${check('teacherAll','교사 전체 시간표')}${check('teacherRooms','교사 특별실')}${check('teacherExcel','교사 엑셀 저장')}${check('ownStats','교사 본인 보결 통계')}</div>
  <div class="line">${check('instructorAll','강사 전체 시간표')}${check('instructorRooms','강사 특별실')}</div>
  <button class="btn primary">보안 설정 저장</button></form>
  <section><h3>로그인 기기와 접근 권한</h3>
  ${p.devices.map(x=>'<div class="line">'+esc(who(x.pid))+' · '+esc(x.device)+' · '+esc(x.id.slice(-6))+' '+(x.ok?'승인됨':btn('approve','승인',x.id))+btn('forget','기기 삭제',x.id)+'</div>').join('')||'<p class="hint">등록된 기기가 없습니다.</p>'}
  <div class="line"><select id="person" aria-label="접근 관리 교사">${opts(p.people.map(x=>[x.id,who(x.id)+(p.disabled.includes(x.id)?' · 차단됨':'')]))}</select>
  ${btn('revoke','로그아웃')}${btn('block','차단')}${btn('allow','차단 해제')}</div>
  <div class="line">${btn('all','모든 기기 로그아웃')}${btn('rotate','교직원 코드 일괄 재발급')}</div><small>학년도 변경 시 교직원 코드는 유지됩니다. 재발급하면 기존 개인 링크와 기기 승인이 만료됩니다.</small></section>
  <section><h3>학생·학부모용 학급 링크</h3>
  <form id="share"><div class="line"><select name="cls" aria-label="공개 학급">${opts(window.TT.classList(school).map(x=>[x.id,x.id]))}</select>
  <label>시작<input type="date" name="start"></label><label>종료<input type="date" name="end"></label></div>
  <div class="line">${check('final','확정 후에만 공개',true)}${check('names','교사 실명 표시',false)}<input name="password" aria-label="학급 비밀번호" type="password" placeholder="선택 · 비밀번호 6자 이상" autocomplete="new-password"></div>
  <button class="btn primary">링크 발급 · 교체</button></form>
  <p class="hint">재발급하면 이전 링크가 만료됩니다. 학기와 학년도가 바뀌면 링크가 폐기됩니다.</p>
  ${p.links.map(x=>'<div class="line">'+esc(x.cls)+' · '+esc(x.start||'시작일 없음')+' ~ '+esc(x.end||'종료일 없음')+(x.password?' · 암호':'')+(x.names?' · 실명':'')+(x.final?' · 확정 후':'')+btn('qr','링크 · QR',x.key)+btn('unshare','폐기',x.key)+'</div>').join('')}<div id="shareOut"></div></section>
  <section><details><summary>접속·보안 기록 · 최근 90일 이내 최대 4,000건</summary><div style="max-height:300px;overflow:auto">${p.logs.map(x=>'<p>'+esc(new Date(x.at).toLocaleString('ko-KR'))+' · '+esc(who(x.pid))+' · '+esc(x.device)+' · '+esc(x.event)+'</p>').join('')}</div></details></section>`
  for(const form of root.querySelectorAll('form'))form.onsubmit=e=>{
    e.preventDefault();const data=Object.fromEntries(new FormData(form))
    data.op=form.id==='rules'?'save':'share'
    if(data.idle)data.idle=+data.idle
    if(data.op==='save'&&['open','common'].includes(data.mode)&&!confirm('학교의 모든 학급 과목표를 외부 열람용으로 제공할까요?'))return
    if(data.op==='share'&&p.links.some(x=>x.cls===data.cls)&&!confirm('기존 학급 링크를 폐기하고 교체할까요?'))return
    update(data)
  }
  root.querySelectorAll('[data-op]').forEach(b=>b.onclick=async()=>{
    const {op,key}=b.dataset
    if(op==='qr'){
     const url=location.origin+location.pathname+'#/s/'+sid+'/share/'+key
     const out=root.querySelector('#shareOut')
     out.innerHTML='<p><a target="_blank" rel="noopener" href="'+esc(url)+'">'+esc(url)+'</a></p><button class="btn">복사</button>'
     out.querySelector('button').onclick=()=>navigator.clipboard.writeText(url).then(()=>window.TT.toast('링크를 복사했습니다.'))
     try{const img=new Image();img.width=180;img.src=await window.TT.qrDataUrl(url);out.append(img)}catch{out.append(' QR 생성 실패 · 위 링크를 사용하세요.')}
     return
    }
    if(['block','rotate','all','unshare','forget','revoke'].includes(op)&&!confirm(b.textContent+' 작업을 진행할까요?'+(op==='rotate'?' 모든 교직원의 코드와 개인 링크가 변경됩니다.':'')))return
    update({op,key,pid:root.querySelector('#person').value})
  })
 }
 await update()
}
function stats(s,pid){
 const d=modal(),today=new Date(Date.now()+32400000).toISOString().slice(0,10),year=Number(s.year)||Number(today.slice(0,4))
 const count=new Set((s.subs||[]).filter(x=>x.kind==='보강'&&x.to===pid&&x.date<=today&&x.date>=year+'-03-01'&&x.date<(year+1)+'-03-01').map(x=>x.date+'|'+x.p))
 d.innerHTML='<h2>내 보결 현황</h2><p>'+year+'학년도 · 오늘까지 배정된 보결 '+count.size+'차시</p><button class="btn">닫기</button>'
 d.querySelector('button').onclick=()=>d.close()
}
return {manage,stats,enter,tokens,set,lock,read,leave:()=>{active=null}}
})()
