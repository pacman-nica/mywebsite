const $=s=>document.querySelector(s)
const t=(...values)=>values[['de','en','es'].indexOf(document.documentElement.lang)]
const panel=document.createElement('dialog')
document.body.append(panel)
async function request(action,data={}){
 const response=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...data})})
 if(!response.ok){
 alert(response.status===409?t('Eintrag existiert schon','Already exists','Ya existe'):t('Aktion fehlgeschlagen. Prüfe deine Eingaben und Anmeldung.','Request failed. Check your input and login.','Revisa tus datos e inicio de sesión.')+' ('+response.status+')')
 throw Error(response.status)
 }
 return response.json()
}
function add(parent,tag,text='',props={}){
 const el=document.createElement(tag)
 Object.assign(el,{textContent:text},props)
 parent.append(el);return el
}
const button=(parent,text,onclick)=>add(parent,'button',text,{type:'button',onclick})
function open(title){
 panel.replaceChildren()
 const close=button(panel,'×',()=>panel.close());close.style.float='right';close.setAttribute('aria-label',t('Schließen','Close','Cerrar'))
 add(panel,'h2',title)
 if(!panel.open)panel.showModal()
 panel.scrollTop=0
}
const me=await request('me')
const account=$('#account')
account.hidden=false
account.onclick=profile
function profile(){
 open(me?.name||account.textContent)
 if(me){
 if(me.admin)button(panel,'Admin',admin)
 button(panel,t('Abmelden','Sign out','Salir'),async()=>{await request('logout');location.reload()})
 return
 }
 auth(false)
}
function auth(register){
 const login=t('Anmelden','Sign in','Entrar'),join=t('Profil erstellen','Register','Registrarse')
 open(register?join:login)
 const form=add(panel,'form')
 function field(title,name,type='text',extra={}){
 add(add(form,'label',title),'input','',{name,type,required:true,...extra})
 }
 if(register)field(t('Öffentlicher Name','Public name','Nombre público'),'name','text',{maxLength:60})
 field('E-Mail','email','email',{autocomplete:'email'})
 field(t('Passwort (mind. 12 Zeichen)','Password (12+ characters)','Contraseña (mín. 12 caracteres)'),'password','password',{minLength:12,maxLength:256,autocomplete:register?'new-password':'current-password'})
 if(register){
 const box=add(form,'details');add(box,'summary','Admin')
 add(box,'input','',{name:'setup',placeholder:'Admin-Code',type:'password',autocomplete:'off'})
 }
 add(form,'button',register?join:login,{className:'btn primary'})
 form.onsubmit=async e=>{e.preventDefault();await request(register?'register':'login',Object.fromEntries(new FormData(form)));location.reload()}
 button(panel,register?login:join,()=>auth(!register))
}
async function admin(){
 open('Admin')
 button(panel,'Profile verwalten',users)
 button(panel,'Neuer Eintrag',()=>edit())
 add(panel,'h3','Inhalte bearbeiten')
 for(const id of await request('list'))button(panel,id,async()=>edit(id,await request('read',{id})))
}
async function users(){
 open('Profile')
 button(panel,'← Admin',admin)
 for(const u of await request('users')){
 add(panel,'p',u.name+' · '+u.email)
 if(u.admin)continue
 button(panel,u.active?'Deaktivieren':'Aktivieren',async()=>{await request('toggle',{id:u.id});users()})
 button(panel,'Löschen',async()=>{if(confirm('Profil und alle zugehörigen Kommentare und Likes löschen?')){await request('remove',{id:u.id});users()}})
 }
}

function edit(id='',entry={}){
 open(id||'Neuer Eintrag')
 button(panel,'← Admin',admin)
 const form=add(panel,'form')
 const field=(title,value='',tag='input',props={})=>add(add(form,'label',title),tag,'',{value,...props})
 const slug=field('URL-Kürzel',id,'input',{required:true,pattern:'[a-z0-9-]{1,80}',readOnly:!!id})
 const type=field('Bereich','','select')
 for(const [key,name] of Object.entries({projects:'Projekt',posts:'Gedanke',ideas:'Inspiration',interests:'Interesse'}))add(type,'option',name,{value:key,selected:key===entry.type})
 const date=field('Datum',entry.date,'input',{type:'date'})
 const tags=field('Tags mit Komma',entry.tags?.join(', '))
 const url=field('Externer Link (https)',entry.url,'input',{type:'url'})
 const images=field('Dateinamen aus assets mit Komma',entry.images?.join(', '))
 const fields={}
 for(const [i,lang] of ['Deutsch','English','Español'].entries()){
 const box=add(form,'details','',{open:!i})
 add(box,'summary',lang)
 for(const [key,label] of Object.entries({title:'Titel',description:'Kurztext',body:'Text',alt:'Bildbeschreibung',status:'Status'})){
 const input=add(add(box,'label',label),key==='body'?'textarea':'input','',{value:entry[key]?.[i]||'',required:key==='title'&&!i})
 if(key==='body')input.rows=10
 ;(fields[key]??=[]).push(input)
 }
 }
 const featured=field('Hervorheben','','input',{type:'checkbox',checked:!!entry.featured})
 const published=field('Veröffentlicht (sonst Entwurf)','','input',{type:'checkbox',checked:!!entry.published})
 add(form,'button','Speichern und neu bauen',{className:'btn primary'})
 form.onsubmit=async e=>{
 e.preventDefault()
 const split=input=>input.value.split(',').map(s=>s.trim()).filter(Boolean)
 const data={type:type.value,tags:split(tags),images:split(images),url:url.value,date:date.value,featured:featured.checked,published:published.checked}
 for(const [k,v] of Object.entries(fields))data[k]=v.map(el=>el.value)
 await request('save',{entry:data,id:slug.value,create:!id})
 location.assign(document.body.dataset.home)
 }
}
const community=$('#community')
async function thread(){
 const id=community.dataset.id
 const {comments,total,liked}=await request('thread',{id})
 community.replaceChildren()
 add(community,'h2',t('Kommentare','Comments','Comentarios'))
 button(community,(liked?'♥ ':'♡ ')+total+' Likes',async()=>{if(!me)return profile();await request('like',{id});thread()})
 for(const c of comments){
 add(community,'strong',c.name);add(community,'p',c.msg)
 if(me?.admin)button(community,'Kommentar löschen',async()=>{if(confirm('Kommentar löschen?')){await request('removeComment',{id:c.id});thread()}})
 }
 if(!me)return button(community,t('Zum Kommentieren anmelden','Sign in to comment','Entra para comentar'),profile)
 const field=add(community,'textarea','',{placeholder:t('Dein Kommentar','Your comment','Tu comentario'),maxLength:2000})
 field.setAttribute('aria-label',field.placeholder)
 button(community,t('Veröffentlichen','Publish','Publicar'),async()=>{if(field.value.trim()){await request('comment',{id,msg:field.value});thread()}})
}
if(community)thread()
