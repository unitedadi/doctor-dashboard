import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {doctorWorkspaceAccount} from '../src/lib/doctorWorkspace.js';
for(const id of ['doctor_sami_dev','doctor_marwa','doctor_third'])test(`supports backend-verified ${id}`,()=>{assert.equal(doctorWorkspaceAccount({doctor_id:id,name:'Synthetic Doctor'}).doctorId,id);});
for(const bad of [null,{}, {doctor_id:''},{doctor_id:'doctor_third'}, {doctor_id:42,name:'Doctor'}])test(`fails closed for invalid workspace ${JSON.stringify(bad)}`,()=>{assert.throws(()=>doctorWorkspaceAccount(bad));});
test('normal login resolves workspace through the authenticated API without email or URL fallback',()=>{const main=readFileSync(new URL('../src/main.tsx',import.meta.url),'utf8');assert.match(main,/doctor\/workspace/);assert.doesNotMatch(main,/locationAccountId|emailAccountId/);const config=readFileSync(new URL('../src/config.js',import.meta.url),'utf8');assert.doesNotMatch(config,/DOCTOR_ACCOUNT_EMAILS/);});
