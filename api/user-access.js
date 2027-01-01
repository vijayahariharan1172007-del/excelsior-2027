const {supabase,signProof,verifyProof,ok,fail}=require('../lib/server');
const digits=v=>String(v??'').replace(/\D/g,'').slice(-10);
function masterPayload(data){return {masterId:data.master_id,name:data.full_name,email:data.email,phone:data.phone,preRegistered:true,prePaymentStatus:data.pre_payment_status,preRegistrationStatus:data.pre_registration_status||'pending',officialGmailSent:!!data.official_gmail_sent_at,year:data.year||''};}
module.exports=async(req,res)=>{try{
 if(req.method!=='POST')return fail(res,405,'Method not allowed');
 let b=req.body||{};
 if(typeof b==='string'){try{b=JSON.parse(b)}catch{b={}}}
 if(b.action==='validate_session'){
  const proof=await verifyProof(b.accessToken,'access');
  if(!proof?.masterId)return fail(res,401,'Registration access session expired.');
  const {data,error}=await supabase.from('master_registrations').select('master_id,full_name,email,phone,year,pre_payment_status,pre_registration_status,official_gmail_sent_at').eq('master_id',String(proof.masterId)).maybeSingle();
  if(error)throw error;
  if(!data||data.full_name!==proof.name||digits(data.phone)!==digits(proof.phone))return fail(res,401,'Registration access session is no longer valid.');
  return ok(res,{ok:true,sessionValid:true,master:masterPayload(data),sessionMinutes:30,sessionExpiresAt:Number(proof.exp)});
 }
 const masterId=String(b.masterId??b.master_id??'').trim().toUpperCase();
 const phone=digits(b.phone??b.mobile??b.registeredMobile??b.registered_mobile);
 if(!/^EX26-\d{6}$/.test(masterId)||!/^\d{10}$/.test(phone))
  return fail(res,400,'Enter your EXCELSIOR Master ID and registered 10-digit mobile number.');
 const {data:master,error}=await supabase.from('master_registrations')
  .select('master_id,full_name,email,phone,year,pre_payment_status,pre_registration_status,official_gmail_sent_at')
  .eq('master_id',masterId).maybeSingle();
 if(error)throw error;
 if(!master||String(master.email||'').trim().toLowerCase()!==email||digits(master.phone)!==phone)
  return fail(res,401,'Registered Gmail or mobile number is incorrect. Please check and try again.');
 const sessionMinutes=30,sessionExpiresAt=Date.now()+sessionMinutes*60000;
 const accessToken=await signProof('access',{masterId:master.master_id,name:master.full_name,phone:master.phone},sessionMinutes*60000);
 return ok(res,{ok:true,accessToken,master:masterPayload(master),sessionMinutes,sessionExpiresAt});
}catch(e){console.error(e);return fail(res,500,'Unable to verify registration identity')}};
