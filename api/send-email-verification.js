const {supabase,getMailer,createEmailVerification,ok,fail,getRuntimeSetting,getRuntimeSecret,renderEmailTemplate}=require('../lib/server');
function mailFailure(error){
  const code=String(error?.code||'').toUpperCase();
  if(code==='EAUTH'||code==='AUTHENTICATIONFAILED')return 'Gmail rejected the sender credentials. Check the Gmail address and 16-character App Password in Master Admin → Service Setup.';
  if(code==='ETIMEDOUT'||code==='ESOCKET'||code==='ECONNECTION')return 'Could not connect to Gmail. Check Netlify network/runtime and try again.';
  if(code==='EENVELOPE'||code==='EINVALIDRecipient')return 'Gmail rejected the recipient address.';
  return 'Gmail could not send the message. Check the sender configuration and server logs.';
}
module.exports=async(req,res)=>{try{
  if(req.method!=='POST')return fail(res,405,'Method not allowed');
  const email=String(req.body?.email||'').trim().toLowerCase();
  if(!/^[a-z0-9._%+-]+@gmail\.com$/.test(email))return fail(res,400,'Valid Gmail address required');
  if(!(await getRuntimeSetting('gmail_verification_enabled',true)))return fail(res,503,'Gmail verification is currently disabled by Master Admin.');
  const mailer=await getMailer();
  if(!mailer)return fail(res,503,'Gmail sender or App Password is missing. Configure both in Master Admin → Service Setup, or add GMAIL_SENDER and GMAIL_APP_PASSWORD to Netlify environment variables.');
  const sender=String(await getRuntimeSecret('gmail_sender',process.env.GMAIL_SENDER||'')).trim();
  const signingSecret=String(await getRuntimeSecret('email_verification_secret',process.env.EMAIL_VERIFICATION_SECRET||'')).trim();
  if(!signingSecret)return fail(res,503,'Email verification signing secret is missing. Set EMAIL_VERIFICATION_SECRET in Netlify or email_verification_secret in Master Admin → Service Setup.');
  const base=String(await getRuntimeSetting('public_base_url',process.env.PUBLIC_BASE_URL||'')).trim().replace(/\/$/,'');
  if(!base)return fail(res,503,'Public website URL is not configured. Set PUBLIC_BASE_URL in Netlify or public_base_url in Master Admin → Service Setup.');
  try{await mailer.verify();}catch(error){console.error('Gmail SMTP verification failed:',error?.code||'unknown',error?.message||'');return fail(res,503,mailFailure(error));}
  const since=new Date(Date.now()-10*60*1000).toISOString();
  const recent=await supabase.from('user_auth_events').select('id',{count:'exact',head:true}).eq('destination',email).eq('kind','email_verification_request').gt('created_at',since);
  if(recent.error)throw recent.error;
  if((recent.count||0)>=3)return fail(res,429,'Too many Gmail verification requests. Try again later.');
  const token=await createEmailVerification(email);
  const link=base+'/api/verify-email-link?token='+encodeURIComponent(token);
  try{
    const template=await renderEmailTemplate('gmail-verification',{
      subject:"EXCELSIOR'27 — Verify your Gmail",
      html:'<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:28px;background:#090d0b;color:#fff"><h1>EXCELSIOR’27</h1><h2>VERIFY YOUR GMAIL</h2><p>Click the button below to confirm that you can access this Gmail account.</p><p><a href="{{verification_link}}" style="display:inline-block;padding:14px 22px;background:#79ff8c;color:#061008;text-decoration:none;font-weight:700;border-radius:4px">VERIFY GMAIL</a></p><p>This link expires in 15 minutes and can be used once.</p></div>',
      text:"Verify your EXCELSIOR’27 Gmail here: {{verification_link}}\\nThis link expires in 15 minutes and can be used once."
    },{verification_link:link,email});
    await mailer.sendMail({from:"EXCELSIOR'27 <"+sender+">",to:email,...template});
  }catch(error){console.error('Gmail verification email send failed:',error?.code||'unknown',error?.message||'');return fail(res,502,mailFailure(error));}
  const audit=await supabase.from('user_auth_events').insert({destination:email,kind:'email_verification_request',success:true});
  if(audit.error)console.error('Gmail email sent but audit event failed:',audit.error.message);
  return ok(res,{ok:true,message:'Verification email sent. Check Inbox and Spam.'});
}catch(e){console.error('send-email-verification failed:',e?.code||'unknown',e?.message||e);return fail(res,500,'Unable to process Gmail verification request. Please try again or contact the registration team.')}};
