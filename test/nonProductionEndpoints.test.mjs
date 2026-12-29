import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assertNonProductionEndpoint, validatePortalEndpoints } from '../src/lib/nonProductionEndpoints.js';
import { readFileSync } from 'node:fs';

test('local and explicitly qualified staging endpoints are accepted', () => {
  for (const url of ['/api','/qa-api','http://localhost:3991','http://127.0.0.1:3991','https://api-staging.dardoc.com']) assert.equal(assertNonProductionEndpoint(url),url);
  validatePortalEndpoints({},true);
});
test('production, production aliases and unknown hosts fail closed', () => {
  for (const url of ['https://api-prod.dardoc.com','https://rx.dardoc.co','https://ops.dardoc.co','https://doctor-dashboard-dev.vercel.app','https://realbackend-api-prod.ambitiousmeadow-4e77b741.uaenorth.azurecontainerapps.io','https://unknown.example','//api-prod.dardoc.com','http://api-staging.dardoc.com','https://user:password@localhost:3991','/\\api-prod.dardoc.com']) assert.throws(()=>assertNonProductionEndpoint(url),url);
});
test('each endpoint override is checked during local and test startup',()=>{
  for (const key of ['VITE_API_BASE','VITE_API_PROXY_TARGET','VITE_LAB_CATALOG_API_BASE']) assert.throws(()=>validatePortalEndpoints({[key]:'https://api-prod.dardoc.com'},true));
});
test('production builds retain production configuration',()=>{
  assert.doesNotThrow(()=>validatePortalEndpoints({VITE_API_BASE:'https://api-prod.dardoc.com'},false));
});
test('committed dev/test defaults are local and server guard includes mode-production dev',()=>{
  for(const file of ['.env.development','.env.test']) { const text=readFileSync(new URL('../'+file,import.meta.url),'utf8'); assert.match(text,/VITE_API_PROXY_TARGET=http:\/\/127.0.0.1:3991/); assert.doesNotMatch(text,/https:/); }
  const vite=readFileSync(new URL('../vite.config.ts',import.meta.url),'utf8'); assert.match(vite,/command === 'serve'/);assert.match(vite,/followRedirects: false/);
});
