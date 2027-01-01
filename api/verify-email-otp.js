const {verifyOtp,signProof,ok,fail}=require('../lib/server');
module.exports=async(req,res)=>{try{
 if(req.method!=='POST')return fail(res,405,'Method not allowed');
 const email=String(req.body?.email||'').trim().toLowerCase(),code=String(req.body?.otp||'').trim();
 if(!/^[a-z0-9._%+-]+@gmail\.com$/.test(email)||!/^[0-9]{6}$/.test(code))return fail(res,400,'Please enter a valid Gmail address and the 6-digit verification code sent to it.');
 const valid=await verifyOtp('email',email,code);if(!valid)return fail(res,401,'That verification code is incorrect or has expired. Please check the code or request a new one.');
 const emailProof=await signProof('master_email_verified',{email},30*60*1000);
 return ok(res,{ok:true,email,emailProof,message:'Your Gmail address has been verified successfully.'});
}catch(e){console.error('verify-email-otp',e);return fail(res,500,'We couldn’t verify your Gmail address right now. Please try again shortly.');}};
