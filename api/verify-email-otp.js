const {verifyOtp,signProof,ok,fail}=require('../lib/server');
module.exports=async(req,res)=>{try{
 if(req.method!=='POST')return fail(res,405,'Method not allowed');
 const email=String(req.body?.email||'').trim().toLowerCase(),code=String(req.body?.otp||'').trim();
 if(!/^[a-z0-9._%+-]+@gmail\\.com$/.test(email)||!/^[0-9]{6}$/.test(code))return fail(res,400,'Enter the valid Gmail address and 6-digit OTP.');
 const valid=await verifyOtp('email',email,code);if(!valid)return fail(res,401,'Incorrect or expired OTP. Request a new code and try again.');
 const emailProof=await signProof('master_email_verified',{email},30*60*1000);
 return ok(res,{ok:true,email,emailProof,message:'Gmail verified successfully.'});
}catch(e){console.error('verify-email-otp',e);return fail(res,500,'Unable to verify Gmail OTP.');}};
