'use strict';
/* 星渊档案 · 实时音频
   背景乐走媒体时钟，揭晓踩拍；七档专属乐句、CC0 采样与授权高潮曲经压缩器混音。 */
window.AV = window.AV || {};
AV.audio = (function () {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  let ctx, master, comp, bedBus, cueBus, fxBus, scoreBus, bedEl, bedSrc;
  let cueEl, cueSrc, cueBufferSrc;
  const cueBuffers = new Map();
  const voices = [];
  const scoreVoices = [];
  let on = true, started = false, trackIndex = 0, volume = .6;
  let cuePlan = [[2,2],[3,2],[4,3]];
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
      master.connect(comp); comp.connect(ctx.destination);
      bedBus=ctx.createGain(); bedBus.gain.value=.55; bedBus.connect(master);
      cueBus=ctx.createGain(); cueBus.gain.value=.7; cueBus.connect(master);
      fxBus=ctx.createGain(); fxBus.gain.value=.85; fxBus.connect(master);
      scoreBus=ctx.createGain(); scoreBus.gain.value=.68; scoreBus.connect(master);
      bedEl=new Audio(); bedEl.loop=true; bedEl.preload='auto';
      bedSrc=ctx.createMediaElementSource(bedEl); bedSrc.connect(bedBus);
      cueEl=new Audio(); cueEl.preload='none';
      cueSrc=ctx.createMediaElementSource(cueEl); cueSrc.connect(cueBus);
      if(typeof loadSamples==='function') loadSamples(ctx);
      preloadCues();
    }
    if(ctx.state==='suspended') ctx.resume().catch(()=>{});
    return true;
  }
  function preloadCues(){
    if(location.protocol==='file:')return;
    const ids=new Set(cuePlan.map(p=>p[0]));
    for(const id of ids){
      const p=fetch(mediaBase+music[id].file)
        .then(r=>r.ok?r.arrayBuffer():Promise.reject())
        .then(b=>ctx.decodeAudioData(b)).catch(()=>null);
      cueBuffers.set(id,p);
    }
  }
  function setTrack(i){
    trackIndex=i;
    if(!bedEl)return;
    bedEl.src=mediaBase+music[i].file;
    bedEl.currentTime=0;
    if(on) playBed();
  }
  function playBed(){
    if(!on||!bedEl)return;
    if(!bedEl.src) bedEl.src=mediaBase+music[trackIndex].file;
    bedEl.play().then(()=>{
      started=true;
      status(`${music[trackIndex].title} · 120 BPM`);
    }).catch(()=>status('点按「声音」开启音轨'));
  }
  function setVolume(v){
    volume=v;
    if(master) master.gain.setTargetAtTime(.55*v,ctx.currentTime,.05);
    if(bedEl) bedEl.volume=1;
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
  function sfx(name,amount=.22,delay=0){
    if(!on||!ctx)return;
    if(typeof sample==='function') sample(ctx,fxBus,name,amount,delay);
  }
  function preRoll(){
    if(!on||!ctx)return;
    tone(196,294,0,.3,.045,'sine',true);
    sfx('confirmation',.13,0);
  }
  function reveal(tier,seconds,mut=0){
    if(!on||!ctx)return;
    const names=['confirmation','shimmer','field','bell','impact','rift'];
    for(let i=0;i<=Math.min(tier,5);i++) sfx(names[i],.17,i*.055);
    if(typeof playRevealScore==='function' && seconds>0)
      playRevealScore(tier,(hz,e,d,dur,g,type,swell)=>tone(hz,e,d,dur,g,type,swell,scoreBus),seconds);
    if(tier>=3) tone(83,45,.06,.5+tier*.08,.18,'triangle');
    if(tier>=4) tone(880,450,.35,.9,.08,'sine');
    if(tier>=4) cue(tier);
    if(mut>0) mutation(mut);
  }
  /* 变异加冕：高音区琶音 + 闪烁，越稀有的变异层数越多 */
  function mutation(mut){
    if(!on||!ctx)return;
    const base=523.25*(1+mut*.06);
    const steps=[0,4,7,12,16,19,24].slice(0,3+mut);
    steps.forEach((n,i)=>tone(base*2**(n/12),base*2**(n/12)*1.01,i*.07,.9+i*.12,.05+mut*.008,'sine',true));
    sfx('shimmer',.14+mut*.03,.05);
    if(mut>=3) sfx('bell',.16,.22);
    if(mut>=5){ sfx('surge',.24,.3); tone(196,98,.3,1.6,.14,'triangle',true); }
  }
  /* 星潮：切换氛围曲目并叠加涌浪音 */
  let tidePrev=-1;
  function tide(active){
    if(!on||!ctx)return;
    if(active){
      tidePrev=trackIndex;
      sfx('surge',.3,0); tone(73,147,0,2.4,.16,'triangle',true);
      [0,5,7,12].forEach((n,i)=>tone(196*2**(n/12),196*2**(n/12),.2+i*.14,1.6,.05,'sine',true));
      setTrack(tidePrev===1?0:1);
      status(`星潮 · ${music[trackIndex].title}`);
    }else{
      tone(147,73,0,1.8,.14,'triangle',true);
      if(tidePrev>=0) setTrack(tidePrev);
      tidePrev=-1;
    }
  }
  /* 升格反转：每一阶都加一层鼓点、音区与主音，越翻越震撼 */
  function escalate(step,tier){
    if(!on||!ctx)return;
    const gain=.06+step*.035;
    sfx(step%2?'shimmer':'field',.12+step*.03,0);
    tone(120+step*46,58+step*30,0,.42+gain*2,.13+step*.02,'triangle');
    [0,4,7,12].forEach((n,i)=>tone(392*2**(n/12)*(1+step*.09),392*2**(n/12),i*.035,.55,.035+step*.008,'sine',true));
    if(step>=2) sfx('impact',.12+step*.03,.04);
    if(step>=4) sfx('collapse',.2,.06);
    if(step>=6) { sfx('rift',.26); tone(49,29,0,1.5,.24,'triangle'); }
  }
  async function cue(tier){
    if(!on||!ctx)return;
    const plan=cuePlan[Math.min(2,Math.max(0,tier-4))];
    if(!plan)return;
    const [id,offset]=plan;
    const buf=await cueBuffers.get(id);
    if(!on)return;
    if(buf){
      stopCue();
      cueBufferSrc=ctx.createBufferSource();cueBufferSrc.buffer=buf;
      cueBufferSrc.connect(cueBus);cueBufferSrc.start(0,offset);
    }else{
      cueEl.src=mediaBase+music[id].file;
      try{cueEl.currentTime=offset;await cueEl.play();}catch{return;}
    }
    bedBus.gain.setTargetAtTime(.1,ctx.currentTime,.08);
    status(`高潮 · ${music[id].title}`);
  }
  function stopCue(){
    if(cueBufferSrc){try{cueBufferSrc.stop();cueBufferSrc.disconnect();}catch{};cueBufferSrc=null;}
    try{cueEl.pause();}catch{}
    if(bedBus&&ctx) bedBus.gain.setTargetAtTime(.55,ctx.currentTime,.12);
  }
  function hiddenPhase(phase,layer,tier=6){
    if(!on||!ctx)return;
    const gain=1+(tier-6)*.16;
    if(phase===1){sfx('engine',.2*gain);tone(48,93,0,2,.2*gain,'triangle',true);tone(190,77,.17,1.7,.12*gain,'sine',true);return;}
    if(phase===2){sfx('rift',.28*gain);sfx('collapse',.2*gain,.1);tone(145,34,0,1.4,.24*gain,'triangle');[541,807,1223,1847].forEach((h,i)=>tone(h,h*.63,i*.07,.47,.06*gain,'triangle'));return;}
    if(phase===3){sfx('surge',.3*gain);for(let i=0;i<9;i++)tone(90+i*55,245+i*117,i*.14,.73,.09*gain,'triangle',true);return;}
    if(phase===4){[130.81,196,261.63,329.63,392,523.25,659.25,783.99].forEach((h,i)=>tone(h,h,i*.12,2.85-i*.12,.11*gain,'sine'));tone(72,30,0,1.8,.26*gain,'triangle');return;}
    const oct=1+Number((layer||0n)%7n)*.13;
    [174,261,348,522,696,1044].forEach((h,i)=>tone(h*oct,h*oct,i*.09,.86+i*.08,.075*gain,'sine'));
    if(tier>=7) [233,349,466,698].forEach((h,i)=>tone(h*oct,h*oct*1.5,i*.06,1.1,.05*gain,'triangle',true));
    if(tier>=8) tone(58,26,0,1.8,.22*gain,'triangle');
    if(tier>=9) [0,7,12,19,24].forEach((n,i)=>tone(523*2**(n/12),523*2**(n/12),i*.11,2.2,.04*gain,'sine',true));
    tone(88,41,0,.7,.16*gain,'triangle');
  }
  function stopTransient(){
    stopCue();
    for(const o of voices.slice()){try{o.stop();}catch{}}
    voices.length=0;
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
  return {statusSink,enable,toggle,setTrack,setVolume,beatDelay,preRoll,reveal,mutation,escalate,cue,hiddenPhase,tide,stopTransient,stopScore,stopAll,
    get on(){return on;}, get ready(){return !!ctx;}, get started(){return started;}};
})();
