// Homepage report https://www.websitecarbon.com/website/pablocuadra-net/ dated 2026-12-16.
// Original Website Carbon Badges 1.1.3, Wholegrain Digital, GPL-3.0-or-later.
// Source https://unpkg.com/website-carbon-badges@1.1.3/b.min.js · see carbon-license.txt.
// The build inserts the unmodified renderer with a scoped URL and validated cache.
;(async()=>{
 const box=document.querySelector('#wcb')
 if(!box)return
 const url='https://pablocuadra.net/'
 const target=encodeURIComponent(url),key='wcb_'+target
 const fallback={c:0.02,p:96}
 function number(x){return (typeof x==='number'||typeof x==='string'&&x.trim()!=='')&&Number.isFinite(+x)&&+x>=0}
 const valid=r=>r&&number(r.c)&&number(r.p)&&+r.p<=100
 function show(r,isReport){
  const cached=JSON.stringify({c:Number(r.c),p:Number(r.p),t:Date.now()})
  box.replaceChildren()
  box.classList.toggle('wcb-d',document.documentElement.classList.contains('dark'))
  ;(function(window,localStorage){
   /* ORIGINAL_BADGE */
  })({location:{href:url},fetch:true},{getItem:()=>cached})
  box.querySelector('#wcb_a').href='https://www.websitecarbon.com/website/pablocuadra-net/'
  box.title=(document.documentElement.lang==='de'?'Schätzung für die Startseite':'Homepage estimate')+(isReport?' · 16.12.2026':'')
 }
 let cached
 try{cached=JSON.parse(localStorage.getItem(key))}catch{}
 const ok=valid(cached)
 show(ok?cached:fallback,!ok)
 if(ok&&Date.now()-cached.t<86400000)return
 if(!['pablocuadra.net','www.pablocuadra.net','pacman-nica.github.io'].includes(location.hostname))return
 try{
  const res=await fetch('https://api.websitecarbon.com/b?url='+target,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(7000)})
  if(!res.ok)return
  const r=await res.json()
  if(!valid(r))return
  show(r,false)
  localStorage.setItem(key,JSON.stringify({c:+r.c,p:+r.p,t:Date.now()}))
 }catch{/* retain the verified report or the last successful measurement */}
})()
