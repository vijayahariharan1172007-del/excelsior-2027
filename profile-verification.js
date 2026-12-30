(()=>{
  const $=id=>document.getElementById(id);
  const key='exc_portal_access';
  const masterInput=$('profileVerifyMaster');
  const phoneInput=$('profileVerifyMobile');
  const button=$('profileVerifyBtn');
  const status=$('profileVerifyStatus');

  // Fail clearly if the page markup and script ever drift apart again.
  if(!masterInput||!phoneInput||!button||!status){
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

  masterInput.addEventListener('input',()=>{
    masterInput.value=masterInput.value.toUpperCase().replace(/\s/g,'').slice(0,11);
  });
  phoneInput.addEventListener('input',()=>{
    phoneInput.value=phoneInput.value.replace(/\D/g,'').slice(0,10);
  });

  const verify=async()=>{
    const masterId=masterInput.value.trim().toUpperCase();
    const phone=phoneInput.value.replace(/\D/g,'').slice(-10);
    masterInput.value=masterId;
    phoneInput.value=phone;

    if(!/^EX26-\d{6}$/.test(masterId)){
      status.textContent='ENTER A VALID MASTER ID (EX26-000000).';
      masterInput.focus();
      return;
    }
    if(!/^\d{10}$/.test(phone)){
      status.textContent='ENTER YOUR REGISTERED 10-DIGIT MOBILE NUMBER.';
      phoneInput.focus();
      return;
    }

    button.disabled=true;
    status.textContent='VERIFYING MASTER ID AND MOBILE NUMBER…';
    try{
      const result=await api({masterId,phone});
      if(!result.accessToken||!result.master){
        throw new Error('PROFILE ACCESS COULD NOT BE CREATED. PLEASE TRY AGAIN.');
      }
      const expiresAt=Number(result.sessionExpiresAt||Date.now()+30*60*1000);
      localStorage.setItem(key,JSON.stringify({
        accessToken:result.accessToken,
        master:result.master,
        expiresAt
      }));
      status.textContent='VERIFIED • OPENING PROFILE…';
      location.replace('profile.html');
    }catch(error){
      status.textContent=error.message||'MASTER ID OR MOBILE NUMBER COULD NOT BE VERIFIED.';
      button.disabled=false;
    }
  };

  button.addEventListener('click',verify);
  [masterInput,phoneInput].forEach(input=>{
    input.addEventListener('keydown',event=>{
      if(event.key==='Enter')verify();
    });
  });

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
      REGISTRATIONS:'registration-portals.html',
      PROFILE:'profile-verification.html',
      BROCHURE:'general-rules.html',
      CONTACTS:'contact.html'
    };
    panel.querySelectorAll('.jarvis-links button').forEach(link=>{
      link.addEventListener('click',()=>{
        const destination=routes[link.dataset.target];
        if(destination)location.href=destination;
      });
    });
  }

  masterInput.focus();
})();
