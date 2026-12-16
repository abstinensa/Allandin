const SYMBOLS=['🕌','🪔','🌙','⭐','🗝️','🧞','🐪','🏺'];
const board=document.getElementById('board');
let deck=[],flipped=[],moves=0,pairs=0,lock=false,t0=0,tId=null;

function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}

function tick(){
  const s=Math.floor((Date.now()-t0)/1000);
  document.getElementById('h-time').textContent=s+'s';
}

function start(){
  board.replaceChildren();
  document.getElementById('overlay').classList.remove('show');
  deck=shuffle([...SYMBOLS,...SYMBOLS]);
  flipped=[];moves=0;pairs=0;lock=false;
  document.getElementById('h-moves').textContent='0';
  document.getElementById('h-pairs').textContent='0 / 8';
  t0=Date.now();
  if(tId)clearInterval(tId);
  tId=setInterval(tick,500);
  document.getElementById('h-time').textContent='0s';
  deck.forEach((sym,i)=>{
    const c=document.createElement('div');
    c.className='card';c.dataset.sym=sym;c.dataset.i=i;
    const back=document.createElement('div');
    back.className='face back-face';
    back.textContent='✦';
    const front=document.createElement('div');
    front.className='face front-face';
    front.textContent=sym;
    c.replaceChildren(back, front);
    c.addEventListener('click',()=>flip(c));
    board.appendChild(c);
  });
}

function flip(c){
  if(lock||c.classList.contains('flip')||c.classList.contains('match'))return;
  c.classList.add('flip');
  flipped.push(c);
  if(flipped.length===2){
    moves++;
    document.getElementById('h-moves').textContent=moves;
    lock=true;
    const [a,b]=flipped;
    if(a.dataset.sym===b.dataset.sym){
      setTimeout(()=>{
        a.classList.add('match','lock');b.classList.add('match','lock');
        flipped=[];lock=false;pairs++;
        document.getElementById('h-pairs').textContent=pairs+' / 8';
        if(pairs===8)win();
      },360);
    } else {
      setTimeout(()=>{
        a.classList.remove('flip');b.classList.remove('flip');
        flipped=[];lock=false;
      },820);
    }
  }
}

function win(){
  clearInterval(tId);
  const s=Math.floor((Date.now()-t0)/1000);
  fillStat(document.getElementById('ov-stats'), ['Vendinger: ', {text: moves}, ' \u00a0·\u00a0 Tid: ', {text: s + 's'}]);
  document.getElementById('overlay').classList.add('show');
}

document.getElementById('againBtn').addEventListener('click', start);
start();
