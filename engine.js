'use strict';
/* 星渊档案 · 实时光环引擎
   逐帧程序化生成，无任何静态帧。WebGL 光场 + Canvas 粒子层，支持 2D 回退。
   画面由音频频谱能量实时驱动：低频推光晕、中频推环带、高频推射线。 */
window.AV = window.AV || {};
AV.engine = (function () {
  const VERT = 'attribute vec2 pos; void main(){ gl_Position=vec4(pos,0.,1.); }';
  const FRAG = `
    precision mediump float;
    uniform vec2 u_res, u_pointer;
    uniform vec3 u_color, u_energy;
    uniform float u_time, u_tier, u_variant, u_phase, u_burst, u_mut, u_charge, u_shock;
    float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float noise(vec2 p){
      vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
    }
    float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<4;i++){ v+=a*noise(p); p*=2.03; a*=.5; } return v; }
    vec3 rainbow(float x){ return .5+.5*cos(6.28318*(x+vec3(0.,.33,.67))); }
    void main(){
      vec2 uv=gl_FragCoord.xy/u_res;
      vec2 p=(uv-vec2(.5,.52))*vec2(u_res.x/u_res.y,1.) - u_pointer*.035;
      float t=u_time, tier=max(u_tier,0.), r=length(p), a=atan(p.y,p.x);
      float bass=u_energy.x, mid=u_energy.y, high=u_energy.z;
      /* 星尘视差 */
      float dust=0.;
      for(int i=0;i<3;i++){
        float d=float(i)+1.;
        vec2 g=(p+u_pointer*.02*d)*vec2(46.,34.)*d*.7;
        vec2 c=floor(g), q=fract(g)-vec2(.12+.76*hash(c+2.),.12+.76*hash(c+9.));
        float s=smoothstep(.10,.004,length(q));
        dust+=s*step(.968,hash(c))*(.35+.45*sin(t*1.4+hash(c)*40.))/d;
      }
      dust*=1.+bass*.9;
      vec3 col=u_color;
      if(tier>4.5) col=mix(vec3(.92,.42,.62),vec3(.45,.85,1.),.5+.5*sin(a*2.+t));
      /* 变异：棱镜色散 / 虚空反相 / 双生对称 / 虹彩流动 / 神铸鎏金 */
      float mut=u_mut;
      if(mut>.5&&mut<1.5) col=mix(col,rainbow(a/6.28318*2.+t*.22),.62);
      if(mut>3.5&&mut<4.5) col=rainbow(a/6.28318*3.+r*2.4-t*.34);
      if(mut>4.5) col=mix(col,vec3(1.,.86,.42),.82);
      float boost=1.+max(tier-5.,0.)*.22;
      float core=(.155+tier*.004)*boost*(1.+bass*.12);
      /* 环带：中频越强越亮 */
      float ring=0., rings=3.+tier;
      for(int i=0;i<10;i++){
        float fi=float(i), active=step(fi,rings-1.);
        float rr=core*(1.35+fi*.20)+.004*sin(t*1.3+fi);
        ring+=exp(-90.*abs(r-rr))*(.25+.18*sin(a*(6.+fi*3.)+t*(.7+fi*.1)+fi))*active;
      }
      ring*=1.+mid*.85;
      /* 射线：高频越强越锐 */
      float rays=6.+tier*3.+mod(u_variant,4.);
      float ray=pow(.5+.5*cos(a*rays-t*.8),8.)*exp(-6.*r)*(.5+.5*sin(t*2.));
      ray*=1.+high*1.1;
      float halo=exp(-7.*r)*(.20+.05*tier)*(1.+bass*.95);
      if(mut>2.5&&mut<3.5){ ray+=pow(.5+.5*cos(-a*rays*1.5+t*1.25),8.)*exp(-6.*r)*.75; ring*=1.55; }
      if(mut>4.5){ halo+=exp(-9.*r)*.22; ray*=1.35; }
      /* 星云云层：随档位与低频缓慢翻涌 */
      float neb=fbm(p*2.6+vec2(t*.045,-t*.03));
      neb=smoothstep(.42,.92,neb)*exp(-2.6*r)*(.10+tier*.022)*(1.+bass*.6);
      /* 蓄力：光环向中心坍缩汇聚 */
      float charge=0.;
      if(u_charge>.01){
        for(int i=0;i<4;i++){
          float fi=float(i);
          float k=fract(t*1.35+fi*.25);
          float rr=core*(1.2+k*3.4)*(1.-u_charge*.55);
          charge+=exp(-70.*abs(r-rr))*(1.-k)*u_charge;
        }
        halo+=u_charge*.16;
      }
      float wave=0.;
      if(u_burst>=0. && u_burst<2.){ float wr=u_burst*.55; wave=exp(-70.*abs(r-wr))*(1.-u_burst/2.); }
      float horizon=0.;
      if(tier>4.5){ horizon=1.-smoothstep(.074,.084,r); ring+=exp(-120.*abs(r-.087))*.7; }
      if(tier>8.5){ float spokes=pow(.5+.5*cos(a*24.-t*1.6),16.)*exp(-4.*r)*.5;
        ray+=spokes; halo+=exp(-12.*r)*.25; }
      if(mut>1.5&&mut<2.5){ horizon=max(horizon,1.-smoothstep(.098,.116,r)); halo*=.45; }
      float light=dust+halo+ring*1.15+ray*.7+wave*.9+neb+charge;
      light*=(u_phase>1.5?1.4:1.15)*boost;
      vec3 rgb=vec3(light);
      /* 冲击瞬间的色散：三个通道取不同半径 */
      if(u_shock>.01){
        float sp=u_shock*.02;
        float lr=exp(-7.*abs(r-sp))*light, lb=exp(-7.*abs(r+sp))*light;
        rgb=vec3(lr*1.05, light, lb*1.05);
      }
      gl_FragColor=vec4(mix(col,vec3(.01,.01,.035),horizon),clamp(rgb.r+horizon*.92,0.,.96));
    }`;

  let glCanvas, fxCanvas, fx, gl, prog, U;
  let stage, visible = true, reduced = false, dirty = true;
  const S = { tier:-1, variant:0, depth:0, mut:0, glyph:'✧', color:[.7,.6,1], phase:0, burstAt:-1e9,
    px:0, py:0, tx:0, ty:0, charge:0, shockAt:-1e9 };
  let W=1, H=1, DPR=1;
  const E = {bass:0, mid:0, high:0, rms:0};
  const parts = [], meteors = [], bolts = [];

  function hexToRgb(hex){
    const h=(hex||'#b79bff').replace('#','');
    const v=h.length===3?h.split('').map(c=>c+c).join(''):h;
    const n=parseInt(v.slice(0,6),16);
    return [((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255];
  }
  function compile(type,src){
    const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    return sh;
  }
  function initGL(){
    gl=glCanvas.getContext('webgl',{alpha:true,premultipliedAlpha:false,antialias:false,depth:false});
    if(!gl){ if(stage) stage.dataset.glError='no-context'; return false; }
    try{
      prog=gl.createProgram();
      gl.attachShader(prog,compile(gl.VERTEX_SHADER,VERT));
      gl.attachShader(prog,compile(gl.FRAGMENT_SHADER,FRAG));
      gl.linkProgram(prog);
      if(!gl.getProgramParameter(prog,gl.LINK_STATUS)) throw new Error('link: '+gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
      const loc=gl.getAttribLocation(prog,'pos');
      gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
      U=Object.fromEntries(['u_res','u_pointer','u_color','u_energy','u_time','u_tier','u_variant','u_phase',
        'u_burst','u_mut','u_charge','u_shock'].map(n=>[n,gl.getUniformLocation(prog,n)]));
      glCanvas.addEventListener('webglcontextlost',e=>{e.preventDefault();gl=null;});
      return true;
    }catch(err){ if(stage) stage.dataset.glError=String(err&&err.message||err).slice(0,400); gl=null;return false; }
  }
  function resize(){
    if(!stage)return;
    DPR=Math.min(1.6,window.devicePixelRatio||1);
    W=Math.max(1,Math.round(stage.clientWidth*DPR));
    H=Math.max(1,Math.round(stage.clientHeight*DPR));
    for(const c of [glCanvas,fxCanvas]){ c.width=W;c.height=H; }
    if(gl)gl.viewport(0,0,W,H);
    fx.setTransform(DPR,0,0,DPR,0,0);
    dirty=true;
  }
  /* 粒子爆裂：向外飞散并衰减 */
  function spawnBurst(cx,cy,R,count,speed){
    const [cr,cg,cb]=S.color.map(v=>Math.round(v*255));
    for(let i=0;i<count;i++){
      const a=Math.random()*Math.PI*2, v=speed*(.35+Math.random());
      parts.push({x:cx+Math.cos(a)*R*.4,y:cy+Math.sin(a)*R*.4,vx:Math.cos(a)*v,vy:Math.sin(a)*v,
        life:0,max:.7+Math.random()*.9,size:.8+Math.random()*2.2,c:`${cr},${cg},${cb}`});
    }
    if(parts.length>260) parts.splice(0,parts.length-260);
  }
  function spawnMeteor(w,h){
    const fromLeft=Math.random()<.5;
    meteors.push({x:fromLeft?Math.random()*w*.3:w*(.7+Math.random()*.3), y:Math.random()*h*.45,
      vx:(fromLeft?1:-1)*(260+Math.random()*320), vy:120+Math.random()*220,
      len:60+Math.random()*110, life:0, max:.6+Math.random()*.7});
    if(meteors.length>7) meteors.shift();
  }
  function spawnBolt(cx,cy,R){
    const pts=[]; let a=Math.random()*Math.PI*2, x=cx+Math.cos(a)*R*.9, y=cy+Math.sin(a)*R*.9;
    pts.push([x,y]);
    const steps=5+Math.floor(Math.random()*4);
    for(let i=0;i<steps;i++){
      a+=(Math.random()-.5)*1.1;
      const d=R*(.28+Math.random()*.4);
      x+=Math.cos(a)*d; y+=Math.sin(a)*d; pts.push([x,y]);
    }
    bolts.push({pts,life:0,max:.14+Math.random()*.12});
    if(bolts.length>6) bolts.shift();
  }

  function drawFx(t,dt,w,h,fallback){
    fx.clearRect(0,0,w,h);
    const cx=w*.5, cy=h*.44, R=Math.min(w,h)*.17;
    const tier=Math.max(0,S.tier);
    const [cr,cg,cb]=S.color.map(v=>Math.round(v*255));
    const pulse=1+E.bass*.5;
    if(fallback){
      const g=fx.createRadialGradient(cx,cy,0,cx,cy,R*3.2);
      g.addColorStop(0,`rgba(${cr},${cg},${cb},.46)`);
      g.addColorStop(.38,`rgba(${cr},${cg},${cb},.16)`);
      g.addColorStop(1,'rgba(0,0,0,0)');
      fx.fillStyle=g;fx.fillRect(0,0,w,h);
      const core=fx.createRadialGradient(cx,cy,0,cx,cy,R*.95);
      core.addColorStop(0,'rgba(255,255,255,.32)');
      core.addColorStop(.3,`rgba(${cr},${cg},${cb},.22)`);
      core.addColorStop(1,'rgba(0,0,0,0)');
      fx.fillStyle=core;fx.fillRect(cx-R,cy-R,R*2,R*2);
      fx.save();fx.translate(cx,cy);
      for(let i=0;i<3+tier;i++){
        fx.beginPath();
        fx.ellipse(0,0,R*(1.3+i*.2)*pulse,R*(.5+i*.1)*pulse,t*.12+i*.4,0,Math.PI*2);
        fx.strokeStyle=`rgba(${cr},${cg},${cb},${.5-i*.03})`;fx.lineWidth=1.8;fx.stroke();
      }
      for(let i=0;i<56;i++){
        const a=i*Math.PI*2/56+t*(tier>3?-.22:.1);
        const l=R*(1.02+((i*37)%13)/13*.7);
        fx.beginPath();fx.moveTo(Math.cos(a)*R*.96,Math.sin(a)*R*.96);
        fx.lineTo(Math.cos(a)*l,Math.sin(a)*l);
        fx.strokeStyle=`rgba(${cr},${cg},${cb},.2)`;fx.stroke();
      }
      fx.restore();
    }
    /* 流星雨：档位越高越频繁 */
    if(!reduced){
      const rate=(.35+tier*.22)*(1+E.high*2);
      if(Math.random()<rate*dt) spawnMeteor(w,h);
    }
    for(let i=meteors.length-1;i>=0;i--){
      const m=meteors[i]; m.life+=dt;
      if(m.life>=m.max){ meteors.splice(i,1); continue; }
      m.x+=m.vx*dt; m.y+=m.vy*dt;
      const k=1-m.life/m.max, len=m.len*k;
      const nx=m.vx, ny=m.vy, nl=Math.hypot(nx,ny)||1;
      const g=fx.createLinearGradient(m.x,m.y,m.x-nx/nl*len,m.y-ny/nl*len);
      g.addColorStop(0,`rgba(255,255,255,${.85*k})`);
      g.addColorStop(.3,`rgba(${cr},${cg},${cb},${.5*k})`);
      g.addColorStop(1,'rgba(0,0,0,0)');
      fx.strokeStyle=g;fx.lineWidth=1.6;fx.beginPath();
      fx.moveTo(m.x,m.y);fx.lineTo(m.x-nx/nl*len,m.y-ny/nl*len);fx.stroke();
      fx.fillStyle=`rgba(255,255,255,${.9*k})`;
      fx.beginPath();fx.arc(m.x,m.y,1.6,0,Math.PI*2);fx.fill();
    }
    /* 蓄力：星屑向中心螺旋汇聚 */
    if(S.charge>.02 && !reduced){
      const n=Math.round(26+S.charge*40);
      for(let i=0;i<n;i++){
        const k=((t*1.25+i*.037)%1);
        const a=i*2.399+t*2.4, rr=R*(3.6*(1-k))*(1-S.charge*.35)+R*.3;
        const x=cx+Math.cos(a)*rr, y=cy+Math.sin(a)*rr*.7;
        fx.fillStyle=`rgba(${cr},${cg},${cb},${(.15+.75*k)*S.charge})`;
        fx.beginPath();fx.arc(x,y,.9+k*1.6,0,Math.PI*2);fx.fill();
      }
    }
    /* 轨道粒子（始终动态） */
    const count=Math.min(150,42+tier*16);
    for(let i=0;i<count;i++){
      const a=t*(.32+(i%7)*.035)+i*2.399;
      const rr=R*(1.05+(i%6)*.19)+Math.sin(t*1.6+i)*5;
      const x=cx+Math.cos(a)*rr, y=cy+Math.sin(a)*rr*.62;
      const alpha=.25+.55*(.5+.5*Math.sin(t*2.4+i*1.7));
      fx.fillStyle=`rgba(${cr},${cg},${cb},${alpha})`;
      fx.beginPath();fx.arc(x,y,(1+(i%4)*.42)*(.85+E.bass*.5),0,Math.PI*2);fx.fill();
    }
    /* 变异附加层 */
    if(S.mut){
      fx.save();fx.translate(cx,cy);
      if(S.mut===1){
        for(let i=0;i<3;i++){
          fx.beginPath();fx.arc(0,0,R*(1.12+i*.06),t*.7+i*2.1,t*.7+i*2.1+Math.PI*1.25);
          fx.strokeStyle=`hsla(${(t*60+i*120)%360},95%,72%,.55)`;fx.lineWidth=2;fx.stroke();
        }
      }else if(S.mut===2){
        const v=fx.createRadialGradient(0,0,R*.2,0,0,R*1.05);
        v.addColorStop(0,'rgba(4,3,14,.9)');v.addColorStop(.82,'rgba(8,6,26,.55)');v.addColorStop(1,'rgba(0,0,0,0)');
        fx.fillStyle=v;fx.beginPath();fx.arc(0,0,R*1.05,0,Math.PI*2);fx.fill();
        fx.beginPath();fx.arc(0,0,R*(1.02+Math.sin(t*2)*.03),0,Math.PI*2);
        fx.strokeStyle=`rgba(${cr},${cg},${cb},.75)`;fx.lineWidth=2.2;fx.stroke();
      }else if(S.mut===3){
        for(let i=0;i<4;i++){
          fx.beginPath();fx.ellipse(0,0,R*(1.15+i*.26),R*(.42+i*.13),-t*.24+i*.78,0,Math.PI*2);
          fx.strokeStyle=`rgba(${cr},${cg},${cb},${.42-i*.06})`;fx.lineWidth=1.6;fx.stroke();
        }
      }else if(S.mut===4){
        for(let i=0;i<3;i++){
          fx.beginPath();fx.arc(0,0,R*(1.2+i*.1),0,Math.PI*2);
          fx.strokeStyle=`hsla(${(t*90+i*120)%360},100%,70%,.5)`;fx.lineWidth=2.4-i*.5;fx.stroke();
        }
      }else if(S.mut===5){
        for(let i=0;i<26;i++){
          const a=i*2.399+t*.5, rr=R*(1.02+((i*29)%11)/11*.9);
          const len=R*.16*(.5+.5*Math.sin(t*3+i));
          fx.beginPath();fx.moveTo(Math.cos(a)*rr,Math.sin(a)*rr*.66);
          fx.lineTo(Math.cos(a)*(rr+len),Math.sin(a)*(rr+len)*.66);
          fx.strokeStyle=`rgba(255,226,122,${.35+.4*(.5+.5*Math.sin(t*4+i*1.3))})`;fx.lineWidth=1.4;fx.stroke();
        }
      }
      fx.restore();
    }
    /* 中心符号 */
    if(S.glyph){
      fx.save();fx.translate(cx,cy);fx.rotate(t*.22);
      fx.font=`600 ${Math.round(R*.62*pulse)}px "Songti SC",serif`;
      fx.textAlign='center';fx.textBaseline='middle';
      fx.shadowBlur=28+E.bass*30;fx.shadowColor=`rgb(${cr},${cg},${cb})`;
      fx.fillStyle='rgba(255,255,255,.9)';fx.fillText(S.glyph,0,0);fx.restore();
    }
    /* 闪电链：传说及以上随机迸发 */
    if(tier>=4 && !reduced && Math.random()<dt*(1.2+tier*.9)*(1+E.high*3)) spawnBolt(cx,cy,R);
    for(let i=bolts.length-1;i>=0;i--){
      const b=bolts[i]; b.life+=dt;
      if(b.life>=b.max){ bolts.splice(i,1); continue; }
      const k=1-b.life/b.max;
      fx.save();
      fx.shadowBlur=18;fx.shadowColor=`rgb(${cr},${cg},${cb})`;
      fx.strokeStyle=`rgba(255,255,255,${.85*k})`;fx.lineWidth=1.6;
      fx.beginPath();fx.moveTo(b.pts[0][0],b.pts[0][1]);
      for(const [x,y] of b.pts.slice(1)) fx.lineTo(x,y);
      fx.stroke();
      fx.strokeStyle=`rgba(${cr},${cg},${cb},${.5*k})`;fx.lineWidth=4;fx.stroke();
      fx.restore();
    }
    /* 粒子爆裂 */
    for(let i=parts.length-1;i>=0;i--){
      const p=parts[i]; p.life+=dt;
      if(p.life>=p.max){ parts.splice(i,1); continue; }
      p.x+=p.vx*dt; p.y+=p.vy*dt; p.vx*=.97; p.vy*=.97;
      const k=1-p.life/p.max;
      fx.fillStyle=`rgba(${p.c},${k})`;
      fx.beginPath();fx.arc(p.x,p.y,p.size*k+.4,0,Math.PI*2);fx.fill();
    }
    /* 冲击波 */
    const bt=(performance.now()-S.burstAt)/1000;
    if(bt>=0&&bt<2){
      fx.save();fx.translate(cx,cy);
      for(let k=0;k<3;k++){
        const p=Math.max(0,bt-k*.16);
        if(p<=0||p>1.6)continue;
        fx.beginPath();fx.arc(0,0,R*(.5+p*3.4),0,Math.PI*2);
        fx.strokeStyle=`rgba(255,255,255,${(1-p/1.6)*.55})`;fx.lineWidth=2.4-k*.6;fx.stroke();
      }
      fx.restore();
    }
  }
  let lastFrame=0, lastT=0;
  function loop(now){
    requestAnimationFrame(loop);
    if(!visible)return;
    if(reduced){ if(!dirty)return; dirty=false; }
    else if(now-lastFrame<15)return;
    lastFrame=now;
    const dt=Math.min(.1,(now-lastT)/1000||.016); lastT=now;
    if(AV.audio && AV.audio.levels){ const l=AV.audio.levels(); E.bass=l.bass; E.mid=l.mid; E.high=l.high; E.rms=l.rms; }
    if(gl && !gl.isContextLost){
      const cw=Math.round(W*.85),ch=Math.round(H*.85);
      gl.viewport(0,0,cw,ch);
      S.px+=(S.tx-S.px)*.07;S.py+=(S.ty-S.py)*.07;
      const t=now/1000;
      gl.uniform2f(U.u_res,cw,ch);
      gl.uniform2f(U.u_pointer,S.px,S.py);
      gl.uniform3f(U.u_color,S.color[0],S.color[1],S.color[2]);
      gl.uniform3f(U.u_energy,E.bass,E.mid,E.high);
      gl.uniform1f(U.u_time,t);
      gl.uniform1f(U.u_tier,S.tier);
      gl.uniform1f(U.u_variant,S.variant);
      gl.uniform1f(U.u_phase,S.phase);
      gl.uniform1f(U.u_burst,(now-S.burstAt)/1000);
      gl.uniform1f(U.u_mut,S.mut);
      gl.uniform1f(U.u_charge,S.charge);
      gl.uniform1f(U.u_shock,Math.max(0,1-(now-S.shockAt)/700));
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    }
    drawFx(now/1000,dt,fxCanvas.width/DPR,fxCanvas.height/DPR,true);
  }
  function init(glC,fxC,stageEl){
    glCanvas=glC;fxCanvas=fxC;stage=stageEl;
    fx=fxCanvas.getContext('2d');
    const ok=initGL();
    stage.dataset.renderer=ok?'webgl':'canvas2d';
    stage.addEventListener('pointermove',e=>{
      const r=stage.getBoundingClientRect();
      S.tx=((e.clientX-r.left)/r.width-.5)*2;
      S.ty=(.5-(e.clientY-r.top)/r.height)*2;
    });
    stage.addEventListener('pointerleave',()=>{S.tx=0;S.ty=0;});
    new IntersectionObserver(es=>{visible=es[0].isIntersecting;}).observe(stage);
    new ResizeObserver(resize).observe(stage);
    resize();requestAnimationFrame(loop);
    return ok;
  }
  function setAura(o){
    S.tier=o.tier;S.variant=o.variant||0;S.depth=o.depth||0;S.mut=o.mut||0;
    S.glyph=o.glyph||'';S.color=hexToRgb(o.color);dirty=true;
  }
  function setPhase(name){ S.phase={idle:0,roll:1,cut:2,reveal:3}[name]??0;dirty=true; }
  function setCharge(v){ S.charge=Math.max(0,Math.min(1,v));dirty=true; }
  /* 冲击：冲击波 + 粒子爆裂 + 色散；tier 越高规模越大 */
  function burst(tier=0){
    S.burstAt=performance.now();S.shockAt=S.burstAt;dirty=true;
    if(reduced||!fx)return;
    const w=fxCanvas.width/DPR,h=fxCanvas.height/DPR;
    const R=Math.min(w,h)*.17;
    spawnBurst(w*.5,h*.44,R,Math.min(140,26+tier*16),120+tier*42);
    if(tier>=4) for(let i=0;i<2+tier-4;i++) spawnBolt(w*.5,h*.44,R);
  }
  function setReduced(v){ reduced=v;dirty=true; }
  return {init,setAura,setPhase,setCharge,burst,setReduced,resize};
})();
