import{test}from'node:test';import assert from'node:assert/strict';import{assertDoctorTestTargets}from'../scripts/test-targets.mjs';
test('doctor development/staging tools refuse missing, production and shared Dev targets',()=>{for(const mode of['development','staging','isolated']){assert.throws(()=>assertDoctorTestTargets(mode,{}));for(const url of['https://api.dardoc.com','https://api-prod.dardoc.com','https://api-staging.dardoc.com'])assert.throws(()=>assertDoctorTestTargets(mode,{VITE_API_BASE:url}));assert.doesNotThrow(()=>assertDoctorTestTargets(mode,{VITE_API_BASE:'http://127.0.0.1:3991'}));}});

test("staging branch cannot use production endpoints in a production-mode build",()=>assert.throws(()=>assertDoctorTestTargets("production",{VERCEL_GIT_COMMIT_REF:"staging/lifestyle-rx",VITE_API_BASE:"https://api.dardoc.com"})));

const hosts=['api.dardoc.com','rx.dardoc.co','ops.dardoc.co','www.dardoc.com','checkout.dardoc.com','api-staging.dardoc.com','api.stripe.com','checkout-live.adyenpayments.com','api.tabby.ai','api.tamara.co'];
test('rejects production and shared service overrides even when the main backend is local',()=>{for(const host of hosts)for(const name of['VITE_API_BASE','VITE_CHECKOUT_URL','VITE_PAYMENT_PROVIDER_URL'])assert.throws(()=>assertDoctorTestTargets('development',{VITE_API_BASE:'http://127.0.0.1:3991',[name]:'https://'+host}));});

test('GitHub CI metadata is not an application service endpoint; production hosts still refuse',()=>{assert.doesNotThrow(()=>assertDoctorTestTargets('development',{VITE_API_BASE:'http://127.0.0.1:3991',GITHUB_API_URL:'https://api.github.com'}));assert.throws(()=>assertDoctorTestTargets('development',{VITE_API_BASE:'http://127.0.0.1:3991',GITHUB_API_URL:'https://api.dardoc.com'}));});
