// Local proof wrapper only. No service or directory implementation is replaced.
import {requireSyntheticEnvironment} from './environment.mjs';
requireSyntheticEnvironment();
if(!globalThis.__lifestyleRxNoEgress)throw Error('egress_guard_required');
const net=await import('node:net');
let blocked=false;try{new net.Socket().connect({host:'example.com',port:443})}catch(e){blocked=e.message==='devtest_external_network_refused'}
if(!blocked)throw Error('egress_guard_probe_failed');
console.log('proof_egress_guard_verified');
const {config}=await import('../../src/config.ts');
config.adyen.webhookHmacKey=process.env.PROOF_WEBHOOK_KEY;
await import('./server.mjs');

const {runAsyncJobBatch}=await import('../../src/services/asyncJobs.ts');
let running=false;setInterval(async()=>{if(running)return;running=true;try{await runAsyncJobBatch({workerId:'engineer_dev_synthetic_worker',limit:5,jobTypes:['FULFILL_PAID_VERTICAL_ORDER_V2']});}catch{console.log('synthetic_worker_batch_failed')}finally{running=false}},200);
