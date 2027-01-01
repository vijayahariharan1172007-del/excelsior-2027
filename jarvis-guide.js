(()=>{'use strict';
if(document.getElementById('jarvisGuide'))return;
const root=document.createElement('aside');root.id='jarvisGuide';root.setAttribute('aria-label','J.A.R.V.I.S. website guidance');
root.innerHTML='<div id="jarvisGuideCard" role="status" aria-live="polite"><div id="jarvisGuideHead"><span>J.A.R.V.I.S. // GUIDANCE</span><button id="jarvisGuideClose" type="button" aria-label="Minimize guidance">×</button></div><div id="jarvisGuideMessage"></div><div id="jarvisGuideHint"></div></div><button id="jarvisGuideToggle" type="button" aria-label="Open J.A.R.V.I.S. guidance" aria-expanded="false">AI</button>';
document.body.appendChild(root);
const card=root.querySelector('#jarvisGuideCard'),toggle=root.querySelector('#jarvisGuideToggle'),close=root.querySelector('#jarvisGuideClose'),message=root.querySelector('#jarvisGuideMessage'),hint=root.querySelector('#jarvisGuideHint');
let timer=0,pinned=false;
const show=(main,detail='',sticky=false)=>{message.textContent=main;hint.textContent=detail;card.classList.add('open');toggle.setAttribute('aria-expanded','true');pinned=sticky;clearTimeout(timer);if(!sticky)timer=setTimeout(hide,6500)};
function hide(){card.classList.remove('open');toggle.setAttribute('aria-expanded','false');pinned=false}
toggle.addEventListener('click',()=>card.classList.contains('open')?hide():show('I’m J.A.R.V.I.S. I’ll guide you through this page.','Tap a field for what to enter, or a button to learn what happens next.',true));
close.addEventListener('click',hide);
const clean=s=>(s||'').replace(/\s+/g,' ').trim();
function fieldName(el){const id=el.id;let label=id?document.querySelector('label[for="'+CSS.escape(id)+'"]'):null;return clean(label?.innerText||el.getAttribute('aria-label')||el.dataset.label||el.name||el.placeholder||el.closest('label')?.innerText||el.closest('.form-group,.field,.input-group,.profile-field')?.querySelector('label,.field-label,.label')?.innerText||el.type||'this field')}
function fieldHint(el){const type=(el.type||el.tagName).toLowerCase(),ph=clean(el.placeholder),required=el.required?' This field is required.':'';let how='';
if(type==='email')how='Enter the email address requested on this page, with a valid format.';
else if(type==='tel')how=ph||'Enter the registered mobile number using digits only.';
else if(type==='file')how='Choose the requested document from your device. Check the accepted file types shown beside the upload field.';
else if(type==='checkbox')how='Tick this only after reading and agreeing to the statement beside it.';
else if(el.tagName==='SELECT')how='Choose the option that accurately matches your details.';
else if(type==='password')how='Enter the password associated with this account. Do not share it with anyone.';
else how=ph?'Enter '+ph+'.':'Fill in the information requested by the field label.';
return how+required}
document.addEventListener('focusin',e=>{const el=e.target;if(el.matches('input:not([type=hidden]),textarea,select'))show('For '+fieldName(el)+': '+fieldHint(el),'You can correct the entry before continuing.');},true);
document.addEventListener('invalid',e=>{const el=e.target;if(el.matches('input,textarea,select'))show('Please correct '+fieldName(el)+'.',el.validationMessage||fieldHint(el),true);},true);
document.addEventListener('click',e=>{const el=e.target.closest('button,a,[role=button]');if(!el||root.contains(el)||el.closest('#jarvisGuide'))return;
const jarvisNav=el.closest('.jarvis-links button,.hud-nav a');if(jarvisNav){const destination=clean(jarvisNav.innerText||jarvisNav.dataset.target||'selected section');show('Opening '+destination+'.','J.A.R.V.I.S. is taking you to that section. Use the HOME link or your browser back button to return.');return}if(el.matches('.jarvis-close,.close')){show('Closing the J.A.R.V.I.S. interface.','You will return to the page underneath.');return}
if(el.matches('input[type=submit],button[type=submit]')){show('You selected '+clean(el.innerText||el.value||'Submit')+'.','Your details will be checked. If something needs correction, the page will identify the field. Avoid submitting repeatedly.');return}
const text=clean(el.innerText||el.getAttribute('aria-label')||el.title||'This control');
if(el.matches('a[href]')){const href=el.getAttribute('href')||'';if(href.startsWith('#'))show(text+' opens a section on this page.','The page will move to that section.');else if(!/^(javascript:|mailto:|tel:)/i.test(href))show('You selected '+text+'.','This opens the linked page. Your current page will be left; use HOME or the back button to return.');else show('You selected '+text+'.','Your device will open the associated app or action.');return}
const t=text.toLowerCase();
if(/add participant|add member/.test(t))show('This adds another participant entry.','Fill in the new participant’s details. Remove any extra entry before submitting.');
else if(/remove/.test(t))show('This removes the selected entry.','Check that you selected the correct participant before continuing.');
else if(/pay/.test(t))show('This opens your payment app with the displayed amount.','Complete payment there, then return to this page and enter the transaction reference if requested.');
else if(/verify/.test(t))show('This checks the details you entered.','If any detail is incorrect, J.A.R.V.I.S. will show which field needs correction.');
else if(/submit|continue|complete|register|save|upload/.test(t))show('You selected '+text+'.','The page will validate your entries and proceed to the next step if everything is correct. Read any message shown before retrying.');
else if(/back|home|close|cancel|disconnect/.test(t))show('You selected '+text+'.','This returns to the previous step or closes the current panel. Your unsaved entries may not be retained.');
else show('You selected '+text+'.','Follow the next on-screen prompt. If a field appears, tap it and I’ll explain what to enter.');
},true);
document.addEventListener('submit',e=>{const form=e.target;if(!form.matches('form'))return;show('Checking your entries before submission.','Please wait for the confirmation or correction message. Avoid pressing Submit repeatedly.',true);},true);
document.addEventListener('input',e=>{const el=e.target;if(el.matches('input,textarea')&&el.type!=='hidden'&&el.validationMessage&&el.value)show('Check '+fieldName(el)+'.',el.validationMessage);},true);
const page=document.body;const intro=page.classList.contains('profile-page-body')?'Your participant profile shows verified details and registered events.':location.pathname.includes('registration')?'I can help with registration. Tap a field to see the exact information expected.':location.pathname.includes('abstract')?'I can guide you through abstract verification and file submission.':location.pathname.includes('events')?'Choose an event to view its information. Use the J.A.R.V.I.S. menu to move to other sections.':'I’m ready to guide you through EXCELSIOR’27. Tap any field or action for help.';
show('Welcome. '+intro,'I’ll stay minimized unless you need guidance.');
})();