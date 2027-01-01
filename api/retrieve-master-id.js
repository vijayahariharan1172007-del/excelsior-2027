const crypto=require('crypto');
const {supabase,ok,fail}=require('../lib/server');
const normalizePhone=v=>String(v??'').replace(/\D/g,'').slice(-10);
const normalizeEmail=v=>String(v??'').trim().toLowerCase();
const hash=v=>crypto.createHash('sha256').update(String(v)).digest('hex');
const ipOf=req=>{
 const h=req.headers||{};
 const raw=h['x-nf-client-connection-ip']||h['x-forwarded-for']||h['client-ip']||'';
 return String(raw).split(',')[0].trim().slice(0,100)||'unknown';
};
async function countRecent(destination,kind,minutes){
 const since=new Date(Date.now()-minutes*60000).toISOString();
 const q=await supabase.from('user_auth_events').select('id',{count:'exact',head:true}).eq('destination',destination).eq('kind',kind).gt('created_at',since);
 if(q.error)throw q.error;
 return Number(q.count||0);
}
module.exports=async(req,res)=>{
 try{
  if(req.method!=='POST')return fail(res,405,'Method not allowed');
  const b=req.body||{},email=normalizeEmail(b.email),phone=normalizePhone(b.phone||b.mobile);
  if(!/^[a-z0-9._%+-]+@gmail\.com$/.test(email)||phone.length!==10)
   return fail(res,400,'Enter your registered Gmail address and 10-digit mobile number.');
  const ipHash=hash('ip:'+ipOf(req)),pairHash=hash('recovery:'+email+':'+phone);
  const [pairAttempts,ipAttempts]=await Promise.all([
   countRecent(pairHash,'master_recovery_attempt',15),
   countRecent(ipHash,'master_recovery_ip_attempt',60)
  ]);
  if(pairAttempts>=5||ipAttempts>=20)
   return fail(res,429,'Too many recovery attempts. Please try again later.');
  const audit=await supabase.from('user_auth_events').insert([
   {destination:pairHash,kind:'master_recovery_attempt',success:false},
   {destination:ipHash,kind:'master_recovery_ip_attempt',success:false}
  ]).select('id');
  if(audit.error)throw audit.error;
  const {data,error}=await supabase.from('master_registrations')
   .select('master_id,full_name,email,phone').eq('email',email).limit(2);
  if(error)throw error;
  const match=data?.length===1&&normalizeEmail(data[0].email)===email&&normalizePhone(data[0].phone)===phone?data[0]:null;
  if(!match)return fail(res,401,'Unable to verify those details. Check your registered Gmail and mobile number, then try again.');
  const ids=(audit.data||[]).map(x=>x.id).filter(Boolean);
  if(ids.length){
   const marked=await supabase.from('user_auth_events').update({success:true}).in('id',ids);
   if(marked.error)console.error('Recovery success audit update failed:',marked.error.message);
  }
  return ok(res,{ok:true,masterId:match.master_id,name:match.full_name});
 }catch(e){
  console.error('Master ID recovery failed:',e?.message||e);
  return fail(res,500,'Unable to process recovery right now. Please try again later.');
 }
};