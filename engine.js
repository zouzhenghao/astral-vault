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
    uniform float u_time, u_tier, u_variant, u_phase, u_burst, u_mut, u_charge, u_shock, u_depth, u_chapter;
    float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float noise(vec2 p){
      vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
    }
    float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<4;i++){ v+=a*noise(p); p*=2.03; a*=.5; } return v; }
    vec3 rainbow(float x){ return .5+.5*cos(6.28318*(x+vec3(0.,.33,.67))); }
    vec2 rot(vec2 p,float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c)*p; }
    float band(float r,float rr,float w){ return exp(-w*abs(r-rr)); }
    void main(){
      vec2 uv=gl_FragCoord.xy/u_res;
      /* 中心与 2D 粒子层对齐（2D 圆心在画面 44% 高度） */
      vec2 p=(uv-vec2(.5,.56))*vec2(u_res.x/u_res.y,1.) - u_pointer*.045;
      float t=u_time, tier=max(u_tier,0.), r=length(p), a=atan(p.y,p.x);
      float bass=u_energy.x, mid=u_energy.y, high=u_energy.z;
      float boost=1.+max(tier-4.,0.)*.28;
      /* === 章节视觉签名：每个阶段有可辨的形态，而非同一套特效换文字 ===
         ch: 0临界静默 1引力聚焦 2星门碎裂 3穿越视界 4星河重生 5永夜降临 6寂灭回声 7终焉之环 */
      float ch=u_chapter;
      float chSpin=0., chCore=1., chRing=1., chRays=1., chDark=0., chBright=1., chShard=0.;
      if(ch>.5&&ch<1.5){ chSpin=.9; chCore=1.18; chRing=1.3; chBright=.55; }        /* 静默：收缩压暗 */
      else if(ch>1.5&&ch<2.5){ chSpin=2.4; chCore=.78; chRing=1.9; chShard=.5; }      /* 聚焦：内收加速 */
      else if(ch>2.5&&ch<3.5){ chSpin=1.6; chCore=1.06; chRing=2.2; chShard=1.; chBright=1.25; } /* 碎裂：锐角高频 */
      else if(ch>3.5&&ch<4.5){ chSpin=3.2; chCore=1.32; chDark=1.; chRays=1.7; }     /* 视界：中心黑洞+拉伸 */
      else if(ch>4.5&&ch<5.5){ chSpin=1.3; chCore=1.12; chRing=2.6; chRays=1.9; chBright=1.4; } /* 重生：色彩爆发 */
      else if(ch>5.5&&ch<6.5){ chSpin=.7; chCore=1.08; chDark=.5; chBright=.7; }     /* 永夜：冷暗 */
      else if(ch>6.5&&ch<7.5){ chSpin=2.1; chCore=.9; chShard=.7; chBright=1.15; }   /* 回声：残影色散 */
      else if(ch>7.5){ chSpin=1.5; chCore=1.2; chRing=3.; chRays=2.3; chBright=1.5; }/* 终焉：全爆发 */
      /* 星尘视差：三层不同速度 */
      float dust=0.;
      for(int i=0;i<3;i++){
        float d=float(i)+1.;
        vec2 g=(p+u_pointer*.025*d)*vec2(48.,36.)*d*.72;
        vec2 c=floor(g), q=fract(g)-vec2(.12+.76*hash(c+2.),.12+.76*hash(c+9.));
        dust+=smoothstep(.11,.004,length(q))*step(.966,hash(c))*(.4+.5*sin(t*1.5+hash(c)*40.))/d;
      }
      dust*=1.+bass*1.15;
      /* 域扭曲：整片光场像吸积盘一样缓慢旋涌 */
      float sw=fbm(p*3.1+vec2(t*.06,-t*.04));
      vec2 q=rot(p,(sw-.5)*1.25+sin(t*.31)*(1.+chSpin)+u_depth*.04+t*chSpin*.04);
      float qr=length(q), qa=atan(q.y,q.x);
      vec3 col=u_color;
      if(tier>4.5) col=mix(vec3(1.,.36,.58),vec3(.34,.86,1.),.5+.5*sin(qa*2.+t*.8));
      /* 章节专属色调：静默偏靛、聚焦偏青、碎裂偏洋红、视界偏深紫、重生偏金、永夜偏冷蓝、终焉偏白金 */
      if(ch>.5&&ch<1.5) col=mix(col,vec3(.30,.34,.55),.5);
      else if(ch>1.5&&ch<2.5) col=mix(col,vec3(.35,.92,.82),.45);
      else if(ch>2.5&&ch<3.5) col=mix(col,vec3(1.,.34,.72),.5);
      else if(ch>3.5&&ch<4.5) col=mix(col,vec3(.44,.30,.72),.55);
      else if(ch>4.5&&ch<5.5) col=mix(col,vec3(1.,.84,.40),.5);
      else if(ch>5.5&&ch<6.5) col=mix(col,vec3(.42,.58,.95),.55);
      else if(ch>7.5) col=mix(col,vec3(1.,.94,.76),.55);
      float mut=u_mut;
      if(mut>.5&&mut<1.5) col=mix(col,rainbow(qa/6.28318*2.+t*.24),.68);
      if(mut>3.5&&mut<4.5) col=rainbow(qa/6.28318*3.+qr*2.6-t*.38);
      if(mut>4.5) col=mix(col,vec3(1.,.87,.44),.86);
      float core=(.15+tier*.005)*boost*(1.+bass*.18)*chCore;
      /* 环带搭建：随章节序号逐层构建星环，阶段推进=肉眼可见地「搭出」结构。
         低档 1-3 阶段搭 2/4/6 层，高档 8 阶段搭满 12 层；每阶段新环有旋转扫掠淡入。 */
      float ring=0.;
      float buildLayers = ch<0. ? 3.+tier+min(u_depth,3.) : 2.+ch*1.45;
      for(int i=0;i<12;i++){
        float fi=float(i);
        float active=step(fi,buildLayers);
        float rr=core*(1.3+fi*.19)+.005*sin(t*1.15+fi*1.7);
        float shard=1.+chShard*.55*sin(qa*(16.+fi*4.)+t*3.+fi*2.);
        /* 新搭上的一层：从 0 淡入到 1，并有一次绕轴扫掠高光 */
        float fresh=clamp(buildLayers-fi,0.,1.);
        float sweep=1.+fresh*1.4*pow(.5+.5*cos(qa-t*2.2-fi*.4),6.);
        ring+=band(qr,rr,95.)*(.21+.21*sin(qa*(7.+fi*2.)+t*(.8+fi*.12)+fi))*shard*active*sweep;
      }
      ring*=1.+mid*1.1;
      ring*=chRing;
      /* 终焉之环：ch>7.5 专属质变形态——两道巨型逆旋金环 + 24 道加冕辐条 + 中心光核 */
      float crown=0.;
      if(ch>7.5){
        float cr1=core*3.6+.012*sin(t*1.1);
        float cr2=core*4.45-.009*sin(t*.9);
        crown+=band(qr,cr1,150.)*(.55+.45*cos(qa*24.-t*2.1));
        crown+=band(qr,cr2,150.)*(.42+.42*cos(qa*32.+t*1.6));
        crown+=pow(.5+.5*cos(qa*24.-t*1.4),20.)*exp(-3.6*qr)*1.25;  /* 24 道辐条 */
        crown*=1.+bass*.7+mid*.4;
      }
      /* 射线：高频越强越锐，双旋向 */
      float rays=8.+tier*4.+mod(u_variant,5.);
      float ray=pow(.5+.5*cos(qa*rays-t*(1.05+high)),10.)*exp(-5.2*qr)*(.4+.6*sin(t*2.5+qr*20.));
      ray+=pow(.5+.5*cos(-qa*(rays*.6)+t*1.7),14.)*exp(-6.*qr)*.45;
      ray*=1.+high*1.6;
      ray*=chRays;
      /* 吸积盘与深层螺旋臂 */
      float disk=exp(-pow(abs(qr-core*2.15)*8.5,2.))*
        pow(.5+.5*cos(qa*3.-t*1.5+fbm(q*5.)*2.4),6.)*exp(-qr*1.4);
      float arms=0.;
      if(tier>5.5){ arms=pow(.5+.5*cos(qa*5.+qr*24.-t*2.3+u_depth*.85),14.)*exp(-3.4*qr)*(.16+tier*.022); }
      float halo=exp(-6.2*qr)*(.2+.055*tier)*(1.+bass*1.15);
      /* 星云：域扭曲后的 fbm */
      float neb=fbm(q*2.8+vec2(t*.05,-t*.035)+sw*.42);
      neb=smoothstep(.4,.92,neb)*exp(-2.3*qr)*(.11+tier*.026)*(1.+bass*.85);
      /* 蓄力坍缩 */
      float charge=0.;
      if(u_charge>.01){
        for(int i=0;i<5;i++){
          float fi=float(i), k=fract(t*1.5+fi*.2);
          float rr=core*(1.1+k*4.)*(1.-u_charge*.6);
          charge+=band(qr,rr,75.)*(1.-k)*u_charge;
        }
        halo+=u_charge*.22;
      }
      /* 三重冲击波 */
      float wave=0.;
      if(u_burst>=0.&&u_burst<2.6){
        for(int k=0;k<3;k++){
          float fk=float(k), pr=max(0.,u_burst-fk*.17);
          wave+=band(qr,pr*.66,90.)*(1.-pr/2.6)*(.75-fk*.16);
        }
      }
      float horizon=0.;
      if(tier>4.5){ horizon=1.-smoothstep(.072,.083,qr); ring+=band(qr,.087,130.)*.85; }
      /* 穿越视界 / 永夜：中心黑洞扩大、边缘泛光 */
      if(chDark>.01){ horizon=max(horizon,1.-smoothstep(.072+chDark*.06,.083+chDark*.06,qr)); halo+=exp(-8.*qr)*chDark*.3; }
      if(tier>8.5){ ray+=pow(.5+.5*cos(qa*28.-t*1.9),18.)*exp(-3.6*qr)*.65; halo+=exp(-12.*qr)*.32; }
      if(mut>2.5&&mut<3.5){ ray+=pow(.5+.5*cos(-qa*rays*1.5+t*1.35),10.)*exp(-5.5*qr)*.9; ring*=1.65; }
      if(mut>1.5&&mut<2.5){ horizon=max(horizon,1.-smoothstep(.096,.114,qr)); halo*=.42; }
      if(mut>4.5){ halo+=exp(-9.*qr)*.28; ray*=1.4; }
      /* 中心横向耀斑 */
      float flare=exp(-abs(p.y)*58.)*exp(-abs(p.x)*1.6)*(.055+tier*.012)*(1.+bass);
      float light=dust+halo+ring*1.3+ray*.9+wave*1.15+neb+charge+disk*.95+arms+flare+crown;
      light*=(u_phase>1.5?1.6:1.2)*boost*chBright;
      vec3 rgb=vec3(light);
      /* 终焉之环：外环染成加冕金，中心核泛白 */
      if(ch>7.5){
        float crownMix=clamp(crown*.55,0.,1.);
        rgb=mix(rgb,rgb*vec3(1.12,1.0,.68),crownMix);
        rgb+=vec3(1.,.96,.8)*exp(-qr*7.)*.35;
      }
      /* 高档常驻色散，冲击瞬间额外拉开 */
      if(tier>4.5){
        float sp=.0028+min(tier-4.,6.)*.0016+u_shock*.012;
        float hi=band(qr,core*2.2+sp,95.)*.55+band(qr,core*3.4+sp,95.)*.32;
        float lo=band(qr,core*2.2-sp,95.)*.55+band(qr,core*3.4-sp,95.)*.32;
        rgb=vec3(light+hi,light,light+lo)*vec3(1.07,.97,1.1);
      }
      if(u_shock>.01){
        float sp=u_shock*.024;
        rgb=vec3(exp(-8.*abs(qr-sp))*light*1.1,light,exp(-8.*abs(qr+sp))*light*1.1);
      }
      gl_FragColor=vec4(mix(col,vec3(.008,.009,.028),horizon),clamp(max(rgb.r,max(rgb.g,rgb.b))+horizon*.94,0.,.97));
    }`;

  let glCanvas, fxCanvas, fx, gl, prog, U;
  let stage, visible = true, reduced = false, dirty = true;
  const S = { tier:-1, variant:0, depth:0, mut:0, glyph:'✧', color:[.7,.6,1], phase:0, chapter:-1, burstAt:-1e9,
    px:0, py:0, tx:0, ty:0, charge:0, shockAt:-1e9 };
  let W=1, H=1, DPR=1, quality=1, qualityBase=1;
  const E = {bass:0, mid:0, high:0, rms:0};
  const SPEC = new Uint8Array(32);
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
        'u_burst','u_mut','u_charge','u_shock','u_depth','u_chapter'].map(n=>[n,gl.getUniformLocation(prog,n)]));
      glCanvas.addEventListener('webglcontextlost',e=>{e.preventDefault();gl=null;});
      return true;
    }catch(err){ if(stage) stage.dataset.glError=String(err&&err.message||err).slice(0,400); gl=null;return false; }
  }
  function resize(){
    if(!stage)return;
    DPR=Math.min(1.6,window.devicePixelRatio||1);
    W=Math.max(1,Math.round(stage.clientWidth*DPR));
    H=Math.max(1,Math.round(stage.clientHeight*DPR));
    /* 窄屏自动降粒子密度，保留同样的视觉语言但避免手机掉帧 */
    qualityBase=Math.min(1,Math.max(.55,(W/DPR)/700)); quality=qualityBase;
    for(const c of [glCanvas,fxCanvas]){ c.width=W;c.height=H; }
    if(gl)gl.viewport(0,0,W,H);
    fx.setTransform(DPR,0,0,DPR,0,0);
    dirty=true;
  }
  /* 粒子爆裂：向外飞散并衰减 */
  function spawnBurst(cx,cy,R,count,speed){
    const [cr,cg,cb]=S.color.map(v=>Math.round(v*255));
    for(let i=0;i<count;i++){
      const a=Math.random()*Math.PI*2, v=speed*(.3+Math.random());
      const x=cx+Math.cos(a)*R*.4, y=cy+Math.sin(a)*R*.4;
      parts.push({x,y,px:x,py:y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,
        life:0,max:.8+Math.random()*1.1,size:1+Math.random()*2.8,c:`${cr},${cg},${cb}`});
    }
    if(parts.length>420) parts.splice(0,parts.length-420);
  }
  function spawnMeteor(w,h){
    const fromLeft=Math.random()<.5;
    meteors.push({x:fromLeft?Math.random()*w*.3:w*(.7+Math.random()*.3), y:Math.random()*h*.45,
      vx:(fromLeft?1:-1)*(260+Math.random()*320), vy:120+Math.random()*220,
      len:80+Math.random()*150, life:0, max:.7+Math.random()*.8});
    if(meteors.length>12) meteors.shift();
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
    if(bolts.length>10) bolts.shift();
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
    /* 环形频谱：32 段实时频谱绕光环跳动，音乐越强越长 */
    if(AV.audio && AV.audio.spectrum && !reduced){
      const sp=AV.audio.spectrum(); SPEC.set(sp);
      fx.save();fx.translate(cx,cy);
      const n=Math.max(32,Math.round(64*quality)), spin=t*.09;
      for(let i=0;i<n;i++){
        const v=(SPEC[Math.floor(i/n*32)]||0)/255;
        if(v<.06)continue;
        const ang=i/n*Math.PI*2-Math.PI/2+spin;
        const rr=R*(1.3+v*.5*(1+tier*.05));
        const len=R*(.05+v*.5*(1+tier*.09));
        const cs=Math.cos(ang),sn=Math.sin(ang);
        fx.beginPath();fx.moveTo(cs*rr,sn*rr*.72);fx.lineTo(cs*(rr+len),sn*(rr+len)*.72);
        fx.strokeStyle=`rgba(${cr},${cg},${cb},${.08+v*.72})`;
        fx.lineWidth=.8+v*2.6;fx.stroke();
      }
      fx.restore();
    }
    /* 反向旋转的能量弧：多层椭圆扫过光环 */
    if(!reduced){
      fx.save();fx.translate(cx,cy);
      const arcs=3+Math.min(6,tier);
      for(let i=0;i<arcs;i++){
        const rr=R*(1.14+i*.13)*(1+E.bass*.09);
        const st=t*(.45+i*.13)*(i%2?-1:1)+i*1.7;
        fx.beginPath();fx.ellipse(0,0,rr,rr*.62,t*.09+i*.85,st,st+Math.PI*(.3+E.mid*.5));
        fx.strokeStyle=`rgba(${cr},${cg},${cb},${.18+E.high*.4})`;
        fx.lineWidth=1.1+E.high*2.4;fx.stroke();
      }
      fx.restore();
    }
    /* 流星雨：档位越高越频繁 */
    if(!reduced){
      const rate=(.5+tier*.3)*(1+E.high*2.4);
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
      fx.save();
      fx.shadowBlur=14;fx.shadowColor=`rgb(${cr},${cg},${cb})`;
      fx.strokeStyle=g;fx.lineWidth=1.8+E.high*1.4;fx.beginPath();
      fx.moveTo(m.x,m.y);fx.lineTo(m.x-nx/nl*len,m.y-ny/nl*len);fx.stroke();
      fx.fillStyle=`rgba(255,255,255,${.95*k})`;
      fx.beginPath();fx.arc(m.x,m.y,1.9+E.high*1.2,0,Math.PI*2);fx.fill();
      fx.restore();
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
    const count=Math.round(Math.min(260,60+tier*22)*quality);
    for(let i=0;i<count;i++){
      const a=t*(.32+(i%7)*.035)+i*2.399;
      const rr=R*(1.05+(i%6)*.19)+Math.sin(t*1.6+i)*5;
      const x=cx+Math.cos(a)*rr, y=cy+Math.sin(a)*rr*.62;
      const alpha=.25+.55*(.5+.5*Math.sin(t*2.4+i*1.7));
      const dx=-Math.sin(a)*rr,dy=Math.cos(a)*rr*.62;
      const nl=Math.hypot(dx,dy)||1, len=(2+(i%5)*1.8)*(1+E.bass*.8);
      fx.beginPath();fx.moveTo(x-dx/nl*len,y-dy/nl*len);fx.lineTo(x,y);
      fx.strokeStyle=`rgba(${cr},${cg},${cb},${alpha*.8})`;fx.lineWidth=1+E.high*.8;fx.stroke();
      fx.fillStyle=`rgba(255,255,255,${alpha*.9})`;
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
    if(tier>=4 && !reduced && Math.random()<dt*(1.8+tier*1.3)*(1+E.high*3.5)) spawnBolt(cx,cy,R);
    for(let i=bolts.length-1;i>=0;i--){
      const b=bolts[i]; b.life+=dt;
      if(b.life>=b.max){ bolts.splice(i,1); continue; }
      const k=1-b.life/b.max;
      fx.save();
      fx.shadowBlur=24;fx.shadowColor=`rgb(${cr},${cg},${cb})`;
      fx.beginPath();fx.moveTo(b.pts[0][0],b.pts[0][1]);
      for(const [x,y] of b.pts.slice(1)) fx.lineTo(x,y);
      /* 分叉：从每个拐点甩出一小段支链 */
      for(let j=1;j<b.pts.length-1;j++){
        const [x,y]=b.pts[j], ang=Math.atan2(y-b.pts[j-1][1],x-b.pts[j-1][0])+(j%2?1:-1)*.9;
        const len=18+((j*29)%36);
        fx.moveTo(x,y);fx.lineTo(x+Math.cos(ang)*len,y+Math.sin(ang)*len);
      }
      fx.strokeStyle=`rgba(${cr},${cg},${cb},${.55*k})`;fx.lineWidth=6;fx.stroke();
      fx.strokeStyle=`rgba(${cr},${cg},${cb},${.85*k})`;fx.lineWidth=3;fx.stroke();
      fx.strokeStyle=`rgba(255,255,255,${.95*k})`;fx.lineWidth=1.2;fx.stroke();
      fx.restore();
    }
    /* 粒子爆裂 */
    for(let i=parts.length-1;i>=0;i--){
      const p=parts[i]; p.life+=dt;
      if(p.life>=p.max){ parts.splice(i,1); continue; }
      p.px=p.x;p.py=p.y;
      p.x+=p.vx*dt; p.y+=p.vy*dt; p.vx*=.975; p.vy*=.975;
      const k=1-p.life/p.max;
      fx.save();fx.shadowBlur=8;fx.shadowColor=`rgb(${p.c})`;
      fx.beginPath();fx.moveTo(p.px,p.py);fx.lineTo(p.x,p.y);
      fx.strokeStyle=`rgba(${p.c},${k*.55})`;fx.lineWidth=.6+p.size*k*.6;fx.stroke();
      fx.fillStyle=`rgba(${p.c},${k})`;
      fx.beginPath();fx.arc(p.x,p.y,p.size*k+.4,0,Math.PI*2);fx.fill();
      fx.restore();
    }
    /* 冲击波 */
    const bt=(performance.now()-S.burstAt)/1000;
    if(bt>=0&&bt<2.2){
      fx.save();fx.translate(cx,cy);
      fx.shadowBlur=22;fx.shadowColor=`rgb(${cr},${cg},${cb})`;
      /* 阶段跃迁时逐层搭建：8 道同心环依次从核心展开，配合着色器的星环生长 */
      const layers=S.chapter>=0 ? 8 : 5;
      for(let k=0;k<layers;k++){
        const p=Math.max(0,bt-k*.11);
        if(p<=0||p>1.8)continue;
        const rad=R*(.35+p*(S.chapter>=0?3.2:4.1)),fade=Math.pow(1-p/1.8,1.4);
        fx.beginPath();fx.arc(0,0,rad,0,Math.PI*2);
        fx.strokeStyle=`rgba(${k%2?'255,255,255':`${cr},${cg},${cb}`},${fade*(.6-k*.05)})`;
        fx.lineWidth=3.2-k*.28;fx.stroke();
        /* 冲击波前沿的碎片射线 */
        if(k===0){
          for(let j=0;j<24;j++){
            const ang=j*2.399+t*.4, len=R*(.06+.16*((j*13)%7)/7)*fade;
            fx.beginPath();fx.moveTo(Math.cos(ang)*rad,Math.sin(ang)*rad*.85);
            fx.lineTo(Math.cos(ang)*(rad+len),Math.sin(ang)*(rad+len)*.85);
            fx.strokeStyle=`rgba(255,255,255,${fade*.45})`;fx.lineWidth=1.2;fx.stroke();
          }
        }
      }
      fx.restore();
    }
  }
  let lastFrame=0, lastT=0, frameAvg=16, frameCount=0;
  function loop(now){
    requestAnimationFrame(loop);
    if(!visible)return;
    if(reduced){ if(!dirty)return; dirty=false; }
    else if(now-lastFrame<15)return;
    lastFrame=now;
    const rawMs=now-lastT;
    const dt=Math.min(.1,(rawMs||16)/1000); lastT=now;
    /* 自适应画质：连续掉帧就减粒子，恢复流畅再慢慢加回来，优先保 60fps */
    frameAvg=frameAvg*.94+Math.min(60,rawMs||16)*.06;
    if(++frameCount%90===0){
      if(frameAvg>20) quality=Math.max(.4,quality*.88);
      else if(frameAvg<15.5) quality=Math.min(qualityBase,quality*1.08);
    }
    if(AV.audio && AV.audio.levels){ const l=AV.audio.levels(); E.bass=l.bass; E.mid=l.mid; E.high=l.high; E.rms=l.rms; }
    if(gl && !gl.isContextLost){
      /* 全画布渲染并与 2D 层对齐：此前 85% viewport 会让光场偏在左下、与粒子层重影 */
      gl.viewport(0,0,W,H);
      S.px+=(S.tx-S.px)*.07;S.py+=(S.ty-S.py)*.07;
      const t=now/1000;
      gl.uniform2f(U.u_res,W,H);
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
      gl.uniform1f(U.u_depth,S.depth);
      gl.uniform1f(U.u_chapter,S.chapter);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    }
    drawFx(now/1000,dt,fxCanvas.width/DPR,fxCanvas.height/DPR,!gl||gl.isContextLost);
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
  /* 章节视觉签名：phase=-1 清除，0..7 对应各阶段形态；切换时给一次轻冲击强化「阶段跃迁」反馈 */
  function setChapter(phase){
    const v=Number.isFinite(phase)?Math.max(-1,Math.min(8,phase)):-1;
    if(v===S.chapter)return;
    S.chapter=v;dirty=true;
    if(v>=0){ S.burstAt=performance.now();S.shockAt=S.burstAt; }
  }
  function setCharge(v){ S.charge=Math.max(0,Math.min(1,v));dirty=true; }
  /* 冲击：冲击波 + 粒子爆裂 + 色散；tier 越高规模越大 */
  function burst(tier=0){
    S.burstAt=performance.now();S.shockAt=S.burstAt;dirty=true;
    if(reduced||!fx)return;
    const w=fxCanvas.width/DPR,h=fxCanvas.height/DPR;
    const R=Math.min(w,h)*.17;
    spawnBurst(w*.5,h*.44,R,Math.round(Math.min(300,44+tier*26)*quality),150+tier*58);
    if(tier>=4) for(let i=0;i<3+tier-4;i++) spawnBolt(w*.5,h*.44,R);
  }
  function setReduced(v){ reduced=v;dirty=true; }
  return {init,setAura,setPhase,setChapter,setCharge,burst,setReduced,resize};
})();
