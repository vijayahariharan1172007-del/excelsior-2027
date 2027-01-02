(()=>{
  const $=id=>document.getElementById(id);
  const key='exc_portal_access';
  const emailInput=$('profileVerifyEmail');
  const phoneInput=$('profileVerifyMobile');
  const button=$('profileVerifyBtn');
  const status=$('profileVerifyStatus');

  // Fail clearly if the page markup and script ever drift apart again.
  if(!emailInput||!phoneInput||!button||!status){
    console.error('Profile verification page is missing a required control.');
    return;
  }

  const existing=(()=>{
    try{return JSON.parse(localStorage.getItem(key)||'null')}
    catch{return null}
  })();
  if(existing?.accessToken&&Date.now()<Number(existing.expiresAt||0)){
    location.replace('profile.html');
    return;
  }

  const api=async(body)=>{
    const response=await fetch('/api/user-access',{
      method:'POST',
      headers:{'Content-Type':'application/json','Accept':'application/json'},
      body:JSON.stringify(body),
      cache:'no-store'
    });
    const raw=await response.text();
    let data={};
    try{data=raw?JSON.parse(raw):{}}
    catch{}
    if(!response.ok||data.ok===false){
      throw new Error(data.error||raw.slice(0,240)||'Profile verification failed.');
    }
    return data;
  };

  emailInput.addEventListener('blur',()=>{emailInput.value=emailInput.value.trim().toLowerCase()});
  phoneInput.addEventListener('input',()=>{phoneInput.value=phoneInput.value.replace(/\D/g,'').slice(0,10)});
  const verify=async()=>{
    const email=emailInput.value.trim().toLowerCase();
    const phone=phoneInput.value.replace(/\D/g,'').slice(-10);
    emailInput.value=email;phoneInput.value=phone;
    if(!/^[a-z0-9._%+-]+@gmail\.com$/.test(email)){status.textContent='Please enter the Gmail address linked to your Master Registration.';emailInput.focus();return;}
    if(!/^\d{10}$/.test(phone)){status.textContent='Please enter the 10-digit mobile number linked to your Master Registration.';phoneInput.focus();return;}
    button.disabled=true;status.textContent='Securely verifying your registered Gmail address and mobile number…';
    try{const result=await api({email,phone});if(!result.accessToken||!result.master)throw new Error('We couldn’t open your profile right now. Please try again.');const expiresAt=Number(result.sessionExpiresAt||Date.now()+30*60*1000);localStorage.setItem(key,JSON.stringify({accessToken:result.accessToken,master:result.master,expiresAt}));status.textContent='VERIFIED • OPENING PROFILE…';location.replace('profile.html');}
    catch(error){status.textContent=error.message||'We couldn’t verify your details. Please check your registered Gmail address and mobile number.';button.disabled=false;}
  };
  button.addEventListener('click',verify);
  [emailInput,phoneInput].forEach(input=>input.addEventListener('keydown',event=>{if(event.key==='Enter')verify()}));
  const panel=$('jarvisPanel');
  const jarvisButton=$('jarvisBtn');
  const closeButton=$('jarvisClose');
  if(panel&&jarvisButton&&closeButton){
    jarvisButton.addEventListener('click',()=>{
      panel.classList.add('open');
      panel.setAttribute('aria-hidden','false');
    });
    closeButton.addEventListener('click',()=>{
      panel.classList.remove('open');
      panel.setAttribute('aria-hidden','true');
    });
    panel.addEventListener('click',event=>{
      if(event.target===panel)closeButton.click();
    });
    const routes={
      HOME:'site.html',
      EVENTS:'events.html',
      REGISTRATIONS:'registration.html',
      PROFILE:'profile-verification.html',
      BROCHURE:'brochure.html',
      CONTACTS:'contact.html'
    };
    panel.querySelectorAll('.jarvis-links button').forEach(link=>{
      link.addEventListener('click',()=>{
        const destination=routes[link.dataset.target];
        if(destination)location.href=destination;
      });
    });
  }

  emailInput.focus();
})();
