// Local fixtures only. This test never downloads, launches or connects a miner.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const root=path.resolve(process.argv[2]), page=pathToFileURL(path.join(root,'Zecmail-Mining-Demo.html')).href;
const shots=process.argv[3]?path.resolve(process.argv[3]):null;
if(shots)fs.mkdirSync(shots,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:process.platform==='win32'?'msedge':undefined,headless:true,args:['--disable-background-networking','--no-first-run']});
 try{
 const p=await browser.newPage({viewport:{width:1440,height:960},offline:true}),errors=[];
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250));});
 p.on('pageerror',e=>errors.push(e.message));
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url());});
 p.setDefaultTimeout(5000);
 async function shot(name){
   if(!shots)return;await p.mouse.move(2,2);await p.screenshot({path:path.join(shots,name+'.png'),fullPage:true});
 }
 async function fit(){assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
 await p.goto(page);assert.deepEqual(errors,[]);
 await p.waitForSelector('body[data-mining]');
 assert(await p.locator('#demo').isVisible());
 await fit();await shot('Mining-CN');
 await p.selectOption('#language','en');await shot('Mining-EN');
 await p.click('#action');await p.click('[data-mode=solo]');
 await p.click('#directory');await shot('Solo-Pools');
 await p.locator('.pool button').filter({hasText:'zmr.rabidmining.com:9034'}).click();
 assert.equal(await p.inputValue('#kind'),'N1');
 assert.equal(await p.inputValue('#address'),'N1…DEMO');
 await p.check('#manual');await p.fill('#address','N1manual');
 await p.click('[data-tier=max]');assert.match(await p.textContent('#count'),/16 \/ 16/);
 await p.click('[data-mode=pool]');
 assert.equal(await p.inputValue('#address'),'N1manual');
 assert.equal(await p.inputValue('#server'),'zmr.rabidmining.com:9033');
 await p.click('[data-mode=solo]');await p.click('#action');
 assert(await p.isDisabled('#confirm'));await shot('Solo-Review');
 await p.check('#consent');await p.click('#confirm');await p.waitForSelector('body[data-mining]');
 await p.click('#action');await p.uncheck('#manual');
 await p.check('#bridge');assert.equal(await p.inputValue('#server'),'127.0.0.1:3333');
 await p.click('[data-mode=pool]');await p.fill('#server','stratum.zecnero.org:3334');
 assert.equal(await p.inputValue('#kind'),'nu1');assert(await p.isChecked('#tls'));
 await p.click('[data-tier=eco]');await p.click('#action');await p.click('#close');
 assert(!(await p.locator('body[data-running]').count()));
 for(const width of [1280,960,390]){await p.setViewportSize({width,height:840});await fit();}
 assert.deepEqual(errors,[]);
 console.log('PASS offline demo, SOLO and pooled ports, current wallet vs manual, tiers, confirmation, cancel, loopback bridge, 4 widths');
 const q=await browser.newPage({offline:true,viewport:{width:1280,height:850}});q.setDefaultTimeout(6000);
 q.on('pageerror',e=>errors.push(e.message));
 const pools=JSON.parse(fs.readFileSync(path.join(__dirname,'../ui/assets/mining-pools.json')));
 await q.addInitScript(pools=>{
   const ua='nu1fixture',ta='N1fixture';let installed=false,run=false;
   window.calls=[];
   window.__TAURI__={core:{invoke:async(cmd,{req})=>{
     if(cmd!=='mining')throw Error('wrong command');
     window.calls.push(req);
     const snapshot={phase:run?'mining':'idle',running:run,hashrate:run?3500:null,history:[3333,3500],accepted:run?4:0};
     if(req.op==='init')return {ua,ta,pools,tiers:[3,6,12],component:installed?null:'missing',package:{url:'https://example.invalid/fixture',name:'fixture'},snapshot};
     if(req.op==='install'){installed=true;return true;}
     if(req.op==='status')return {snapshot,rewards:[],tip:400,peers:4};
     if(req.op==='review')return {id:'one-shot',plan:{input:req.input,threads:3,pool:'Zecnero',pin:'pin',scheme:'PPLNS'}};
     if(req.op==='start'){run=true;return {...snapshot,running:true,phase:'starting'};}
     if(req.op==='stop'){run=false;return {phase:'stopped',running:false};}
     throw Error(req.op);
   }}};
 },pools);
 await q.goto(pathToFileURL(path.join(__dirname,'../ui/mining.html')).href);
 await q.waitForSelector('#install');assert(await q.isDisabled('#action'));
 assert(!(await q.evaluate(()=>window.calls.some(c=>['start','install'].includes(c.op)))));
 await q.click('#install');assert(await q.isDisabled('#confirm'));
 await q.check('#consent');await q.click('#confirm');await q.waitForSelector('#component[hidden]',{state:'attached'});
 assert(!(await q.evaluate(()=>window.calls.some(c=>c.op==='start'))));
 await q.fill('#server','stratum.zecnero.org:3334');
 await q.click('#action');await q.check('#consent');await q.click('#confirm');
 await q.waitForSelector('body[data-mining]');
 assert.equal(await q.textContent('#rate'),'3.50 kH/s');assert(await q.isDisabled('#server'));
 assert.deepEqual(await q.evaluate(()=>window.calls.find(c=>c.op==='start')),{op:'start',id:'one-shot',confirmed:true});
 await q.click('#action');assert.equal(await q.evaluate(()=>sessionStorage.getItem('zecmail.mining.active')),null);
 assert.deepEqual(errors,[]);
 console.log('PASS desktop mock IPC, separate consent for package and session, token-only start, hashrate, stop');
 const link=await browser.newPage({offline:true});
 link.setDefaultTimeout(5000);
 link.on('pageerror',e=>errors.push(e.message));
 await link.goto(pathToFileURL(path.join(__dirname,'../ui/assets/mining-pools.json')).href);
 await link.evaluate(()=>{
   sessionStorage.setItem('zecmail.mining.active','1');
   window.ops=[];
   window.api=async(cmd,{req})=>{window.ops.push(req.op);return true;};
 });
 await link.addScriptTag({path:path.join(__dirname,'../ui/js/mining-link.js')});
 await link.click('#mining-status button:last-child');
 await link.waitForSelector('#mining-status',{state:'detached'});
 assert.deepEqual(await link.evaluate(()=>window.ops),['heartbeat','stop']);
 assert.deepEqual(errors,[]);
 console.log('PASS cross-page stop and mining status cleanup');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
