import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadAccountLocale, saveAccountLocale } from '../src/account.js';
test('IAM locale sync reads and merges only the caller locale', async () => {
 const original = globalThis.fetch; const calls=[];
 globalThis.fetch=async (url, options)=>{calls.push({url,...options});return {ok:true,json:async()=>({status:'ok',data:{locale:'ar',appearance:{density:'compact'}}})};};
 try {
  const account={base:'https://identity.example/',token:'test-only'};
  assert.equal(await loadAccountLocale(account),'ar');
  await saveAccountLocale(account,'ar-AE');
  assert.equal(calls[0].body,'{}');assert.deepEqual(JSON.parse(calls[1].body),{locale:'ar'});
  assert.equal(calls[1].credentials,'omit');assert.equal(calls[1].headers.Authorization,'Bearer test-only');
  assert.equal(calls[1].url,'https://identity.example/v1/iam/preferences');
 }finally{globalThis.fetch=original;}
});
test('IAM HTTP-200 error envelopes and failed readback are refused', async () => {
 const original=globalThis.fetch;
 try {
  globalThis.fetch=async()=>({ok:true,json:async()=>({status:'error'})});
  await assert.rejects(()=>saveAccountLocale({base:'https://identity.example',token:'test'},'ar'));
  globalThis.fetch=async()=>({ok:true,json:async()=>({status:'ok',data:{locale:'en-US'}})});
  await assert.rejects(()=>saveAccountLocale({base:'https://identity.example',token:'test'},'ar'));
 }finally{globalThis.fetch=original;}
});
