(() => {
  'use strict';
  const API = 'https://rps-server.heyboernathan.workers.dev/site/discord-button';
  const ID = 'rps-join-discord-button';
  const validInvite = value => /^https:\/\/(discord\.gg\/[A-Za-z0-9-]+|discord\.com\/(?:invite\/[A-Za-z0-9-]+|channels\/[0-9]+\/[0-9]+))\/?$/i.test(String(value || '').trim());
  async function mount() {
    try {
      const response = await fetch(API, { method: 'GET', cache: 'no-store', headers: { 'Accept': 'application/json' } });
      if (!response.ok) return;
      const settings = await response.json();
      if (settings.enabled !== true || !validInvite(settings.inviteUrl)) return;
      if (document.getElementById(ID)) return;
      const button = document.createElement('a');
      button.id = ID; button.href = settings.inviteUrl; button.target = '_blank'; button.rel = 'noopener noreferrer';
      button.textContent = 'Join Discord'; button.setAttribute('aria-label', 'Join our Discord community');
      Object.assign(button.style, { position:'fixed', right:'18px', bottom:'18px', zIndex:'9998', display:'inline-flex', alignItems:'center', justifyContent:'center', padding:'12px 18px', borderRadius:'12px', border:'1px solid #52647f', background:'#202b3d', color:'#fff', font:'700 14px system-ui,sans-serif', textDecoration:'none', boxShadow:'0 8px 24px rgba(0,0,0,.32)' });
      button.addEventListener('mouseenter',()=>{button.style.background='#2c3c55';});
      button.addEventListener('mouseleave',()=>{button.style.background='#202b3d';});
      document.body.appendChild(button);
    } catch (_) {}
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();