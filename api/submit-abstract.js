const {supabase,ok,fail,verifyProof,getSupabaseClient}=require('../lib/server');
async function abstractEnabled(eventKey){
  const keys=['abstract_submission_global','abstract_submission:'+eventKey];
  const {data,error}=await supabase.from('system_settings').select('key,value_json').in('key',keys);
  if(error)throw error;
  const map=new Map((data||[]).map(x=>[x.key,x.value_json]));
  const read=v=>v&&typeof v==='object'&&Object.prototype.hasOwnProperty.call(v,'value')?v.value:v;
  return read(map.get('abstract_submission_global'))!==false&&read(map.get('abstract_submission:'+eventKey))!==false;
}

const fallbackSubmissionEvent=(eventKey,eventTitle)=>{
  const k=String(eventKey||'').toLowerCase(), t=String(eventTitle||'').toLowerCase();
  return k==='symposium-1'||k==='symposium-2'||t.includes('celestial council')||t.includes('incursion conclave');
};
const isSymposium=eventKey=>['symposium-1','symposium-2'].includes(String(eventKey||'').toLowerCase());
const isPdf=(fileName,fileType)=>String(fileName||'').toLowerCase().endsWith('.pdf')&&(!fileType||String(fileType).toLowerCase()==='application/pdf');
const ext=name=>(String(name||'').toLowerCase().match(/\.([a-z0-9]+)$/)||[])[1]||'';
const isAllowedEventFile=(eventKey,fileName)=>{const e=ext(fileName);if(eventKey==='senior-quiz')return ['pdf','jpg','jpeg','png'].includes(e);if(eventKey==='poster-slogan')return ['jpg','jpeg','png','gif','mp4','webm'].includes(e);return true;};

async function getEligibleRegistrations(masterId){
  const [regsRes,portalsRes]=await Promise.all([
    supabase.from('event_registrations').select('id,event_key,event,team_id,team_members').eq('master_id',masterId),
    supabase.from('registration_portals').select('key,title,requires_abstract,enabled')
  ]);
  if(regsRes.error)throw regsRes.error;
  if(portalsRes.error)throw portalsRes.error;
  const portalMap=new Map((portalsRes.data||[]).map(p=>[String(p.key),p]));
  return (regsRes.data||[]).filter(r=>{
    const p=portalMap.get(String(r.event_key));
    return p?.enabled!==false && (p?.requires_abstract===true || fallbackSubmissionEvent(r.event_key,r.event));
  });
}

module.exports=async(req,res)=>{
  try{
    if(req.method!=='POST')return fail(res,405,'Method not allowed');
    const b=req.body||{};
    const access=await verifyProof(b.accessToken,'access');
    const id=String(b.masterId||'').trim();
    if(!access||access.masterId!==id)return fail(res,403,'Registration access verification expired. Please verify your Master ID again.');
    const m=await supabase.from('master_registrations').select('master_id,full_name,phone').eq('master_id',id).maybeSingle();
    if(m.error)throw m.error;
    if(!m.data)return fail(res,404,'Master registration not found');

    const eligible=await getEligibleRegistrations(id);
    if(b.action==='eligible'){
      const enabledEligible=[];for(const r of eligible){if(await abstractEnabled(r.event_key))enabledEligible.push(r);}
      const ids=enabledEligible.map(r=>r.id);
      let submitted=[];
      if(ids.length){
        const ex=await supabase.from('abstract_submissions').select('event_registration_id,status').in('event_registration_id',ids);
        if(ex.error)throw ex.error;
        submitted=ex.data||[];
      }
      return ok(res,{ok:true,events:enabledEligible.map(r=>{const ex=submitted.find(x=>x.event_registration_id===r.id);return {eventKey:r.event_key,eventTitle:r.event,submitted:!!ex,status:ex?.status||null}})});
    }

    const eventKey=String(b.eventKey||'').trim();
    if(!eventKey)return fail(res,400,'Event is required');
    const reg=eligible.find(r=>String(r.event_key).toLowerCase()===eventKey.toLowerCase());
    if(!reg)return fail(res,403,'Your account does not currently have an event registration that requires a file submission.');
    if(!(await abstractEnabled(eventKey)))return fail(res,503,'Abstract submission for this event is currently closed by the organisers.');
    const teamId=reg.team_id||null;
    let teamMasterIds=[id];
    if(teamId){
      const teamMembers=Array.isArray(reg.team_members)?reg.team_members:[];
      for(const member of teamMembers){
        const mid=String(member?.masterId||'').trim().toUpperCase();
        if(mid&&!teamMasterIds.includes(mid))teamMasterIds.push(mid);
      }
    }

    const existing=await supabase.from('abstract_submissions').select('id,status').eq('event_registration_id',reg.id).maybeSingle();
    if(existing.error)throw existing.error;
    if(b.action==='validate')return ok(res,{valid:true,eventKey:reg.event_key,eventTitle:reg.event,submitted:!!existing.data,status:existing.data?.status||null});

    if(b.action==='upload-url'){
      if(existing.data)return fail(res,409,'A submission has already been received for this event. If you need to make a correction, please contact the organising team.');
      const fileName=String(b.fileName||'').trim();
      const fileType=String(b.fileType||'').trim().toLowerCase();
      const fileSize=Number(b.fileSize||0);
      // Event-specific file extensions are validated below; the upload limit is 10 MB.
      if(!fileName)return fail(res,400,'Submission file name is required');
      if(isSymposium(reg.event_key)&&!isPdf(fileName,fileType))return fail(res,400,'Please upload your symposium abstract as a PDF file.');
      if(!isAllowedEventFile(reg.event_key,fileName))return fail(res,400,reg.event_key==='senior-quiz'?'E-poster entries must be PDF, JPG or PNG files.':'Meme entries must be JPG, PNG, GIF, MP4 or WEBM files.');
      if(!Number.isFinite(fileSize)||fileSize<=0||fileSize>10*1024*1024)return fail(res,400,'Your file exceeds the 10 MB upload limit. Please choose a smaller file.');
      const safeName=fileName.replace(/[^a-zA-Z0-9._-]/g,'_').slice(-140);
      const path=`${id}/${reg.event_key}/${Date.now()}-${safeName}`;
      const dbClient=await getSupabaseClient();
      const signed=dbClient.storage.from('abstract-submissions');
      const created=await signed.createSignedUploadUrl(path,{upsert:false});
      if(created.error)throw created.error;
      return ok(res,{ok:true,path:created.data.path,signedUrl:created.data.signedUrl,token:created.data.token});
    }

    if(b.action==='submit'){
      if(existing.data)return fail(res,409,'A submission has already been received for this event. If you need to make a correction, please contact the organising team.');
      const filePath=String(b.filePath||'').trim(),fileName=String(b.fileName||'').trim(),fileType=String(b.fileType||'').trim().toLowerCase(),fileSize=Number(b.fileSize||0);
      const topic=String(b.topic||'').trim();
      if(isSymposium(reg.event_key)&&!topic)return fail(res,400,'Enter the topic covered in your symposium abstract.');
      if(topic.length>180)return fail(res,400,'The topic must be 180 characters or fewer.');
      if(!filePath||!fileName)return fail(res,400,'Submission file is required');
      if(!filePath.startsWith(`${id}/${reg.event_key}/`))return fail(res,403,'Invalid submission file path');
      if(isSymposium(reg.event_key)&&!isPdf(fileName,fileType))return fail(res,400,'Please upload your symposium abstract as a PDF file.');
      if(!isAllowedEventFile(reg.event_key,fileName))return fail(res,400,reg.event_key==='senior-quiz'?'E-poster entries must be PDF, JPG or PNG files.':'Meme entries must be JPG, PNG, GIF, MP4 or WEBM files.');
      if(!Number.isFinite(fileSize)||fileSize<=0||fileSize>10*1024*1024)return fail(res,400,'Your file exceeds the 10 MB upload limit. Please choose a smaller file.');
      const dbClient=await getSupabaseClient();const stored=await dbClient.storage.from('abstract-submissions').download(filePath);if(stored.error||!stored.data)return fail(res,400,'We couldn’t locate the uploaded file. Please select it and try the upload again.');const actualSize=Number(stored.data.size||0);if(!actualSize||actualSize>10*1024*1024||Math.abs(actualSize-fileSize)>0)return fail(res,400,'Uploaded file size does not match the declared file size. Please upload it again.');
      const ins=await supabase.from('abstract_submissions').insert({event_registration_id:reg.id,master_id:id,event_key:reg.event_key,event_title:reg.event,title:fileName,abstract_text:isSymposium(reg.event_key)?'Symposium topic: '+topic:'FILE SUBMISSION',team_id:teamId,team_master_ids:teamMasterIds,file_path:filePath,file_name:fileName,file_size:fileSize,file_type:fileType,status:'submitted',submitted_at:new Date().toISOString()}).select('id').maybeSingle();
      if(ins.error){if(ins.error.code==='23505')return fail(res,409,'A submission has already been received for this event. If you need to make a correction, please contact the organising team.');throw ins.error;}
      const upd=await supabase.from('event_registrations').update({status:'pending'}).eq('id',reg.id).eq('status','awaiting_abstract');
      if(upd.error)throw upd.error;
      const memberRows=await supabase.from('master_registrations').select('master_id,full_name,email').in('master_id',teamMasterIds);if(memberRows.error)throw memberRows.error;const teamMembers=teamMasterIds.map(mid=>{const person=(memberRows.data||[]).find(x=>x.master_id===mid);return {masterId:mid,name:person?.full_name||'Participant',email:person?.email||''}});
      return ok(res,{ok:true,id:ins.data?.id,status:'submitted',registrationStatus:'pending',teamMembers});
    }
    return fail(res,400,'We couldn’t identify that submission request. Please refresh the page and try again.');
  }catch(e){console.error(e);return fail(res,500,`Unable to process submission: ${e?.message||'Unknown server error'}`);}
};
