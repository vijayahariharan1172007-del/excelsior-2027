(()=> {
 const host=document.getElementById('contactContainer');
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 async function load(){
  try{
   const r=await fetch('/api/public-content',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store'});
   const j=await r.json();if(!r.ok||!j.ok)throw Error('Contact directory unavailable');
   const row=(j.pages||[]).find(x=>String(x.key||'').toLowerCase()==='contact');
   let data={};try{data=JSON.parse(row?.content||'{}')}catch{}
   const contacts=Array.isArray(data.contacts)?data.contacts:[];
   host.innerHTML=contacts.length?contacts.map((p,i)=>{
    const phone=String(p.phone||'').replace(/\D/g,'').slice(-10);
    return '<article class="coordinator-card"><span class="coordinator-index">0'+(i+1)+'</span><div class="coordinator-role">'+esc(p.role)+'</div><h2>'+esc(p.name)+'</h2>'+(phone.length===10?'<a class="coordinator-phone" href="tel:+91'+phone+'" aria-label="Call '+esc(p.name)+'">☎ &nbsp; +91 '+phone.replace(/(\d{5})(\d{5})/,'$1 $2')+'</a>':'<span class="coordinator-phone contact-phone-pending">Phone number to be announced</span>')+'<span class="coordinator-line"></span></article>';
   }).join(''):'<p class="contact-empty">Contact details will be published shortly.</p>';
   const title=document.querySelector('.heading h1');if(title)title.textContent='CONTACT US';document.title="Contact Us | EXCELSIOR'27";
  }catch(e){host.innerHTML='<p class="contact-empty">Contact details are temporarily unavailable.</p>'}
 }
 load();


const jarvisBtn=document.getElementById('jarvisBtn'),panel=document.getElementById('jarvisPanel'),close=document.getElementById('jarvisClose');function openJarvis(){panel.classList.add('open');panel.setAttribute('aria-hidden','false')}function closeJarvis(){panel.classList.remove('open');panel.setAttribute('aria-hidden','true')}jarvisBtn.addEventListener('click',openJarvis);close.addEventListener('click',closeJarvis);panel.addEventListener('click',e=>{if(e.target===panel)closeJarvis()});
const routes={HOME:'site.html',EVENTS:'events.html',BROCHURE:'brochure.html',REGISTRATIONS:'registration.html',PROFILE:'profile-verification.html',CONTACTS:'contact.html'};document.querySelectorAll('a.page-link').forEach(a=>a.addEventListener('click',e=>{const href=a.getAttribute('href');if(href){e.preventDefault();location.href=href}}));document.querySelectorAll('.jarvis-links button').forEach(btn=>btn.addEventListener('click',()=>{const t=btn.dataset.target;if(t==='CONTACTS'){closeJarvis();return}if(routes[t]){closeJarvis();location.href=routes[t]}}));document.addEventListener('keydown',e=>{if(e.key==='Escape')closeJarvis()});
})();
