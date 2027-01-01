const {getMailer,getRuntimeSecret,createOtp,ok,fail}=require('../lib/server');
module.exports=async(req,res)=>{try{
 if(req.method!=='POST')return fail(res,405,'Method not allowed');
 const email=String(req.body?.email||'').trim().toLowerCase();
 if(!/^[a-z0-9._%+-]+@gmail\.com$/.test(email))return fail(res,400,'Enter a valid Gmail address.');
 const mailer=await getMailer();if(!mailer)return fail(res,503,'Gmail sender or App Password is not configured.');
 const sender=String(await getRuntimeSecret('gmail_sender',process.env.GMAIL_SENDER||'')).trim();if(!sender)return fail(res,503,'Gmail sender address is not configured.');
 const code=await createOtp('email',email);
 try{await mailer.sendMail({from:"EXCELSIOR'27 Registration <"+sender+">",to:email,subject:"EXCELSIOR'27 — Gmail verification code",text:"Your EXCELSIOR'27 Gmail verification code is "+code+". It expires in 5 minutes. Do not share this code.",html:'<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:28px;background:#101820;color:#fff;border-radius:14px"><h2 style="color:#8cff9e">EXCELSIOR’27</h2><p>Your Gmail verification code is:</p><div style="font-size:32px;font-weight:800;letter-spacing:8px;padding:18px;background:#fff;color:#102b60;text-align:center;border-radius:8px">'+code+'</div><p>This code expires in 5 minutes. Do not share it with anyone.</p></div>'});}
 catch(e){console.error('Gmail OTP delivery failed',e?.code||'',e?.message||'');return fail(res,502,'Could not deliver the Gmail OTP. Please check the address and try again.');}
 return ok(res,{ok:true,message:'Gmail OTP sent. Check your inbox and spam folder.'});
}catch(e){console.error('send-email-otp',e);return fail(res,e.status||500,e.status?e.message:'Unable to send Gmail OTP.');}};
