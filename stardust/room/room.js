/* The room around the game: door, faces, chat, gifts, host's tools.
   Gifts are decided in one place, on the host's phone, so two people can never give to the same person at once.
   The host's phone keeps the list, everyone else only receives it and catches up after a lost connection. */
const $=id=>document.getElementById(id);
const q=new URLSearchParams(location.search),LOCAL=['localhost','127.0.0.1'].includes(location.hostname);
const MOCK=LOCAL&&q.has('mock'),HOST=location.hash==='#host',LANG=q.get('lang')==='ru'?'ru':'en';
const K='stardust-room'+(MOCK?'-test-'+(q.get('mock')||'1'):'')+'-';
const T={
en:{title:'We Are<b>Stardust</b>',sub:'Our circle meets here. What is shared in the circle stays in the circle.',name:'Your name',key:'Host key',enter:'Enter the circle',allow:'Please allow the camera and the microphone.',
  opening:'Opening…',lobby:'You are at the door. Alexandra will let you in shortly.',badLink:'Please open the full link from your invitation letter.',invite:'Copy the invitation link',copied:'The link is copied',refused:'You have left the circle.',error:'The connection was lost. Tap the button to come back.',badKey:'This key does not fit.',nocam:'Your camera or microphone is closed for this page. Allow them in the browser settings and come back.',
  zoomSub:'Today our circle meets in Zoom. Open the video first, then your cards.',zoomGo:'Open Zoom',cards:'Cards',faces:'Faces',mic:'Microphone',cam:'Camera',chat:'Chat',people:'Circle',leave:'Leave',leaveQ:'Leave the circle?',
  chatHint:'Write to the circle or send one of your cards. The chat disappears when the circle ends.',say:'Message',send:'Send',mine:'Send a card:',you:'you',lost:'Connection is weak, holding your place…',back:'We are together again',muted:'The host has turned your microphone off',
  waiting:'At the door',letIn:'Let in',no:'Decline',play:'I play',lead:'I only lead',rounds:['Tutorial','Round 1 · Hero','Round 2 · Situation','Round 3 · Resources','Table is ready','Round 4 · Story'],again:'Please try once more',gave:'gave',got:'has a gift',mute:'Mute',out:'Remove',outQ:n=>'Remove '+n+' from the circle?',away:'away',fromCircle:'Gift from the circle',circleName:'the circle',fresh:'Start a new circle',freshQ:'Start a new circle? Everyone’s cards and gifts will be cleared.',knock:n=>n+' is at the door',wasPlaying:'Your role is fixed once the first gift is given.',hostAway:'One moment, the host is coming back'},
ru:{title:'Мы<b>звёздная пыль</b>',sub:'Наш круг встречается здесь. Всё, чем делятся в круге, остаётся в круге.',name:'Как тебя зовут?',key:'Ключ ведущей',enter:'Войти в круг',allow:'Разреши, пожалуйста, камеру и микрофон.',
  opening:'Открываем…',lobby:'Ты у двери. Александра сейчас тебя впустит.',badLink:'Открой, пожалуйста, полную ссылку из письма с приглашением.',invite:'Скопировать ссылку для приглашения',copied:'Ссылка скопирована',refused:'Ты вышла из круга.',error:'Связь прервалась. Нажми кнопку, чтобы вернуться.',badKey:'Этот ключ не подходит.',nocam:'Камера или микрофон закрыты для этой страницы. Разреши их в настройках браузера и вернись.',
  zoomSub:'Сегодня наш круг встречается в Zoom. Сначала открой видео, потом свои карты.',zoomGo:'Открыть Zoom',cards:'Карты',faces:'Лица',mic:'Микрофон',cam:'Камера',chat:'Чат',people:'Круг',leave:'Выйти',leaveQ:'Выйти из круга?',
  chatHint:'Напиши кругу или отправь свою карту. Когда круг закончится, чат исчезнет.',say:'Сообщение',send:'Отправить',mine:'Отправить карту:',you:'ты',lost:'Связь слабая, держим твоё место…',back:'Мы снова вместе',muted:'Ведущая выключила твой микрофон',
  waiting:'У двери',letIn:'Впустить',no:'Отказать',play:'Я играю',lead:'Я только веду',rounds:['Обучение','Круг 1 · Герой','Круг 2 · Ситуация','Круг 3 · Ресурсы','Стол готов','Круг 4 · История'],again:'Не получилось, попробуй ещё раз',gave:'подарила',got:'есть подарок',mute:'Тише',out:'Убрать',outQ:n=>'Убрать из круга: '+n+'?',away:'нет связи',fromCircle:'Подарок от круга',circleName:'круг',fresh:'Начать новый круг',freshQ:'Начать новый круг? Карты и подарки у всех исчезнут.',knock:n=>n+' у двери',wasPlaying:'После первого подарка роль уже не меняется.',hostAway:'Минуту, ведущая возвращается'}
};
const t=T[LANG],esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const mem={get(k){try{return JSON.parse(localStorage.getItem(K+k));}catch(e){return null;}},set(k,v){try{localStorage.setItem(K+k,JSON.stringify(v));}catch(e){}}};
const newId=()=>[...crypto.getRandomValues(new Uint8Array(9))].map(b=>b.toString(36).padStart(2,'0')).join('');
let pid=mem.get('pid');if(!pid)mem.set('pid',pid=newId());
let cfg={},net=null,people=[],waiting=[],talk=null,myName=mem.get('name')||'',view='cards',inside=false,wantMic=true,wantCam=true,gameInfo={round:0},unread=0,playing=true,gave=null;
/* led: what everyone knows {players:[{pid,name,here,round,gave,got}]};  book: the host's own full list */
let led={players:[]},book=null;

document.documentElement.lang=LANG;
$('dTitle').innerHTML=t.title;$('dSub').textContent=t.sub;$('name').placeholder=t.name;$('name').value=myName;$('hostKey').placeholder=t.key;$('enter').textContent=t.enter;
[['mic','mic'],['cam','cam'],['chatBtn','chat'],['pplBtn','people'],['leave','leave']].forEach(([i,k])=>$(i).setAttribute('aria-label',t[k]));
document.querySelector('#chat h2').textContent=t.chat;document.querySelector('#ppl h2').textContent=t.people;
document.querySelector('#say input').placeholder=t.say;document.querySelector('#say button').setAttribute('aria-label',t.send);
if(HOST){$('hostKey').hidden=false;$('hostKey').value=mem.get('key')||'';}
function toast(m){const e=$('toast');e.textContent=m;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),3200);}
const say=m=>$('doorMsg').textContent=m||'';

/* ---------- the door ---------- */
const ready=fetch('config.json',{cache:'no-store'}).then(r=>r.json()).then(c=>{cfg=c;
  if(cfg.mode==='zoom'&&!MOCK){$('dSub').textContent=t.zoomSub;$('name').hidden=$('hostKey').hidden=true;$('enter').textContent=t.zoomGo;$('enter').onclick=()=>window.open(cfg.zoom_url,'_blank','noopener');
    const a=document.createElement('button');a.className='btn';a.style.cssText='background:none;color:var(--ice);border:1px solid var(--line)';a.textContent=t.cards;a.onclick=()=>window.open('game.html?lang='+LANG,'_blank','noopener');$('enter').after(a);}
}).catch(()=>{});
let invite=null;
async function door(body){
  const r=await fetch(cfg.door,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(HOST?{key:mem.get('key'),...body}:body)});
  if(r.status>=500)throw 0;return r.json();
}
async function enter(){
  await ready;
  myName=$('name').value.trim();if(!myName){$('name').focus();return;}
  mem.set('name',myName);$('enter').disabled=true;say(t.allow);
  let url=null,token=null;
  if(MOCK)token=HOST?'test':null;
  else{
    const body=HOST?{action:'host',key:$('hostKey').value.trim(),pid,name:myName}:{action:'guest',code:q.get('c')||'',pid,name:myName};
    let a;try{a=await door(body);}catch(e){say(t.error);$('enter').disabled=false;return;}
    if(!a.token){say(a.error==='key'?t.badKey:a.error==='code'?t.badLink:t.error);$('enter').disabled=false;return;}
    ({url,token}=a);if(HOST){mem.set('key',body.key);invite=a.code;}
  }
  if(net)await net.close();
  const n=net=MOCK?new MockNet():new LiveNet();
  n.on('state',(s,x)=>{if(n===net)onState(s,x);}).on('people',p=>{if(n===net)onPeople(p);}).on('msg',(d,p)=>{if(n===net)onMsg(d,p);}).on('waiting',onWaiting).on('talk',s=>{talk=s;drawFaces();});
  try{await n.join({url,token,name:myName,pid,door});}catch(e){if(n===net)onState('error');}
}
$('enter').onclick=enter;$('name').onkeydown=$('hostKey').onkeydown=e=>{if(e.key==='Enter')enter();};
function onState(s,x){
  if(s==='camera'){$('preview').srcObject=new MediaStream([x]);$('preview').hidden=false;}
  if(s==='lobby')say(t.lobby);
  if(s==='nocam'){if(inside)toast(t.nocam);else{say(t.nocam);$('enter').disabled=false;}}
  if(s==='lost')toast(t.lost);
  if(s==='back'){toast(t.back);hello();}
  if(s==='in')openRoom();
  if(['refused','error','left'].includes(s)){
    inside=false;$('room').hidden=true;$('door').hidden=false;$('enter').disabled=false;$('preview').hidden=true;
    say(s==='error'?t.error:t.refused);
  }
}
function openRoom(){
  inside=true;$('door').hidden=true;$('room').hidden=false;say('');$('pplBtn').hidden=!HOST;
  if(HOST){book=mem.get('book')||{id:Date.now(),players:{},gifts:[],lead:false};playing=!book.lead;}
  setPlaying();setView(playing?'cards':'faces');awake();hello();renderChat();drawBar();
}
function setPlaying(){
  $('viewBtn').hidden=!playing;
  if(playing&&!$('game')){const f=document.createElement('iframe');f.id='game';f.title='We Are Stardust';f.allow='clipboard-write; web-share';f.src='game.html';$('stage').appendChild(f);}
  if(!playing&&$('game'))$('game').remove();
}

/* ---------- link with the game ---------- */
const api=()=>$('game')&&$('game').contentWindow&&$('game').contentWindow.roomApi;
window.StarRoom={
  get gameKey(){return K+'game';},lang:LANG,get name(){return myName;},
  onGame(i){const ch=i.round!==gameInfo.round||i.given!==gameInfo.given;gameInfo=i;if(ch)hello();if($('chat').classList.contains('on'))drawMine();},
  onReady(){catchUp();},
  recipients(){return choices(led.players,pid);},
  give(to,card){return new Promise(ok=>{gave={to,card,ok};const h=host();
    if(HOST)decide(pid,to,card);else if(h)net.send({k:'give',to,card},h.sid);else toast(t.hostAway);
    setTimeout(()=>{if(gave&&gave.ok===ok){gave=null;ok(false);}},8000);});},
  sendCard(c){post({card:c});}
};
const host=()=>people.find(p=>p.owner&&!p.me);

/* Who can this person give to? Everyone without a gift, except a choice that would leave the last person with only themselves. */
function choices(ps,from){
  const need=ps.filter(p=>!p.got),givers=ps.filter(p=>!p.gave&&p.pid!==from);
  return need.filter(p=>{if(p.pid===from)return false;
    const r=need.filter(x=>x!==p);
    return !(givers.length===1&&r.length===1&&givers[0].pid===r[0].pid);});
}
function hello(){
  if(!inside)return;
  if(HOST){if(playing)meet({pid,name:myName,round:gameInfo.round});publish();}
  else net.send({k:'hello',round:gameInfo.round});
}
/* host side */
function meet({pid:id,name,round}){const p=book.players[id]||(book.players[id]={at:Date.now()});p.name=name;p.round=round;}
function listed(){return Object.entries(book.players).sort((a,b)=>a[1].at-b[1].at).map(([id,p])=>({pid:id,name:p.name,round:p.round||0,here:people.some(x=>x.pid===id),gave:book.gifts.some(g=>g.from===id),got:book.gifts.some(g=>g.to===id)}));}
function publish(){
  if(!HOST||!book)return;mem.set('book',book);led={players:listed()};
  people.filter(p=>!p.me&&p.pid).forEach(p=>net.send({k:'led',id:book.id,players:led.players,gift:giftFor(p.pid)},p.sid));
  catchUp(giftFor(pid));drawPeople();
}
function giftFor(id){const g=book.gifts.find(g=>g.to===id);return g?{card:g.card,from:g.from?(book.players[g.from]||{}).name:t.circleName}:null;}
function decide(from,to,card){
  if(!/^r\d\d$/.test(card)||!book.players[from])return;
  if(!book.gifts.some(g=>g.from===from)&&choices(listed(),from).some(p=>p.pid===to))book.gifts.push({from,to,card});
  publish();
}
/* everyone */
let gift=null;
function catchUp(g){
  if(g!==undefined)gift=g;
  const me=led.players.find(p=>p.pid===pid),a=api();
  if(gave&&me&&me.gave){const f=gave;gave=null;f.ok(true);}
  else if(gave&&(led.players.find(p=>p.pid===gave.to)||{got:true}).got){const f=gave;gave=null;f.ok(false);}
  if(a){if(me&&me.gave)a.given();if(gift)a.gift(gift);a.people();}
}
function onPeople(p){
  const before=people;people=p;
  const me=p.find(x=>x.me);if(me&&wantMic&&!me.mic&&before.find(x=>x.me&&x.mic)){wantMic=false;toast(t.muted);}
  drawFaces();drawBar();
  if(HOST&&book){const a=before.map(x=>x.pid+x.sid).sort().join(),b=p.map(x=>x.pid+x.sid).sort().join();if(a!==b)publish();}
  else if(p.some(x=>x.owner&&!x.me)&&!before.some(x=>x.owner&&!x.me&&p.some(y=>y.sid===x.sid)))hello();
}
function onMsg(d,from){
  if(!d||typeof d!=='object')return;
  if(d.k==='chat')addChat(d,from.name);
  if(HOST&&from.pid&&book){
    if(d.k==='hello'){meet({pid:from.pid,name:from.name,round:+d.round||0});publish();}
    if(d.k==='give')decide(from.pid,String(d.to),String(d.card));
  }
  if(!HOST&&from.owner){
    if(d.k==='led'){led={players:d.players};
      if(d.id&&d.id!==mem.get('circle')){const old=mem.get('circle');mem.set('circle',d.id);if(old!==null||gameInfo.round>1)return fresh();}
      catchUp(d.gift);}
  }
}
function fresh(){gift=null;gave=null;chat=[];unread=0;renderChat();drawBar();const a=api();if(a)a.reset();}

/* ---------- faces ---------- */
const tiles=new Map(),sounds=new Map();
function drawFaces(){
  const box=$('faces'),order=[...people].sort((a,b)=>(b.owner-a.owner)||(a.me-b.me)||a.sid.localeCompare(b.sid));
  for(const[s,e]of tiles)if(!people.some(p=>p.sid===s)){e.remove();tiles.delete(s);}
  for(const[s,e]of sounds)if(!people.some(p=>p.sid===s)){e.remove();sounds.delete(s);}
  order.forEach((p,i)=>{
    let e=tiles.get(p.sid);
    if(!e){e=document.createElement('div');e.innerHTML='<span class="ini"></span><video autoplay playsinline muted></video><span class="mu"><svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M4 4l16 16"/></svg></span><span class="nm"></span>';e.querySelector('video').muted=true;tiles.set(p.sid,e);}
    e.className='tile'+(p.me?' me':'')+(p.cam?'':' nocam')+(p.mic?'':' muted')+(talk===p.sid?' talk':'')+(i===order.length-1&&order.length>2&&order.length%2?' last-odd':'');
    e.querySelector('.ini').textContent=(p.name||'?').trim().slice(0,1).toUpperCase();e.querySelector('.nm').textContent=p.me?t.you:p.name;
    const v=e.querySelector('video');if(p.video&&v.dataset.id!==p.video.id){v.srcObject=new MediaStream([p.video]);v.dataset.id=p.video.id;v.play().catch(()=>{});}
    if(box.children[i]!==e)box.insertBefore(e,box.children[i]||null);
    if(p.audio){let a=sounds.get(p.sid);if(!a){a=document.createElement('audio');a.autoplay=true;$('sound').appendChild(a);sounds.set(p.sid,a);}
      if(a.dataset.id!==p.audio.id){a.srcObject=new MediaStream([p.audio]);a.dataset.id=p.audio.id;a.play().catch(()=>{});}}
  });
  const wide=innerWidth>innerHeight;box.style.setProperty('--cols',people.length<2?1:wide?Math.ceil(Math.sqrt(people.length*1.4)):2);
  box.querySelectorAll('.last-odd').forEach(e=>{if(wide)e.classList.remove('last-odd');});
}
function setView(v){view=v;document.body.classList.toggle('faces',v==='faces');$('viewBtn').textContent=v==='faces'?t.cards:t.faces;if(net)net.quality(v==='faces');drawFaces();}
$('faces').onclick=()=>{if(view==='cards')setView('faces');};
$('viewBtn').onclick=()=>{sheet(null);setView(view==='cards'?'faces':'cards');};
addEventListener('resize',()=>{if(inside)drawFaces();});

/* ---------- bar ---------- */
function drawBar(){const me=people.find(p=>p.me)||{mic:wantMic,cam:wantCam};$('mic').classList.toggle('off',!me.mic);$('cam').classList.toggle('off',!me.cam);
  const c=$('chatBtn').querySelector('i');c.hidden=!unread;c.textContent=unread;const w=$('pplBtn').querySelector('i');w.hidden=!waiting.length;w.textContent=waiting.length;}
$('mic').onclick=()=>{wantMic=!people.find(p=>p.me)?.mic;net.mic(wantMic);};
$('cam').onclick=()=>{wantCam=!people.find(p=>p.me)?.cam;net.cam(wantCam);};
$('leave').onclick=async()=>{if(!confirm(t.leaveQ))return;const n=net;net=null;await n.close();onState('left');};
function sheet(id){['chat','ppl'].forEach(s=>$(s).classList.toggle('on',s===id&&!$(s).classList.contains('on')));
  $('chatBtn').classList.toggle('on',$('chat').classList.contains('on'));$('pplBtn').classList.toggle('on',$('ppl').classList.contains('on'));
  if($('chat').classList.contains('on')){unread=0;drawMine();$('log').scrollTop=1e6;}drawBar();}
$('chatBtn').onclick=()=>sheet('chat');$('pplBtn').onclick=()=>{drawPeople();sheet('ppl');};
document.querySelectorAll('.x').forEach(b=>b.onclick=()=>sheet(null));

/* ---------- chat: lives only in memory ---------- */
let chat=[];
const pic=c=>c&&['hero','sit','res'].includes(c.k)&&/^[a-z0-9-]{1,30}$/.test(c.s)?`../img/${c.k}/${c.s}.webp`:null;
function post(d){net.send({k:'chat',...d});addChat(d,myName,true);}
function addChat(d,name,mine){const m={name,mine,text:typeof d.text==='string'?d.text.slice(0,800):'',card:pic(d.card)};if(!m.text&&!m.card)return;
  chat.push(m);renderChat();if(!mine&&!$('chat').classList.contains('on')){unread++;drawBar();}}
function renderChat(){$('log').innerHTML=chat.length?chat.map(m=>`<div class="m${m.mine?' mine':''}"><small>${esc(m.name)}</small>${m.card?`<img src="${m.card}" alt="">`:`<div>${esc(m.text)}</div>`}</div>`).join(''):`<p class="hint">${t.chatHint}</p>`;$('log').scrollTop=1e6;}
$('log').onclick=e=>{if(e.target.tagName==='IMG'){$('zoom').querySelector('img').src=e.target.src;$('zoom').hidden=false;}};
$('zoom').onclick=()=>$('zoom').hidden=true;
function drawMine(){const a=api(),c=a?a.cards():[];$('mine').hidden=!c.length;$('mine').innerHTML=`<span>${t.mine}</span>`+c.map((x,i)=>`<button data-i="${i}"><img src="${pic(x)}" alt=""></button>`).join('');
  $('mine').querySelectorAll('button').forEach(b=>b.onclick=()=>post({card:c[+b.dataset.i]}));}
$('say').onsubmit=e=>{e.preventDefault();const i=$('say').querySelector('input'),v=i.value.trim();if(v){post({text:v});i.value='';}};

/* ---------- host's tools ---------- */
function onWaiting(w){
  if(book&&book.ok)w=w.filter(x=>{if(!book.ok.includes(x.pid))return true;if(!onWaiting.sent.has(x.id)){onWaiting.sent.add(x.id);setTimeout(()=>onWaiting.sent.delete(x.id),4000);letIn(x.id,true);}return false;});
  const n=w.find(x=>!waiting.some(y=>y.id===x.id));waiting=w;if(n)toast(t.knock(n.name));drawBar();drawPeople();}
onWaiting.sent=new Set();
function letIn(id,ok){Promise.resolve(net.admit(id,ok)).then(a=>{if(a&&a.error)toast(t.again);},()=>toast(t.again));}
function drawPeople(){
  if(!HOST||!book)return;const ps=listed(),started=book.gifts.length>0;
  const allGave=ps.filter(p=>p.here).every(p=>p.gave);
  $('people').innerHTML=(waiting.length?`<small>${t.waiting}</small>`+waiting.map(w=>`<div class="row"><div><b>${esc(w.name)}</b></div><button data-a="no" data-i="${esc(w.id)}">${t.no}</button><button class="go" data-a="in" data-i="${esc(w.id)}">${t.letIn}</button></div>`).join('')+'<br>':'')
   +`<div class="sw"><button data-a="play" class="${playing?'on':''}">${t.play}</button><button data-a="lead" class="${playing?'':'on'}">${t.lead}</button></div>`
   +ps.map(p=>`<div class="row${p.here?'':' gone'}"><div><b>${esc(p.name)}${p.pid===pid?' ('+t.you+')':''}</b><small>${p.here?t.rounds[p.round]:t.away}${p.gave?' · '+t.gave:''}${p.got?' · '+t.got:''}</small></div>`
     +(!p.got&&allGave&&started&&p.here?`<button class="go" data-a="star" data-i="${esc(p.pid)}">${t.fromCircle}</button>`:'')
     +(p.pid===pid?'':(p.here?`<button data-a="mute" data-i="${esc(p.pid)}">${t.mute}</button>`:'')+`<button data-a="out" data-i="${esc(p.pid)}">${t.out}</button>`)+'</div>').join('')
   +`<br>${invite?`<button class="mini" data-a="invite">${t.invite}</button> `:''}<button class="mini" data-a="fresh">${t.fresh}</button>`;
}
$('people').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;const a=b.dataset.a,i=b.dataset.i,p=people.find(x=>x.pid===i);
  if(a==='in'||a==='no'){const w=waiting.find(x=>x.id===i);if(a==='in'&&w){book.ok=[...new Set([...(book.ok||[]),w.pid])];mem.set('book',book);}letIn(i,a==='in');}
  if(a==='invite'){const l=location.origin+location.pathname+'?c='+invite+(LANG==='ru'?'&lang=ru':'');navigator.clipboard.writeText(l).then(()=>toast(t.copied),()=>prompt('',l));}
  if(a==='mute'&&p)net.mute(p.sid);
  if(a==='out'&&confirm(t.outQ(book.players[i].name))){book.ok=(book.ok||[]).filter(x=>x!==i);if(p)Promise.resolve(net.remove(p.sid)).catch(()=>toast(t.again));delete book.players[i];publish();}
  if(a==='star'){const n=String(1+Math.floor(Math.random()*28)).padStart(2,'0');book.gifts.push({from:null,to:i,card:'r'+n});publish();}
  if(a==='play'||a==='lead'){const on=a==='play';if(on===playing)return;if(book.gifts.length){toast(t.wasPlaying);return;}
    playing=on;book.lead=!on;if(!on)delete book.players[pid];setPlaying();setView(on?'cards':'faces');hello();}
  if(a==='fresh'&&confirm(t.freshQ)){const keep=book.lead;book={id:Date.now(),players:{},gifts:[],lead:keep,ok:book.ok};
    people.filter(x=>!x.me&&x.pid).forEach(x=>meet({pid:x.pid,name:x.name,round:0}));fresh();hello();}
};

/* ---------- two hours on one phone ---------- */
let lock=null;
async function awake(){try{lock=await navigator.wakeLock.request('screen');}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(document.hidden||!inside)return;awake();
  document.querySelectorAll('video,audio').forEach(v=>v.srcObject&&v.play().catch(()=>{}));
  const me=people.find(p=>p.me);if(me&&wantCam&&me.video&&me.video.readyState==='ended'){net.cam(false);setTimeout(()=>net&&net.cam(true),400);}});
addEventListener('beforeunload',e=>{if(inside&&!MOCK){e.preventDefault();e.returnValue='';}});
addEventListener('pagehide',()=>{if(MOCK&&net)net.close();});
/* keep the chat field above the phone keyboard */
if(window.visualViewport)visualViewport.addEventListener('resize',()=>{const k=innerHeight-visualViewport.height>120;document.documentElement.style.setProperty('--vh',k?visualViewport.height+'px':'100dvh');if(k){scrollTo(0,0);$('log').scrollTop=1e6;}});
