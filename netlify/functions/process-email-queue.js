const {supabase,getMailer,getRuntimeSecret,renderEmailTemplate}=require('../../lib/server');

const RETRY_DELAYS=[60,300,900,1800,3600];
exports.config={schedule:'*/5 * * * *'};

async function queuedTemplate(row){
  const category=String(row.category||'');
  const meta=row.metadata&&typeof row.metadata==='object'?row.metadata:{};
  if(category==='master-registration'&&meta.masterId){
    const [person,credential]=await Promise.all([
      supabase.from('master_registrations').select('full_name,email').eq('master_id',String(meta.masterId)).maybeSingle(),
      supabase.from('qr_credentials').select('token').eq('master_id',String(meta.masterId)).eq('qr_status','active').maybeSingle()
    ]);
    const base=String(await getRuntimeSecret('public_base_url',process.env.PUBLIC_BASE_URL||process.env.URL||'')).trim().replace(/\/$/,'');
    const qrLink=credential.data?.token&&base?base+'/qr-display.html?token='+encodeURIComponent(credential.data.token):'';
    return renderEmailTemplate('master-registration',{subject:row.subject,text:row.text_body||'',html:row.html_body||''},{name:person.data?.full_name||'Participant',email:person.data?.email||row.recipient_email,master_id:String(meta.masterId),qr_link:qrLink});
  }
  if(category==='event-registration'&&meta.eventKey){
    const {data}=await supabase.from('event_registrations').select('name,event,fee,team_members').eq('event_key',String(meta.eventKey)).eq('email',String(row.recipient_email)).order('created_at',{ascending:false}).limit(1).maybeSingle();
    const title=data?.event||String(row.subject||'').replace(/^.*?—\s*/,'').replace(/\s+registration received$/i,'');
    return renderEmailTemplate('event-registration',{subject:row.subject,text:row.text_body||'',html:row.html_body||''},{name:data?.name||'Participant',email:row.recipient_email,event_title:title,event_key:String(meta.eventKey),fee:String(data?.fee||0),team_count:String(meta.teamCount||1),submission_required:/abstract|submission/i.test(row.text_body||'')?'Yes':'No'});
  }
  return {subject:row.subject,text:row.text_body||'',html:row.html_body||undefined};
}

exports.handler=async()=>{
  const now=new Date().toISOString();
  const {data:due,error}=await supabase.from('outbound_email_queue').select('*').eq('status','pending').lte('next_attempt_at',now).order('created_at',{ascending:true}).limit(20);
  if(error)throw error;
  if(!due?.length)return {statusCode:200,body:JSON.stringify({processed:0})};
  const mailer=await getMailer();
  const sender=String(await getRuntimeSecret('gmail_sender',process.env.GMAIL_SENDER||'')).trim();
  if(!mailer||!sender)throw new Error('Gmail sender or App Password is not configured; queued emails remain pending.');
  await mailer.verify();
  let sent=0,failed=0,skipped=0;
  for(const row of due){
    const claim=await supabase.from('outbound_email_queue').update({status:'sending'}).eq('id',row.id).eq('status','pending').select('id').maybeSingle();
    if(claim.error)throw claim.error;
    if(!claim.data){skipped++;continue;}
    try{
      const message=await queuedTemplate(row);
      await mailer.sendMail({from:"EXCELSIOR'27 Registration <"+sender+">",to:row.recipient_email,...message});
      const done=await supabase.from('outbound_email_queue').update({status:'sent',sent_at:new Date().toISOString(),last_error:null}).eq('id',row.id);
      if(done.error)throw done.error;
      sent++;
    }catch(e){
      const attempts=Number(row.attempts||0)+1,terminal=attempts>=RETRY_DELAYS.length;
      const delay=RETRY_DELAYS[Math.min(attempts-1,RETRY_DELAYS.length-1)];
      const update={status:terminal?'failed':'pending',attempts,next_attempt_at:new Date(Date.now()+delay*1000).toISOString(),last_error:String(e?.message||'Email delivery failed').slice(0,1000)};
      const saved=await supabase.from('outbound_email_queue').update(update).eq('id',row.id);
      if(saved.error)throw saved.error;
      failed++;
      if(terminal&&!row.admin_notified_at){
        try{
          await mailer.sendMail({from:"EXCELSIOR'27 Registration <"+sender+">",to:sender,subject:"EXCELSIOR'27 — email delivery needs attention",text:"An email could not be delivered after five attempts.\nRecipient: "+row.recipient_email+"\nSubject: "+row.subject+"\nLast error: "+update.last_error+"\nQueue ID: "+row.id+"\nPlease review the outbound_email_queue table and resend after resolving the issue.",html:"<p>An EXCELSIOR'27 email could not be delivered after five attempts.</p><p><strong>Recipient:</strong> "+row.recipient_email+"<br><strong>Subject:</strong> "+row.subject+"<br><strong>Last error:</strong> "+update.last_error+"<br><strong>Queue ID:</strong> "+row.id+"</p><p>Please review the outbound_email_queue table and resend after resolving the issue.</p>"});
          await supabase.from('outbound_email_queue').update({admin_notified_at:new Date().toISOString()}).eq('id',row.id);
        }catch(alertError){console.error('Email queue admin alert failed',alertError?.message||alertError);}
      }
    }
  }
  return {statusCode:200,body:JSON.stringify({processed:due.length,sent,failed,skipped})};
};
