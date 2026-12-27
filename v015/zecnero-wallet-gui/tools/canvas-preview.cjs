/* Build a local, wallet-free test page with the exact native editor and parsers. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const dest=process.argv[2];
if(!dest||!dest.toLowerCase().endsWith('.html'))throw Error('Provide output.html');
const read=relative=>fs.readFileSync(path.join(__dirname,relative),'utf8').replace(/\r\n?/g,'\n');
const css=['markdown','zmath','zdraw','zcards'].map(name=>read('../ui/css/'+name+'.css')).concat(read('canvas-preview.css')).join('\n');
const script=['vendor/marked-source','vendor/katex-source','js/markdown-worker','js/zmath','js/zdraw','js/zcards','js/markdown','js/community-model']
  .map(s=>read('../ui/'+s+'.js')).concat(read('canvas-preview.js')).join('\n;\n');
if(/<\/script|\.innerHTML\b|\.outerHTML\b|\.fetch\(/i.test(script)||/<\/style|@import|url\(/i.test(css))throw Error('Unexpected content');
const hash=s=>"'sha256-"+crypto.createHash('sha256').update(s).digest('base64')+"'";
const csp=["default-src 'none'","img-src data:","style-src "+hash(css),"script-src "+hash(script),"worker-src blob:","base-uri 'none'","object-src 'none'","form-action 'none'","connect-src 'none'"].join('; ');
const icon='data:image/svg+xml;base64,'+Buffer.from(read('../ui/assets/zecmail.svg')).toString('base64');
const license=['../LICENSE-MIT','../ui/vendor/katex-LICENSE.md','../ui/vendor/marked-LICENSE.md'].map(read).join('\n\n').replaceAll('&','&amp;').replaceAll('<','&lt;');
const html=`<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="dark"><title>Zecmail Masquerade · Canvas</title>
<link rel="icon" href="${icon}"><style>${css}</style></head>
<body><header class="mast"><img width="42" height="42" src="${icon}" alt="">
<div class="brand"><strong>Zecmail</strong><small>Masquerade</small></div>
<span class="divider"></span><b data-label="studio"></b>
<div class="spacer"></div><span class="off" data-label="offline"></span>
<select id="locale" aria-label="Language"><option value="zh-CN">简体中文</option><option value="en">English</option><option value="ko">한국어</option></select></header>
<main>
<header class="row top"><div><div class="eyebrow">ZECMAIL &nbsp; / &nbsp; CANVAS</div><h1 data-label="page"></h1></div>
<div class="row actions"><button id="load" data-label="load"></button><input id="file" type="file" accept=".txt,text/plain" hidden>
<button id="export" class="save" data-label="export"></button></div></header>
<div id="notice" role="status" hidden></div>
<div class="workspace">
<section id="editor" class="panel">
<header class="row"><h2>Markdown</h2><div class="spacer"></div><button id="sample" data-label="sample"></button><button id="blank" data-label="blank"></button><button id="copy" data-label="copy"></button></header>
<div id="draft"><textarea spellcheck="false" id="input" maxlength="4096" aria-label="Markdown"></textarea></div>
<div class="budget"><div class="row"><span data-label="total"></span><div class="spacer"></div><output id="used"></output></div><progress id="meter" value="0" max="4000"></progress></div>
<div class="note"><b data-label="hint"></b><p data-label="info"></p></div>
</section>
<section class="panel" id="reading"><header class="row"><h2 data-label="preview"></h2><div class="spacer"></div><button id="rawBtn" data-label="source" aria-pressed="false"></button></header>
<div id="display"></div><pre id="raw" hidden></pre></section>
</div>
<footer><span data-label="scope"></span><details><summary>Licenses</summary><pre>${license}</pre></details></footer></main>
<script>${script}</script></body></html>`;
fs.mkdirSync(path.dirname(path.resolve(dest)),{recursive:true});
fs.writeFileSync(dest,html);
console.log('Offline Canvas editor',dest,Buffer.byteLength(html),'bytes');
