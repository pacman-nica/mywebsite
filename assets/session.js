// A tab-scoped session. The server independently checks the inactivity limit on every action.
const siteSession=(()=>{
 const endpoint=document.currentScript.dataset.endpoint
 const key='pc-session-v33', limit=12*60*60*1000
 let session=null,timer,flush,lastSent=0
 const de=document.documentElement.lang==='de'
 const signOut=document.createElement('button')
 signOut.type='button'
 signOut.className='session-logout'
 signOut.textContent=de?'Abmelden':'Sign out'
 signOut.hidden=true
 const panel=document.querySelector('#panel')
 if(panel)document.querySelector('.brand').after(signOut)
 else document.querySelector('#account')?.after(signOut)
 signOut.onclick=async()=>{
  if(panel?.inert)return
  const token=current()
  if(!token)return
  if(panel?.querySelector('textarea')&&!confirm(de?'Abmelden und nicht gespeicherte Änderungen verwerfen?':'Sign out and discard unsaved changes?'))return
  clear()
  dispatchEvent(new Event('pc-logout'))
  try{
   const response=await fetch(endpoint,{method:'POST',body:JSON.stringify({action:'logout',token}),credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,signal:AbortSignal.timeout(15000)})
   const result=await response.json()
   if(!result.data&&result.error!=='expired')throw Error()
  }catch{
   if(!session)alert(de?'In diesem Tab abgemeldet. Die Abmeldung beim Server konnte nicht bestätigt werden.':'Signed out in this tab. The server could not confirm sign-out.')
  }
 }
 function clear(){
  session=null
  signOut.hidden=true
  clearTimeout(timer);clearTimeout(flush)
  try{sessionStorage.removeItem(key)}catch{}
 }
 function current(){
  if(session&&session.last+limit<=Date.now()){
   clear()
   dispatchEvent(new Event('pc-expired'))
  }
  return session?.token||''
 }
 function persist(){
  signOut.hidden=false
  try{sessionStorage.setItem(key,JSON.stringify(session))}catch{}
  clearTimeout(timer)
  timer=setTimeout(current,Math.max(1,session.last+limit-Date.now()+10))
 }
 function start(token){
  clear()
  session={token,last:Date.now()}
  lastSent=session.last
  persist()
 }
 async function send(){
  clearTimeout(flush)
  const token=current()
  if(!token||!endpoint||session.last<=lastSent)return
  const stamp=lastSent=session.last
  try{
   const response=await fetch(endpoint,{method:'POST',body:JSON.stringify({action:'touch',token}),credentials:'omit',referrerPolicy:'no-referrer',keepalive:true})
   const result=await response.json()
   if(session?.token!==token)return
   if(result.error==='expired'){clear();dispatchEvent(new Event('pc-expired'))}
   else if(!result.data)throw Error()
  }catch{if(session?.token===token&&lastSent===stamp)lastSent=0}
 }
 function activity(e){
  if(!e.isTrusted||document.hidden||!current())return
  const now=Date.now()
  if(now===session.last)return
  session.last=now
  persist()
  clearTimeout(flush)
  if(now-lastSent>90000)send()
  else flush=setTimeout(send,3000)
 }
 function restore(){
  try{session=JSON.parse(sessionStorage.getItem(key))}catch{session=null}
  if(!session||!Number.isFinite(session.last)||!/^[-\w]{43}$/.test(session.token)){clear();return}
  lastSent=session.last
  if(current())persist()
 }
 restore()
 for(const type of ['pointerdown','keydown','wheel','touchstart','input'])addEventListener(type,activity,{capture:true,passive:true})
 addEventListener('pagehide',send)
 addEventListener('pageshow',event=>{
  if(event.persisted){
   restore()
   if(document.querySelector('#panel'))location.reload()
  }
 })
 document.addEventListener('visibilitychange',()=>document.hidden?send():current())
 return {start,current,clear}
})()
