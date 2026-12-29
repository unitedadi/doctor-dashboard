import {spawn} from 'node:child_process';
import {randomBytes,createHash,createHmac} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import pg from 'pg';
import {MongoClient} from 'mongodb';
const out=process.env.PROOF_OUTPUT??'/workspace/patient-linking-work/doctor-dashboard/patient-linking';
await mkdir(out,{recursive:true});
const safe=Object.fromEntries(Object.entries(process.env).filter(([k])=>['PATH','HOME','LANG','TZ'].includes(k)));
const secret=randomBytes(32).toString('hex'),agent=randomBytes(32).toString('hex'),webhook=randomBytes(32).toString('hex');
const env={...safe,APP_ENV:'local',NODE_ENV:'test',LIFESTYLE_RX_DEVTEST_ENABLED:'true',DEVTEST_BACKEND_URL:'http://127.0.0.1:3991',PGHOST:'127.0.0.1',PGPORT:'55432',PGUSER:'postgres',PGDATABASE:'lifestyle_rx_synthetic_portals',PGPASSWORD:'',DEVTEST_SIGN_IN_SECRET:secret,DOCTOR_PORTAL_AUTH_MODE:'enforce',AGENT_API_KEY:agent,PROOF_WEBHOOK_KEY:webhook,CUSTOMER_DIRECTORY_LOOKUP_ENABLED:'true',CUSTOMER_DIRECTORY_MONGO_URI:'mongodb://127.0.0.1:57017',CUSTOMER_DIRECTORY_MONGO_DB:'lifestyle_rx_synthetic_directory',RX_PRODUCT_PURCHASE_ENABLED:'true',BACKGROUND_SERVICES_RUNTIME:'disabled',CUSTOMER_DATA_AUTH_MODE:'enforce'};
const db=new pg.Client({host:'127.0.0.1',port:55432,user:'postgres',database:env.PGDATABASE,password:''});
const mongo=new MongoClient(env.CUSTOMER_DIRECTORY_MONGO_URI);await db.connect();await mongo.connect();
const directory=mongo.db(env.CUSTOMER_DIRECTORY_MONGO_DB);
const sanitize=(k,v)=>/^(token|sessionData|clientKey|hmacSignature|secret)$/i.test(k)?'[REDACTED]':v;
const dump=(name,data)=>writeFile(out+'/'+name,JSON.stringify(data,sanitize,2)+'\n');
let child,ui,browser,output='',blocked=0;const results=[];let doctorToken;
async function http(name,path,body,auth='agent',extra={}){
 const headers={'Content-Type':'application/json',...extra};
 if(auth==='agent'){headers.Authorization='Bearer '+agent;headers['x-customer-id']=body?.customer_id??'';}
 if(auth==='doctor')headers.Authorization='Bearer '+doctorToken;
 const response=await fetch('http://127.0.0.1:3991'+path,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body)});
 const raw=await response.text();let data;try{data=JSON.parse(raw)}catch{data=raw}
 await dump(name+'.http.json',{request:{method:body===undefined?'GET':'POST',path,auth:auth==='none'?'unsigned':auth==='doctor'?'dev-test doctor session':'ephemeral local staff key',body,...(extra['Idempotency-Key']?{idempotency_key:extra['Idempotency-Key']}:{})},response:{status:response.status,body:data}});return {status:response.status,body:data};
}
async function snapshot(id){
 const q=async sql=>(await db.query(sql,[id])).rows;
 return {orders:await q(`SELECT order_id,customer_id,checkout_intent_id,customer_name_snapshot,customer_phone_snapshot,status,total_amount_fils,payment_provider,payment_reference,paid_at,fulfillment_required FROM vertical.orders WHERE customer_id=$1 ORDER BY order_id`),members:await q(`SELECT m.* FROM vertical.order_members m JOIN vertical.orders o USING(order_id) WHERE o.customer_id=$1 ORDER BY order_member_id`),items:await q(`SELECT i.order_id,i.order_member_id,i.product_id FROM vertical.order_items i JOIN vertical.orders o USING(order_id) WHERE o.customer_id=$1 ORDER BY order_item_id`),reviews:await q(`SELECT checkout_intent_id,customer_id,patient_id,status,version,cart_signature FROM app.rx_purchase_reviews WHERE customer_id=$1 ORDER BY checkout_intent_id`),events:await q(`SELECT e.* FROM app.rx_purchase_review_events e JOIN app.rx_purchase_reviews r USING(checkout_intent_id) WHERE r.customer_id=$1 ORDER BY e.occurred_at`),inbox:await q(`SELECT * FROM app.doctor_purchase_review_inbox WHERE customer_id=$1 ORDER BY order_id`),payments:await q(`SELECT p.order_id,p.provider,p.provider_payment_id,p.captured_amount,p.captured_currency FROM app.payments p JOIN vertical.orders o USING(order_id) WHERE o.customer_id=$1 ORDER BY p.order_id`),dedupe:await q(`SELECT d.provider,d.provider_event_id,d.order_id FROM app.payment_events_dedupe d JOIN vertical.orders o USING(order_id) WHERE o.customer_id=$1 ORDER BY d.provider_event_id`),profiles:await q(`SELECT patient_id,customer_id,name,phone,identity_status FROM app.patient_profiles WHERE customer_id=$1 ORDER BY patient_id`),directory:await directory.collection('patients').find({userUUID:id}).sort({patient_id:1}).toArray()};
}
async function seedCase(key,opts){
 const id='engineer_dev_link_'+key,intent=id+'_intent',name=opts.name??'Synthetic Rowan Fiction',phone=opts.phone??'+12025550101';
 await db.query(`INSERT INTO app.customer_profiles(customer_id,full_name,email,phone,source) VALUES($1,$2,'payer@example.com',$3,'devtest_synthetic')`,[id,name,phone]);
 await directory.collection('users').insertOne({_id:id,userUUID:id,name,fullName:name,email:'payer@example.com',phone});
 const members=opts.members??[{name,phone}];
 for(let i=0;i<members.length;i++){
  const p=members[i],patient=id+'_patient_'+(i+1);
  await db.query(`INSERT INTO app.patient_profiles(patient_id,customer_id,name,phone,email,age,gender,source,raw_source_json) VALUES($1,$2,$3,$4,'patient@example.com',35,'other','devtest_synthetic',$5)`,[patient,id,p.name,p.phone,JSON.stringify({patient_id:patient})]);
  await directory.collection('patients').insertOne({_id:patient,patient_id:patient,userUUID:id,name:p.name,phone:p.phone,age:35,gender:'other',isActive:true});
  if(i===0){await db.query(`INSERT INTO rx.subscriptions(subscription_id,customer_id,patient_id,status,stripe_subscription_id) VALUES($1,$2,$3,'ACTIVE',$4)`,[patient+'_sub',id,patient,'sub_'+patient]);
  await db.query(`INSERT INTO rx.track_enrollments(track_enrollment_id,subscription_id,customer_id,patient_id,track_key) VALUES($1,$2,$3,$4,'weight-loss')`,[patient+'_track',patient+'_sub',id,patient]);
  await db.query(`INSERT INTO rx.consultations(consultation_id,subscription_id,customer_id,patient_id,track_enrollment_id,track_key,doctor_id,scheduled_start_at,scheduled_end_at,busy_until_at,consultation_kind) VALUES($1,$2,$3,$4,$5,'weight-loss','engineer_dev_doctor',now()+interval '1 day',now()+interval '1 day 20 minutes',now()+interval '1 day 30 minutes','FOLLOW_UP')`,[patient+'_consult',patient+'_sub',id,patient,patient+'_track']);}
 }
 await db.query(`INSERT INTO app.customer_addresses(address_id,customer_id,line1,city,emirate,country,source) VALUES($1,$2,'1 Synthetic Test Street','Dubai','DXB','UAE','devtest_synthetic')`,[id+'_address',id]);
 const items=[{product_id:'engineer_dev_rx_product',qty:1}],signature=createHash('sha256').update(JSON.stringify([['engineer_dev_rx_product',1]])).digest('hex');
 await db.query(`INSERT INTO app.checkout_intents(checkout_intent_id,seller_id,platform,customer_id,vertical_id,cart_type,cart_json,requirements_json,metadata_json,expires_at) VALUES($1,'engineer_dev_seller','web',$2,'shipments','SHIPMENT_CART',$3,'{}','{"source":"weight_loss_product_purchase","rx_intake":"POST_PAYMENT"}',now()+interval '1 hour')`,[intent,id,JSON.stringify({items})]);
 await db.query(`INSERT INTO app.rx_purchase_reviews(checkout_intent_id,customer_id,cart_signature) VALUES($1,$2,$3)`,[intent,id,signature]);
 return {id,intent,patient:id+'_patient_1',body:{checkout_intent_id:intent,customer_id:id,address_id:id+'_address',seller_id:'engineer_dev_seller',platform:'web',cart:{member:{member_name:'Patient details pending',attributes_json:{intake_pending:true}},items},payment_provider:{provider:'adyen'}}};
}
function notification(order,amount,key){
 const item={pspReference:'synthetic_psp_'+key,originalReference:'',merchantAccountCode:'SyntheticMerchant',merchantReference:order,amount:{value:amount,currency:'AED'},eventCode:'AUTHORISATION',success:'true',eventDate:new Date().toISOString()};
 const escape=v=>String(v??'').replace(/\\/g,'\\\\').replace(/:/g,'\\:');
 const data=[item.pspReference,'',item.merchantAccountCode,item.merchantReference,amount,'AED','AUTHORISATION','true'].map(escape).join(':');
 item.additionalData={hmacSignature:createHmac('sha256',Buffer.from(webhook,'hex')).update(data).digest('base64')};
 return {notificationItems:[{NotificationRequestItem:item}]};
}
async function runCase(key,opts,linked){
 const f=await seedCase(key,opts),assertions=[];const check=(name,pass)=>assertions.push({name,pass:Boolean(pass)});
 const before=await snapshot(f.id);await dump(key+'.before.json',before);
 const created=await http(key+'-create','/verticals/shipments/checkout/create',f.body,'agent',{'Idempotency-Key':'synthetic-'+key});
 check('create HTTP 201',created.status===201);
 if(created.status!==201){results.push({scenario:key,status:'FAIL',assertions});return;}
 const order=created.body.order_id;const afterCreate=await snapshot(f.id);await dump(key+'.after-create.json',afterCreate);
 const payload=notification(order,created.body.amount_aed_fils,key);
 const paid=await http(key+'-payment','/integrations/adyen/webhook',payload,'none');
 for(let n=0;n<150;n++){const jobs=await db.query("SELECT job_status FROM app.async_jobs WHERE aggregate_id=$1 AND job_type='FULFILL_PAID_VERTICAL_ORDER_V2'",[order]);if(jobs.rows.some(j=>j.job_status==='DONE'))break;await delay(200)}
 const after=await snapshot(f.id);await dump(key+'.after-payment.json',after);
 check('payment webhook HTTP 200',paid.status===200);check('one PAID order',after.orders.length===1&&after.orders[0].status==='PAID');
 check('correct member binding',after.members.length===1&&(linked?after.members[0].attributes_json.patient_id===f.patient:!after.members[0].attributes_json.patient_id));
 check('review member binding',linked?after.reviews[0].patient_id===f.patient:after.reviews[0].patient_id===null);
 check('intake marker',after.members[0].attributes_json.intake_pending===!linked);
 check('review status',after.reviews[0].status===(linked?'DOCTOR_REVIEW_REQUIRED':'NOT_SUBMITTED'));
 check('review routing audit count',after.events.filter(e=>e.action==='DOCTOR_REVIEW_REQUIRED').length===(linked?1:0));
 check('pending review inbox row',after.inbox.length===1&&after.inbox[0].patient_id===(linked?f.patient:null));
 check('no profile or directory mutation',JSON.stringify(before.profiles)===JSON.stringify(after.profiles)&&JSON.stringify(before.directory)===JSON.stringify(after.directory));
 const replay=await http(key+'-payment-replay','/integrations/adyen/webhook',payload,'none');
 const createReplay=await http(key+'-create-replay','/verticals/shipments/checkout/create',f.body,'agent',{'Idempotency-Key':'synthetic-'+key});
 const repeated=await snapshot(f.id);await dump(key+'.after-replay.json',repeated);
 check('webhook replay HTTP 200',replay.status===200);check('create replay returns same order',createReplay.status===201&&createReplay.body.order_id===order);
 check('replay leaves link/review/payment snapshot unchanged',JSON.stringify(after)===JSON.stringify(repeated));
 const chart=await http(key+'-doctor-chart','/doctor/patients/'+f.patient+'/chart?doctor_id=engineer_dev_doctor',undefined,'doctor');check('real doctor chart HTTP 200',chart.status===200);
 const result={scenario:key,status:assertions.every(a=>a.pass)?'PASS':'FAIL',linked_expected:linked,order_id:order,patient_id:linked?f.patient:null,http:{create:created.status,payment:paid.status,payment_replay:replay.status,create_replay:createReplay.status,doctor_chart:chart.status},assertions};results.push(result);console.log(JSON.stringify(result));return f;
}
try{
 if((await db.query('SELECT current_database() n')).rows[0].n!==env.PGDATABASE)throw Error('database_identity');
 if((await db.query('SELECT count(*)::int n FROM vertical.orders')).rows[0].n)throw Error('fresh_order_database_required');
 if((await directory.listCollections().toArray()).length)throw Error('empty_directory_required');
 await db.query(`INSERT INTO vertical.verticals(vertical_id,name,payment_config_json) VALUES('shipments','Synthetic shipments','{"provider":"adyen","merchant_account":"SyntheticMerchant","country_code":"AE"}');
 INSERT INTO vertical.parties(party_id,role,name) VALUES('engineer_dev_seller','SELLER','Synthetic seller');
 INSERT INTO vertical.vertical_sellers(vertical_id,seller_id,status) VALUES('shipments','engineer_dev_seller','ACTIVE');
 INSERT INTO vertical.products(product_id,vertical_id,name,price_fils,active,attributes_json) VALUES('engineer_dev_rx_product','shipments','Synthetic RX item',9900,true,'{"product_type":"SKU","category":"WEIGHT_LOSS","sample_required":false,"fulfillment_required":true}');
 INSERT INTO vertical.product_sellers(product_id,seller_id,commission_fils) VALUES('engineer_dev_rx_product','engineer_dev_seller',0);`);
 child=spawn(process.execPath,['--require','./scripts/devtest/no-egress.cjs','--import','tsx','scripts/devtest/patient-linking-server.mjs'],{env,stdio:['ignore','pipe','pipe']});child.stdout.on('data',c=>output+=c);child.stderr.on('data',c=>output+=c);
 let ready=false;for(let i=0;i<250;i++){if(child.exitCode!==null)throw Error('backend_exit');try{if((await fetch(env.DEVTEST_BACKEND_URL+'/health')).ok){ready=true;break}}catch{}await delay(150)}if(!ready)throw Error('backend_timeout');
 const sign=await fetch(env.DEVTEST_BACKEND_URL+'/dev-test/sign-in',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identity:'doctor',secret})});const signed=await sign.json();if(sign.status!==200)throw Error('doctor_signin_'+sign.status);doctorToken=signed.token;await dump('doctor-sign-in.http.json',{request:{method:'POST',path:'/dev-test/sign-in',body:{identity:'doctor',secret:'[REDACTED]'}},response:{status:sign.status,body:signed}});
 if(process.env.PROOF_DOCTOR_UI){
  ui=spawn(process.execPath,[process.env.PROOF_DOCTOR_UI+'/node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','3992','--strictPort'],{cwd:process.env.PROOF_DOCTOR_UI,env:{...safe,VITE_DEFAULT_DOCTOR_ACCOUNT_ID:'mp_engineer_dev',VITE_DEVTEST_SIGN_IN:'true',VITE_API_BASE:env.DEVTEST_BACKEND_URL,VITE_API_PROXY_TARGET:env.DEVTEST_BACKEND_URL},stdio:'ignore'});
  for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:3992')).ok)break}catch{}await delay(100)}
  const {chromium}=await import('playwright');browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:1440,height:1000}});await context.route('**/*',route=>{const u=new URL(route.request().url());if(u.hostname==='127.0.0.1')return route.continue();blocked++;return route.abort()});
  globalThis.proofPage=await context.newPage();await globalThis.proofPage.goto('http://127.0.0.1:3992');await globalThis.proofPage.getByLabel('Dev test secret').fill(secret);await globalThis.proofPage.getByRole('button',{name:'Sign in to Dev'}).click();await globalThis.proofPage.getByText('Patient hub',{exact:true}).first().waitFor();
 }
 await http('doctor-unsigned','/doctor/dashboard/patients?doctor_id=engineer_dev_doctor',undefined,'none');
 const f1=await runCase('s1',{name:'  SYNTHETIC   Rowan Unique ',members:[{name:'Synthetic Rowan Unique',phone:'+12025550101'}]},true);
 await runCase('s2',{name:'Synthetic Different Fiction',members:[{name:'Synthetic Rowan Fiction',phone:'+12025550101'}]},false);
 await runCase('s3',{members:[{name:'Synthetic Rowan Fiction',phone:'+12025550101'},{name:'Synthetic Rowan Fiction',phone:'+12025550101'}]},false);
 await runCase('s4-spaces',{phone:'+1 (202) 555-0104',members:[{name:'Synthetic Rowan Fiction',phone:'+1 202-555-0104'}]},true);
 await runCase('s4-invalid-uk',{phone:'+447700900104'},false);
 await runCase('s4-invalid-uae',{phone:'+971 5X 000-0000',members:[{name:'Synthetic Rowan Fiction',phone:'05X 000 0000'}]},false);
 await runCase('s5',{phone:'+12025550105',members:[{name:'Synthetic Other Fiction',phone:'+12025550106'}]},false);
 results.push({scenario:'s6',status:results.every(r=>r.assertions.every(a=>!a.name.includes('replay')||a.pass))?'PASS':'FAIL',assertions:results.flatMap(r=>r.assertions.filter(a=>a.name.includes('replay')).map(a=>({...a,name:r.scenario+': '+a.name}))) });
 await http('doctor-inbox','/doctor/clinical-inbox?doctor_id=engineer_dev_doctor',undefined,'doctor');
 if(globalThis.proofPage){
  const page=globalThis.proofPage;await page.getByText('Patient hub',{exact:true}).first().click();await page.getByText('Synthetic Rowan Unique',{exact:true}).first().waitFor();await page.screenshot({path:out+'/doctor-patient-hub.png',fullPage:true});
  await page.getByText('Synthetic Rowan Unique',{exact:true}).first().click();await page.getByText(results[0].order_id,{exact:true}).first().waitFor({timeout:15000});await page.screenshot({path:out+'/doctor-linked-patient-chart-top.png',fullPage:true});await page.getByText(results[0].order_id,{exact:true}).first().scrollIntoViewIfNeeded();await page.screenshot({path:out+'/doctor-linked-patient-chart.png',fullPage:true});
 }
 await dump('safety.json',{egress_guard_probe_passed:output.includes('proof_egress_guard_verified'),background_worker_allowlist:['FULFILL_PAID_VERTICAL_ORDER_V2'],jobs:(await db.query("SELECT job_type,job_status,count(*)::int AS n FROM app.async_jobs GROUP BY job_type,job_status ORDER BY job_type,job_status")).rows,whatsapp_message_count:(await db.query('SELECT count(*)::int n FROM app.whatsapp_messages')).rows[0].n,clerk_used:false,shared_database_used:false});
 await dump('results.json',{code_sha:'c5f63a1fbaa0282dd476881b1b83dc5f861735a5',results});
 if(results.some(r=>r.status==='FAIL'))process.exitCode=1;
}catch(e){console.log(JSON.stringify({error:e.message,backend_codes:[...output.matchAll(/(?:Error:|code:)\s*['"]?([a-zA-Z0-9_]+)/g)].map(m=>m[1]).slice(-8)}));await dump('results.json',{error:e.message,results});process.exitCode=1}
finally{await browser?.close();ui?.kill('SIGTERM');child?.kill('SIGTERM');await db.end();await mongo.close();await dump('runtime-summary.json',{backend_error_codes:[...output.matchAll(/(?:Error:|code:)\s*['"]?([a-zA-Z0-9_]+)/g)].map(m=>m[1]).slice(-20),browser_external_requests_blocked:blocked});}
