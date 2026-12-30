import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
const raw=await readFile(new URL('../src/components/inboxReviewActions.jsx',import.meta.url),'utf8');
const source=raw.replace("import { API_BASE, DOCTOR_ID } from '../config.js';", "const API_BASE='/api', DOCTOR_ID='synthetic-doctor';")
 .replace("import { authFetch, fetchJson } from '../lib/authFetch.js';", "const authFetch=()=>{throw Error('SSR may not send')},fetchJson=authFetch;")
 .replace("'../lib/purchaseIntakeCompletion.js'",JSON.stringify(new URL('../src/lib/purchaseIntakeCompletion.js',import.meta.url).href));
let js=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
js=js.replaceAll('"react/jsx-runtime"',JSON.stringify(import.meta.resolve('react/jsx-runtime'))).replaceAll("'react'",JSON.stringify(import.meta.resolve('react')));
const {default:Actions}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const task={id:'qa',orderId:'QA-ORDER',category:'purchase_review',occurredAt:'2026-12-29T10:00:00Z',raw:{review_version:1,patient_date_of_birth:'1990-01-01'}};
const render=(patch={})=>renderToStaticMarkup(React.createElement(Actions,{task:{...task,...patch}}));
test('Direct Purchase renders all four doctor decisions',()=>{const html=render();for(const label of ['Approve','Reject','Request Info','No Answer'])assert.match(html,new RegExp('>'+label+'</button>'));});
test('missing DOB is editable inline and approval waits for an entry',()=>{const html=render({raw:{review_version:1}});assert.match(html,/Missing date of birth/);assert.match(html,/disabled="">Approve/);});
test('a recorded DOB keeps the ordinary approve flow',()=>{const html=render();assert.doesNotMatch(html,/Missing date of birth/);assert.match(html,/onClick|>Approve<\/button>/);});
test('Request Info displays the saved question and waits for a recorded answer',()=>{const html=render({raw:{...task.raw,review_status:'INFO_REQUESTED',requested_info:'Confirm your dose'}});assert.match(html,/Confirm your dose/);assert.match(html,/Record answer/);assert.match(html,/disabled="">Approve/);});
test('intake reviews also offer Reject Request Info and No Answer',()=>{const html=render({category:'purchase_intake'});for(const label of ['Reject','Request Info','No Answer'])assert.match(html,new RegExp('>'+label+'</button>'));assert.match(html,/Save details &amp; approve/);});
