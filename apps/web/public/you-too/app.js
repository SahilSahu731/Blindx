import{FEELINGS,LIGHT,REPLIES,repliesFor}from'./feelings.js';
import{IDEAS}from'./ideas.js';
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
function paper(text,{mine,base=big(),label,feeling}={}){
  const h=hash(text),mood=FEELINGS[feeling],fly=document.createElement('div'),p=document.createElement('div'),t=document.createElement('div');
  fly.className='fly';p.className='paper '+(mine?'lined':mood?'plain':PAPERS[h%PAPERS.length]);if(mood){p.classList.add('felt');p.style.backgroundColor=mood.paper;const s=document.createElement('span');s.className='feel';s.textContent=mood.name;p.append(s)}t.className='txt';t.dir='auto';
  const size=text.length>90?base*.74:text.length>55?base*.88:base;
  write(t,text,handFor(text,h,mine),size);
  t.style.color=mine?'#1f34b8':mood?INKS[0]:INKS[(h>>>5)%INKS.length];p.append(t);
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
    const p=paper(real?ALL[at].text:'',{base:small?22:25,feeling:real?ALL[at].feeling:''}).firstChild;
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
const allowed=list=>(list||[]).filter(m=>!reported.includes(m.id)&&!mine.some(n=>n.id===m.id));
let moods={};
async function loadPile(){
  try{const d=await api('');ALL=allowed(d.notes);cover=d.cover||null;moods=d.feelings||{}}catch{ALL=[]}
  tidy();buildPile(true);
}

/* ---------- your notes: this browser holds the only keys ---------- */
// The server cannot tell which notes are yours. These random keys can, and they live here.
const KEY='youtoo.notes.v2';let mine=[];
try{const v=JSON.parse(localStorage.getItem(KEY)||'[]');if(Array.isArray(v))mine=v.filter(n=>typeof n?.key==='string'&&typeof n?.text==='string')}catch{}
// Saved before replies existed: start counting from what was already known.
for(const n of mine){if(typeof n.seen!=='object'||!n.seen)n.seen={total:n.total||0,meToo:n.meToo||0,replies:{}};n.known??=(n.matches||[]).map(m=>m.id)}
const save=()=>{try{mine.length?localStorage.setItem(KEY,JSON.stringify(mine)):localStorage.removeItem(KEY)}catch{}badge()};
const keys=()=>mine.map(n=>n.key);
const newMatches=n=>allowed(n.matches).filter(m=>!n.known.includes(m.id));
const newReplies=n=>Object.entries(n.replies||{}).map(([id,c])=>[id,c-(n.seen.replies[id]||0)]).filter(([id,c])=>REPLIES[id]&&c>0);
// What happened to a note since you last looked at it.
function since(n){
  if(n.alive===false||n.hidden)return{same:0,too:0,left:0,ask:0,guess:0};
  return{same:Math.max(newMatches(n).length,(n.total||0)-n.seen.total),too:Math.max(0,(n.meToo||0)-n.seen.meToo),left:newReplies(n).reduce((s,[,c])=>s+c,0),ask:n.ask&&!(n.later>Date.now())?1:0,guess:n.cover?.day?Math.max(0,n.cover.guessed-(n.seen.guessed||0)):0};
}
const news=n=>{const s=since(n);return s.same+s.too+s.left+s.ask+(s.guess?1:0)};
function badge(){
  const fresh=mine.reduce((s,n)=>s+news(n),0),b=$('open');
  b.textContent=fresh?`Your notes: ${fresh} new`:mine.length?`Your notes (${mine.length})`:'Your notes';b.classList.toggle('fresh',!!fresh);
}
async function sync(){
  if(!mine.length)return;
  const now=keys(),{notes}=await api('/mine',{keys:now});
  now.forEach((k,i)=>{const n=mine.find(x=>x.key===k);if(n)Object.assign(n,{alive:notes[i].alive,hidden:notes[i].hidden,total:notes[i].total,meToo:notes[i].meToo,replies:notes[i].replies,feelings:notes[i].feelings,outcomes:notes[i].outcomes,ask:notes[i].ask,cover:notes[i].cover,matches:notes[i].matches});if(n)n.seen.total=Math.min(n.seen.total,n.total)});
  save();
}
const postpone=n=>{n.later=Date.now()+3*864e5}; // ask again in three days
const seen=n=>{postpone(n);n.seen={total:n.total||0,meToo:n.meToo||0,replies:{...n.replies},guessed:n.cover?.day?n.cover.guessed:0};n.known=[...new Set([...n.known,...(n.matches||[]).map(m=>m.id)])].slice(-200);save()};

/* ---------- the covered note: one a day, the same for everyone ---------- */
// The server only sends the hidden words in answer to a guess.
let cover=null,solved=null;const SOLVED='youtoo.cover';
try{const v=JSON.parse(localStorage.getItem(SOLVED)||'null');if(typeof v?.id==='string')solved=v}catch{}
const ownCover=()=>mine.find(n=>cover&&n.cover?.day===cover.id);
const isOpen=()=>!!cover&&(solved?.id===cover.id||!!ownCover());
const tidy=()=>{$('random').hidden=!ALL.length;$('seeday').hidden=!cover};
// Curiosity first: an unguessed covered note comes before the empty page.
const front=()=>cover&&!isOpen()?showCover():home();
const onward=()=>cover&&!isOpen()?["Today's covered note",showCover,true]:['Write something new',()=>home(true),true];
const scribble=()=>{let d='M2 22';for(let i=1;i<=26;i++)d+=`L${(2+i*7.4).toFixed(1)} ${i%2?3+i*37%9:25-i*23%8}`;return`<svg viewBox="0 0 198 28" preserveAspectRatio="none"><path d="${d}" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round" stroke-linecap="round" pathLength="1" stroke-dasharray="1 1" vector-effect="non-scaling-stroke"/></svg>`};
const nextIn=()=>{const m=Math.ceil((864e5-Date.now()%864e5)/6e4);return m>90?`${Math.round(m/60)} hours`:m>1?`${m} minutes`:'a minute'};
function coveredPaper(c,truth){
  const f=paper([c.before,c.after].join(' '),{label:'A stranger wrote',feeling:c.feeling}),t=f.querySelector('.txt'),v=document.createElement('span');
  if(truth){v.className='truth';v.textContent=truth}else{v.className='veil';v.setAttribute('role','img');v.setAttribute('aria-label','hidden words');v.innerHTML=scribble()}
  t.replaceChildren(c.before,c.before?' ':'',v,c.after?' ':'',c.after);f.classList.add('one');return f;
}
async function showCover(){
  const id=++run;busy=false;clearTossed();view('stage');$('stage').classList.remove('guess');pile.classList.add('low');scrollTo(0,0);acts([]);
  if(isOpen()){
    head('');$('pair').replaceChildren();let d;
    try{d=await api('/guess',{id:cover.id,guess:null})}catch(e){if(id===run)stale(e);return}
    if(id!==run)return;
    $('pair').replaceChildren(coveredPaper(cover,d.hidden));opened(ownCover()?{...d,result:'own'}:{...d,result:solved.result},solved?.guess);return;
  }
  $('pair').replaceChildren(coveredPaper(cover));leap($('pair').firstChild,-1);
  head("What's under the scribble?");
  $('guess').hidden=false;$('try').value='';$('extra').hidden=false;$('extra').textContent=cover.guessed?`${plural(cover.guessed,'person has','people have')} guessed today.`:'Nobody has guessed yet today. Go first.';
  acts([['Just show me',()=>answer(null)],['Skip to writing',()=>home()]]);
  if(matchMedia('(hover:hover)').matches)$('try').focus({preventScroll:true});
}
async function stale(e){
  if(e.code!=='NEW_DAY'&&e.code!=='GONE'){$('guess').hidden=true;head('That did not work.',e.message);acts([['Try again',showCover,true],['Write something',()=>home()]]);return}
  await loadPile();front();
}
async function answer(text){
  const id=run;if(busy)return;busy=true;$('guess').querySelector('button').disabled=true;
  let d;try{d=await api('/guess',{id:cover.id,guess:text})}catch(e){
    if(id!==run)return;
    busy=false;if(e.code==='LENGTH'||e.code==='OFFLINE'||e.code==='SLOW_DOWN'){$('sub').textContent=e.message;return}
    return stale(e);
  }finally{$('guess').querySelector('button').disabled=false}
  solved={id:cover.id,result:d.result,guess:text};try{localStorage.setItem(SOLVED,JSON.stringify(solved))}catch{}
  if(id!==run)return;
  $('guess').hidden=true;$('extra').hidden=true;acts([]);head('');document.activeElement?.blur();
  // The scribble undoes itself, then the words are there.
  $('pair').querySelector('.veil path').animate([{strokeDashoffset:0},{strokeDashoffset:-1}],opt(900,'ease-in-out'));await wait(820,id);
  const f=coveredPaper(cover,d.hidden);$('pair').replaceChildren(f);
  f.querySelector('.truth').animate([{opacity:0,backgroundSize:'0% 100%'},{opacity:1,backgroundSize:'100% 100%'}],opt(450));
  if(d.result==='got'){thump(1.4);f.animate([{transform:'none'},{transform:'scale(1.07) rotate(-2deg)'},{transform:'none'}],opt(420))}
  await wait(500,id);busy=false;opened(d,text);
}
const HEADS={got:'You got it.',near:'So close.',no:'Not quite.',gaveup:'Here it is.',own:'This one is yours.'};
function opened(d,text){
  const m=d.note,f=$('pair').firstChild,id=run;cover={...cover,guessed:d.guessed,got:d.got};busy=false;
  const tail=()=>[...(m.left||d.result==='own'?[]:[['Leave them a note',()=>leave(m,again)]]),['Share it, still covered',()=>openCard({...cover,result:d.result})],['Write my own',()=>home(true)]];
  const again=()=>{
    if(id!==run)return;
    head(HEADS[d.result]||HEADS.gaveup,d.guessed?`${plural(d.guessed,'person has','people have')} guessed today, and ${d.got||'nobody'} got it.`:'Nobody has guessed yet today.');
    $('extra').hidden=false;$('extra').textContent=[text&&d.result!=='own'?`You guessed “${text}”.`:'',d.others.length?`${d.result==='got'?'Others':'People'} who got it wrote ${listed(d.others.map(o=>`“${o}”`))}.`:'',`The next one arrives in ${nextIn()}.`].filter(Boolean).join('\n');
    acts([...(m.said||d.result==='own'?[]:[sayToo(m,f,tail)]),...tail()]);
  };
  again();
}
// "I've thought this too", for any stranger's note on the stage.
const sayToo=(m,f,rest)=>["I've thought this too",async b=>{
  const id=run;b.disabled=true;let n;
  try{n=(await api(`/notes/${m.id}/me-too`,{})).meToo}catch(e){$('sub').textContent=e.message;b.disabled=e.code==='ALREADY'||e.code==='GONE';return}
  if(id!==run)return;
  m.meToo=n;m.said=true;$('extra').hidden=true;head("You're not the only one.",n>1?`${n} people have said "you too" to this stranger.`:"You're the first to tell them so. They'll see it when they come back.");thump(1.2);
  f.querySelector('.tape').textContent='You too';f.animate([{transform:'none'},{transform:'scale(1.08) rotate(-2deg)'},{transform:'none'}],opt(380));
  acts(rest());$('acts').firstChild?.focus({preventScroll:true});
},true];

/* ---------- covering your own note ---------- */
const coverable=n=>n&&!n.cover&&n.alive!==false&&!n.hidden&&n.text.split(' ').length>=4;
function hideWords(n,done){
  const id=++run;busy=false;clearTossed();view('stage');$('stage').classList.remove('guess');pile.classList.add('low');scrollTo(0,0);
  const f=paper(n.text,{mine:true,label:'You wrote',feeling:n.feeling}),t=f.querySelector('.txt');let from=-1,to=-1;f.classList.add('one');
  const words=n.text.split(' ').map((w,i)=>{const b=button(w,()=>{
    if(from<0)from=to=i;else if(from===to&&i===from)from=to=-1;else if(i<from)from=i;else if(i>to)to=i;else from=to=i;
    words.forEach((x,k)=>x.setAttribute('aria-pressed',k>=from&&k<=to&&from>=0));$('acts').firstChild.disabled=from<0;
  },'word');b.setAttribute('aria-pressed',false);return b});
  t.replaceChildren(...words.flatMap(b=>[b,' ']));$('pair').replaceChildren(f);
  head('Which words should they guess?','Tap the words to hide. Everyone will see the rest if yours is chosen as the covered note of the day.');
  acts([['Hide these words',async b=>{
    b.disabled=true;try{await api('/cover',{key:n.key,cover:{from,to}})}catch(e){if(id===run){b.disabled=false;$('sub').textContent=e.message}return}
    n.cover={day:null,guessed:0,got:0};save();if(id!==run)return;
    head('Covered.','If it becomes the covered note of the day, you will see here how many strangers guessed it. You can stop this any time in Your notes.');acts([done()]);$('acts').firstChild.focus({preventScroll:true});
  },true],['Never mind',()=>done()[1]()]]);
  $('acts').firstChild.disabled=true;
}

const wall=(list,back)=>$('answers').replaceChildren(...list.map(m=>{const f=paper(m.text,{base:29,feeling:m.feeling}),p=f.firstChild;p.append(button(`Pick up: ${m.text}`,()=>pick(m,back)));return f}));

/* ---------- feelings ---------- */
let mood='';
const chip=(f,label,fn,on)=>{const b=button(label,fn);b.style.backgroundColor=FEELINGS[f].paper;if(on!==undefined)b.setAttribute('aria-pressed',on);return b};
function setMood(f){
  mood=f;const m=FEELINGS[f],b=$('feel');$('mine').style.backgroundColor=m?m.paper:'';b.style.backgroundColor=m?m.paper:'';
  b.textContent=m?`Feeling: ${m.name}`:'Add a feeling';
}
function openMoods(open){
  $('moods').hidden=!open;$('feel').setAttribute('aria-expanded',open);
  if(open){
    const close=f=>{setMood(f);openMoods(false);$('feel').focus({preventScroll:true})};
    $('moods').replaceChildren(...Object.entries(FEELINGS).map(([f,m])=>chip(f,m.name,()=>close(f),f===mood)),...(mood?[button('No feeling',()=>close(''))]:[]));
  }
  buildPile();
}
// "2 felt angry, 1 felt tired."
const feltBy=o=>{const a=Object.entries(o||{}).filter(([f])=>FEELINGS[f]).sort((x,y)=>y[1]-x[1]).slice(0,3).map(([f,n])=>`${n} ${FEELINGS[f].did}`).join(', ');return a?a+'.':''};
// What became of it for the others who came back a week later.
const became=(o,f)=>{
  const all=(o?.passed||0)+(o?.still||0),lasting=LIGHT.includes(f),n=all&&(lasting?o.still:o.passed);if(!n)return'';
  const who=all===1?'the one person who checked back':n===all?`all ${all} who checked back`:`${n} of the ${all} who checked back`;
  return lasting?`Still true for ${who}.`:`It passed for ${who}.`;
};
function browse(){
  const list=Object.entries(moods).filter(([f])=>FEELINGS[f]).sort((x,y)=>y[1]-x[1]);
  if(!list.length)return random();
  run++;busy=false;clearTossed();$('pair').replaceChildren();view('day');scrollTo(0,0);
  $('dayq').textContent='What do you want to read?';$('daysub').textContent='Pick a feeling, or let the pile decide.';$('answers').replaceChildren();
  $('pickfeel').hidden=false;$('pickfeel').replaceChildren(...list.map(([f,n])=>chip(f,`${FEELINGS[f].name} (${n})`,()=>showFeeling(f))));
  $('dacts').replaceChildren(button('Surprise me',random,'go'),button('Write my own',()=>home(true)));$('day').focus({preventScroll:true});
}
async function showFeeling(f){
  const id=++run,back=()=>showFeeling(f);busy=false;clearTossed();$('pair').replaceChildren();view('day');scrollTo(0,0);
  $('dayq').textContent=`People who ${FEELINGS[f].did}`;$('daysub').textContent='Opening them up…';$('pickfeel').hidden=true;$('answers').replaceChildren();$('dacts').replaceChildren();$('day').focus({preventScroll:true});
  let list=[],total=0,trouble='';try{const d=await api('?feeling='+f);list=allowed(d.notes);total=d.total}catch(e){trouble=e.message}
  if(id!==run)return;
  $('daysub').textContent=trouble||(list.length?'Pick one up. You can tell them you too, or leave a note back.':'Nobody else yet. Yours could be the first they find.');
  wall(list,['Back to these',back]);
  $('dacts').replaceChildren(...(total>12?[button('Show me others',back)]:[]),button('Other feelings',browse),button('Write my own',()=>{home(true);setMood(f)},'go'));
}

/* ---------- leaving a note back ---------- */
function leave(m,done){
  const id=run;head('What would you tell them?','Pick one. They will find it when they come back.');
  acts([...repliesFor(m.feeling).map(r=>[REPLIES[r],async b=>{
    b.disabled=true;
    try{await api(`/notes/${m.id}/reply`,{reply:r})}catch(e){
      if(id!==run)return;
      if(e.code==='ALREADY'||e.code==='GONE'){m.left=true;done();head(e.message)}else{b.disabled=false;$('sub').textContent=e.message}
      return}
    if(id!==run)return;
    m.left=true;done();head('Left on their note.','Only they will see it, next time they open You too?');
    const s=document.createElement('span');s.className='tape slip';s.textContent=REPLIES[r];$('pair').lastChild.firstChild.append(s);
    s.animate([{opacity:0,scale:1.7},{opacity:1,scale:1}],opt(260,'ease-in'));thump(.8);
  },true]),['Never mind',done]]);
  $('acts').firstChild.focus({preventScroll:true});
}

/* ---------- while you were away ---------- */
const plural=(n,one,many)=>`${n} ${n===1?one:many}`;
const listed=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a.at(-1);
function away(){
  const t=mine.map(since).reduce((a,s)=>({same:a.same+s.same,too:a.too+s.too,left:a.left+s.left,ask:a.ask+s.ask,guess:a.guess+s.guess})),news1=t.same||t.too||t.left||t.guess;
  run++;busy=false;clearTossed();view('stage');$('stage').classList.remove('guess');pile.classList.add('low');
  // Your words stay folded until you ask: somebody else may be looking at this screen.
  const ball=document.createElement('div');ball.className='waiting';ball.setAttribute('aria-hidden','true');ball.style.clipPath=poly(ballShape(150,150).map(p=>p.map(v=>50+(v-50)*1.3)));ball.innerHTML=facets(77);$('pair').replaceChildren(ball);
  if(!news1)head('A note of yours came back','You wrote it a while ago. It has one question for you.');
  else head('While you were away',listed([t.same?`${plural(t.same,'person','people')} thought what you thought`:'',t.too?`${plural(t.too,'person','people')} said "you too"`:'',t.left?`${plural(t.left,'person','people')} left you a note`:'',t.guess?`${plural(t.guess,'person','people')} guessed your covered note`:''].filter(Boolean))+'.'+(t.ask?' One of your notes also has a question for you.':''));
  acts([['Open it',unfold,true],['Not now',front]]);
  if(!calm.matches)ball.animate([{transform:'translateY(-120px) rotate(-90deg)',opacity:0},{transform:'none',opacity:1}],{duration:420,easing:'cubic-bezier(.3,1.3,.6,1)'});
}
const said=(text,label)=>()=>paper(text,{label});
function gifts(n){
  const s=since(n),fresh=newMatches(n),more=s.same-fresh.length;
  return[...newReplies(n).map(([r,c])=>({n,make:said(REPLIES[r],c===1?'Someone left you this':`${c} people left you this`),mark(){n.seen.replies[r]=n.replies[r]}})),
    ...fresh.map(m=>({n,m,make:()=>strangerNote(m),mark(){n.known.push(m.id);n.seen.total=Math.min(n.total,n.seen.total+1)}})),
    ...(more>0?[{n,make:said('I thought this too',plural(more,'more person','more people')),mark(){n.seen.total=n.total}}]:[]),
    ...(s.too?[{n,make:said('you too',`${plural(s.too,'person','people')} said`),mark(){n.seen.meToo=n.meToo}}]:[]),...(s.guess?[{n,make:said(`${n.cover.got} of ${n.cover.guessed} got it`,'Strangers guessed this'),mark(){n.seen.guessed=n.cover.guessed}}]:[]),...(s.ask?[{n,ask:true}]:[])];
}
// A week on: is it still true? `done` carries on with whatever comes next.
async function askTrue(n,done){
  const id=++run;busy=true;clearTossed();view('stage');$('stage').classList.remove('guess');pile.classList.add('low');acts([]);head('');
  last=n.text;felt=n.feeling||'';
  const f=paper(n.text,{mine:true,label:'You wrote this',feeling:n.feeling});f.classList.add('one');$('pair').replaceChildren(f);leap(f);thump();await wait(1150,id);busy=false;
  const answer=outcome=>async b=>{
    b.disabled=true;
    try{await api('/outcome',{key:n.key,outcome})}catch(e){if(id===run){b.disabled=false;$('sub').textContent=e.message}return}
    n.ask=false;n.outcome=outcome;save();if(id!==run)return;
    const others=became(n.outcomes,n.feeling);
    head(outcome==='passed'?'Thank you for coming back to say so.':'Thank you for telling us.',
      [outcome==='passed'?'The next person who thinks this will see that it passed for somebody.':n.total?`${people(n.total)} thought it too, so you are not alone with it.`:'Your note is still in the pile for whoever needs it.',others].filter(Boolean).join(' '));
    f.querySelector('.tape').textContent=outcome==='passed'?'It passed':'Still true';f.animate([{transform:'none'},{transform:'scale(1.06) rotate(1.5deg)'},{transform:'none'}],opt(380));thump(.8);
    acts(done());$('acts').firstChild?.focus({preventScroll:true});
  };
  head('Is it still true?','Your answer helps the next person who thinks this.');
  acts([['Still true',answer('still'),true],['It passed',answer('passed'),true],['Ask me later',()=>{postpone(n);save();const d=done();d.length&&d[0][1]()}]]);
}
async function unfold(){
  const queue=mine.flatMap(gifts).slice(0,12);let now=null;
  const step=async()=>{
    const id=++run,g=queue.shift();
    if(g.ask){now=null;return askTrue(g.n,()=>[queue.length?[`Next (${queue.length} more)`,step,true]:onward()])}
    const old=$('pair').children[1];busy=true;acts([]);
    if(now===g.n&&old){toss(old);await wait(740,id);old.remove()}
    else{
      now=g.n;last=now.text;felt=now.feeling||'';$('pair').replaceChildren();head('');
      const f=mineNote();$('pair').append(f);leap(f);thump();await wait(1150,id);
    }
    const f=g.make();$('pair').append(f);leap(f,-1);thump(.7);g.mark();save();
    $('say').textContent=f.innerText;await wait(1150,id);busy=false;
    const options=()=>{
      head(g.m?'They thought it too.':'This was waiting for you.');
      acts([queue.length?[`Next (${queue.length} more)`,step,true]:onward(),...(g.m&&!g.m.left?[['Leave them a note',()=>leave(g.m,options)]]:[]),...(queue.length?[['Save the rest for later',front]]:[['See your notes',notes]])]);
    };
    options();
  };
  step();
}

/* ---------- the moment ---------- */
let felt='',feltThem={},ended=null;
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
let cur=null,run=0,last='',found=[],count=0,at=0,busy=false;
const wait=(ms,id)=>new Promise(r=>setTimeout(()=>{if(id===run)r()},calm.matches?Math.min(ms,700):ms));
const head=(h,s='')=>{$('head').textContent=h;$('sub').textContent=s;$('say').textContent=[h,s].join(' ')};
const button=(label,fn,cls)=>{const b=document.createElement('button');b.type='button';b.textContent=label;if(cls)b.className=cls;b.onclick=()=>fn(b);return b};
const acts=list=>$('acts').replaceChildren(...list.map(([l,f,go])=>button(l,f,go?'go':'')));
const clearTossed=()=>document.querySelectorAll('.tossed').forEach(e=>e.remove());
const view=v=>{for(const k of['form','stage','help','notes','day'])$(k).hidden=k!==v;$('guess').hidden=$('extra').hidden=true;pile.classList.toggle('low',['help','notes','day'].includes(v))};
const mineNote=()=>paper(last,{mine:true,label:'You wrote',feeling:felt});
const people=n=>`${n} other ${n===1?'person':'people'}`;

function home(clear){
  run++;busy=false;clearTossed();$('pair').replaceChildren();view('form');$('err').textContent='';tidy();
  if(clear){$('thought').value='';fit();setMood('')}openMoods(false);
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
  const f=paper(m.text,{label:'A stranger wrote',feeling:m.feeling});let sure=false;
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
const guessable=()=>coverable(cur)?[['Let strangers guess it',()=>hideWords(cur,onward)]]:[];
function result(){
  busy=false;head(`${people(count)} thought this too.`,[verdict(),feltBy(feltThem),became(ended,felt)].filter(Boolean).join(' '));
  acts([...(found.length>1?[['Pull out another one',next,true]]:[]),...(found[at].left?[]:[['Leave them a note',()=>leave(found[at],result)]]),['Make a share card',openCard,found.length<2],...guessable(),['Write a new one',()=>home(true)]]);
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
    const f=paper(m.text,{feeling:m.feeling});f.classList.add('tossed');f.style.zIndex=3+i;$('stage').append(f);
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
  const id=++run;busy=true;last=text;cur=mine.find(n=>n.key===data.key)||null;felt=data.feeling||'';feltThem=data.feelings||{};ended=data.outcomes;guess=null;found=allowed(data.matches);count=found.length?data.total:0;at=0;clearTossed();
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
  // Nobody had the same thought yet, but somebody may have had the same feeling.
  const others=FEELINGS[felt]&&moods[felt];
  acts([...(others?[[`See who else ${FEELINGS[felt].did}`,()=>showFeeling(felt),true]]:[]),...guessable(),['Write a new one',()=>home(true),!others],...(ALL.length?[["Read someone else's",random]]:[])]);
}

/* ---------- picking up someone else's note ---------- */
async function pick(m,back){
  $('stage').classList.remove('guess');const id=++run;busy=true;clearTossed();view('stage');pile.classList.add('low');found=[m];
  head('Someone left this here.');acts([]);$('pair').replaceChildren();thump(.8);
  const f=land(m);f.classList.add('one');$('say').textContent=`A stranger wrote: ${m.text}`;
  await wait(1150,id);busy=false;
  const rest=[...(back?[back]:ALL.length>1?[['Pick up another',random]]:[]),['Write my own',()=>home(true)]];
  const note=()=>m.left?[]:[['Leave a note back',()=>leave(m,()=>{head('Someone left this here.');acts([...(m.said?[]:[too]),...note(),...rest])})]];
  const too=sayToo(m,f,()=>[...note(),...rest]);
  acts([too,...note(),...rest]);
}
let prev='';
function random(){const pool=ALL.length>1?ALL.filter(m=>m.id!==prev):ALL;if(!pool.length)return home();const m=pool[Math.random()*pool.length|0];prev=m.id;pick(m)}
pile.addEventListener('click',e=>{const p=e.target.closest('.paper');if(p&&p.dataset.i&&!busy&&ALL[p.dataset.i]){e.preventDefault();pick(ALL[p.dataset.i])}});

/* ---------- your notes ---------- */
const status=n=>{
  if(n.alive===false)return'No longer in the pile';
  if(n.hidden)return'Taken out after being reported';
  const own=n.outcome?`You said ${n.outcome==='passed'?'it passed':"it's still true"}`:'',game=n.cover?n.cover.day?`${plural(n.cover.guessed,'person','people')} guessed it, ${n.cover.got} got it`:'Covered, waiting for its day':'';
  const a=[own,game,n.total?`${people(n.total)} thought this`:'',n.meToo?`${n.meToo} said you too`:''].filter(Boolean).join(', ');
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
    const f=paper(n.text,{mine:true,base:29,feeling:n.feeling}),p=f.firstChild,row=document.createElement('div'),line=document.createElement('span');p.style.rotate=(hash(n.text)%30-15)/10+'deg';
    line.className='meta'+(news(n)?' fresh':'');line.textContent=status(n)+(news(n)?` (${news(n)} new)`:'');row.className='row';
    const left=newReplies({...n,seen:{replies:{}}}).map(([r,c])=>{const s=document.createElement('span');s.className='left';s.textContent=`“${REPLIES[r]}”${c>1?` ×${c}`:''}`;return s});
    if(n.matches?.length)row.append(button('See them',()=>play(n.text,n)));
    if(n.ask)row.append(button('Still true?',()=>askTrue(n,()=>[['Back to your notes',notes,true],['Write a new one',()=>home(true)]])));
    if(coverable(n))row.append(button('Let strangers guess it',()=>hideWords(n,()=>['Back to your notes',notes,true])));
    if(n.cover)row.append(button('Stop the guessing',async b=>{b.disabled=true;try{await api('/cover',{key:n.key,cover:null});n.cover=null;save();await loadPile();notes()}catch(e){b.disabled=false;$('sub2').textContent=e.message}}));
    row.append(button('Tear it up',async b=>{
      b.disabled=true;try{await tear([n])}catch(e){b.disabled=false;$('sub2').textContent=e.message;return}
      crumple(f,380);f.animate([{translate:'0 0'},{translate:'0 80vh'}],opt(420,'ease-in',{delay:calm.matches?0:330})).onfinish=()=>{f.remove();if(!mine.length&&!$('notes').hidden)notes()};loadPile();
    }));
    p.querySelector('.txt').after(line,...left,row);return f}));
  mine.forEach(seen);
  if(mine.length>1)$('nacts').append(button('Tear up all of them',async b=>{
    if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Sure? This cannot be undone';return}
    b.disabled=true;try{await tear(mine);loadPile();notes()}catch(e){b.disabled=false;$('sub2').textContent=e.message}
  }));
}
$('open').onclick=notes;$('random').onclick=browse;

/* ---------- the card ---------- */
let covered=null;
function drawCard(){
  const c=document.createElement('canvas');c.width=1200;c.height=675;const x=c.getContext('2d'),show=$('show').checked;
  x.fillStyle='#3350e6';x.fillRect(0,0,1200,675);
  const sheet=(X,Y,w,h,rot,col,fn)=>{x.save();x.translate(X,Y);x.rotate(rot);x.shadowColor='#0c124a66';x.shadowBlur=28;x.shadowOffsetY=12;x.fillStyle=col;x.fillRect(-w/2,-h/2,w,h);x.shadowColor='transparent';fn(w,h);x.restore()};
  [['#ff9fc0',60,660,-.3],['#fff09a',235,690,.2],['#a9e3ff',420,700,-.12],['#ffb26b',600,690,.1],['#fffefb',790,700,-.18],['#b5f0c4',975,685,.16],['#ff9fc0',1150,665,-.22]].forEach(([k,a,b,t])=>sheet(a,b,230,150,t,k,()=>{}));
  if(covered)return drawCovered(c,x,sheet);
  x.fillStyle='#fff';x.textAlign='center';x.font='800 62px "Rethink Sans",system-ui,sans-serif';const low=guess&&count>guess[2];x.fillText(low?`I guessed ${guess[2]?'a few':'nobody'}. It was ${count}.`:'I thought I was the only one.',600,104);
  sheet(390,330,520,290,-.045,FEELINGS[felt]?.paper||'#fffefb',(w,h)=>{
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
  sheet(830,375,460,250,.06,'#ffd83b',()=>{x.fillStyle='#151a45';x.textAlign='center';x.font='130px "Covered By Your Grace",cursive';x.fillText('you too?',0,42)});
  const n=count;x.fillStyle='#fff';x.textAlign='center';x.font='700 32px "Rethink Sans",system-ui,sans-serif';
  x.fillText(`${n} ${n===1?'stranger':'strangers'} thought it too.`,600,568);
  x.fillStyle='#151a45';x.fillRect(0,637,1200,38);x.fillStyle='#fff';x.font='500 20px "Rethink Sans",system-ui,sans-serif';x.fillText('Written anonymously on You too?',600,663);
  $('img').src=c.toDataURL('image/png');$('img').alt=`Share card. You too? ${n} thought it too.${show?' My note: '+last:' My note is scribbled out.'}`;
  return c;
}
function drawCovered(c,x,sheet){
  const ui=(text,y,font)=>{x.fillStyle='#fff';x.textAlign='center';x.font=`${font} "Rethink Sans",system-ui,sans-serif`;x.fillText(text,600,y)};
  ui({got:'I got it. Can you?',near:'I was so close. Can you get it?',no:'I had no idea. Can you get it?'}[covered.result]||"What's under the scribble?",100,'800 60px');
  sheet(600,338,820,330,-.025,FEELINGS[covered.feeling]?.paper||'#fffefb',(w,h)=>{
    x.textAlign='left';x.fillStyle=x.strokeStyle='#151a45';const all=[...covered.before.split(' ').filter(Boolean),null,...covered.after.split(' ').filter(Boolean)],W=w-120,V=300;
    const lay=z=>{x.font=`600 ${z}px Caveat,cursive`;const gap=x.measureText(' ').width,o=[[]];let l=0;for(const t of all){const n=t===null?V:x.measureText(t).width;if(l&&l+n>W){o.push([]);l=0}o.at(-1).push([t,l]);l+=n+gap}return o};
    let z=66,o=lay(z);while(o.length*z*1.1>h-70&&z>34)o=lay(z-=4);
    o.forEach((line,i)=>line.forEach(([t,l])=>{const X=-w/2+60+l,Y=(i-(o.length-1)/2)*z*1.1+z*.3;if(t!==null)return x.fillText(t,X,Y);
      x.lineWidth=8;x.lineJoin=x.lineCap='round';x.beginPath();for(let k=0;k<=V-12;k+=10)x.lineTo(X+6+k,Y-z*.28+(k/10%2?-1:1)*z*(.22+k*7%10/60));x.stroke()}));
  });
  ui(covered.guessed?`${covered.got||'Nobody'}${covered.got?` of ${covered.guessed}`:''} got it so far today.`:'One covered note a day.',568,'700 32px');
  x.fillStyle='#151a45';x.fillRect(0,637,1200,38);ui('A stranger wrote this anonymously on You too?',663,'500 20px');
  $('img').src=c.toDataURL('image/png');$('img').alt=`Share card: ${covered.before} (hidden words) ${covered.after}`;return c;
}
let cardCanvas;
const HINT='You can also right-click the image, or press and hold it, to save it.';
function openCard(game){covered=game?.id?game:null;$('showrow').hidden=!!covered;$('ct').textContent=covered?'Share it, still covered':'Share it without giving it away';$('show').checked=false;$('hint').textContent=HINT;cardCanvas=drawCard();$('card').showModal()}
$('show').onchange=()=>{cardCanvas=drawCard()};
$('close').onclick=()=>$('card').close();
$('copy').onclick=async()=>{
  try{await navigator.clipboard.write([new ClipboardItem({'image/png':new Promise(r=>cardCanvas.toBlob(r,'image/png'))})]);$('hint').textContent='Copied. Paste it into your post.'}
  catch{$('hint').textContent="Copying isn't allowed here. Right-click the image, or press and hold it, to save it."}
};

/* ---------- burning ---------- */
const HELP=[$('helph').textContent,$('helpp').textContent];
function needHelp(refused){
  $('helph').textContent=refused?HELP[0]:'Talk to a person.';
  $('helpp').textContent=refused?HELP[1]:'You don\'t need to have the right words, or to be sure it is serious enough. These people talk to strangers every day.';
  view('help');scrollTo(0,0);$('help').focus();
}
// The sheet as it looks on screen, drawn so that it can burn.
function drawSheet(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true}),sheet=$('mine');
  x.fillStyle=getComputedStyle(sheet).backgroundColor;x.fillRect(0,0,w,h);
  x.fillStyle='#a9c6ee';for(let y=21;y<h;y+=40)x.fillRect(0,y,w,1);x.fillStyle='#f58a9a';x.fillRect(27,0,2,h);
  const lines=(el,text)=>{
    const s=getComputedStyle(el);x.font=`${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;x.fillStyle=s.color;x.textBaseline='middle';
    let l='',y=el.offsetTop+20;const put=()=>{x.fillText(l,el.offsetLeft,y);l='';y+=40};
    for(const word of text.split(/(?<=\s)/)){
      if(l&&x.measureText((l+word).trimEnd()).width>el.clientWidth)put();
      for(const ch of x.measureText(word).width>el.clientWidth?word:[word]){if(l&&x.measureText(l+ch).width>el.clientWidth&&ch!==word)put();l+=ch}
    }
    if(l)put();
  };
  lines($('ask'),$('ask').textContent);lines(ta,ta.value);return x.getImageData(0,0,w,h);
}
// Nothing here talks to the server: the words exist only in this page, then not at all.
function burn(){
  const form=$('mine');if($('form').querySelector('.go').disabled)return;
  if(!ta.value.trim()){$('err').textContent='Write something to burn first.';ta.focus();return}
  $('err').textContent='';const id=++run;busy=true;openMoods(false);document.activeElement?.blur();
  const w=form.offsetWidth,h=form.offsetHeight,up=110,side=40,sheet=drawSheet(w,h),c=document.createElement('canvas'),x=c.getContext('2d'),work=document.createElement('canvas'),wx=work.getContext('2d'),glow=document.createElement('canvas'),gx=glow.getContext('2d');
  c.width=w+side*2;c.height=h+up+side;work.width=glow.width=w;work.height=glow.height=h;c.className='fire';c.setAttribute('aria-hidden','true');
  c.style.cssText=`left:${form.offsetLeft+$('form').offsetLeft-side}px;top:${form.offsetTop+$('form').offsetTop-up}px;rotate:-1.2deg`;
  // Each spot burns at its own moment: bottom first, along a ragged edge.
  const noise=(cols,rows)=>{const g=Array.from({length:(cols+2)*(rows+2)},Math.random);return(px,py)=>{const a=px/w*cols,b=py/h*rows,i=a|0,j=b|0,u=a-i,v=b-j,s=u*u*(3-2*u),t=v*v*(3-2*v),k=j*(cols+2)+i;
    return(g[k]*(1-s)+g[k+1]*s)*(1-t)+(g[k+cols+2]*(1-s)+g[k+cols+3]*s)*t}};
  const coarse=noise(7,4),mid=noise(22,11),fine=noise(90,44),when=new Float32Array(w*h);
  for(let y=0,i=0;y<h;y++)for(let X=0;X<w;X++,i++)when[i]=(1-y/h)*.62+coarse(X,y)*.26+mid(X,y)*.09+fine(X,y)*.03;
  const out=wx.createImageData(w,h),hot=gx.createImageData(w,h),H=hot.data,sparks=[],D=sheet.data,O=out.data,total=calm.matches?1:2600;let start=0,prev=0;
  ta.value='';fit();form.style.visibility='hidden';$('app').append(c);$('say').textContent='Burning it.';
  const finish=()=>{c.remove();form.style.visibility='';if(id!==run)return;
    busy=false;setMood('');view('stage');$('stage').classList.add('guess');pile.classList.remove('low');
    head('Gone.','It never left this device, and nobody can ever read it.');
    acts([['Write something else',()=>home(true),true],['I need to talk to someone',()=>needHelp()]]);$('head').focus({preventScroll:true})};
  const frame=now=>{
    if(id!==run)return finish();
    start||=now;prev||=now;const p=(now-start)/total,dt=Math.min(40,now-prev)/16;prev=now;
    if(p>=1&&(!sparks.length||calm.matches))return finish();
    const t=p*1.2-.06;
    if(p<1){
      for(let i=0,k=0;i<when.length;i++,k+=4){
        const d=when[i]-t;
        H[k]=255;H[k+1]=130;H[k+2]=30;H[k+3]=d>0&&d<.02?255:0;
        if(d<0){O[k+3]=0;continue}
        if(d<.012){O[k]=255;O[k+1]=215-d*6000;O[k+2]=90;O[k+3]=255}
        else if(d<.045){const q=(d-.012)/.033;O[k]=90-60*q;O[k+1]=26;O[k+2]=14;O[k+3]=255}
        else{const q=Math.min(1,(d-.045)/.13);O[k]=D[k]*(.3+.7*q);O[k+1]=D[k+1]*(.18+.82*q);O[k+2]=D[k+2]*(.1+.9*q);O[k+3]=255}
      }
      wx.putImageData(out,0,0);gx.putImageData(hot,0,0);
      for(let n=0;n<7;n++){const X=Math.random()*w|0;for(let y=h-1;y>0;y-=3){const d=when[y*w+X]-t;if(d>0&&d<.02){sparks.push({x:X+side,y:y+up,vx:rnd(-.5,.5),vy:rnd(-2.6,-.9),r:rnd(1,2.8),life:1,ash:Math.random()<.3});break}}}
    }
    x.clearRect(0,0,c.width,c.height);
    if(p<1){x.drawImage(work,side,up);x.save();x.globalCompositeOperation='lighter';x.shadowColor='#ff7a1c';x.shadowBlur=26;x.drawImage(glow,side,up);x.restore()}
    for(let i=sparks.length;i--;){const s=sparks[i];s.x+=(s.vx+Math.sin(now/130+i)*.5)*dt;s.y+=s.vy*dt;s.life-=.021*dt;if(s.life<=0){sparks.splice(i,1);continue}
      x.globalAlpha=s.life;x.fillStyle=s.ash?'#151a45':s.life>.6?'#ffe08a':'#ff8a3c';x.beginPath();x.arc(s.x,s.y,s.r,0,7);x.fill()}
    x.globalAlpha=1;requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/* ---------- writing ---------- */
const ta=$('thought');let idea=Math.random()*IDEAS.length|0;
function fit(){ta.style.fontSize='';for(let s=35;s>22&&ta.scrollHeight>ta.clientHeight;s-=2)ta.style.fontSize=s+'px'}
async function submit(){
  const text=ta.value.trim().replace(/\s+/g,' '),go=$('form').querySelector('.go');$('err').textContent='';
  const how=mood;
  if(!text){$('err').textContent='Write something first. It can be tiny.';ta.focus();return}
  if(go.disabled)return;
  go.disabled=true;go.textContent='Crumpling…';const id=++run;
  try{
    const d=await api('/notes',{text,keys:keys().slice(0,100),feeling:how||undefined});
    mine=[{key:d.key,id:d.id,feeling:how,feelings:d.feelings,outcomes:d.outcomes,replies:{},known:d.matches.map(m=>m.id),text:d.text,total:d.total,meToo:0,matches:d.matches,seen:{total:d.total,meToo:0,replies:{}},alive:true},...mine.filter(n=>n.alive!==false)].slice(0,100);save();
    if(id===run){document.activeElement?.blur();play(d.text,{...d,feeling:how},true)}
  }catch(e){
    if(id!==run)return;
    if(e.code==='CRISIS'){run++;ta.value='';needHelp(true);return}
    $('err').textContent=e.message;ta.focus();
  }finally{go.disabled=false;go.textContent='Throw it in the pile'}
}
ta.addEventListener('input',()=>{$('err').textContent='';fit()});
ta.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();submit()}});
$('form').addEventListener('submit',e=>{e.preventDefault();submit()});
$('nudge').onclick=()=>{ta.value='';ta.placeholder=IDEAS[idea++%IDEAS.length];fit();ta.focus()};
$('feel').onclick=()=>openMoods($('moods').hidden);
$('seeday').onclick=showCover;$('guess').onsubmit=e=>{e.preventDefault();answer($('try').value)};
$('burn').onclick=burn;
$('back').onclick=()=>home(true);
addEventListener('resize',()=>buildPile());
badge();buildPile();
// Good news about your own notes first, then today's covered note, then the empty page.
const start=()=>{if(run===0)mine.some(news)?away():front()};
Promise.allSettled([loadPile(),sync()]).then(start);setTimeout(start,3000);
