const {build}=require('esbuild');
const {chromium}=require('@playwright/test');
const {createServer}=require('node:http');const fs=require('node:fs');const assert=require('node:assert/strict');
(async()=>{
 await build({entryPoints:[__dirname+'/browser-entry.jsx'],bundle:true,outfile:'/tmp/hanzo-i18n-browser.js',nodePaths:[require('node:path').resolve(__dirname, '../node_modules')],plugins:[{name:'test-catalogs',setup(b){b.onLoad({filter:/\/loaders.js$/},()=>({contents:'export const loaders = {};',loader:'js'}))}}]});
 const server=createServer((req,res)=>{res.setHeader('Content-Type',req.url==='/app.js'?'text/javascript':'text/html');res.end(req.url==='/app.js'?fs.readFileSync('/tmp/hanzo-i18n-browser.js'):'<!doctype html><html lang="en-US" dir="ltr"><body><div id="root"></div><script src="/app.js"></script></body></html>');}).listen(0,'127.0.0.1');
 await new Promise(r=>server.once('listening',r));server.unref();const browser=await chromium.launch({headless:true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {})});
 try{const page=await browser.newPage();const origin=`http://127.0.0.1:${server.address().port}`;
 await page.goto(origin);await page.locator('select').selectOption('ar');await page.getByRole('heading',{name:'مرحبًا'}).waitFor();
 assert.equal(await page.locator('html').getAttribute('dir'),'rtl');assert.equal(await page.locator('aside').getAttribute('data-side'),'right');
 assert.equal(await page.locator('select option').count(),36);
 await page.reload();await page.getByRole('heading',{name:'مرحبًا'}).waitFor();
 await page.goto(origin+'/?user=bob');await page.getByRole('heading',{name:'Welcome'}).waitFor();assert.equal(await page.locator('html').getAttribute('dir'),'ltr');
 await page.locator('select').selectOption('fr-FR');await page.getByRole('alert').waitFor();assert.equal(await page.locator('select').inputValue(),'en-US');
 await page.locator('select').selectOption('ar');await page.getByRole('heading',{name:'مرحبًا'}).waitFor();
 await page.locator('select').selectOption('en-US');await page.getByRole('heading',{name:'Welcome'}).waitFor();assert.equal(await page.locator('html').getAttribute('dir'),'ltr');
 console.log('PASS: 36 choices, Arabic text/RTL, reload persistence, account isolation, load failure recovery, switching back to LTR');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
