// Desktop navigation. Only a running session can display the persistent Stop control.
(()=>{
  'use strict';
  const available=!/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const tr=(en,zh,ko)=>{const lang=window.ZecI18n?.locale()||document.documentElement.lang;
    return lang.startsWith('zh')?zh:lang.startsWith('ko')?ko:window.ZecI18n?.t?.(en)||en;};
  const open=()=>go('mining.html');
  window.ZMiningLink=Object.freeze({available,open,title:()=>tr('Mining','挖矿','채굴')});
  if(!available||location.pathname.endsWith('/mining.html'))return;
  const key='zecmail.mining.active';
  let timer,bar;
  function clear(){
    clearInterval(timer);bar?.remove();
    try{sessionStorage.removeItem(key);}catch{}
  }
  async function pulse(){
    try{
      if(!await api('mining',{req:{op:'heartbeat'}})){clear();return;}
      if(bar)return;
      bar=document.createElement('aside');bar.id='mining-status';
      const openBtn=document.createElement('button'),stop=document.createElement('button');
      openBtn.textContent=tr('● Mining','● 挖矿中','● 채굴 중'); openBtn.onclick=open;
      stop.textContent=tr('■ Stop','■ 停止','■ 중지');
      stop.onclick=async()=>{try{await api('mining',{req:{op:'stop'}});clear();}catch{open();}};
      bar.append(openBtn,stop);document.body.append(bar);
    }catch{/* the native watchdog stops a session without heartbeats */}
  }
  try{
    if(sessionStorage.getItem(key)==='1'){timer=setInterval(pulse,10000);pulse();}
  }catch{}
})();
