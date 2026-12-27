/* The three stages illustrate the VM, memory and target check. Movement is
 * tied to the miner session. Only a new accepted share triggers the checkmark.
 * The static layer is cached, including all the voxel faces and circuit paths. */
window.MiningVisual = (() => {
  'use strict';
  const tau = Math.PI * 2;
  function polygon(g, points, fill, stroke, width = 1) {
    g.beginPath();
    for (const [x,y] of points) g.lineTo(x,y);
    if (fill) { g.closePath(); g.fillStyle = fill; g.fill(); }
    if (stroke) {
      g.lineWidth = width;
      g.strokeStyle = stroke;
      g.stroke();
    }
  }
  function gradient(g,x,y,u,v,...colors) {
    const result = g.createLinearGradient(x,y,u,v);
    colors.forEach((c,i) => result.addColorStop(i / (colors.length - 1), c));
    return result;
  }
  function dot(g,x,y,r,c) {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x,y,r,0,tau);
    g.fill();
  }
  function glow(g,x,y,rx,ry,opacity = 1) {
    g.save();
    g.translate(x,y); g.scale(rx,ry);
    g.globalAlpha *= opacity;
    g.globalCompositeOperation = 'lighter';
    const light = g.createRadialGradient(0,0,0,0,0,1);
    light.addColorStop(0,'#ffd278');
    light.addColorStop(.19,'#ff8c30a6');
    light.addColorStop(.49,'#ff781947');
    light.addColorStop(1,'#fb510000');
    g.fillStyle = light;
    g.fillRect(-1,-1,2,2);
    g.restore();
  }
  function node(g,x,y,r) {
    glow(g,x,y,r*6,r*6,.72);
    dot(g,x,y,r,'#ffedc6');
  }
  function hex(x,y,r) {
    return Array.from({length:6},(_,i) => [x+r*Math.cos(i*tau/6),y+r*Math.sin(i*tau/6)]);
  }

  function processor(g,random) {
    g.save();
    // A perspective stack of copper traces with a recessed program surface.
    g.transform(.94,-.24,0,1,-40,-47);
    const plate = [[0,6],[6,0],[87,0],[93,6],[93,116],[87,122],[6,122],[0,116]];
    const rim = gradient(g,0,0,90,122,'#8b4513','#ffe5a0','#c5762a','#ffefb9','#7d390b');
    for (let i=3;i>=0;i--) {
      g.save(); g.translate(-i*6,-i*4.6);
      polygon(g,plate,gradient(g,0,0,90,110,'#643009','#271912','#110f0e','#462208'),rim,1.4);
      if (i) {
        g.fillStyle = '#e9a04e';
        for (let k=10;k<114;k+=5) g.fillRect(1.6,k,4,1);
        for (let k=10;k<85;k+=4) g.fillRect(k,2,1,3);
      }
      g.restore();
    }
    g.fillStyle = gradient(g,0,0,86,106,'#392313','#17120e','#281308');
    g.fillRect(5,5,83,112);
    g.strokeStyle='#b17136'; g.lineWidth=.65; g.strokeRect(5,5,83,112);
    for (const x of [8,85]) for (const y of [8,114]) dot(g,x,y,1.3,'#ffd882');
    // The dash lengths are decorative. No source, keys or logs in this layer.
    const ink = ['#ffab48','#ffe8a4','#ea7a23','#ffa347aa'];
    for (let row=0;row<16;row++) {
      const y = 15+row*6;
      g.fillStyle='#96501a'; g.fillRect(11,y,3,1.75);
      const end=46+random()*36;
      let x = 19+(row%5===0 ? 0 : row%3 ? 5 : 12);
      while (x<end) {
        const w=Math.min(83-x,3+random()*14);
        g.fillStyle=ink[Math.floor(random()*ink.length)];
        g.fillRect(x,y,w,1.8);
        if (random()<.12) glow(g,x+w/2,y,w,5,.36);
        x+=w+3;
      }
    }
    polygon(g,[[0,55],[0,6],[6,0],[72,0]],null,'#ffefa8',1.6);
    for (const [x,y] of [[5,1],[93,68],[18,122]]) node(g,x,y,1.65);
    g.restore();
  }

  function memory(g,x,random,cells) {
    // Orthographic projection of three exposed planes of a 10³ voxel grid.
    // Each exposed voxel has a beveled rim and a smaller inset luminous face.
    const project = (u,v,h) => [x+7.3*(u-v),3.9*(u+v)+8.3*h-80.5];
    const faces = [
      [(u,v)=>project(u,v,0), ['#9b3b0e','#c45b14','#e67d1c','#fca435','#ffcc5f','#ffe69b','#fffbcd']],
      [(u,v)=>project(u,10,v),['#582208','#772f0c','#ad4810','#e36c12','#f3982a','#ffb747','#ffe195']],
      [(u,v)=>project(10,u,v),['#34180b','#502008','#752b0b','#973d0c','#c65a0b','#ee8518','#ffd36a']]
    ];
    for (const [p,palette] of faces) {
      const quad = (u,v,r) => [p(u,v),p(u+r,v),p(u+r,v+r),p(u,v+r)];
      polygon(g,quad(0,0,10),'#4f270e','#f38227',1.8);
      for(let i=0;i<10;i++) for(let j=0;j<10;j++) {
        const square=quad(i+.07,j+.07,.86);
        const k = Math.min(6,Math.floor(random()**1.28*6)+(random()<.23 ? 1 : 0));
        polygon(g,square,palette[k]);
        polygon(g,[square[3],square[0],square[1]],null,'#ffdd80a6',.7);
        polygon(g,[square[1],square[2],square[3]],null,'#291300a0',.6);
        if (k===6) glow(g,...p(i+.5,j+.5),11,9,.48);
        cells.push(square);
      }
      const border=quad(0,0,10);
      polygon(g,[...border,border[0]],null,'#ffdf83',1.4);
      for (const point of border) glow(g,...point,17,17,.36);
    }
    glow(g,x,-41,90,38,.24); glow(g,x-32,22,54,65,.16);
    for (const pt of [project(0,0,0),project(10,10,0),project(10,10,10)]) node(g,...pt,1.7);
  }

  function target(g,random) {
    g.save();
    g.transform(.81,-.33,0,1,4,2);
    const bronze=gradient(g,-60,-60,60,60,'#f5aa44','#885317','#fff8ac','#7d360d','#ffbb64');
    for (let i=4;i>=0;i--) {
      const ring=hex(-i*5,-i*3.25,75);
      polygon(g,ring,'#352011',bronze,i===0 ? 2 : 1.1);
    }
    polygon(g,hex(0,0,70),'#22170e','#a65922');
    for (let j=-4;j<=4;j++) for(let i=-4;i<=4;i++) {
      const x = i*13.5, y = (j+(i%2)*.5)*Math.sqrt(3)*9;
      if (Math.abs(y)>52 || Math.abs(x)+Math.abs(y)*.577>60) continue;
      polygon(g,hex(x,y,8.4),random()<.25?'#613210':'#352214',random()<.4?'#a46624':'#ffcb61',.95);
    }
    for (const [x,y] of hex(0,0,72)) node(g,x,y,1.25);
    glow(g,0,0,62,62,.42);
    for (const r of [34,26,15]) {
      g.strokeStyle = '#ffdf9d'; g.lineWidth=1.2;
      g.setLineDash(r===34?[1.6,3.8]:[]);
      g.beginPath(); g.arc(0,0,r,0,tau); g.stroke();
    }
    for (let i=0;i<4;i++) {
      polygon(g,[[18,0],[39,0]],null,'#ffe8a7',1.5);
      g.rotate(tau/4);
    }
    g.restore();
    glow(g,4,2,40,40,.96); glow(g,4,2,18,18); node(g,4,2,3);
  }

  function circuit(g,from,to,sourceSpan,sinkSpan,random,routes) {
    const gap=to-from;
    for(let i=-4;i<=4;i++) {
      const a=i*sourceSpan, b=i*sinkSpan;
      const axis=i*4.4;
      // Use the same cubic paths for the fixed traces and the moving light.
      const points=Array.from({length:61},(_,j) => {
        const t=j/60;
        const ramp=Math.min(1,Math.min(t,1-t)*2.42);
        return [from+gap*t,(t<.5 ? a:b)+(axis-(t<.5?a:b))*ramp*ramp*(3-2*ramp)];
      });
      const bright = Math.abs(i)===2 || Math.abs(i)===4;
      polygon(g,points,null,'#ff941314',6);
      polygon(g,points,null,bright?'#ffaa36':'#b06f25',bright?1.8:1);
      polygon(g,points,null,bright?'#ffebae':'#ffbe6666',.75);
      if (bright) {
        for (const n of [5,55]) {
          const [x,y]=points[n];
          node(g,x,y,1.75);
          glow(g,x,y,23,7,.53);
        }
      } else if (random()<.65) {
        const [x,y]=points[9+Math.floor(random()*42)];
        dot(g,x,y,1.2,'#ffd98d');
      }
      routes.push(points);
    }
    const x=from+gap*.5;
    glow(g,x,0,50,22,.32);
    for (const dx of [-7,1]) polygon(g,[[x+dx,-5],[x+dx+6,0],[x+dx,5]],null,'#ffedb1',1.9);
  }

  function backdrop(g,w,cells,routes) {
    let seed=0xa256;
    const random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    const left=w/6, mid=w/2, right=w-left;
    g.lineJoin='round'; g.lineCap='round';
    g.fillStyle='#ffae540e';
    for(let y=-90;y<=90;y+=15) for(let x=mid%15;x<w;x+=15) g.fillRect(x,y,1.4,1.4);
    for (const x of [left,mid,right]) {
      glow(g,x,0,158,110,.35);
      glow(g,x,82,93,10,.23);
      for (let k=0;k<80;k++) {
        const u=x+(random()-.5)*250, v=(random()-.5)*175;
        dot(g,u,v,.2+random()*.75,random()<.35?'#ffb34eaa':'#d6853355');
      }
    }
    // Incoming program traces and the two data buses.
    const incoming=gradient(g,0,0,left-40,0,'#ef912100','#a2621a','#ffb95c');
    for (let i=-6;i<=6;i++) {
      const x=(.2+.34*random())*(left-52), y=i*8.7;
      polygon(g,[[0,y],[x,y],[x+Math.abs(i)*3,y*.72],[left-28,y*.72]],null,incoming,.95);
      if (i%3===0) node(g,x,y,1.25);
      else dot(g,x,y,1.75,'#a86727');
    }
    circuit(g,left+47,mid-70,10.5,7.3,random,routes);
    circuit(g,mid+70,right-50,7.3,10,random,routes);
    g.save(); g.translate(left,0); processor(g,random); g.restore();
    memory(g,mid,random,cells);
    g.save(); g.translate(right,0); target(g,random); g.restore();
    const beam=gradient(g,right,0,w,0,'#fffacd','#ffb54d','#ffa33700');
    for (const y of [-13,-7,-4,0,3,8,16]) polygon(g,[[right+5,2],[w,y]],null,beam,y===0?2.7:.85);
    glow(g,right+26,2,85,9,.6);
    for(let j=0;j<3;j++) {
      g.beginPath();
      g.ellipse(right+40+j*20,1,11+j*1.3,25+j*9,.34,-1.23,1.73);
      g.lineWidth=.9; g.strokeStyle=j?'#ffb33c77':'#ffdb79b5'; g.stroke();
    }
    for(let i=0;i<108;i++) {
      const u=random()*(w-right-15), v=(random()-.5)*(.75*u+18);
      dot(g,right+u+5,v,.25+random()*.98,random()<.18?'#ffe296':'#ff99388f');
    }
  }

  function attach(canvas) {
    const ctx=canvas.getContext('2d');
    if (!ctx) return {update(){},destroy(){}};
    const base=document.createElement('canvas');
    const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
    const routes=[], cells=[];
    let w,scale,timer,visible=false,disposed=false,live=false;
    let rate=0,threads=1,accepted=0,flash=-Infinity,phase=0,lastFrame=0;
    function paint() {
      clearTimeout(timer);
      if (disposed || !scale || !visible || document.hidden) return;
      ctx.resetTransform();
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(base,0,0);
      if (!live || reduce.matches) return;
      ctx.setTransform(scale,0,0,scale,0,canvas.height/2);
      ctx.lineCap='round'; ctx.lineJoin='round';
      const now=performance.now();
      phase+=Math.min(110,now-lastFrame)*(.00046+Math.log10(1+rate)*.000122);
      lastFrame=now;
      const lanes=Math.min(9,Math.ceil(threads/2)+2);
      for (let i=0;i<routes.length;i++) {
        const channel=(4*i+1)%9;
        if (channel>=lanes) continue;
        const trail=routes[i], step=((phase+i*.374)%1)*60;
        const index=Math.floor(step);
        const [x0,y0]=trail[index], [x1,y1]=trail[index+1];
        const x=x0+(x1-x0)*(step-index), y=y0+(y1-y0)*(step-index);
        const tail=trail.slice(Math.max(0,index-7),index+1);
        tail.push([x,y]);
        const streak=gradient(ctx,tail[0][0]-.1,y,x,y,'#ff980000','#fffcb3');
        polygon(ctx,tail,null,streak,2.5);
        node(ctx,x,y,1.95);
      }
      for (let i=0;i<17;i++) {
        const t=phase*2+i*.689;
        ctx.globalAlpha=.68*Math.sin(Math.PI*(t%1));
        polygon(ctx,cells[(Math.floor(t)*59+i*97)%cells.length],'#fffbb0');
      }
      ctx.globalAlpha=1;
      const pulse=phase%1, end=w*5/6+4;
      glow(ctx,end+pulse*(w/6-10),2,21,8,.88*(1-pulse));
      if (now-flash<1400) {
        ctx.globalAlpha=Math.min(1,(1400-now+flash)/300);
        glow(ctx,end,2,78,76,.48);
        dot(ctx,end,2,23,'#261b0c');
        polygon(ctx,[[end-11,1],[end-3,10],[end+12,-7]],null,'#fff5ac',4);
        ctx.globalAlpha=1;
      }
      timer=setTimeout(paint,55);
    }
    function resize() {
      if (disposed) return;
      const density=Math.min(2,window.devicePixelRatio||1);
      const width=Math.round(canvas.clientWidth*density);
      const height=Math.round(canvas.clientHeight*density);
      if (!width || !height) { scale=0; clearTimeout(timer); return; }
      if (scale && canvas.width===width && canvas.height===height) return;
      canvas.width=base.width=width;
      canvas.height=base.height=height;
      scale=Math.min(width/760,height/202);
      w=width/scale;
      const g=base.getContext('2d');
      g.setTransform(scale,0,0,scale,0,height/2);
      cells.length=routes.length=0;
      backdrop(g,w,cells,routes);
      paint();
    }
    function update(data) {
      if (disposed) return;
      const wasLive=live;
      live=data.state==='running';
      rate=Math.max(0,Number(data.hashrate)||0);
      threads=Math.max(1,Number(data.threads)||1);
      const count=Math.max(0,Number(data.accepted)||0);
      if (live && wasLive && count>accepted) flash=performance.now();
      else if (!live) flash=-Infinity;
      accepted=count;
      if (live!==wasLive) paint();
    }
    const box=new ResizeObserver(resize);
    const seen=new IntersectionObserver(entries=>{
      visible=entries[entries.length-1].isIntersecting;
      paint();
    });
    function destroy() {
      if (disposed) return;
      disposed=true;
      box.disconnect();
      seen.disconnect();
      clearTimeout(timer);
      document.removeEventListener('visibilitychange',paint);
      reduce.removeEventListener('change',paint);
      window.removeEventListener('pagehide',destroy);
      base.width=base.height=0;
      cells.length=routes.length=0;
    }
    box.observe(canvas);
    seen.observe(canvas);
    document.addEventListener('visibilitychange',paint);
    reduce.addEventListener('change',paint);
    window.addEventListener('pagehide',destroy,{once:true});
    resize();
    return {update,destroy};
  }
  return Object.freeze({attach});
})();
