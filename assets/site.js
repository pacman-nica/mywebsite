const $=s=>document.querySelector(s)
const {root,home}=document.body.dataset
const language=document.documentElement.lang
const translate=(...values)=>values[['de','en'].indexOf(language)]
function theme(dark){
 document.documentElement.classList.toggle('dark',dark)
 $('#wcb').classList.toggle('wcb-d',dark)
 $('#theme').setAttribute('aria-pressed',String(dark))
}
const system=matchMedia('(prefers-color-scheme:dark)')
const sync=()=>{
 try{theme(localStorage.theme?localStorage.theme==='dark':system.matches)}
 catch{theme(system.matches)}
}
sync()
system.onchange=sync
$('#theme').onclick=()=>{
 const dark=!document.documentElement.classList.contains('dark')
 theme(dark)
 try{localStorage.theme=dark?'dark':'light'}catch{}
}
function menu(on){
 $('#menu').setAttribute('aria-expanded',on)
 $('#nav').classList.toggle('open',on)
}
$('#menu').onclick=()=>menu(!$('#nav').classList.contains('open'))
document.addEventListener('click',e=>{
 if(!e.target.closest('#menu,nav'))menu(false)
 if(!e.target.closest('#lang'))$('#lang').open=false
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){menu(false);$('#lang').open=false}
})
if($('#clock')){
 const clock=()=>$('#clock').textContent=new Date().toLocaleTimeString('de-DE',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit'})+(language==='de'?' Uhr':'')
 clock();setInterval(clock,10000)
}
const picker=$('.tag-picker')
if(picker){
 const options=[...picker.querySelectorAll('[data-tag]')]
 const active=new Set()
 const setPressed=(button,on)=>button.setAttribute('aria-pressed',String(on))
 const resetDraft=()=>options.forEach(b=>setPressed(b,active.has(b.dataset.tag)))
 picker.ontoggle=resetDraft
 options.forEach(b=>b.onclick=()=>setPressed(b,b.getAttribute('aria-pressed')!=='true'))
 $('#clear-tags').onclick=()=>options.forEach(b=>setPressed(b,false))
 function render(){
  const chips=$('#selected-tags')
  chips.replaceChildren()
  for(const tag of active){
   const chip=document.createElement('button')
   chip.textContent=tag+' ×'
   chip.setAttribute('aria-label',translate('Entfernen','Remove','Quitar')+' '+tag)
   chip.onclick=()=>{active.delete(tag);render();$('#more').focus()}
   chips.append(chip)
  }
  let count=0
  document.querySelectorAll('.card').forEach(c=>{
   const tags=JSON.parse(c.dataset.tags)
   c.hidden=![...active].every(s=>tags.includes(s))
   if(!c.hidden)count++
  })
  $('#matches').textContent=active.size?translate('Treffer','Results','Resultados')+' · '+count:''
 }
 $('#apply-tags').onclick=()=>{
  active.clear()
  for(const b of options)if(b.getAttribute('aria-pressed')==='true')active.add(b.dataset.tag)
  render()
  picker.open=false
  $('#more').focus()
 }
 document.addEventListener('click',event=>{
  if(!picker.contains(event.target))picker.open=false
 })
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&picker.open){picker.open=false;$('#more').focus()}
 })
}
const contact=$('#contact')
if(contact)contact.onsubmit=async event=>{
 event.preventDefault()
 const send=contact.querySelector('button')
 if(!contact.hasAttribute('action')||send.disabled)return
 const notice=$('#delivery')
 const data=new URLSearchParams(new FormData(contact))
 send.disabled=true
 notice.classList.remove('error')
 notice.textContent=translate('Wird gesendet …','Sending …','Enviando …')
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),20000)
 try{
  const response=await fetch(contact.action,{
   method:'POST',credentials:'omit',referrerPolicy:'no-referrer',body:data,signal:controller.signal
  })
  if(!response.ok)throw Error('Submission failed')
  const result=await response.json()
  if(result.ok!==true||result.status!=='sent')throw Error('Invalid submission')
  contact.reset()
  notice.textContent=translate('Vielen Dank für deine Nachricht! Ich melde mich so schnell wie ich kann.','Thank you for your message! I’ll get back to you as soon as I can.','¡Gracias por tu mensaje! Te responderé lo antes posible.')
 }catch{
  notice.classList.add('error')
  notice.textContent=translate('Der Versand konnte nicht bestätigt werden. Deine Eingaben sind noch da. Bitte versuche es später erneut.','Sending could not be confirmed. Your text is still here. Please try again later.','No se pudo confirmar el envío. Tus datos siguen aquí. Inténtalo más tarde.')
 }finally{
  clearTimeout(timer)
  send.disabled=false
 }
}
const input=$('#dialog input')
const normalize=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
input.oninput=()=>{
 const results=$('#results')
 results.replaceChildren()
 const terms=normalize(input.value).trim().split(/\s+/)
 for(const entry of window.catalog||[]){
  if(!terms.every(q=>normalize(entry.title+' '+entry.text).includes(q)))continue
  const el=document.createElement('a')
  el.textContent=entry.title
  el.href=root+entry.path+(location.protocol==='file:'?'index.html':'')
  results.append(el)
 }
 if(!results.children.length)results.textContent=translate('Keine Treffer','No matches','Sin resultados')
}
$('#find').onclick=()=>{
 $('#dialog').showModal()
 if(window.catalog)return input.oninput()
 const script=document.createElement('script')
 script.src=home+'index.js'
 script.onload=input.oninput
 document.head.append(script)
}
if(location.protocol==='file:'){
 document.querySelectorAll('a[href$="/"]').forEach(el=>{if(el.protocol==='file:')el.href+='index.html'})
}

// Revalidate only project metadata, including pages restored by the back button.
const metadata=document.querySelectorAll('small[data-project]')
if(metadata.length&&location.protocol!=='file:'){
 let pending=false
 async function syncProjects(){
  if(pending||document.hidden)return
  pending=true
  try{
   const response=await fetch(home+'project-state.json?v='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(8000)})
   if(!response.ok)return
   const state=await response.json()
   for(const node of metadata){
    const value=state[node.dataset.project]
    if(!value||typeof value.status!=='string'||typeof value.date!=='string')continue
    node.replaceChildren()
    if(value.status){
     const dot=document.createElement('b');dot.className='dot'
     node.append(dot,' '+value.status)
    }
    if(value.date){
     const time=document.createElement('time')
     time.dateTime=value.date;time.textContent=value.date.split('-').reverse().join('.')
     node.append(value.status?' · ':'',time)
    }
   }
  }catch{/* keep the statically rendered data offline */}
  finally{pending=false}
 }
 window.addEventListener('pageshow',syncProjects)
 document.addEventListener('visibilitychange',syncProjects)
}
