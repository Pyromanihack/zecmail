// One-file visual demo. Never includes IPC, a miner, a real address or any outbound connection.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const read=f=>fs.readFileSync(path.join(__dirname,'../ui',f),'utf8').replace(/\r\n/g,'\n');
const data=(f,mime)=>'data:'+mime+';base64,'+fs.readFileSync(path.join(__dirname,'../ui',f)).toString('base64');
function sample(pools,device){
 let active=true,base=Date.now()-1874000,session=1,pending,plan;
 const ua='nu1…DEMO',ta='N1…DEMO';
 const first=pools[0];
 plan={input:{mode:'pool',tier:'balanced',kind:'nu1',manual:false,payout:ua,worker:'Node-01',server:first.host+':3334',tls:true}};
 const max=device.threads, tiers=[Math.ceil(max/4),Math.ceil(max/2),max];
 const threads=()=>tiers[['eco','balanced','max'].indexOf(plan.input.tier)];
 const seconds=()=>Math.floor((Date.now()-base)/1000);
 let seq,events,history,phase,next,prepared,high,accepted,rejected,jobs,height,latency,diff,stamp;
 function push(kind,value=null,at_secs=seconds()){
   events.push({kind,value,at_secs,seq:++seq});events=events.slice(-24);
 }
 function rate(k){return Math.round((1020+111*Math.sin(k*.4)+58*Math.cos(k*3.5)+53*Math.sin(k*7))*threads()*(high?1:.12));}
 function speed(){
   stamp=seconds();const v=rate(stamp);history.push(v);history=history.slice(-38);push('speed',v);
 }
 function restart(){
   base=Date.now()-1874000;phase='mining';active=high=true;prepared=2170;
   seq=0;events=[];height=16755;jobs=75;diff='120K';accepted=36;rejected=0;latency=42;
   history=Array.from({length:37},(_,i)=>rate(seconds()-(37-i)*10));
   push('dataset_ready',prepared,2);push('ready',threads(),2);push('accepted',36,1836);push('job',height,1867);speed();
   next=Date.now()+10000;
 }
 function event(kind){
   if(!active)return;
   next=Date.now()+10000;
   if(kind==='disconnected'){
     history=[];
     if(phase==='disconnected'){
       phase='mining';jobs++;push('job',height);push('ready',threads());speed();
     }else{phase='disconnected';push(kind);}
     return;
   }
   if(phase!=='mining')return;
   if(kind==='dataset'){
     phase='initializing';prepared=null;history=[];push('dataset');next=Date.now()+2100;
   }else if(kind==='job'){
     jobs++;height++;diff=diff==='120K'?'96K':'120K';push('job',height);
   }else if(kind==='boost'){
     high=!high;speed();
   }else if(kind==='accepted'){
     latency=39;push(kind,++accepted);
   }else if(kind==='rejected'){
     latency=83;push(kind,++rejected);
   }
 }
 function frame(){
   if(Date.now()>=next&&phase==='initializing'){
     prepared=2100;phase='mining';push('dataset_ready',prepared);push('ready',threads());speed();next=Date.now()+10000;
   }else if(phase==='mining'&&seconds()-stamp>=10)speed();
   const live=phase==='mining', s=seconds();
   return {phase,running:active,uptime_secs:active?s:0,hashrate:live?history.at(-1):null,
     hashrate_60s:live&&history.length>=6?history.slice(-6).reduce((a,b)=>a+b,0)/6:null,
     rate_age_secs:live?s-stamp:null,accepted,rejected,jobs,height,difficulty:diff,
     latency_ms:live?latency:null,threads:live?threads():null,huge_pages:live?threads()+'/'+threads():null,
     dataset_ready_ms:prepared,memory_kib:live?threads()*2048:null,
     history:[...history],event_seq:seq,events:[...events]};
 }
 restart();
 window.MiningPreview=async({op,input,id,kind})=>{
   if(op==='init')return {ua,ta,pools,tiers,cpu_model:device.model,device_local:device.local,snapshot:frame(),live:plan};
   if(op==='status')return {snapshot:frame(),rewards:[],tip:height-1,peers:15};
   if(op==='example'){event(kind);return frame();}
   if(op==='stop'){active=false;phase='stopped';push('stopped');return frame();}
   if(op==='review'){
     const p=pools.find(r=>r.host===input.server.split(':')[0]);
     if(!/^[a-zA-Z0-9.-]+:[1-9]\d{0,4}$/.test(input.server))throw Error('endpoint');
     if(p?.kind==='Kr')throw Error('account');
     if(!input.payout.startsWith(input.kind))throw Error('address');
     const solo=input.mode!=='pool',port=Number(input.server.split(':')[1]);
     if(p&&port!==(solo?input.tls?p.soloTls:p.solo:input.tls?p.secure:p.port))throw Error('port');
     pending={id:String(++session),plan:{input,pool:p?.name,fee:p?.fee,minimum:solo?p?.soloMin:p?.min,
      pin:p===first&&input.tls,scheme:solo?'SOLO':p?.scheme,threads:tiers[['eco','balanced','max'].indexOf(input.tier)]}};
     return pending;
   }
   if(op==='cancel'){pending=null;return;}
   if(op==='start'&&id===pending?.id){plan=pending.plan;pending=null;restart();return frame();}
   throw Error('expired');
 };
}
// Browser APIs cannot identify the host CPU. Opt in only for a local preview.
const os=require('node:os'),local=process.argv.includes('--local-cpu');
const device=local?{local,model:(os.cpus()[0]?.model||'').trim().slice(0,120),threads:os.availableParallelism()}:
 {local,model:'AMD Ryzen 7 7800X3D 8-Core Processor',threads:16};
const embedded=JSON.stringify(device).replaceAll('<','\\u003c');
const css=read('assets/fonts.css').replace(/url\("([^"]+)"\)/g,(_,p)=>'url("'+data('assets/'+p,'font/woff2')+'")')+'\n'+read('css/mining.css')+'\n'+read('css/mining-process.css')+'\nnav button:disabled,.end button:disabled{opacity:.82}';
const script='('+sample.toString()+')('+read('assets/mining-pools.json')+','+embedded+');\n'+read('js/lang-mining.js')+'\n;'+read('js/mining-visual.js')+'\n;'+read('js/mining-process.js')+'\n;'+read('js/mining.js');
const sha=s=>"'sha256-"+crypto.createHash('sha256').update(s).digest('base64')+"'";
const csp="default-src 'none'; script-src "+sha(script)+"; style-src "+sha(css)+"; font-src data:; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'";
const html=read('mining.html').replace(/<link rel="stylesheet".*\n/g,'').replace(/<script src=.*\n/g,'')
.replaceAll(/"(assets\/.*?\.svg)"/g,(_,f)=>'"'+data(f,'image/svg+xml')+'"')
.replace('<meta charset="utf-8">',()=>'<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+csp+'"><style>'+css+'</style>')
.replace('</body>',()=>'<script>'+script+'</script></body>');
fs.writeFileSync(process.argv[2],html);
