import {test} from 'node:test';import assert from 'node:assert/strict';
import {devTestSignInEnabled} from '../src/lib/devTestSignIn.js';
const env={VITE_DEVTEST_SIGN_IN:'true',MODE:'development',VITE_API_BASE:'http://127.0.0.1:3991'};
test('test sign-in is off by default and production keeps Clerk',()=>{assert.equal(devTestSignInEnabled({MODE:'production'},'rx.dardoc.co'),false);});
test('test sign-in refuses production builds, public hosts and production backends',()=>{for(const [patch,host]of [[{MODE:'production'},'localhost'],[{},'rx.dardoc.co'],[{VITE_API_BASE:'https://api-prod.dardoc.com'},'localhost'],[{VITE_API_BASE:'https://api-staging.dardoc.com'},'localhost']])assert.throws(()=>devTestSignInEnabled({...env,...patch},host));});
test('only explicit local development can offer the server-verified login',()=>{assert.equal(devTestSignInEnabled(env,'localhost'),true);});
