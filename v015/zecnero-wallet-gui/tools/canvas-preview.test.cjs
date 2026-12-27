// Real offline browser round-trip. No wallet, mainnet or HTTP resources.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const file=path.resolve(process.argv[2]),url=pathToFileURL(file).href;
const folder=process.argv[3],errors=[];
async function shot(p,n){
  if(!folder)return;
  fs.mkdirSync(folder,{recursive:true});
  await p.mouse.move(2,2);
  await p.screenshot({path:path.join(folder,n+'.png'),fullPage:true});
}
(async()=>{
 const browser=await chromium.launch({channel:process.platform==='win32'?'msedge':undefined,headless:true,args:['--disable-background-networking','--no-first-run']});
 try{
  async function open(w,h,mobile){
   const p=await browser.newPage({viewport:{width:w,height:h},isMobile:mobile,hasTouch:mobile,offline:true});
   p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
   p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push(r.url())});
   p.on('console',c=>{if(c.type()==='error')errors.push(c.text())});
   p.setDefaultTimeout(6000);
   await p.goto(url);await p.waitForSelector('.zmath math mfrac');await p.waitForSelector('.zdraw-view canvas');
   return p;
  }
  const p=await open(1450,965,false);
  const fixture=fs.readFileSync(path.join(__dirname,'fixtures/orbit.zmd'),'utf8').replace(/\r\n/g,'\n');
  assert.equal(await p.locator('#raw').textContent(),fixture);
  await shot(p,'01-Post');
  await p.click('.zc-card[data-kind=math] .zc-edit');
  await p.waitForSelector('dialog .zmath math');
  await shot(p,'02-Formula');
  await p.fill('.zc-input','\\frac{a}{b}');await p.waitForSelector('dialog .zmath math');
  await p.click('.zc-primary');
  await p.waitForSelector('.zc-card .zmath math');
  const source0=await p.locator('#input').inputValue();
  assert.ok(source0.includes('\\frac{a}{b}')&&!source0.includes('\\sqrt'));
  await p.click('.zc-card[data-kind=zdraw] .zc-edit');
  const canvas=p.locator('dialog.zdraw-editor canvas'),box=await canvas.boundingBox();
  await shot(p,'03-Canvas');
  await p.click('[data-tool="rect"]');
  await p.mouse.move(box.x+box.width*.26,box.y+box.height*.4);
  await p.mouse.down();await p.mouse.move(box.x+box.width*.35,box.y+box.height*.6,{steps:7});await p.mouse.up();
  await p.click('[data-action=undo]');await p.click('[data-action=redo]');
  await p.click('[data-action=save]');await p.waitForSelector('.zdraw-view canvas');
  const source=await p.locator('#input').inputValue();
  assert.notEqual(source,source0);
  assert.equal((source.match(/ZD1:/g)||[]).length,1);
  await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text}}}));
  await p.click('#copy');
  assert.equal(await p.evaluate(()=>window.copied),source.trim());
  await p.evaluate(()=>{navigator.clipboard.writeText=async()=>{throw Error('denied')}});
  await p.click('#copy');
  assert.equal(await p.locator('#input').evaluate(f=>f.value.slice(f.selectionStart,f.selectionEnd)),source);
  console.log('PASS signed fixture parity, copy without metadata, manual fallback');
  const [download]=await Promise.all([p.waitForEvent('download'),p.click('#export')]);
  const buffer=fs.readFileSync(await download.path());
  assert.equal(buffer.toString(),'#ZecMail/frequency\nZMD1\n'+source);
  assert(!buffer.toString().includes('ipfs:'));
  console.log('PASS formula, vector edit, undo, redo, export',buffer.length,'bytes');
  const m=await open(390,844,true);
  await m.setInputFiles('#file',{name:'post.txt',mimeType:'text/plain',buffer});
  await m.waitForSelector('.zc-card math mfrac');await m.waitForSelector('.zdraw-view canvas');
  assert.equal(await m.locator('#input').inputValue(),source);
  assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  const pixels=page=>page.locator('.zdraw-view canvas').evaluate(c=>c.toDataURL());
  assert.equal(await pixels(m),await pixels(p));
  await m.tap('.zc-card[data-kind=zdraw] .zc-edit');
  await m.waitForSelector('dialog.zdraw-editor canvas');
  await shot(m,'mobile-board');
  const fit=await m.locator('dialog.zdraw-editor').evaluate(d=>[d.clientWidth,d.scrollWidth]);
  assert(fit[0]>=fit[1]-1,'dialog overflow '+fit);
  await m.tap('dialog [data-action=cancel]');
  await m.tap('#blank');await m.tap('.zc-draw');
  await m.tap('[data-action=example]');await m.tap('[data-action=save]');
  await m.waitForSelector('.zdraw-view canvas');
  console.log('PASS new browser context, touch import, exact drawing pixels, re-edit, insert');
  await p.reload();await p.selectOption('#locale','en');
  await p.waitForSelector('.zmath math');await p.waitForSelector('.zdraw-view canvas');await shot(p,'04-English');
  await p.click('#blank');
  await p.click('.zc-math');
  await p.fill('.zc-input','\\href{https://example.org}{test}');
  await p.waitForSelector('dialog .zmath[data-state=source]');assert(await p.locator('.zc-primary').isDisabled());
  await p.keyboard.press('Escape');
  await p.fill('#input','```zdraw\nZD1:bad\n```');await p.waitForSelector('pre.zmd-code');
  await p.fill('#input','汉'.repeat(1400));assert(await p.locator('#export').isDisabled());
  await p.click('.zc-draw');assert(!(await p.locator('dialog.zdraw-editor').count()));
  assert.deepEqual(errors,[]);
  console.log('PASS size enforcement, invalid data fallback and zero external requests');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
