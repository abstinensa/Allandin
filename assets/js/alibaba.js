const cv=document.getElementById('gc'),ctx=cv.getContext('2d');
const W=cv.width,H=cv.height;
const WORDS=['SIMSALABIM','SESAM','ALADDIN','DJINNI','KAIRO','BAGDAD','BASRA','SHERAZAD','LAMPEN','TEPPE'];
let state='menu',score=0,wave=1,lives=3,frame=0;
let target='',idx=0,wordTimer=0;
let thieves=[],parts=[],runes=[];
let stars=[];
for(let i=0;i<90;i++)stars.push({x:Math.random()*W,y:Math.random()*H*0.8,r:Math.random()*1.3+0.3,t:Math.random()*6,s:0.01+Math.random()*0.02});

function drawBG(){
  const g=ctx.createLinearGradient(0,0,0,H);
  g.addColorStop(0,'#04010f');g.addColorStop(0.6,'#0d0520');g.addColorStop(1,'#180a05');
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  stars.forEach(s=>{
    s.t+=s.s;const a=0.3+Math.sin(s.t)*0.5;
    ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,Math.PI*2);
    ctx.fillStyle=`rgba(255,250,200,${a})`;ctx.fill();
  });
  // cave arch
  ctx.fillStyle='#0a0308';
  ctx.beginPath();
  ctx.moveTo(0,H);
  ctx.lineTo(0,H*0.35);
  ctx.quadraticCurveTo(W*0.15,H*0.1,W*0.5,H*0.08);
  ctx.quadraticCurveTo(W*0.85,H*0.1,W,H*0.35);
  ctx.lineTo(W,H);
  ctx.closePath();ctx.fill();
  // inner arch
  const openAmt=Math.min(1,idx/Math.max(1,target.length));
  ctx.fillStyle='#2a1208';
  const aw=130+openAmt*140,ah=160+openAmt*100;
  ctx.beginPath();
  ctx.ellipse(W/2,H*0.55,aw/2,ah/2,0,Math.PI,0);
  ctx.rect(W/2-aw/2,H*0.55,aw,ah/2);
  ctx.fill();
  // gold glow inside when open
  if(openAmt>0.2){
    const gl=ctx.createRadialGradient(W/2,H*0.55,10,W/2,H*0.55,aw*1.2);
    gl.addColorStop(0,`rgba(245,200,66,${openAmt*0.55})`);
    gl.addColorStop(1,'rgba(245,200,66,0)');
    ctx.fillStyle=gl;
    ctx.beginPath();ctx.ellipse(W/2,H*0.55,aw/2,ah/2,0,Math.PI,0);
    ctx.rect(W/2-aw/2,H*0.55,aw,ah/2);ctx.fill();
  }
  // treasure behind
  if(openAmt>0.5){
    ctx.fillStyle='rgba(245,200,66,0.7)';
    for(let i=0;i<10;i++){
      const x=W/2+(i-5)*15+Math.sin(frame*0.05+i)*2;
      const y=H*0.75+Math.cos(frame*0.05+i)*2;
      ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fill();
    }
  }
  // arch trim
  ctx.strokeStyle='rgba(245,200,66,0.4)';ctx.lineWidth=2;
  ctx.beginPath();
  ctx.ellipse(W/2,H*0.55,aw/2,ah/2,0,Math.PI,0);ctx.stroke();
  // sand floor
  ctx.fillStyle='#241005';ctx.fillRect(0,H-22,W,22);
}

function drawThief(t){
  ctx.save();ctx.translate(t.x,t.y);
  if(t.vx<0)ctx.scale(-1,1);
  // shadow
  ctx.fillStyle='rgba(0,0,0,0.35)';
  ctx.beginPath();ctx.ellipse(0,18,18,4,0,0,Math.PI*2);ctx.fill();
  // body / robe
  ctx.fillStyle='#2a1010';
  ctx.beginPath();
  ctx.moveTo(-14,15);ctx.lineTo(-10,-8);ctx.lineTo(10,-8);ctx.lineTo(14,15);ctx.closePath();ctx.fill();
  // head
  ctx.fillStyle='#c8a060';
  ctx.beginPath();ctx.arc(0,-12,8,0,Math.PI*2);ctx.fill();
  // mask
  ctx.fillStyle='#1a0505';
  ctx.fillRect(-8,-14,16,5);
  // eyes
  ctx.fillStyle='#ff3020';
  ctx.beginPath();ctx.arc(-3,-12,1.2,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.arc(3,-12,1.2,0,Math.PI*2);ctx.fill();
  // turban
  ctx.fillStyle='#5a1010';
  ctx.beginPath();ctx.ellipse(0,-19,9,4,0,0,Math.PI*2);ctx.fill();
  // dagger
  ctx.fillStyle='#c8c8d0';
  ctx.beginPath();ctx.moveTo(10,0);ctx.lineTo(18,-2);ctx.lineTo(18,2);ctx.fill();
  ctx.fillStyle='#f5c842';ctx.fillRect(9,-1.5,2,3);
  ctx.restore();
}

function drawRune(r){
  if(r.life<=0)return;
  ctx.save();ctx.translate(r.x,r.y);
  ctx.globalAlpha=r.life;
  ctx.fillStyle='#f5c842';ctx.strokeStyle='#fff';ctx.lineWidth=1;
  ctx.font='bold 26px "Cinzel Decorative", serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(r.ch,0,0);
  ctx.restore();
  ctx.globalAlpha=1;
}

function burst(x,y,cols){
  for(let i=0;i<14;i++)parts.push({
    x,y,vx:(Math.random()-.5)*6,vy:(Math.random()-1)*5,life:1,r:2+Math.random()*3,
    c:cols[Math.floor(Math.random()*cols.length)]
  });
}

function drawParts(){
  parts=parts.filter(p=>p.life>0);
  parts.forEach(p=>{
    ctx.globalAlpha=p.life;ctx.fillStyle=p.c;
    ctx.beginPath();ctx.arc(p.x,p.y,p.r*p.life,0,Math.PI*2);ctx.fill();
    p.x+=p.vx;p.y+=p.vy;p.vy+=0.07;p.life-=0.03;
  });
  ctx.globalAlpha=1;
}

function newWord(){
  target=WORDS[Math.floor(Math.random()*WORDS.length)];
  idx=0;wordTimer=target.length*70+180;
  renderWord();
}

function renderWord(){
  const wb=document.getElementById('wordbox');
  wb.replaceChildren();
  for(let i=0;i<target.length;i++){
    const span=document.createElement('span');
    span.textContent=target[i];
    if(i<idx) span.className='done';
    else if(i>idx) span.className='miss';
    wb.append(span);
  }
}

function onKey(e){
  if(state!=='play')return;
  const k=(e.key||'').toUpperCase();
  if(!/^[A-ZÆØÅ]$/.test(k))return;
  if(k===target[idx]){
    idx++;
    runes.push({x:W/2+(idx-target.length/2)*18,y:H*0.55,ch:k,life:1});
    if(idx>=target.length){
      const bonus=target.length*2;
      score+=bonus;
      document.getElementById('h-score').textContent=score;
      burst(W/2,H*0.55,['#f5c842','#fff','#ff9030','#c87020']);
      newWord();
    }
    renderWord();
  } else {
    idx=Math.max(0,idx-1);
    renderWord();
    burst(W/2,H*0.85,['#ff3020','#8a1010']);
  }
}

function die(){
  burst(W/2,H-40,['#ff3020','#f5c842','#fff']);
  lives--;
  document.getElementById('h-lives').textContent=('♦ '.repeat(Math.max(0,lives))).trim()||'—';
  if(lives<=0)end();
}

function end(){
  state='over';
  const ov=document.getElementById('overlay');
  ov.classList.remove('hide');
  ov.querySelector('.t-title').textContent='RØVERNE FANGET DEG';
  const subs=ov.querySelectorAll('.t-sub');
  fillStat(subs[0], ['Skatter: ', {text: score, color: '#f5c842'}, ' \u00a0·\u00a0 Bølge: ', {text: wave, color: '#f5c842'}]);
  if(subs[1])subs[1].textContent='';
  ov.querySelector('.btn').textContent='✦ PRØV IGJEN ✦';
  document.getElementById('wordbox').replaceChildren();
}

function begin(){
  state='play';score=0;wave=1;lives=3;frame=0;
  thieves=[];parts=[];runes=[];
  document.getElementById('h-score').textContent='0';
  document.getElementById('h-wave').textContent='1';
  document.getElementById('h-lives').textContent='♦ ♦ ♦';
  document.getElementById('overlay').classList.add('hide');
  newWord();
}

function loop(){
  ctx.clearRect(0,0,W,H);
  drawBG();
  if(state==='play'){
    frame++;
    wordTimer--;
    if(wordTimer<=0){
      idx=0;renderWord();
      burst(W/2,H*0.85,['#ff3020','#8a1010']);
      die();
      if(lives>0)newWord();
    }
    const sp=90-Math.min(70,wave*4);
    if(frame%sp===0){
      const fromLeft=Math.random()<0.5;
      thieves.push({x:fromLeft?-30:W+30,y:H-40,vx:(fromLeft?1:-1)*(1+wave*0.12+Math.random()*0.6)});
    }
    thieves.forEach(t=>{t.x+=t.vx;});
    thieves=thieves.filter(t=>{
      if((t.vx>0&&t.x>W+40)||(t.vx<0&&t.x<-40)){die();return false;}
      return true;
    });
    runes.forEach(r=>{r.life-=0.015;r.y-=0.3;});
    runes=runes.filter(r=>r.life>0);
    if(frame%600===0){wave++;document.getElementById('h-wave').textContent=wave;}
  }
  thieves.forEach(drawThief);
  runes.forEach(drawRune);
  drawParts();
  requestAnimationFrame(loop);
}

document.addEventListener('keydown',onKey);
document.getElementById('beginBtn').addEventListener('click', begin);
loop();
