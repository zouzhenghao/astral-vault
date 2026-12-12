'use strict';
/* 星渊档案 · 实时音频
   背景乐走媒体时钟、揭晓踩拍；十档专属乐句、29 个 CC0 采样与六首授权高潮曲经压缩器混音。
   另用 AnalyserNode 把实际频谱能量喂给画面，让光环随音乐呼吸。 */
window.AV = window.AV || {};
AV.audio = (function () {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  let ctx, master, comp, analyser, bedBus, bedOut, cueBus, fxBus, scoreBus, bedEl, bedSrc;
  let cueEl, cueSrc, cueBufferSrc, verbBus, verb;
  /* 压缩字节与解码后的 PCM 分开缓存：后台只下载 mp3，避免一次性把 11 首曲子解成数百 MB AudioBuffer */
  const cueData = new Map(), decodedCues = new Map(), decoding = new Map();
  const voices = [];
  const noiseVoices = [];
  const scoreVoices = [];
  const freq = new Uint8Array(64);
  const specOut = new Uint8Array(32);
  const levelsOut = {bass:0, mid:0, high:0, rms:0};
  let on = true, started = false, trackIndex = bedTracks[0], volume = .6;
  let tidePrev = -1, cueToken = 0;
  /* 档位 → [配乐序号, 起始秒]。4 档用原曲片段；5 档起为专门剪出的高潮段（从 0 秒起播）。 */
  const cuePlan = {4:[3,2], 5:[9,0], 6:[10,0], 7:[11,0], 8:[12,0], 9:[13,0]};
  const onStatus = [];
  function status(text){ for(const f of onStatus) try{f(text);}catch{} }
  function statusSink(fn){ onStatus.push(fn); }

  function ensure(){
    if(!Ctx) return false;
    if(!ctx){
      ctx = new Ctx();
      master = ctx.createGain(); master.gain.value = .55*volume;
      comp = ctx.createDynamicsCompressor();
      comp.threshold.value=-14; comp.knee.value=10; comp.ratio.value=14;
      analyser = ctx.createAnalyser(); analyser.fftSize = 128; analyser.smoothingTimeConstant = .78;
      master.connect(comp); comp.connect(ctx.destination); comp.connect(analyser);
      /* 背景乐走独立 bedOut 直连压缩器：仪式静默压 master 时它仍持续播放，只被压低不中断 */
      bedOut=ctx.createGain(); bedOut.gain.value=.55*volume; bedOut.connect(comp);
      bedBus=ctx.createGain(); bedBus.gain.value=.55; bedBus.connect(bedOut);
      cueBus=ctx.createGain(); cueBus.gain.value=.7; cueBus.connect(master);
      fxBus=ctx.createGain(); fxBus.gain.value=.85; fxBus.connect(master);
      scoreBus=ctx.createGain(); scoreBus.gain.value=.68; scoreBus.connect(master);
      /* 程序化混响：给高潮段与音效一层真实的空间纵深，不依赖外部 IR 文件 */
      verbBus=ctx.createGain();verbBus.gain.value=.2;
      verb=ctx.createConvolver();
      const len=Math.floor(ctx.sampleRate*2.4), ir=ctx.createBuffer(2,len,ctx.sampleRate);
      for(let ch=0;ch<2;ch++){
        const d=ir.getChannelData(ch);
        for(let i=0;i<len;i++){
          const k=1-i/len;
          d[i]=(Math.random()*2-1)*Math.pow(k,2.6)*(i<ctx.sampleRate*.012?i/(ctx.sampleRate*.012):1);
        }
      }
      verb.buffer=ir;
      verbBus.connect(verb);verb.connect(master);
      cueBus.connect(verbBus);fxBus.connect(verbBus);scoreBus.connect(verbBus);
      bedEl=new Audio(); bedEl.loop=true; bedEl.preload='auto';
      bedSrc=ctx.createMediaElementSource(bedEl); bedSrc.connect(bedBus);
      cueEl=new Audio(); cueEl.preload='none';
      cueEl.onended=()=>{ if(bedBus&&ctx) bedBus.gain.setTargetAtTime(.55,ctx.currentTime,.25); status('主题曲播放完毕'); };
      cueSrc=ctx.createMediaElementSource(cueEl); cueSrc.connect(cueBus);
      if(typeof loadSamples==='function') loadSamples(ctx);
      setTimeout(preloadCues, 1500);
    }
    if(ctx.state==='suspended') ctx.resume().catch(()=>{});
    return true;
  }
  /* 只下载压缩字节；解码在真正命中该档位时才发生，且同一曲只解一次。
     所有异步都带超时兜底：绝不让它 pending，否则 cue() 会卡在 await 而主题曲永远不响。 */
  function withTimeout(p, ms){
    return Promise.race([p, new Promise(res=>setTimeout(()=>res(null), ms))]);
  }
  function cueBytes(id){
    if(!cueData.has(id)){
      const job = location.protocol==='file:' ? Promise.resolve(null)
        : withTimeout(fetch(mediaBase+music[id].file).then(r=>r.ok?r.arrayBuffer():null).catch(()=>null), 12000);
      cueData.set(id, job.then(b=>{ cueData.set(id, Promise.resolve(b)); return b; }));
    }
    return cueData.get(id);
  }
  function cueBuffer(id){
    if(decodedCues.has(id)) return Promise.resolve(decodedCues.get(id));
    if(decoding.has(id)) return decoding.get(id);
    /* 整条链只用一个 promise：fetch→decode 全带超时，任何一步卡住都在 9 秒内降级返回 null。
       这样并发调用共享同一个 promise，且它一定会 settle，绝不会让 cue() 永久 await。 */
    const p = withTimeout((async () => {
      const bytes = await cueBytes(id);
      if(!bytes || !ctx) return null;
      try {
        const buf = await ctx.decodeAudioData(bytes.slice(0));
        if(buf) decodedCues.set(id, buf);
        return buf || null;
      } catch { return null; }
    })(), 9000).then(b=>{ decoding.delete(id); return b; });
    decoding.set(id, p);
    return p;
  }
  function preloadCues(){
    if(!ctx||location.protocol==='file:')return;
    const ids=[...new Set(Object.values(cuePlan).map(p=>p[0]))];
    ids.reduce((chain,id)=>chain.then(()=>cueBytes(id)),Promise.resolve());
  }
  function bpm(track){ return track.beat ? `${Math.round(60/track.beat)} BPM` : ''; }
  function setTrack(i, fromTide){
    trackIndex=i;
    /* 星潮期间玩家手动换曲：退潮时不再强行还原成旧曲目 */
    if(tidePrev>=0 && !fromTide) tidePrev=i;
    if(!bedEl)return;
    bedEl.src=mediaBase+music[i].file;
    bedEl.currentTime=0;
    if(on) playBed();
  }
  function nextBed(dir=1){
    const pos=bedTracks.indexOf(trackIndex);
    setTrack(bedTracks[(pos+dir+bedTracks.length)%bedTracks.length], true);
  }
  function playBed(){
    if(!on||!bedEl)return;
    if(!bedEl.src) bedEl.src=mediaBase+music[trackIndex].file;
    bedEl.play().then(()=>{
      started=true;
      status(`${music[trackIndex].title} · ${bpm(music[trackIndex])}`);
    }).catch(()=>status('点按「声音」开启音轨'));
  }
  function setVolume(v){
    volume=v;
    if(master) master.gain.setTargetAtTime(.55*v,ctx.currentTime,.05);
    if(bedOut) bedOut.gain.setTargetAtTime(.55*v,ctx.currentTime,.05);
  }
  function beatDelay(){
    const track=music[trackIndex];
    if(!track.beat)return 0;
    const time=bedEl&&!bedEl.paused?bedEl.currentTime:performance.now()/1000;
    let d=(((-time)%track.beat)+track.beat)%track.beat;
    if(d<.07)d+=track.beat;
    return d;
  }
  function tone(hz,endHz,delay,dur,gain,type='sine',swell=false,bus=fxBus){
    if(!on||!ctx)return;
    const at=ctx.currentTime+delay;
    const osc=ctx.createOscillator(),amp=ctx.createGain();
    osc.type=type;
    osc.frequency.setValueAtTime(Math.max(20,hz),at);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20,endHz),at+dur);
    amp.gain.setValueAtTime(.0001,at);
    amp.gain.exponentialRampToValueAtTime(Math.max(.0002,gain),at+dur*(swell?.72:.13));
    amp.gain.exponentialRampToValueAtTime(.0001,at+dur);
    osc.connect(amp);amp.connect(bus);osc.start(at);osc.stop(at+dur+.02);
    (bus===scoreBus?scoreVoices:voices).push(osc);
    osc.onended=()=>{try{osc.disconnect();amp.disconnect();}catch{};
      const list=bus===scoreBus?scoreVoices:voices, i=list.indexOf(osc); if(i>=0)list.splice(i,1);};
  }
  function sfx(name,amount=.22,delay=0,rate=1){
    if(!on||!ctx)return;
    if(typeof sample==='function') sample(ctx,fxBus,name,amount,delay,rate);
  }
  /* 噪声扫频：带通/低通可切换，是所有「风声、能量涌动、冲击气浪」的底层 */
  function noise(dur=.8,gain=.1,delay=0,freq=1200,q=.8,type='bandpass'){
    if(!on||!ctx)return;
    const at=ctx.currentTime+delay;
    const len=Math.max(1,Math.floor(ctx.sampleRate*dur));
    const buf=ctx.createBuffer(1,len,ctx.sampleRate),d=buf.getChannelData(0);
    for(let i=0;i<len;i++) d[i]=Math.random()*2-1;
    const src=ctx.createBufferSource();src.buffer=buf;
    const filter=ctx.createBiquadFilter();filter.type=type;filter.frequency.setValueAtTime(freq,at);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60,freq*.22),at+dur);
    filter.Q.value=q;
    const amp=ctx.createGain();
    amp.gain.setValueAtTime(.0001,at);
    amp.gain.exponentialRampToValueAtTime(Math.max(.0002,gain),at+dur*.18);
    amp.gain.exponentialRampToValueAtTime(.0001,at+dur);
    src.connect(filter);filter.connect(amp);amp.connect(fxBus);
    src.start(at);src.stop(at+dur+.02);
    noiseVoices.push(src);
    src.onended=()=>{try{src.disconnect();filter.disconnect();amp.disconnect();}catch{}
      const i=noiseVoices.indexOf(src);if(i>=0)noiseVoices.splice(i,1);};
  }
  /* 底鼓与次低频：震撼感主要来自这两层的物理下潜 */
  function kick(delay=0,gain=.2){ tone(145,42,delay,.38,gain,'sine',false); }
  function sub(delay=0,dur=1.8,gain=.16,hz=48){ tone(hz,hz*.62,delay,dur,gain,'triangle',true); }
  /* 频谱能量（0–1），供画面做音频可视化 */
  function levels(){
    if(!analyser||!on){ levelsOut.bass=levelsOut.mid=levelsOut.high=levelsOut.rms=0; return levelsOut; }
    analyser.getByteFrequencyData(freq);
    let b=0,m=0,h=0;
    for(let i=0;i<8;i++) b+=freq[i];
    for(let i=8;i<28;i++) m+=freq[i];
    for(let i=28;i<56;i++) h+=freq[i];
    levelsOut.bass=b/(8*255); levelsOut.mid=m/(20*255); levelsOut.high=h/(28*255);
    levelsOut.rms=(levelsOut.bass*.5+levelsOut.mid*.3+levelsOut.high*.2);
    return levelsOut;
  }
  /* 32 段实时频谱：画面用它画环形频谱与粒子脉冲 */
  function spectrum(){
    if(!analyser||!on){specOut.fill(0);return specOut;}
    analyser.getByteFrequencyData(freq);
    for(let i=0;i<32;i++){
      const lo=Math.floor(i*i/20), hi=Math.max(lo+1,Math.floor((i+1)*(i+1)/20));
      let peak=0;for(let j=lo;j<Math.min(64,hi);j++) peak=Math.max(peak,freq[j]);
      specOut[i]=peak;
    }
    return specOut;
  }

  /* ---------- 界面与流程音效 ---------- */
  function ui(kind){
    if(!on||!ctx)return;
    if(kind==='tick'){ sfx('tick',.06); return; }
    if(kind==='press'){ sfx('blip',.12); tone(330,495,0,.12,.04,'sine'); return; }
    if(kind==='deny'){ sfx('glitch',.1); tone(180,120,0,.18,.05,'square'); return; }
    if(kind==='equip'){ sfx('hatch',.14); tone(392,784,.04,.3,.05,'triangle',true); sfx('shimmer',.1,.1); return; }
    if(kind==='wish'){ sfx('bell',.14); [0,7,12].forEach((n,i)=>tone(523*2**(n/12),523*2**(n/12),i*.08,.7,.05,'sine',true)); return; }
  }
  /* 蓄力：揭晓前的上滑音，时长跟随踩拍延迟 */
  function riser(seconds){
    if(!on||!ctx||seconds<=0)return;
    const d=Math.max(.18,Math.min(2.2,seconds));
    tone(98,392,0,d,.075,'sawtooth',true);
    tone(196,784,0,d,.055,'triangle',true);
    tone(392,1568,d*.18,d*.82,.028,'sine',true);
    noise(d,.075,0,5200,1.2);
    sub(0,d,.09,36);
    sfx('wind',.13,0); sfx('data',.09,d*.42); sfx('thruster',.07,d*.72);
    for(let i=0;i<4;i++) sfx('tick',.045+i*.01,d*(.25+i*.18));
  }
  function dust(n=1){
    if(!on||!ctx)return;
    const count=Math.min(5,1+Math.floor(n/3));
    for(let i=0;i<count;i++) tone(880*2**(i*2/12),880*2**(i*2/12)*1.02,i*.06,.22,.03,'sine');
    sfx('tick',.07,0); if(n>=3) sfx('shimmer',.08,.05);
  }
  function combo(n){
    if(!on||!ctx)return;
    const step=Math.min(n,14);
    tone(294*2**(step/12),294*2**(step/12),0,.3,.05,'triangle',true);
    tone(588*2**(step/12),588*2**(step/12),.05,.26,.03,'sine',true);
    if(step>=5) sfx('bell',.1,.04);
  }
  function bless(){
    if(!on||!ctx)return;
    [0,4,7,12,16].forEach((n,i)=>tone(392*2**(n/12),392*2**(n/12),i*.07,.8,.05,'sine',true));
    sfx('shimmer',.16,0); sfx('bell',.16,.2); sfx('surge',.16,.35);
  }
  function milestone(){
    if(!on||!ctx)return;
    [0,7,12,19,24,31].forEach((n,i)=>tone(262*2**(n/12),262*2**(n/12),i*.09,1.2,.055,'triangle',true));
    sfx('bell',.2,0); sfx('surge',.22,.3); sfx('rift',.16,.6);
  }
  function heat(v){
    if(!on||!ctx)return;
    tone(180+v*4,180+v*4,0,.14,.028,'sine');
  }

  function preRoll(){
    if(!on||!ctx)return;
    tone(196,294,0,.3,.045,'sine',true);
    tone(392,588,.06,.24,.025,'triangle',true);
    noise(.34,.035,0,3200,1.1);
    sub(0,.26,.045,60);
    sfx('confirmation',.13,0); sfx('blip',.07,.05);
  }
  /* 揭晓：采样层数随档位递增，越稀有越密集 */
  function reveal(tier,seconds,mut=0){
    if(!on||!ctx)return;
    const names=['confirmation','shimmer','field','bell','impact','rift'];
    for(let i=0;i<=Math.min(tier,5);i++) sfx(names[i],.17,i*.055);
    if(tier>=1) sfx('laser',.09,.02);
    if(tier>=2) sfx('wall',.12,.08);
    if(tier>=3){ sfx('boom',.18,.05); tone(83,45,.06,.5+tier*.08,.18,'triangle'); }
    if(tier>=4){ sfx('rumble',.22,.02); sfx('clang',.14,.12); tone(880,450,.35,.9,.08,'sine'); }
    if(tier>=5){ sfx('drone',.2,0); sfx('thruster',.16,.1); sfx('boom2',.2,.2); }
    if(tier>=6){ sfx('hum',.22,0); sfx('zap',.14,.16); sfx('collapse',.24,.3); }
    if(tier>=7){ sfx('hum2',.2,0); sfx('laser',.16,.4); }
    if(tier>=8){ sfx('rift',.26,.1); sfx('slam',.22,.35); }
    if(tier>=9){ sfx('surge',.3,0); [0,7,12,19].forEach((n,i)=>tone(130*2**(n/12),130*2**(n/12),.2+i*.12,2.4,.06,'triangle',true)); }
    /* 冲击核心：底鼓 + 次低频下潜 + 气浪噪声，三档以上逐层加码 */
    if(tier>=2){ kick(.02,.13+tier*.018); noise(.5+tier*.08,.05+tier*.012,0,2600+tier*400,1.1); }
    if(tier>=4){ sub(.04,1.8+tier*.12,.12+tier*.012,52); sfx('boom2',.24,.04); }
    if(tier>=6){ kick(.26,.24); sub(.28,2.4,.2,38); noise(1.4,.12,.12,6200,1.4); }
    if(tier>=8){ kick(.44,.28); sub(.46,3,.22,32); noise(2.2,.16,.3,8200,1.6); }
    /* 神话及以上改用授权原曲剪出的真实高潮段，合成乐句只留给下层档位，避免互相打架。 */
    if(tier<5 && typeof playRevealScore==='function' && seconds>0)
      playRevealScore(tier,(hz,e,d,dur,g,type,swell)=>tone(hz,e,d,dur,g,type,swell,scoreBus),seconds);
    /* 神话以上的主题曲不在这里起：等升格动画落定后由 enterEpic() 接手 */
    if(tier===4) cue(tier);
    if(mut>0) mutation(mut);
  }
  /* 升格动画期间后台预热解码，落定时零延迟起播 */
  function prepareEpic(tier){
    if(!on||!ctx||tier<5)return;
    const plan=cuePlan[Math.min(9,Math.max(4,tier))];
    if(plan) cueBuffer(plan[0]);
  }
  /* 动画落定后才进音乐：先有画面推进，再有高潮段砸下来 */
  function enterEpic(tier, seconds){
    if(!on||!ctx||tier<5)return;
    epicAccents(tier, seconds);
    cue(tier);
  }
  /* 神话及以上：在真实主题曲上叠一整套「乐队」——底鼓、次低频、琶音、气浪与采样重音 */
  function epicAccents(tier, seconds){
    if(!on||!ctx||seconds<=0)return;
    const bpm=[0,0,0,0,0,132,138,146,152,160][tier]||140;
    const beat=60/bpm;
    const steps=Math.floor(seconds/beat);
    const names=['clang','shimmer','laser','bell','impact','boom','surge','slam'];
    /* 贯穿全曲的次低频衬底：越高档越厚 */
    /* 所有叠音压低：它们是调味，授权主题曲才是主菜 */
    sub(.05,seconds-.1,.03+(tier-5)*.007,44+(tier-5)*3);
    for(let i=0;i<steps;i++){
      const at=i*beat;
      /* 四拍循环的底鼓，重拍更狠 */
      if(i%4===0 || tier>=8){
        kick(at,i%4===0?.09+(tier-5)*.01:.045);
        sfx(i%8===0?'boom':'impact',.032+(tier-5)*.006,at);
      }
      if(i%2===1) sfx('tick',.018,at,1.02);
      /* 每两拍一层采样重音，密度随档位递增 */
      if(i%2===0){
        sfx(names[(i/2+tier)%names.length],.042+(tier-5)*.007,at,1+(i%3)*.025);
      }
      /* 琶音级联：越高档音区越密 */
      if(i%4===0){
        const root=261.63*2**(((tier-5)*2)/12);
        [0,4,7,12,16].slice(0,3+(tier-5)).forEach((n,j)=>{
          const hz=root*2**(n/12);
          tone(hz,hz*1.005,at+j*.055,.6,.014+(tier-5)*.002,'sine',true);
        });
      }
      /* 每 8 拍一次气浪扫频，给长段落持续的推进感 */
      if(i%8===4) noise(1.1,.035+(tier-5)*.007,at,4200+(tier-5)*700,1.3);
      if(tier>=8 && i%8===6) noise(.55,.05,at,7200,1.5);
    }
  }
  /* 变异加冕：高音区琶音 + 闪烁，越稀有的变异层数越多 */
  function mutation(mut){
    if(!on||!ctx)return;
    const base=523.25*(1+mut*.06);
    const steps=[0,4,7,12,16,19,24].slice(0,3+mut);
    steps.forEach((n,i)=>tone(base*2**(n/12),base*2**(n/12)*1.01,i*.07,.9+i*.12,.05+mut*.008,'sine',true));
    sfx('shimmer',.14+mut*.03,.05);
    if(mut>=2) sfx('zap',.1,.12);
    if(mut>=3) sfx('bell',.16,.22);
    if(mut>=4) sfx('clang',.14,.3);
    if(mut>=5){ sfx('surge',.24,.3); tone(196,98,.3,1.6,.14,'triangle',true); }
  }
  /* 星潮：切换氛围曲目并叠加涌浪音 */
  function tide(active){
    if(!on||!ctx)return;
    if(active){
      tidePrev=trackIndex;
      sfx('surge',.3,0); sfx('thruster',.2,.1); sfx('wind',.16,.2);
      tone(73,147,0,2.4,.16,'triangle',true);
      [0,5,7,12].forEach((n,i)=>tone(196*2**(n/12),196*2**(n/12),.2+i*.14,1.6,.05,'sine',true));
      nextBed(1);
      status(`星潮 · ${music[trackIndex].title}`);
    }else{
      tone(147,73,0,1.8,.14,'triangle',true); sfx('hatch',.12,.1);
      if(tidePrev>=0) setTrack(tidePrev);
      tidePrev=-1;
    }
  }
  /* 升格反转：每一阶都加一层鼓点、音区与主音，越翻越震撼 */
  function escalate(step,tier){
    if(!on||!ctx)return;
    const gain=.06+step*.035;
    sfx(step%2?'shimmer':'field',.12+step*.03,0);
    sfx(step%3===0?'laser':'zap',.08+step*.015,.02);
    tone(120+step*46,58+step*30,0,.42+gain*2,.13+step*.02,'triangle');
    [0,4,7,12].forEach((n,i)=>tone(392*2**(n/12)*(1+step*.09),392*2**(n/12),i*.035,.55,.035+step*.008,'sine',true));
    if(step>=2) sfx('impact',.12+step*.03,.04);
    if(step>=3) sfx('boom',.12+step*.02,.08);
    if(step>=2){ kick(.02,.09+step*.015); noise(.45,.035+step*.01,0,3600,1.2); }
    if(step>=4) sfx('collapse',.2,.06);
    if(step>=5){ sfx('rumble',.18,.02); sub(.04,1.3,.11,44); }
    if(step>=6) { sfx('rift',.26); tone(49,29,0,1.5,.24,'triangle'); noise(.9,.1,.05,6400,1.4); }
  }
  async function cue(tier){
    if(!on||!ctx)return;
    const plan=cuePlan[Math.min(9,Math.max(4,tier))];
    if(!plan)return;
    const [id,offset]=plan;
    /* 解码是异步的：期间若演出已被跳过 / 结束，token 变化即作废，
       否则高潮曲会在下一抽开始后突然响起，并把背景乐永久压低 */
    const token=cueToken;
    const buf=await cueBuffer(id);
    if(!on||token!==cueToken)return;
    if(buf){
      stopCue();
      cueBufferSrc=ctx.createBufferSource();cueBufferSrc.buffer=buf;
      const src=cueBufferSrc;
      /* 自然播完才恢复背景乐；中途不再被演出结束或下一抽硬切 */
      src.onended=()=>{
        if(cueBufferSrc!==src)return;
        cueBufferSrc=null;
        if(bedBus&&ctx) bedBus.gain.setTargetAtTime(.55,ctx.currentTime,.25);
        if(fxBus&&ctx) fxBus.gain.setTargetAtTime(.85,ctx.currentTime,.25);
        duckForCue(false);
        status('主题曲播放完毕');
      };
      /* 音乐进来时把音效让到背景，高潮段永远是最响的那一层 */
      if(fxBus&&ctx) fxBus.gain.setTargetAtTime(.45,ctx.currentTime,.15);
      duckForCue(true);
      cueBufferSrc.connect(cueBus);cueBufferSrc.start(0,Math.min(offset,Math.max(0,buf.duration-6)));
    }else{
      /* MediaElement 回退：不无限 await play()（无头/受限环境会 hang），
         用超时竞速保证流程继续；真实浏览器里 play() 正常时立即起播。 */
      cueEl.src=mediaBase+music[id].file;
      try{cueEl.currentTime=offset;}catch{}
      const played=await withTimeout(Promise.resolve(cueEl.play()).then(()=>true).catch(()=>false), 2500);
      if(token!==cueToken){try{cueEl.pause();}catch{};return;}
      if(played===false){
        /* 播放被浏览器拒绝：仍播报状态、保持总线让位，等用户首次交互后自动恢复 */
        status(`高潮 · ${music[id].title}`);
      }
    }
    /* 主题曲进场时背景乐压低但不停（18%），保持连续氛围而不与高潮曲抢焦点 */
    bedBus.gain.setTargetAtTime(.18,ctx.currentTime,.08);
    cueBus.gain.setTargetAtTime(tier>=5 ? .72+(tier-5)*.035 : .7,ctx.currentTime,.05);
    status(`高潮 · ${music[id].title}`);
  }
  function stopCue(){
    cueToken++;
    if(cueBufferSrc){try{cueBufferSrc.stop();cueBufferSrc.disconnect();}catch{};cueBufferSrc=null;}
    try{cueEl.pause();}catch{}
    if(bedBus&&ctx) bedBus.gain.setTargetAtTime(.55,ctx.currentTime,.12);
    if(fxBus&&ctx) fxBus.gain.setTargetAtTime(.85,ctx.currentTime,.12);
  }
  function hiddenPhase(phase,layer,tier=6){
    if(!on||!ctx)return;
    /* 第 0 章「临界静默」必须真的安静：否则会掉进下面的「深层回响」分支，一开场就放全套音效 */
    if(phase<=0)return;
    /* 全档位阶段音效：增益按稀有度递进，低档(0-5)轻量点缀、高档逐层加厚；tier<6 不再出现负增益 */
    const gain=tier<6 ? .42+(tier)*.12 : 1+(tier-6)*.16;
    if(phase>=2) noise(.55+(tier-6)*.12,.035*gain,0,2800+(tier-6)*500,1.2);
    if(phase>=4){ sub(0,1.7,.085*gain,40); kick(.12,.1*gain); }
    if(phase===1){sfx('engine',.2*gain);sfx('wind',.14*gain);tone(48,93,0,2,.2*gain,'triangle',true);tone(190,77,.17,1.7,.12*gain,'sine',true);return;}
    if(phase===2){sfx('rift',.28*gain);sfx('collapse',.2*gain,.1);sfx('slam',.16*gain,.2);tone(145,34,0,1.4,.24*gain,'triangle');[541,807,1223,1847].forEach((h,i)=>tone(h,h*.63,i*.07,.47,.06*gain,'triangle'));return;}
    if(phase===3){sfx('surge',.3*gain);sfx('thruster',.2*gain,.1);for(let i=0;i<9;i++)tone(90+i*55,245+i*117,i*.14,.73,.09*gain,'triangle',true);return;}
    if(phase===4){sfx('boom2',.24*gain);[130.81,196,261.63,329.63,392,523.25,659.25,783.99].forEach((h,i)=>tone(h,h,i*.12,2.85-i*.12,.11*gain,'sine'));tone(72,30,0,1.8,.26*gain,'triangle');return;}
    const oct=1+Number((layer||0n)%7n)*.13;
    [174,261,348,522,696,1044].forEach((h,i)=>tone(h*oct,h*oct,i*.09,.86+i*.08,.075*gain,'sine'));
    sfx('shimmer',.14*gain); sfx('laser',.1*gain,.05);
    if(tier>=7) [233,349,466,698].forEach((h,i)=>tone(h*oct,h*oct*1.5,i*.06,1.1,.05*gain,'triangle',true));
    if(tier>=8){ tone(58,26,0,1.8,.22*gain,'triangle'); sfx('rumble',.2*gain); }
    if(tier>=9){ [0,7,12,19,24].forEach((n,i)=>tone(523*2**(n/12),523*2**(n/12),i*.11,2.2,.04*gain,'sine',true)); sfx('boom',.22*gain); }
    tone(88,41,0,.7,.16*gain,'triangle');
  }
  /* keepCue：标准模式的神话以上演出结束后让真实主题曲继续放到剪辑末段，下一抽再切 */
  function stopTransient(keepCue=false){
    if(!keepCue) stopCue();
    for(const o of voices.slice()){try{o.stop();}catch{}}
    voices.length=0;
    for(const n of noiseVoices.slice()){try{n.stop();}catch{}}
    noiseVoices.length=0;
    if(typeof stopSamples==='function') stopSamples();
  }
  function stopAll(){
    stopTransient();
    for(const o of scoreVoices.slice()){try{o.stop();}catch{}}
    scoreVoices.length=0;
  }
  /* 新一抽开始时切断上一首主题曲 */
  function stopScore(){
    for(const o of scoreVoices.slice()){try{o.stop();}catch{}}
    scoreVoices.length=0;
  }
  /* ---- Roblox 式分级仪式：静默 → 白光爆发 → 恢复 ----
     静默压低音效总线(master)，但背景乐走独立 bedOut：保持播放、只压到 24% 音量，
     不中断、不切断，避免音乐与演出音效互相打架。爆发瞬间逐层拉回并砸下雷声。 */
  let ritualMuted=false;
  function ritualSilence(){
    if(!ctx)return;
    ritualMuted=true;
    const t=ctx.currentTime;
    if(master){ master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(.0001,t,.055); }
    /* 背景乐只压低，不停：从 .55*volume 平滑降到 24% */
    if(bedOut){ bedOut.gain.cancelScheduledValues(t); bedOut.gain.setTargetAtTime(.55*volume*.24,t,.12); }
  }
  function ritualBurst(tier){
    if(!ctx)return;
    const t=ctx.currentTime, g=1+Math.max(0,tier-6)*.14;
    if(master){ master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(.55*volume,t,.045); }
    if(bedOut){ bedOut.gain.cancelScheduledValues(t); bedOut.gain.setTargetAtTime(.55*volume*.5,t,.3); }
    sfx('boom2',.42*g,0); sfx('slam',.34*g,.03); sfx('surge',.32*g,.06);
    sub(0,2.4,.3*g,34);
    tone(46,24,0,2,.26*g,'triangle');
    noise(2,.16*g,0,9600,1.5);
    [0,7,12,19,24].forEach((n,i)=>tone(262*2**(n/12),262*2**(n/12)*1.01,i*.07,1.7,.05*g,'sine',true));
    status('仪式爆发');
  }
  function ritualRestore(){
    if(!ctx||!ritualMuted)return;
    ritualMuted=false;
    const t=ctx.currentTime;
    if(master){ master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(.55*volume,t,.12); }
    if(bedOut){ bedOut.gain.cancelScheduledValues(t); bedOut.gain.setTargetAtTime(.55*volume,t,.25); }
  }
  /* ================= 融合框架：三层总线 + 音乐指挥 =================
     真实预录=峰值轨(cueBus)，程序化=交互轨(fxBus/scoreBus)，AI/氛围=氛围轨(bedOut)。
     指挥按游戏状态在拍点调度三层增益，杜绝三者同时满音量的糊感。 */
  const LAYERS = {
    peak:{bus:()=>cueBus, base:.7, duck:.7},   /* 真实高潮段进场时其余层让位 */
    inter:{bus:()=>fxBus, base:.85, duck:.45},
    score:{bus:()=>scoreBus, base:.68, duck:.4},
    bed:{bus:()=>bedOut, base:.55, duck:.24}
  };
  let mixPrefs = {bed:.55, intensity:1, density:1};   /* 玩家自定义混音，0–1 */
  const CH_SIG = [
    {hz:55, type:'sine', dur:.8},                 /* 0 静默：纯 sub */
    {hz:110, type:'triangle', sweep:220, dur:.5}, /* 1 聚焦：滤波上扫 */
    {hz:330, type:'square', dur:.28, noise:1},    /* 2 碎裂：金属噪声 */
    {hz:82, type:'sine', sweep:41, dur:1.1},      /* 3 视界：反相下潜 */
    {hz:262, arp:[0,4,7,12], dur:.7},             /* 4 重生：大调琶音 */
    {hz:196, type:'sine', dur:1.3, pad:1},        /* 5 永夜：冷色踏板 */
    {hz:440, type:'sine', delay:.18, dur:.5},     /* 6 回声：延迟残影 */
    {hz:523, arp:[0,7,12,19,24], dur:1.6, gold:1} /* 7 终焉：金色和弦 */
  ];
  /* 阶段听觉签名：与 engine.js 的 u_chapter 同索引，让玩家听得出推进到第几阶段 */
  function chapterSign(ch, tier=6){
    if(!on||!ctx||ch<0||ch>7)return;
    const s=CH_SIG[Math.min(7,Math.max(0,ch))];
    if(!s)return;
    const g=mixPrefs.intensity*(.03+Math.min(tier,9)*.006);
    if(s.arp){
      s.arp.forEach((n,i)=>tone(s.hz*2**(n/12),s.hz*2**(n/12),i*.06,s.dur,g,'sine',true));
    }else if(s.sweep){
      tone(s.hz,s.sweep,0,s.dur,g,s.type,true);
    }else{
      tone(s.hz,s.hz*(s.delay?1:1),s.delay||0,s.dur,g,s.type||'sine',true);
    }
    if(s.noise) noise(.35,g*.7,0,5200,1.2);
    if(s.pad) tone(s.hz/2,s.hz/2,0,s.dur*1.4,g*.6,'sine',true);
    if(s.gold){ [0,7,12].forEach(n=>tone(523*2**(n/12),523*2**(n/12),.12+n*.006,2,.03,'triangle',true)); }
  }
  /* 分层 ducking：music conductor 的统一出口 */
  function duckLayer(layer, factor){
    if(!ctx||!LAYERS[layer])return;
    const bus=LAYERS[layer].bus(); if(!bus)return;
    const base=LAYERS[layer].base*mixPrefs.bed*(layer==='bed'?1:mixPrefs.intensity);
    bus.gain.setTargetAtTime(base*factor,ctx.currentTime,.06);
  }
  function duckForCue(active){
    duckLayer('bed', active?LAYERS.bed.duck:1);
    duckLayer('inter', active?LAYERS.inter.duck:1);
    duckLayer('score', active?LAYERS.score.duck:1);
  }
  /* 概率情绪铺垫：接近保护/回响阈值时混入极轻的上行 drone，纯程序化零体积 */
  let moodDrone=null;
  function mood(streak, echo, nearTide){
    if(!on||!ctx)return;
    stopMood();
    const lvl=(streak>=7?.045:0)+(echo>=6?.03:0)+(nearTide?.03:0);
    if(lvl<=0)return;
    const osc=ctx.createOscillator(),amp=ctx.createGain();
    osc.type='sine'; osc.frequency.value=55+streak*4;
    amp.gain.value=.0001; amp.gain.setTargetAtTime(lvl,ctx.currentTime,.8);
    osc.connect(amp);amp.connect(fxBus);osc.start();
    moodDrone={osc,amp};
  }
  function stopMood(){
    if(!moodDrone||!ctx)return;
    const {osc,amp}=moodDrone; moodDrone=null;
    try{amp.gain.setTargetAtTime(.0001,ctx.currentTime,.2);osc.stop(ctx.currentTime+.6);}catch{}
  }
  /* AI 预生成 sting：离线合成、静态嵌入的定制素材，命中变异时叠加一层真实质感 */
  const aiStings=['', 'ai/sting-prism.mp3', 'ai/sting-void.mp3', 'ai/sting-twin.mp3', 'ai/sting-iris.mp3', 'ai/sting-divine.mp3'];
  const aiStingBuf=new Map();
  function playAiSting(mut){
    if(!on||!ctx||!aiStings[mut]||location.protocol==='file:')return;
    const url=mediaBase+aiStings[mut];
    if(aiStingBuf.has(mut)){
      const buf=aiStingBuf.get(mut); if(!buf)return;
      const src=ctx.createBufferSource();src.buffer=buf;
      const amp=ctx.createGain();amp.gain.value=.16*mixPrefs.intensity;
      src.connect(amp);amp.connect(fxBus);src.start();return;
    }
    aiStingBuf.set(mut,null);
    withTimeout(fetch(url).then(r=>r.ok?r.arrayBuffer():null).catch(()=>null),6000)
      .then(b=>b?ctx.decodeAudioData(b):null).then(buf=>{
        aiStingBuf.set(mut,buf||null);
        if(buf){const src=ctx.createBufferSource();src.buffer=buf;
          const amp=ctx.createGain();amp.gain.value=.16*mixPrefs.intensity;
          src.connect(amp);amp.connect(fxBus);src.start();}
      }).catch(()=>{});
  }
  /* 变异音色：五种变异各有听觉身份，短促且不与峰值打架 */
  function mutationSting(mut){
    if(!on||!ctx||!mut)return;
    const g=.05*mixPrefs.intensity;
    playAiSting(mut);
    if(mut===1){ [0,7,12,19].forEach((n,i)=>tone(880*2**(n/12),880*2**(n/12),i*.045,.5,g,'sine',true)); }
    else if(mut===2){ tone(70,44,0,1.1,g*2,'triangle',true); noise(.5,g,0,380,.7,'lowpass'); }
    else if(mut===3){ tone(392,392,0,.7,g,'sine',true); tone(392,392,.04,.7,g,'sine',true); }
    else if(mut===4){ [0,2,4,7,9,12].forEach((n,i)=>tone(523*2**(n/12),523*2**(n/12),i*.03,.6,g*.8,'sine')); }
    else if(mut===5){ [0,7,12].forEach((n,i)=>tone(262*2**(n/12),262*2**(n/12)*1.005,i*.09,2.2,g,'triangle',true)); sfx('bell',g*1.6,.1); }
  }
  /* 光环听觉身份：档位越高和弦越完整——闭眼也能判断稀有度 */
  function auraIdentity(tier){
    if(!on||!ctx)return;
    const g=.035*mixPrefs.intensity;
    const notes=tier<3?[0]:tier<6?[0,7]:tier<8?[0,4,7,12]:[0,7,12,19,24];
    notes.forEach((n,i)=>tone(220*2**(n/12),220*2**(n/12),i*.07,.9+tier*.06,g,'sine',true));
    if(tier>=7) sfx('bell',g*2,.2);
  }
  /* 氛围曲三态变奏：用实时滤波/播放速率模拟 calm/tense/hot，同曲无缝，无需额外素材 */
  let bedMood=0;
  function setBedMood(mode){
    bedMood=mode;
    if(!ctx||!bedSrc)return;
    const rates=[1,1.035,1.07], cuts=[18000,9000,5200];
    try{bedEl.playbackRate.value=rates[mode]||1;}catch{}
    if(bedSrc && bedSrc.detune) bedSrc.detune.setTargetAtTime(mode*18,ctx.currentTime,.4);
  }
  function applyMix(prefs){
    mixPrefs={...mixPrefs,...prefs};
    if(ctx){
      duckLayer('bed',1); duckLayer('inter',1); duckLayer('score',1);
    }
  }
  /* 每日星象：以本地日期为种子的确定性序列，用于「全服同序列」轻社交比拼 */
  function dailySeed(){
    const d=new Date(), key=`${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`;
    let h=2166136261; for(const c of key){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}
    return h>>>0;
  }
  function enable(){
    if(!ensure())return false;
    on=true;playBed();return true;
  }
  function toggle(){
    if(!ctx || !started){ return enable(); }
    if(on){ on=false;bedEl.pause();stopAll();status('音轨已暂停');return false; }
    on=true;ctx.resume().catch(()=>{});playBed();return true;
  }
  /* 浏览器自动播放策略：页面任意首次真实交互即解锁背景乐 */
  if (typeof document !== 'undefined') {
    const unlock = () => {
      if (on && !started) enable();
      document.removeEventListener('pointerdown', unlock);
      document.removeEventListener('keydown', unlock);
    };
    document.addEventListener('pointerdown', unlock, {passive:true});
    document.addEventListener('keydown', unlock);
  }
  return {statusSink,enable,toggle,setTrack,nextBed,setVolume,beatDelay,levels,spectrum,ui,riser,dust,combo,bless,milestone,heat,
    preRoll,reveal,prepareEpic,enterEpic,mutation,escalate,cue,hiddenPhase,tide,stopTransient,stopScore,stopAll,
    ritualSilence,ritualBurst,ritualRestore,
    /* 融合框架接口 */
    chapterSign,duckLayer,duckForCue,mood,stopMood,mutationSting,auraIdentity,
    setBedMood,applyMix,dailySeed,
    get on(){return on;}, get ready(){return !!ctx;}, get started(){return started;},
    get track(){return trackIndex;}};
})();
