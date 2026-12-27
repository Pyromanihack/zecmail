(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const labels={
    studio:['矢量画板','Vector canvas','벡터 캔버스'],
    page:['写一篇图文帖','Create a post','게시물 쓰기'],
    offline:['离线体验','Offline preview','오프라인 미리보기'],
    total:['含板块和格式标记','Including board and format','게시판 및 형식 포함'],
    load:['导入正文','Import text','본문 불러오기'],
    export:['导出正文 ↓','Export text ↓','본문 내보내기 ↓'],
    blank:['新建','New','새 글'],sample:['轨道示例','Orbit example','궤도 예시'],
    copy:['复制','Copy','복사'],
    copied:['已复制 Markdown。可粘贴到支持画板的社区客户端，选择「实时预览」。','Markdown copied. Paste it into a Canvas-enabled Community editor and choose Live preview.','마크다운을 복사했습니다. 캔버스를 지원하는 커뮤니티 편집기에 붙여넣고 실시간 미리보기를 선택하세요.'],
    manual:['已选中 Markdown，请用系统复制功能。','Markdown selected. Use your device’s Copy command.','마크다운을 선택했습니다. 기기의 복사 기능을 사용하세요.'],
    preview:['实时预览','Live preview','실시간 미리보기'],
    source:['查看完整正文','Wire text','전체 본문'],
    hint:['图形也在正文里','Drawings travel as text','그림도 본문에 담깁니다'],
    info:['点预览里的「编辑」修改公式或画板。导出文本，再用另一台设备打开此页并导入，即可还原图文。','Select Edit in the preview to change a formula or drawing. Export the text and import it on another device to reconstruct the post.','미리보기에서 편집을 눌러 수식과 그림을 수정하세요. 저장한 본문을 다른 기기에서 불러올 수 있습니다.'],
    scope:['本页不连接钱包、不上传图片、不发交易。关闭前请导出正文。','Offline only. No wallet, uploads or transactions. Export before closing.','지갑 연결, 업로드, 거래 없이 실행됩니다. 닫기 전에 내보내세요.'],
    limit:['正文超过 4000 字节，请删减。','Over 4000 bytes. Shorten the post.','4000바이트를 초과했습니다.'],
    invalid:['请选择本页导出的 UTF-8 正文文件，最多 4000 字节。','Select an exported UTF-8 post of up to 4000 bytes.','내보낸 UTF-8 본문 파일을 선택하세요. 최대 4000바이트입니다.'],
    replace:['替换未导出的内容？','Replace this unsaved draft?','저장하지 않은 내용을 변경할까요?'],
    restored:['已从文本还原，无需下载图片。','Restored from text. No image download needed.','이미지 다운로드 없이 본문을 복원했습니다.'],
    title:['卫星为什么不会掉下来？','Why do satellites stay in orbit?','인공위성은 왜 떨어지지 않을까요?'],
    intro:['在圆形轨道上，引力恰好提供了向心力。','In a circular orbit, gravity provides the centripetal force.','원 궤도에서는 중력이 구심력을 제공합니다.'],
    body:['轨道半径越大，所需的速度就越小。','The larger the orbital radius, the lower the orbital speed.','궤도 반지름이 클수록 궤도 속도는 더 느려집니다.'],
    tags:['#物理   #轨道力学','#Physics   #OrbitalMechanics','#물리학   #궤도역학']
  };
  let field,board='frequency',initial,example,locale='zh-CN';
  const size=s=>new TextEncoder().encode(s).length;
  const t=k=>labels[k][{'zh-CN':0,en:1,ko:2}[locale]];
  const sample=()=>['# '+t('title'),t('intro'),'```math\nv = \\sqrt{\\frac{GM}{r}}\n```',t('body'),
    '```zdraw\n'+ZDraw.example()+'\n```',t('tags')].join('\n\n');
  const wire=()=>CommunityModel.encodeBoard(board,ZMarkdown.encode(field,{trim:true}));
  const changed=()=>field.value!==initial;
  function notice(text=''){$('notice').hidden=!text;$('notice').textContent=text}
  function update(){
    const raw=wire(),n=size(raw);
    $('used').textContent=n+' / 4000 B';
    $('raw').textContent=raw;
    $('meter').value=n;
    $('export').disabled=n>4000||!field.value.trim();
    $('copy').disabled=$('export').disabled;
    $('editor').classList.toggle('over',n>4000);
    notice(n>4000?t('limit'):'');
  }
  function set(text,channel='frequency'){
    board=channel;field.value=initial=text;
    field.dispatchEvent(new Event('input',{bubbles:true}));
    field.setSelectionRange(text.length,text.length);
    field.scrollTop=0;
    source(false);
  }
  function language(){
    const old=field?.value,original=initial,exampleActive=!field||old===example;
    document.documentElement.lang=locale=$('locale').value;
    document.querySelectorAll('[data-label]').forEach(n=>n.textContent=t(n.dataset.label));
    if(field){
      const next=field.cloneNode(false);$('draft').replaceChildren(next);
    }
    field=$('input');
    window.ZMarkdownPreference={plain:()=>false};
    ZMarkdown.editor(field,{private:false,trim:true,bodyLimit:()=>4000-size(CommunityModel.encodeBoard(board,''))});
    $('display').replaceChildren($('draft').querySelector('.zmd-preview'));
    $('draft').querySelector('.zmd-modes button:last-child').click();
    field.addEventListener('input',update);
    example=sample();
    set(exampleActive?example:old,exampleActive?'frequency':board);
    if(!exampleActive)initial=original;
  }
  function source(show){
    $('rawBtn').setAttribute('aria-pressed',String(show));
    $('display').hidden=show;$('raw').hidden=!show;
  }
  $('rawBtn').onclick=()=>source($('raw').hidden);
  $('blank').onclick=()=>{if(!changed()||confirm(t('replace'))){set('');field.focus()}};
  $('sample').onclick=()=>{if(!changed()||confirm(t('replace')))set(example)};
  $('locale').onchange=language;
  $('copy').onclick=async()=>{
    const text=field.value.trim();
    if($('copy').disabled)return;
    try{await navigator.clipboard.writeText(text);notice(t('copied'))}
    catch{field.focus();field.select();notice(t('manual'))}
  };
  $('export').onclick=()=>{
    if($('export').disabled)return;
    const url=URL.createObjectURL(new Blob([wire()],{type:'text/plain;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='Zecmail-Canvas.txt';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),5000);
  };
  $('load').onclick=()=>$('file').click();
  $('file').onchange=async()=>{
    const f=$('file').files[0];$('file').value='';
    if(!f)return;
    try{
      if(f.size>4000)throw RangeError();
      const raw=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
      const item=CommunityModel.decodeBoard(raw);
      if(!ZMarkdown.formatted(item.text)||!ZMarkdown.plain(item.text).trim()||
        CommunityModel.encodeBoard(item.board,item.text)!==raw||/[\r\0]/.test(raw)||
        ZMarkdown.plain(item.text)!==ZMarkdown.plain(item.text).trim())throw TypeError();
      if(changed()&&!confirm(t('replace')))return;
      set(ZMarkdown.plain(item.text),item.board);notice(t('restored'));
    }catch{notice(t('invalid'))}
  };
  language();
})();
