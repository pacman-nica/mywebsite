// All pages use the same homepage measurement, never a private URL or a login fragment.
;(async()=>{
 const box=document.getElementById('wcb')
 if(!box)return
 const de=document.documentElement.lang==='de'
 const target=encodeURIComponent('https://pablocuadra.net/')
 const key='wcb_'+target
 box.innerHTML='<div id="wcb_p"><a id="wcb_g" href="https://www.websitecarbon.com/website/pablocuadra-net/" target="_blank" rel="noopener noreferrer"></a><a id="wcb_a" href="https://www.websitecarbon.com/website/pablocuadra-net/" target="_blank" rel="noopener noreferrer">Website Carbon</a></div><span id="wcb_2"></span>'
 const value=box.querySelector('#wcb_g'),note=box.querySelector('#wcb_2')
 const valid=r=>r&&Number.isFinite(+r.c)&&+r.c>=0&&r.c!=null&&r.c!==''&&Number.isFinite(+r.p)&&+r.p>=0&&+r.p<=100
 function show(r){
  value.textContent=r.c+' g CO₂ / '+(de?'Aufruf':'view')
  note.textContent=de?'Startseite · sauberer als '+r.p+' %':'Homepage · cleaner than '+r.p+'%'
 }
 value.textContent=de?'Messbericht ↗':'Report ↗'
 note.textContent=de?'Startseite':'Homepage'
 if(!['pablocuadra.net','www.pablocuadra.net','pacman-nica.github.io'].includes(location.hostname))return
 let cached
 try{cached=JSON.parse(localStorage.getItem(key))}catch{}
 if(valid(cached)){
  show(cached)
  if(Date.now()-cached.t<86400000)return
 }
 try{
  const res=await fetch('https://api.websitecarbon.com/b?url='+target,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(7000)})
  if(!res.ok)throw Error()
  const data=await res.json()
  if(!valid(data))throw Error()
  show(data)
  try{localStorage.setItem(key,JSON.stringify({c:data.c,p:data.p,t:Date.now()}))}catch{}
 }catch{if(valid(cached))note.textContent=de?'Startseite · letzter Messwert':'Homepage · last result'}
})()
