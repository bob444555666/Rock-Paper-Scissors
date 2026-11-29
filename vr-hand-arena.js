(() => {
const gameFrame=document.getElementById('game-bridge');\nconst joinVr=document.getElementById('join-vr-room'), computerVr=document.getElementById('vr-computer'), roomVr=document.getElementById('vr-room');\njoinVr.addEventListener('click',()=>{try{const w=gameFrame.contentWindow;w.document.querySelector('#room-code').value=roomVr.value.trim().toUpperCase();w.joinGame();roundStatus.textContent='Connecting to online room…'}catch(e){roundStatus.textContent='Game is still loading — try again in a moment.'}});\ncomputerVr.addEventListener('click',()=>{try{gameFrame.contentWindow.setMode('computer');roundStatus.textContent='Computer match selected'}catch(e){roundStatus.textContent='Game is still loading — try again in a moment.'}});\nconst video=document.getElementById('hand-video'), canvas=document.getElementById('hand-canvas'), ctx=canvas.getContext('2d');
const statusEl=document.getElementById('status'), countEl=document.getElementById('count'), gestureEl=document.getElementById('gesture'), detailEl=document.getElementById('detail'), startBtn=document.getElementById('start-camera'), roundBtn=document.getElementById('start-round'), stopBtn=document.getElementById('stop-camera'), roundStatus=document.getElementById('round-status');
let stream=null, tracker=null, camera=null, latest=null, running=false, busy=false, lastY=null, pumps=0, lastPump=0;
const tips=[8,12,16,20], pips=[6,10,14,18];
function size(){const r=canvas.getBoundingClientRect();canvas.width=Math.max(1,Math.round(r.width*devicePixelRatio));canvas.height=Math.max(1,Math.round(r.height*devicePixelRatio));}
new ResizeObserver(size).observe(canvas);size();
function classify(lm){
 const extended=tips.map((t,i)=>lm[t].y < lm[pips[i]].y-.025);
 const thumb= Math.hypot(lm[4].x-lm[2].x,lm[4].y-lm[2].y) > .095;
 const n=extended.filter(Boolean).length;
 if(n>=4 && thumb) return 'paper';
 if(extended[0] && extended[1] && !extended[2] && !extended[3]) return 'scissors';
 if(n<=1 && !thumb) return 'rock';
 return 'hold steady';
}
function draw(lm){
 const w=canvas.width,h=canvas.height;ctx.clearRect(0,0,w,h);if(!lm)return;
 const links=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[0,17]];
 ctx.lineWidth=Math.max(3,w/260);ctx.strokeStyle='#58f2ff';ctx.shadowColor='#00d9ff';ctx.shadowBlur=16;
 for(const line of links){ctx.beginPath();line.forEach((id,i)=>{const p=lm[id];const x=(1-p.x)*w,y=p.y*h;i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.stroke()}
 ctx.shadowBlur=0;for(const p of lm){ctx.beginPath();ctx.arc((1-p.x)*w,p.y*h,Math.max(3,w/170),0,Math.PI*2);ctx.fillStyle='#eaffff';ctx.fill()}
}
function onResults(results){
 const hand=results.multiHandLandmarks?.[0]||null;latest=hand;draw(hand);
 if(hand){statusEl.textContent='HAND LOCKED • TRACKING LIVE';roundBtn.disabled=false;const y=hand[0].y;
  if(lastY!==null && Math.abs(y-lastY)>.045 && performance.now()-lastPump>180){pumps++;lastPump=performance.now()}
  lastY=y;detailEl.textContent='Hand movement detected • '+classify(hand).toUpperCase();
 }else{statusEl.textContent='SHOW ONE HAND TO THE CAMERA';roundBtn.disabled=true;lastY=null;detailEl.textContent='Move into the camera view';}
}
async function start(){
 try{
  statusEl.textContent='Requesting camera permission…';
  stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:1280},height:{ideal:720}}});
  video.srcObject=stream;await video.play();
  if(!window.Hands)throw new Error('Hand tracking model did not load. Check your internet connection and reload.');
  tracker=new Hands({locateFile:f=>'https://cdn.jsdelivr.net/npm/@mediapipe/hands/'+f});
  tracker.setOptions({maxNumHands:1,modelComplexity:1,minDetectionConfidence:.65,minTrackingConfidence:.6});
  tracker.onResults(onResults);
  running=true;
  const tick=async()=>{if(!running)return;if(video.readyState>=2)await tracker.send({image:video});if(running)requestAnimationFrame(tick)};
  tick();startBtn.disabled=true;statusEl.textContent='Camera ready — show your hand';roundStatus.textContent='Hand tracking active';
 }catch(e){statusEl.textContent=e.message||'Could not start hand tracking';roundStatus.textContent='Allow camera access and try again';}
}
function wait(ms){return new Promise(r=>setTimeout(r,ms))}
async function play(move){
 try{const w=gameFrame.contentWindow;if(typeof w.makeMove==='function'){w.makeMove(move);return}}catch(e){}
 // Main game script exposes makeMove as a global function on the home page.
 roundStatus.textContent='Open the main game page to submit this move.';
}
async function round(){
 if(busy||!latest)return;busy=true;roundBtn.disabled=true;pumps=0;lastY=null;
 gestureEl.textContent='GET READY';detailEl.textContent='Pump your hand up and down!';
 for(let n=3;n>0;n--){countEl.textContent=n;await wait(850)}
 countEl.textContent='SHOW!';gestureEl.textContent='✊  ✋  ✌️';await wait(350);
 const move=latest?classify(latest):'hold steady';
 const pretty={rock:'✊ ROCK',paper:'✋ PAPER',scissors:'✌️ SCISSORS'};
 if(pretty[move]){gestureEl.textContent=pretty[move];detailEl.textContent=pumps>=2?'Great timing — move locked in!':'Move detected — try pumping along with the countdown next round.';roundStatus.textContent='You played '+move.toUpperCase();await play(move)}
 else{gestureEl.textContent='TRY AGAIN';detailEl.textContent='Make a clear fist, open palm, or scissors sign.';roundStatus.textContent='Could not read a clear move'}
 await wait(1100);countEl.textContent='—';gestureEl.textContent='SHOW YOUR HAND';roundBtn.disabled=!latest;busy=false;
}
function stop(){running=false;if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;tracker?.close();tracker=null;ctx.clearRect(0,0,canvas.width,canvas.height);startBtn.disabled=false;roundBtn.disabled=true;statusEl.textContent='Camera stopped';roundStatus.textContent='Tracking paused'}
startBtn.addEventListener('click',start);roundBtn.addEventListener('click',round);stopBtn.addEventListener('click',stop);
})();