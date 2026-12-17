import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'

const config=JSON.parse(fs.readFileSync('config.json'))
const members=process.env.MEMBERS_URL||config.membersEndpoint||''
if(members&&(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(members)||members===config.contactEndpoint))throw Error('Separate Profil-Web-App erforderlich')
const endpoint=config.contactEndpoint||''
if(endpoint&&!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint))throw Error('Google-Web-App-URL mit /exec erforderlich')

const notices=JSON.parse(fs.readFileSync('privacy.json'))
const languages=['de','en']
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const folders={home:'',projects:'projekte',about:'ueber-mich',contact:'kontakt',posts:'gedanken',ideas:'inspirationen',interests:'interessen',game:'schach',privacy:'datenschutz'}
const address=(lang,key)=>[lang==='de'?'':lang,folders[key]??key].filter(Boolean).join('/') + ((lang==='de'&&key==='home')?'':'/')
const write=(name,value)=>{fs.mkdirSync(path.dirname('docs/'+name),{recursive:true});fs.writeFileSync('docs/'+name,value)}
const items=fs.readdirSync('content').filter(n=>/^[a-z0-9-]+\.json$/.test(n)).map(n=>({...JSON.parse(fs.readFileSync('content/'+n)),id:n.slice(0,-5)})).filter(p=>p.published===true).sort((a,b)=>(Number(b.type==='projects'&&!!b.featured)-Number(a.type==='projects'&&!!a.featured))||String(b.date||'').localeCompare(a.date||''))
fs.rmSync('docs',{recursive:true,force:true})
// Only ship shared files and media used by published entries.
const files=new Set(['session.js','carbon.js','carbon-original.js','carbon-license.txt','pablo.webp','favicon.png','san-francisco.webp','site.js','members.js','style.css',
 'manrope.woff2','caveat.woff2','manrope-license.txt','caveat-license.txt','chess.js-license.txt',
 ...items.flatMap(p=>p.images||[])])
for(const name of files){
 if(!/^[\w.-]+$/.test(name)||name.startsWith('.'))throw Error('Ungültiger Dateiname')
 write('assets/'+name,fs.readFileSync('assets/'+name))
}
const original=fs.readFileSync('assets/carbon-original.js','utf8')
const styleHash=createHash('sha256').update(original.match(/<style>(.*?)<\/style>/)[1]).digest('base64')
write('assets/carbon.js',fs.readFileSync('assets/carbon.js','utf8').replace('/* ORIGINAL_BADGE */',()=>original))
const symbols=fs.readFileSync('assets/icons.svg','utf8').replace('<svg ','<svg style="display:none" ')
const release=JSON.parse(fs.readFileSync('version.json'))
const hash=createHash('sha256').update(JSON.stringify([config,items,notices]))
for(const name of [...files,'assets/icons.svg','assets/pieces.svg','assets/chess.js','assets/game.js','build.mjs'].sort()){
 const data=fs.readFileSync(name.includes('/')||name.endsWith('.mjs')?name:'assets/'+name)
 hash.update(name).update(/\.(js|mjs|svg|css|txt)$/.test(name)?data.toString().replaceAll('\r\n','\n'):data)
}
const fingerprint=hash.digest('hex')
if(!process.env.GITHUB_RUN_NUMBER && release.fingerprint && release.fingerprint!==fingerprint)release.minor++
release.fingerprint=fingerprint
const version='v'+release.major+'.'+release.minor+(process.env.GITHUB_RUN_NUMBER?'.'+process.env.GITHUB_RUN_NUMBER:'')
const chess=fs.readFileSync('assets/chess.js','utf8').split('export { BISHOP')[0]
if(config.chess)write('assets/play.js','(()=>{\n'+chess+'\n'+fs.readFileSync('assets/game.js','utf8').split('\n').slice(1).join('\n')+'\n})()')
write('.nojekyll','')
if(new URL(config.url).hostname==='pablocuadra.net')write('CNAME','pablocuadra.net\n')
const urls=[]
languages.forEach(build)
fs.writeFileSync('version.json',JSON.stringify(release,null,2)+'\n')
console.log(version)
write('sitemap.xml',`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(u=>`<url><loc>${u}</loc></url>`).join('')}</urlset>`)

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

function build(lang,i){
 const t=(...a)=>a[i]||a[0],local=a=>Array.isArray(a)?t(...a):a||'', l=a=>esc(local(a))
 const labels={home:t('Start','Home','Inicio'),projects:t('Projekte','Projects','Proyectos'),about:t('Über mich','About me','Sobre mí'),contact:t('Kontakt','Contact','Contacto'),posts:t('Gedanken','Thoughts','Reflexiones'),ideas:t('Inspirationen','Inspiration','Inspiración'),game:t('Schach mit Pablo','Chess with Pablo','Ajedrez con Pablo')}
 const descriptions={home:t('Ich bin Pablo Cuadra. Hier teile ich meine Projekte, Gedanken und Erfahrungen aus Berlin.','I’m Pablo Cuadra. Here I share my projects, thoughts and experiences from Berlin.','Soy Pablo Cuadra. Aquí comparto mis proyectos, reflexiones y experiencias desde Berlín.'),projects:t('Was ich gerade baue und ausprobiere.','What I’m building and trying out.','Lo que estoy creando y probando.'),about:t('Von Managua über Marburg nach Berlin.','From Managua to Berlin via Marburg.','De Managua a Berlín pasando por Marburgo.'),contact:t('So erreichst du mich.','How to reach me.','Cómo contactarme.'),posts:t('Hier ist noch kein Text erschienen.','No posts yet.','Todavía no hay entradas.'),ideas:t('Hier sammle ich demnächst Bücher, Werkzeuge und Ideen, die mich inspirieren.','Soon I’ll share books, tools and ideas that inspire me.','Pronto compartiré libros, herramientas e ideas que me inspiran.'),game:t('Fünf Minuten pro Seite gegen einen Schachcomputer.','Five minutes per side against a computer.','Cinco minutos por jugador contra la computadora.')}
 const privacy=notices[lang]
 const badge='<div id="wcb" class="carbonbadge"></div>'
 const account=t('Profil','Profile','Perfil')
 const prefix=lang==='de'?'../':'../../'
 write(address(lang,'profil')+'index.html',`<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; style-src 'self' 'sha256-${styleHash}'; img-src 'self' blob: data:; connect-src https://api.websitecarbon.com https://script.google.com https://script.googleusercontent.com; base-uri 'none'; form-action 'none'; object-src 'none'">
<title>${account} · Pablo Cuadra</title><link rel="stylesheet" href="${prefix}assets/style.css?${version}">
<script defer src="${prefix}assets/session.js?${version}" data-endpoint="${members}"></script><script defer src="${prefix}assets/members.js?${version}"></script><script defer src="${prefix}assets/carbon.js?${version}"></script></head>
<body class="members"><main class="wrap"><a class="brand" href="../"><img src="${prefix}assets/pablo.webp" alt="">Pablo Cuadra</a>
<div role="status" id="notice"></div><div id="panel" data-titles="${esc(JSON.stringify(Object.fromEntries(items.map(p=>[p.id,p.title[0]]))))}" data-tags="${esc(JSON.stringify([...new Set(items.flatMap(p=>p.tags||[]))]))}" data-endpoint="${members}"></div>
<aside><a href="../datenschutz/" rel="noopener" target="_blank">${privacy.title} ↗</a> · ${version}</aside>${badge}</main></body></html>`)
 write(address(lang,'admin')+'index.html','<!doctype html><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=../profil/"><a href="../profil/">'+account+'</a>')
 labels.privacy=privacy.title
 descriptions.privacy=privacy.intro
 const search=t('Suche','Search','Buscar'),all=t('Alle','All','Todo')
 const index=[]
 write(address(lang,'home')+'project-state.json',JSON.stringify(Object.fromEntries(items.filter(p=>p.type==='projects').map(p=>[p.id,{status:local(p.status),date:p.date||''}]))))
 const group=k=>items.filter(p=>p.type===k)
 const hasPage=p=>p.type!=='interests'||!!(p.description?.some(Boolean)||p.body?.some(Boolean)||p.images?.length||p.url)
 const route=p=>folders[p.type]+'/'+(p.slug||p.id)
 const occupied=new Set()
 function claim(type,slug){
  if(!['projects','posts','ideas','interests'].includes(type)||!/^[a-z0-9][a-z0-9-]{0,79}$/.test(slug))throw Error('Ungültiger Pfad')
  const path=folders[type]+'/'+slug
  if(occupied.has(path))throw Error('Doppelte URL '+path)
  occupied.add(path)
  return path
 }
 for(const p of items)claim(p.type,p.slug||p.id)
 for(const p of items)for(const r of p.redirects||[]){
  const from=claim(r.type,r.slug)
  const to=config.url+address(lang,route(p))
  write(address(lang,from)+'index.html','<!doctype html><html lang="'+lang+'"><meta charset="utf-8"><meta name="robots" content="noindex"><link rel="canonical" href="'+esc(to)+'"><meta http-equiv="refresh" content="0;url='+esc(to)+'"><title>'+l(p.title)+'</title><a href="'+esc(to)+'">'+l(p.title)+'</a></html>')
 }
 for(const k of [...Object.keys(labels).filter(k=>k!=='game'||config.chess),...items.filter(hasPage).map(route)])page(k)
 write(address(lang,'home')+'index.js','window.catalog='+JSON.stringify(index))
function page(key){
 const item=items.find(p=>route(p)===key),section=item?.type||key
 const here=address(lang,key),root='../'.repeat(here.split('/').length-1)||'./',a=root+'assets/',href=k=>root+address(lang,k)
 const url=config.url+here
 urls.push(url)
 const title=item?l(item.title):labels[key],desc=item?l(item.description):descriptions[key]
 const icon=id=>`<svg aria-hidden="true" class="i ${id}"><use href="#icon-${id}"/></svg>`,arrow=icon('arrow')
 const link=(k,name=labels[k],cls='')=>`<a class="${cls}" href="${href(k)}">${name}${arrow}</a>`
 const art=(p,j)=>{
  if(!p.images?.[j])return ''
  const caption=l(p.captions?.[j]||p.alt)
  const img='<img loading="lazy" src="'+a+esc(p.images[j])+'" alt="'+caption+'">'
  return '<div class="project-photo">'+img+(caption?'<div class="image-note">'+caption+'</div>':'')+'</div>'
 }
 const tags=p=>`<div class="tags">${p.tags.map(tag=>`<span>${esc(tag)}</span>`).join('')}</div>`
 const info=p=>{
  const label=local(p.status)?'<b class="dot"></b> '+l(p.status):''
  const date=p.date?'<time datetime="'+esc(p.date)+'">'+esc(p.date.split('-').reverse().join('.'))+'</time>':''
  return '<small'+(p.type==='projects'?' data-project="'+p.id+'"':'')+'>'+[label,date].filter(Boolean).join(' · ')+'</small>'
 }
 const card=p=>{
  return `<a class="card ${p.type==='projects'?'project-card':''}" href="${href(route(p))}" data-tags="${esc(JSON.stringify(p.tags))}"><div>${info(p)}<h3>${l(p.title)} ${arrow}</h3><p>${l(p.description)}</p>${tags(p)}</div></a>`
 }
 const heading=k=>`<div class="heading"><h2><i></i>${labels[k]}</h2>${link(k,t('Alle Projekte','All projects','Todos los proyectos'))}</div>`
 const pawn='<svg class="pawn-icon" viewBox="0 0 100 100" aria-hidden="true"><use class="pawn" href="#shape-p" transform="translate(-10 -20) scale(1.2)"/><use class="queen" href="#shape-q"/></svg>'
 const interests=group('interests').map(p=>hasPage(p)?`<a href="${href(route(p))}">${l(p.title)} ↗</a>`:`<span>${l(p.title)}</span>`).join('')
 const hobbies=`<h2>${t('Interessen','Interests','Intereses')}</h2><div class="tags">${interests}</div>${config.chess?link('game',pawn+labels.game,'chess-link'):''}`
 const collection=k=>group(k).length?group(k).slice(0,3).map(card).join(''):`<p>${descriptions[k]}</p>`
 let body=''
 if(key==='home')body=`<section class="hero"><div class="intro"><small><b class="dot"></b> Berlin, DE <span> / </span> <time id="clock"></time></small>
 <h1>${t('Herzlich<br>willkommen','Welcome','Bienvenido')}<em>.</em></h1>
 <p>${t('Ich bin <strong>Pablo Cuadra</strong>, aufgewachsen in Nicaragua und zu Hause in Berlin. Hier teile ich meine Projekte, Gedanken und Erfahrungen.','I’m <strong>Pablo Cuadra</strong>. I grew up in Nicaragua and now call Berlin home. Here I share my projects, thoughts and experiences.','Soy <strong>Pablo Cuadra</strong>. Crecí en Nicaragua y ahora vivo en Berlín. Aquí comparto mis proyectos, reflexiones y experiencias.')}</p>
 <div class="buttons">${link('projects',t('Projekte ansehen','View projects','Ver proyectos'),'btn primary')}<a class="btn" href="${href('about')}">${t('Mehr über mich','More about me','Más sobre mí')}</a></div></div>
 <div class="visual"><figure><img src="${a}san-francisco.webp" fetchpriority="high" alt="${t('Retroillustration eines Sprungs über der Golden Gate Bridge','Retro illustration of a leap above the Golden Gate Bridge','Ilustración retro de un salto sobre el Golden Gate')}"><figcaption>San Francisco, CA</figcaption></figure>
 <svg class="sketch" viewBox="0 0 110 75" aria-hidden="true"><path d="M5 10c6 58 67 43 49 21S12 83 104 48m-20-4 20 4-11 17"/></svg><div class="spark">✳</div></div></section>
 <section>${heading('projects')}${group('projects').filter(p=>p.featured).map(card).join('')}</section>
 <div class="columns">${['posts','ideas'].map(k=>`<section><h2>${labels[k]}</h2>${collection(k)}${link(k)}</section>`).join('')}</div><section>${hobbies}</section>`
 else if(item)body=`<article>${section==='interests'?link('about',labels.about,'back'):link(section,labels[section],'back')}${info(item)}<h1>${title}</h1>${tags(item)}<p class="lead">${desc}</p>${articleBlocks(local(item.body),item.images?.length||0).map(block=>block.text?'<p>'+esc(block.text).replaceAll('\n','<br>')+'</p>':art(item,block.image)).join('')}${/^https:\/\//.test(item.url)?`<a class="btn" target="_blank" rel="noopener noreferrer" href="${esc(item.url)}">${esc(new URL(item.url).hostname)} ↗</a>`:''}<div id="community" data-id="${item.id}"></div></article>`
 else if(['projects','posts','ideas'].includes(key)){
 const list=group(key)
 body=`<section class="page"><h1>${title}</h1>${!list.length||key==='projects'?`<p>${desc}</p>`:''}
 ${filterBar(list)}${list.map(card).join('')}</section>`
 function filterBar(list){
  const tags=[...new Set(list.flatMap(p=>p.tags))].sort(new Intl.Collator(lang,{sensitivity:'base',numeric:true}).compare)
  if(!tags.length)return ''
  return `<div class="filters"><details class="tag-picker">
   <summary id="more">${t('Tags auswählen','Select tags','Elegir etiquetas')} ${icon('down')}</summary>
   <div id="extra"><div class="filter-actions"><button id="clear-tags">${t('Zurücksetzen','Reset','Restablecer')}</button>
   <button id="apply-tags">${icon('search')}${t('Suchen','Search','Buscar')}</button></div>
   <div class="tag-list">${tags.map(tag=>`<button data-tag="${esc(tag)}" aria-pressed="false">${esc(tag)}</button>`).join('')}</div></div>
   </details><div id="selected-tags"></div><span role="status" id="matches"></span></div>`
 }
 }

 if(key==='about')body=`<article><h1>${title}</h1><small>Pablo Cuadra · ${t('er/ihm','he/him','él')}</small>
 <p>${t('Ich bin in Managua aufgewachsen und habe dort bis zu meinem 18. Lebensjahr gelebt. Nach einem Jahr am Studienkolleg in Marburg bin ich mit 19 nach Berlin gezogen. Mein Herz hängt an Nicaragua, und Berlin ist die Stadt, in der ich alt werden möchte.','I grew up in Managua and lived there until I was 18. After a year at a preparatory college in Marburg, I moved to Berlin at 19. My heart is in Nicaragua, and Berlin is where I want to grow old.','Crecí en Managua y viví allí hasta los 18 años. Después de un año de preparación universitaria en Marburgo, me mudé a Berlín a los 19. Mi corazón está en Nicaragua y Berlín es la ciudad donde quiero envejecer.')}</p>
 <p>${t('Zwischen zwei Kulturen zu leben hat meinen Blick auf die Dinge geprägt. Wenn mir eine Idee gefällt, probiere ich sie gern aus, bevor es irgendwann zu spät dafür ist.','Living between two cultures has shaped how I see things. When I like an idea, I want to try it before it’s too late.','Vivir entre dos culturas ha marcado mi forma de ver las cosas. Si me gusta una idea, quiero probarla antes de que sea demasiado tarde.')}</p>
 <h2>${t('Gerade','These days','Ahora')}</h2><p>${t('Ich lerne Klavier, programmiere mit KI kleine Werkzeuge und baue diese Website. Wenn der 3D-Drucker Pause hat, stehe ich auch mal beim SC Gatow im Tor.','I’m learning piano, coding tools with AI and building this site. When the 3D printer takes a break, I also play in goal for SC Gatow.','Estoy aprendiendo piano, programando herramientas con IA y creando esta web. Cuando descansa la impresora 3D, también juego de portero en el SC Gatow.')}</p>
 <details><summary>${t('Mein Werdegang','My background')}</summary>
 <p>${t('Ich habe Wirtschaftsingenieurwesen mit Schwerpunkt Maschinenbau studiert und in Berlin meinen Master gemacht. Schon während des Studiums habe ich am Rechner Bauteile konstruiert und an der Planung einer Motorenmontage mitgearbeitet.','I earned a master’s degree in industrial engineering in Berlin, with a focus on mechanical engineering. While studying, I designed parts using CAD and helped plan an engine assembly line.')}</p>
 <p>${t('Nach dem Studium habe ich mich selbstständig gemacht. Für meine Kunden habe ich gemeinsam mit Herstellern passende Verpackungen entwickelt. So bin ich von der Konstruktion in den Vertrieb gekommen.','After graduating, I started my own business. I worked with manufacturers to develop packaging for my customers. That’s how I moved from engineering design into sales.')}</p>
 <p>${t('Heute arbeite ich im technischen Vertrieb. Ich spreche mit Industrieunternehmen darüber, was sie im laufenden Betrieb brauchen, und erarbeite mit meinen Kolleginnen und Kollegen passende Angebote, etwa für die Instandhaltung von Maschinen.','Today I work in technical sales. I talk to industrial customers about what they need to keep their operations running. My colleagues and I then put together proposals for services such as machinery maintenance.')}</p>
 </details>${hobbies}</article>`
 if(key==='privacy'){
  body=`<article class="privacy"><h1>${title}</h1><p>${esc(privacy.intro)}</p>
   ${privacy.sections.map(([heading,text],n)=>`<h2>${esc(heading)}</h2><p>${esc(text)}</p>
    ${n===1?`<a target="_blank" rel="noopener noreferrer" href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">${esc(privacy.github)} ↗</a>`:''}
    ${n===3&&!endpoint?`<p>${esc(privacy.offline)}</p>`:''}
    ${n===3&&endpoint?`<p>${t('Beim Absenden verarbeitet Google Apps Script deinen Namen, deine E-Mail-Adresse, den Betreff und deine Nachricht und leitet sie an mein Gmail-Postfach weiter. Zum Schutz vor Mehrfachversand wird ein Prüfwert der Nachricht bis zu zehn Minuten zwischengespeichert.','When you submit the form, Google Apps Script processes your name, email, subject and message and forwards them to my Gmail inbox. To avoid duplicate messages, a fingerprint of your submission is cached for up to ten minutes.','Al enviar el formulario, Google Apps Script procesa tu nombre, correo, asunto y mensaje y me los reenvía a Gmail. Para evitar duplicados, se guarda una huella del envío durante un máximo de diez minutos.')}</p><a target="_blank" rel="noopener noreferrer" href="https://policies.google.com/privacy">Google · ${labels.privacy} ↗</a>`:''}`).join('')}
   ${link('contact')}</article>`
 }
 if(key==='contact'){
 body=`<article><h1>${title}</h1>
 <p>${t('Du hast eine Idee, eine Frage oder möchtest einfach Hallo sagen? Schreib mir gern.','Have an idea, a question or just want to say hello? Drop me a line.','¿Tienes una idea, una pregunta o solo quieres saludar? Escríbeme.')}</p>
 <form id="contact" method="post" ${endpoint?`action="${esc(endpoint)}"`:''}>
 <label>${t('Dein Name','Your name','Tu nombre')}<input name="name" autocomplete="name" required maxlength="100"></label>
 <label>${t('Deine E-Mail-Adresse','Your email','Tu correo electrónico')}<input name="email" type="email" autocomplete="email" required maxlength="254"></label>
 <label>${t('Betreff','Subject','Asunto')}<input name="subject" required maxlength="160"></label>
 <label>${t('Nachricht','Message','Mensaje')}<textarea name="message" rows="6" required maxlength="5000"></textarea></label>
 ${endpoint?'':`<p id="offline">${t('Der Versand ist noch nicht eingerichtet. Deine Eingaben bleiben im Browser.','Sending is not set up yet. Your entries stay in your browser.','El envío aún no está disponible. Los datos se quedan en tu navegador.')}</p>`}
 <input name="website" type="text" autocomplete="off" tabindex="-1" hidden>
 ${endpoint?`<p>${t('Versand über Google Apps Script an Gmail.','Sent via Google Apps Script to Gmail.','Envío mediante Google Apps Script a Gmail.')}</p>`:''}
 <button class="btn primary" ${endpoint?'':'disabled aria-describedby="offline"'}>${t('Nachricht senden','Send message','Enviar mensaje')}${arrow}</button>
 <p id="delivery" role="status" aria-live="polite"></p></form>
 <p>${link('privacy')}</p>
 ${config.linkedin?`<a target="_blank" rel="noopener noreferrer" href="${esc(config.linkedin)}">LinkedIn ↗</a>`:''}</article>`
 }
 if(key==='game')body=`<section class="page game"><h1>${pawn}${title}</h1><p>${desc}</p>
 <div class="player">Pablo <time id="computer-time">05:00</time></div>
 <div class="arena">
  <div id="board" inert></div>
  <div class="board-panel" id="choose"><h2>${t('Welche Farbe spielst du?','Choose your colour','Elige tu color')}</h2>
   <div>${['w','b'].map(c=>`<button data-side="${c}"><svg class="piece ${c==='w'?'white':''}" viewBox="0 0 100 100" aria-hidden="true"><use href="#shape-k"/></svg>${c==='w'?t('Weiß','White','Blancas'):t('Schwarz','Black','Negras')}</button>`).join('')}</div>
  </div>
  <div class="board-panel" id="outcome" role="status" hidden><h2></h2><p></p><button class="btn" id="again">${t('Revanche','Rematch','Revancha')}</button></div>
 </div>
 <div class="player">${t('Du','You','Tú')} <time id="human-time">05:00</time></div>
 <div class="game-controls"><p id="state" role="status"></p><button class="btn" id="restart">${t('Neue Partie','New game','Nueva partida')}</button></div></section><script defer src="${a}play.js?${version}"></script>`
 index.push({title:item?local(item.title):title,path:here,text:body.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ')})
 const updated=new Date().toLocaleDateString(lang,{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Europe/Berlin'})
 const pic=item?.images?.[0]||'san-francisco.webp'
 write(here+'index.html',`<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · Pablo Cuadra</title><meta name="description" content="${desc}">
<link rel="canonical" href="${url}"><meta property="og:url" content="${url}"><meta property="og:title" content="${title} · Pablo Cuadra"><meta property="og:description" content="${desc}"><meta property="og:image" content="${config.url}assets/${esc(pic)}">
<link rel="icon" href="${a}favicon.png"><link rel="stylesheet" href="${a}style.css?${version}">
<script defer src="${a}session.js?${version}" data-endpoint="${members}"></script><script src="${a}site.js?${version}" defer></script><script defer src="${root}assets/carbon.js?${version}"></script></head>
<body data-root="${root}" data-home="${href('home')}"><a class="skip" href="#main">${t('Zum Inhalt','Skip to content','Ir al contenido')}</a>
${symbols}<header><div class="wrap"><a class="brand" href="${href('home')}"><img src="${a}pablo.webp" alt="">Pablo Cuadra</a>
<nav id="nav">${['home','projects','posts','ideas','about','contact'].map(k=>`<a href="${href(k)}"${section===k?' aria-current="page"':''}>${labels[k]}</a>`).join('')}</nav>
<div class="tools"><button id="find" aria-label="${search}">${icon('search')}</button><button id="theme" aria-label="${t('Dunkelmodus','Dark mode','Modo oscuro')}">${icon('moon')}${icon('sun')}</button>
<details id="lang"><summary>${lang.toUpperCase()} ${icon('down')}</summary><div>${languages.map((code,j)=>`<a lang="${code}" aria-label="${['Deutsch','English'][j]}" href="${root+address(code,key)}">${code.toUpperCase()}</a>`).join('')}</div></details><button id="menu" aria-label="Menu" aria-controls="nav" aria-expanded="false">${icon('menu')}</button></div></div></header>
<main id="main" class="wrap">${config.chess&&['home','about','game'].includes(key)?fs.readFileSync('assets/pieces.svg','utf8'):''}${body}</main>
<footer class="wrap"><div class="signature"><a class="maker" target="_blank" rel="noopener noreferrer" href="${esc(config.makerworld)}" aria-label="${t('Meine 3D-Modelle auf MakerWorld','My 3D models on MakerWorld','Mis modelos 3D en MakerWorld')}" title="MakerWorld">
<svg viewBox="0 0 100 100" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M0 11 27 0 50 9 73 0 100 11V89L73 100 50 91 27 100 0 89ZM27 4V37L50 46V13ZM73 4V37L96 46V13ZM5 50 27 59 50 50 27 41ZM50 50 73 59 95 50 73 41ZM4 54V87L27 96V63ZM50 54V87L73 96V63Z"/></svg></a>
<span>© Pablo Cuadra · ${version}<br>${t('Aktualisiert','Updated','Actualizado')} · ${updated}</span></div>
${badge}
<div class="footer-links"><a href="${href('privacy')}">${labels.privacy}</a>
<a id="account" href="${href('profil')}">${account}</a></div></footer>
<dialog id="dialog"><form method="dialog"><button aria-label="${t('Schließen','Close','Cerrar')}">×</button></form><h2>${search}</h2><input type="search" aria-label="${search}" placeholder="${t('Suchbegriff eingeben','Search this site','Buscar en el sitio')}" autofocus><div id="results"></div></dialog></body></html>`)
}}



