const {supabase,getMailer,getRuntimeSecret}=require('../../lib/server');

const RETRY_DELAYS=[60,300,900,1800,3600];
exports.config={schedule:'*/5 * * * *'};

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
      await mailer.sendMail({from:"EXCELSIOR'27 Registration <"+sender+">",to:row.recipient_email,subject:row.subject,text:row.text_body||'',html:row.html_body||undefined});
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
