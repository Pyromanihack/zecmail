// Local UI tests only. No wallet files, wallet IPC or network.
'use strict';
const {readFileSync,readdirSync}=require('node:fs');
const {join}=require('node:path');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const ui=join(__dirname,'../ui');
const read=f=>readFileSync(join(ui,f),'utf8');
const extra=['fr','ja','it','de'];
const languages=['en','zh-CN','ko',...extra];
const files=['i18n-catalog','community-i18n','community-rules','vault-i18n','mail-privacy-i18n',
             'lang-wallet','lang-extra','lang-mail','lang-community','i18n'];
function boot(language) {
  const state={lang:language},events={};
  const document={title:'Wallet',documentElement:{},body:{childNodes:[]},
    addEventListener:(name,fn)=>events[name]=fn,querySelectorAll:()=>[]};
  const localStorage={getItem:()=>state.lang,setItem:(k,value)=>{assert.equal(k,'zecmail.ui.locale.v1');state.lang=value;}};
  const context=vm.createContext({window:{dispatchEvent:()=>{}},document,localStorage,Event:class{}});
  for(const f of files) vm.runInContext(read('js/'+f+'.js'),context,{filename:f});
  return {...context.window,document,state,events};
}
test('all selectors and entry pages load extended local dictionaries',()=>{
  for(const f of readdirSync(ui).filter(f=>f.endsWith('.html'))){
    const html=read(f);
    if(html.includes('js/i18n.js')){
      for (const part of ['wallet','extra']) {
        const start=html.indexOf('js/lang-'+part+'.js');
        assert(start>=0&&start<html.indexOf('js/i18n.js'),f);
      }
    }
    if(!['mail','welcome','settings','community','mining'].includes(f.slice(0,-5)))continue;
    const select=html.match(/<select[^>]+(?:data-zecmail-language|id="language")[^>]*>([\s\S]*?)<\/select>/);
    assert(select,f);
    assert.deepEqual([...select[1].matchAll(/value="([^"]+)"/g)].map(m=>m[1]).sort(),[...languages].sort(),f);
  }
});
test('all registered terms have four non-empty, local translations',()=>{
  const {ZecLangExtra:ext,ZecMailLocaleCatalog:original}=boot('fr');
  const gaps=Object.keys(original).filter(k=>!ext[k.trim()]&&!ext[k.trim().replace(/\s+/g,' ')]);
  assert.deepEqual(gaps,[]);
  for(const [key,row] of Object.entries(ext)){
    assert.equal(row.length,4,key);
    assert(row.every(v=>typeof v==='string'&&v.trim()&&!v.includes('\\n')),key);
  }
  console.log('Base strings',Object.keys(original).length,'extended strings',Object.keys(ext).length);
});
test('all mining tokens have four non-empty translations',()=>{
  const box=vm.createContext({window:{}});
  for(const f of ['lang-mining','mining-process'])vm.runInContext(read('js/'+f+'.js'),box);
  const tokens=read('js/mining.js').match(/const dict=(\{[\s\S]+?\n\});/);
  const dict=vm.runInNewContext('('+tokens[1]+')',box.window);
  assert.deepEqual(Object.keys(dict).sort(),Object.keys(box.window.ZecMiningLang).sort());
  for(const row of Object.values(box.window.ZecMiningLang))assert(row.length===4&&row.every(t=>t.trim()));
});
test('a change persists without translating addresses, opaque data or numeric amounts',()=>{
  const regions={fr:'fr-FR',it:'it-IT',de:'de-DE',ja:'ja-JP'};
  const set=boot('en');
  for (const lang of extra) {
    set.events.change({target:{value:lang,matches:()=>true}});
    const api=set.ZecI18n;
    assert.equal(set.state.lang,lang);
    assert.equal(api.locale(),regions[lang]);
    assert.equal(set.document.documentElement.lang,lang);
    assert.equal(boot(set.state.lang).ZecI18n.locale(),regions[lang]);
    for(const k of ['Overview','Wallet','Keys & backup','Z Identity'])assert.notEqual(api.t(k),k==='Wallet'&&lang==='de'?'':k,k);
    const msg=api.display('Not enough spendable funds: this needs 1.20450001 ZMR including the fee, 0.54321008 ZMR is spendable.');
    assert.deepEqual(msg.match(/[\d.]+ ZMR/g),['1.20450001 ZMR','0.54321008 ZMR']);
    assert.match(api.display('Sent to nu1example123'),/nu1example123$/);
    assert.match(api.display('Synced · block 1,200 of 1,201'),/1,200.*1,201/);
    assert.doesNotMatch(api.display('4 peers'),/[가-힣]/);
    assert.equal(api.display('unmapped 0123456789ZMR'),'unmapped 0123456789ZMR');
    assert.equal(api.zmrAmount('0.00000001'),'0.00000001 ZMR');
  }
  assert.equal(boot('xx').ZecI18n.locale(),'en-US');
});
