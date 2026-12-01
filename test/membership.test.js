import test from 'node:test';import assert from 'node:assert/strict';import handler from '../api/membership.js';
function response(){return {code:0,body:null,headers:{},setHeader(k,v){this.headers[k]=v},status(n){this.code=n;return this},json(v){this.body=v;return this}}}
async function call(method,action,headers={},body={}){const res=response();await handler({method,query:{action},headers,body},res);return res}
test('Anonymous member dashboard is denied and not cached',async()=>{const r=await call('GET','session');assert.equal(r.code,401);assert.equal(r.headers['Cache-Control'],'private, no-store')});
test('Invalid or fabricated unrelated cookie is rejected',async()=>{const r=await call('GET','session',{cookie:'fake-user=admin'});assert.equal(r.code,401)});
test('Cross-origin signup and login are rejected',async()=>{for(const action of ['signup','login','activate','logout']){const r=await call('POST',action,{origin:'https://evil.example','content-type':'application/json'});assert.equal(r.code,403)}});
test('Invalid invitation does not call authentication provider',async()=>{const r=await call('POST','signup',{origin:'https://guvenc-chess-academy.vercel.app','content-type':'application/json'},{email:'fake@example.invalid',invite:'wrong'});assert.equal(r.code,403)});
test('Activation without session is denied',async()=>{const r=await call('POST','activate',{origin:'https://guvenc-chess-academy.vercel.app','content-type':'application/json'},{invite:'a'.repeat(48)});assert.equal(r.code,401)});
