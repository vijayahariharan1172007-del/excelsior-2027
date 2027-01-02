const {getMailer,getRuntimeSecret,createOtp,ok,fail,renderEmailTemplate}=require('../lib/server');
module.exports=async(req,res)=>{try{
 if(req.method!=='POST')return fail(res,405,'Method not allowed');
 const email=String(req.body?.email||'').trim().toLowerCase();
 if(!/^[a-z0-9._%+-]+@gmail\.com$/.test(email))return fail(res,400,'Enter a valid Gmail address.');
 const mailer=await getMailer();if(!mailer)return fail(res,503,'Email verification is temporarily unavailable. Please contact the registration team for assistance.');
 const sender=String(await getRuntimeSecret('gmail_sender',process.env.GMAIL_SENDER||'')).trim();if(!sender)return fail(res,503,'Email verification is temporarily unavailable. Please contact the registration team for assistance.');
 const code=await createOtp('email',email);
 try{const template=await renderEmailTemplate('email-otp',{subject:"EXCELSIOR'27 — Gmail verification code",text:"Your EXCELSIOR'27 Gmail verification code is {{otp}}. It expires in 5 minutes. Do not share this code.",html:'<p>EXCELSIOR’27 Gmail verification</p><p>Your verification code is <strong style="font-size:24px">{{otp}}</strong>.</p><p>This code expires in 5 minutes. Do not share it with anyone.</p>'},{otp:code,email});await mailer.sendMail({from:"EXCELSIOR'27 Registration <"+sender+">",to:email,...template});}
 catch(e){console.error('Gmail OTP delivery failed',e?.code||'',e?.message||'');return fail(res,502,'We couldn’t deliver your verification code. Please check your Gmail address and try again shortly.');}
 return ok(res,{ok:true,message:'Your verification code has been sent. Please check your Gmail Inbox and Spam folder.'});
}catch(e){console.error('send-email-otp',e);return fail(res,e.status||500,e.status?e.message:'Unable to send Gmail OTP.');}};
