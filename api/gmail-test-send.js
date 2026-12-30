const {ok,fail,getMailer,getRuntimeSecret}=require('../lib/server');
const QRCode=require('qrcode');
const crypto=require('crypto');

function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function emailValid(v){return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v||''));}
function safeEqual(a,b){const x=Buffer.from(String(a||'')),y=Buffer.from(String(b||''));return x.length===y.length&&crypto.timingSafeEqual(x,y);}
function eventCard(code,email){
 return '<!doctype html><html><body style="margin:0;background:#081323;padding:28px 12px;font-family:Arial,Helvetica,sans-serif;color:#14264a"><div style="max-width:560px;margin:0 auto;background:#fff;border-radius:22px;overflow:hidden;border:1px solid #d9e5fa"><div style="height:7px;background:linear-gradient(90deg,#e54a63,#2458d7,#44c5ed)"></div><div style="padding:30px 26px 12px;text-align:center"><div style="font-size:11px;letter-spacing:4px;color:#5072b4;font-weight:700">EPISTEME PRESENTS</div><div style="font-size:30px;line-height:1.1;font-weight:900;letter-spacing:2px;color:#173b88;margin-top:12px">EXCELSIOR’27</div><div style="font-size:12px;letter-spacing:3px;color:#d1445a;margin-top:8px">PARTICIPANT ACCESS CARD</div></div><div style="margin:20px 24px 0;padding:24px 18px;background:#f2f6ff;border:1px solid #dce6fb;border-radius:16px;text-align:center"><div style="font-size:11px;letter-spacing:2px;color:#64748b;font-weight:700">YOUR 10-DIGIT ACCESS CODE</div><div style="font-size:30px;font-weight:800;letter-spacing:5px;color:#173b88;margin:14px 0 18px">'+esc(code)+'</div><img src="cid:excelsior-access-qr" width="220" height="220" alt="QR code containing the 10-digit access code" style="display:block;width:220px;height:220px;max-width:100%;margin:0 auto;background:#fff;padding:10px;border-radius:12px;border:1px solid #dbe3f1"><div style="font-size:12px;color:#53627c;margin-top:14px">Scan this QR code to read your access code.</div></div><div style="padding:22px 28px 28px;text-align:center"><div style="font-size:13px;line-height:1.7;color:#66738a">This is a test message from the EXCELSIOR’27 Gmail delivery utility. Keep the code private and do not forward this card.</div><div style="font-size:10px;letter-spacing:2px;color:#9aa6bb;margin-top:22px">AUTOMATED EMAIL TEST · '+esc(email)+'</div></div></div></body></html>';
}
module.exports=async function handler(req,res){
 try{
  if(req.method!=='POST')return fail(res,405,'Use POST for this test utility.');
  const body=req.body||{};
  const expected=String(process.env.GMAIL_TEST_TOKEN||'');
  if(!expected)return fail(res,503,'GMAIL_TEST_TOKEN is not configured in Netlify yet.');
  if(!safeEqual(body.accessKey,expected))return fail(res,403,'Test access key is incorrect.');
  const email=String(body.email||'').trim();
  const code=String(body.code||'').trim();
  if(!emailValid(email))return fail(res,400,'Enter a valid recipient Gmail address.');
  if(!/^\d{10}$/.test(code))return fail(res,400,'Enter exactly 10 digits. Do not include spaces.');
  const qr=await QRCode.toBuffer(code,{errorCorrectionLevel:'H',type:'png',width:440,margin:2,color:{dark:'#102b60',light:'#ffffff'}});
  if(body.action==='preview')return ok(res,{ok:true,qr:'data:image/png;base64,'+qr.toString('base64'),code});
  if(body.action!=='send')return fail(res,400,'Choose preview or send.');
  const mailer=await getMailer();
  if(!mailer)return fail(res,503,'Gmail is not configured. Check GMAIL_SENDER and GMAIL_APP_PASSWORD.');
  const sender=String(await getRuntimeSecret('gmail_sender',process.env.GMAIL_SENDER||'')).trim();
  if(!sender)return fail(res,503,'GMAIL_SENDER is missing.');
  try{await mailer.verify();}catch(e){console.error('Gmail test verification failed:',e?.code||'',e?.message||'');return fail(res,502,e?.code==='EAUTH'?'Gmail authentication failed. Check the 16-character App Password and sender Gmail.':'Gmail SMTP connection failed. Check Gmail settings and try again.');}
  const html=eventCard(code,email);
  const text="EXCELSIOR’27 participant access card\n10-digit code: "+code+"\nThe attached QR code contains exactly this code.";
  const result=await mailer.sendMail({from:"EXCELSIOR’27 <"+sender+">",to:email,subject:"EXCELSIOR’27 — Participant Access Card (Gmail Test)",text,html,attachments:[{filename:'excelsior-access-qr.png',content:qr,contentType:'image/png',cid:'excelsior-access-qr',contentDisposition:'inline'}]});
  return ok(res,{ok:true,sent:true,to:email,messageId:result.messageId||null,accepted:result.accepted||[],rejected:result.rejected||[]});
 }catch(e){console.error('Gmail test utility failed:',e?.code||'',e?.message||e);return fail(res,500,e?.code==='EAUTH'?'Gmail authentication failed. Check the Gmail App Password.':'Unable to send the test email. Check Netlify function logs for details.');}
};