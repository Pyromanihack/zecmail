// One-file visual demo. Never includes IPC, a miner, a real address or any outbound connection.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const read=f=>fs.readFileSync(path.join(__dirname,'../ui',f),'utf8').replace(/\r\n/g,'\n');
const data=(f,mime)=>'data:'+mime+';base64,'+fs.readFileSync(path.join(__dirname,'../ui',f)).toString('base64');
function sample(pools){
 let active=true,base=Date.now()-1874000,session=1,pending,plan;
 const ua='nu1…DEMO',ta='N1…DEMO';
 const first=pools[0];
 plan={input:{mode:'pool',tier:'balanced',kind:'nu1',manual:false,payout:ua,worker:'Node-01',server:first.host+':3334',tls:true}};
 function frame(){
  const s=Math.floor((Date.now()-base)/1000),count=active?Math.floor(s/51):0;
  const rate=k=>Math.round((2570+155*Math.sin(k*.4)+84*Math.cos(k*3.5)+35*Math.sin(k*7))*threads());
  const threads=()=>({eco:4,balanced:8,max:16})[plan.input.tier];
  const events=[['speed',rate(s)],['job',16755],['accepted',count],['speed',rate(s-9)],['job',16754],['ready',threads()]];
  return {phase:active?'mining':'stopped',running:active,uptime_secs:active?s:0,
   hashrate:rate(s),accepted:count,rejected:0,jobs:active?Math.floor(s/25):0,
   height:active?16755:null,latency_ms:active?42:null,threads:threads(),
   history:Array.from({length:38},(_,i)=>rate(s-37+i)),
   events:active?events.map(([kind,value],i)=>({kind,value,at_secs:Math.max(0,s-i*5)})).reverse():[{kind:'stopped',at_secs:0}]};
 }
 window.MiningPreview=async({op,input,id})=>{
   if(op==='init')return {ua,ta,pools,tiers:[4,8,16],snapshot:frame(),live:plan};
   if(op==='status')return {snapshot:frame(),rewards:[],tip:16754,peers:15};
   if(op==='stop'){active=false;return frame();}
   if(op==='review'){
     const p=pools.find(r=>r.host===input.server.split(':')[0]);
     if(!/^[a-zA-Z0-9.-]+:[1-9]\d{0,4}$/.test(input.server))throw Error('endpoint');
     if(p?.kind==='Kr')throw Error('account');
     if(!input.payout.startsWith(input.kind))throw Error('address');
     const solo=input.mode!=='pool',port=Number(input.server.split(':')[1]);
     if(p&&port!==(solo?input.tls?p.soloTls:p.solo:input.tls?p.secure:p.port))throw Error('port');
     pending={id:String(++session),plan:{input,pool:p?.name,fee:p?.fee,minimum:solo?p?.soloMin:p?.min,
      pin:p===first&&input.tls,scheme:solo?'SOLO':p?.scheme,threads:({eco:4,balanced:8,max:16})[input.tier]}};
     return pending;
   }
   if(op==='cancel'){pending=null;return;}
   if(op==='start'&&id===pending?.id){plan=pending.plan;pending=null;active=true;base=Date.now()-1874000;return frame();}
   throw Error('expired');
 };
}
const css=read('assets/fonts.css').replace(/url\("([^"]+)"\)/g,(_,p)=>'url("'+data('assets/'+p,'font/woff2')+'")')+'\n'+read('css/mining.css')+'\nnav button:disabled,.end button:disabled{opacity:.82}';
const script='('+sample.toString()+')('+read('assets/mining-pools.json')+');\n'+read('js/mining-visual.js')+'\n;'+read('js/mining.js');
const sha=s=>"'sha256-"+crypto.createHash('sha256').update(s).digest('base64')+"'";
const csp="default-src 'none'; script-src "+sha(script)+"; style-src "+sha(css)+"; font-src data:; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'";
const html=read('mining.html').replace(/<link rel="stylesheet".*\n/g,'').replace(/<script src=.*\n/g,'')
.replaceAll(/"(assets\/.*?\.svg)"/g,(_,f)=>'"'+data(f,'image/svg+xml')+'"')
.replace('<meta charset="utf-8">',()=>'<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+csp+'"><style>'+css+'</style>')
.replace('</body>',()=>'<script>'+script+'</script></body>');
fs.writeFileSync(process.argv[2],html);
