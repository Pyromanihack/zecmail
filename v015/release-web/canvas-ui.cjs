// Exercise both offline readers with real parsing workers and an in-memory snapshot.
// Usage: node release-web/canvas-ui.cjs Viewer.html Web.html
'use strict';
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
require('../zecnero-wallet-gui/ui/js/zdraw.js');

const id=n=>n.toString(16).padStart(64,'0');
const drawing=globalThis.ZDraw.example();
const link='[Docs](https://example.org/document)';
const image='![Preview](ipfs://bafkrei'+'a'.repeat(52)+')';
const body=['ZMD1','**Shared note**','','```math','\\frac{1}{2} + x^2','```','',
  '```zdraw',drawing,'```','',link,image,'<img src="https://example.org/hidden">'].join('\n');
const snapshot={network:'mainnet',chain_tip:5,events:[
  {kind:'post',id:id(1),author:id(11),text:'#ZecMail/frequency\n'+body,created:3},
  {kind:'reply',id:id(2),author:id(12),target:id(1),text:'ZMD1\n**Reply**',created:4},
  {kind:'post',id:id(3),author:id(11),text:'```math\nx^2\n```',created:1}
]};
async function run(browser,file,embedded) {
  const context=await browser.newContext({offline:true,serviceWorkers:'block',viewport:{width:390,height:840}});
  try {
    const page=await context.newPage(),errors=[];
    page.setDefaultTimeout(10000);
    page.on('pageerror',error=>errors.push(error.message));
    page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
    await context.route(/^https?:/,route=>{errors.push(route.request().url());return route.abort();});
    await page.goto(pathToFileURL(file).href);
    if(embedded)await page.locator('#go-community').click();
    const host=embedded?page.frameLocator('iframe.reader'):page;
    await host.locator('input[accept=".json,application/json"]').setInputFiles({
      name:'canvas.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(snapshot))
    });
    const post=host.locator('.posts [data-post="'+id(1)+'"]');
    await post.locator('.zmath[data-state=ready] math mfrac').waitFor();
    const board=post.locator('.zdraw-view canvas');
    await board.waitFor();
    assert.ok(await board.evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(b=>b)));
    await post.locator('.zc-copy').first().click({trial:true});
    assert.equal(await post.locator('.zc-edit').count(),0);
    const plain=host.locator('.posts [data-post="'+id(3)+'"] .message');
    assert.equal(await plain.textContent(),snapshot.events[2].text);
    assert.equal(await plain.locator('.zmath').count(),0);
    await post.locator('.post-link').click();
    const full=host.locator('#detail [data-post="'+id(1)+'"] .message');
    await full.locator('.zmath[data-state=ready] math mfrac').waitFor();
    await host.locator('#detail .thread .message strong').waitFor();
    assert.equal(await full.locator('a,img,.zmd-link,iframe,script').count(),0);
    for(const literal of [link,image])assert.ok((await full.innerText()).includes(literal));
    assert.equal(await full.locator('.zmd-source pre').textContent(),body.slice(5));
    await full.locator('[data-action="expand"]').click();
    await host.locator('.zdraw-full[open] canvas').waitFor();
    await host.locator('.zdraw-full [data-action="close"]').click();
    if(!embedded){
      await page.evaluate(()=>{
        localStorage.setItem('zecmail.markdown.plain.v1','1');
        dispatchEvent(new Event('zecmail-markdown-preference'));
      });
      assert.equal(await full.locator('[data-zmd=plain]').textContent(),body.slice(5));
      assert.equal(await full.locator('math,canvas').count(),0);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',embedded?'Web':'Viewer','Markdown, MathML, drawing, reply, literal links, plain text and offline sandbox');
  }finally{await context.close();}
}
(async()=>{
  const [viewer,web]=process.argv.slice(2);
  const browser=await chromium.launch({channel:process.platform==='win32'?'msedge':undefined,
    headless:true,args:['--disable-background-networking','--no-first-run']});
  try{await run(browser,viewer,false);await run(browser,web,true);}
  finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
