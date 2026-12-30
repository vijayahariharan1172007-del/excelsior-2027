const crypto=require('crypto');
const {supabase,ok,fail,verifyProof,getMailer,getRuntimeSecret}=require('../lib/server');
function digits(v){return String(v||'').replace(/\D/g,'').slice(-10)}
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
async function sendEventConfirmation(recipients,{eventTitle,eventKey,fee,abstractEligible,teamCount}){
 const unique=[...new Map(recipients.filter(x=>x.email).map(x=>[String(x.email).trim().toLowerCase(),x])).values()];
 if(!unique.length)return {sent:0,failed:0,reason:'No participant Gmail address was available.'};
 let mailer;
 try{mailer=await getMailer();}catch(e){console.error('Event confirmation mailer setup failed:',e?.message||e);return {sent:0,failed:unique.length,reason:'Gmail sender configuration could not be loaded.'};}
 if(!mailer)return {sent:0,failed:unique.length,reason:'Gmail sender or App Password is not configured.'};
 let sender='';try{sender=String(await getRuntimeSecret('gmail_sender',process.env.GMAIL_SENDER||'')).trim();}catch(e){console.error('Gmail sender lookup failed:',e?.message||e);return {sent:0,failed:unique.length,reason:'Gmail sender settings could not be read.'};}
 if(!sender)return {sent:0,failed:unique.length,reason:'Gmail sender address is missing.'};
 try{await mailer.verify();}catch(e){console.error('Event confirmation Gmail verification failed:',e?.code||'unknown',e?.message||'');return {sent:0,failed:unique.length,reason:e?.code==='EAUTH'?'Gmail rejected the sender credentials. Check the App Password.':'Gmail SMTP connection failed.'};}
 let sent=0,failed=0,reason='';
 for(const person of unique){
  try{
   const isPaid=Number(fee||0)>0;
   const subject="EXCELSIOR'27 — "+eventTitle+" registration received";
   const text="Hello "+(person.name||'Participant')+",\n\nYour registration for "+eventTitle+" has been received.\n"+(isPaid?'Your payment reference has been submitted and is awaiting organiser verification.\n':'No event registration payment is required.\n')+(abstractEligible?'Please submit the required event file through the EXCELSIOR’27 submission portal.\n':'')+"\nKeep your registered Gmail and mobile number for participant access.\n\nEPISTEME · EXCELSIOR’27";
   const html='<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:30px;background:#f5f8ff;color:#172b61;border:1px solid #dce5f6;border-radius:16px"><p style="font-size:12px;letter-spacing:3px;color:#2758bd;font-weight:700">EPISTEME · EXCELSIOR’27</p><h1 style="font-size:26px;color:#173d92;margin:18px 0 8px">REGISTRATION RECEIVED</h1><p>Hello '+esc(person.name||'Participant')+',</p><p>Your registration for <strong>'+esc(eventTitle)+'</strong> has been received.</p><p>'+(isPaid?'Your payment reference has been submitted and is awaiting organiser verification.':'No event registration payment is required.')+'</p>'+(abstractEligible?'<p>Please submit the required event file through the EXCELSIOR’27 submission portal.</p>':'')+'<p>Keep your registered Gmail and mobile number for participant access.</p><p style="margin-top:24px;color:#657392;font-size:12px">Registration reference: '+esc(eventKey)+' · '+esc(teamCount)+' participant(s)</p></div>';
   await mailer.sendMail({from:"EXCELSIOR'27 Registration <"+sender+">",to:person.email,subject,text,html});sent++;
  }catch(e){failed++;reason=e?.code==='EAUTH'?'Gmail rejected the sender credentials. Check the App Password.':'Gmail could not deliver one or more event confirmation emails.';console.error('Event confirmation email failed for',person.email,e?.code||'unknown',e?.message||'');}
 }
 return {sent,failed,reason};
}
module.exports=async(req,res)=>{try{
 if(req.method!=='POST')return fail(res,405,'Method not allowed');
 const ctrl=await supabase.from('site_controls').select('global_registration,public_portal').eq('id',1).maybeSingle();
 if(ctrl.data?.global_registration==='closed')return fail(res,403,'Registrations are currently closed.');
 if(ctrl.data?.public_portal==='maintenance')return fail(res,503,'Registration portal is under maintenance.');
 const b=req.body||{},id=String(b.masterId||'').trim().toUpperCase().replace(/\s+/g,''),name=String(b.name||'').trim(),phone=digits(b.phone),eventKey=String(b.eventKey||'').trim(),utr=String(b.utr||'').trim();
 const rawCustomFields=(b.customFields&&typeof b.customFields==='object'&&!Array.isArray(b.customFields))?b.customFields:{};const customFields={};
 for(const [k,v] of Object.entries(rawCustomFields)){const key=String(k||'').trim();if(!key||key.length>64)continue;if(Object.keys(customFields).length>=30)break;const value=typeof v==='string'?v.trim():String(v??'').trim();if(value.length>500)return fail(res,400,'A custom field value is too long');customFields[key]=value;}
 const access=await verifyProof(b.accessToken,'access');
 if(!access||access.masterId!==id||access.name!==name||digits(access.phone)!==phone)return fail(res,403,'Registration access verification expired. Please verify your registered Gmail and mobile number again.');
 const m=await supabase.from('master_registrations').select('*').eq('master_id',id).maybeSingle();if(!m.data||m.data.full_name!==name||digits(m.data.phone)!==phone)return fail(res,403,'Identity verification failed');
 const p=await supabase.from('registration_portals').select('*').eq('key',eventKey).eq('enabled',true).maybeSingle();if(!p.data)return fail(res,404,'Registration portal unavailable');
 if(eventKey==='pre-registration')return fail(res,400,'Use the pre-registration portal for Master ID creation.');
 const isFirstYear=String(m.data.year||'').trim()==='1st Year';
 if(isFirstYear&&eventKey!=='surprise-games')return fail(res,403,'First Year students can register only for SURPRISE GAMES.');
 if(eventKey==='surprise-games'&&!isFirstYear)return fail(res,403,'SURPRISE GAMES registration is free but available only to First Year MBBS students.');
 if(eventKey==='surprise-games'&&Number(p.data.fee||0)!==0)return fail(res,409,'SURPRISE GAMES must remain free of charge.');
 const abstractRequested=String(customFields.abstract_submission_requested||'').toLowerCase()==='true';
 const abstractEligible=p.data.requires_abstract===true||abstractRequested;
 if(p.data.fee>0){if(!/^[A-Za-z0-9\-\/]{6,40}$/.test(utr))return fail(res,400,'Enter a valid 6–40 character payment UTR / transaction reference');const sameUtr=await supabase.from('event_registrations').select('id').eq('utr',utr).limit(1);if(sameUtr.error)throw sameUtr.error;if(sameUtr.data?.length)return fail(res,409,'This payment UTR has already been submitted. Please check the transaction reference.');}
 const dup=await supabase.from('event_registrations').select('id').eq('master_id',id).eq('event_key',eventKey).maybeSingle();if(dup.data)return fail(res,409,'You are already registered for this event');
 let team=[];
 if(p.data.team){const rule=eventKey==='symposium-1'||eventKey==='symposium-2'?{min:4,max:4}:eventKey==='junior-quiz'?{min:3,max:3}:{min:2,max:6};const totalMembers=1+(Array.isArray(b.teamMembers)?b.teamMembers.length:0);if(totalMembers<rule.min||totalMembers>rule.max)return fail(res,400,`This event requires ${rule.min===rule.max?rule.min:rule.min+'–'+rule.max} total team members including the team leader.`);const seen=new Set([id]);for(const raw of b.teamMembers){const mid=String(raw?.masterId||'').trim().toUpperCase().replace(/\s+/g,''),mp=digits(raw?.phone);if(!/^EX26-\d{6}$/.test(mid)||!/^\d{10}$/.test(mp))return fail(res,400,'Every team member needs a valid Master ID and 10-digit mobile number');if(seen.has(mid))return fail(res,400,`Duplicate team member ID: ${mid}`);seen.add(mid);const q=await supabase.from('master_registrations').select('master_id,full_name,email,phone,year').eq('master_id',mid).maybeSingle();if(!q.data)return fail(res,400,`Invalid team member Master ID: ${mid}`);if(digits(q.data.phone)!==mp)return fail(res,400,`Mobile number does not match Master ID ${mid}`);if(String(q.data.year||'').trim()==='1st Year'&&eventKey!=='surprise-games')return fail(res,403,'First Year students can register only for SURPRISE GAMES.');team.push({masterId:mid,mobile:mp,name:q.data.full_name,email:q.data.email||'',year:q.data.year||''});}}
 if(p.data.team){const memberIds=[id,...team.map(x=>x.masterId)];const [mainRows,teamRows]=await Promise.all([supabase.from('event_registrations').select('master_id').eq('event_key',eventKey).in('master_id',memberIds),supabase.from('event_team_members').select('master_id').eq('event_key',eventKey).in('master_id',memberIds)]);if(mainRows.error)throw mainRows.error;if(teamRows.error)throw teamRows.error;const registered=new Set([...(mainRows.data||[]).map(x=>x.master_id),...(teamRows.data||[]).map(x=>x.master_id)]);const conflicts=memberIds.filter(mid=>registered.has(mid));if(conflicts.length)return fail(res,409,`Participant(s) ${conflicts.join(', ')} are already registered for this event`);}
 const eventId=(p.data.serial||'EV')+'-'+crypto.randomUUID().replace(/-/g,'').slice(0,10).toUpperCase();let createdId=null;
 if(p.data.team){const ids=[id,...team.map(x=>x.masterId)];const rpc=await supabase.rpc('create_team_event_registration',{p_event_code:eventId,p_master_id:id,p_name:name,p_phone:m.data.phone,p_email:m.data.email,p_event:p.data.title,p_event_key:eventKey,p_fee:Number(p.data.fee||0),p_utr:utr||null,p_team_id:eventId,p_team_members:team,p_member_ids:ids,p_custom_fields:customFields});if(rpc.error){if(String(rpc.error.message||'').includes('TEAM_MEMBER_ALREADY_REGISTERED'))return fail(res,409,'One or more team members are already registered for this event.');throw rpc.error}createdId=rpc.data;if(!createdId)return fail(res,500,'Team registration did not return a registration ID');if(abstractEligible){const mark=await supabase.from('event_registrations').update({status:'awaiting_abstract',payment_status:p.data.fee?'pending_verification':'not_required'}).eq('id',createdId);if(mark.error)throw mark.error;}}
 else{const {data:ins,error}=await supabase.from('event_registrations').insert({event_code:eventId,master_id:id,name,phone:m.data.phone,email:m.data.email,event:p.data.title,event_key:eventKey,fee:p.data.fee,utr:utr||null,payment_status:p.data.fee?'pending_verification':'not_required',system_verified:true,status:abstractEligible?'awaiting_abstract':'pending',team_id:null,team_members:[],custom_fields:customFields}).select('id').maybeSingle();if(error){if(error.code==='23505')return fail(res,409,'You are already registered for this event');throw error}createdId=ins?.id;if(!createdId)return fail(res,500,'Registration was created without an ID');}
 const finalStatus=abstractEligible?'awaiting_abstract':'pending';
 const recipients=[{name:m.data.full_name||name,email:m.data.email||''},...team.map(x=>({name:x.name,email:x.email||''}))];
 const emailResult=await sendEventConfirmation(recipients,{eventTitle:p.data.title,eventKey,fee:Number(p.data.fee||0),abstractEligible,teamCount:team.length+1});
 return ok(res,{ok:true,eventId,status:finalStatus,cardReady:false,registrationDbId:createdId,abstractEligible,emailSentCount:emailResult.sent,emailFailedCount:emailResult.failed,emailFailureReason:emailResult.reason||null});
}catch(e){console.error(e);return fail(res,500,`Unable to create event registration: ${e?.message||'Unknown error'}`)}};
