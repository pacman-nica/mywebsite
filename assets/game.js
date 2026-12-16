import {Chess} from './chess.js'

const $=s=>document.querySelector(s)
const t=(...a)=>a[['de','en','es'].indexOf(document.documentElement.lang)]
let game,chosen,moves,remaining,start,timeout,over,human,frame
const points={p:100,b:330,n:320,r:500,q:900,k:0}
const names={
 q:t('Dame','Queen','Dama'),r:t('Turm','Rook','Torre'),
 b:t('Läufer','Bishop','Alfil'),n:t('Springer','Knight','Caballo'),
 p:t('Bauer','Pawn','Peón'),k:t('König','King','Rey')
}
function figure(type,color){
 return `<svg aria-hidden="true" class="piece ${color==='w'?'white':''}" viewBox="0 0 100 100"><use href="#shape-${type}"/><use class="glaze" href="#shape-${type}"/></svg>`
}
const promotion=document.createElement('dialog')
promotion.id='promotion'
promotion.setAttribute('aria-labelledby','promotion-title')
promotion.innerHTML=`<h2 id="promotion-title">${t('Bauer umwandeln','Promote pawn','Coronar peón')}</h2>
 <div class="choices"></div><button type="button">${t('Abbrechen','Cancel','Cancelar')}</button>`
document.body.append(promotion)
promotion.querySelector('button').onclick=()=>promotion.close()
function finishMove(move){
 play(move)
 if(!over)timeout=setTimeout(bot,550)
}
function choosePromotion(options){
 const choices=promotion.querySelector('.choices')
 choices.replaceChildren()
 for(const type of ['q','r','b','n']){
  const move=options.find(m=>m.promotion===type)
  if(!move)continue
  const choice=document.createElement('button')
  choice.dataset.piece=type
  choice.innerHTML=figure(type,human)+names[type]
  choice.onclick=()=>{
   if(!promotion.open||over)return
   promotion.close()
   finishMove(move)
  }
  choices.append(choice)
 }
 promotion.showModal()
}
function draw(){
 $('#board').replaceChildren()
 const squares=game.board().flat()
 if(human==='b')squares.reverse()
 squares.forEach((piece,index)=>{
 const i=human==='b'?63-index:index
 const sq='abcdefgh'[i%8]+(8-Math.floor(i/8))
 const b=document.createElement('button')
 if(piece){
  b.innerHTML=figure(piece.type,piece.color)
  b.dataset.piece=piece.type
 }
 const side=piece?.color==='w'?t('Weiß','White','Blancas'):t('Schwarz','Black','Negras')
 b.setAttribute('aria-label',sq+' '+(piece?side+' '+names[piece.type]:''))
 b.classList.toggle('shade',!!((i%8+Math.floor(i/8))%2))
 b.classList.toggle('selected',sq===chosen)
 b.classList.toggle('target',moves.some(m=>m.to===sq))
 b.onclick=()=>{
 if(over||game.turn()!==human)return
 const options=moves.filter(m=>m.to===sq)
 if(options.length){
 if(options.some(m=>m.promotion))choosePromotion(options)
 else finishMove(options[0])
 }else{
 chosen=sq;moves=game.moves({square:sq,verbose:true});draw()
 }
 }
 $('#board').append(b)
 })
}
// Search on a copy. chess.js 1.4 uses 0x88 square indices internally.
function bestReply(position,budget){
 const probe=new Chess(position.fen())
 const deadline=performance.now()+budget
 const expired=Symbol()
 let nodes=0
 function evaluate(){
  let score=0
  for(let i=0;i<120;i++){
   if(i&8){i+=7;continue}
   const p=probe._board[i]
   if(!p)continue
   const x=i%16,y=Math.floor(i/16)
   const rank=p.color==='w'?7-y:y
   const center=7-Math.abs(x-3.5)-Math.abs(y-3.5)
   let value=points[p.type]
   if(p.type==='p')value+=rank*8+center*4
   if(p.type==='n'||p.type==='b')value+=center*7+(rank>0?12:0)
   if(p.type==='k')value+=rank===0&&(x===6||x===2)?40:-center*5
   score+=p.color===probe.turn()?value:-value
  }
  return score
 }
 const priority=m=>(points[m.promotion]||0)+(m.captured?10*points[m.captured]-points[m.piece]:0)
 function search(depth,alpha,beta,ply){
  if((++nodes&63)===0&&performance.now()>deadline)throw expired
  const check=probe.inCheck()
  if(depth<=0&&!check)return evaluate()
  const legal=probe._moves()
  if(!legal.length)return check?ply-100000:0
  if(depth<=0)return evaluate()
  legal.sort((a,b)=>priority(b)-priority(a))
  let best=-Infinity
  for(const move of legal){
   probe._makeMove(move)
   const score=-search(depth-1,-beta,-alpha,ply+1)
   probe._undoMove()
   best=Math.max(score,best)
   alpha=Math.max(alpha,score)
   if(alpha>=beta)break
  }
  return best
 }
 const root=probe._moves()
 let chosen=root[0]
 for(let depth=1;depth<=4;depth++){
  let best=-Infinity,next
  try{
   for(const move of root){
    probe._makeMove(move)
    const value=-search(depth-1,-Infinity,-best,1)
    probe._undoMove()
    if(value>best){best=value;next=move}
   }
  }catch(e){if(e===expired)break;throw e}
  chosen=next
  if(best>99000)break
  root.unshift(...root.splice(root.indexOf(chosen),1))
 }
 const square=i=>'abcdefgh'[i%16]+(8-Math.floor(i/16))
 return {from:square(chosen.from),to:square(chosen.to),promotion:chosen.promotion}
}
function bot(){
 if(over||game.turn()===human)return
 tick()
 if(!over)play(bestReply(game,Math.min(380,remaining[game.turn()]/12)))
}
function renderClock(side,clock){
 const ms=Math.max(0,Math.ceil(remaining[side]))
 const urgent=ms<=30000
 const sec=urgent?Math.floor(ms/1000):Math.ceil(ms/1000)
 const base=[Math.floor(sec/60),sec%60].map(n=>String(n).padStart(2,'0')).join(':')
 const value=urgent?base+'.'+String(ms%1000).padStart(3,'0'):base
 if(clock.textContent!==value)clock.textContent=value
 clock.classList.toggle('urgent',urgent)
 clock.classList.toggle('running',!over&&side===game.turn())
}
function tick(){
 if(over)return
 const now=performance.now(),side=game.turn()
 remaining[side]-=now-start
 start=now
 renderClock(human,$('#human-time'))
 renderClock(human==='w'?'b':'w',$('#computer-time'))
 if(remaining[side]<=0)finish(side===human?'loss':'win',t('Zeit abgelaufen','Time up','Tiempo agotado'))
}
function runClock(){
 tick()
 if(!over)frame=requestAnimationFrame(runClock)
}
function finish(result,reason){
 over=true
 clearTimeout(timeout)
 cancelAnimationFrame(frame)
 promotion.close()
 $('#board').inert=true
 document.querySelectorAll('.running').forEach(el=>el.classList.remove('running'))
 const messages={
  loss:[t('Verloren!','You lost!','¡Perdiste!'),t('Aber nicht schlimm, versuche es einfach nochmal.','No worries, just give it another go.','No pasa nada, inténtalo otra vez.')],
  win:[t('Gewonnen!','You won!','¡Ganaste!'),t('Als Gastgeber muss ich dich ja bei Laune halten. 😉','A good host keeps the guests happy. 😉','Como buen anfitrión, tengo que mantenerte de buen humor. 😉')],
  draw:[t('Remis!','Draw!','¡Tablas!'),t('Wir nennen das einfach Diplomatie.','Let’s call it diplomacy.','Lo llamaremos diplomacia.')]
 }
 const panel=$('#outcome')
 panel.dataset.result=result
 panel.querySelector('h2').textContent=messages[result][0]
 panel.querySelector('p').textContent=messages[result][1]
 panel.hidden=false
 $('#restart').hidden=true
 $('#state').textContent=reason
 $('#again').focus({preventScroll:true})
}
function play(m){
 tick();if(over)return
 game.move(m)
 chosen=null;moves=[]
 draw()
 if(game.isCheckmate())return finish(game.turn()===human?'loss':'win',t('Schachmatt','Checkmate','Jaque mate'))
 if(game.isDraw())return finish('draw',t('Unentschieden','Draw','Empate'))
 $('#state').textContent=game.turn()===human?t('Du bist am Zug','Your move','Tu turno'):'Pablo …'
}
function reset(){
 promotion.close()
 clearTimeout(timeout);cancelAnimationFrame(frame)
 over=true;human=null;game=new Chess();remaining={w:300000,b:300000};chosen=null;moves=[]
 $('#outcome').hidden=true
 $('#choose').hidden=false
 $('#board').inert=true
 $('#restart').hidden=true
 $('#state').textContent=''
 renderClock('b',$('#computer-time'))
 renderClock('w',$('#human-time'))
 draw()
}
document.querySelectorAll('[data-side]').forEach(button=>button.onclick=()=>{
 human=button.dataset.side
 $('#choose').hidden=true
 $('#board').inert=false
 $('#restart').hidden=false
 over=false
 draw()
 start=performance.now()
 runClock()
 const first=game.turn()===human
 $('#state').textContent=first?t('Du bist am Zug','Your move','Tu turno'):'Pablo …'
 if(!first)timeout=setTimeout(bot,450)
})
$('#restart').onclick=$('#again').onclick=()=>{reset();$('[data-side]').focus({preventScroll:true})}
reset()
