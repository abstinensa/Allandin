const cv=document.getElementById('gc'),ctx=cv.getContext('2d');
const W=cv.width,H=cv.height;
let state='menu',score=0,combo=1,time=45,frame=0;
const slots=[];
const ROWS=3,COLS=5;
const padX=60,padY=40,sw=(W-padX*2)/COLS,sh=(H-padY*2)/ROWS;
for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
  slots.push({x:padX+sw*(c+0.5),y:padY+sh*(r+0.7),occ:null});
}
let djinns=[],parts=[],timerId=null,spawnId=null,lastHitT=0;
let stars=[];
for(let i=0;i<90;i++)stars.push({x:Math.random()*W,y:Math.random()*H,r:Math.random()*1.3+0.3,t:Math.random()*6,s:0.01+Math.random()*0.02});

function drawBG(){
  const g=ctx.createLinearGradient(0,0,0,H);
  g.addColorStop(0,'#04010f');g.addColorStop(0.7,'#120525');g.addColorStop(1,'#1a0530');
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  stars.forEach(s=>{
    s.t+=s.s;const a=0.3+Math.sin(s.t)*0.5;
    ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,Math.PI*2);
    ctx.fillStyle=`rgba(255,250,200,${a})`;ctx.fill();
  });
}

function drawLamp(s){
  ctx.save();ctx.translate(s.x,s.y+18);
  ctx.fillStyle='rgba(0,0,0,0.35)';
  ctx.beginPath();ctx.ellipse(0,10,26,6,0,0,Math.PI*2);ctx.fill();
  // base shine
  const lg=ctx.createRadialGradient(0,0,2,0,0,30);
  lg.addColorStop(0,'#f5c842');lg.addColorStop(0.5,'#c87020');lg.addColorStop(1,'#5a2010');
  ctx.fillStyle=lg;
  ctx.beginPath();ctx.ellipse(0,3,22,13,0,0,Math.PI*2);ctx.fill();
  // spout
  ctx.fillStyle='#c87020';
  ctx.beginPath();
  ctx.moveTo(18,-1);ctx.lineTo(34,-6);ctx.lineTo(34,2);ctx.lineTo(20,5);
  ctx.closePath();ctx.fill();
  // handle
  ctx.strokeStyle='#c87020';ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(-18,-2);ctx.bezierCurveTo(-28,-14,-14,-18,-12,-4);ctx.stroke();
  // gold rim
  ctx.strokeStyle='#f5c842';ctx.lineWidth=1;
  ctx.beginPath();ctx.ellipse(0,-4,18,4,0,0,Math.PI*2);ctx.stroke();
  ctx.restore();
}

function drawDjinn(d){
  const s=d.life<0.3?d.life/0.3:1;
  const y=d.y - (1 - Math.min(1,d.grow*0.06))*40;
  ctx.save();ctx.translate(d.x,y);
  ctx.scale(s,s);
  if(d.type==='demon'){
    // red demon
    ctx.fillStyle='rgba(150,10,10,0.6)';
    ctx.beginPath();ctx.ellipse(0,-14,20,32,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#8a1010';
    ctx.beginPath();ctx.arc(0,-26,15,0,Math.PI*2);ctx.fill();
    // horns
    ctx.fillStyle='#1a0505';
    ctx.beginPath();ctx.moveTo(-10,-36);ctx.lineTo(-15,-48);ctx.lineTo(-6,-38);ctx.fill();
    ctx.beginPath();ctx.moveTo(10,-36);ctx.lineTo(15,-48);ctx.lineTo(6,-38);ctx.fill();
    // eyes
    ctx.fillStyle='#ffd020';
    ctx.beginPath();ctx.arc(-5,-26,2.5,0,Math.PI*2);ctx.fill();
    ctx.beginPath();ctx.arc(5,-26,2.5,0,Math.PI*2);ctx.fill();
    // fangs
    ctx.fillStyle='#fff';
    ctx.beginPath();ctx.moveTo(-3,-20);ctx.lineTo(-1,-15);ctx.lineTo(1,-20);ctx.fill();
    ctx.beginPath();ctx.moveTo(3,-20);ctx.lineTo(5,-15);ctx.lineTo(7,-20);ctx.fill();
  } else {
    const col=d.type==='gold'?'#f5c842':'#6a30c0';
    const lit=d.type==='gold'?'#fff0a0':'#a070e8';
    ctx.fillStyle=`rgba(100,50,200,0.3)`;
    ctx.beginPath();ctx.ellipse(0,-14,22,32,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=col;
    ctx.beginPath();ctx.ellipse(0,-14,18,28,0,0,Math.PI*2);ctx.fill();
    // head
    ctx.fillStyle=lit;
    ctx.beginPath();ctx.arc(0,-28,12,0,Math.PI*2);ctx.fill();
    // turban
    ctx.fillStyle=d.type==='gold'?'#c87020':'#3a1070';
    ctx.beginPath();ctx.ellipse(0,-36,13,7,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#f5c842';
    ctx.beginPath();ctx.arc(5,-37,2.5,0,Math.PI*2);ctx.fill();
    // eyes
    ctx.fillStyle='#04010f';
    ctx.beginPath();ctx.arc(-4,-28,1.5,0,Math.PI*2);ctx.fill();
    ctx.beginPath();ctx.arc(4,-28,1.5,0,Math.PI*2);ctx.fill();
    // smile
    ctx.strokeStyle='#04010f';ctx.lineWidth=1.2;
    ctx.beginPath();ctx.arc(0,-24,3,0.2,Math.PI-0.2);ctx.stroke();
  }
  ctx.restore();
}

function spawn(){
  if(state!=='play')return;
  const free=slots.filter(s=>!s.occ);
  if(!free.length)return;
  const s=free[Math.floor(Math.random()*free.length)];
  const r=Math.random();
  let type='normal';
  if(r<0.18)type='demon';
  else if(r<0.28)type='gold';
  const d={x:s.x,y:s.y,slot:s,type,life:1,grow:0,clicked:false,ttl:(type==='gold'?55:type==='demon'?110:90)+Math.random()*40};
  s.occ=d;djinns.push(d);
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
    p.x+=p.vx;p.y+=p.vy;p.vy+=0.08;p.life-=0.035;
  });
  ctx.globalAlpha=1;
}

function hitTest(mx,my){
  for(const d of djinns){
    if(d.clicked)continue;
    const dx=mx-d.x,dy=my-(d.y-24);
    if(dx*dx+dy*dy<520){return d;}
  }
  return null;
}

cv.addEventListener('click',e=>{
  if(state!=='play')return;
  const r=cv.getBoundingClientRect();
  const mx=(e.clientX-r.left)*(W/r.width),my=(e.clientY-r.top)*(H/r.height);
  const d=hitTest(mx,my);
  if(!d)return;
  d.clicked=true;
  if(d.type==='demon'){
    score=Math.max(0,score-5);combo=1;
    burst(d.x,d.y-20,['#ff3020','#8a1010','#f5c842']);
  } else {
    const now=performance.now();
    if(now-lastHitT<700)combo=Math.min(9,combo+1);else combo=1;
    lastHitT=now;
    const base=d.type==='gold'?3:1;
    score+=base*combo;
    burst(d.x,d.y-20,d.type==='gold'?['#f5c842','#fff','#ff9030']:['#6a30c0','#a070e8','#f5c842']);
  }
  document.getElementById('h-score').textContent=score;
  document.getElementById('h-combo').textContent='×'+combo;
  setTimeout(()=>{if(d.slot.occ===d)d.slot.occ=null;djinns=djinns.filter(x=>x!==d);},20);
});

function begin(){
  state='play';score=0;combo=1;time=45;frame=0;
  djinns=[];parts=[];slots.forEach(s=>s.occ=null);
  document.getElementById('h-score').textContent='0';
  document.getElementById('h-combo').textContent='×1';
  document.getElementById('h-time').textContent='45';
  document.getElementById('overlay').classList.add('hide');
  if(timerId)clearInterval(timerId);
  if(spawnId)clearInterval(spawnId);
  timerId=setInterval(()=>{
    time--;document.getElementById('h-time').textContent=time;
    if(time<=0)end();
  },1000);
  spawnId=setInterval(spawn,520);
}

function end(){
  state='over';
  clearInterval(timerId);clearInterval(spawnId);
  const ov=document.getElementById('overlay');
  ov.classList.remove('hide');
  ov.querySelector('.t-title').textContent='NATTEN ER OVER';
  const subs=ov.querySelectorAll('.t-sub');
  fillStat(subs[0], ['Ønsker oppfylt: ', {text: score, color: '#f5c842'}]);
  if(subs[1])subs[1].textContent='';
  ov.querySelector('.btn').textContent='✦ GNI IGJEN ✦';
}

function loop(){
  ctx.clearRect(0,0,W,H);
  drawBG();
  slots.forEach(drawLamp);
  if(state==='play'){
    frame++;
    djinns.forEach(d=>{
      d.grow=Math.min(20,d.grow+1);
      d.ttl--;
      if(d.ttl<=0){d.life-=0.04;if(d.life<=0){if(d.slot.occ===d)d.slot.occ=null;}}
    });
    djinns=djinns.filter(d=>d.life>0);
  }
  djinns.forEach(drawDjinn);
  drawParts();
  requestAnimationFrame(loop);
}
document.getElementById('beginBtn').addEventListener('click', begin);
loop();
