(() => {
'use strict';
const API='https://rps-server.heyboernathan.workers.dev';
const $=id=>document.getElementById(id);
let token=localStorage.getItem('token')||'',gateToken='',role='',panel={},liveRefresh=null;
const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labelRole=r=>({'staff':'Staff','manager':'Manager','co-owner':'Co-owner','owner':'Owner'}[r]||'');
const say=(el,msg,bad=false)=>{el.textContent=msg||'';el.className='msg'+(bad?' error':'');};
async function post(path,body={}) {
 const res=await fetch(API+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,token,gate:gateToken}),cache:'no-store'});
 const data=await res.json().catch(()=>({error:'Unreadable server response.'}));
 if(!res.ok)throw new Error(data.error||'Request failed.');
 return data;
}
async function login(){
 const id=$('login-id').value.trim(),password=$('login-password').value;
 if(!password){say($('login-msg'),'Enter your account password.',true);return;}
 $('login-go').disabled=true;say($('login-msg'),'Verifying password…');
 try{
  token=localStorage.getItem('token')||token;
  if(!token){
   if(!id)throw new Error('Enter your username/email and password.');
   const auth=await fetch(API+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,password})});
   const signed=await auth.json();if(!auth.ok)throw new Error(signed.error||'Sign in failed.');
   token=signed.token;localStorage.setItem('token',token);
  }
  const res=await fetch(API+'/staff/reauth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,password}),cache:'no-store'});
  const data=await res.json();if(!res.ok)throw new Error(data.error||'Password verification failed.');
  gateToken=data.gate;$('login-password').value='';await boot();
 }catch(e){say($('login-msg'),e.message,true);}
 finally{$('login-go').disabled=false;}
}
async function boot(){
 token=localStorage.getItem('token')||token;
 $('app').classList.add('hidden');
 if(!token){$('login-card').classList.remove('hidden');say($('login-msg'),'Enter your RPS username and password to sign in, then verify your password for Owner Control.');return;}
 try{
  const me=await post('/staff/me');role=me.role||'';
  if(!['owner','co-owner'].includes(role))throw new Error('This account is not an owner or co-owner. Access denied.');
  $('login-id').value=me.username||'';
  if(!gateToken){$('login-card').classList.remove('hidden');say($('login-msg'),'Enter your password each time you open Owner Control.');return;}
  panel=await post('/staff/panel');
  $('login-card').classList.add('hidden');$('app').classList.remove('hidden');
  $('role-pill').textContent=labelRole(role);$('role-pill').classList.remove('hidden');
  $('role-name').textContent=labelRole(role);$('welcome').textContent='Welcome, '+(me.username||'administrator');
  buildTabs();render();
 }catch(e){gateToken='';$('login-card').classList.remove('hidden');$('app').classList.add('hidden');say($('login-msg'),e.message,true);}
}
let tab='overview';
function buildTabs(){
 const items=[['overview','Dashboard'],['live','Live People']];
 if(role==='owner')items.push(['analytics','Analytics']);
 items.push(['accounts','Players & Accounts'],['appearance','Appearance']);
 if(role==='owner')items.push(['discord','Discord Button']);
 if(role==='owner')items.push(['interviews','Interviews']);
 items.push(['employees','Employees'],['server','Server'],['challenges','Challenges'],['tournaments','Tournaments'],['plans','Plans'],['developers','Developer Lab']);
 if(role==='owner')items.push(['site','Site Availability'],['verification','Verification Override'],['firewall','Firewall']);
 $('tabs').innerHTML='<div class="nav-section-label">CORE</div>'+items.slice(0,3).map(([id,name])=>'<button data-tab="'+id+'" class="'+(tab===id?'active':'')+'">'+name+'</button>').join('')+'<div class="nav-section-label nav-system-label">SYSTEM</div>'+items.slice(3).map(([id,name])=>'<button data-tab="'+id+'" class="'+(tab===id?'active':'')+'">'+name+'</button>').join('');
 $('tabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;buildTabs();render();});
}
async function reload(){panel=await post('/staff/panel');buildTabs();render();}
async function analytics(){
 const root=$('workspace');
 root.innerHTML='<article class="card"><div class="section-title"><div><div class="eyebrow">Owner-only telemetry</div><h2>Website Analytics</h2><p class="muted">Aggregated website, account, game and server activity. Refreshes every second while this tab is open.</p></div><span id="analytics-live" class="tag">CONNECTING</span></div><div class="grid" id="analytics-metrics" style="grid-template-columns:repeat(auto-fit,minmax(155px,1fr))"></div><div class="grid"><article class="card"><h3>Traffic & activity</h3><div id="analytics-traffic" class="table-list">Loading…</div></article><article class="card"><h3>Game activity</h3><div id="analytics-games" class="table-list">Loading…</div></article></div><div class="grid"><article class="card"><h3>Popular routes</h3><div id="analytics-routes" class="table-list">Loading…</div></article><article class="card"><h3>Recent server events</h3><div id="analytics-recent" class="table-list">Loading…</div></article></div><p id="analytics-error" class="msg" role="status"></p></article>';
 const metric=(label,value,note='')=>'<article class="card"><div class="eyebrow">'+esc(label)+'</div><div style="font-size:32px;font-weight:900;line-height:1.2">'+esc(value)+'</div><small>'+esc(note)+'</small></article>';
 const refresh=async()=>{
  try{
   const d=await post('/staff/analytics');
   const s=d.summary||{};
   $('analytics-metrics').innerHTML=[
    metric('People online now',s.onlineNow??'—','Live presence'),
    metric('Total accounts',s.accounts??'—','Registered game accounts'),
    metric('Requests recorded',s.totalRequests??'—','All-time server requests'),
    metric('Requests · 24 hours',s.requests24h??'—','Last 24 hours'),
    metric('Requests · 7 days',s.requests7d??'—','Last 7 days'),
    metric('Unique signed-in accounts',s.uniqueAccounts??'—','Accounts represented in event logs'),
    metric('Games recorded',s.gamesPlayed??'—','Recorded game events'),
    metric('Active subscriptions',s.subscriptions??'—','Current plan records')
   ].join('');
   $('analytics-traffic').innerHTML='<div class="employee-row"><strong>Requests · last hour</strong><span>'+esc(s.requests1h??0)+'</span></div><div class="employee-row"><strong>Successful responses</strong><span>'+esc(s.successRequests??0)+'</span></div><div class="employee-row"><strong>4xx / 5xx responses</strong><span>'+esc((s.clientErrors??0)+' / '+(s.serverErrors??0))+'</span></div><div class="employee-row"><strong>Last recorded request</strong><small>'+esc(s.lastSeen?new Date(s.lastSeen).toLocaleString():'No data')+'</small></div>';
   const games=d.games||[];
   $('analytics-games').innerHTML=games.length?games.map(g=>'<div class="employee-row"><div><strong>'+esc(g.game_mode||'Game')+' · '+esc(g.event_type||'event')+'</strong><small>'+esc(g.result||'No result')+'</small></div><strong>'+esc(g.total)+'</strong></div>').join(''):'No game events have been recorded yet.';
   $('analytics-routes').innerHTML=(d.routes||[]).length?d.routes.map(r=>'<div class="employee-row"><div><strong>'+esc(r.route||'/')+'</strong><small>'+esc(r.last_seen||'')+'</small></div><strong>'+esc(r.total)+'</strong></div>').join(''):'No route data.';
   $('analytics-recent').innerHTML=(d.recent||[]).length?d.recent.map(e=>'<div class="employee-row"><div><strong>'+esc(e.event_type)+' · '+esc(e.route||'')+'</strong><small>'+esc(e.occurred_at)+' · HTTP '+esc(e.status_code??'—')+'</small></div></div>').join(''):'No recent events.';
   $('analytics-live').textContent='● LIVE · '+new Date().toLocaleTimeString();$('analytics-live').style.color='var(--green)';say($('analytics-error'),'');
  }catch(e){$('analytics-live').textContent='UNAVAILABLE';$('analytics-live').style.color='var(--red)';say($('analytics-error'),'Analytics could not load: '+e.message,true);}
 };
 await refresh();liveRefresh=setInterval(refresh,1000);
}
async function livePeople(){
 const root=$('workspace');
 root.innerHTML='<article class="card"><div class="section-title"><div><div class="eyebrow">Real-time multiplayer presence</div><h2>Live People</h2><p class="muted">Players currently connected to a multiplayer room. This list refreshes automatically.</p></div><button id="live-refresh" class="secondary">Refresh now</button></div><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr))"><article class="card"><div class="eyebrow">Online now</div><div id="live-count" style="font-size:42px;font-weight:900;line-height:1.2">—</div><p class="muted">Active multiplayer connections</p></article><article class="card"><div class="eyebrow">Last updated</div><div id="live-updated" style="font-size:18px;font-weight:800">—</div><p class="muted">Automatic refresh every 10 seconds</p></article></div><div class="section-title"><h3>Connected players</h3><span id="live-indicator" class="tag">CONNECTING</span></div><div id="live-list" class="table-list">Loading live players…</div><p id="live-error" class="msg" role="status"></p></article>';
 const refresh=async()=>{
  const button=$('live-refresh');if(button)button.disabled=true;
  try{
   const data=await post('/staff/online-people');
   const people=Array.isArray(data.people)?data.people:[];
   $('live-count').textContent=String(people.length);
   $('live-updated').textContent=new Date().toLocaleTimeString();
   $('live-indicator').textContent='● LIVE';$('live-indicator').style.color='var(--green)';
   $('live-list').innerHTML=people.length?people.map(p=>'<div class="employee-row"><div><strong>🟢 '+esc(p.username||'Player')+'</strong><small>Connected since '+esc(new Date(p.connectedAt).toLocaleTimeString())+'</small></div><span class="tag">IN GAME</span></div>').join(''):'<div class="notice">No players are currently connected to multiplayer rooms.</div>';
   say($('live-error'),'');
  }catch(e){$('live-indicator').textContent='● UNAVAILABLE';$('live-indicator').style.color='var(--red)';say($('live-error'),'Could not load live player data: '+e.message,true);}
  finally{if(button)button.disabled=false;}
 };
 $('live-refresh').onclick=refresh;
 await refresh();
 liveRefresh=setInterval(refresh,10000);
}
function applyNavTheme(bg,text){
 document.documentElement.style.setProperty('--oc-nav-bg',bg);
 document.documentElement.style.setProperty('--oc-nav-text',text);
 try{localStorage.setItem('owner-control-nav-theme',JSON.stringify({bg,text}));}catch(e){}
}
function appearance(){
 const saved=(()=>{try{return JSON.parse(localStorage.getItem('owner-control-nav-theme')||'{}')}catch(e){return {}}})();
 const bg=saved.bg||'#101a30',fg=saved.text||'#c7d5ec';
 $('workspace').innerHTML='<article class="card"><div class="eyebrow">Personalise your command centre</div><h2>Appearance & Navigation</h2><p class="muted">Tune the navigation bar to match your style. These settings are saved in this browser and do not change the public game.</p><div class="oc-preview-nav" id="nav-preview"><strong>◆ OWNER CONTROL</strong><span>Overview</span><span>Live People</span><span>Plans</span></div><div class="oc-color-row"><div><strong>Navigation background</strong><p class="muted">Choose the colour behind the navigation items.</p></div><input id="nav-bg-color" type="color" value="'+esc(bg)+'" aria-label="Navigation background colour"></div><div class="oc-color-row"><div><strong>Navigation text</strong><p class="muted">Choose the text colour for navigation items.</p></div><input id="nav-text-color" type="color" value="'+esc(fg)+'" aria-label="Navigation text colour"></div><div class="actions" style="margin-top:16px"><button id="nav-reset" class="secondary">Reset default colours</button></div><p id="appearance-result" class="msg" role="status">Changes preview instantly and save automatically.</p></article>';
 const update=()=>{const b=$('nav-bg-color').value,t=$('nav-text-color').value;applyNavTheme(b,t);$('nav-preview').style.background=b;$('nav-preview').style.color=t;say($('appearance-result'),'Navigation colours saved on this browser.');};
 $('nav-bg-color').oninput=update;$('nav-text-color').oninput=update;
 $('nav-reset').onclick=()=>{$('nav-bg-color').value='#101a30';$('nav-text-color').value='#c7d5ec';update();};
 $('nav-preview').style.background=bg;$('nav-preview').style.color=fg;
}
async function discordButtonSettings(){
 const root=$('workspace');
 root.innerHTML='<article class="card"><div class="section-title"><div><div class="eyebrow">Public website control</div><h2>Join Discord Button</h2></div><span class="tag">OWNER ONLY</span></div><div id="discord-button-status" class="notice">Loading Discord button settings…</div><label for="discord-invite-url">Discord invite link</label><input id="discord-invite-url" type="url" inputmode="url" value="https://discord.com/channels/1574652420146069534/1574652421689581570" placeholder="https://discord.com/channels/server-id/channel-id"><p class="muted">Use your Discord server invite or a direct channel link beginning with discord.com/channels/. The button is hidden until you enable it.</p><div class="actions"><button id="discord-button-toggle" class="secondary" disabled>Loading…</button><button id="discord-button-save" class="good" disabled>Save invite link</button></div><p id="discord-button-result" class="msg" role="status"></p></article>';
 const status=$('discord-button-status'),toggle=$('discord-button-toggle'),save=$('discord-button-save'),input=$('discord-invite-url'),result=$('discord-button-result');
 let enabled=false,inviteUrl='';
 const paint=()=>{input.value=inviteUrl;status.innerHTML=enabled?'<strong class="success">● BUTTON VISIBLE</strong><br><span class="muted">Visitors can see the Join Discord button.</span>':'<strong>● BUTTON HIDDEN</strong><br><span class="muted">The Join Discord button is hidden from visitors.</span>';toggle.textContent=enabled?'Turn Button OFF':'Turn Button ON';toggle.className=enabled?'danger':'good';toggle.disabled=false;save.disabled=false;};
 try{const data=await post('/staff/discord-button',{action:'get'});enabled=data.enabled===true;inviteUrl=data.inviteUrl||'https://discord.com/channels/1574652420146069534/1574652421689581570';paint();}
 catch(e){status.textContent='Could not load Discord settings: '+e.message;status.className='notice error';return;}
 save.onclick=async()=>{inviteUrl=input.value.trim();try{const data=await post('/staff/discord-button',{action:'set',enabled,inviteUrl});enabled=data.enabled===true;inviteUrl=data.inviteUrl||'';paint();say(result,'Discord invite link saved on the server.');}catch(e){say(result,e.message,true);}};
 toggle.onclick=async()=>{const next=!enabled,nextUrl=input.value.trim()||inviteUrl;if(next&&!nextUrl){say(result,'Add your Discord invite link before turning the button on.',true);return;}toggle.disabled=true;save.disabled=true;try{const data=await post('/staff/discord-button',{action:'set',enabled:next,inviteUrl:nextUrl});enabled=data.enabled===true;inviteUrl=data.inviteUrl||'';paint();say(result,enabled?'Join Discord is now visible to visitors.':'Join Discord is now hidden from visitors.');}catch(e){say(result,e.message,true);toggle.disabled=false;save.disabled=false;}};
}
async function verificationOverride(){
 const root=$('workspace');
 root.innerHTML='<article class="card"><div class="section-title"><div><div class="eyebrow">Owner-only security action</div><h2>Email verification override</h2></div><span class="tag">OWNER ONLY</span></div><div class="notice">This does not disable verification for the public. It verifies one active pending signup after the Owner signs in, reauthenticates, and enters the private BY_PASS_KEY.</div><label for="verify-email">Pending signup email</label><input id="verify-email" type="email" autocomplete="off" placeholder="player@example.com"><label for="verify-key">BY_PASS_KEY</label><input id="verify-key" type="password" autocomplete="off" placeholder="Enter the Cloudflare secret"><button id="verify-submit" class="good">Verify this pending signup</button><p class="muted">The pending signup must still be active and not expired. Every successful override is recorded in the server security audit log. Never share this key or put it in website code.</p><p id="verify-result" class="msg" role="status"></p></article>';
 $('verify-submit').onclick=async()=>{
  const email=$('verify-email').value.trim(),key=$('verify-key').value;
  if(!email||!key){say($('verify-result'),'Enter both the pending signup email and BY_PASS_KEY.',true);return;}
  if(!confirm('Verify the pending signup for '+email+'? This completes account registration without the email code.'))return;
  $('verify-submit').disabled=true;say($('verify-result'),'Checking owner authorization and pending signup…');
  try{
   const out=await post('/staff/verification-override',{email,key});
   $('verify-key').value='';
   say($('verify-result'),'Verified '+out.username+' ('+out.email+'). The account can now sign in.');
  }catch(e){say($('verify-result'),e.message,true);}
  finally{$('verify-submit').disabled=false;}
 };
}
async function firewall(){
 const root=$('workspace');
 root.innerHTML='<article class="card"><div class="section-title"><div><div class="eyebrow">Server-side protection</div><h2>Firewall Control Centre</h2></div><span class="tag">OWNER ONLY</span></div><p class="muted">These controls are enforced by the RPS Cloudflare Worker. Rate-limit events store categories and timestamps, not raw IP addresses.</p><div id="fw-status" class="notice">Loading firewall status…</div><div id="fw-controls" class="grid"></div></article><article class="card"><div class="section-title"><h2>Blocked activity</h2><button id="fw-clear" class="secondary">Clear log</button></div><div id="fw-events" class="table-list muted">Loading…</div></article>';
 try{
  const data=await post('/staff/firewall',{action:'get'});
  const config=data.config||{enabled:true,login:true,api:true,ai:true,bot:true};
  const keys=[['enabled','Firewall master switch','Enables or disables all application firewall checks.'],['login','Login protection','Limits repeated sign-in and owner reauthentication attempts to 8 per 10 minutes per IP.'],['api','API rate limiting','Limits POST API traffic to 240 requests per minute per IP.'],['ai','AI abuse protection','Limits AI endpoints to 30 requests per minute per IP.'],['bot','Large-payload screening','Rejects POST payloads larger than 12 MB.']];
  $('fw-status').innerHTML='<strong class="'+(config.enabled?'success':'error')+'">'+(config.enabled?'● FIREWALL ACTIVE':'● FIREWALL DISABLED')+'</strong><br><span class="muted">The protection is enforced at the game Worker, not just in this panel.</span>';
  $('fw-controls').innerHTML=keys.map(([key,name,desc])=>'<article class="card"><div class="section-title"><h3>'+name+'</h3><button data-fw="'+key+'" class="'+(config[key]?'good':'secondary')+'">'+(config[key]?'ON':'OFF')+'</button></div><p class="muted">'+desc+'</p></article>').join('');
  $('fw-controls').querySelectorAll('[data-fw]').forEach(button=>button.onclick=async()=>{const key=button.dataset.fw;const next={...config,[key]:!config[key]};button.disabled=true;try{await post('/staff/firewall',{action:'set',config:next});await firewall();say($('work-msg'),'Firewall settings saved on the server.');}catch(e){say($('work-msg'),e.message,true);button.disabled=false;}});
  const events=data.events||[];
  $('fw-events').innerHTML=events.length?events.map(e=>'<div class="employee-row"><div><strong>'+esc(e.category||'request')+' · '+esc(e.reason||'Blocked')+'</strong><small>'+esc(new Date(e.at).toLocaleString())+'</small></div><span class="tag">BLOCKED</span></div>').join(''):'No blocked requests have been recorded yet.';
  $('fw-clear').onclick=async()=>{if(!confirm('Clear the firewall event log?'))return;try{await post('/staff/firewall',{action:'clear-events'});await firewall();say($('work-msg'),'Firewall log cleared.');}catch(e){say($('work-msg'),e.message,true);}};
 }catch(e){$('fw-status').textContent='Could not load firewall: '+e.message;$('fw-status').className='notice error';}
}
async function siteMaintenance(){
 const root=$('workspace');
 root.innerHTML='<article class="card"><div class="section-title"><div><div class="eyebrow">Global website control</div><h2>Site availability</h2></div><span class="tag">OWNER ONLY</span></div><div id="maintenance-status" class="notice">Checking current site status…</div><p class="muted">Turn maintenance mode on to temporarily disable the public game across every page. Visitors will see a full-screen notice. Your Owner Control Centre remains accessible so you can turn the site back on. Turning it back on removes the notice automatically.</p><button id="maintenance-toggle" class="danger" disabled>Loading…</button><p id="maintenance-result" class="msg" role="status"></p></article>';
 const status=$('maintenance-status'),button=$('maintenance-toggle'),result=$('maintenance-result');
 let enabled=false;
 const paint=()=>{status.innerHTML=enabled?'<strong class="error">● SITE TEMPORARILY DISABLED</strong><br><span class="muted">Visitors are seeing the maintenance notice. Public game API requests are paused.</span>':'<strong class="success">● SITE ONLINE</strong><br><span class="muted">The public website and game are available.</span>';button.textContent=enabled?'Turn Site Back On':'Temporarily Disable Site';button.className=enabled?'good':'danger';button.disabled=false;};
 try{
  const data=await post('/staff/maintenance',{action:'get'});enabled=data.enabled===true;paint();
 }catch(e){status.textContent='Could not load site status: '+e.message;status.className='notice error';return;}
 button.onclick=async()=>{
  const next=!enabled;
  if(!confirm(next?'Temporarily disable the public website for everyone? Visitors will see a maintenance notice until you turn it back on.':'Turn the website back on for everyone and remove the maintenance notice?'))return;
  button.disabled=true;say(result,next?'Enabling maintenance mode…':'Restoring the website…');
  try{const data=await post('/staff/maintenance',{action:'set',enabled:next});enabled=data.enabled===true;paint();say(result,enabled?'Maintenance mode is on. Visitors now see the temporary-disabled notice.':'Website restored. The temporary-disabled notice has been removed.');}
  catch(e){say(result,e.message,true);button.disabled=false;}
 };
}
async function developers(){
 const root=$('workspace');root.innerHTML='<article class="card"><h2>Website change proposals</h2><p class="muted">Review Legend developer submissions. Approval publishes validated theme settings. Submitted JavaScript is never executed.</p><div id="dev-proposals" class="table-list">Loading proposals…</div></article><article class="card"><h2>Legacy developer accounts</h2><div id="dev-accounts" class="table-list">Loading…</div></article><article class="card"><h2>Security test submissions</h2><div id="dev-submissions" class="table-list">Loading…</div></article>';
 try{
  const data=await post('/developer/admin',{action:'list'});
  const proposals=data.proposals||[];
  $('dev-proposals').innerHTML='<div class="section-title"><p class="muted">Revoke restores the settings saved immediately before the approval. Older approvals made before rollback history was added are marked as legacy.</p><button id="dev-revoke-all" class="danger" '+(proposals.some(p=>p.rollback_status==='active')?'':'disabled')+'>Revoke All</button></div>'+(proposals.length?proposals.map(p=>{let cfg={};try{cfg=JSON.parse(p.config_json||'{}');}catch{}const canRevoke=p.status==='approved'&&p.rollback_status==='active';const legacy=p.status==='approved'&&!p.rollback_status;return '<article class="card"><div class="section-title"><div><h3>'+esc(p.title)+'</h3><p class="muted">'+esc(p.username)+' · '+esc(p.created_at)+' · '+esc(p.status)+'</p></div><span class="tag">'+esc(p.status)+'</span></div><p class="muted">Settings: '+esc(JSON.stringify(cfg))+'</p>'+(legacy?'<p class="msg">Legacy approval — no saved rollback snapshot.</p>':'')+'<details><summary>Review submitted CSS / code</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere;background:#080f1e;border:1px solid #344462;border-radius:10px;padding:14px;max-height:420px;overflow:auto">'+esc(p.source_code)+'</pre></details><div class="actions">'+(p.status==='pending'?'<button class="good" data-proposal-action="approved" data-proposal-id="'+esc(p.id)+'">Approve & publish</button><button class="danger" data-proposal-action="declined" data-proposal-id="'+esc(p.id)+'">Decline</button>':'')+(canRevoke?'<button class="danger" data-proposal-revoke="'+esc(p.id)+'">Revoke</button>':'')+'</div></article>';}).join(''):'No website proposals yet.');
  const revokeAll=$('dev-revoke-all');if(revokeAll)revokeAll.onclick=async()=>{if(!confirm('Revoke all tracked active approvals and restore the previous website settings?'))return;revokeAll.disabled=true;try{const result=await post('/developer/admin',{action:'revoke-all'});await developers();say($('work-msg'),result.revoked+' approved change(s) revoked. Previous settings restored.');}catch(e){say($('work-msg'),e.message,true);revokeAll.disabled=false;}};
  $('dev-proposals').querySelectorAll('[data-proposal-revoke]').forEach(b=>b.onclick=async()=>{if(!confirm('Revoke this approved change and restore the previous settings?'))return;b.disabled=true;try{await post('/developer/admin',{action:'revoke-proposal',proposalId:b.dataset.proposalRevoke});await developers();say($('work-msg'),'Approved change revoked. Previous settings restored.');}catch(e){say($('work-msg'),e.message,true);b.disabled=false;}});
  $('dev-accounts').innerHTML=(data.developers||[]).length?(data.developers||[]).map(d=>'<div class="employee-row"><div><strong>'+esc(d.username)+'</strong><small>'+esc(d.account_id)+' · '+esc(d.created_at)+'</small><div class="tag">'+esc(d.status)+'</div></div><div class="actions">'+(d.status!=='approved'?'<button class="good" data-dev-status="approved" data-dev-id="'+esc(d.account_id)+'">Approve</button>':'')+(d.status!=='revoked'?'<button class="danger" data-dev-status="revoked" data-dev-id="'+esc(d.account_id)+'">Revoke</button>':'')+'</div></div>').join(''):'No legacy developer accounts.';
  $('dev-submissions').innerHTML=(data.submissions||[]).length?(data.submissions||[]).map(s=>'<article class="card"><h3>'+esc(s.title)+'</h3><p class="muted">'+esc(s.username)+' · '+esc(s.created_at)+' · '+esc(s.detected_type)+'</p><p>'+esc(s.defence_result)+'</p><details><summary>View submitted code</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(s.submitted_code)+'</pre></details></article>').join(''):'No security tests.';
  $('dev-proposals').querySelectorAll('[data-proposal-action]').forEach(b=>b.onclick=async()=>{const status=b.dataset.proposalAction;if(!confirm((status==='approved'?'Approve and publish':'Decline')+' this proposal?'))return;try{await post('/developer/admin',{action:'review-proposal',proposalId:b.dataset.proposalId,status,note:status==='approved'?'Approved by Owner':'Declined by Owner'});await developers();say($('work-msg'),status==='approved'?'Approved settings are now published to the live website.':'Proposal declined. The live website was not changed.');}catch(e){say($('work-msg'),e.message,true);}});
  $('dev-accounts').querySelectorAll('[data-dev-status]').forEach(b=>b.onclick=async()=>{if(!confirm((b.dataset.devStatus==='approved'?'Approve':'Revoke')+' developer access for this account?'))return;try{await post('/developer/admin',{action:'set-status',accountId:b.dataset.devId,status:b.dataset.devStatus});await developers();say($('work-msg'),'Developer access updated.');}catch(e){say($('work-msg'),e.message,true);}});
 }catch(e){root.innerHTML='<article class="card"><h2>Developer management unavailable</h2><p class="msg error">'+esc(e.message)+'</p></article>';}
}
async function interviewSettings(){
 const root=$('workspace');root.innerHTML='<article class="card"><div class="section-title"><div><div class="eyebrow">Staff recruitment controls</div><h2>Employee Interviews</h2><p class="muted">Control whether players can start new staff interviews from their account profiles.</p></div><span class="tag">OWNER ONLY</span></div><div class="employee-row" style="align-items:center"><div><strong id="interview-setting-title">Loading interview status…</strong><small id="interview-setting-desc">Checking server setting</small></div><label style="display:flex;align-items:center;gap:10px;font-weight:800"><input id="interview-enabled" type="checkbox" style="width:22px;height:22px"> Allow interviews</label></div><p id="interview-setting-msg" class="msg" role="status"></p><div class="actions"><a class="button secondary" href="/employee-applications.html">Review applications</a><button id="interview-save">Save interview setting</button></div><p class="muted">When switched off, players cannot start interviews or submit applications. Existing submitted applications remain available for review.</p></article>';
 const toggle=$('interview-enabled'),msg=$('interview-setting-msg');
 try{const d=await post('/employee/settings');toggle.checked=d.enabled===true;$('interview-setting-title').textContent=toggle.checked?'Interviews are OPEN':'Interviews are CLOSED';$('interview-setting-desc').textContent=toggle.checked?'Players can apply from their profiles.':'The profile application button is disabled.';}
 catch(e){toggle.disabled=true;say(msg,'Could not load interview setting: '+e.message,true);return;}
 toggle.onchange=()=>{$('interview-setting-title').textContent=toggle.checked?'Interviews will be OPEN':'Interviews will be CLOSED';$('interview-setting-desc').textContent=toggle.checked?'Players will be able to apply from their profiles.':'Players will be blocked from starting or submitting interviews.';};
 $('interview-save').onclick=async()=>{const b=$('interview-save');b.disabled=true;try{const d=await post('/employee/settings',{enabled:toggle.checked});toggle.checked=d.enabled===true;say(msg,d.enabled?'Interviews enabled. Players can apply from their profiles.':'Interviews disabled. Players are blocked from new interviews and submissions.');$('interview-setting-title').textContent=toggle.checked?'Interviews are OPEN':'Interviews are CLOSED';$('interview-setting-desc').textContent=toggle.checked?'Players can apply from their profiles.':'The profile application button is disabled.';}catch(e){say(msg,e.message,true);}finally{b.disabled=false;}};
}

function render(){
 if(liveRefresh){clearInterval(liveRefresh);liveRefresh=null;}
 const root=$('workspace');$('work-msg').textContent='';
 if(tab==='discord'){discordButtonSettings();return;}
 if(tab==='interviews'){interviewSettings();return;}
 if(tab==='site'){siteMaintenance();return;}
 if(tab==='verification'){verificationOverride();return;}
 if(tab==='firewall'){firewall();return;}
 if(tab==='developers'){developers();return;}
 if(tab==='analytics'){analytics();return;}
 if(tab==='live'){livePeople();return;}
 if(tab==='appearance'){appearance();return;}
 if(tab==='overview'){
  root.innerHTML='<div class="gm-heading"><div><div class="eyebrow">COMMAND CENTRE</div><h2>Dashboard Overview</h2><p class="muted">Monitor your Rock Paper Scissors game and player activity.</p></div><span id="gm-updated" class="tag">CONNECTING</span></div><div id="gm-metrics" class="gm-metrics"><article class="card">Loading live metrics…</article></div><div class="gm-middle"><article class="card gm-chart-card"><div class="section-title"><div><h3>Player Activity</h3><p class="muted">Recent server activity and popular routes</p></div><span class="gm-blue">LIVE</span></div><div id="gm-chart" class="gm-chart">Loading activity…</div></article><article class="card gm-platform"><h3>Platform Distribution</h3><p class="muted">Available activity breakdown</p><div id="gm-routes">Loading…</div></article></div><article class="card gm-recent"><h3>Recent Activity</h3><p class="muted">Latest recorded actions across the website.</p><div id="gm-recent">Loading…</div></article><article class="card gm-recent"><h3>Registered Players</h3><p class="muted">Game accounts on your website.</p><div id="gm-players">Loading accounts…</div></article><p id="gm-error" class="msg" role="status"></p>';
  if(role!=='owner'){$('gm-metrics').innerHTML='<article class="card"><h3>RPS server</h3><p class="status '+(panel.online?'on':'off')+'">'+(panel.online?'● ONLINE':'● OFFLINE')+'</p></article>';return;}
  const metric=(name,value,detail,icon)=>'<article class="card gm-metric"><div class="gm-metric-top"><span>'+name+'</span><span>'+icon+'</span></div><strong>'+esc(value)+'</strong><small>'+detail+'</small></article>';
  const refresh=async()=>{try{
   const [d,accountData]=await Promise.all([post('/staff/analytics'),post('/staff/account-list')]),s=d.summary||{},routes=d.routes||[],events=d.recent||[],players=accountData.users||[];
   $('gm-metrics').innerHTML=[metric('Total Players',s.accounts??'—','Registered game accounts','♙'),metric('Active Games',s.onlineNow??'—','Live multiplayer connections','▣'),metric('Total Requests',s.totalRequests??'—','Recorded server requests','↗'),metric('Server Load',s.requests1h??'—','Requests in the last hour','⌁')].join('');
   const max=Math.max(1,...routes.map(x=>Number(x.total)||0));
   $('gm-chart').innerHTML=routes.length?'<div class="gm-bars">'+routes.slice(0,7).map((r,i)=>'<div class="gm-bar-col"><div class="gm-bar" style="height:'+Math.max(8,Math.round((Number(r.total)||0)/max*100))+'%"></div><small>'+esc((r.route||'/').slice(0,12))+'</small></div>').join('')+'</div><div class="gm-chart-note">Route activity · counts shown from recorded requests</div>':'<div class="gm-empty">No route activity has been recorded yet.</div>';
   $('gm-routes').innerHTML=routes.length?routes.slice(0,5).map(r=>'<div class="gm-route"><div><span>'+esc(r.route||'/')+'</span><strong>'+esc(r.total)+'</strong></div><div class="gm-track"><i style="width:'+Math.max(2,Math.round((Number(r.total)||0)/max*100))+'%"></i></div></div>').join(''):'<div class="gm-empty">No route data available.</div>';
   $('gm-recent').innerHTML=events.length?'<div class="gm-table-wrap"><table class="gm-table"><thead><tr><th>Event</th><th>Route</th><th>Time</th><th>Status</th></tr></thead><tbody>'+events.slice(0,8).map(e=>'<tr><td>'+esc(e.event_type||'Request')+'</td><td>'+esc(e.route||'—')+'</td><td>'+esc(e.occurred_at||'—')+'</td><td><span class="gm-status">'+esc(e.status_code??'—')+'</span></td></tr>').join('')+'</tbody></table></div>':'<div class="gm-empty">No recent activity recorded.</div>';
   $('gm-players').innerHTML=players.length?'<div class="gm-table-wrap"><table class="gm-table"><thead><tr><th>Player</th><th>Email</th><th>Account</th></tr></thead><tbody>'+players.slice(0,20).map(p=>'<tr><td>'+esc(p.username||'—')+'</td><td>'+esc(p.email||'—')+'</td><td><span class="gm-status">Registered</span></td></tr>').join('')+'</tbody></table></div>':'<div class="gm-empty">No player accounts found.</div>';$('gm-updated').textContent='● UPDATED '+new Date().toLocaleTimeString();say($('gm-error'),'');
  }catch(e){say($('gm-error'),'Dashboard data could not load: '+e.message,true);$('gm-updated').textContent='UNAVAILABLE';}};
  refresh();liveRefresh=setInterval(refresh,5000);return;
 }
 if(tab==='server'){
  root.innerHTML='<article class="card"><h2>Server operations</h2><p class="status '+(panel.online?'on':'off')+'">'+(panel.online?'● SERVER ONLINE':'● SERVER OFFLINE')+'</p><button id="server-on" class="good">Turn server on</button><button id="server-off" class="danger">Turn server off</button></article>';
  $('server-on').onclick=()=>server(true);$('server-off').onclick=()=>server(false);return;
 }
 if(tab==='employees'){employees();return;}
 if(tab==='accounts'){accounts();return;}
 if(tab==='challenges'){
  root.innerHTML='<div class="grid"><article class="card"><h2>Create challenge</h2><input id="ch-user" placeholder="Challenge name / player label"><input id="ch-pass" type="password" placeholder="One-time password"><input id="ch-prize" placeholder="Prize (optional)"><select id="ch-hours">'+hours()+'</select><button id="ch-create">Create challenge</button></article><article class="card"><h2>Challenges</h2><div class="table-list">'+(panel.challenges||[]).map(chRow).join('')+'</div></article></div>';
  $('ch-create').onclick=()=>action('create',{username:$('ch-user').value,password:$('ch-pass').value,prize:$('ch-prize').value,hours:$('ch-hours').value},'Challenge created.');
  (panel.challenges||[]).forEach(c=>{const e=$('ch-ext-'+c.id),d=$('ch-del-'+c.id);if(e)e.onclick=()=>extend('extend',c.id);if(d)d.onclick=()=>remove('delete',c.id);});return;
 }
 if(tab==='tournaments'){
  root.innerHTML='<div class="grid"><article class="card"><h2>Create tournament</h2><input id="to-name" placeholder="Tournament name"><input id="to-prize" placeholder="Prize text (optional)"><select id="to-hours">'+hours()+'</select><button id="to-create">Create tournament</button></article><article class="card"><h2>Tournament rooms</h2><div class="table-list">'+(panel.tournaments||[]).map(toRow).join('')+'</div></article></div>';
  $('to-create').onclick=()=>action('tcreate',{name:$('to-name').value,prizeType:'text',prizeText:$('to-prize').value,hours:$('to-hours').value},'Tournament created.');
  (panel.tournaments||[]).forEach(t=>{const e=$('to-ext-'+t.id),d=$('to-del-'+t.id),a=$('to-add-'+t.id),s=$('to-start-'+t.id);if(e)e.onclick=()=>extend('textend',t.id);if(d)d.onclick=()=>remove('tdelete',t.id);if(a)a.onclick=()=>addPlayer(t.id);if(s)s.onclick=()=>action('tstart',{tid:t.id},'Tournament started.');});return;
 }
 if(tab==='plans'){
  const list=panel.premium||[];
  root.innerHTML='<div class="grid"><article class="card"><h2>Grant Plus / Pro / Legend</h2><p class="muted">Grant a plan for a custom duration or permanently. The timer starts when you grant access.</p><label for="plan-user">Player username</label><input id="plan-user" placeholder="RPS username" autocomplete="off"><label for="plan-name">Plan</label><select id="plan-name"><option value="individual">Plus</option><option value="duo">Pro</option><option value="family">Legend</option></select><h3 style="margin:14px 0 6px">Access duration</h3><div class="two"><div><label for="plan-years">Years</label><input id="plan-years" type="number" min="0" max="100" step="1" value="0"></div><div><label for="plan-months">Months</label><input id="plan-months" type="number" min="0" max="1200" step="1" value="1"></div><div><label for="plan-days">Days</label><input id="plan-days" type="number" min="0" max="36500" step="1" value="0"></div></div><label style="display:flex;align-items:center;gap:9px;margin:12px 0"><input id="plan-lifetime" type="checkbox" style="width:auto;margin:0"> Lifetime access (never expires)</label><button id="plan-grant" class="good">Grant plan access</button><p id="plan-result" class="msg" role="status"></p></article><article class="card"><h2>Current plan access ('+list.length+')</h2><div class="table-list">'+list.map(p=>'<div class="employee-row"><div><strong>'+esc(p.username)+'</strong><small>'+esc((p.lifetime?'Lifetime · ':p.expiresAt?'Expires '+new Date(p.expiresAt).toLocaleString()+' · ':'No expiry set · ')+({'individual':'Plus','duo':'Pro','family':'Legend'}[p.plan]||'Plus'))+'</small></div><button class="danger" data-rm-plan="'+esc(p.id)+'">Remove</button></div>').join('')+'</div></article></div>';
  const lifetime=$('plan-lifetime');
  const durationInputs=[$('plan-years'),$('plan-months'),$('plan-days')];
  lifetime.onchange=()=>durationInputs.forEach(input=>{input.disabled=lifetime.checked;});
  $('plan-grant').onclick=async()=>{
   const username=$('plan-user').value.trim(),years=Number($('plan-years').value),months=Number($('plan-months').value),days=Number($('plan-days').value),permanent=lifetime.checked;
   if(!username){say($('plan-result'),'Enter the player username.',true);return;}
   if(!permanent&&(![years,months,days].every(Number.isInteger)||years<0||years>100||months<0||months>1200||days<0||days>36500||years+months+days===0)){say($('plan-result'),'Enter a valid duration greater than zero, or choose Lifetime.',true);return;}
   const duration=permanent?'Lifetime':[(years?years+' year'+(years===1?'':'s'):'') ,(months?months+' month'+(months===1?'':'s'):''),(days?days+' day'+(days===1?'':'s'):'')].filter(Boolean).join(', ');
   if(!confirm('Grant '+$('plan-name').selectedOptions[0].text+' to '+username+' for '+duration+'?'))return;
   $('plan-grant').disabled=true;say($('plan-result'),'Granting plan access…');
   try{await post('/staff/prem-plan',{username,plan:$('plan-name').value,lifetime:permanent,years,months,days});await reload();say($('work-msg'),'Granted '+$('plan-name').selectedOptions[0].text+' to '+username+' for '+duration+'.');}
   catch(e){say($('plan-result'),e.message,true);}
   finally{$('plan-grant').disabled=false;}
  };
  root.querySelectorAll('[data-rm-plan]').forEach(b=>b.onclick=()=>action('prem-remove',{id:b.dataset.rmPlan},'Plan access removed.'));return;
 }
}
function hours(){return Array.from({length:20},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+' hour'+(i?'s':'')+'</option>').join('');}
function chRow(c){return '<div class="employee-row"><div><strong>'+esc(c.username)+' · '+esc(c.id)+'</strong><small>'+esc(c.status)+' · '+new Date(c.expiresAt).toLocaleString()+'</small></div><div><button class="secondary" id="ch-ext-'+esc(c.id)+'">Extend</button><button class="danger" id="ch-del-'+esc(c.id)+'">Delete</button></div></div>';}
function toRow(t){return '<div class="employee-row"><div><strong>'+esc(t.name||'Tournament')+'</strong><small>'+esc(t.status)+' · '+(t.players||[]).length+' players</small></div><div>'+(t.status==='setup'?'<button id="to-add-'+esc(t.id)+'">Add player</button><button id="to-start-'+esc(t.id)+'">Start</button>':'')+'<button class="secondary" id="to-ext-'+esc(t.id)+'">Extend</button><button class="danger" id="to-del-'+esc(t.id)+'">Delete</button></div></div>';}
async function action(act,body,msg){try{await post('/staff/'+act,body);say($('work-msg'),msg||'Saved.');await reload();}catch(e){say($('work-msg'),e.message,true);}}
async function server(on){if(!confirm(on?'Turn the server on?':'Turn the server off for everyone?'))return;await action('server',{on},on?'Server online.':'Server offline.');}
async function extend(act,id){await action(act,{id,tid:id,hours:1},'Expiry extended.');}
async function remove(act,id){if(!confirm('Delete this item?'))return;await action(act,{id,tid:id},'Deleted.');}
async function addPlayer(tid){const username=prompt('Player account username');if(!username)return;const password=prompt('Temporary tournament password (4+ characters)');if(!password)return;await action('tadd',{tid,username,password},'Player added.');}
async function employees(){
 const [data,accountData]=await Promise.all([post('/staff/role-list'),post('/staff/account-list')]);
 const list=data.staff||[],accountsByUsername=new Map((accountData.users||[]).map(u=>[String(u.username||'').toLowerCase(),u]));
 $('workspace').innerHTML='<div class="grid"><article class="card"><h2>Assign employee permissions</h2><input id="emp-user" placeholder="Existing RPS username"><select id="emp-role"><option value="staff">Staff</option><option value="manager">Manager</option><option value="co-owner">Co-owner</option></select><button id="emp-assign">Assign role</button><p class="muted">The person must already have an RPS account. After assigning a role, generate a unique employee QR pass for them.</p></article><article class="card"><h2>Employee directory ('+list.length+')</h2><div class="table-list">'+list.map(e=>'<div class="employee-row"><div><strong>'+esc(e.username)+'</strong><small>'+esc(e.email||'')+' · '+esc(labelRole(e.role))+'</small></div><div><button class="secondary" data-reset-staff="'+esc((accountsByUsername.get(String(e.username||'').toLowerCase())||{}).id||'')+'" data-staff-name="'+esc(e.username)+'">Change password</button><button data-make-qr="'+esc(e.username)+'">Generate QR</button><button class="danger" data-remove-role="'+esc(e.username)+'">Remove access</button></div></div>').join('')+'</div></article></div>';
 $('emp-assign').onclick=async()=>{try{await post('/staff/role-set',{username:$('emp-user').value,role:$('emp-role').value});say($('work-msg'),'Employee permissions saved.');employees();}catch(e){say($('work-msg'),e.message,true);}};
 $('workspace').querySelectorAll('[data-remove-role]').forEach(b=>b.onclick=async()=>{if(!confirm('Remove employee access from '+b.dataset.removeRole+'?'))return;try{await post('/staff/role-set',{username:b.dataset.removeRole,role:''});say($('work-msg'),'Employee access removed.');employees();}catch(e){say($('work-msg'),e.message,true);}});
 $('workspace').querySelectorAll('[data-reset-staff]').forEach(b=>b.onclick=()=>resetAccountPassword(b.dataset.resetStaff,b.dataset.staffName));
 $('workspace').querySelectorAll('[data-make-qr]').forEach(b=>b.onclick=()=>makeQr(b.dataset.makeQr));
}
function printQr(canvas,caption,url){
 const popup=window.open('','_blank');
 if(!popup){say($('work-msg'),'Your browser blocked the print window. Allow pop-ups for this site and try again.',true);return;}
 const image=canvas.toDataURL('image/png');
 popup.document.open();
 popup.document.write('<!doctype html><html><head><meta charset="utf-8"><title>Employee QR pass</title><style>body{font:16px system-ui,sans-serif;text-align:center;color:#111;padding:32px}img{display:block;width:320px;height:320px;max-width:85vw;margin:24px auto}p{overflow-wrap:anywhere;color:#444}@media print{body{padding:12mm}img{width:75mm;height:75mm}}</style></head><body><h1>Employee QR pass</h1><h2>'+esc(caption)+'</h2><img src="'+image+'" alt="Scannable employee invitation QR code"><p>'+esc(url)+'</p><p>This invitation expires in 15 minutes and can only be used once.</p></body></html>');
 popup.document.close();
 popup.focus();
 window.setTimeout(()=>{if(!popup.closed)popup.print();},350);
}
async function makeQr(username){
 try{
  const data=await post('/staff/invite-create',{username});
  if(!data.token)throw new Error('The server did not return an invitation token. No QR code was created.');
  const url=new URL('/staff-portal.html',location.origin);url.searchParams.set('invite',data.token);
  const fullUrl=url.toString();
  const generated=await post('/staff/qr-generate',{invite:data.token});
  if(!generated.dataUrl||!generated.dataUrl.startsWith('data:image/'))throw new Error('OpenQR did not return a usable QR image.');
  const image=new Image();image.src=generated.dataUrl;
  await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('The generated QR image could not be loaded.'));});
  const canvas=document.createElement('canvas');canvas.width=image.naturalWidth||640;canvas.height=image.naturalHeight||640;
  const context=canvas.getContext('2d');if(!context)throw new Error('Your browser could not prepare the QR image for printing.');
  context.drawImage(image,0,0,canvas.width,canvas.height);
  $('qr-print-area').classList.remove('hidden');
  const caption=username+' · '+labelRole(data.role);
  $('qr-caption').textContent=caption+' · expires in 15 minutes';
  $('qr-url').textContent=fullUrl;
  $('qr-canvas').replaceChildren(canvas);
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Scannable employee invitation QR code for '+username);
  $('qr-print').disabled=false;
  $('qr-print').onclick=()=>printQr(canvas,caption,fullUrl);
  $('qr-print-area').scrollIntoView({behavior:'smooth',block:'center'});
 }catch(e){say($('work-msg'),e.message,true);}
}
async function resetAccountPassword(id,username){
 if(!id){say($('work-msg'),'Could not match this staff member to a game account. Refresh the page and try again.',true);return;}
 const password=prompt('Set a new password for '+username+' (8-128 characters). Existing passwords cannot be viewed.');
 if(password===null)return;
 if(password.length<8||password.length>128){say($('work-msg'),'Password must be 8-128 characters.',true);return;}
 const confirmPassword=prompt('Enter the new password again.');
 if(confirmPassword===null)return;
 if(password!==confirmPassword){say($('work-msg'),'The passwords do not match.',true);return;}
 if(!confirm('Change the password for '+username+'?'))return;
 try{await post('/staff/account-password-reset',{id,password});say($('work-msg'),'Password changed successfully for '+username+'.');}
 catch(e){say($('work-msg'),e.message,true);}
}
async function accounts(){
 const data=await post('/staff/account-list'),list=data.users||[];
 $('workspace').innerHTML='<div class="grid"><article class="card"><h2>Create game account</h2><input id="new-user" placeholder="Username" maxlength="16"><input id="new-email" type="email" placeholder="Email"><input id="new-pass" type="password" placeholder="Temporary password (8+ characters)"><button id="create-account">Create account</button><p class="muted">Passwords are securely hashed and cannot be viewed. Use Reset password to set a new password for a non-owner account.</p></article><article class="card"><h2>Game accounts ('+list.length+')</h2><div class="table-list">'+list.map(u=>'<div class="employee-row"><div><strong>'+esc(u.username)+'</strong><small>'+esc(u.email)+'</small></div><button class="secondary" data-reset-account="'+esc(u.id)+'">Reset password</button><button class="danger" data-delete-account="'+esc(u.id)+'">Delete account</button></div>').join('')+'</div></article></div>';
 $('create-account').onclick=async()=>{try{const out=await post('/staff/account-create',{username:$('new-user').value,email:$('new-email').value,password:$('new-pass').value});say($('work-msg'),'Account created: '+out.username);accounts();}catch(e){say($('work-msg'),e.message,true);}};
 $('workspace').querySelectorAll('[data-delete-account]').forEach(b=>b.onclick=async()=>{if(!confirm('Permanently delete this account?'))return;try{await post('/staff/account-delete',{id:b.dataset.deleteAccount});say($('work-msg'),'Account deleted.');accounts();}catch(e){say($('work-msg'),e.message,true);}});
 $('workspace').querySelectorAll('[data-reset-account]').forEach(b=>b.onclick=async()=>{const password=prompt('Enter a new password (8-128 characters). Existing passwords cannot be viewed.');if(password===null)return;if(password.length<8||password.length>128){say($('work-msg'),'Password must be 8-128 characters.',true);return;}const confirmPassword=prompt('Enter the new password again.');if(confirmPassword===null)return;if(password!==confirmPassword){say($('work-msg'),'The passwords do not match.',true);return;}if(!confirm('Reset this account password?'))return;try{await post('/staff/account-password-reset',{id:b.dataset.resetAccount,password});say($('work-msg'),'Password reset successfully.');}catch(e){say($('work-msg'),e.message,true);}});
}
$('login-go').onclick=login;$('login-password').addEventListener('keydown',e=>{if(e.key==='Enter')login();});
$('logout').onclick=()=>{gateToken='';$('login-password').value='';$('app').classList.add('hidden');$('login-card').classList.remove('hidden');say($('login-msg'),'Signed out.');};
try{const theme=JSON.parse(localStorage.getItem('owner-control-nav-theme')||'{}');if(theme.bg&&theme.text)applyNavTheme(theme.bg,theme.text);}catch(e){}
boot();
})();