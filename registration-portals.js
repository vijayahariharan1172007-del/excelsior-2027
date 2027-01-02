(() => {
const $=id=>document.getElementById(id);
const api=async(path,body={})=>{
 const r=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(body),cache:'no-store'});
 const t=await r.text();let j={};try{j=JSON.parse(t)}catch{}
 if(!r.ok||j.ok===false){const detail=j.error||(t&&t.slice(0,300))||`HTTP ${r.status}`;throw Error(`${detail} [HTTP ${r.status}]`);}
 return j;
};
const ORDER=[
 ['symposium-1','01','THE CELESTIAL COUNCIL'],['symposium-2','02','THE INCURSION CONCLAVE'],
 ['junior-quiz','03','DR. STRANGE’S MINDSCAPE'],['senior-quiz','04','THE MYSTERIO EFFECT'],
 ['meme','05','THE QUIP WARS'],['poster-slogan','06','LOKI’D & LOADED'],['surprise-games','07','SURPRISE GAMES']
];
const FALLBACK=[
 {key:'symposium-1',serial:'01',title:'THE CELESTIAL COUNCIL',description:'The Ripple Effect — General Medicine, Paediatrics and Pathology. Teams of 3–5.',fee:100,team:true,teamMin:3,teamMax:5,requires_abstract:true,enabled:true},
 {key:'symposium-2',serial:'02',title:'THE INCURSION CONCLAVE',description:'From Anatomy to Intervention — General Surgery and Obstetrics & Gynaecology. Teams of 3–5.',fee:100,team:true,teamMin:3,teamMax:5,requires_abstract:true,enabled:true},
 {key:'junior-quiz',serial:'03',title:'DR. STRANGE’S MINDSCAPE',description:'The Domino Effect academic team challenge. Exactly 3 members; prelims ₹100/team.',fee:100,team:true,teamMin:3,teamMax:3,requires_abstract:false,enabled:true},
 {key:'senior-quiz',serial:'04',title:'THE MYSTERIO EFFECT',description:'Individual e-poster creation competition covering ENT and Ophthalmology.',fee:0,team:false,requires_abstract:true,enabled:true},
 {key:'meme',serial:'05',title:'THE QUIP WARS',subtitle:'SLOGAN WRITING • INDIVIDUAL',description:'Individual slogan writing competition on Community Medicine.',note:'Free online event. Maximum 2 slogans per participant; 15–20 words each; English or Tamil.',fee:0,team:false,requires_abstract:false,enabled:true},
 {key:'poster-slogan',serial:'06',title:'LOKI’D & LOADED',subtitle:'MEME CREATION • INDIVIDUAL',description:'Individual meme creation competition on Community Medicine.',note:'Free online event. Maximum 2 entries per participant. Original and medically responsible content only; credit copyrighted material.',fee:0,team:false,requires_abstract:true,enabled:true},
 {key:'surprise-games',serial:'07',title:'SURPRISE GAMES',subtitle:'FIRST YEAR MBBS • FREE ENTRY',description:'A series of fun activities exclusively for First Year MBBS students at Velammal Medical College.',note:'Free entry. Only First Year MBBS participants are eligible.',fee:0,team:false,teamMin:1,teamMax:1,requires_abstract:false,enabled:true}
];
let events=[...FALLBACK],current=null,auth=null,paymentUpiId='',siteMessages={};
const phone=v=>String(v??'').replace(/\D/g,'').slice(-10);
const esc=v=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
function showSection(id){['identityGate','portalShell','paymentGate'].forEach(x=>$(x).hidden=x!==id)}
function setFormStatus(msg){$('formStatus').textContent=msg||''}
function setGateStatus(msg){$('gateStatus').textContent=msg||''}

async function validateExistingSession(){
 try{
  const raw=localStorage.getItem('exc_portal_access');
  if(!raw)return false;
  const saved=JSON.parse(raw);
  if(!saved?.accessToken||Date.now()>=Number(saved.expiresAt||0)){
   localStorage.removeItem('exc_portal_access');
   return false;
  }
  if(saved.master?.masterId&&Date.now()-Number(saved.validatedAt||0)<120000){auth={accessToken:saved.accessToken,master:saved.master,sessionExpiresAt:Number(saved.expiresAt)};return true;}
  const r=await api('user-access',{action:'validate_session',accessToken:saved.accessToken});
  if(!r.sessionValid||!r.master?.masterId)throw Error('SESSION_INVALID');
  auth={accessToken:saved.accessToken,master:r.master,sessionExpiresAt:Number(r.sessionExpiresAt||saved.expiresAt)};
  localStorage.setItem('exc_portal_access',JSON.stringify({accessToken:auth.accessToken,master:auth.master,expiresAt:auth.sessionExpiresAt,validatedAt:Date.now()}));
  return true;
 }catch(e){
  localStorage.removeItem('exc_portal_access');
  return false;
 }
}

let sessionWatchTimer=null;

function startSessionWatch(){
 if(sessionWatchTimer)clearInterval(sessionWatchTimer);
 sessionWatchTimer=setInterval(async()=>{
  const valid=await validateExistingSession();
  if(!valid){
   clearInterval(sessionWatchTimer);
   sessionWatchTimer=null;
   alert('Your secure verification session has expired. Please verify your participant details again to continue.');
   window.location.replace('already-registered.html?return=registration-portals.html');
  }
 },60000);
}

async function boot(){
 showSection('identityGate');
 $('loaderStatus').textContent='Securely verifying participant access…';

 // HARD GATE: this page must never expose the six event portals without
 // a currently valid server-issued Master ID access session.
 const sessionValid=await validateExistingSession();
 if(!sessionValid){
  localStorage.removeItem('exc_portal_access');
  $('loaderStatus').textContent='Participant verification is required to continue.';
  window.location.replace('already-registered.html?return=registration-portals.html');
  return;
 }

 $('loaderStatus').textContent='Loading the latest event details, fees and payment settings…';
 startSessionWatch();
 try{
  const state=await api('public-registration-state');
  paymentUpiId=String(state.paymentUpiId||'').trim();
  if(state.globalRegistration==='closed'){events=[];renderEventChoices();$('loaderStatus').textContent='Registrations are currently closed by the organisers. Please check back for updates.';return;}
  try{
   const content=await api('public-content');
   for(const row of content.pages||[]){if(row.key==='event-registration-success'&&row.enabled!==false){try{siteMessages.event_registration_success=JSON.parse(row.content||'{}')}catch{siteMessages.event_registration_success={standard:String(row.content||'')}}}else if(String(row.key||'').startsWith('event-card:')&&row.enabled!==false){try{siteMessages.event_cards=siteMessages.event_cards||{};siteMessages.event_cards[row.key.slice('event-card:'.length)]=JSON.parse(row.content||'{}')}catch{}}}
  }catch{}

  const map=new Map((state.events||[]).map(x=>[x.key,x]));
  const live=ORDER.map(([key,serial,title])=>{
   const p=map.get(key);
   return p?{...p,serial:String(serial).padStart(2,'0'),displayTitle:p.title||title,...(key==='symposium-1'||key==='symposium-2'?{teamMin:3,teamMax:5}:key==='junior-quiz'?{teamMin:3,teamMax:3}:{teamMin:1,teamMax:1})}:null;
  }).filter(Boolean).filter(x=>x.enabled!==false).filter(x=>auth.master.year==='1st Year'?x.key==='surprise-games':x.key!=='surprise-games');
  if(state.ok===true) events=live;
  renderEventChoices();
  $('loaderStatus').textContent=state.maintenance?'Registration is temporarily unavailable. Please check back soon.':events.length?'Your details are verified. Please select an event to continue.':'No events are currently available for your year.';
 }catch(e){
  // Keep the known portals usable if the public-state endpoint is temporarily unavailable,
  // while preserving the First Year-only Surprise Games eligibility rule.
  events=FALLBACK.filter(x=>auth.master.year==='1st Year'?x.key==='surprise-games':x.key!=='surprise-games');
  renderEventChoices();
  $('loaderStatus').textContent='Your details are verified. Please select an event to continue.';
 }
}

function renderEventChoices(){
 if(!events.length){$('identityGrid').innerHTML='<p class="event-empty-state">No events are currently available for your year. Please check again later.</p>';return;}
 $('identityGrid').innerHTML=events.map(e=>{
  const fee=Number(e.fee||0);
  const size=e.team?(e.teamMin===e.teamMax?String(e.teamMin)+' MEMBERS':String(e.teamMin||2)+'–'+String(e.teamMax||6)+' MEMBERS'):'INDIVIDUAL';
  const feeLabel=fee?'₹'+fee.toLocaleString('en-IN')+(e.team?' / TEAM':' / PERSON'):'FREE';
  return '<article class="identity-card event-choice-card"><div class="choice-index">EVENT '+esc(e.serial)+'</div><h3>'+esc(e.displayTitle||e.title)+'</h3><div class="event-choice-meta"><span>'+esc(size)+'</span><b>'+esc(feeLabel)+'</b></div>'+(e.registrationOpen===false?'<p class="event-closed-label">REGISTRATION CLOSED</p>':'')+'<button class="portal-btn event-select" data-key="'+esc(e.key)+'" type="button">VIEW DETAILS <span>→</span></button></article>';
 }).join('');
 document.querySelectorAll('.event-select').forEach(b=>b.addEventListener('click',()=>showEventDetails(b.dataset.key)));
}

let eventDetailOverlay=null;
function ensureEventDetailOverlay(){
 if(eventDetailOverlay)return eventDetailOverlay;
 eventDetailOverlay=document.createElement('div');
 eventDetailOverlay.className='event-detail-overlay registration-event-overlay';
 eventDetailOverlay.innerHTML='<div class="event-detail-shell" role="dialog" aria-modal="true" aria-label="Event details"><div class="event-detail-body"><div class="event-detail-brand"><span>EPISTEME</span><i></i><strong>EXCELSIOR’27</strong></div><button class="event-detail-close" type="button" aria-label="Close">×</button><p class="event-detail-eyebrow"></p><h2></h2><p class="event-detail-subtitle"></p><div class="event-detail-theme"><span>EVENT OVERVIEW</span><p class="event-detail-description"></p></div><div class="event-detail-grid"></div><div class="event-detail-eligibility"></div><div class="event-detail-points"></div><div class="event-detail-actions"><button class="event-detail-cta" type="button">CONTINUE TO REGISTRATION <span>→</span></button><button class="event-detail-back" type="button">CLOSE</button></div></div></div>';
 document.body.appendChild(eventDetailOverlay);
 const close=()=>{eventDetailOverlay.classList.remove('open');document.body.classList.remove('overlay-lock')};
 eventDetailOverlay.querySelector('.event-detail-close').onclick=close;
 eventDetailOverlay.querySelector('.event-detail-back').onclick=close;
 eventDetailOverlay.addEventListener('click',e=>{if(e.target===eventDetailOverlay)close()});
 eventDetailOverlay.querySelector('.event-detail-cta').onclick=()=>{const key=eventDetailOverlay.dataset.key;close();openEvent(key)};
 return eventDetailOverlay;
}
function presentationForEvent(e){
 const fee=Number(e.fee||0),key=e.key;
 if(key==='symposium-1'||key==='symposium-2'){
  return {
   summary:key==='symposium-1'?'The Ripple Effect — how one disease disrupts other systems.':'From Anatomy to Intervention.',
   details:[['FORMAT','Academic symposium'],['TEAM SIZE','3–5 members'],['REGISTRATION FEE','₹'+fee+' per team'],['SUBJECTS',key==='symposium-1'?'General Medicine • Paediatrics • Pathology':'General Surgery • Obstetrics & Gynaecology']],
   eligibility:'II Year, III Year, Final Year Part 1 and Final Year Part 2 MBBS students. Inter-batch teams are permitted.',
   notes:['One PDF abstract per team • Maximum 500 words.','Times New Roman, 14 pt • 1.5 line spacing.','Do not include participant names or contact details in the abstract.']
  };
 }
 if(key==='junior-quiz'){
  return {
   summary:'The Domino Effect — one event setting off a chain reaction.',
   details:[['FORMAT','Academic team challenge'],['TEAM SIZE','Exactly 3 members'],['PRELIMS','19 January 2027 • Online at VMCH'],['PRELIMS FEE','₹100 per team'],['FINALS','5 February 2027 • Lecture Hall 1'],['FINALS FEE','₹300 per qualified team']],
   eligibility:'Open to 2nd Year through Final Year MBBS students. Inter-batch teams permitted; maximum one senior member from the 2022/2023 batch.',
   notes:['Top 6 teams qualify for finals.','Finals fee applies only to qualified teams.']
  };
 }
 if(key==='senior-quiz'){
  return {
   summary:'E-poster creation competition covering ENT and Ophthalmology.',
   details:[['FORMAT','Individual'],['REGISTRATION FEE','FREE'],['SUBJECTS','ENT • Ophthalmology'],['SUBMISSION','Portrait • A4/PDF suggested']],
   eligibility:'Second Year, Final Year Part 1 and Final Year Part 2 MBBS students. First Year students are not eligible.',
   notes:['Maximum 10 MB upload size in this portal.','Posters must be original and scientifically accurate.']
  };
 }
 if(key==='surprise-games'){
  return {
   summary:'A series of fun activities exclusively for First Year MBBS students.',
   details:[['FORMAT','Individual game registration'],['REGISTRATION FEE','FREE'],['ELIGIBILITY','First Year MBBS only'],['DATE','28 January 2027'],['VENUE','Velammal Medical College']],
   eligibility:'Only participants recorded as First Year MBBS are eligible. Second Year, Third Year, Final Year and Intern registrations are not accepted.',
   notes:['Register using your existing Master ID.','Follow the instructions announced by the game coordinators at the venue.']
  };
 }
 if(key==='meme'){
  return {
   summary:'Slogan writing competition on Community Medicine.',
   details:[['FORMAT','Individual'],['REGISTRATION FEE','FREE'],['SUBJECT','Community Medicine'],['WORD LIMIT','15–20 words'],['ENTRIES','Maximum 2 slogans']],
   eligibility:'Second Year, Final Year Part 1 and Final Year Part 2 MBBS students. First Year students are not eligible.',
   notes:['English or Tamil.','Original entries only; offensive or discriminatory language is prohibited.']
  };
 }
 return {
  summary:'Meme creation competition on Community Medicine.',
  details:[['FORMAT','Individual'],['REGISTRATION FEE','FREE'],['SUBJECT','Community Medicine'],['ENTRIES','Maximum 2 per participant'],['SUBMISSION','Image / video / GIF format to be confirmed']],
  eligibility:'Second Year, Final Year Part 1 and Final Year Part 2 MBBS students. First Year students are not eligible.',
  notes:['Entries must be original and medically responsible.','Credit copyrighted material; no harassment or medical misinformation.']
 };
}
function showEventDetails(key){
 const e=events.find(x=>x.key===key);if(!e)return;
 const o=ensureEventDetailOverlay(),view=presentationForEvent(e),custom=siteMessages.event_cards?.[key]||{};if(e.description!=null)view.summary=String(e.description);if(e.note!=null)view.notes=String(e.note).split(/(?<=[.!?])\s+/).filter(Boolean).slice(0,6);if(custom.description)view.summary=String(custom.description);if(Array.isArray(custom.details))view.details=custom.details;if(Array.isArray(custom.points))view.notes=custom.points;if(custom.eligibility)view.eligibility=String(custom.eligibility);const feeLabel=key==='junior-quiz'?'PRELIMS FEE':'REGISTRATION FEE';view.details=view.details.map(([label,value])=>label===feeLabel?[label,Number(e.fee||0)>0?'₹'+Number(e.fee).toLocaleString('en-IN')+(e.team?' per team':' per participant'):'FREE']:[label,value]);if(key==='junior-quiz'){const finalFee=String(e.note||'').match(/Finals:\s*₹\s*([\d,]+)/i);if(finalFee)view.details=view.details.map(([label,value])=>label==='FINALS FEE'?[label,'₹'+finalFee[1]+' per qualified team']:[label,value]);}
 o.dataset.key=key;o.style.setProperty('--detail-accent',custom.accent||e.accent||'#2867df');
 const continueButton=o.querySelector('.event-detail-cta');continueButton.disabled=e.registrationOpen===false;continueButton.textContent=e.registrationOpen===false?'REGISTRATION CLOSED':(custom.ctaText||'CONTINUE TO REGISTRATION →');
 o.querySelector('.event-detail-eyebrow').textContent=custom.eyebrow||('EVENT '+String(e.serial||'01').padStart(2,'0')+' // EXCELSIOR’27');
 o.querySelector('h2').textContent=custom.title||e.displayTitle||e.title;
 o.querySelector('.event-detail-subtitle').textContent=custom.subtitle||e.subtitle|| (e.team?'TEAM EVENT':'INDIVIDUAL EVENT');
 o.querySelector('.event-detail-description').textContent=view.summary;
 o.querySelector('.event-detail-grid').innerHTML=view.details.map(x=>'<div class="detail-stat"><span>'+esc(x[0])+'</span><strong>'+esc(x[1])+'</strong></div>').join('');
 o.querySelector('.event-detail-eligibility').innerHTML='<span>ELIGIBILITY</span><p>'+esc(view.eligibility)+'</p>';
 o.querySelector('.event-detail-points').innerHTML=view.notes.map(x=>'<span><i>✓</i>'+esc(x)+'</span>').join('');
 o.classList.add('open');document.body.classList.add('overlay-lock');
}

function openEvent(key){
 current=events.find(e=>e.key===key);if(!current)return;
 $('portalSerial').textContent=current.serial||'01';
 $('portalTitle').textContent=current.displayTitle||current.title;
 $('portalSubtitle').textContent=current.team?'TEAM EVENT • PARTICIPANT VERIFICATION':'EVENT REGISTRATION • PARTICIPANT VERIFICATION';
 $('portalDescription').textContent='Review your participant details and add the required team members before continuing.';
 $('submitBtn').querySelector('span').textContent=Number(current.fee||0)>0?'CONTINUE TO PAYMENT →':'COMPLETE EVENT REGISTRATION →';
 $('masterId').value=auth?.master?.masterId||'';$('registeredEmail').value=auth?.master?.email||'';$('mobile').value=auth?.master?.phone||'';
 const verified=!!auth?.accessToken&&!!auth?.master?.masterId;
 document.querySelectorAll('#registrationForm .verify-block').forEach(x=>x.hidden=verified);
 const notice=$('verifiedSessionNotice');
 if(notice){
  notice.hidden=!verified;
  notice.innerHTML=verified
   ? '<strong>✓ PARTICIPANT SESSION VERIFIED</strong><span>'+esc(auth.master.name||'Participant')+' • '+esc(auth.master.email||'')+' • '+esc(auth.master.phone||'')+'</span>'
   : '';
 }
 const isSymposium=current.key==='symposium-1'||current.key==='symposium-2';
 $('symposiumTopicField').hidden=!isSymposium;
 $('symposiumTopic').value='';
 $('symposiumTopic').required=isSymposium;
 $('teamFields').hidden=!current.team;
 $('abstractInfo').hidden=true;
 $('teamList').innerHTML='';
 if(current.team)addMember();
 setFormStatus('');
 showSection('portalShell');
 setTimeout(()=>$('teamList').querySelector('.member-email')?.focus(),50);
}

function addMember(){
 const list=$('teamList');
 const maxExtra=Math.max(1,Number(current?.teamMax||6)-1);if(list.children.length>=maxExtra){setFormStatus('This event allows a maximum of '+(maxExtra+1)+' team members including you.');return}
 const n=list.children.length+1,row=document.createElement('div');
 row.className='team-member-row';
 row.innerHTML='<div class="verify-head"><span>TEAM MEMBER '+n+'</span><b>GMAIL + MOBILE</b></div><label>REGISTERED GMAIL<input class="member-email" type="email" placeholder="name@gmail.com" autocomplete="email"></label><label>REGISTERED MOBILE NUMBER<input class="member-phone" type="tel" inputmode="numeric" maxlength="10" placeholder="10-digit registered mobile"></label><button class="portal-btn remove-member" type="button">REMOVE MEMBER</button>';
 row.querySelector('.remove-member').onclick=()=>{row.remove();renumber()};
 list.appendChild(row);
}
function renumber(){[...document.querySelectorAll('.team-member-row')].forEach((r,i)=>r.querySelector('.verify-head span').textContent='TEAM MEMBER '+(i+1))}

$('masterId').addEventListener('input',e=>e.target.value=formatId(e.target.value));
$('mobile').addEventListener('input',e=>e.target.value=phone(e.target.value));
$('registeredEmail').addEventListener('input',e=>e.target.value=e.target.value.trim().toLowerCase());
$('addMember').addEventListener('click',addMember);
$('backToEvents').addEventListener('click',()=>showSection('identityGate'));
$('backToDetails').addEventListener('click',()=>showSection('portalShell'));

$('registrationForm').addEventListener('submit',async e=>{
 e.preventDefault();
 setFormStatus('VERIFYING REGISTERED GMAIL AND MOBILE…');
 if((current?.key==='symposium-1'||current?.key==='symposium-2')&&!String($('symposiumTopic')?.value||'').trim())return setFormStatus('Please enter your team’s symposium topic before continuing.');
 const email=String(auth?.master?.email||'').trim().toLowerCase(),ph=phone(auth?.master?.phone);
 if(!/^[a-z0-9._%+-]+@gmail\.com$/.test(email)||!/^\d{10}$/.test(ph))return setFormStatus('Please verify your registered Gmail address and mobile number again.');
 let team=[];
 try{
  let identity=null;
  if(auth?.accessToken){
   identity=await api('user-access',{action:'validate_session',accessToken:auth.accessToken});
   if(!identity.sessionValid||!identity.master)throw Error('Your secure participant session has expired. Please verify your registered Gmail address and mobile number again.');
   auth.master=identity.master;
   auth.sessionExpiresAt=Number(identity.sessionExpiresAt||auth.sessionExpiresAt);
   localStorage.setItem('exc_portal_access',JSON.stringify({accessToken:auth.accessToken,master:auth.master,expiresAt:auth.sessionExpiresAt}));
  }else{
   identity=await api('user-access',{email,phone:ph});
   if(!identity.accessToken||!identity.master)throw Error('We couldn’t verify your registered Gmail address and mobile number. Please check the details and try again.');
   auth={accessToken:identity.accessToken,master:identity.master,sessionExpiresAt:Number(identity.sessionExpiresAt||Date.now()+1800000)};
   localStorage.setItem('exc_portal_access',JSON.stringify({accessToken:auth.accessToken,master:auth.master,expiresAt:auth.sessionExpiresAt}));
  }
  if(current.team){
   const rows=[...document.querySelectorAll('.team-member-row')];
   const minExtra=Math.max(1,Number(current.teamMin||2)-1),maxExtra=Math.max(minExtra,Number(current.teamMax||6)-1);
   if(rows.length<minExtra||rows.length>maxExtra)throw Error('This event requires '+current.teamMin+'–'+current.teamMax+' total team members including you. Add '+minExtra+'–'+maxExtra+' additional participant(s).');
   const seen=new Set([email]);
   for(const row of rows){
    const em=String(row.querySelector('.member-email').value||'').trim().toLowerCase(),mp=phone(row.querySelector('.member-phone').value);
    if(!/^[a-z0-9._%+-]+@gmail\.com$/.test(em)||!/^\d{10}$/.test(mp))throw Error('Please enter a valid registered Gmail address and mobile number for each team member.');
    if(seen.has(em))throw Error('Duplicate team member Gmail: '+em);
    seen.add(em);
    const vr=await api('verify-team-member',{email:em,phone:mp});
    team.push({masterId:vr.master.masterId,phone:vr.master.phone,name:vr.master.name,email:vr.master.email||'',year:vr.master.year||''});
   }
  }
  current.verifiedTeam=team;
  await openPayment();
 }catch(err){
  const overlay=$('identityErrorOverlay'),msg=$('identityErrorText');
  if(overlay&&msg){msg.textContent=err.message||'The Master ID, Gmail or mobile number does not match.';overlay.hidden=false;setTimeout(()=>{overlay.hidden=true},1600)}
  setFormStatus(err.message||'Unable to verify registration details.')
}
});


async function openPayment(){
 const fee=Number(current.fee||0);
 if(fee<=0){try{await completeRegistration('');}catch(e){}return;}
 if(!paymentUpiId){setFormStatus('Online payment is temporarily unavailable because the event payment details have not been configured. Please contact the registration team.');return;}
 $('gateType').textContent=current.displayTitle||current.title;
 $('gateAmount').textContent='₹'+fee.toLocaleString('en-IN');
 $('gateNote').textContent=current.key==='symposium-1'||current.key==='symposium-2'?'₹100 per abstract submission. One abstract per team.':current.key==='junior-quiz'?'Prelims fee: ₹100 per team. The ₹300 finals fee applies only to the top 6 qualifying teams and is collected separately.':'Complete the UPI payment, then enter the transaction reference below.';
 $('gateUtr').value='';setGateStatus('');
 const payee='EPISTEME EXCELSIOR 27';
 const note='EXCELSIOR27 '+current.key;
 const params=new URLSearchParams({pa:paymentUpiId,pn:payee,am:fee.toFixed(2),cu:'INR',tn:note});
 const upiUrl='upi://pay?'+params.toString();
 const payNow=$('gatePayNow');payNow.href=upiUrl;payNow.setAttribute('aria-label','Pay ₹'+fee+' using UPI');
 const qr=$('gateQr');qr.replaceChildren();
 if(typeof QRCode==='function'){
  new QRCode(qr,{text:upiUrl,width:190,height:190,colorDark:'#10235c',colorLight:'#ffffff',correctLevel:QRCode.CorrectLevel.M});
 }else{
  qr.textContent='We couldn’t display the payment QR code. Please use the “Pay Now” link instead.';
 }
 showSection('paymentGate');
}
async function completeRegistration(utr=''){
 const isSymposium=current?.key==='symposium-1'||current?.key==='symposium-2';
 const symposiumTopic=String($('symposiumTopic')?.value||'').trim();
 if(isSymposium&&!symposiumTopic)throw Error('Please enter your team’s symposium topic before continuing.');
 const fee=Number(current?.fee||0),btn=$('continueToPortal');
 if(fee>0&&!/^[A-Za-z0-9\-/]{6,40}$/.test(String(utr||'').trim()))throw Error('Please enter the 6–40 character UPI transaction reference (UTR) for your payment.');
 if(btn)btn.disabled=true;
 setGateStatus('');
 $('creationStatus').textContent='Confirming your event registration…';
 $('creationOverlay').hidden=false;document.body.classList.add('creation-active');
 try{
  const created=await api('create-event-registration',{accessToken:auth.accessToken,masterId:auth.master.masterId,name:auth.master.name,phone:auth.master.phone,eventKey:current.key,utr:fee?String(utr).trim():'',customFields:isSymposium?{symposium_topic:symposiumTopic}:{},teamMembers:current.team?current.verifiedTeam||[]:[]});
  $('successEvent').textContent=current.displayTitle||current.title;
  const registrationMessage=current.key==='symposium-1'||current.key==='symposium-2'
   ?'Your team registration has been received. Submit one PDF abstract per team using the button below.'
   :current.requires_abstract?'Your event registration has been received. Upload your entry using the submission button below.'
   :'Your event registration has been received successfully. Keep your registered Gmail and mobile number for event updates.';
  const expectedEmails=current.team?(current.verifiedTeam||[]).length+1:1;
  const sentEmails=Number(created.emailSentCount||0);
  const customMessages=siteMessages.event_registration_success||{};
  const messageKey=current.key==='symposium-1'||current.key==='symposium-2'?'team':current.requires_abstract?'submission':'standard';
  if(customMessages[messageKey])registrationMessage=String(customMessages[messageKey]);
  const emailMessage=sentEmails===expectedEmails
   ?String(customMessages.email_sent||('Confirmation email sent to '+sentEmails+' participant(s).'))
   :String(customMessages.email_failed||('Confirmation email sent to '+sentEmails+' of '+expectedEmails+' participant(s). '+(created.emailFailureReason||'Please check Gmail settings or contact the organisers.')));
  $('successMessage').textContent=registrationMessage+' '+emailMessage;
  $('successTeamSummary').textContent=current.team?(String((current.verifiedTeam||[]).length+1)+' MEMBERS'):'INDIVIDUAL';
  $('successFeeSummary').textContent=fee?'₹'+fee.toLocaleString('en-IN')+' · UTR SUBMITTED':'FREE';
  $('abstractButton').hidden=current.requires_abstract!==true;
  $('abstractButton').textContent=current.key==='senior-quiz'?'SUBMIT E-POSTER →':current.key==='poster-slogan'?'SUBMIT MEME ENTRY →':'SUBMIT ABSTRACT →';
  $('successOverlay').hidden=false;
  $('creationStatus').textContent=created.abstractEligible?'REGISTRATION RECEIVED · ABSTRACT PENDING':'REGISTRATION RECEIVED';
 }catch(err){
  if(fee>0)setGateStatus(err.message||'We couldn’t complete your event registration. Please review the details and try again.');
  else setFormStatus(err.message||'We couldn’t complete your event registration. Please review the details and try again.');
  throw err;
 }finally{
  $('creationOverlay').hidden=true;document.body.classList.remove('creation-active');
  if(btn)btn.disabled=false;
 }
}
$('continueToPortal').addEventListener('click',async()=>{
 const utr=$('gateUtr').value.trim();
 try{await completeRegistration(utr);}catch(e){if(Number(current?.fee||0)>0)setGateStatus(e.message||'We couldn’t complete your registration. Please review the details and try again.');else setFormStatus(e.message||'We couldn’t complete your registration. Please review the details and try again.');}
});


$('abstractButton').addEventListener('click',()=>location.href='abstract.html?eventKey='+encodeURIComponent(current?.key||''));
$('closeSuccess').addEventListener('click',()=>{$('successOverlay').hidden=true;current=null;showSection('identityGate')});

const jarvisBtn=$('jarvisBtn'),panel=$('jarvisPanel'),jarvisClose=$('jarvisClose');
const routes={HOME:'site.html',EVENTS:'events.html',REGISTRATIONS:'registration.html',PROFILE:'profile.html','BROCHURE':'brochure.html',CONTACTS:'contact.html'};
jarvisBtn.addEventListener('click',()=>{panel.classList.add('open');panel.setAttribute('aria-hidden','false')});
jarvisClose.addEventListener('click',()=>{panel.classList.remove('open');panel.setAttribute('aria-hidden','true')});
panel.addEventListener('click',e=>{if(e.target===panel)jarvisClose.click()});
document.querySelectorAll('.jarvis-links button').forEach(b=>b.addEventListener('click',()=>{if(routes[b.dataset.target])location.href=routes[b.dataset.target]}));
boot();
})();