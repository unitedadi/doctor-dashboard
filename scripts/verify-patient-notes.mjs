import assert from 'node:assert/strict';
import {mkdir,writeFile,rm} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';
const cwd=fileURLToPath(new URL('../',import.meta.url));
const output=`${cwd}output/patient-notes-proof`;
await mkdir(output,{recursive:true});
const harness=`${cwd}output/patient-notes-harness`;
await mkdir(harness,{recursive:true});
await writeFile(`${harness}/index.html`,`<!doctype html><html><body><div id="root"></div>
<script type="module">
import React from 'react';import {createRoot} from 'react-dom/client';
import {setActiveDoctorAccount} from '/src/config.js';
import '/src/data.js';import '/src/components/shell.jsx';import '/src/components/clinicalUi.jsx';
import '/src/components/patientChart.jsx';import {ClinicalDoctorNotes} from '/src/components/chat.jsx';
import '/src/styles/dashboard.css';
setActiveDoctorAccount('mp_sami');const root=createRoot(document.getElementById('root'));
window.mount=(mode='full',seed)=>root.render(mode==='chat'
 ? React.createElement(ClinicalDoctorNotes,{key:mode,patientId:'synthetic-patient',initialNotes:seed||[]})
 : React.createElement(window.DD_PatientChart,{key:mode,mode,patientId:'synthetic-patient',initialChart:seed}));
window.mount(new URL(location.href).searchParams.get('mode')||'full');
</script></body></html>`);
const socket=createServer();await new Promise(r=>socket.listen(0,'127.0.0.1',r));const port=socket.address().port;await new Promise(r=>socket.close(r));
const origin=`http://127.0.0.1:${port}`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{cwd,env:{...process.env,VITE_SKIP_CLERK:'1',VITE_LOCAL_PREVIEW_DATA:'false',VITE_API_BASE:'/api',VITE_API_PROXY_TARGET:'http://127.0.0.1:1'},stdio:['ignore','pipe','pipe']});
let serverOutput='';server.stdout.on('data',c=>serverOutput+=c);server.stderr.on('data',c=>serverOutput+=c);
let browser;
const source=['CLINICAL_NOTE','RX_CONSULTATION','QUICKWLP_CONSULTATION','OPS_FOLLOW_UP'];
const notes=Array.from({length:108},(_,i)=>({note_id:`note-${i}`,patient_id:'synthetic-patient',note_text:`Synthetic note ${i}`,source:source[i%4],created_at:new Date(Date.UTC(2026,0,1,0,i)).toISOString(),actor:{display_name:'Synthetic Doctor',actor_type:'PHYSICIAN'},note_category:'CLINICAL_NOTE'})).reverse();
notes[0].versions=[{version_id:'1',note_text:'Previous note version',actor:{display_name:'Original Doctor'},created_at:'2026-01-01T00:00:00Z'},{version_id:'2',note_text:notes[0].note_text,actor:{display_name:'Editing Doctor'},created_at:notes[0].created_at}];
const chart=()=>({patient:{id:'synthetic-patient',customer_id:'synthetic-customer',name:'Synthetic Member',initials:'SM'},program:{track_keys:['weight-loss'],subscription_status:'ACTIVE'},clinical:{demographics:{},current_medications:[]},notes:[...notes],consultations:[],prescriptions:[],medication_delivery:[],refills:[],next_actions:[],timeline:[],action_events:[]});
const saved=[];const reads=[];const errors=[];const forbidden=[];
const bridge=process.env.PATIENT_NOTES_LOCAL_BACKEND;
if(bridge && !['127.0.0.1','localhost'].includes(new URL(bridge).hostname)) throw Error('local_backend_required');
let completed=false;
try{
 for(let i=0;i<300;i++){if(server.exitCode!==null)throw Error(serverOutput);if(await fetch(origin).then(r=>r.ok).catch(()=>false))break;await delay(25);}
 browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||'/usr/bin/chromium'});
 const context=await browser.newContext({viewport:{width:1440,height:1000},recordVideo:{dir:output,size:{width:1440,height:1000}}});
 await context.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.origin!==origin){forbidden.push(url.hostname);return route.abort();}
  if(!url.pathname.startsWith('/api/'))return route.continue();
  if(req.method()==='GET'&&url.pathname.endsWith('/chart')){
   reads.push(url.pathname);
   return route.fulfill({json:bridge ? await fetch(`${bridge}/chart`).then(r=>r.json()) : chart()});
  }
  if(req.method()==='POST'&&url.pathname.endsWith('/complete')&&bridge){
   const response=await fetch(`${bridge}/complete`,{method:'POST'});assert.ok(response.ok);
   completed=true;return route.fulfill({json:await response.json()});
  }
  if(req.method()==='POST'&&url.pathname.endsWith('/notes')){
   const body=req.postDataJSON();assert.equal(body.note_text,`Saved from ${body.context_type}`);
   let note={note_id:`saved-${saved.length}`,patient_id:'synthetic-patient',note_text:body.note_text,note_category:body.note_category,source:'CLINICAL_NOTE',created_at:new Date(Date.UTC(2026,11,29,12,saved.length)).toISOString(),actor:{display_name:'Synthetic Doctor'}};
   if(bridge) note=(await fetch(`${bridge}/notes`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(r=>r.json())).note;
   saved.push(body);notes.unshift(note);return route.fulfill({status:201,json:{note}});
  }
  if(req.method()!=='GET')throw Error(`Unexpected local mutation ${req.method()} ${url.pathname}`);
  return route.fulfill({json:{}});
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 const noteSelector='.doctor-note-card, .appointment-note-preview, .clinical-note-item';
 for(const [mode,contextType] of [['full','PATIENT_HUB'],['task','CLINICAL_INBOX'],['hub','PATIENT_HUB'],['appointment','SCHEDULE'],['chat','CHAT']]){
  await page.goto(`${origin}/output/patient-notes-harness/index.html?mode=${mode}`);
  await page.locator(noteSelector).last().waitFor();
  assert.equal(await page.locator(noteSelector).count(),notes.length,`${mode}: every server note rendered`);
  for(const label of ['Clinical note','Rx consultation','Quick Consult','Ops follow-up'])assert.ok(await page.getByText(label,{exact:false}).count(),`${mode}: ${label}`);
  if(mode==='task')await page.getByRole('button',{name:'Add note',exact:true}).click();
  const textarea=page.locator('textarea').last();await textarea.fill(`Saved from ${contextType}`);
  const expectedAfterSave=notes.length+1;
  await page.getByRole('button',{name:mode==='chat'?'Save':'Save note',exact:true}).click();
  await page.waitForFunction(expected=>document.querySelectorAll('.doctor-note-card, .appointment-note-preview, .clinical-note-item').length===expected,expectedAfterSave);
  await page.getByText(`Saved from ${contextType}`,{exact:true}).first().waitFor();
  assert.equal(await page.locator(noteSelector).count(),notes.length,`${mode}: saved note remains`);
  await page.screenshot({path:`${output}/${mode}-saved.png`});
  await page.reload();await page.locator(noteSelector).last().waitFor();
  assert.equal(await page.locator(noteSelector).count(),notes.length,`${mode}: all notes survive refresh`);
  await page.getByText('Synthetic note 0',{exact:true}).scrollIntoViewIfNeeded();
  await page.screenshot({path:`${output}/${mode}-oldest-after-refresh.png`});
 }
 if(bridge){
  await page.evaluate(async()=>{const r=await fetch('/api/doctor/appointments/consult/complete',{method:'POST'});if(!r.ok)throw Error('completion_failed');});
  await page.reload();await page.locator(noteSelector).last().waitFor();
  // Completion adds a new consultation summary while retaining the older text.
  assert.equal(await page.locator(noteSelector).count(),notes.length+1);
  await page.locator('p:visible').filter({hasText:/^Synthetic note 105$/}).first().waitFor();
  await page.getByText('Completion summary from local usage test',{exact:true}).first().waitFor();
  await page.screenshot({path:`${output}/after-followup-completion.png`});
 }
 // Prove a seed does not suppress the chat server fetch.
 const before=reads.length;
 await page.evaluate(()=>window.mount('chat',[{note_id:'stale',note_text:'Stale seed',created_at:'2020-01-01'}]));
 // Force a different component key first, then mount chat with a stale seed.
 await page.evaluate(()=>window.mount('full'));
 await page.evaluate(()=>window.mount('chat',[{note_id:'stale',note_text:'Stale seed',created_at:'2020-01-01'}]));
 await page.getByText('Saved from CHAT',{exact:true}).waitFor();assert.ok(reads.length>before);
 await page.locator(noteSelector).filter({hasText:'Synthetic note 107'}).getByText('Version history (2)',{exact:true}).click();
 await page.getByText('Previous note version',{exact:true}).waitFor();
 await page.screenshot({path:`${output}/chat-fresh-history.png`});
 assert.deepEqual(errors,[]);assert.ok(forbidden.every(host=>['fonts.googleapis.com','fonts.gstatic.com'].includes(host)));
 await context.close();
 await writeFile(`${output}/results.json`,JSON.stringify({result:'PASS',environment:'local synthetic API harness, no shared staging or production',initialNotes:108,saves:saved,chartReads:reads.length,modes:['full','task','hub','appointment','chat'],screenshots:bridge?12:11,video:true,actualBackendCompletion:completed,blockedExternalRequests:forbidden,deliveredExternalRequests:0,limitations:[bridge?'Actual completion service and PostgreSQL note/history writes are exercised through a loopback-only test bridge; external integrations are mocked.':'Consultation completion is covered by the separate actual-service PostgreSQL suite; browser API responses are mocked.','No shared Doctor Portal staging exists.','Samah example IDs are not supplied.']},null,2));
 console.log(`PASS: all five note surfaces, 108+ notes, saving, refresh, source labels, fresh chat and version history. Proof: ${output}`);
}catch(e){console.error(e);process.exitCode=1;}finally{await browser?.close();server.kill();await rm(harness,{recursive:true,force:true});}
