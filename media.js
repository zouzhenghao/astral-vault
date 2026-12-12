'use strict';
const photos = [
  ['heic1501a', '创生之柱', 'NASA, ESA/Hubble and the Hubble Heritage Team'],
  ['heic0506a', '涡状星系 M51', 'NASA, ESA, S. Beckwith (STScI), and The Hubble Heritage Team (STScI/AURA)'],
  ['heic0910h', '蝴蝶星云', 'NASA, ESA and the Hubble SM4 ERO Team'],
  ['heic0601a', '猎户座星云', 'NASA, ESA, M. Robberto (Space Telescope Science Institute/ESA) and the Hubble Space Telescope Orion Treasury Project Team'],
  ['heic0707a', '船底座星云', 'NASA, ESA, N. Smith (University of California, Berkeley), and The Hubble Heritage Team (STScI/AURA)'],
  ['heic1509a', 'Westerlund 2 星团', 'NASA, ESA, the Hubble Heritage Team (STScI/AURA), A. Nota (ESA/STScI), and the Westerlund 2 Science Team'],
  ['heic0615a', '触须星系', 'NASA, ESA, and the Hubble Heritage Team (STScI/AURA)-ESA/Hubble Collaboration. Acknowledgement: B. Whitmore (Space Telescope Science Institute) and James Long (ESA/Hubble).'],
  ['heic1702a', '引力透镜类星体 HE0435-1223', 'ESA/Hubble, NASA, Suyu et al.'],
  ['heic1506a', '星系团碰撞暗物质图', 'NASA, ESA, D. Harvey, R. Massey, the Hubble SM4 ERO Team, ST-ECF, ESO, D. Coe, J. Merten, HST Frontier Fields, H. Ebeling, J.-P. Kneib and J. Richard'],
  ['heic1601a', 'Trumpler 14 星团', 'NASA, ESA, Jesús Maíz Apellániz (Centro de Astrobiología, CSIC-INTA, Spain)']
];
/* 配乐：bed = 可切换的氛围背景曲；其余为各档揭晓时的高潮曲。
   全部为 Kevin MacLeod (incompetech.com)，CC BY 4.0。beat 为踩拍间隔（秒）。 */
const music = [
  {title:'Floating Cities', id:'USUAN1600018', file:'Floating-Cities.mp3', beat:.5, bed:true},
  {title:'Galactic Rap',    id:'USUAN2300009', file:'Galactic-Rap.mp3',    beat:.5, bed:true},
  {title:'Lightless Dawn',  id:'USUAN1100655', file:'Lightless-Dawn.mp3',  beat:.6667, bed:true},
  {title:'Inspired',        id:'USUAN1600022', file:'Inspired.mp3'},
  {title:'Martian Cowboy',  id:'USUAN1100349', file:'Martian-Cowboy.mp3'},
  {title:'Lost Frontier',   id:'USUAN1300039', file:'Lost-Frontier.mp3'},
  {title:'Impact Prelude',  id:'USUAN1100617', file:'Impact-Prelude.mp3'},
  {title:'Heroic Age',      id:'USUAN1100848', file:'Heroic-Age.mp3'},
  {title:'Black Vortex',    id:'USUAN1300037', file:'Black-Vortex.mp3'},
  /* 神话及以上：授权曲目中最燃的段落裁切、淡入淡出并统一响度，作为专属主题曲。 */
  {title:'Rynos Theme',      id:'USUAN1600016', file:'epic-mythic.mp3',       epic:true},
  {title:'Interloper',       id:'USUAN1100401', file:'epic-transcendent.mp3', epic:true, vocal:true},
  {title:'Minima',           id:'USUAN1200053', file:'epic-eternal.mp3',      epic:true, vocal:true},
  {title:'Hero Down',        id:'USUAN1100880', file:'epic-abyssal.mp3',      epic:true, vocal:true},
  {title:'Final Battle of the Dark Wizards', id:'USUAN1500085', file:'epic-omega.mp3', epic:true, vocal:true},
  {title:'Virtutes Vocis',   id:'USUAN1100800', file:'vocal-ambient.mp3',     bed:true, vocal:true},
  /* AI 定制补充：本项目离线合成的 Stratosphere 氛围变奏床，无第三方版权，纯静态嵌入。 */
  {title:'Strata · 观测层', id:'AI-GEN-001', file:'ai/bed-strata.mp3', bed:true, ai:true, beat:.75}
];
const bedTracks = music.map((m, i) => m.bed ? i : -1).filter(i => i >= 0);
const mediaBase = 'media/';
function photoFile(photo) { return `${mediaBase}${photo[0]}${photo[0]==='heic0910h'?'-thumb':''}.jpg`; }
const attributionLicense = 'https://creativecommons.org/licenses/by/4.0/';
/* 29 个 CC0 采样（Kenney Sci-Fi Sounds），按用途命名。 */
const sampleFiles = {
  confirmation:'doorOpen_000', shimmer:'laserSmall_002', field:'forceField_002', bell:'impactMetal_002',
  impact:'lowFrequency_explosion_001', rift:'explosionCrunch_003', surge:'spaceEngineLarge_001',
  engine:'engineCircular_003', collapse:'lowFrequency_explosion_000', echo:'computerNoise_001',
  laser:'laserLarge_001', zap:'laserRetro_002', blip:'computerNoise_000', data:'computerNoise_002',
  glitch:'computerNoise_003', thruster:'thrusterFire_002', hatch:'doorClose_001', slam:'impactMetal_000',
  clang:'impactMetal_004', boom:'explosionCrunch_000', boom2:'explosionCrunch_002',
  rumble:'explosionCrunch_001', hum:'spaceEngineLow_002', hum2:'spaceEngine_003',
  drone:'engineCircular_001', wall:'forceField_000', squelch:'slime_001', wind:'spaceEngineSmall_003',
  tick:'laserSmall_000'
};
const sampleNames = Object.keys(sampleFiles);
const soundSamples = new Map();
const playingSamples = new Set();
let samplesLoaded = false;
function loadSamples(audio) {
  if (samplesLoaded || location.protocol === 'file:') return;
  samplesLoaded = true;
  for (const name of sampleNames) {
    fetch(`${mediaBase}${sampleFiles[name]}.ogg`)
      .then(response => { if (!response.ok) throw new Error(name); return response.arrayBuffer(); })
      .then(bytes => audio.decodeAudioData(bytes))
      .then(buffer => soundSamples.set(name,buffer)).catch(()=>{});
  }
}
function sample(audio, target, name, amount=.2, delay=0, rate=1) {
  if (!soundSamples.has(name)) return;
  const source=audio.createBufferSource(), gain=audio.createGain();
  source.buffer=soundSamples.get(name);gain.gain.value=amount;
  if (rate && rate !== 1) source.playbackRate.value = rate;
  source.connect(gain);gain.connect(target);
  playingSamples.add(source);
  source.onended=()=>{playingSamples.delete(source);source.disconnect();gain.disconnect();};
  source.start(audio.currentTime+delay);
}
function stopSamples() {
  for (const source of playingSamples) { try { source.stop(); } catch {} }
  playingSamples.clear();
}
function makeSource(text, url) {
  const link=document.createElement('a');link.href=url;link.textContent=text;link.target='_blank';link.rel='noopener';return link;
}
function photoSource(photo) { return makeSource(photo[2],`https://esahubble.org/images/${photo[0]}/`); }
function writeCredits(element) {
  const heading=document.createElement('p');
  heading.append('天体观测照片 · ESA/Hubble · ',makeSource('CC BY 4.0',attributionLicense),' · 舞台使用裁切、亮度和光效叠加。');
  const photoList=document.createElement('ul');
  for (const photo of photos) { const row=document.createElement('li');row.append(`${photo[1]} · `,photoSource(photo));photoList.append(row); }
  const musicHeading=document.createElement('p');
  musicHeading.append('配乐 · Kevin MacLeod (incompetech.com) · ',makeSource('CC BY 4.0',attributionLicense),' · 现场分段播放与音量渐变；神话及以上曲目截取授权原曲的高潮段（含合唱/人声曲目 Interloper、Minima、Hero Down、Final Battle of the Dark Wizards），做淡入淡出与响度统一；氛围曲可切到纯人声 Virtutes Vocis。');
  const musicList=document.createElement('ul');
  for (const track of music) { const row=document.createElement('li');row.append(makeSource(track.title,`https://incompetech.com/music/royalty-free/index.html?isrc=${track.id}`));musicList.append(row); }
  const effects=document.createElement('p');
  effects.append('音效采样 · ',makeSource('Sci-Fi Sounds by Kenney','https://opengameart.org/content/sci-fi-sounds'),' · ',makeSource('CC0 1.0','https://creativecommons.org/publicdomain/zero/1.0/'),'。抽卡和弦与声部由本项目实时合成。');
  const aiNote=document.createElement('p');
  aiNote.append('AI 定制补充 · Stratosphere 氛围变奏床与 5 枚变异 sting 由本项目离线程序化合成，随页面静态嵌入、可离线运行，无第三方版权；真实曲目负责情绪峰值、实时合成负责交互衔接、这批定制素材负责长尾氛围与差异化听感。');
  element.append(heading,photoList,musicHeading,musicList,effects,aiNote);
}
