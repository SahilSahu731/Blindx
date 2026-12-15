const $=id=>document.getElementById(id);
/* ---------- paper and handwriting ---------- */
const calm=matchMedia('(prefers-reduced-motion: reduce)');
// [font, size factor] — a different hand for each stranger
const HANDS=[['Covered By Your Grace',1],['Reenie Beanie',1.22],['Shadows Into Light',.9],['Nanum Pen Script',1.12],['Kalam',.82],['Gaegu',.98]];
const SCRIPTS=[[/\p{Script=Devanagari}/u,['Kalam',.82]],[/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u,['Yomogi',.8]],[/\p{Script=Hangul}/u,['Nanum Pen Script',1.12]]];
const handFor=(text,h,mine)=>SCRIPTS.find(([re])=>re.test(text))?.[1]||(mine?['Caveat',1.05]:HANDS[(h>>>3)%HANDS.length]);
const PAPERS=['lined','pink','grid','legal','sky','receipt','orange','mint'];
const INKS=['#151a45','#1f34b8','#151a45','#a3123a','#151a45'];
const hash=s=>[...s].reduce((h,c)=>(h*31+c.codePointAt(0))>>>0,7);
const big=()=>innerWidth<620?29:innerWidth<1000?32:43;
const rnd=(a,b)=>a+Math.random()*(b-a);
// What strangers have written, as sent by the server: {id, text, meToo}
let ALL=[];
const facets=seed=>{ // triangles of light and shade that read as crushed paper
  let s=seed;const r=()=>(s=(s*16807)%2147483647)/2147483647;const p=[];
  for(let y=0;y<=5;y++)for(let x=0;x<=6;x++)p.push([x*100/6+(x%6?(r()-.5)*13:0),y*20+(y%5?(r()-.5)*15:0)]);
  let o='';for(let y=0;y<5;y++)for(let x=0;x<6;x++){const a=p[y*7+x],b=p[y*7+x+1],c=p[y*7+x+7],d=p[y*7+x+8];
    for(const t of[[a,b,c],[b,d,c]]){const v=r();o+=`<path d="M${t.map(q=>q.map(n=>n.toFixed(1))).join('L')}Z" fill="${v>.5?'#fff':'#10164a'}" opacity="${(v>.5?(v-.5)*.8:(.5-v)*.62).toFixed(2)}"/>`}}
  return`<svg viewBox="0 0 100 100" preserveAspectRatio="none">${o}</svg>`};
const write=(el,text,hand,base)=>{el.textContent=text;el.style.fontFamily=`"${hand[0]}",cursive`;el.style.fontSize=base*hand[1]+'px';};
function paper(text,{mine,base=big(),label,question}={}){
  const h=hash(text),fly=document.createElement('div'),p=document.createElement('div'),t=document.createElement('div');
  fly.className='fly';p.className='paper '+(mine?'lined':PAPERS[h%PAPERS.length]);t.className='txt';t.dir='auto';
  const size=text.length>90?base*.74:text.length>55?base*.88:base;
  write(t,text,handFor(text,h,mine),size);
  t.style.color=mine?'#1f34b8':INKS[(h>>>5)%INKS.length];if(question){const q=document.createElement('span');q.className='ask';q.textContent=question;p.append(q)}p.append(t);
  if(label){const l=document.createElement('span');l.className='tape';l.textContent=label;p.append(l)}
  const c=document.createElement('div');c.className='crease';c.innerHTML=facets(h%9973+1);p.append(c);
  p.style.rotate=(mine?-2.5:1.5+(h%30)/10)+'deg';fly.append(p);return fly;
}
// A sheet and a crushed ball with the same number of corners, so one can become the other.
const N=20,RECT=[],BALL=[.95,1.05,.9,1.02,1.08,.93,1.03,.88,1.04,.97,1.07,.91,1,1.08,.94,1.02,.9,1.06,.96,1.03];
for(let i=0;i<N;i++){const s=i/5|0,f=i%5/5*100;RECT.push([[f,0],[100,f],[100-f,100],[0,100-f]][s])}
const poly=a=>`polygon(${a.map(p=>p.map(n=>n.toFixed(1)+'%').join(' ')).join(',')})`;
function ballShape(w,h){const r=Math.min(w,h)*.36;return BALL.map((k,i)=>{const a=-2.36+i/N*6.283;return[50+Math.cos(a)*r*k/w*100,50+Math.sin(a)*r*k/h*100]})}
const opt=(duration,easing='ease',extra)=>({duration:calm.matches?1:duration,easing,fill:'both',...extra});
function crumple(fly,dur,back){
  const p=fly.querySelector('.paper')||fly,w=p.offsetWidth,h=p.offsetHeight,b=ballShape(w,h);
  const mid=RECT.map((q,i)=>[(q[0]*.55+b[i][0]*.45)+(i%2?5:-3),(q[1]*.55+b[i][1]*.45)+(i%3?-4:5)]);
  const full=RECT.map(([x,y])=>[x,y]),dir=back?'reverse':'normal';
  // Open sheets keep their tape and shadow, so the clip is dropped as soon as the paper is flat.
  const a=p.animate([{clipPath:poly(full),scale:1},{clipPath:poly(mid),scale:.86,offset:.45},{clipPath:poly(b),scale:.72}],opt(dur,'ease-in-out',{direction:dir}));
  p.querySelector('.crease')?.animate([{opacity:0},{opacity:.9,offset:.5},{opacity:1}],opt(dur,'ease',{direction:dir}));
  p.querySelector('.txt')?.animate([{opacity:1},{opacity:.75,offset:.5},{opacity:.25}],opt(dur,'ease',{direction:dir}));
  if(back)a.onfinish=()=>a.cancel();
}

/* ---------- the pile ---------- */
$('mine').querySelector('.crease').innerHTML=facets(41);
const pile=$('pile');let pileW=0;
function buildPile(force){
  const W=innerWidth,H=$('app').offsetHeight,f=$('form').hidden?430:$('form').offsetTop+$('form').offsetHeight;
  const h=Math.max(150,Math.min(H-44-f+10,640));pile.style.height=h+'px';
  if(W===pileW&&!force)return;pileW=W;pile.replaceChildren();
  const small=W<620,w=small?164:196,n=Math.round(Math.max(22,Math.min(72,W/(small?15:20))));
  const sheets=Array.from({length:n},(_,i)=>i).filter(i=>i%6!==4),first=sheets.length-Math.min(ALL.length,sheets.length);
  for(let i=0;i<n;i++){
    const row=i/n,x=((i*.618034+.06)%1)*(W+w*.7)-w*.6,edge=Math.abs((x+w/2)/W-.5)*2;
    const top=8+row*78+(1-row)*(1-edge)*10;
    if(i%6===4){const b=document.createElement('i'),s=small?74:96,c=['#fffefb','#ff9fc0','#fff09a','#a9e3ff'][i%4];
      b.style.cssText=`left:${x+50}px;top:${top-4}%;width:${s}px;height:${s}px;background:${c};rotate:${i*47}deg;clip-path:${poly(ballShape(s,s).map(p=>p.map(v=>50+(v-50)*1.35)))}`;b.innerHTML=facets(i*31+3);pile.append(b);continue}
    // Each real note appears once, on top. The rest is blank paper, never invented thoughts.
    const at=sheets.indexOf(i)-first,real=at>=0;
    const p=paper(real?ALL[at].text:'',{base:small?22:25,question:real?ALL[at].question:''}).firstChild;
    if(real)p.dataset.i=at;else{p.classList.add('blank');p.className=p.className.replace(/(lined|pink|grid|legal|sky|receipt|orange|mint)/,PAPERS[i%PAPERS.length])}
    p.querySelector('.crease').style.opacity=i%3?.12:.3;
    p.style.cssText+=`left:${x}px;top:${top}%;rotate:${((i*53)%44)-22}deg`;pile.append(p);
  }
}
function thump(force=1){
  if(calm.matches)return;
  for(const e of pile.children){const d=Math.abs(e.offsetLeft+80-innerWidth/2)/innerWidth;
    e.animate([{translate:'0 0'},{translate:`${rnd(-7,7)}px ${-rnd(10,38)*force*(1-d)}px`,easing:'ease-in'},{translate:'0 0'}],{duration:rnd(320,480),delay:d*260,easing:'ease-out'})}
}
const toPile=el=>{const r=el.getBoundingClientRect(),p=pile.getBoundingClientRect();return[innerWidth/2-r.left-r.width/2,Math.min(p.top+90,innerHeight-60)-r.top-r.height/2]};

/* ---------- talking to the server ---------- */
let token='';
async function api(path,body){
  const send=()=>fetch('/api/pile'+path,body?{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':token},body:JSON.stringify(body)}:undefined);
  const renew=async()=>{token=(await(await fetch('/api/auth/csrf')).json()).csrfToken||''};
  let res;
  try{
    if(body&&!token)await renew();
    res=await send();
    if(res.status===403&&body){await renew();res=await send()}
  }catch{throw Object.assign(new Error("We can't reach the pile right now. Check your connection and try again."),{code:'OFFLINE'})}
  const data=await res.json().catch(()=>({}));
  if(!res.ok)throw Object.assign(new Error(data.error||'Something broke on our side. Try again in a minute.'),{code:data.code});
  return data;
}
// Notes this browser reported stay out of sight here, whatever others do.
const GONE='youtoo.reported';let reported=[];
try{const v=JSON.parse(localStorage.getItem(GONE)||'[]');if(Array.isArray(v))reported=v}catch{}
const allowed=list=>(list||[]).filter(m=>!reported.includes(m.id));
async function loadPile(){
  try{const d=await api('');ALL=allowed(d.notes);today=d.today}catch{ALL=[]}
  setMode(mode||(today&&!answered()?'day':'free'));buildPile(true);
}

/* ---------- your notes: this browser holds the only keys ---------- */
// The server cannot tell which notes are yours. These random keys can, and they live here.
const KEY='youtoo.notes.v2';let mine=[];
try{const v=JSON.parse(localStorage.getItem(KEY)||'[]');if(Array.isArray(v))mine=v.filter(n=>typeof n?.key==='string'&&typeof n?.text==='string')}catch{}
const save=()=>{try{mine.length?localStorage.setItem(KEY,JSON.stringify(mine)):localStorage.removeItem(KEY)}catch{}badge()};
const keys=()=>mine.map(n=>n.key);
const news=n=>Math.max(0,(n.total||0)+(n.meToo||0)-(n.seen||0));
function badge(){
  const fresh=mine.reduce((s,n)=>s+news(n),0),b=$('open');
  b.textContent=fresh?`Your notes: ${fresh} new`:mine.length?`Your notes (${mine.length})`:'Your notes';b.classList.toggle('fresh',!!fresh);
}
async function sync(){
  if(!mine.length)return;
  const now=keys(),{notes}=await api('/mine',{keys:now});
  now.forEach((k,i)=>{const n=mine.find(x=>x.key===k);if(n)Object.assign(n,{alive:notes[i].alive,hidden:notes[i].hidden,total:notes[i].total,meToo:notes[i].meToo,matches:notes[i].matches})});
  save();
}
const seen=n=>{n.seen=(n.total||0)+(n.meToo||0);save()};

/* ---------- today's question ---------- */
let today=null,mode='';
const answered=()=>!!today&&mine.some(n=>n.asked===today.id&&n.alive!==false);
function setMode(m){
  mode=today&&m==='day'&&!answered()?'day':'free';
  const day=mode==='day',n=today?.answers||0;
  $('tabday').hidden=$('tabfree').hidden=!today||answered();
  $('tabday').setAttribute('aria-pressed',day);$('tabfree').setAttribute('aria-pressed',!day);
  $('ask').textContent=day?today.question:"What's in your head right now?";
  $('thought').placeholder=day?'answer in one line':'no account, no name, just write it';
  $('waiting').textContent=!day?'':n?`${n} ${n===1?'answer is':'answers are'} waiting. Give yours to see ${n===1?'it':'them'}.`:'Nobody has answered yet. Go first.';
  $('nudge').hidden=day;$('random').hidden=day||!ALL.length;$('seeday').hidden=!answered();
}
async function showDay(){
  const id=++run;busy=false;clearTossed();$('pair').replaceChildren();view('day');scrollTo(0,0);
  $('dayq').textContent=today.question;$('daysub').textContent='Opening them up…';$('answers').replaceChildren();$('dacts').replaceChildren();$('day').focus({preventScroll:true});
  let d;try{d=await api('/today',{keys:keys()})}catch(e){if(id===run){$('daysub').textContent=e.message;$('dacts').replaceChildren(button('Go back',()=>home(true),'go'))}return}
  if(id!==run)return;
  const list=allowed(d.notes);
  $('daysub').textContent=list.length?`${d.total} ${d.total===1?'stranger has':'strangers have'} answered. Pick one up, or come back tomorrow for a new question.`:'You were the first to answer. Come back later today to see who joins you.';
  $('answers').replaceChildren(...list.map(m=>{const f=paper(m.text,{base:29}),p=f.firstChild,b=button(`Pick up: ${m.text}`,()=>pick(m,true));p.append(b);return f}));
  $('dacts').replaceChildren(...(d.total>list.length?[button('Show me others',showDay)]:[]),button('Write anything',()=>home(true),'go'));
}

/* ---------- the moment ---------- */
let guess=null;
const GUESSES=[['Nobody',0,0],['A few (1 to 9)',1,9],['Loads (10 or more)',10,Infinity]];
// Resolves once you have guessed how many strangers had the same thought.
const askGuess=()=>new Promise(done=>{
  head('How many others thought this?','Take a guess before we dig.');
  acts(GUESSES.map(g=>[g[0],()=>{guess=g;done()},true]));$('acts').firstChild.focus({preventScroll:true});
});
const verdict=()=>{
  if(!guess)return'';
  const word=['nobody','a few','loads'][GUESSES.indexOf(guess)];
  if(count>=guess[1]&&count<=guess[2])return count?`You guessed ${word}, and you were right.`:'You guessed nobody, and for now you are right.';
  return count>guess[2]?`You guessed ${word}. You're less alone than you thought.`:count?`You guessed ${word}. Give it time, the pile keeps growing.`:`You guessed ${word}. Nobody yet, but the pile keeps growing.`;
};
let question='',run=0,last='',found=[],count=0,at=0,busy=false;
const wait=(ms,id)=>new Promise(r=>setTimeout(()=>{if(id===run)r()},calm.matches?Math.min(ms,700):ms));
const head=(h,s='')=>{$('head').textContent=h;$('sub').textContent=s;$('say').textContent=[h,s].join(' ')};
const button=(label,fn,cls)=>{const b=document.createElement('button');b.type='button';b.textContent=label;if(cls)b.className=cls;b.onclick=()=>fn(b);return b};
const acts=list=>$('acts').replaceChildren(...list.map(([l,f,go])=>button(l,f,go?'go':'')));
const clearTossed=()=>document.querySelectorAll('.tossed').forEach(e=>e.remove());
const view=v=>{for(const k of['form','stage','help','notes','day'])$(k).hidden=k!==v;pile.classList.toggle('low',['help','notes','day'].includes(v))};
const mineNote=()=>paper(last,{mine:true,label:'You wrote',question});
const people=n=>`${n} other ${n===1?'person':'people'}`;

function home(clear){
  run++;busy=false;clearTossed();$('pair').replaceChildren();view('form');$('err').textContent='';setMode(clear?'free':mode);buildPile();
  if(clear){$('thought').value='';fit()}
  for(const a of $('mine').getAnimations({subtree:true}))a.cancel();
  if(!calm.matches)$('mine').animate([{translate:'0 -40px',opacity:0},{translate:'0 0',opacity:1}],{duration:260,easing:'ease-out'});
  if(matchMedia('(hover:hover)').matches)$('thought').focus({preventScroll:true});
}
function leap(fly,spin=1){
  const[x,y]=toPile(fly);
  fly.animate([{transform:`translate(${x}px,${y}px) rotate(${-260*spin}deg)`,easing:'cubic-bezier(.2,.7,.4,1)'},
    {transform:`translate(${x*.25}px,-70px) rotate(${-30*spin}deg)`,offset:.68,easing:'ease-in'},{transform:'none'}],opt(680));
  const p=fly.firstChild;p.querySelector('.tape')?.animate([{opacity:0},{opacity:0,offset:.93},{opacity:1}],opt(1150));
  const w=p.offsetWidth,h=p.offsetHeight;p.style.clipPath=poly(ballShape(w,h));p.style.scale=.72;p.querySelector('.crease').style.opacity=1;
  setTimeout(()=>{p.style.clipPath='';p.style.scale='';p.querySelector('.crease').style.opacity=.13;crumple(fly,480,true)},calm.matches?0:600);
}
function toss(fly,down){const[x,y]=toPile(fly);crumple(fly,300);fly.animate([{transform:'none'},{transform:`translate(${x}px,${y+(down||0)}px) rotate(300deg)`}],opt(520,'ease-in',{delay:calm.matches?0:200}))}
function strangerNote(m){
  const f=paper(m.text,{label:'A stranger wrote',question:m.question});let sure=false;
  f.firstChild.querySelector('.txt').after(button('Report',async b=>{
    if(busy)return;
    if(!sure){sure=true;b.textContent='Report as harmful?';return}
    b.disabled=true;
    try{await api(`/notes/${m.id}/report`,{})}catch(e){b.disabled=false;b.textContent=e.message;return}
    reported=[m.id,...reported].slice(0,500);try{localStorage.setItem(GONE,JSON.stringify(reported))}catch{}
    const id=++run;busy=true;acts([]);ALL=allowed(ALL);found=allowed(found);
    toss(f,500);await wait(760,id);f.remove();buildPile(true);busy=false;
    head('Thank you. You won\'t see that one again.','If someone else reports it too, it leaves the pile for everyone.');acts([['Write a new one',()=>home(true),true]]);
  },'quiet'));
  return f;
}
function land(m){const f=strangerNote(m);$('pair').append(f);leap(f,-1);return f}
function result(){
  busy=false;head(`${people(count)} thought this too.`,verdict());
  acts([...(found.length>1?[['Pull out another one',next,true]]:[]),['Make a share card',openCard,found.length<2],...(question&&answered()?[["See today's answers",showDay]]:[]),['Write a new one',()=>home(true)]]);
}
async function next(){
  const id=++run,f=$('pair').children[1];busy=true;acts([]);
  if(f){toss(f);await wait(740,id);f.remove();thump(.7)}
  at=(at+1)%found.length;land(found[at]);await wait(1150,id);result();
}
async function reveal(id){
  clearTossed();head('');$('pair').replaceChildren();pile.classList.add('low');
  const m=mineNote();$('pair').append(m);leap(m);thump();await wait(1150,id);
  land(found[at]);thump();await wait(1250,id);result();
}
async function dig(id){
  const not=new Set(found.map(m=>m.id)),pool=ALL.filter(m=>!not.has(m.id)&&m.text!==last).sort(()=>Math.random()-.5).slice(0,6);
  for(const[i,m]of pool.entries()){
    const f=paper(m.text);f.classList.add('tossed');f.style.zIndex=3+i;$('stage').append(f);
    const[x,y]=toPile(f),s=i%2?1:-1,off=innerWidth/2+260;
    f.animate([{transform:`translate(${x}px,${y}px) rotate(${s*50}deg) scale(.6)`,easing:'cubic-bezier(.2,.8,.3,1)'},
      {transform:`translate(${s*14}px,0) rotate(${s*3}deg)`,offset:.36},{transform:`translate(${s*20}px,-6px) rotate(${s*4}deg)`,offset:.64,easing:'ease-in'},
      {transform:`translate(${s*off}px,${y*.7}px) rotate(${s*85}deg) scale(.85)`}],opt(1150)).onfinish=()=>f.remove();
    thump(.45);await wait(620,id);
  }
  await wait(pool.length?500:900,id);
}
// `data` is what the server found for this note.
async function play(text,data,fresh){
  const id=++run;busy=true;last=text;question=data.question||'';guess=null;found=allowed(data.matches);count=found.length?data.total:0;at=0;clearTossed();
  if($('form').hidden){view('stage');head('');acts([]);$('pair').replaceChildren(mineNote());$('pair').firstChild.classList.add('one');await wait(400,id)}
  const f=$('form').hidden?$('pair').firstChild:$('mine');
  crumple(f,620);await wait(600,id);
  const[x,y]=toPile(f);
  f.animate([{translate:'0 0',easing:'cubic-bezier(.2,.8,.5,1)'},{translate:`${x-30}px -90px`,offset:.42,easing:'cubic-bezier(.6,0,.9,.6)'},{translate:`${x}px ${y+40}px`}],opt(700));
  await wait(690,id);thump(1.5);
  view('stage');$('pair').replaceChildren();$('thought').value='';
  if(fresh){$('stage').classList.add('guess');await askGuess();if(id!==run)return}
  $('stage').classList.remove('guess');
  head('Digging for someone who meant the same thing');acts([]);
  await wait(450,id);acts([['Skip',skip]]);
  await dig(id);finish(id);
}
const finish=id=>{if(found.length)reveal(id);else alone()};
function skip(){const id=++run;acts([]);finish(id)}
function alone(){
  busy=false;clearTossed();pile.classList.add('low');const m=mineNote();m.classList.add('one');$('pair').replaceChildren(m);leap(m);thump();
  head("You're the first one here.",`${verdict()} Your note stays for 30 days. Come back in this browser to see if someone thought it too.`.trim());
  acts([...(question&&answered()?[["See today's answers",showDay,true]]:[]),['Write a new one',()=>home(true),!question],...(ALL.length?[["Read someone else's",random]]:[])]);
}

/* ---------- picking up someone else's note ---------- */
async function pick(m,daily){
  $('stage').classList.remove('guess');  const id=++run;busy=true;clearTossed();view('stage');pile.classList.add('low');found=[m];
  head('Someone left this here.');acts([]);$('pair').replaceChildren();thump(.8);
  const f=land(m);f.classList.add('one');$('say').textContent=`A stranger wrote: ${m.text}`;
  await wait(1150,id);busy=false;
  const rest=[...(daily?[['Back to the answers',showDay]]:ALL.length>1?[['Pick up another',random]]:[]),['Write my own',()=>home(true)]];
  acts([["I've thought this too",async b=>{
    b.disabled=true;let n;
    try{n=(await api(`/notes/${m.id}/me-too`,{})).meToo}catch(e){$('sub').textContent=e.message;b.disabled=e.code==='ALREADY'||e.code==='GONE';return}
    if(id!==run)return;
    m.meToo=n;head("You're not the only one.",n>1?`${n} people have said "you too" to this stranger.`:"You're the first to tell them so. They'll see it when they come back.");thump(1.2);
    f.querySelector('.tape').textContent='You too';f.animate([{transform:'none'},{transform:'scale(1.08) rotate(-2deg)'},{transform:'none'}],opt(380));
    acts(rest);$('acts').firstChild?.focus({preventScroll:true});
  },true],...rest]);
}
let prev='';
function random(){const pool=ALL.length>1?ALL.filter(m=>m.id!==prev):ALL;if(!pool.length)return home();const m=pool[Math.random()*pool.length|0];prev=m.id;pick(m)}
pile.addEventListener('click',e=>{const p=e.target.closest('.paper');if(p&&p.dataset.i&&!busy&&ALL[p.dataset.i]){e.preventDefault();pick(ALL[p.dataset.i])}});

/* ---------- your notes ---------- */
const status=n=>{
  if(n.alive===false)return'No longer in the pile';
  if(n.hidden)return'Taken out after being reported';
  const a=[n.total?`${people(n.total)} thought this`:'',n.meToo?`${n.meToo} said you too`:''].filter(Boolean).join(', ');
  return a||'Nobody yet. Still waiting in the pile';
};
async function tear(list){
  const alive=list.map(n=>n.key);await api('/remove',{keys:alive});
  mine=mine.filter(n=>!alive.includes(n.key));save();
}
async function notes(){
  const id=++run;busy=false;clearTossed();$('pair').replaceChildren();view('notes');scrollTo(0,0);
  let trouble='';
  $('sub2').textContent=mine.length?'Looking in the pile…':'Nothing here yet. Notes you throw in show up here, in this browser only.';
  $('list').replaceChildren();$('nacts').replaceChildren(button('Write a new one',()=>home(true),'go'));$('notes').focus({preventScroll:true});
  if(!mine.length)return;
  try{await sync()}catch(e){trouble=e.message}
  if(id!==run)return;
  $('sub2').textContent=trouble||'Only this browser knows these are yours. If you clear it, you can no longer delete them early.';
  $('list').replaceChildren(...mine.map(n=>{
    const f=paper(n.text,{mine:true,base:29,question:n.question}),p=f.firstChild,row=document.createElement('div'),line=document.createElement('span');p.style.rotate=(hash(n.text)%30-15)/10+'deg';
    line.className='meta'+(news(n)?' fresh':'');line.textContent=status(n)+(news(n)?` (${news(n)} new)`:'');row.className='row';
    if(n.matches?.length)row.append(button('See them',()=>play(n.text,n)));
    row.append(button('Tear it up',async b=>{
      b.disabled=true;try{await tear([n])}catch(e){b.disabled=false;$('sub2').textContent=e.message;return}
      crumple(f,380);f.animate([{translate:'0 0'},{translate:'0 80vh'}],opt(420,'ease-in',{delay:calm.matches?0:330})).onfinish=()=>{f.remove();if(!mine.length&&!$('notes').hidden)notes()};loadPile();
    }));
    p.querySelector('.txt').after(line,row);return f}));
  mine.forEach(seen);
  if(mine.length>1)$('nacts').append(button('Tear up all of them',async b=>{
    if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Sure? This cannot be undone';return}
    b.disabled=true;try{await tear(mine);loadPile();notes()}catch(e){b.disabled=false;$('sub2').textContent=e.message}
  }));
}
$('open').onclick=notes;$('random').onclick=random;

/* ---------- the card ---------- */
function drawCard(){
  const c=document.createElement('canvas');c.width=1200;c.height=675;const x=c.getContext('2d'),show=$('show').checked;
  x.fillStyle='#3350e6';x.fillRect(0,0,1200,675);
  const sheet=(X,Y,w,h,rot,col,fn)=>{x.save();x.translate(X,Y);x.rotate(rot);x.shadowColor='#0c124a66';x.shadowBlur=28;x.shadowOffsetY=12;x.fillStyle=col;x.fillRect(-w/2,-h/2,w,h);x.shadowColor='transparent';fn(w,h);x.restore()};
  [['#ff9fc0',60,660,-.3],['#fff09a',235,690,.2],['#a9e3ff',420,700,-.12],['#ffb26b',600,690,.1],['#fffefb',790,700,-.18],['#b5f0c4',975,685,.16],['#ff9fc0',1150,665,-.22]].forEach(([k,a,b,t])=>sheet(a,b,230,150,t,k,()=>{}));
  x.fillStyle='#fff';x.textAlign='center';x.font='800 62px "Rethink Sans",system-ui,sans-serif';const low=guess&&count>guess[2];x.fillText(low?`I guessed ${guess[2]?'a few':'nobody'}. It was ${count}.`:'I thought I was the only one.',600,question?88:104);
  if(question){x.font='500 30px "Rethink Sans",system-ui,sans-serif';x.fillText(question,600,140)}
  sheet(390,question?352:330,520,290,-.045,'#fffefb',(w,h)=>{
    x.strokeStyle='#a9c6ee';x.lineWidth=2;for(let y=-h/2+58;y<h/2;y+=52){x.beginPath();x.moveTo(-w/2,y);x.lineTo(w/2,y);x.stroke()}
    x.strokeStyle='#f58a9a';x.beginPath();x.moveTo(-w/2+36,-h/2);x.lineTo(-w/2+36,h/2);x.stroke();
    x.textAlign='left';x.fillStyle=x.strokeStyle='#1f34b8';
    const lines=sz=>{x.font=`600 ${sz}px Caveat,cursive`;const o=[];let l='';for(const k of last.split(' ')){const t=l?l+' '+k:k;if(l&&x.measureText(t).width>w-135){o.push(l);l=k}else l=t}o.push(l);return o};
    let z=50,ls=lines(z);while(ls.length>4&&z>30)ls=lines(z-=3);
    ls.slice(0,5).forEach((l,i)=>{const y=-h/2+100+i*(ls.length>4?42:52);
      if(show)x.fillText(l,-w/2+58,y);
      else{ // crossed out with a solid scribble; the words are never drawn
        x.lineWidth=7;x.lineJoin='round';x.beginPath();const W=[370,310,240][i%3];for(let k=0;k<=W;k+=9)x.lineTo(-w/2+58+k,y-12+(k/9%2?-15:13)+Math.sin(k*.31+i)*5);x.stroke()}});
  });
  sheet(830,question?392:375,460,250,.06,'#ffd83b',()=>{x.fillStyle='#151a45';x.textAlign='center';x.font='130px "Covered By Your Grace",cursive';x.fillText('you too?',0,42)});
  const n=count;x.fillStyle='#fff';x.textAlign='center';x.font='700 32px "Rethink Sans",system-ui,sans-serif';
  x.fillText(`${n} ${n===1?'stranger':'strangers'} thought it too.`,600,568);
  x.fillStyle='#151a45';x.fillRect(0,637,1200,38);x.fillStyle='#fff';x.font='500 20px "Rethink Sans",system-ui,sans-serif';x.fillText('Written anonymously on You too?',600,663);
  $('img').src=c.toDataURL('image/png');$('img').alt=`Share card. You too? ${n} thought it too.${show?' My note: '+last:' My note is scribbled out.'}`;
  return c;
}
let cardCanvas;
const HINT='You can also right-click the image, or press and hold it, to save it.';
function openCard(){$('show').checked=false;$('hint').textContent=HINT;cardCanvas=drawCard();$('card').showModal()}
$('show').onchange=()=>{cardCanvas=drawCard()};
$('close').onclick=()=>$('card').close();
$('copy').onclick=async()=>{
  try{await navigator.clipboard.write([new ClipboardItem({'image/png':new Promise(r=>cardCanvas.toBlob(r,'image/png'))})]);$('hint').textContent='Copied. Paste it into your post.'}
  catch{$('hint').textContent="Copying isn't allowed here. Right-click the image, or press and hold it, to save it."}
};

/* ---------- writing ---------- */
const ta=$('thought'),IDEAS=["something you'd never say out loud","what you thought about in the shower","a tiny thing that made you happy","who you miss today","what keeps you up at night","something you pretend to understand"];let idea=0;
function fit(){ta.style.fontSize='';for(let s=35;s>22&&ta.scrollHeight>ta.clientHeight;s-=2)ta.style.fontSize=s+'px'}
async function submit(){
  const text=ta.value.trim().replace(/\s+/g,' '),go=$('form').querySelector('.go');$('err').textContent='';
  const day=mode==='day'?today:null;
  if(!text){$('err').textContent='Write something first. It can be tiny.';ta.focus();return}
  if(go.disabled)return;
  go.disabled=true;go.textContent='Crumpling…';const id=++run;
  try{
    const d=await api('/notes',{text,keys:keys().slice(0,100),asked:day?.id});
    mine=[{key:d.key,asked:day?.id,question:day?.question,text:d.text,total:d.total,meToo:0,matches:d.matches,seen:d.total,alive:true},...mine.filter(n=>n.alive!==false)].slice(0,100);save();
    if(id===run){document.activeElement?.blur();play(d.text,{...d,question:day?.question},true)}
  }catch(e){
    if(id!==run)return;
    if(e.code==='CRISIS'){run++;ta.value='';view('help');$('help').focus();return}
    if(e.code==='NEW_DAY')await loadPile();
    $('err').textContent=e.message;ta.focus();
  }finally{go.disabled=false;go.textContent='Throw it in the pile'}
}
ta.addEventListener('input',()=>{$('err').textContent='';fit()});
ta.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();submit()}});
$('form').addEventListener('submit',e=>{e.preventDefault();submit()});
$('nudge').onclick=()=>{ta.value='';ta.placeholder=IDEAS[idea++%IDEAS.length];fit();ta.focus()};
$('tabday').onclick=()=>{setMode('day');$('err').textContent='';ta.focus()};$('tabfree').onclick=()=>{setMode('free');$('err').textContent='';ta.focus()};$('seeday').onclick=showDay;
$('back').onclick=()=>home(true);
addEventListener('resize',()=>buildPile());
badge();$('random').hidden=true;buildPile();loadPile();sync().catch(()=>{});
if(matchMedia('(hover:hover)').matches)ta.focus({preventScroll:true});
