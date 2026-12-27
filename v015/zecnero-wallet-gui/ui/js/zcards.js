/* Small ZMD1 extensions. The wire body is always Markdown, never SVG, HTML
 * or executable scene data. Reading, editing and copying never call IPC. */
(function () {
  'use strict';
  const labels = {
    math:['LaTeX formula','LaTeX 公式','LaTeX 수식'],
    draw:['Vector canvas','矢量画板','벡터 캔버스'],
    edit:['Edit','编辑','편집'],
    copy:['Copy source','复制源码','원문 복사'],
    copied:['Copied','已复制','복사됨'],
    source:['LaTeX source','LaTeX 源码','LaTeX 원문'],
    preview:['Live preview','实时预览','실시간 미리보기'],
    insert:['Insert formula','插入公式','수식 삽입'],
    apply:['Apply','保存修改','적용'],
    cancel:['Cancel','取消','취소'],
    select:['Select and copy the source below.','请选择并复制下方源码。','아래 원문을 선택하고 복사하세요.'],
    error:['Check the formula or simplify it.','请检查公式语法或简化公式。','수식을 확인하거나 간소화하세요.'],
    changed:['The draft changed. Reopen the editor.','草稿已改变，请重新打开编辑器。','초안이 변경되었습니다. 다시 열어 주세요.'],
    full:['Insufficient space in this message.','正文剩余空间不足，请先删减内容。','본문에 남은 공간이 부족합니다.'],
    limit:['Up to 8 formulas and 3 drawings per message.','每篇最多预览 8 个公式和 3 幅图。','메시지당 수식 8개와 그림 3개까지 표시됩니다.'],
    problem:['Check the source of this block.','请检查这段源码。','이 블록의 원문을 확인하세요.'],
    sample:['Orbital speed','轨道速度','궤도 속도'],
    root:['Square root','平方根','제곱근'],
    sum:['Sum','求和','합계'],
    fraction:['Fraction','分式','분수'],
    help:['Insert a Markdown block. No image upload.','按 Markdown 块写入正文，不上传图片。','이미지 업로드 없이 마크다운 블록을 삽입합니다.']
  };
  const language=()=>document.documentElement.lang.split('-')[0];
  const t=k=>language()==='zh'?labels[k][1]:language()==='ko'?labels[k][2]:globalThis.ZecI18n?.t?.(labels[k][0])||labels[k][0];
  const size=s=>new TextEncoder().encode(s).length;
  function el(tag,cls,...contents){
    const n=document.createElement(tag); n.className=cls; n.append(...contents); return n;
  }
  function btn(label,cls,action){
    const b=el('button','zc-btn '+cls,label); b.type='button';
    b.addEventListener('click',e=>{e.stopPropagation(); action(e);});
    return b;
  }
  function dialog(title){
    const d=el('dialog','zc-dialog');
    d.setAttribute('aria-label',title);
    d.addEventListener('keydown',e=>e.stopPropagation());
    d.addEventListener('close',()=>d.remove(),{once:true});
    document.body.append(d);
    return d;
  }
  const fence=(kind,payload)=>'```'+kind+'\n'+payload+'\n```';
  const mathKind=key=>key==='math'||key==='latex';
  function copy(text){
    const b=btn(t('copy'),'zc-copy',async e=>{
      if(!e.isTrusted)return;
      try{
        await navigator.clipboard.writeText(text);
        b.textContent=t('copied');
        setTimeout(()=>{b.textContent=t('copy')},1600);
      }catch{
        if(!b.isConnected)return;
        const d=dialog(t('copy')),field=el('textarea','zc-input');
        field.value=text;field.readOnly=true;
        d.append(el('strong','',t('select')),field,btn(t('cancel'),'',()=>d.close()));
        d.showModal();field.select();
      }
    });
    return b;
  }
  function render(kind,text,options={}){
    if(!text.trim())return;
    try{
      const formula=kind==='math';
      const view=formula?window.ZMath.render(text,{display:true,lang:language()}):
        window.ZDraw.render(text,language());
      const head=el('div','zc-heading',el('span','zc-caption',formula?'LaTeX':t('draw')));
      if(options.preview&&options.editCard){
        head.append(btn(t('edit'),'zc-edit',e=>options.editCard(kind,text,e.currentTarget)));
      }else head.append(copy(formula?text:fence('zdraw',text)));
      const card=el('div','zc-card',head,view);
      card.dataset.kind=kind;
      return card;
    }catch{return undefined}
  }

  // Only replace a known, complete top-level fence. Do not guess at a
  // location in a quote, an indented code sample or a changed draft.
  function blocks(raw){
    const rows=raw.split('\n'),out=[];
    let start=0,open=null;
    for(const line of rows){
      if(!open){
        const m=/^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
        if(m)open={a:start,key:m[2].trim(),mark:m[1],content:start+line.length+1};
      }else{
        const m=/^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(line);
        if(m&&m[1][0]===open.mark[0]&&m[1].length>=open.mark.length){
          if(mathKind(open.key)||open.key==='zdraw'){
            const kind=mathKind(open.key)?'math':'zdraw';
            out.push({a:open.a,b:start+line.length,kind,text:raw.slice(open.content,start-1)});
          }
          open=null;
        }
      }
      start+=line.length+1;
    }
    return out;
  }
  function formulaDialog(original,budget,save){
    const d=dialog(t('math')),field=el('textarea','zc-input'),result=el('div','zc-result'),
      status=el('small','zc-status'),templates=el('div','zc-templates');
    field.spellcheck=false;field.dir='ltr';field.setAttribute('aria-label',t('source'));
    field.placeholder='v = \\sqrt{\\frac{GM}{r}}';
    field.maxLength=4096; field.value=original||'';
    const submit=btn(t(original?'apply':'insert'),'zc-primary',()=>{
      if(!submit.disabled&&save(field.value.trim()))d.close();
    });
    const examples={sample:field.placeholder,root:'\\sqrt{x^2+y^2}',fraction:'\\frac{a}{b}',sum:'\\sum_{i=1}^{n}i=\\frac{n(n+1)}{2}'};
    for(const [k,s] of Object.entries(examples))templates.append(btn(t(k),'',()=>{
      field.setRangeText(s,field.selectionStart,field.selectionEnd,'end');
      field.focus();refresh();
    }));
    let timer,observer;
    function refresh(){
      clearTimeout(timer);observer?.disconnect();
      const value=field.value.trim(),n=size(value),usage=n+' / '+budget+' B';
      submit.disabled=true;
      result.replaceChildren();
      const warn=msg=>{status.textContent=msg+'  '+usage;status.classList.toggle('zc-warn',!!msg)};
      warn('');
      if(!value)return;
      if(n>budget)return warn(t('full'));
      if(/^ {0,3}`{3,}[ \t]*$/m.test(value))return warn(t('error'));
      timer=setTimeout(()=>{
        if(!d.open)return;
        const math=window.ZMath.render(value,{display:true,lang:language()});
        result.replaceChildren(math);
        function ready(){
          submit.disabled=math.dataset.state!=='ready';
          if(math.dataset.state==='source')warn(t('error'));
        }
        observer=new MutationObserver(ready);
        observer.observe(math,{attributes:true,attributeFilter:['data-state']});
        ready();
      },115);
    }
    status.setAttribute('role','status');
    field.addEventListener('input',refresh);
    d.addEventListener('close',()=>{clearTimeout(timer);observer?.disconnect()},{once:true});
    d.append(el('strong','zc-title',t('math')),templates,
      el('div','zc-split',el('div','',el('small','',t('source')),field),
        el('div','',el('small','',t('preview')),result)),
      el('div','zc-footer',status,btn(t('cancel'),'',()=>d.close()),submit));
    d.showModal();field.focus();field.select();refresh();
  }
  function attach(bar,field,api){
    const tools=el('div','zc-tools'),note=el('small','zc-note');
    note.setAttribute('role','status');
    function say(msg){note.textContent=msg}
    function start(kind,match){
      if(!field.isConnected||field.disabled||field.readOnly)return;
      const raw=field.value,items=blocks(raw),i=field.selectionStart;
      say('');
      if(!match) match=items.find(x=>x.kind===kind&&i>=x.a&&i<x.b);
      if(!match&&items.filter(x=>x.kind===kind).length>=(kind==='math'?8:3))return say(t('limit'));
      const a=match?match.a:i,b=match?match.b:field.selectionEnd;
      const before=raw.slice(0,a),after=raw.slice(b);
      const left=before&&!before.endsWith('\n')?'\n':'';
      const right=after&&!after.startsWith('\n')?'\n':'';
      const make=value=>left+fence(kind,value)+right;
      const budget=Math.floor(api.limit()-api.size(before+make('')+after));
      if(!Number.isFinite(budget)||budget<1)return say(t('full'));
      const save=value=>{
        if(!field.isConnected||field.disabled||field.readOnly||raw!==field.value){
          say(t('changed'));return false;
        }
        const add=make(value),proposed=before+add+after;
        if(api.size(proposed)>api.limit()||(field.maxLength>=0&&proposed.length>field.maxLength)){
          say(t('full'));return false;
        }
        field.setRangeText(add,a,b,'end');
        api.activate();
        field.dispatchEvent(new Event('input',{bubbles:true}));
        return true;
      };
      try{
        if(kind==='math')formulaDialog(match?.text,budget,save);
        else window.ZDraw.open({payload:match?.text||null,budget,onSave:save,lang:language()});
      }catch{say(t('problem'))}
    }
    function edit(kind,text,button){
      const siblings=[...button.closest('.zmd-content').querySelectorAll('.zc-card')].filter(c=>c.dataset.kind===kind);
      const index=siblings.indexOf(button.closest('.zc-card'));
      const matches=blocks(field.value).filter(b=>b.kind===kind);
      const hit=matches[index];
      if(!hit||hit.text!==text||matches.length!==siblings.length)return say(t('problem'));
      start(kind,hit);
    }
    tools.append(btn('∑  '+t('math'),'zc-math',()=>start('math')),btn('✎  '+t('draw'),'zc-draw',()=>start('zdraw')));
    tools.title=t('help');
    bar.append(tools,note);
    field.addEventListener('input',()=>say(''));
    return {edit};
  }
  function close(){
    for(const d of document.querySelectorAll('dialog.zc-dialog,dialog.zdraw-dialog,dialog.zd-dialog'))if(d.open)d.close();
  }
  window.ZCards=Object.freeze({render,attach,close});
})();
