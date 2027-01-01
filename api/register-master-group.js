const crypto=require('crypto');

const {supabase,ok,fail,getMailer,getRuntimeSecret,verifyProof,queueEmail}=require('../lib/server');
async function getPreRegistrationFee(){
 const r=await supabase.from('registration_portals').select('fee,enabled').eq('key','pre-registration').maybeSingle();
 if(r.error)throw r.error;
 if(!r.data||r.data.enabled===false)throw Object.assign(new Error('Master Registration is currently unavailable.'),{status:503});
 const fee=Number(r.data.fee);
 if(!Number.isFinite(fee)||fee<0)throw new Error('Master Registration fee is not configured correctly.');
 return fee;
}
async function getPaymentUpiId(){const r=await supabase.from('system_settings').select('value_json').eq('key','payment_upi_id').maybeSingle();if(r.error)throw r.error;const value=r.data?.value_json;return typeof value==='string'?value:String(value?.upi_id||'').trim();}
const normalizePhone=v=>String(v??'').replace(/\D/g,'').slice(-10);
const normalizeEmail=v=>String(v??'').trim().toLowerCase();
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const years=new Set(['1st Year','2nd Year','3rd Year','4th Year','Intern']);
function cleanParticipants(input){
 if(!Array.isArray(input)||input.length<1||input.length>5)throw Object.assign(new Error('Add between 1 and 5 participants.'),{status:400});
 const seenEmail=new Set(),seenPhone=new Set();
 return input.map((p,i)=>{
  const name=String(p?.name||'').trim(),email=normalizeEmail(p?.email),phone=normalizePhone(p?.phone),year=String(p?.year||'').trim();
  if(name.length<2||name.length>120)throw Object.assign(new Error('Enter a valid name for participant '+(i+1)+'.'),{status:400});
  if(!/^[a-z0-9._%+-]+@gmail\.com$/.test(email))throw Object.assign(new Error('Enter a valid Gmail address for participant '+(i+1)+'.'),{status:400});
  if(!/^\d{10}$/.test(phone))throw Object.assign(new Error('Enter a valid 10-digit mobile number for participant '+(i+1)+'.'),{status:400});
  if(!years.has(year))throw Object.assign(new Error('Select the year for participant '+(i+1)+'.'),{status:400});
  if(seenEmail.has(email)||seenPhone.has(phone))throw Object.assign(new Error('Duplicate Gmail or mobile number found inside this form.'),{status:409});
  seenEmail.add(email);seenPhone.add(phone);
  return {name,email,phone:'+91'+phone,year,emailProof:String(p?.emailProof||'')};
 });
}
async function inspectParticipants(people,feePerPerson){
 const emails=people.map(p=>p.email),phones=[...new Set(people.flatMap(p=>[p.phone,normalizePhone(p.phone)]))];
 const [byEmail,byPhone]=await Promise.all([
  supabase.from('master_registrations').select('master_id,full_name,email,phone').in('email',emails),
  supabase.from('master_registrations').select('master_id,full_name,email,phone').in('phone',phones)
 ]);
 if(byEmail.error)throw byEmail.error;if(byPhone.error)throw byPhone.error;
 const emailMap=new Map((byEmail.data||[]).map(r=>[normalizeEmail(r.email),r]));
 const phoneMap=new Map((byPhone.data||[]).map(r=>[normalizePhone(r.phone),r]));
 const results=people.map((p,i)=>{
  const e=emailMap.get(p.email)||null,ph=phoneMap.get(normalizePhone(p.phone))||null;
  if(e||ph){
   if(e&&ph&&e.master_id===ph.master_id)return {index:i,status:'existing',masterId:e.master_id};
   return {index:i,status:'conflict'};
  }
  return {index:i,status:'new'};
 });
 if(results.some(r=>r.status==='conflict'))throw Object.assign(new Error('Some Gmail/mobile details partially match an existing registration. Check the details or contact the registration team.'),{status:409});
 const newCount=results.filter(r=>r.status==='new').length;
 return {results,newCount,total:newCount*feePerPerson};
}
async function sendConfirmations(people,mailer){
 const queuePending=async reason=>{for(const p of people){try{await queueEmail({to:p.email,subject:"EXCELSIOR'27 — Master Registration successful",text:"Hello "+p.name+",\n\nYour EXCELSIOR'27 Master Registration is complete. Your Master ID is "+p.masterId+". Use your registered Gmail and mobile number to access event registration and your profile.\n\nThank you.",html:'<p>Hello '+esc(p.name)+',</p><p>Your EXCELSIOR’27 Master Registration is complete.</p><p><strong>Master ID: '+esc(p.masterId)+'</strong></p><p>Use your registered Gmail and mobile number to access event registration and your profile.</p>',category:'master-registration',metadata:{masterId:p.masterId},lastError:reason});}catch(queueError){console.error('Unable to queue Master Registration email',queueError?.message||queueError)}}};
 if(!mailer){const reason='Gmail sender or App Password is not configured.';await queuePending(reason);return {sent:0,failed:people.length,reason};}
 const sender=String(await getRuntimeSecret('gmail_sender',process.env.GMAIL_SENDER||'')).trim();
 if(!sender){const reason='Gmail sender address is missing.';await queuePending(reason);return {sent:0,failed:people.length,reason};}
 try{await mailer.verify();}catch(e){
  console.error('Gmail SMTP verification failed:',e?.code||'unknown',e?.message||'');
  const reason=e?.code==='EAUTH'?'Gmail rejected the sender credentials. Check the Gmail App Password.':'Gmail SMTP connection failed. Check the sender settings.';
  await queuePending(reason);return {sent:0,failed:people.length,reason};
 }
 let sent=0,failed=0,reason='';
 for(const p of people){
  try{
   const credential=await supabase.from('qr_credentials').select('token').eq('master_id',p.masterId).eq('qr_status','active').maybeSingle();
   if(credential.error)throw credential.error;
   if(!credential.data?.token)throw new Error('QR credential is not available for this Master ID.');
    const base=String(await getRuntimeSecret('public_base_url',process.env.PUBLIC_BASE_URL||process.env.URL||'')).trim().replace(/\/$/,'');
   if(!base)throw new Error('Public website URL is not configured for QR links.');
   const qrLink=base+'/qr-display.html?token='+encodeURIComponent(credential.data.token);
   await mailer.sendMail({
    from:`EXCELSIOR'27 Registration <${sender}>`,
    to:p.email,
    subject:"EXCELSIOR'27 — Master Registration successful",
    text:"Hello "+p.name+",\n\nYour EXCELSIOR'27 Master Registration has been successfully completed.\nYour Master ID is "+p.masterId+". Your secure participant QR is available through the private link below. Keep this link private and show the QR only to an authorised EXCELSIOR’27 event administrator when requested.\nView your participant QR: "+qrLink+"\n\nUse this registered Gmail address and mobile number to access event registration and your participant profile.\n\nThank you for registering with EXCELSIOR’27.",
    html:'<p>EXCELSIOR’27 — Master Registration successful</p><p>Hello '+esc(p.name)+',</p><p>Your Master Registration is complete.</p><p><strong>Master ID: '+esc(p.masterId)+'</strong></p><p>Your secure participant QR is available through the private link below. Keep this link private and show the QR only to an authorised EXCELSIOR’27 event administrator when requested.</p><p><a href="'+qrLink+'">View your participant QR</a></p><p>Use this registered Gmail address and mobile number to access event registration and your participant profile.</p><p>Thank you for registering with EXCELSIOR’27.</p>',
   });sent++;
  }catch(e){failed++;reason=e?.code==='EAUTH'?'Gmail rejected the sender credentials. Check the Gmail App Password.':'Gmail could not deliver one or more confirmation emails.';try{await queueEmail({to:p.email,subject:"EXCELSIOR'27 — Master Registration successful",text:"Hello "+p.name+",\n\nYour EXCELSIOR'27 Master Registration is complete. Your Master ID is "+p.masterId+". Use your registered Gmail and mobile number to access your profile and event registration.\n\nThank you.",html:'<p>Hello '+esc(p.name)+',</p><p>Your EXCELSIOR’27 Master Registration is complete.</p><p><strong>Master ID: '+esc(p.masterId)+'</strong></p><p>Use your registered Gmail and mobile number to access your profile and event registration.</p>',category:'master-registration',metadata:{masterId:p.masterId},lastError:e?.message||reason});}catch(queueError){console.error('Unable to queue failed Master Registration email',queueError?.message||queueError)}console.error('group pre-registration email failed',p.email,e?.code||'unknown',e?.message||'')}
 }
 return {sent,failed,reason};
}

module.exports=async(req,res)=>{
 try{
  if(req.method!=='POST')return fail(res,405,'Method not allowed');
  const body=req.body||{},people=cleanParticipants(body.participants);
  const ctrl=await supabase.from('site_controls').select('global_registration,public_portal').eq('id',1).maybeSingle();
  if(ctrl.data?.global_registration==='closed')return fail(res,403,'Master Registration is currently closed. Please check the event website for updates from the organising team.');
  if(ctrl.data?.public_portal==='maintenance')return fail(res,503,'The registration portal is temporarily undergoing maintenance. Please try again shortly.');
  const pre=await supabase.from('registration_portals').select('enabled').eq('key','pre-registration').maybeSingle();
  if(!pre.data||!pre.data.enabled)return fail(res,503,'Master Registration is temporarily unavailable. Please try again later.');
  const feePerPerson=await getPreRegistrationFee();
  const inspected=await inspectParticipants(people,feePerPerson);
  if(body.action==='check'){const upiId=inspected.total>0?await getPaymentUpiId():null;return ok(res,{ok:true,results:inspected.results.map(({index,status})=>({index,status})),newCount:inspected.newCount,total:inspected.total,feePerPerson,upiId});}
  if(body.action!=='submit')return fail(res,400,'Unsupported registration action.');
  const expected=Number(body.expectedTotal);
  if(!Number.isInteger(expected)||expected!==inspected.total)return fail(res,409,'The registration details or fee have changed since your last check. Please review the updated participant status and amount before continuing.');
  const utr=String(body.utr||'').trim();
  if(inspected.total>0&&!/^[A-Za-z0-9\-/]{6,40}$/.test(utr))return fail(res,400,'Please enter the 6–40 character UPI transaction reference (UTR) shown in your payment app.');
  const newPeople=people.filter((p,i)=>inspected.results[i].status==='new');
  for(const p of newPeople){const proof=await verifyProof(p.emailProof,'master_email_verified');if(!proof||String(proof.email||'').toLowerCase()!==p.email)return fail(res,403,'Please verify the Gmail address of every new participant using the one-time code sent to that address before completing Master Registration.');}
  const rows=[];const newIds=new Map();const generatedIds=new Set();
  for(const p of newPeople){
   let masterId='',found=false;
   for(let attempt=0;attempt<12;attempt++){
    const candidate='EX26-'+String(crypto.randomInt(0,1000000)).padStart(6,'0');
    const exists=await supabase.from('master_registrations').select('id').eq('master_id',candidate).maybeSingle();
    if(exists.error)throw exists.error;
    if(!exists.data&&!generatedIds.has(candidate)){masterId=candidate;generatedIds.add(candidate);found=true;break}
   }
   if(!found)throw new Error('Unable to generate a unique registration reference. Please try again.');
   newIds.set(p.email,masterId);rows.push({master_id:masterId,full_name:p.name,email:p.email,phone:p.phone,year:p.year,pre_utr:utr||null,pre_payment_status:'submitted',pre_registration_status:'approved',pre_approved_at:new Date().toISOString(),pre_approved_by:'auto-approval: UTR submitted',email_verified:true,phone_verified:false});
  }
  if(rows.length){
   const inserted=await supabase.from('master_registrations').insert(rows);
   if(inserted.error){if(inserted.error.code==='23505')return fail(res,409,'One of the participants may have completed registration in another session. Please refresh the page and review the participant details before trying again.');throw inserted.error}
  }
  const registeredPeople=people.map((p,i)=>({...p,masterId:newIds.get(p.email)||inspected.results[i].masterId}));
  const mailer=await getMailer();
  const emailResult=await sendConfirmations(registeredPeople,mailer);
  return ok(res,{ok:true,registeredCount:people.length,newCount:newPeople.length,existingCount:people.length-newPeople.length,emailSentCount:emailResult.sent,emailFailedCount:emailResult.failed,emailFailureReason:emailResult.reason||null,feePaid:inspected.total,registrationComplete:true});
 }catch(e){
  console.error('register-master-group',e);
  return fail(res,e.status||500,e.status?e.message:'We couldn’t complete the group Master Registration. Please review the details and try again.');
 }
};