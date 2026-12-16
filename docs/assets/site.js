const $=s=>document.querySelector(s)
const {root,home}=document.body.dataset
const language=document.documentElement.lang
const translate=(...values)=>values[['de','en','es'].indexOf(language)]
function theme(dark){
 document.documentElement.classList.toggle('dark',dark)
 $('#theme').setAttribute('aria-pressed',String(dark))
}
const system=matchMedia('(prefers-color-scheme:dark)')
const sync=()=>theme(localStorage.theme?localStorage.theme==='dark':system.matches)
sync()
system.onchange=sync
$('#theme').onclick=()=>{
 localStorage.theme=document.documentElement.classList.contains('dark')?'light':'dark'
 sync()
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
const activeTags=new Set()
if($('#more'))$('#more').onclick=()=>{
 $('#extra').hidden=!$('#extra').hidden
 $('#more').setAttribute('aria-expanded',!$('#extra').hidden)
}
document.querySelectorAll('[data-tag]').forEach(button=>button.onclick=()=>{
 const tag=button.dataset.tag
 if(!tag)activeTags.clear()
 else if(activeTags.has(tag))activeTags.delete(tag)
 else activeTags.add(tag)
 document.querySelectorAll('[data-tag]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tag?activeTags.has(b.dataset.tag):!activeTags.size))
 let count=0
 document.querySelectorAll('.card').forEach(c=>{
  const tags=JSON.parse(c.dataset.tags)
  c.hidden=![...activeTags].every(s=>tags.includes(s))
  if(!c.hidden)count++
 })
 $('#matches').textContent=activeTags.size?translate('Treffer','Results','Resultados')+' · '+count+' — '+[...activeTags].join(' + '):''
})
if($('#contact:not([action])'))$('#contact').onsubmit=e=>e.preventDefault()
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
if(document.body.hasAttribute('data-server'))import('./members.js')
