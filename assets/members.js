const lang=document.documentElement.lang
const t=(...values)=>values[['de','en'].indexOf(lang)]
const panel=document.querySelector('#panel'), notice=document.querySelector('#notice')
const endpoint=panel.dataset.endpoint
let token='', me, busy=false
let link=location.hash.slice(1)
if(link)history.replaceState(null,'',location.pathname)
try{document.documentElement.classList.toggle('dark',localStorage.theme==='dark'||(!localStorage.theme&&matchMedia('(prefers-color-scheme:dark)').matches))}catch{}
function add(parent,tag,text='',props={}){
 const el=document.createElement(tag)
 Object.assign(el,{textContent:text},props)
 parent.append(el);return el
}
function button(parent,label,fn,cls='btn'){
 return add(parent,'button',label,{type:'button',className:cls,onclick:()=>task(fn)})
}
function open(title){
 panel.replaceChildren()
 add(panel,'h1',title)
 notice.textContent=''
 scrollTo(0,0)
}
async function task(fn){
 if(busy)return
 busy=true
 panel.inert=true
 const logout=document.querySelector('.session-logout')
 if(logout)logout.disabled=true
 notice.textContent=t('Einen Moment …','One moment …','Un momento …')
 try{await fn()}catch(error){
  if(error.message==='expired'){siteSession.clear();token='';me=null;login()}
  const errors={
   busy:t('Der Server ist gerade beschäftigt. Bitte warte einige Sekunden und versuche es erneut.','The server is busy. Please try again in a few seconds.'),
   mail:t('Google konnte den Anmeldelink nicht versenden. Bitte versuche es später erneut.','Google could not send the sign-in email. Please try later.'),
   recent:t('Ein Link wurde gerade versendet. Prüfe deinen Posteingang und Spamordner. Nach einer Minute kannst du einen neuen Link anfordern.','A link was just sent. Check your inbox and spam folder. You can request another link after one minute.'),
   service:t('Fehler im Google-Skript. Bitte später erneut versuchen.','Google script error. Please try again later.'),
   timeout:t('Google hat nicht rechtzeitig geantwortet. Bei einer Anmeldung bitte zuerst das Postfach prüfen.','Google took too long to respond. If signing in, check your inbox first.'),
   network:t('Verbindung zum Anmeldedienst unterbrochen. Bitte prüfe deine Verbindung und bei einer Anmeldung auch dein Postfach.','Connection to the sign-in service failed. Check your network and your inbox.'),
   response:t('Unerwartete Antwort von Google. Bitte die Web-App-Bereitstellung prüfen.','Unexpected Google response. Please check the web app deployment.'),
   photo:'Bitte wähle gültige JPG-, PNG- oder WebP-Dateien bis 15 MB. Maximal 40 Bilder pro Beitrag.',
   expired:t('Link oder Sitzung abgelaufen. Fordere einen neuen Link an.','Link or session expired. Request a new link.','Enlace o sesión caducados. Solicita otro enlace.'),
   denied:t('Zugriff gesperrt.','Access denied.','Acceso denegado.'),
   limit:t('Versandlimit erreicht. Versuche es später erneut.','Mail limit reached. Try later.','Límite alcanzado. Inténtalo más tarde.'),
   conflict:'Der Eintrag wurde geändert oder das Kürzel ist vergeben. Bitte prüfe die aktuelle Version.',
   github:'GitHub ist nicht erreichbar. Bitte prüfe die Zugriffsrechte.',
   invalid:t('Bitte prüfe deine Eingaben.','Check your input.','Revisa tus datos.')
  }
  notice.textContent=errors[error.message]||t('Keine Bestätigung erhalten. Bitte prüfe deine Verbindung und den aktuellen Stand.','No confirmation. Check your connection and the current status.','Sin confirmación. Comprueba tu conexión y el estado actual.')
  notice.scrollIntoView({block:'center'})
 }finally{busy=false;panel.inert=false;if(logout)logout.disabled=false}
}
async function api(action,data={}){
 const res=await fetch(endpoint,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(35000),body:JSON.stringify({action,token,...data})}).catch(err=>{throw Error(err.name==='TimeoutError'?'timeout':'network')})
 if(!res.ok)throw Error([429,503].includes(res.status)?'busy':'response')
 const result=await res.json().catch(()=>{throw Error('response')})
 if(result.error||!result.data)throw Error(result.error)
 return result.data
}
function submit(form,label,fn){
 add(form,'button',label,{className:'btn primary',type:'submit'})
 form.onsubmit=e=>{e.preventDefault();task(fn)}
}
function field(parent,title,value='',props={},tag='input'){
 return add(add(parent,'label',title),tag,'',{value,...props})
}
function login(){
 open(t('Mein Profil','My profile','Mi perfil'))
 if(!endpoint){
  add(panel,'p',t('Die Anmeldung wird gerade eingerichtet.','Sign-in is being set up.','Estamos preparando el acceso.'))
  return
 }
 if(link){
  add(panel,'p',t('Bestätige die Anmeldung nur, wenn du den Link selbst angefordert hast.','Continue only if you requested this link.','Continúa solo si solicitaste el enlace.'))
  button(panel,t('Anmeldung bestätigen','Confirm sign-in','Confirmar acceso'),async()=>{
   const result=await api('verify',{token:link})
   token=result.session;siteSession.start(token);me=result.user;profile()
  },'btn primary')
  button(panel,t('Abbrechen','Cancel','Cancelar'),()=>{link='';login()})
  return
 }
 add(panel,'p',t('Mit deiner E-Mail-Adresse kannst du dich anmelden oder ein Gastprofil erstellen. Beim ersten Anmelden entsteht dein Profil.','Sign in by email. Your first sign-in creates a guest profile.','Entra con tu correo. Tu primer acceso crea un perfil de invitado.'))
 const form=add(panel,'form')
 const mail=field(form,t('E-Mail-Adresse','Email address','Correo electrónico'),'',{type:'email',required:true,autocomplete:'email',maxLength:200})
 submit(form,t('Anmeldelink senden','Send sign-in link','Enviar enlace'),async()=>{
  notice.textContent=t('Anmeldelink wird angefordert …','Requesting sign-in link …')
  await api('link',{email:mail.value,lang})
  open(t('Postfach prüfen','Check your inbox','Revisa tu correo'))
  add(panel,'p',t('Der Link gilt einmalig für 10 Minuten. Prüfe auch den Spamordner.','The single-use link lasts 10 minutes. Check spam too.','El enlace de un solo uso dura 10 minutos. Revisa también el spam.'))
  button(panel,t('Zurück','Back','Volver'),login)
 })
}
function profile(){
 link=''
 open(me.name||t('Mein Profil','My profile','Mi perfil'))
 add(panel,'small',me.admin?'Administration':t('Gastprofil','Guest profile','Perfil de invitado'))
 add(panel,'p',me.email)
 if(me.admin){
  button(panel,'Inhalte verwalten',contents,'btn primary')
  button(panel,'Profile verwalten',users)
  button(panel,'Tags verwalten',manageTags)
 }
 const form=add(panel,'form')
 const name=field(form,t('Anzeigename','Display name','Nombre visible'),me.name,{required:true,maxLength:60})
 submit(form,t('Namen speichern','Save name','Guardar nombre'),async()=>{
  me=await api('name',{name:name.value});profile()
  notice.textContent=t('Gespeichert.','Saved.','Guardado.')
 })
 add(panel,'p',t('Du bleibst in diesem Tab angemeldet, bis du ihn schließt, dich abmeldest oder 12 Stunden inaktiv bist.','You stay signed in until you close this tab, sign out, or are inactive for 12 hours.'))
 if(!me.admin)button(panel,t('Profil löschen','Delete profile','Eliminar perfil'),async()=>{
  if(confirm(t('Dein Profil endgültig löschen?','Permanently delete your profile?','¿Eliminar tu perfil definitivamente?'))){
   await api('deleteSelf');siteSession.clear();token='';me=null;login()
  }else notice.textContent=''
 },'danger')
}
async function users(){
 const list=await api('users')
 open('Profile')
 button(panel,'← Mein Profil',profile)
 for(const u of list){
  const row=add(panel,'div','',{className:'record'})
  add(row,'strong',u.name||'Ohne Namen')
  add(row,'p',u.email+' · '+(u.admin?'Admin':u.active?'Aktiv':'Gesperrt'))
  if(u.admin)continue
  button(row,u.active?'Sperren':'Freigeben',async()=>{await api('toggle',{id:u.id});await users()})
  button(row,'Löschen',async()=>{
   if(confirm('Profil von '+u.email+' endgültig löschen?')){await api('remove',{id:u.id});await users()}
   else notice.textContent=''
  },'danger')
 }
}
const types={projects:'Projekt',posts:'Gedanke',ideas:'Inspiration'}
const paths={projects:'projekte',ideas:'inspirationen',posts:'gedanken'}
const address=(type,slug)=>'/'+paths[type]+'/'+slug+'/'
async function contents(){
 const list=await api('catalog')
 open('Inhalte')
 button(panel,'← Mein Profil',profile)
 button(panel,'+ Neuer Beitrag',()=>edit(),'btn primary')
 for(const {id,title,slug,type} of list){
  const row=add(panel,'div','',{className:'record'})
  add(row,'strong',title||id)
  add(row,'p',types[type]+' · '+address(type,slug))
  button(row,'Bearbeiten →',async()=>edit(id,await api('read',{id})),'edit')
 }
}
async function manageTags(){
 const ids=await api('list')
 const entries=[]
 for(const id of ids){
  notice.textContent='Tags laden · '+(entries.length+1)+' / '+ids.length
  entries.push({id,...await api('read',{id})})
 }
 known.clear()
 for(const {entry} of entries)remember(entry.tags)
 open('Tags verwalten')
 button(panel,'← Mein Profil',profile)
 button(panel,'Neu laden',manageTags)
 add(panel,'p','Änderungen gelten für alle aufgeführten Beiträge. Ein vorhandener Ziel-Tag führt beide Tags zusammen.')
 const tags=[...new Set(entries.flatMap(item=>item.entry.tags))].sort((a,b)=>a.localeCompare(b,'de'))
 if(!tags.length)add(panel,'p','Noch keine Tags vorhanden.')
 for(const tag of tags){
  const affected=entries.filter(item=>item.entry.tags.includes(tag))
  const row=add(panel,'div','',{className:'record'})
  const label=add(row,'strong',tag+' · '+affected.length)
  add(row,'p',affected.map(item=>item.entry.title[0]||item.id).join(' · '))
  const input=field(row,'Neuer Name für '+tag,tag,{maxLength:60})
  async function change(remove){
   const value=cleanTag(input.value)
   if(!remove&&(!tagKey(value)||value.includes(',')||value===tag)){
    notice.textContent='Bitte einen anderen Tag ohne Komma eingeben.';return
   }
   const target=remove?'':tags.find(s=>s!==tag&&tagKey(s)===tagKey(value))||value
   const question=remove?'„'+tag+'“ löschen':'„'+tag+'“ durch „'+target+'“ ersetzen'
   if(!confirm(question+'? Betroffene Beiträge: '+affected.length+'. Die Änderung wird auf GitHub veröffentlicht.')){notice.textContent='';return}
   let count=0
   try{
    for(const {id,entry,sha} of affected){
     notice.textContent='Speichern · '+(count+1)+' / '+affected.length
     const next=[...new Set(entry.tags.map(s=>s===tag?target:s).filter(Boolean))]
     await api('publish',{id,sha,entry:{...entry,tags:next}})
     count++
    }
   }catch(error){
    if(error.message==='expired')throw error
    open('Änderung prüfen')
    add(panel,'p',count+' von '+affected.length+' Beiträgen bestätigt. Lade die Tags neu und prüfe die übrigen Beiträge vor einem neuen Versuch.')
    button(panel,'Neu laden',manageTags)
    return
   }
   await manageTags()
   notice.textContent='Auf GitHub gespeichert · '+count+' Beiträge. Die Website wird neu gebaut.'
  }
  button(row,'Umbenennen',()=>change(false))
  button(row,'Tag löschen',()=>change(true),'danger')
 }
}

const states=[
 ['Geplant','Planned'],['In Arbeit','In progress'],['Pausiert','On hold'],
 ['Erledigt','Completed'],['Archiviert','Archived']
]
const cleanTag=s=>s.normalize('NFKC').trim().replace(/\s+/g,' ')
const tagKey=s=>cleanTag(s).toLowerCase().replace(/[\s‐‑–-]+/g,'')
const known=new Map()
function remember(tags){
 for(const tag of tags)if(tagKey(tag)&&!known.has(tagKey(tag)))known.set(tagKey(tag),cleanTag(tag))
}
remember(JSON.parse(panel.dataset.tags||'[]'))
function tagEditor(form,initial){
 remember(initial)
 const box=add(form,'div','',{className:'tag-editor'})
 const selected=add(box,'div','',{className:'tag-picks'})
 const input=field(box,'Tags','',{placeholder:'Tag suchen oder neu anlegen',maxLength:60,autocomplete:'off'})
 const suggestions=add(box,'div','',{className:'tag-picks'})
 const tags=new Map()
 function push(s){
  const k=tagKey(s)
  if(k)tags.set(k,known.get(k)||cleanTag(s))
 }
 initial.forEach(push)
 function accept(){
  input.value.split(',').forEach(push)
  input.value='';render()
 }
 function render(){
  selected.replaceChildren();suggestions.replaceChildren()
  for(const [k,v] of tags)button(selected,v+' ×',()=>{tags.delete(k);render();notice.textContent=''},'tag-choice picked')
  const query=tagKey(input.value)
  const choices=[...known].filter(([k])=>!tags.has(k)&&k.includes(query)).sort((a,b)=>a[1].localeCompare(b[1],'de'))
  for(const [,v] of choices)button(suggestions,v,()=>{push(v);input.value='';render();notice.textContent=''},'tag-choice')
  if(query&&!tags.has(query)&&!known.has(query))button(suggestions,'+ '+cleanTag(input.value),()=>{accept();notice.textContent=''},'tag-choice')
 }
 input.oninput=render
 input.onkeydown=e=>{if(['Enter',','].includes(e.key)){e.preventDefault();accept()}}
 render()
 return ()=>{accept();return [...tags.values()]}
}
async function encodePhoto(file){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15000000)throw Error('photo')
 const bitmap=await createImageBitmap(file)
 try{
  const canvas=document.createElement('canvas')
  let scale=Math.min(1,1800/Math.max(bitmap.width,bitmap.height))
  for(let n=0;n<6;n++){
   canvas.width=Math.max(1,Math.round(bitmap.width*scale))
   canvas.height=Math.max(1,Math.round(bitmap.height*scale))
   canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height)
   const result=canvas.toDataURL('image/webp',.84)
   if(result.startsWith('data:image/webp;base64,')&&result.length<810000)return result
   scale*=.78
  }
  throw Error('photo')
 }finally{bitmap.close()}
}
function articleBlocks(body,count){
 const blocks=[],used=new Set()
 const parts=body.split(/\[\[Bild (\d+)\]\]/g)
 parts.forEach((s,i)=>{
  if(i%2){
   const image=Number(s)-1
   if(image>=0&&image<count&&!used.has(image)){used.add(image);blocks.push({image})}
  }else for(const text of s.split(/\r?\n\s*\r?\n/))if(text.trim())blocks.push({text:text.trim()})
 })
 if(!used.size&&count){blocks.unshift({image:0});used.add(0)}
 for(let image=0;image<count;image++)if(!used.has(image))blocks.push({image})
 return blocks
}

function photos(form,p,fields){
 add(form,'h3','Bilder')
 add(form,'p','Wähle unten Bilder aus und setze sie oben im Text an die Cursorposition. Sobald du ein Bild platzierst, erscheinen alle übrigen am Ende. Ohne Platzierung steht das erste Bild vor dem Text.')
 add(form,'p','JPG, PNG oder WebP · bis 15 MB pro Bild. Die Bilder werden vor dem Hochladen als WebP verkleinert.')
 const list=add(form,'div')
 const picker=field(form,'Bilder auswählen','',{type:'file',multiple:true,accept:'image/jpeg,image/png,image/webp'})
 const marker=/\[\[Bild (\d+)\]\]/g
 const rows=()=>[...list.children]
 function arrange(update){
  const old=rows()
  update()
  const cards=rows()
  for(const area of fields.body){
   area.value=area.value.replace(marker,(_,id)=>{
    const i=cards.indexOf(old[+id-1])
    return i<0?'':'[[Bild '+(i+1)+']]'
   })
  }
  refresh()
 }
 const controls=fields.body.map((area,language)=>{
  const tools=document.createElement('div')
  area.parentElement.after(tools)
  const select=add(tools,'select','',{'ariaLabel':'Bild für '+(language?'Englisch':'Deutsch')})
  const insert=add(tools,'button','Bild an Cursorposition einfügen',{type:'button',className:'btn'})
  const preview=add(tools,'details')
  add(preview,'summary','Vorschau mit Bildern')
  const view=add(preview,'div','',{className:'block-preview'})
  function draw(){
   if(!preview.open)return
   const cards=rows()
   view.replaceChildren()
   const text=area.value.trim()||fields.body[0].value
   for(const block of articleBlocks(text,cards.length)){
    if(block.text){add(view,'p',block.text);continue}
    const card=cards[block.image]
    const caption=card.labels[language].value||card.labels[0].value
    add(view,'img','',{src:card.querySelector('img').src,alt:caption})
    add(view,'div',caption||'Bild '+(block.image+1),{className:'image-note'})
   }
  }
  preview.ontoggle=draw
  insert.onclick=()=>{
   const code='[[Bild '+select.value+']]'
   const cursor=area.selectionStart
   const left=area.value.slice(0,cursor).replaceAll(code,'').trimEnd()
   const right=area.value.slice(cursor).replaceAll(code,'').trimStart()
   const prefix=(left?left+'\n\n':'')+code+'\n\n'
   area.value=prefix+right
   area.focus()
   area.setSelectionRange(prefix.length,prefix.length)
   preview.open=true;draw()
  }
  return ()=>{
   const current=select.value
   select.replaceChildren()
   rows().forEach((card,i)=>add(select,'option','Bild '+(i+1)+' · '+(card.labels[language].value||card.labels[0].value||'Ohne Titel'),{value:String(i+1)}))
   if(!rows().length)add(select,'option','Zuerst unten Bilder auswählen')
   if(current&&+current<=rows().length)select.value=current
   insert.disabled=!rows().length
   draw()
  }
 })
 function refresh(){controls.forEach(fn=>fn())}
 form.addEventListener('input',refresh)

 function row(name,src,labels,base64){
  const card=add(list,'div','',{className:'photo-row'})
  card.photo={name,base64}
  add(card,'img','',{src,alt:''})
  const fields=add(card,'div')
  card.labels=['Bildbeschreibung (DE)','Beschreibung (EN, optional)'].map((text,i)=>field(fields,text,labels[i]||'',{required:i===0,maxLength:260,pattern:'.*\\S.*'}))
  button(fields,'↑ Nach oben',()=>{if(card.previousElementSibling)arrange(()=>list.insertBefore(card,card.previousElementSibling));notice.textContent=''},'edit')
  button(fields,'Entfernen',()=>{arrange(()=>card.remove());notice.textContent=''},'danger')
 }
 ;(p.images||[]).forEach((name,i)=>row(name,new URL(name,document.querySelector('link[rel=stylesheet]')?.href||new URL('assets/',location.href)).href,p.captions?.[i]||p.alt||[]))
 refresh()
 picker.onchange=()=>task(async()=>{
  const files=[...picker.files];picker.value=''
  if(files.length+list.children.length>40)throw Error('photo')
  for(const file of files){
   const src=await encodePhoto(file).catch(()=>{throw Error('photo')})
   row('',src,[],src.split(',')[1]);refresh()
  }
  notice.textContent=''
 })
 return async()=>{
  const images=[],captions=[]
  for(const card of list.children){
   const photo=card.photo
   if(!photo.name){
    notice.textContent='Bild '+(images.length+1)+' von '+list.children.length+' wird hochgeladen …'
    photo.name=await api('upload',{data:photo.base64})
    delete photo.base64
   }
   images.push(photo.name);captions.push(card.labels.map(el=>el.value.trim()))
  }
  return {images,captions,alt:captions[0]||[]}
 }
}

function edit(id='',{entry:p={},sha}={}){
 open(id?'Beitrag bearbeiten':'Neuer Beitrag')
 button(panel,'← Inhalte',contents)
 const form=add(panel,'form')
 const slug=field(form,'URL-Kürzel',p.slug||id,{required:true,maxLength:80,placeholder:'mein-projekt',pattern:'[a-z0-9][a-z0-9\\x2d]{0,79}'})
 const type=field(form,'Bereich','',{},'select')
 for(const [key,name] of Object.entries(types))add(type,'option',name,{value:key,selected:key===p.type})
 const target=add(form,'p')
 function updateTarget(){
  slug.setCustomValidity(slug.value.startsWith('interesse-')?'Dieses Kürzel ist reserviert.':'')
  target.textContent='pablocuadra.net'+address(type.value,slug.value||'…')
  if(id&&(type.value!==p.type||slug.value!==(p.slug||id)))target.textContent+=' · Die bisherige Adresse wird weitergeleitet.'
 }
 slug.oninput=updateTarget
 const meta=add(form,'div','',{className:'project-meta'})
 const status=field(meta,'Status','',{required:true},'select')
 const previous=p.status?.[0]?.split(' · ')[0]
 for(const [i,pair] of states.entries())add(status,'option',pair[0],{value:String(i),selected:pair[0]===previous})
 const date=field(meta,'Erstellungsdatum des Projekts',p.date||'',{type:'date'})
 type.onchange=()=>{
  updateTarget()
  status.parentElement.hidden=type.value!=='projects'
  date.parentElement.firstChild.data=type.value==='projects'?'Erstellungsdatum des Projekts':'Erstellungsdatum'
  date.required=type.value==='projects'
 }
 type.onchange()
 const readTags=tagEditor(form,p.tags||[])
 const url=field(form,'Externer Link',p.url,{type:'url',placeholder:'https://…'})
 const fields={}
 for(const [i,language] of ['Deutsch','English'].entries()){
  const box=add(form,'details','',{open:!i})
  add(box,'summary',language)
  for(const [key,label] of Object.entries({title:'Titel',description:'Kurzbeschreibung',body:'Text'})){
   const multi=['body','description'].includes(key)
   const el=field(box,label,p[key]?.[i],{required:key==='title'&&!i,rows:key==='body'?10:3},multi?'textarea':'input')
   el.oninvalid=()=>box.open=true
   ;(fields[key]??=[]).push(el)
  }
 }
 const readPhotos=photos(form,p,fields)
 const featured=field(form,'Auf der Startseite hervorheben','',{type:'checkbox',checked:!!p.featured})
 add(form,'p','Alle Angaben werden im öffentlichen GitHub-Verlauf gespeichert. Die Website aktualisiert sich nach dem Build.')

 submit(form,'Veröffentlichen',async()=>{
  const entry={type:type.value,tags:readTags(),status:type.value==='projects'?states[status.value]:[],url:url.value,date:date.value,featured:featured.checked}
  for(const [k,v] of Object.entries(fields))entry[k]=v.map(el=>el.value.trim())
  for(const body of entry.body){
   const marks=[...body.matchAll(/\[\[Bild (\d+)\]\]/g)].map(m=>Number(m[1]))
   if(marks.some(n=>n<1||n>form.querySelectorAll('.photo-row').length)||new Set(marks).size!==marks.length){
    notice.textContent='Bitte prüfe die Bildnummern. Pro Sprache kann jedes Bild einmal platziert werden.'
    notice.scrollIntoView();return
   }
  }
  if(!confirm('Als '+types[type.value]+' unter '+address(type.value,slug.value)+' auf GitHub veröffentlichen?')){notice.textContent='';return}
  Object.assign(entry,await readPhotos())
  await api('save',{id:id||slug.value,slug:slug.value,entry,sha})
  remember(entry.tags)
  done(address(type.value,slug.value))
 })
 if(id)button(panel,'Beitrag löschen',async()=>{
  if(!confirm('„'+id+'“ von der Website entfernen? Die GitHub-Historie bleibt erhalten.')){notice.textContent='';return}
  await api('delete',{id,sha});done()
 },'danger')
}
function done(path){
 open('Auf GitHub gespeichert')
 if(path)add(panel,'a','Nach Veröffentlichung öffnen · '+path,{href:path})
 add(panel,'p','GitHub Pages baut die Website neu. Prüfe die Veröffentlichung unter Actions.')
 button(panel,'← Inhalte',contents)
 add(panel,'a','Actions ↗',{href:'https://github.com/pacman-nica/mywebsite/actions',target:'_blank',rel:'noopener noreferrer'})
}
addEventListener('pc-logout',()=>{
 token='';me=null;link='';login()
 notice.textContent=t('Du bist abgemeldet.','You are signed out.')
})
addEventListener('pc-expired',()=>{
 token='';me=null;link='';login()
 notice.textContent=lang==='de'?'Deine Sitzung ist abgelaufen.':'Your session has expired.'
})
token=siteSession.current()
if(link||!token)login()
else task(async()=>{
 open(t('Profil wird geladen …','Loading profile …'))
 button(panel,lang==='de'?'Erneut versuchen':'Retry',()=>location.reload())
 me=await api('resume')
 siteSession.start(token)
 profile()
})
