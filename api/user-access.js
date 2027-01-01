const {supabase,signProof,verifyProof,ok,fail}=require('../lib/server');
const digits=v=>String(v??'').replace(/\D/g,'').slice(-10);
function masterPayload(data){return {masterId:data.master_id,name:data.full_name,email:data.email,phone:data.phone,preRegistered:true,prePaymentStatus:data.pre_payment_status,preRegistrationStatus:data.pre_registration_status||'pending',officialGmailSent:!!data.official_gmail_sent_at,year:data.year||''};}
module.exports=async(req,res)=>{try{
 if(req.method!=='POST')return fail(res,405,'Method not allowed');
 const b=req.body||{};
 if(b.action==='validate_session'){
  const proof=await verifyProof(b.accessToken,'access');
  if(!proof?.masterId)return fail(res,401,'Your secure registration session has expired. Please verify your participant details again.');
  const {data,error}=await supabase.from('master_registrations').select('master_id,full_name,email,phone,year,pre_payment_status,pre_registration_status,official_gmail_sent_at').eq('master_id',String(proof.masterId)).maybeSingle();
  if(error)throw error;
  if(!data||data.full_name!==proof.name||digits(data.phone)!==digits(proof.phone)||String(data.email||'').toLowerCase()!==String(proof.email||'').toLowerCase())return fail(res,401,'This secure registration session is no longer valid. Please verify your participant details again.');
  return ok(res,{ok:true,sessionValid:true,master:masterPayload(data),sessionMinutes:30,sessionExpiresAt:Number(proof.exp)});
 }
 const email=String(b.email??b.gmail??'').trim().toLowerCase(),phone=digits(b.phone??b.mobile??b.registeredMobile??b.registered_mobile);
 if(!/^[a-z0-9._%+-]+@gmail\.com$/.test(email)||!/^\d{10}$/.test(phone))return fail(res,400,'Please enter the Gmail address and 10-digit mobile number linked to your Master Registration.');
 const {data:master,error}=await supabase.from('master_registrations').select('master_id,full_name,email,phone,year,pre_payment_status,pre_registration_status,official_gmail_sent_at').eq('email',email).maybeSingle();
 if(error)throw error;
 if(!master||digits(master.phone)!==phone)return fail(res,401,'We couldn’t match those details to a Master Registration. Please check your registered Gmail address and mobile number, then try again.');
 const sessionMinutes=30,sessionExpiresAt=Date.now()+sessionMinutes*60000;
 const accessToken=await signProof('access',{masterId:master.master_id,name:master.full_name,email:master.email,phone:master.phone},sessionMinutes*60000);
 return ok(res,{ok:true,accessToken,master:masterPayload(master),sessionMinutes,sessionExpiresAt});
}catch(e){console.error(e);return fail(res,500,'We couldn’t verify your participant details at the moment. Please try again shortly.')}};
