import test from 'node:test';
import assert from 'node:assert/strict';
import {mergePatientNotes,noteSourceLabel} from '../src/lib/patientNotes.js';
test('server notes reconcile with acknowledged local saves without duplicates or truncation',()=>{
 const existing=Array.from({length:105},(_,i)=>({note_id:String(i),created_at:new Date(2026,0,i+1).toISOString(),note_text:'Old'}));
 const saved={note_id:'saved',created_at:'2027-01-01',note_text:'Saved'};
 const result=mergePatientNotes([{...existing[0],note_text:'Edited on server'}],[saved,...existing]);
 assert.equal(result.length,106);assert.equal(result[0].note_id,'saved');assert.equal(result.find(n=>n.note_id==='0').note_text,'Edited on server');
});
test('timeline sources have distinct readable labels',()=>{
 assert.deepEqual(['CLINICAL_NOTE','RX_CONSULTATION','QUICKWLP_CONSULTATION','OPS_FOLLOW_UP'].map(noteSourceLabel),['Clinical note','Rx consultation','Quick Consult','Ops follow-up']);
});
