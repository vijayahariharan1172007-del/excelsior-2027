const {getSupabaseClient,supabase,ok,fail}=require('../lib/server');

module.exports=async(req,res)=>{
  try{
    if(req.method!=='POST')return fail(res,405,'Method not allowed');
    const header=String(req.headers?.authorization||req.headers?.Authorization||'');
    const match=header.match(/^Bearer\s+(.+)$/i);
    if(!match)return fail(res,401,'Admin sign-in required.');

    const client=await getSupabaseClient();
    const {data:userData,error:userError}=await client.auth.getUser(match[1]);
    const user=userData?.user;
    if(userError||!user?.email)return fail(res,401,'Admin session is invalid or expired.');

    const admin=await supabase.from('admin_accounts')
      .select('email,enabled')
      .ilike('email',String(user.email).trim().toLowerCase())
      .eq('enabled',true)
      .maybeSingle();
    if(admin.error)throw admin.error;
    if(!admin.data)return fail(res,403,'This account is not authorised to scan EXCELSIOR QR codes.');

    const token=String(req.body?.token||'').trim().toLowerCase();
    if(!/^[A-F0-9]{48}$/.test(token))return fail(res,400,'Invalid QR secret key.');

    const credential=await supabase.from('qr_credentials')
      .select('master_id,qr_status')
      .eq('token',token)
      .maybeSingle();
    if(credential.error)throw credential.error;
    if(!credential.data||credential.data.qr_status!=='active')
      return fail(res,404,'QR key not found or has been revoked.');

    const master=await supabase.from('master_registrations')
      .select('master_id,full_name,email,phone')
      .eq('master_id',credential.data.master_id)
      .maybeSingle();
    if(master.error)throw master.error;
    if(!master.data)return fail(res,404,'The QR key is not linked to an active Master Registration.');

    return ok(res,{ok:true,masterId:master.data.master_id,name:master.data.full_name});
  }catch(error){
    console.error('resolve-qr-key failed:',error?.message||error);
    return fail(res,500,'Unable to resolve QR key.');
  }
};
