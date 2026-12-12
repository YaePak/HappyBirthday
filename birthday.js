const titleTxt = "Gửi lùn. Nhỏ bạn gần thân của tôi!";
const contentTxt="Chúc mừng sinh nhật LÙN.\n🌸 Chúc tuổi mới của Lùn có thật nhiều ngày vui, nhiều món ngon và thêm vài điều bất ngờ dễ thương. Bé lười biếng nhớ dành hôm nay để ăn bánh, chụp vài tấm ảnh xinh và tận hưởng ngày của mình nha! 🎂💛 💐\nHehe boy kỹ thuật 💗";

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const $ = s => document.querySelector(s);
const greeting=$('#greeting'), story=$('#story'), inside=$('#inside'), openBtn=$('#open'), storyBackBtn=$('#storyBack'), toCakeBtn=$('#toCake'), backBtn=$('#back'), envelope=$('#envelope');
const letterForm=$('.wrapperLetterForm'), closeBtn=letterForm.querySelector('.close-letter');
const h2El=letterForm.querySelector('.textLetter h2'), pEl=letterForm.querySelector('.contentLetter');
const audio=$('#bgMusic'), musicBtn=$('#music');
let switching=false, typingTimer=null, partyTimers=[], musicMuted=false, current=greeting;

// music
function setMusicUI(on){musicBtn.setAttribute('aria-pressed',String(on));musicBtn.textContent=on?'♪ Nhạc: bật':'♪ Bật nhạc';}
function startMusic(){ if(musicMuted||!audio.paused) return; const p=audio.play(); if(p) p.then(()=>setMusicUI(true)).catch(()=>setMusicUI(false)); }
audio.addEventListener('play',()=>setMusicUI(true));
audio.addEventListener('pause',()=>setMusicUI(false));
musicBtn.addEventListener('click',e=>{ e.stopPropagation(); if(audio.paused){musicMuted=false;startMusic();} else {audio.pause();musicMuted=true;setMusicUI(false);} });
function unlockMusic(e){ if(e.target===musicBtn||musicMuted) return; startMusic(); }
document.addEventListener('pointerdown',unlockMusic);
document.addEventListener('keydown',unlockMusic);
startMusic();

// letter typing (same timings as original: 50ms title, 500ms pause, 60ms content)
function typeText(el,text,delay,done){const chars=Array.from(text);let i=0;el.textContent='';(function tick(){ if(i<chars.length){el.textContent+=chars[i++];typingTimer=setTimeout(tick,delay);} else if(done){typingTimer=setTimeout(done,500);} })();}
function funcTimeoutLetter(){clearTimeout(typingTimer);h2El.textContent='';pEl.textContent='';
  if(motion.matches){h2El.textContent=titleTxt;pEl.textContent=contentTxt;return;}
  typeText(h2El,titleTxt,50,()=>typeText(pEl,contentTxt,60));}
function isLetterOpen(){return letterForm.style.display==='block';}
function openLetter(){startMusic();letterForm.style.display='block';letterForm.scrollTop=0;document.body.classList.add('letter-open');
  if(!motion.matches) letterForm.animate([{opacity:0},{opacity:1}],{duration:400,easing:'ease'});
  funcTimeoutLetter();closeBtn.focus({preventScroll:true});}
function closeLetter(returnFocus){ if(!isLetterOpen()) return; clearTimeout(typingTimer);letterForm.style.display='none';document.body.classList.remove('letter-open'); if(returnFocus) envelope.focus({preventScroll:true}); }
envelope.addEventListener('click',openLetter);
closeBtn.addEventListener('click',()=>closeLetter(true));
letterForm.addEventListener('click',e=>{ if(e.target===letterForm||e.target.classList.contains('boxLetter')) closeLetter(true); });
document.addEventListener('keydown',e=>{ if(!isLetterOpen()) return; if(e.key==='Escape') closeLetter(true); if(e.key==='Tab'){e.preventDefault();closeBtn.focus();} });

// party sequence
function clearParty(){partyTimers.forEach(clearTimeout);partyTimers=[];}
function resetParty(){clearParty();inside.classList.remove('is-live','is-ready');envelope.classList.remove('flown');
  if(motion.matches){envelope.classList.add('flown');inside.classList.add('is-ready');}}
function startParty(){ if(motion.matches) return;
  partyTimers.push(setTimeout(()=>{inside.classList.add('is-live');envelope.classList.add('flown');
    partyTimers.push(setTimeout(()=>inside.classList.add('is-ready'),1700));},500)); }

async function goTo(to,focusEl){
  if(switching||to===current) return; switching=true;
  try{
    const from=current;
    startMusic();
    if(!motion.matches) await from.animate([{opacity:1},{opacity:0}],{duration:350,easing:'ease'}).finished;
    closeLetter(false);
    if(from===inside) clearParty();
    from.hidden=true; to.hidden=false; current=to; window.scrollTo(0,0);
    if(from===greeting) greeting.classList.remove('intro');
    if(to===inside) resetParty();
    if(focusEl) focusEl.focus({preventScroll:true});
    if(!motion.matches) await to.animate([{opacity:0},{opacity:1}],{duration:450,easing:'ease'}).finished;
    if(to===inside) startParty();
  } finally { switching=false; }
}
openBtn.addEventListener('click',()=>goTo(story,toCakeBtn));
storyBackBtn.addEventListener('click',()=>goTo(greeting,openBtn));
toCakeBtn.addEventListener('click',()=>goTo(inside,backBtn));
backBtn.addEventListener('click',()=>goTo(story,toCakeBtn));
motion.addEventListener('change',()=>{ if(current===inside) resetParty(); if(isLetterOpen()) funcTimeoutLetter(); });

function drawing(id) {
  const ctx = document.getElementById(id).getContext('2d');
  ctx.scale(2,2);
  function ellipse(x,y,rx,ry,color) {
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);
    ctx.fill();
  }
  function line(x,y,u,v,color,width=1) {
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.beginPath();
    ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
  }
  function star(x,y,r,points,color) {
    ctx.fillStyle=color;
    ctx.beginPath();
    for(let i=0;i<points*2;i++) {
      const a=i*Math.PI/points-Math.PI/2;
      const radius=i%2 ? r*.38 : r;
      ctx.lineTo(x+Math.cos(a)*radius,y+Math.sin(a)*radius);
    }
    ctx.closePath();ctx.fill();
  }
  return {ctx,ellipse,line,star};
}

function paintTree() {
  const {ctx,ellipse,line,star}=drawing('tree');
  let seed=718;
  function random(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
  // A lightly speckled halo surrounds the evergreen.
  for(let i=0;i<70;i++) {
    const x=15+random()*370,y=10+random()*284;
    if(i%7===0) star(x,y,2+random()*3,4,'#bc944f');
    else ellipse(x,y,1,1,'#d7bc80');
  }
  ellipse(200,333,165,13,'#f3ead8');ellipse(200,331,158,10,'#fffdf7');ellipse(200,329,108,6,'#b1a07836');
  ctx.fillStyle='#805838';ctx.fillRect(193,255,14,53);
  ctx.fillStyle='#a54b3b';ctx.beginPath();ctx.moveTo(174,297);ctx.lineTo(227,297);ctx.lineTo(219,328);ctx.lineTo(182,328);ctx.fill();
  ctx.fillStyle='#c27650';ctx.fillRect(172,296,57,6);
  const greens=['#183f30','#28523b','#396345','#547548','#69824c'];
  // Each bough carries rows of smaller shoots and individual pine needles.
  for(let tier=22;tier>=0;tier--) {
    const height=tier/22;
    const y=36+height*223;
    for(const side of [-1,1]) {
      const length=9+height*133+random()*7;
      for(let j=0;j<3;j++) {
        const reach=length*(.66+j*.17);
        const drop=12+height*23+j*4;
        for(let k=0;k<=reach;k+=2) {
          const t=k/reach;
          const x=200+side*k;
          const by=y+drop*Math.sin(t*1.65);
          const shoot=(6+height*15)*(1-t*.6)*(1+random()*.38);
          const endX=x+side*shoot*.8,endY=by-shoot*.64;
          line(x,by,endX,endY,greens[(tier+j)%3],1.7);
          for(let n=0;n<6;n++) {
            const f=n/6;
            const px=x+(endX-x)*f,py=by+(endY-by)*f;
            const needle=(3+random()*5)*(1-f*.4);
            line(px,py,px+side*needle*.35,py-needle,greens[Math.floor(random()*5)],.8);
            line(px,py,px+side*needle,py+needle*.15,greens[Math.floor(random()*4)],.9);
          }
        }
      }
    }
  }
  for(let row=0;row<4;row++) {
    const w=28+row*25,y=73+row*49;
    ctx.beginPath();
    for(let i=0;i<=80;i++) {
      const t=i/80,x=200-w+2*w*t,by=y+20*Math.sin(Math.PI*t)+10*t;
      if(i===0)ctx.moveTo(x,by);else ctx.lineTo(x,by);
    }
    ctx.strokeStyle='#d8b660';ctx.lineWidth=1.6;ctx.stroke();
    for(let i=0;i<7+row*3;i++) {
      const t=i/(6+row*3);
      ellipse(200-w+2*w*t,y+20*Math.sin(Math.PI*t)+10*t,1.9,2.4,'#c9b26e');
    }
  }
  for(const [x,y,r] of [[198,70,6],[229,105,7],[167,113,7],[191,167,8],[244,155,7],[144,173,8],[212,207,8],[266,209,8],[127,230,7],[171,224,6],[239,253,9],[291,263,7],[108,273,8]]) {
    line(x,y-r-7,x,y-r,'#d9bd74');
    ctx.fillStyle='#d4aa5b';ctx.fillRect(x-2,y-r-2,4,4);
    const g=ctx.createRadialGradient(x-r*.35,y-r*.4,0,x,y,r);
    g.addColorStop(0,'#f1a080');g.addColorStop(.35,'#bb4941');g.addColorStop(1,'#762c2a');
    ellipse(x,y,r,r,g);
  }
  ctx.shadowBlur=12;ctx.shadowColor='#efbf61';star(200,28,20,5,'#c1913e');ctx.shadowBlur=0;
  star(200,27,16,5,'#f3d987');
  function gift(x,y,w,h,paper,ribbon) {
    ctx.fillStyle=paper;ctx.fillRect(x,y,w,h);
    ctx.fillStyle=ribbon;ctx.fillRect(x+w*.44,y,4,h);ctx.fillRect(x,y+h*.31,w,3);
    for(const s of [-1,1]) {
      ctx.beginPath();ctx.ellipse(x+w*.48+s*5,y-3,6,3,s*.45,0,Math.PI*2);
      ctx.strokeStyle=ribbon;ctx.lineWidth=1.5;ctx.stroke();
    }
  }
  gift(126,307,42,23,'#a74b40','#e6bc74');gift(150,315,28,18,'#e0bd7e','#7b4933');
  gift(232,302,31,27,'#315542','#c8aa67');gift(253,317,33,14,'#c99768','#8a3939');
}

function addTreeLights(){const box=$('.lights');let k=0;
  for(let row=0;row<4;row++){const w=28+row*25,y=73+row*49,n=7+row*3;
    for(let i=0;i<n;i++){const t=i/(n-1),x=200-w+2*w*t,by=y+20*Math.sin(Math.PI*t)+10*t;
      const s=document.createElement('span');s.style.left=(x/400*100)+'%';s.style.top=(by/350*100)+'%';
      s.style.setProperty('--on',(1.9+k*0.03).toFixed(3)+'s');
      s.style.setProperty('--dur',(1.8+(k*0.53)%1.4).toFixed(2)+'s');
      s.style.setProperty('--tw',(-((k*0.37)%2.4)).toFixed(2)+'s');
      k++;
      box.appendChild(s);}}}

function addBunting(){const box=$('.bunting');const colors=['#a8443d','#2f5d45','#d9b15e'];const n=15;
  for(let i=0;i<n;i++){const t=(i+.5)/n,y=1+80*t*(1-t);const p=document.createElement('i');
    p.style.left=(t*100)+'%';p.style.top=y.toFixed(1)+'px';p.style.setProperty('--c',colors[i%3]);p.style.setProperty('--fd',(-((i*0.23)%3.2)).toFixed(2)+'s');box.appendChild(p);}}

function mountArt(){document.querySelectorAll('[data-art]').forEach(el=>{const t=document.getElementById('art-'+el.dataset.art);if(t&&!el.firstElementChild) el.appendChild(t.content.cloneNode(true));});}

function addPrints(){const box=$('.prints');if(!box) return;const small=matchMedia('(max-width:720px)').matches;const n=small?4:7;const x0=small?76:77,x1=small?62:57;
  for(let i=0;i<n;i++){const t=i/(n-1);const p=document.createElement('span');p.className='hoof';
    p.style.left=(x0+(x1-x0)*t).toFixed(1)+'%';p.style.bottom=(2.5+2.2*Math.sin(Math.PI*t)+(i%2?0.9:-0.9)).toFixed(1)+'%';
    p.style.setProperty('--pi',i);box.appendChild(p);}}

function addSnow(){const box=$('.snow');const small=matchMedia('(max-width:720px)').matches;const r=(a,b)=>a+Math.random()*(b-a);
  const layers=[{cls:'far',n:small?8:16,size:[8,11],dur:[16,24],drift:[-10,10],ch:'•',op:[.45,.7]},
                {cls:'near',n:small?4:9,size:[10,14],dur:[9,13],drift:[30,80],ch:'❄',op:[.7,.92]}];
  for(const L of layers) for(let i=0;i<L.n;i++){const f=document.createElement('i');f.className=L.cls;f.textContent=L.ch;const dur=r(L.dur[0],L.dur[1]);
    f.style.left=r(0,100).toFixed(1)+'%';f.style.fontSize=r(L.size[0],L.size[1]).toFixed(0)+'px';
    f.style.animationDuration=dur.toFixed(1)+'s';f.style.animationDelay=(-r(0,dur)).toFixed(1)+'s';
    f.style.setProperty('--drift',r(L.drift[0],L.drift[1]).toFixed(0)+'px');f.style.opacity=r(L.op[0],L.op[1]).toFixed(2);box.appendChild(f);}}

function paintCake(id){
  const {ctx,ellipse}=drawing(id);
  ellipse(120,200,78,6,'#9c7a4a2e');                       // shadow
  ctx.fillStyle='#d9c39a';ctx.fillRect(111,176,18,20);       // stand stem
  ellipse(120,196,34,6,'#e6d3ad');                            // foot
  ellipse(120,175,104,14,'#d9c39a');ellipse(120,171,104,13,'#fbf4e4'); // plate
  function side(x,w,top,bottom){const g=ctx.createLinearGradient(x,0,x+w,0);g.addColorStop(0,'#efe6d6');g.addColorStop(.35,'#ffffff');g.addColorStop(1,'#eadfcb');ctx.fillStyle=g;ctx.fillRect(x,top,w,bottom-top);ellipse(x+w/2,bottom,w/2,w*.075,g);}
  function drips(cx,rx,ry,top,count,size){for(let j=0;j<count;j++){const x=cx-rx+6+j*((2*rx-12)/(count-1)),t=(x-cx)/rx,ey=top+ry*Math.sqrt(Math.max(0,1-t*t));ellipse(x,ey+(j%3)*2,size,size+1+(j%3)*3,'#ffffff');}}
  // bottom tier
  side(40,160,112,164);
  ctx.fillStyle='#b8403a';ctx.beginPath();ctx.ellipse(120,148,80,12,0,0,Math.PI);ctx.lineTo(40,157);ctx.ellipse(120,157,80,12,0,Math.PI,0,true);ctx.closePath();ctx.fill(); // red ribbon
  ctx.fillStyle='#9e332e';for(const [bx,rot] of [[113,-.4],[127,.4]]){ctx.beginPath();ctx.ellipse(bx,161,7,4,rot,0,Math.PI*2);ctx.fill();}
  ellipse(120,161,3,3.5,'#d9574d');
  drips(120,80,12,112,14,5.6); ellipse(120,112,80,12,'#ffffff'); ellipse(120,111,74,9,'#fffdf7');
  // top tier
  side(70,100,66,110);
  drips(120,50,8,66,9,4.6); ellipse(120,66,50,8,'#ffffff'); ellipse(120,65.5,46,6,'#fffdf7');
  // holly on top tier front
  ctx.fillStyle='#3f7a4a';for(const [lx,rot] of [[112,-.5],[128,.5]]){ctx.beginPath();ctx.ellipse(lx,92,8,3.5,rot,0,Math.PI*2);ctx.fill();}
  for(const [bx,by] of [[117,90],[123,90],[120,94]]){ellipse(bx,by,2.8,2.8,'#c0392b');ellipse(bx-.8,by-.8,.8,.8,'#f5a29a');}
  // strawberries on bottom-tier rim (outside the top tier)
  for(const x of [50,62,178,190]){const t=(x-120)/72,y=112+9*Math.sqrt(Math.max(0,1-t*t))-3;ellipse(x,y,5,5.5,'#c23b33');ellipse(x-1.5,y-1.5,1.4,1.4,'#f5a29a');ellipse(x,y-5,3.5,1.6,'#3f7a4a');}
  // candles (flames are CSS .flame overlays)
  for(const [x,y] of [[96,68],[120,64],[144,68]]){
    ctx.fillStyle='#fff4dc';ctx.fillRect(x-3,y-24,6,24);
    ctx.save();ctx.beginPath();ctx.rect(x-3,y-24,6,24);ctx.clip();ctx.strokeStyle='#c0453d';ctx.lineWidth=2;
    for(let i=-1;i<6;i++){ctx.beginPath();ctx.moveTo(x-4,y-i*5);ctx.lineTo(x+4,y-i*5-5);ctx.stroke();}
    ctx.restore();
    ellipse(x,y-24,3,1.2,'#fffaf0');
    ctx.strokeStyle='#5a4632';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,y-24);ctx.lineTo(x,y-28);ctx.stroke();
    const g=ctx.createRadialGradient(x,y-33,0,x,y-33,16);g.addColorStop(0,'#ffd77a66');g.addColorStop(1,'#ffd77a00');ellipse(x,y-33,16,16,g);
  }
}

mountArt(); paintTree(); addTreeLights(); addBunting(); addSnow(); addPrints(); paintCake('cake'); paintCake('cakeMini');
