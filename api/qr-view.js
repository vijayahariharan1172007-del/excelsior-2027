const {supabase,ok,fail,verifyProof}=require('../lib/server');
module.exports=async(req,res)=>{
 try{
  if(req.method!=='POST')return fail(res,405,'Method not allowed');
  res.setHeader?.('Cache-Control','no-store, private, max-age=0');
  const view=String(req.body?.view||'');
  const proof=await verifyProof(view,'qr-view');
  if(!proof?.masterId)return fail(res,401,'This QR link is invalid or has expired. Request a new registration email.');
  const {data,error}=await supabase.from('qr_credentials').select('token').eq('master_id',String(proof.masterId)).eq('qr_status','active').maybeSingle();
  if(error)throw error;
  if(!data?.token)return fail(res,404,'QR credential is unavailable. Contact the registration team.');
  return ok(res,{ok:true,qrToken:data.token});
 }catch(e){
  console.error('QR view failed:',e?.message||e);
  return fail(res,500,'Unable to load this QR code. Please try again.');
 }
};
