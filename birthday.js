const CFG = window.BIRTHDAY_CONFIG || {};
const titleTxt = CFG.LETTER_TITLE ?? "Gửi lùn. Nhỏ bạn gần thân của tôi!";
const contentTxt = CFG.LETTER_CONTENT ?? "Chúc mừng sinh nhật LÙN.\n🌸 Chúc tuổi mới của Lùn có thật nhiều ngày vui, nhiều món ngon và thêm vài điều bất ngờ dễ thương. Bé lười biếng nhớ dành hôm nay để ăn bánh, chụp vài tấm ảnh xinh và tận hưởng ngày của mình nha! 🎂💛 💐\nHehe boy kỹ thuật 💗";

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const $ = s => document.querySelector(s);
const greeting=$('#greeting'), story=$('#story'), game=$('#game'), inside=$('#inside'), gift=$('#gift'), openBtn=$('#open'), storyBackBtn=$('#storyBack'), backBtn=$('#back'), envelope=$('#envelope');
const letterForm=$('.wrapperLetterForm'), closeBtn=letterForm.querySelector('.close-letter');
const h2El=letterForm.querySelector('.textLetter h2'), pEl=letterForm.querySelector('.contentLetter');
const audio=$('#bgMusic'), musicBtn=$('#music');
let switching=false, typingTimer=null, partyTimers=[], musicMuted=false, current=greeting;

// Áp dụng cấu hình từ config.js lên HTML
(function applyConfig(){
  if(CFG.PAGE_TITLE) document.title=CFG.PAGE_TITLE;
  const setHeading=el=>{
    if(!el||(!CFG.MAIN_TITLE_PREFIX&&!CFG.MAIN_TITLE_NAME)) return;
    el.textContent='';
    el.append(document.createTextNode(CFG.MAIN_TITLE_PREFIX??'Chúc mừng sinh nhật, '));
    const em=document.createElement('em'); em.textContent=CFG.MAIN_TITLE_NAME??'Hồng Hạ!';
    el.append(em);
  };
  setHeading($('#wish'));
  setHeading($('#party-title'));

  if(Array.isArray(CFG.TREE_TAGS)){
    [['first','m1'],['second','m2'],['third','m3']].forEach(([cls,miniCls],i)=>{
      const val=CFG.TREE_TAGS[i];
      if(!val) return;
      const el=$(`.scene .tag.${cls}`); if(el) el.textContent=val;
      const mini=$(`.st-tree .mini-tag.${miniCls}`); if(mini) mini.textContent=val;
    });
  }

  const imgs=[CFG.IMAGE_1,CFG.IMAGE_2,CFG.IMAGE_3];
  const fpEls=document.querySelectorAll('.float-photos img');
  const gridEls=document.querySelectorAll('.photo-grid .photo img');
  imgs.forEach((src,i)=>{
    if(!src) return;
    if(fpEls[i]) fpEls[i].src=src;
    if(gridEls[i]) gridEls[i].src=src;
  });

  if(CFG.MUSIC_FILE&&audio){
    const srcEl=audio.querySelector('source');
    if(srcEl&&srcEl.getAttribute('src')!==CFG.MUSIC_FILE){
      srcEl.src=CFG.MUSIC_FILE;
      audio.load();
    }
  }

  if(Array.isArray(CFG.STORY_CAPTIONS)){
    document.querySelectorAll('#story .panels .panel figcaption').forEach((fc,i)=>{
      if(CFG.STORY_CAPTIONS[i]!=null) fc.textContent=CFG.STORY_CAPTIONS[i];
    });
  }

  if(typeof CFG.GAME_DURATION==='number'){
    const gt=$('#gameTime'); if(gt) gt.textContent=String(CFG.GAME_DURATION);
  }
})();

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

// party sequence (Chặng 4: thổi nến xong thư mới bay lên)
let micStream=null, micCtx=null, micRaf=0, fxRaf=0, candlesDone=false;
const flames=Array.from(inside.querySelectorAll('.cake-wrap .flame'));
const candleControls=$('#candleControls'), micBtn=$('#micBtn'), candleStatus=$('#candleStatus'), fxCanvas=$('#fxCanvas');

function stopMic(){
  cancelAnimationFrame(micRaf); micRaf=0;
  if(micStream){ micStream.getTracks().forEach(t=>t.stop()); micStream=null; }
  if(micCtx){ micCtx.close().catch(()=>{}); micCtx=null; }
  if(micBtn){ micBtn.setAttribute('aria-pressed','false'); micBtn.textContent='🎤 Bật micro để thổi nến'; }
}
function stopFx(){ cancelAnimationFrame(fxRaf); fxRaf=0; if(fxCanvas){ const ctx=fxCanvas.getContext('2d'); ctx&&ctx.clearRect(0,0,fxCanvas.width,fxCanvas.height); } }

function clearParty(){
  partyTimers.forEach(clearTimeout); partyTimers=[];
  stopMic(); stopFx();
}
function resetParty(){
  clearParty();
  candlesDone=false;
  inside.classList.remove('is-live','is-ready');
  envelope.classList.remove('flown');
  flames.forEach(f=>f.classList.remove('is-out'));
  inside.querySelectorAll('.smoke-puff').forEach(s=>s.remove());
  if(candleControls) candleControls.hidden=false;
  if(candleStatus) candleStatus.textContent='Thổi vào micro hoặc chạm vào 3 ngọn nến trên bánh nhé! 🕯️';
}
function startParty(){ /* chờ người dùng thổi nến hoặc bấm Bỏ qua */ }

async function goTo(to,focusEl){
  if(switching||to===current) return; switching=true;
  try{
    const from=current;
    startMusic();
    if(!motion.matches) await from.animate([{opacity:1},{opacity:0}],{duration:350,easing:'ease'}).finished;
    closeLetter(false);
    if(from===inside) clearParty();
    if(from===story) stopStoryTyping();
    if(from===game) stopGame();
    if(from===gift) stopGiftFx();
    from.hidden=true; to.hidden=false; current=to; window.scrollTo(0,0);
    if(from===greeting) greeting.classList.remove('intro');
    if(to===story) initStory();
    if(to===game) startGame();
    if(to===inside && !candlesDone) resetParty();
    if(to===gift) initGift();
    if(focusEl) focusEl.focus({preventScroll:true});
    if(!motion.matches) await to.animate([{opacity:0},{opacity:1}],{duration:450,easing:'ease'}).finished;
    if(to===inside) startParty();
  } finally { switching=false; }
}
openBtn.addEventListener('click',()=>goTo(story,$('#storyNext')));
storyBackBtn.addEventListener('click',()=>goTo(greeting,openBtn));
backBtn.addEventListener('click',()=>goTo(story,$('#storyNext')));
motion.addEventListener('change',()=>{ if(current===inside&&candlesDone){ inside.classList.add('is-live','is-ready'); envelope.classList.add('flown'); } if(isLetterOpen()) funcTimeoutLetter(); });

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

// ===== Âm thanh nhẹ bằng Web Audio API (chuông tuần lộc & sao) =====
let sfxCtx=null;
function getSfxCtx(){
  const Ctx=window.AudioContext||window.webkitAudioContext;
  if(!Ctx) return null;
  if(!sfxCtx) sfxCtx=new Ctx();
  if(sfxCtx.state==='suspended') sfxCtx.resume().catch(()=>{});
  return sfxCtx;
}
function playTone(freqs,dur=0.25,vol=0.08){
  const ctx=getSfxCtx(); if(!ctx) return;
  const now=ctx.currentTime;
  freqs.forEach((f,idx)=>{
    const osc=ctx.createOscillator(), gain=ctx.createGain();
    osc.type=idx%2===0?'sine':'triangle';
    osc.frequency.setValueAtTime(f,now+idx*0.045);
    gain.gain.setValueAtTime(vol,now+idx*0.045);
    gain.gain.exponentialRampToValueAtTime(0.001,now+idx*0.045+dur);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(now+idx*0.045); osc.stop(now+idx*0.045+dur+0.02);
  });
}

// ===== CHẶNG 1: Easter egg trên cây thông =====
const starWishes = Array.isArray(CFG.STAR_WISHES) && CFG.STAR_WISHES.length ? CFG.STAR_WISHES : [
  'Chúc Hồng Hạ tuổi mới luôn rạng rỡ như ngôi sao trên đỉnh cây thông! 🌟',
  'Chúc Lùn một ngày sinh nhật thật ấm áp, ăn thật ngon và cười thật tươi! 🎂',
  'Mong mọi điều ước nhỏ xinh của Bé lười biếng đều sớm thành hiện thực ✨',
  'Chúc bạn luôn bình an, được yêu thương thật nhiều trong mùa Noel này 🎄',
  'Tuổi mới thêm nhiều chuyến đi vui, nhiều kỷ niệm đẹp không quên 📸',
  'Chúc Hồng Hạ lúc nào cũng giữ được nét đáng yêu và vô tư thế này nhé 💛',
  'Đông lạnh nhưng chúc lòng bạn lúc nào cũng ấm áp như tách cacao nóng ☕',
  'Chúc mọi deadline đều nhẹ nhàng đi qua, để bạn tha hồ ngủ nướng 🐾',
  'Thêm một tuổi mới, chúc bạn luôn khỏe mạnh và gặp thật nhiều may mắn! 🍀'
];
const starHit=$('.star-hit'), starWish=$('.star-wish');
let lastWishIdx=-1, wishHideTimer=0;
if(starHit&&starWish){
  starHit.addEventListener('click',()=>{
    let idx; do{ idx=Math.floor(Math.random()*starWishes.length); }while(idx===lastWishIdx&&starWishes.length>1);
    lastWishIdx=idx;
    starWish.textContent=starWishes[idx];
    starWish.hidden=false;
    playTone([880,1174,1567],0.22,0.06);
    clearTimeout(wishHideTimer);
    wishHideTimer=setTimeout(()=>{ starWish.hidden=true; },4500);
  });
}

const tagReplies = CFG.TAG_REPLIES || {
  first:'Hồng Hạ ơi, có người nhớ bạn lắm đó! 💌',
  second:'Lùn kìa! Nhỏ mà có võ nha 🐾',
  third:'Bé lười biếng hôm nay được phép ngủ nướng cả ngày~ 😴'
};
const peekCat=$('.peek-cat'), peekBubble=$('.peek-bubble');
let peekTimer=0;
greeting.querySelectorAll('.tag').forEach(tag=>{
  const trigger=()=>{
    if(!motion.matches){
      tag.classList.remove('is-shaking');
      void tag.offsetWidth;
      tag.classList.add('is-shaking');
      setTimeout(()=>tag.classList.remove('is-shaking'),520);
    }
    const key=tag.classList.contains('first')?'first':tag.classList.contains('second')?'second':'third';
    if(peekCat&&peekBubble){
      peekBubble.textContent=tagReplies[key];
      peekCat.hidden=false;
      clearTimeout(peekTimer);
      peekTimer=setTimeout(()=>{ peekCat.hidden=true; },3200);
    }
    playTone([523,659],0.16,0.05);
  };
  tag.addEventListener('click',trigger);
  tag.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); trigger(); } });
});

const deerWrap=greeting.querySelector('.deer-wrap');
let deerTimer=0;
if(deerWrap){
  const ringDeer=()=>{
    deerWrap.classList.remove('is-ringing');
    void deerWrap.offsetWidth;
    deerWrap.classList.add('is-ringing');
    playTone([1318,1760,1318,1975],0.28,0.06);
    clearTimeout(deerTimer);
    deerTimer=setTimeout(()=>deerWrap.classList.remove('is-ringing'),1300);
  };
  deerWrap.addEventListener('click',ringDeer);
  deerWrap.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); ringDeer(); } });
}

// ===== CHẶNG 2: Truyện 6 khung, chạm để sang khung tiếp & gõ chữ dần =====
const storyPanels=Array.from(story.querySelectorAll('.panels .panel'));
const storyStepEl=$('#storyStep'), storyPrevBtn=$('#storyPrev'), storyNextBtn=$('#storyNext'), toGameBtn=$('#toGame');
storyPanels.forEach(p=>{ const fc=p.querySelector('figcaption'); if(fc) p.dataset.caption=fc.textContent; });
let storyIdx=0, storyTypeTimer=0, storyTyping=false;

function stopStoryTyping(){ clearTimeout(storyTypeTimer); storyTyping=false; }
function finishStoryCaption(){
  stopStoryTyping();
  const fc=storyPanels[storyIdx]?.querySelector('figcaption');
  if(fc) fc.textContent=storyPanels[storyIdx].dataset.caption||'';
}
function showStoryPanel(idx){
  stopStoryTyping();
  storyIdx=Math.max(0,Math.min(storyPanels.length-1,idx));
  storyPanels.forEach((p,i)=>p.classList.toggle('is-active',i===storyIdx));
  if(storyStepEl) storyStepEl.textContent=String(storyIdx+1);
  if(storyPrevBtn) storyPrevBtn.disabled=storyIdx===0;
  const isLast=storyIdx===storyPanels.length-1;
  if(storyNextBtn) storyNextBtn.hidden=isLast;
  if(toGameBtn) toGameBtn.hidden=!isLast;
  const p=storyPanels[storyIdx], fc=p.querySelector('figcaption'), full=p.dataset.caption||'';
  if(!fc) return;
  if(motion.matches){ fc.textContent=full; return; }
  const chars=Array.from(full); let i=0; fc.textContent=''; storyTyping=true;
  (function tick(){
    if(i<chars.length){ fc.textContent+=chars[i++]; storyTypeTimer=setTimeout(tick,30); }
    else { storyTyping=false; }
  })();
}
function initStory(){ showStoryPanel(0); }

storyPanels.forEach(p=>{
  p.addEventListener('click',()=>{
    if(storyTyping){ finishStoryCaption(); return; }
    if(storyIdx<storyPanels.length-1) showStoryPanel(storyIdx+1);
    else if(toGameBtn) toGameBtn.focus({preventScroll:true});
  });
});
if(storyPrevBtn) storyPrevBtn.addEventListener('click',()=>showStoryPanel(storyIdx-1));
if(storyNextBtn) storyNextBtn.addEventListener('click',()=>{
  if(storyTyping){ finishStoryCaption(); return; }
  showStoryPanel(storyIdx+1);
});
if(toGameBtn) toGameBtn.addEventListener('click',()=>goTo(game,$('#gameBack')));

// ===== CHẶNG 3: Mini game "Hứng sao ước" =====
const gameBackBtn=$('#gameBack'), gameSkipBtn=$('#gameSkip'), gameToCakeBtn=$('#gameToCake');
const starCanvas=$('#starCanvas'), starScoreEl=$('#starScore'), gameTimeEl=$('#gameTime');
const gameWishEl=$('#gameWish'), gameDoneEl=$('#gameDone'), gameSummaryEl=$('#gameSummary');
const gameWishes = Array.isArray(CFG.GAME_WISHES) && CFG.GAME_WISHES.length ? CFG.GAME_WISHES : [
  '✨ 5 sao: Chúc Hồng Hạ luôn vui vẻ và gặp thật nhiều điều dễ thương!',
  '🌟 10 sao: Chúc Lùn tuổi mới ăn ngon ngủ kỹ, lúc nào cũng tràn đầy năng lượng!',
  '💫 15 sao: Chúc Bé lười biếng luôn được cưng chiều và bình an mỗi ngày!',
  '🎄 20 sao: Giáng sinh an lành & sinh nhật thật đáng nhớ nhé Hồng Hạ!'
];
let gameRaf=0, gameTimerId=0, gameState=null;

function stopGame(){
  cancelAnimationFrame(gameRaf); gameRaf=0;
  clearInterval(gameTimerId); gameTimerId=0;
}
function drawMiniCat(ctx,x,y){
  // Giỏ mây
  ctx.fillStyle='#d9a860';
  ctx.beginPath(); ctx.roundRect(x-36,y-10,72,26,8); ctx.fill();
  ctx.strokeStyle='#8f6229'; ctx.lineWidth=2; ctx.stroke();
  // Đầu mèo nhỏ thò ra từ giỏ
  ctx.fillStyle='#fff6e8'; ctx.strokeStyle='#4a3628'; ctx.lineWidth=2;
  ctx.beginPath(); ctx.moveTo(x-16,y-16); ctx.lineTo(x-14,y-34); ctx.lineTo(x-4,y-22); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x+16,y-16); ctx.lineTo(x+14,y-34); ctx.lineTo(x+4,y-22); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(x,y-14,17,0,Math.PI*2); ctx.fill(); ctx.stroke();
  ctx.fillStyle='#f2a65a'; ctx.beginPath(); ctx.ellipse(x-7,y-22,6,4,-0.3,0,Math.PI*2); ctx.fill();
  ctx.strokeStyle='#4a3628'; ctx.lineWidth=1.8;
  ctx.beginPath(); ctx.arc(x-6,y-14,3,Math.PI,0); ctx.stroke();
  ctx.beginPath(); ctx.arc(x+6,y-14,3,Math.PI,0); ctx.stroke();
  ctx.fillStyle='#e88a8a'; ctx.beginPath(); ctx.arc(x,y-10,2.5,0,Math.PI*2); ctx.fill();
}
function drawStarShape(ctx,x,y,r,color){
  ctx.fillStyle=color; ctx.beginPath();
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5-Math.PI/2, rad=i%2?r*0.42:r;
    ctx.lineTo(x+Math.cos(a)*rad,y+Math.sin(a)*rad);
  }
  ctx.closePath(); ctx.fill();
}
function finishGame(){
  stopGame();
  if(!gameState) return;
  gameState.ended=true;
  if(gameSummaryEl) gameSummaryEl.textContent=`Bạn đã hứng được ${gameState.score} ngôi sao ước! Đến thổi nến thôi nào 🎂`;
  if(gameDoneEl) gameDoneEl.hidden=false;
  if(gameToCakeBtn) gameToCakeBtn.focus({preventScroll:true});
}
function startGame(){
  stopGame();
  if(!starCanvas) return;
  const ctx=starCanvas.getContext('2d');
  const gameDuration = typeof CFG.GAME_DURATION === 'number' ? CFG.GAME_DURATION : 15;
  gameState={catX:360,score:0,time:gameDuration,stars:[],sparkles:[],lastSpawn:0,lastTs:0,ended:false,keys:{left:false,right:false}};
  if(starScoreEl) starScoreEl.textContent='0';
  if(gameTimeEl) gameTimeEl.textContent=String(gameDuration);
  if(gameWishEl) gameWishEl.hidden=true;
  if(gameDoneEl) gameDoneEl.hidden=true;

  // Khi prefers-reduced-motion: sao xuất hiện tĩnh để chạm nhẹ hoặc kéo mèo
  if(motion.matches){
    for(let i=0;i<5;i++) gameState.stars.push({x:90+i*135,y:120+(i%2)*70,vy:0,r:16});
  }
  gameTimerId=setInterval(()=>{
    if(!gameState||gameState.ended) return;
    gameState.time--;
    if(gameTimeEl) gameTimeEl.textContent=String(Math.max(0,gameState.time));
    if(gameState.time<=0) finishGame();
  },1000);

  function loop(ts){
    if(!gameState||gameState.ended) return;
    const dt=gameState.lastTs?Math.min(0.05,(ts-gameState.lastTs)/1000):0.016;
    gameState.lastTs=ts;
    if(gameState.keys.left) gameState.catX-=340*dt;
    if(gameState.keys.right) gameState.catX+=340*dt;
    gameState.catX=Math.max(46,Math.min(674,gameState.catX));

    if(!motion.matches && ts-gameState.lastSpawn>620){
      gameState.lastSpawn=ts;
      gameState.stars.push({x:40+Math.random()*640,y:-16,vy:115+Math.random()*65,r:13+Math.random()*5});
    }
    ctx.clearRect(0,0,720,440);
    // Vẽ vài chấm sao nền
    ctx.fillStyle='rgba(255,244,200,0.45)';
    for(let i=0;i<14;i++){ ctx.beginPath(); ctx.arc((i*97+31)%700,(i*53+27)%280,1.5,0,Math.PI*2); ctx.fill(); }

    for(let i=gameState.stars.length-1;i>=0;i--){
      const s=gameState.stars[i];
      if(!motion.matches) s.y+=s.vy*dt;
      drawStarShape(ctx,s.x,s.y,s.r,'#ffd86b');
      const caught=!motion.matches && s.y>=340 && s.y<=392 && Math.abs(s.x-gameState.catX)<48;
      if(caught){
        gameState.stars.splice(i,1);
        onCatchStar(s.x,s.y);
      } else if(s.y>455){
        gameState.stars.splice(i,1);
      }
    }
    for(let i=gameState.sparkles.length-1;i>=0;i--){
      const sp=gameState.sparkles[i]; sp.life-=dt;
      if(sp.life<=0){ gameState.sparkles.splice(i,1); continue; }
      ctx.fillStyle=`rgba(255,236,153,${sp.life*2})`;
      ctx.beginPath(); ctx.arc(sp.x,sp.y,5*(1-sp.life)+2,0,Math.PI*2); ctx.fill();
    }
    drawMiniCat(ctx,gameState.catX,382);
    gameRaf=requestAnimationFrame(loop);
  }
  gameRaf=requestAnimationFrame(loop);
}
function onCatchStar(x,y){
  if(!gameState) return;
  gameState.score++;
  if(starScoreEl) starScoreEl.textContent=String(gameState.score);
  gameState.sparkles.push({x,y,life:0.45});
  playTone([784,1046],0.14,0.04);
  if(gameState.score%5===0 && gameWishEl){
    const wIdx=Math.min(gameWishes.length-1,Math.floor(gameState.score/5)-1);
    gameWishEl.textContent=gameWishes[wIdx];
    gameWishEl.hidden=false;
  }
}
if(starCanvas){
  const movePointer=e=>{
    if(!gameState||gameState.ended) return;
    const rect=starCanvas.getBoundingClientRect();
    const cx=(e.clientX-rect.left)*(720/rect.width);
    gameState.catX=Math.max(46,Math.min(674,cx));
  };
  starCanvas.addEventListener('pointerdown',e=>{
    movePointer(e);
    if(motion.matches&&gameState&&!gameState.ended){
      const rect=starCanvas.getBoundingClientRect();
      const cx=(e.clientX-rect.left)*(720/rect.width), cy=(e.clientY-rect.top)*(440/rect.height);
      const hit=gameState.stars.findIndex(s=>Math.hypot(s.x-cx,s.y-cy)<34);
      if(hit>=0){
        const s=gameState.stars[hit];
        onCatchStar(s.x,s.y);
        s.x=60+Math.random()*600; s.y=80+Math.random()*150;
      }
    }
  });
  starCanvas.addEventListener('pointermove',e=>{ if(e.buttons||e.pointerType==='touch') movePointer(e); });
}
document.addEventListener('keydown',e=>{
  if(current!==game||!gameState) return;
  if(e.key==='ArrowLeft') gameState.keys.left=true;
  if(e.key==='ArrowRight') gameState.keys.right=true;
});
document.addEventListener('keyup',e=>{
  if(!gameState) return;
  if(e.key==='ArrowLeft') gameState.keys.left=false;
  if(e.key==='ArrowRight') gameState.keys.right=false;
});
if(gameBackBtn) gameBackBtn.addEventListener('click',()=>goTo(story,$('#storyNext')));
if(gameSkipBtn) gameSkipBtn.addEventListener('click',()=>goTo(inside,backBtn));
if(gameToCakeBtn) gameToCakeBtn.addEventListener('click',()=>goTo(inside,backBtn));

// ===== CHẶNG 4: Thổi nến (micro + chạm) & Pháo hoa/Confetti =====
function spawnSmoke(flame){
  if(motion.matches) return;
  const wrap=flame.closest('.cake-wrap'); if(!wrap) return;
  const s=document.createElement('span'); s.className='smoke-puff';
  s.style.left=getComputedStyle(flame).left; s.style.top=getComputedStyle(flame).top;
  wrap.appendChild(s);
  setTimeout(()=>s.remove(),1250);
}
function launchFireworks(){
  if(motion.matches||!fxCanvas) return;
  const stage=fxCanvas.parentElement;
  fxCanvas.width=stage.clientWidth||600; fxCanvas.height=stage.clientHeight||420;
  const ctx=fxCanvas.getContext('2d'), w=fxCanvas.width, h=fxCanvas.height;
  const colors=['#e9c46a','#c0453d','#2f5d45','#fff4d8','#f6b3b3','#ffd36b'];
  const parts=[];
  function burst(bx,by,count){
    for(let i=0;i<count;i++){
      const a=Math.random()*Math.PI*2, sp=60+Math.random()*190;
      parts.push({x:bx,y:by,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-40,g:180,life:1.3+Math.random()*0.7,size:3+Math.random()*3,c:colors[i%colors.length],rect:i%2===0});
    }
  }
  burst(w*0.28,h*0.28,36); burst(w*0.72,h*0.25,36); burst(w*0.5,h*0.2,44);
  let last=0;
  function tick(ts){
    const dt=last?Math.min(0.05,(ts-last)/1000):0.016; last=ts;
    ctx.clearRect(0,0,w,h);
    for(let i=parts.length-1;i>=0;i--){
      const p=parts[i]; p.life-=dt;
      if(p.life<=0){ parts.splice(i,1); continue; }
      p.vy+=p.g*dt; p.x+=p.vx*dt; p.y+=p.vy*dt;
      ctx.globalAlpha=Math.min(1,p.life);
      ctx.fillStyle=p.c;
      if(p.rect) ctx.fillRect(p.x,p.y,p.size,p.size*1.4);
      else { ctx.beginPath(); ctx.arc(p.x,p.y,p.size*0.6,0,Math.PI*2); ctx.fill(); }
    }
    ctx.globalAlpha=1;
    if(parts.length) fxRaf=requestAnimationFrame(tick); else stopFx();
  }
  fxRaf=requestAnimationFrame(tick);
}
function celebrateAndFlyLetter(){
  if(candlesDone) return;
  candlesDone=true;
  stopMic();
  if(candleControls) candleControls.hidden=true;
  playTone([523,659,784,1046],0.35,0.07);
  launchFireworks();
  if(motion.matches){
    inside.classList.add('is-live','is-ready');
    envelope.classList.add('flown');
    return;
  }
  partyTimers.push(setTimeout(()=>{
    inside.classList.add('is-live');
    envelope.classList.add('flown');
    partyTimers.push(setTimeout(()=>inside.classList.add('is-ready'),1700));
  },450));
}
function extinguishCandle(flame){
  if(!flame||flame.classList.contains('is-out')||candlesDone) return;
  flame.classList.add('is-out');
  spawnSmoke(flame);
  playTone([330,247],0.12,0.03);
  if(flames.every(f=>f.classList.contains('is-out'))) celebrateAndFlyLetter();
}
flames.forEach(f=>{
  f.addEventListener('click',()=>extinguishCandle(f));
  f.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); extinguishCandle(f); } });
});
if(micBtn){
  micBtn.addEventListener('click',async()=>{
    if(micStream){ stopMic(); return; }
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){
      if(candleStatus) candleStatus.textContent='Thiết bị chưa hỗ trợ micro — bạn chạm vào 3 ngọn nến để thổi nha! 🕯️';
      return;
    }
    try{
      micStream=await navigator.mediaDevices.getUserMedia({audio:true});
      const Ctx=window.AudioContext||window.webkitAudioContext;
      micCtx=new Ctx();
      const src=micCtx.createMediaStreamSource(micStream);
      const analyser=micCtx.createAnalyser(); analyser.fftSize=256;
      src.connect(analyser);
      const data=new Uint8Array(analyser.frequencyBinCount);
      micBtn.setAttribute('aria-pressed','true'); micBtn.textContent='🎤 Đang nghe... hãy thổi nhẹ vào mic!';
      if(candleStatus) candleStatus.textContent='Thổi nhẹ vào micro để tắt từng ngọn nến nhé 💨';
      let blowHits=0, lastOut=0;
      const listen=()=>{
        if(!micStream||candlesDone) return;
        analyser.getByteFrequencyData(data);
        let sum=0; for(let i=0;i<24;i++) sum+=data[i];
        const avg=sum/24;
        if(avg>58) blowHits++; else blowHits=Math.max(0,blowHits-1);
        const now=performance.now();
        if(blowHits>=6 && now-lastOut>480){
          blowHits=0; lastOut=now;
          const nextFlame=flames.find(f=>!f.classList.contains('is-out'));
          if(nextFlame) extinguishCandle(nextFlame);
        }
        micRaf=requestAnimationFrame(listen);
      };
      micRaf=requestAnimationFrame(listen);
    }catch(_err){
      stopMic();
      if(candleStatus) candleStatus.textContent='Không dùng được micro — bạn chạm vào 3 ngọn nến trên bánh để thổi nha! 🕯️';
    }
  });
}

// ===== CHẶNG 5 (cuối): Túi mù quà tặng =====
const toGiftBtn=$('#toGift'), giftBackBtn=$('#giftBack'), giftResultEl=$('#giftResult'), giftNoteEl=$('#giftNote'), giftFxCanvas=$('#giftFxCanvas');
const giftBagEls=gift?Array.from(gift.querySelectorAll('.blind-bag')):[];
const defaultPrizes=[
  {icon:'🎬',title:'Đi coi phim',desc:'Bao vé xem phim tự chọn + bắp nước luôn nha!'},
  {icon:'🍽️',title:'Bao 1 bữa ăn & cafe',desc:'Dẫn đi ăn ngon rồi ghé cafe tám chuyện thả ga!'}
];
const giftPrizes=(Array.isArray(CFG.GIFT_PRIZES)&&CFG.GIFT_PRIZES.length>=2)?CFG.GIFT_PRIZES:defaultPrizes;
if(giftNoteEl&&CFG.GIFT_NOTE) giftNoteEl.textContent='📌 '+CFG.GIFT_NOTE;

let giftShuffled=[], giftOpened=[false,false], giftOpening=[false,false], giftChosen=-1, giftFxRaf=0;
function stopGiftFx(){
  cancelAnimationFrame(giftFxRaf); giftFxRaf=0;
  if(giftFxCanvas){ const ctx=giftFxCanvas.getContext('2d'); ctx&&ctx.clearRect(0,0,giftFxCanvas.width,giftFxCanvas.height); }
}
function launchGiftConfetti(origins=[0.3,0.7]){
  if(motion.matches||!giftFxCanvas||!gift) return;
  stopGiftFx();
  giftFxCanvas.width=gift.clientWidth||600; giftFxCanvas.height=gift.clientHeight||420;
  const ctx=giftFxCanvas.getContext('2d'), w=giftFxCanvas.width, h=giftFxCanvas.height;
  const colors=['#e9c46a','#c0453d','#2f5d45','#fff4d8','#f6b3b3','#ffd36b'];
  const parts=[];
  for(const ox of origins){
    const bx=w*ox;
    for(let i=0;i<36;i++){
      const a=Math.random()*Math.PI*2, sp=70+Math.random()*200;
      parts.push({x:bx,y:h*0.42,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-65,g:200,life:1.3+Math.random()*0.65,size:3.5+Math.random()*3.5,c:colors[i%colors.length],rect:i%2===0});
    }
  }
  let last=0;
  function tick(ts){
    const dt=last?Math.min(0.05,(ts-last)/1000):0.016; last=ts;
    ctx.clearRect(0,0,w,h);
    for(let i=parts.length-1;i>=0;i--){
      const p=parts[i]; p.life-=dt;
      if(p.life<=0){ parts.splice(i,1); continue; }
      p.vy+=p.g*dt; p.x+=p.vx*dt; p.y+=p.vy*dt;
      ctx.globalAlpha=Math.min(1,p.life);
      ctx.fillStyle=p.c;
      if(p.rect) ctx.fillRect(p.x,p.y,p.size,p.size*1.4);
      else { ctx.beginPath(); ctx.arc(p.x,p.y,p.size*0.6,0,Math.PI*2); ctx.fill(); }
    }
    ctx.globalAlpha=1;
    if(parts.length) giftFxRaf=requestAnimationFrame(tick); else stopGiftFx();
  }
  giftFxRaf=requestAnimationFrame(tick);
}
function initGift(){
  if(giftOpened.some(Boolean)) return; // Giữ nguyên trạng thái nếu quay lại xem
  stopGiftFx();
  giftShuffled=Math.random()<0.5?[giftPrizes[0],giftPrizes[1]]:[giftPrizes[1],giftPrizes[0]];
  giftOpened=[false,false]; giftOpening=[false,false]; giftChosen=-1;
  giftBagEls.forEach(btn=>{
    btn.classList.remove('is-opening','is-opened','is-chosen','is-other');
    const prizeBox=btn.querySelector('.bag-prize');
    if(prizeBox) prizeBox.hidden=true;
    const sub=btn.querySelector('.bag-sub');
    if(sub) sub.textContent='Chạm để xé túi ✨';
    const pick=btn.querySelector('.prize-pick');
    if(pick) pick.textContent='💖 Chọn kèo này';
  });
  if(giftResultEl){ giftResultEl.hidden=true; giftResultEl.textContent=''; }
}
function choosePrize(idx){
  giftChosen=idx;
  const prize=giftShuffled[idx]||giftPrizes[idx%giftPrizes.length];
  giftBagEls.forEach((b,i)=>{
    b.classList.toggle('is-chosen',i===idx);
    b.classList.toggle('is-other',i!==idx && giftOpened[i]);
    const pick=b.querySelector('.prize-pick');
    if(pick) pick.textContent=i===idx?'👑 Đã chốt kèo!':'💖 Đổi sang kèo này';
  });
  const otherSealed=!giftOpened[1-idx];
  if(giftResultEl){
    giftResultEl.textContent=otherSealed
      ?`🎉 Bạn đang chọn: ${prize.icon} ${prize.title}! (Nhớ mở thử túi còn lại xem có thích hơn không nha 🎁)`
      :`🎉 Đã chốt kèo: ${prize.icon} ${prize.title}! Chụp màn hình gửi lại để Tết về trả kèo nha 📸`;
    giftResultEl.hidden=false;
  }
  playTone([523,659,784,1046,1318],0.34,0.07);
  launchGiftConfetti([0.28,0.5,0.72]);
}
giftBagEls.forEach((btn,idx)=>{
  btn.addEventListener('click',()=>{
    if(giftOpening[idx]) return;
    if(giftOpened[idx]){ choosePrize(idx); return; }
    giftOpening[idx]=true;
    const prize=giftShuffled[idx]||giftPrizes[idx%giftPrizes.length];
    const reveal=()=>{
      giftOpening[idx]=false;
      giftOpened[idx]=true;
      btn.classList.remove('is-opening');
      btn.classList.add('is-opened');
      const prizeBox=btn.querySelector('.bag-prize');
      if(prizeBox){
        prizeBox.querySelector('.prize-icon').textContent=prize.icon;
        prizeBox.querySelector('.prize-title').textContent=prize.title;
        prizeBox.querySelector('.prize-desc').textContent=prize.desc;
        prizeBox.hidden=false;
      }
      const bothOpen=giftOpened[0]&&giftOpened[1];
      if(giftResultEl){
        giftResultEl.textContent=bothOpen
          ?'✨ Cả 2 túi đã mở rồi! Bạn thích kèo nào nhất? Chạm vào phần quà để chốt kèo nha 💖'
          :`😮 Bất ngờ chưa: ${prize.icon} ${prize.title}! Mở tiếp túi còn lại xem bên kia có gì nha 🎁`;
        giftResultEl.hidden=false;
      }
      playTone([523,659,784,1046],0.3,0.07);
      launchGiftConfetti([idx===0?0.3:0.7]);
    };
    if(motion.matches){ reveal(); return; }
    btn.classList.add('is-opening');
    playTone([392,494,587],0.16,0.05);
    setTimeout(reveal,600);
  });
});
document.querySelectorAll('[data-go-gift]').forEach(btn=>{
  if(gift) btn.addEventListener('click',()=>goTo(gift,giftBackBtn));
});
if(giftBackBtn) giftBackBtn.addEventListener('click',()=>goTo(inside,backBtn));
