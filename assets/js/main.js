const canvas=document.getElementById('gc');
const ctx=canvas.getContext('2d');
const W=canvas.width,H=canvas.height;
let state='start',score=0,hi=0,lives=3,frame=0,spd=2.2;
let keys={};
let pillars=[],lamps=[],bullets=[],enemies=[],parts=[],shootCd=0;
const P={x:130,y:H/2,vy:0,w:62,h:24,g:0.32};
const STARS=Array.from({length:130},()=>({
  x:Math.random()*W,y:Math.random()*H*0.85,
  r:Math.random()*1.5+0.3,tw:Math.random()*Math.PI*2,sp:0.012+Math.random()*0.02
}));
const DUNES=Array.from({length:6},(_,i)=>({
  x:i*(W/5),w:W/4+Math.random()*60,h:28+Math.random()*22
}));
let moonT=0;

function drawBG(){
  const sky=ctx.createLinearGradient(0,0,0,H);
  sky.addColorStop(0,'#04010f');sky.addColorStop(0.65,'#0d0520');sky.addColorStop(1,'#180a05');
  ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
  moonT+=0.0004;
  ctx.save();ctx.translate(W-75,50);
  ctx.beginPath();ctx.arc(0,0,26,0,Math.PI*2);ctx.fillStyle='#fffbe0';ctx.fill();
  ctx.beginPath();ctx.arc(9+Math.sin(moonT)*3,0,22,0,Math.PI*2);ctx.fillStyle='#04010f';ctx.fill();
  ctx.restore();
  STARS.forEach(s=>{
    s.tw+=s.sp;const a=0.35+Math.sin(s.tw)*0.42;
    ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,Math.PI*2);
    ctx.fillStyle=`rgba(255,250,200,${a})`;ctx.fill();
  });
  ctx.fillStyle='#180a03';
  DUNES.forEach(d=>{
    d.x-=0.25;if(d.x<-d.w)d.x=W+d.w;
    ctx.beginPath();ctx.ellipse(d.x,H-8,d.w,d.h,0,Math.PI,0);ctx.fill();
  });
  ctx.fillStyle='#241005';ctx.fillRect(0,H-28,W,28);
}

function drawMinaret(p){
  function tow(x,w,y,h){
    ctx.fillStyle='#1e0e40';ctx.fillRect(x,y,w,h);
    ctx.fillStyle='#2d1860';ctx.fillRect(x+4,y,w-8,h);
    for(let i=0;i<4;i++){
      ctx.fillStyle='rgba(245,200,66,0.1)';
      ctx.fillRect(x+w*0.2,y+i*(h/4)+6,w*0.6,h/5);
    }
    ctx.fillStyle='#3a2080';ctx.fillRect(x-7,y+h-14,w+14,14);
    ctx.fillStyle='#2d1860';ctx.beginPath();
    ctx.moveTo(x-7,y+h-14);ctx.quadraticCurveTo(x+w/2,y+h-50,x+w+7,y+h-14);ctx.fill();
    ctx.fillStyle='rgba(245,200,66,0.8)';
    ctx.beginPath();ctx.moveTo(x+w/2-2,y-16);ctx.lineTo(x+w/2+2,y-16);
    ctx.lineTo(x+w/2+1,y);ctx.lineTo(x+w/2-1,y);ctx.fill();
    ctx.beginPath();ctx.arc(x+w/2,y-18,3.5,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='rgba(245,200,66,0.2)';
    ctx.fillRect(x-8,y+h-14,w+16,2);
  }
  tow(p.x,p.w,0,p.th);
  tow(p.x,p.w,p.by,H-28-p.by);
  ctx.fillStyle='rgba(245,200,66,0.2)';
  ctx.fillRect(p.x-8,p.th-10,p.w+16,10);
  ctx.fillRect(p.x-8,p.by,p.w+16,10);
}

function drawLamp(l){
  if(l.got)return;
  ctx.save();ctx.translate(l.x,l.y+Math.sin(frame*0.05+l.phase)*3);
  ctx.fillStyle='#c87020';ctx.beginPath();ctx.ellipse(0,5,11,8,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#e8943a';ctx.beginPath();ctx.ellipse(0,1,7,6,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#f5c842';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.moveTo(-4,-4);ctx.bezierCurveTo(-9,-16,-2,-20,0,-12);ctx.stroke();
  ctx.fillStyle='rgba(255,200,80,0.7)';ctx.beginPath();ctx.arc(0,4,4,0,Math.PI*2);ctx.fill();
  ctx.restore();
}

function drawBullet(b){
  ctx.beginPath();ctx.arc(b.x,b.y,4,0,Math.PI*2);
  ctx.fillStyle='#ff9030';ctx.fill();
  ctx.beginPath();ctx.arc(b.x-7,b.y,2.5,0,Math.PI*2);
  ctx.fillStyle='rgba(255,140,30,0.4)';ctx.fill();
}

function drawEnemy(e){
  if(e.hp<=0)return;
  ctx.save();ctx.translate(e.x,e.y+Math.sin(frame*0.07+e.phase)*4);
  ctx.fillStyle='#3a1070';ctx.beginPath();ctx.ellipse(0,2,17,20,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#5520a0';ctx.beginPath();ctx.ellipse(0,-8,11,10,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#e8943a';ctx.beginPath();ctx.ellipse(0,-20,5,7,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='rgba(255,80,30,0.9)';
  ctx.beginPath();ctx.arc(-6,0,4,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.arc(6,0,4,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#ff1a00';
  ctx.beginPath();ctx.arc(-6,0,2,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.arc(6,0,2,0,Math.PI*2);ctx.fill();
  ctx.restore();
}

function drawPlayer(){
  ctx.save();ctx.translate(P.x,P.y);
  const tilt=Math.min(Math.max(P.vy*2.5,-20),20);
  ctx.rotate(tilt*Math.PI/180);
  ctx.fillStyle='rgba(130,60,200,0.25)';
  ctx.beginPath();ctx.ellipse(0,P.h/2+3,P.w*0.55,6,0,0,Math.PI*2);ctx.fill();
  const cg=ctx.createLinearGradient(-P.w/2,0,P.w/2,0);
  cg.addColorStop(0,'#9a3818');cg.addColorStop(0.5,'#c04828');cg.addColorStop(1,'#9a3818');
  ctx.fillStyle=cg;
  if(ctx.roundRect)ctx.roundRect(-P.w/2,-P.h/2+4,P.w,P.h-4,4);
  else ctx.rect(-P.w/2,-P.h/2+4,P.w,P.h-4);
  ctx.fill();
  ctx.fillStyle='#f5c842';
  for(let i=0;i<7;i++){
    ctx.fillRect(-P.w/2+i*9+1,-P.h/2+4,5,4);
    ctx.fillRect(-P.w/2+i*9+1,P.h/2-5,5,4);
  }
  ctx.fillRect(-P.w/2,-P.h/2+4,4,P.h-8);ctx.fillRect(P.w/2-4,-P.h/2+4,4,P.h-8);
  ctx.fillStyle='#c8a060';
  ctx.beginPath();ctx.ellipse(-P.w/2+10,-P.h/2-2,5,9,0,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.ellipse(P.w/2-10,-P.h/2-2,5,9,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#f0b870';ctx.beginPath();ctx.arc(0,-P.h/2-18,9,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#7030b0';ctx.beginPath();ctx.ellipse(0,-P.h/2-27,10,5,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#f5c842';ctx.beginPath();ctx.arc(7,-P.h/2-27,3.5,0,Math.PI*2);ctx.fill();
  ctx.restore();
}

function drawParticles(){
  parts=parts.filter(p=>p.life>0);
  parts.forEach(p=>{
    ctx.globalAlpha=p.life;ctx.fillStyle=p.c;
    ctx.beginPath();ctx.arc(p.x,p.y,p.r*p.life,0,Math.PI*2);ctx.fill();
    p.x+=p.vx;p.y+=p.vy;p.vy+=0.06;p.life-=0.04;
  });
  ctx.globalAlpha=1;
}

function burst(x,y,cols){
  for(let i=0;i<14;i++) parts.push({
    x,y,vx:(Math.random()-.5)*5,vy:(Math.random()-1)*4,
    life:1,r:2+Math.random()*3,c:cols[Math.floor(Math.random()*cols.length)]
  });
}

function shoot(){
  if(shootCd>0)return;
  bullets.push({x:P.x+P.w/2+5,y:P.y,vx:9,done:false});
  shootCd=18;
  burst(P.x+P.w/2,P.y,['#ff9030','#f5c842','#ff6010']);
}

function collide(){
  const px=P.x-P.w/2+8,py=P.y-P.h/2+5,pw=P.w-16,ph=P.h-10;
  if(P.y-P.h/2<0){P.y=P.h/2;P.vy=1;}
  if(P.y+P.h/2>H-28){die();return;}
  pillars.forEach(p=>{
    if(px<p.x+p.w&&px+pw>p.x){
      if(py<p.th||py+ph>p.by){die();return;}
      if(!p.ok&&px>p.x+p.w/2){
        p.ok=true;score++;spd=2.2+score*0.06;
        document.getElementById('h-score').textContent=score;
      }
    }
  });
  lamps.forEach(l=>{
    if(l.got)return;
    const dx=l.x-P.x,dy=l.y-P.y;
    if(Math.sqrt(dx*dx+dy*dy)<28){
      l.got=true;score+=5;spd=2.2+score*0.04;
      document.getElementById('h-score').textContent=score;
      burst(l.x,l.y,['#e8943a','#f5c842','#ff6010','#fff']);
    }
  });
  bullets.forEach(b=>{
    enemies.forEach(e=>{
      if(e.hp<=0||b.done)return;
      const dx=b.x-e.x,dy=b.y-e.y;
      if(Math.sqrt(dx*dx+dy*dy)<22){
        e.hp=0;b.done=true;score+=3;
        document.getElementById('h-score').textContent=score;
        burst(e.x,e.y,['#7030b0','#c030c0','#f5c842','#ff4020']);
      }
    });
  });
  enemies.forEach(e=>{
    if(e.hp<=0)return;
    const dx=e.x-P.x,dy=e.y-P.y;
    if(Math.sqrt(dx*dx+dy*dy)<28){die();}
  });
}

function die(){
  burst(P.x,P.y,['#f5c842','#e8943a','#ff2020','#c8a060']);
  lives--;
  if(lives<=0){
    state='dead';
    if(score>hi){hi=score;document.getElementById('h-hi').textContent=hi;}
    const ov=document.getElementById('ui-overlay');
    ov.classList.remove('hidden');
    ov.querySelector('.ui-title').textContent='EVENTYRET ER OVER';
    ov.querySelector('.ui-arabic').textContent='✦ ألف ليلة وليلة ✦';
    let sc=ov.querySelector('.ui-score');
    if(!sc){sc=document.createElement('div');sc.className='ui-score';ov.insertBefore(sc,ov.querySelector('.ui-btn'));}
    fillStat(sc, ['Netter: ', {text: score}, ' \u00a0|\u00a0 Rekord: ', {text: hi}]);
    ov.querySelector('.ui-sub').textContent='';
    ov.querySelector('.ui-btn').textContent='✦ PRØV IGJEN ✦';
  } else {
    P.y=H/2;P.vy=0;
    document.getElementById('h-lives').textContent=('♦ '.repeat(lives)).trim();
  }
}

function startGame(){
  pillars=[];lamps=[];bullets=[];enemies=[];parts=[];
  score=0;lives=3;spd=2.2;frame=0;shootCd=0;
  P.y=H/2;P.vy=0;
  document.getElementById('h-score').textContent='0';
  document.getElementById('h-lives').textContent='♦ ♦ ♦';
  document.getElementById('ui-overlay').classList.add('hidden');
  state='playing';
}

function loop(){
  ctx.clearRect(0,0,W,H);
  drawBG();
  if(state==='playing'){
    frame++;
    if(shootCd>0)shootCd--;
    P.vy+=P.g;P.y+=P.vy;
    if(keys['ArrowLeft']||keys['a'])P.x=Math.max(40,P.x-3.5);
    if(keys['ArrowRight']||keys['d'])P.x=Math.min(W-60,P.x+3.5);
    const pi=Math.max(26,72-(score*1.1|0));
    if(frame%pi===0)pillars.push((()=>{
      const gap=148,mh=40,mxh=H-gap-mh-55;
      const h=mh+Math.random()*(mxh-mh);
      return{x:W+20,th:h,by:h+gap,w:50,ok:false};
    })());
    if(frame%110===55)lamps.push({x:W+10,y:55+Math.random()*(H-110),got:false,phase:Math.random()*Math.PI*2});
    if(frame%190===95&&score>2)enemies.push({x:W+30,y:55+Math.random()*(H-110),vy:(Math.random()-.5)*1.4,phase:Math.random()*Math.PI*2,hp:1});
    pillars=pillars.filter(p=>p.x>-80);pillars.forEach(p=>p.x-=spd);
    lamps=lamps.filter(l=>l.x>-30);lamps.forEach(l=>l.x-=spd);
    bullets=bullets.filter(b=>!b.done&&b.x<W+20);bullets.forEach(b=>b.x+=b.vx);
    enemies=enemies.filter(e=>e.hp>0&&e.x>-50);
    enemies.forEach(e=>{e.x-=spd*0.65;e.y+=e.vy;if(e.y<40||e.y>H-60)e.vy*=-1;});
    collide();
  }
  pillars.forEach(drawMinaret);
  lamps.forEach(drawLamp);
  enemies.forEach(drawEnemy);
  bullets.forEach(drawBullet);
  drawParticles();
  drawPlayer();
  requestAnimationFrame(loop);
}

canvas.addEventListener('click',()=>{if(state==='playing'){P.vy=-7;shoot();}});
document.addEventListener('keydown',e=>{
  keys[e.code]=true;keys[e.key]=true;
  if(e.code==='Space'){e.preventDefault();if(state==='playing'){P.vy=-7;shoot();}}
});
document.addEventListener('keyup',e=>{keys[e.code]=false;keys[e.key]=false;});
document.getElementById('startBtn').addEventListener('click', startGame);
loop();
