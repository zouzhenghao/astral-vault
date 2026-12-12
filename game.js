'use strict';
/* 星渊档案 · 抽取流程与界面编排 */
(function () {
const $ = id => document.getElementById(id);
/* 概率池 SCALE = 10^18。深层档权重更小，逐层再用公平二选一加深，无预设下限。 */
const SCALE = 1_000_000_000_000_000_000n;
const SHIFT = 65_000_000_000_000_000n;
const TIDE_MULT = 3n;
const tiers = [
  {name:'尘埃', rank:'COMMON',       cn:'普通', color:'#bbc3e0', weight:650_000_000_000_000_000n, seconds:2.6,  glyph:'✧', names:['微光尘','碎岩','静默冰核'],           score:'尘光',       cut:0, chapters:['信号捕获'], times:[0]},
  {name:'辉石', rank:'UNCOMMON',     cn:'少见', color:'#77b7ff', weight:240_000_000_000_000_000n, seconds:3.2,  glyph:'◇', names:['磁晶','蓝潮石','共振晶'],               score:'蓝潮',       cut:0, chapters:['信号捕获','光谱解析'], times:[0,1.5]},
  {name:'极光', rank:'RARE',         cn:'稀有', color:'#68f4d2', weight:80_000_000_000_000_000n,  seconds:5.5,  glyph:'❋', names:['极光带','离子羽','光帆'],                 score:'极光之帆',   cut:1, chapters:['信号捕获','光谱解析'], times:[0,2.6]},
  {name:'星云', rank:'EPIC',         cn:'史诗', color:'#c597ff', weight:25_000_000_000_000_000n,  seconds:8,    glyph:'✺', names:['潮汐云','紫雾核','脉冲花'],                score:'猎户座来信', cut:1, chapters:['信号捕获','光谱解析','波形锁定'], times:[0,3,5.6]},
  {name:'恒星', rank:'LEGENDARY',    cn:'传说', color:'#ffc66f', weight:4_500_000_000_000_000n,   seconds:14,   glyph:'☉', names:['金冕','双日','焰心'],                     score:'日冕序曲',   cut:2, chapters:['信号捕获','引力聚焦','波形锁定'], times:[0,4.5,9]},
  {name:'奇点', rank:'MYTHIC',       cn:'神话', color:'#ff819c', weight:499_989_989_989_999n,     seconds:20,   glyph:'◉', names:['无光眼','坍缩门','逆轨环'],                score:'Rynos Theme',       cut:2, chapters:['临界静默','引力聚焦','星门碎裂','星河重生'], times:[0,4.8,10,15.2]},
  {name:'星渊', rank:'TRANSCENDENT', cn:'隐藏', color:'#e9daff', weight:10_000_000_000n,          seconds:30,   glyph:'✷', names:[], score:'Interloper', cut:3, chapters:['临界静默','引力聚焦','星门碎裂','穿越视界','星河重生'], times:[0,2.4,7,11.8,18.6]},
  {name:'永夜', rank:'ETERNAL',      cn:'永夜', color:'#9fb8ff', weight:10_000_000n,              seconds:38,   glyph:'❂', names:[], score:'Minima', cut:4, chapters:['临界静默','引力聚焦','星门碎裂','穿越视界','星河重生','永夜降临'], times:[0,2.8,8.4,14,22,30]},
  {name:'寂灭', rank:'ABYSSAL',      cn:'寂灭', color:'#ff739f', weight:10_000n,                  seconds:48,   glyph:'◍', names:[], score:'Hero Down', cut:4, chapters:['临界静默','引力聚焦','星门碎裂','穿越视界','星河重生','永夜降临','寂灭回声'], times:[0,3.2,9.6,16,25.2,34,41]},
  {name:'终焉', rank:'OMEGA',        cn:'终焉', color:'#fff0c4', weight:1n,                        seconds:60,   glyph:'✶', names:[], score:'Final Battle of the Dark Wizards', cut:5, chapters:['临界静默','引力聚焦','星门碎裂','穿越视界','星河重生','永夜降临','寂灭回声','终焉之环'], times:[0,3.6,10.4,17.5,26.5,34.5,42,49]}
];
/* 变异：与档位独立判定，再把该卡的概率分母乘以对应倍数。 */
const MUTATIONS = [
  {name:'',     rank:'',           color:'#ffffff', weight:61900, den:1n},
  {name:'棱镜', rank:'PRISM',      color:'#8ff3ff', weight:25000, den:4n},
  {name:'虚空', rank:'VOID',       color:'#7a5cff', weight:10000, den:10n},
  {name:'双生', rank:'TWIN',       color:'#7dffb0', weight:2500,  den:40n},
  {name:'虹彩', rank:'IRIDESCENT', color:'#ff9be0', weight:500,   den:200n},
  {name:'神铸', rank:'DIVINE',     color:'#ffe27a', weight:100,   den:1000n}
];
const MUT_TOTAL = 100000;
const MUT_DEN = MUTATIONS.map(m => m.den);
/* 星尘：每抽按档位获得，首次发现 ×3，变异、热度、愿望单再加成。 */
const DUST_BY_TIER = [2, 5, 14, 40, 140, 520, 2600, 14000, 90000, 600000];
const MUT_DUST = [1, 2, 3, 5, 9, 16];
const MILESTONES = [[10, 300], [50, 1200], [100, 3000], [250, 9000], [500, 22000],
  [1000, 60000], [2500, 180000], [5000, 500000], [10000, 1500000]];
/* 祝福：星尘升级，永久改变概率与收益。 */
const BLESSINGS = [
  {id:'luck', name:'幸运底座', desc:'随机运气的下限提高', per:'每级下限 +4', base:60},
  {id:'tide', name:'星潮感召', desc:'星潮降临的概率提高', per:'每级 +1%', base:80},
  {id:'rare', name:'稀有共鸣', desc:'史诗及以上档位权重提高', per:'每级 +6%', base:120},
  {id:'dust', name:'星尘富集', desc:'每抽获得的星尘提高', per:'每级 +25%', base:50}
];
const BLESS_MAX = 5;
function blessCost(b, lv) { return Math.round(b.base * 2.2 ** lv); }
const BLESS = {luck:0, tide:0, rare:0, dust:0};
function luckFloor() { return 1 + 4 * BLESS.luck; }
function tideChance() { return 6 + BLESS.tide; }
function dustMult() { return 1 + .25 * BLESS.dust; }
function heatMult() { return 1 + state.heat / 50; }

/* ---------- 无偏随机 ---------- */
const word = new Uint32Array(1);
function randomInt(max) {
  const limit = 2 ** 32 - (2 ** 32 % max);
  do { crypto.getRandomValues(word); } while (word[0] >= limit);
  return word[0] % max;
}
/* 从 [0,max) 取无偏 BigInt：拒绝采样，max 可达 10^18 以上。 */
function randomBig(max) {
  const bytes = Math.ceil(max.toString(2).length / 8);
  const buf = new Uint8Array(bytes + 1);
  const ceiling = 1n << BigInt((bytes + 1) * 8);
  const limit = ceiling - ceiling % max;
  let v;
  do {
    crypto.getRandomValues(buf);
    v = 0n;
    for (const b of buf) v = (v << 8n) | BigInt(b);
  } while (v >= limit);
  return v % max;
}
function rollLuck() { const f = luckFloor(); return f + randomInt(50 - f + 1); }
function rollMutation() {
  let t = randomInt(MUT_TOTAL);
  for (let i = 0; i < MUTATIONS.length; i++) { t -= MUTATIONS[i].weight; if (t < 0) return i; }
  return 0;
}

/* ---------- 概率池 ---------- */
/* 三种修正叠加：概率保护、幸运率池、星潮。
   倍率 K 作用在非普通档总占比 s 上：s' = s*K/(1+(K-1)*s)，全程整数运算。
   旧版直接把非普通档乘 3 再硬截到 90%，导致星潮期间幸运加成被完全吞掉；
   饱和叠加后普通档永远有余量，且每一层加成始终有效。 */
function poolWeights(protect, doubled, tide) {
  const w = tiers.map(t => t.weight);
  /* 祝福「稀有共鸣」：史诗及以上权重按百分比放大 */
  if (BLESS.rare) {
    const k = BigInt(100 + 6 * BLESS.rare);
    for (let i = 3; i < w.length; i++) w[i] = w[i] * k / 100n;
  }
  if (protect) w[3] += SHIFT; /* 概率保护：普通档让出 13 in 200 给史诗档 */
  let n = 0n;
  for (let i = 1; i < w.length; i++) n += w[i];
  let K = 1n;
  if (doubled) K *= 2n;
  if (tide) K *= TIDE_MULT;
  const np = SCALE * n * K / (SCALE + (K - 1n) * n);
  const out = [SCALE - np];
  let used = 0n;
  for (let i = 1; i < w.length; i++) { const x = np * w[i] / n; out.push(x); used += x; }
  out[1] += np - used; /* 整除余数补给占比最大的辉石，保证总量精确为 SCALE */
  return out;
}
function effectiveNumDen(i, protect, luckValue, tide) {
  const a = poolWeights(protect, false, tide)[i], b = poolWeights(protect, true, tide)[i];
  return [a * BigInt(100 - luckValue) + b * BigInt(luckValue), 100n * SCALE];
}
function makeCard(tier, variant, mut = 0) {
  const depth = tier >= 6 ? BigInt(variant) : 0n;
  const base = tier >= 6 ? `${tiers[tier].name} · 第 ${depth} 层` : tiers[tier].names[variant];
  return {tier, depth, mut, variant: tier >= 6 ? 0 : variant, id:`${tier}:${variant}:${mut}`,
    title: mut ? `${MUTATIONS[mut].name}·${base}` : base, base};
}
function drawCard(streak, luckValue, tide) {
  const doubled = luckValue > 0 && randomInt(100) < luckValue;
  const w = poolWeights(streak >= 9, doubled, tide);
  let ticket = randomBig(SCALE);
  for (let i = 0; i < w.length; i++) {
    ticket -= w[i];
    if (ticket < 0n) {
      const mut = rollMutation();
      if (i < 6) return makeCard(i, randomInt(tiers[i].names.length), mut);
      let depth = 1n;
      while (randomInt(2) === 1) depth++;
      return makeCard(i, depth, mut);
    }
  }
  throw new RangeError('无效抽卡票号');
}
function nextStreak(streak, card) { return card.tier >= 3 ? 0 : Math.min(9, streak + 1); }

/* 概率统一显示为整数「1 in N」：把真实概率四舍五入成最接近的整数分母，全程不出现小数点。
   传 card 时再乘上该卡名下的变体数、深层层数与变异倍数。
   分母超过 24 位时改用 10 的整数次幂，避免超长数字撑破界面；层数位移设上限，防止极端输入撑爆内存。 */
const MAX_SHIFT = 4096n;
function oddsParts(num, den, card) {
  const tier = card ? card.tier : 0;
  const depth = card?.depth || 0n;
  const shift = depth > MAX_SHIFT ? MAX_SHIFT : depth;
  const variants = card && tier < 6 ? BigInt(tiers[tier].names.length) : 1n;
  const mutDen = card ? MUT_DEN[card.mut] : 1n;
  const n = (typeof num === 'bigint' ? num : BigInt(Math.max(1, Math.round(num)))) || 1n;
  const d = (typeof den === 'bigint' ? den : BigInt(den)) * variants * (1n << shift) * mutDen;
  const per = (d + n / 2n) / n;
  const digits = per.toString().length;
  const phrase = digits > 24 ? `1 in 10^${digits - 1}` : `1 in ${per.toLocaleString('en-US')}`;
  const share = Number(n) / Number(d);
  return {phrase, line:phrase, share, n, d, per};
}
function tierOdds(i, card, protect = false, luckValue = 0, tide = false) {
  if (protect || luckValue || tide) {
    const [n, d] = effectiveNumDen(i, protect, luckValue, tide);
    return oddsParts(n, d, card);
  }
  return oddsParts(tiers[i].weight, SCALE, card);
}

/* ---------- 存档 ---------- */
const SAVE = 'astral-vault/v4';
const CARD_ID = /^(?:[0-5]:[0-2]|[6-9]:[1-9]\d*)(?::[0-5])?$/;
function natural(v, d = 0) { return Number.isSafeInteger(v) && v >= 0 ? v : d; }
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE) || '{}');
    const counts = Object.fromEntries(Object.entries(s.counts || {}).filter(([id, n]) =>
      CARD_ID.test(id) && natural(n)));
    const ach = {};
    for (const [id, v] of Object.entries(s.ach || {})) if (v === true && typeof id === 'string') ach[id] = true;
    return {
      counts, ach, total:natural(s.total),
      streak:Math.min(9, natural(s.streak)),
      echo:[0,3,6,9].includes(natural(s.echo)) ? natural(s.echo) : 0,
      luckProgress:Math.min(9, natural(s.luckProgress)),
      luckBase:Number.isInteger(s.luckBase) && s.luckBase >= 1 && s.luckBase <= 50 ? s.luckBase : rollLuck(),
      luckReady:Boolean(s.luckReady),
      reduced:typeof s.reduced === 'boolean' ? s.reduced : matchMedia('(prefers-reduced-motion: reduce)').matches,
      equipped:typeof s.equipped === 'string' && CARD_ID.test(s.equipped) ? s.equipped : null,
      filter:Number.isInteger(s.filter) && s.filter >= -1 && s.filter <= 9 ? s.filter : -1,
      lab:Boolean(s.lab), cheat:Boolean(s.cheat),
      auto:Boolean(s.auto),
      autoTarget:Number.isInteger(s.autoTarget) && s.autoTarget >= -1 && s.autoTarget <= 9 ? s.autoTarget : 2,
      autoSpeed:Number.isInteger(s.autoSpeed) && s.autoSpeed >= 0 && s.autoSpeed <= 2 ? s.autoSpeed : 0,
      autoRolls:natural(s.autoRolls),
      tide:Math.min(5, natural(s.tide)),
      tides:natural(s.tides),
      dust:natural(s.dust),
      pity:Boolean(s.pity),
      heat:Math.min(100, natural(s.heat)),
      milestone:Math.min(MILESTONES.length, natural(s.milestone)),
      wish:Number.isInteger(s.wish) && s.wish >= -1 && s.wish <= 9 ? s.wish : -1,
      bless:Object.fromEntries(BLESSINGS.map(b => [b.id, Math.min(BLESS_MAX, natural(s.bless?.[b.id]))])),
      history:Array.isArray(s.history)
        ? s.history.filter(h => h && CARD_ID.test(h.id) && typeof h.odds === 'string').slice(0, 40)
        : [],
      /* 扩展系统状态：全部做防御性读取，旧存档缺字段时回落默认值 */
      depthBoost:natural(s.depthBoost, 0),
      shards:natural(s.shards),
      refine:Object.fromEntries(Object.entries(s.refine||{}).filter(([id,n])=>CARD_ID.test(id)&&n>=0&&n<=5).map(([id,n])=>[id,Math.floor(n)])),
      cutMode:Number.isInteger(s.cutMode)&&s.cutMode>=0&&s.cutMode<=2?s.cutMode:0,
      seenMusic:Array.isArray(s.seenMusic)?s.seenMusic.filter(x=>Number.isInteger(x)&&x>=0&&x<music.length):[],
      heardTitles:Array.isArray(s.heardTitles)?s.heardTitles.filter(x=>typeof x==='string').slice(0,60):[],
      dailyDate:typeof s.dailyDate==='string'?s.dailyDate:'',
      dailyCount:natural(s.dailyCount),
      dailyBest:typeof s.dailyBest==='string'&&CARD_ID.test(s.dailyBest)?s.dailyBest:'',
      records:(s.records&&typeof s.records==='object')?{
        firstMythic:natural(s.records.firstMythic),
        deepest:Math.min(999,natural(s.records.deepest)),
        bestStreak:Math.min(9,natural(s.records.bestStreak)),
        fastestOmega:natural(s.records.fastestOmega),
        echoMax:[0,3,6,9].includes(natural(s.records.echoMax))?natural(s.records.echoMax):0
      }:{firstMythic:0,deepest:0,bestStreak:0,fastestOmega:0,echoMax:0},
      mixPrefs:(s.mixPrefs&&typeof s.mixPrefs==='object')?{
        bed:typeof s.mixPrefs.bed==='number'?Math.max(0,Math.min(1,s.mixPrefs.bed)):.55,
        intensity:typeof s.mixPrefs.intensity==='number'?Math.max(.3,Math.min(1.5,s.mixPrefs.intensity)):1,
        density:typeof s.mixPrefs.density==='number'?Math.max(.3,Math.min(1.5,s.mixPrefs.density)):1
      }:{bed:.55,intensity:1,density:1},
      seedOffset:natural(s.seedOffset),
      batchLeft:Math.min(10, natural(s.batchLeft)),
      batchEpic:Boolean(s.batchEpic)
    };
  } catch {
    return {counts:{}, ach:{}, total:0, streak:0, echo:0, luckProgress:0, luckBase:rollLuck(), luckReady:false,
      reduced:matchMedia('(prefers-reduced-motion: reduce)').matches, equipped:null, filter:-1, lab:false, cheat:false,
      auto:false, autoTarget:2, autoSpeed:0, autoRolls:0, tide:0, tides:0,
      dust:0, pity:false, heat:0, milestone:0, wish:-1, bless:{luck:0, tide:0, rare:0, dust:0}, history:[],
      depthBoost:0, shards:0, refine:{}, cutMode:0, seenMusic:[], heardTitles:[], dailyDate:'', dailyCount:0, dailyBest:'',
      records:{firstMythic:0,deepest:0,bestStreak:0,fastestOmega:0,echoMax:0},
      mixPrefs:{bed:.55,intensity:1,density:1}, seedOffset:0, batchLeft:0, batchEpic:false};
  }
}
const state = load();
function applyBlessings() { for (const b of BLESSINGS) BLESS[b.id] = state.bless[b.id] || 0; }
applyBlessings();
/* 祝福「幸运底座」会抬高运气下限：存档里的旧运气值必须跟着抬到下限之上 */
function clampLuck() { state.luckBase = Math.max(state.luckBase, luckFloor()); }
clampLuck();
function save() {
  try { localStorage.setItem(SAVE, JSON.stringify(state)); }
  catch { $('live').textContent = '浏览器存储不可用，本次结果仅在当前页面保留'; }
}
function parseCard(id) {
  const [t, v, m] = id.split(':');
  return makeCard(Number(t), Number(t) >= 6 ? BigInt(v) : Number(v), Number(m || 0));
}

/* ---------- DOM ---------- */
const stage=$('stage'), sky=$('sky'), plateRank=$('plate-rank'), plateName=$('plate-name'),
  plateOdds=$('plate-odds'), cutscene=$('cutscene'), cutFog=$('cut-fog'), cutStar=$('cut-star'),
  cutSymbol=$('cut-symbol'), cutRank=$('cut-rank'), cutName=$('cut-name'), cutOdds=$('cut-odds'),
  cutMult=$('cut-mult'), cutMut=$('cut-mut'), cutTrack=$('cut-track'), cutPhase=$('cut-phase'),
  announce=$('announce'), announceText=$('announce-text'), beam=$('beam'), flash=$('flash'),
  ritual=$('ritual'), ritualHalo=$('ritual-halo'), ritualStar=$('ritual-star'),
  ritualSymbol=$('ritual-symbol'), ritualFlash=$('ritual-flash'),
  credit=$('credit'), btnSkip=$('btn-skip'), btnRoll=$('btn-roll'), filters=$('filters'),
  collection=$('collection'), presets=$('presets'), oddsTable=$('odds-table'),
  lab=$('lab'), labToggle=$('lab-toggle'), tideBar=$('tide'), tideText=$('tide-text');

/* ---------- 提示 ---------- */
let toastTimer = 0;
const toastQueue = [];
function drainToast() {
  if (toastTimer) return;
  const text = toastQueue.shift();
  if (!text) return;
  const el = $('toast');
  el.textContent = text; el.hidden = false;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  $('live').textContent = text;
  toastTimer = setTimeout(() => {
    toastTimer = 0;
    if (toastQueue.length) drainToast(); else el.hidden = true;
  }, toastQueue.length ? 1800 : 3400);
}
/* 同一抽可能同时触发成就、愿望、里程碑；排队显示，避免最后一条把前面的提示吃掉。 */
function toast(text) { toastQueue.push(text); if (toastQueue.length > 8) toastQueue.shift(); drainToast(); }

/* ---------- 渲染 ---------- */
function setStagePhoto(tier) {
  const p = photos[Math.max(0, tier)];
  sky.src = photoFile(p);
  credit.replaceChildren(photoSource(p), ' · ', makeSource('CC BY 4.0', attributionLicense));
}
function auraOf(card) {
  const t = tiers[card.tier];
  return {tier:card.tier, variant:card.depth ? Number(card.depth % 13n) : card.variant, mut:card.mut,
    /* 之前漏传 depth，着色器里的深层螺旋臂 u_depth 永远是 0；视觉层封顶 64 防止极端层数转飞。 */
    depth:card.depth ? Math.min(64, Number(card.depth)) : 0,
    glyph:t.glyph, color:t.color};
}
function equip(card) {
  state.equipped = card.id; save();
  const t = tiers[card.tier];
  stage.style.setProperty('--aura', t.color);
  AV.engine.setAura(auraOf(card));
  AV.engine.burst(card.tier);
  AV.audio.ui('equip');
  setStagePhoto(card.tier);
  plateRank.textContent = card.mut ? `${t.rank} · ${MUTATIONS[card.mut].rank}` : t.rank;
  plateName.textContent = card.title;
  plateOdds.textContent = `基础 ${tierOdds(card.tier, card).phrase} · 已装备`;
  renderCollection();
}
function renderHUD() {
  /* 运气值每抽都生效：它本身就是本抽进入幸运率池的百分比 */
  const luck = state.luckReady ? state.luckBase * 2 : state.luckBase;
  $('hud-luck').textContent = state.luckReady ? `${luck} ×2` : `${luck}`;
  $('hud-luck-note').textContent = state.luckReady ? `下一抽 ${luck}% · 已翻倍` : `下一抽 ${luck}% 进入幸运率池`;
  const prog = state.luckReady ? 10 : state.luckProgress;
  $('hud-progress').textContent = `${prog} / 10`;
  $('bar-luck').style.width = `${prog * 10}%`;
  $('hud-pity').textContent = `${state.streak} / 9`;
  $('hud-pity').title = state.echo > 0 ? `微光回响：已攒 ${state.echo} 次 · 满 3/6/9 抽送星尘，下一档 ${state.echo < 3 ? 3 : state.echo < 6 ? 6 : 9}` : '连续低档攒回响，3/6/9 抽送星尘';
  $('bar-pity').style.width = `${state.streak / 9 * 100}%`;
  $('hud-tide').textContent = state.tide > 0 ? `×3 · 剩 ${state.tide} 抽` : '未降临';
  $('bar-tide').style.width = state.tide > 0 ? `${state.tide / 5 * 100}%` : '0%';
  $('hud-heat').textContent = `${Math.round(heatMult() * 100)}%`;
  $('bar-heat').style.width = `${state.heat}%`;
  $('hud-dust').textContent = state.dust.toLocaleString('en-US');
  $('stat-rolls').textContent = state.total.toLocaleString('zh-CN');
  $('stat-found').textContent = Object.keys(state.counts).length.toLocaleString('zh-CN');
}
function renderOddsTable() {
  const protect = state.streak >= 9, luck = state.luckReady ? state.luckBase * 2 : state.luckBase, tide = state.tide > 0;
  oddsTable.replaceChildren(...tiers.map((t, i) => {
    const o = tierOdds(i, null, protect, luck, tide);
    const row = document.createElement('div'); row.className = 'odd-row';
    row.style.setProperty('--tier', t.color);
    const dot = document.createElement('span'); dot.className = 'dot';
    const txt = document.createElement('div');
    const b = document.createElement('b'); b.textContent = `${t.name} · ${t.cn}`;
    const sm = document.createElement('small'); sm.textContent = i >= 6 ? `整档 ${o.phrase}` : o.phrase;
    txt.append(b, sm);
    const bar = document.createElement('span'); bar.className = 'share';
    const fill = document.createElement('i'); fill.style.width = `${Math.max(1.2, Math.min(100, o.share * 100))}%`;
    bar.append(fill); bar.title = o.phrase;
    row.append(dot, txt, bar); return row;
  }));
}
function tile(card) {
  const t = tiers[card.tier], count = state.counts[card.id] || 0, found = count > 0;
  const el = document.createElement('div');
  el.className = 'tile' + (found ? '' : ' locked') + (state.equipped === card.id ? ' equipped' : '');
  el.style.setProperty('--tier', t.color);
  if (state.equipped === card.id) {
    const f = document.createElement('span'); f.className = 'equip-flag'; f.textContent = '已装备'; el.append(f);
  }
  if (found && card.mut) {
    const m = document.createElement('span'); m.className = 'mut-flag';
    m.style.setProperty('--mut', MUTATIONS[card.mut].color);
    m.textContent = MUTATIONS[card.mut].name; el.append(m);
  }
  if (found) {
    const img = document.createElement('img'); img.src = photoFile(photos[card.tier]);
    img.alt = photos[card.tier][1]; img.loading = 'lazy'; el.append(img);
  } else {
    const g = document.createElement('div'); g.className = 'glyph'; g.textContent = t.glyph; el.append(g);
  }
  const name = document.createElement('b'); name.textContent = found ? card.title : '未发现'; el.append(name);
  const odds = document.createElement('div'); odds.className = 'odds';
  odds.textContent = tierOdds(card.tier, card).phrase; el.append(odds);
  const cnt = document.createElement('div'); cnt.className = 'count';
  cnt.textContent = found ? `拥有 ×${count}` : '—'; el.append(cnt);
  if (found) {
    const acts = document.createElement('div'); acts.className = 'tile-actions';
    const eq = document.createElement('button'); eq.type = 'button'; eq.textContent = '装备';
    eq.addEventListener('click', () => equip(card));
    const re = document.createElement('button'); re.type = 'button'; re.textContent = '重播';
    re.addEventListener('click', () => preview(card));
    acts.append(eq, re); el.append(acts);
  }
  return el;
}
function collectionEntries() {
  const base = [];
  for (let i = 0; i < 6; i++) tiers[i].names.forEach((_, v) => base.push(makeCard(i, v, 0)));
  const owned = Object.keys(state.counts).map(parseCard).filter(c => c.mut > 0 || c.tier >= 6);
  if (!owned.some(c => c.tier === 6)) owned.push(makeCard(6, 1n, 0));
  owned.sort((a, b) => a.tier - b.tier || (a.depth < b.depth ? -1 : a.depth > b.depth ? 1 : 0)
    || a.variant - b.variant || a.mut - b.mut);
  return [...base, ...owned];
}
function renderCollection() {
  const entries = collectionEntries().filter(c => state.filter === -1 || c.tier === state.filter);
  const st = computeStats();
  $('archive-note').textContent = `已发现 ${Object.keys(state.counts).length} 种 · 常规 ${st.regularFound}/18 · 变异 ${st.mutOwned} 种 · 深层 ${st.deepOwned} 层`;
  collection.replaceChildren(...entries.map(tile));
}
function renderRecent(card, odds) {
  const t = tiers[card.tier];
  $('recent-note').textContent = `本次概率 · ${odds.phrase}`;
  const el = document.createElement('div');
  el.className = 'tile';
  /* 先写 cssText 再设自定义属性：cssText 会整体覆盖内联样式，顺序反了会丢掉 --tier */
  el.style.cssText = `display:flex;flex-direction:row;align-items:center;gap:14px;min-height:96px;max-width:460px`;
  el.style.setProperty('--tier', t.color);
  const img = document.createElement('img'); img.src = photoFile(photos[card.tier]);
  img.alt = photos[card.tier][1]; img.style.cssText = 'width:88px;height:88px;flex:none'; el.append(img);
  const info = document.createElement('div'); info.style.cssText = 'display:flex;flex-direction:column;gap:4px;min-width:0';
  const rank = document.createElement('div'); rank.className = 'odds';
  rank.textContent = card.mut ? `${t.rank} · ${t.cn} · ${MUTATIONS[card.mut].rank}` : `${t.rank} · ${t.cn}`;
  const name = document.createElement('b'); name.textContent = card.title;
  const od = document.createElement('div'); od.className = 'odds'; od.textContent = odds.line;
  info.append(rank, name, od); el.append(info);
  const re = document.createElement('button'); re.type = 'button'; re.textContent = '重播';
  re.style.cssText = 'margin-left:auto;flex:none;min-height:34px;font-size:11px';
  re.addEventListener('click', () => preview(card)); el.append(re);
  $('recent-card').replaceChildren(el);
}
function renderFilters() {
  filters.replaceChildren(...['全部', ...tiers.map(t => t.name)].map((name, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = name;
    b.setAttribute('aria-pressed', String(i - 1 === state.filter));
    b.addEventListener('click', () => { state.filter = i - 1; save(); renderFilters(); renderCollection(); });
    return b;
  }));
}
function renderPresets() {
  presets.replaceChildren(...tiers.map((t, i) => {
    const b = document.createElement('button'); b.type = 'button';
    /* 5 档以上已换成授权真实曲目，不能再显示旧合成乐句名 */
    b.textContent = `${t.name} · ${t.score}`;
    b.style.setProperty('--tier', t.color);
    b.addEventListener('click', () => preview(makeCard(i, i >= 6 ? 1n : 0, Number($('lab-mut').value))));
    return b;
  }));
}
/* 演出室默认隐藏：需通过彩蛋解锁。 */
function applyLab() {
  lab.hidden = !state.lab;
  labToggle.textContent = state.lab ? '收起观测台' : '观测台';
  labToggle.setAttribute('aria-pressed', String(state.lab));
}
function busy(v) {
  btnRoll.disabled = v; btnSkip.hidden = !v;
  for (const b of presets.querySelectorAll('button')) b.disabled = v;
  $('btn-preview-hidden').disabled = v;
  $('btn-tide').disabled = v;
}
function applyReduced() {
  document.documentElement.classList.toggle('reduced', state.reduced);
  $('btn-motion').setAttribute('aria-pressed', String(state.reduced));
  $('btn-motion').textContent = state.reduced ? '已减少动态' : '减少动态';
  AV.engine.setReduced(state.reduced);
}
function renderAuto() {  const b = $('btn-auto');
  b.textContent = state.auto ? '自动观测：开' : '自动观测：关';
  b.setAttribute('aria-pressed', String(state.auto));
  $('auto-target').value = String(state.autoTarget);
  $('auto-speed').value = String(state.autoSpeed);
  const goal = state.autoTarget < 0 ? '任意档位' : `${tiers[state.autoTarget].name}及以上`;
  $('auto-note').textContent = state.auto ? `目标 ${goal} · 已自动 ${state.autoRolls} 抽` : `已自动 ${state.autoRolls} 抽`;
}

/* ---------- 星尘、祝福、愿望单、记录 ---------- */
/* 热度每 1.5 秒回落一次：只改文字，避免重建祝福按钮导致点击丢失 */
function updateDustNote() {
  $('dust-note').textContent = `星尘 ${state.dust.toLocaleString('en-US')} · 热度 ${Math.round(heatMult() * 100)}%`;
}
function renderBless() {
  updateDustNote();
  $('bless').replaceChildren(...BLESSINGS.map(b => {
    const lv = state.bless[b.id] || 0, maxed = lv >= BLESS_MAX, cost = blessCost(b, lv);
    const card = document.createElement('div'); card.className = 'bless-card';
    const name = document.createElement('b'); name.textContent = `${b.name} · Lv ${lv}`;
    const desc = document.createElement('small'); desc.textContent = `${b.desc} · ${b.per}`;
    const bar = document.createElement('div'); bar.className = 'lv';
    for (let i = 0; i < BLESS_MAX; i++) { const seg = document.createElement('i'); if (i < lv) seg.className = 'on'; bar.append(seg); }
    const btn = document.createElement('button'); btn.type = 'button';
    btn.textContent = maxed ? '已满级' : `升级 · ${cost.toLocaleString('en-US')} 星尘`;
    btn.disabled = maxed || state.dust < cost;
    btn.addEventListener('click', () => buyBless(b));
    card.append(name, desc, bar, btn); return card;
  }));
  const wish = $('wish');
  wish.value = String(state.wish);
  $('wish-note').textContent = state.wish < 0
    ? '未设置：命中任意档位都不触发额外奖励'
    : `抽到「${tiers[state.wish].name}」及以上时，星尘收益 ×2 并触发专属提示`;
}
function buyBless(b) {
  const lv = state.bless[b.id] || 0;
  if (lv >= BLESS_MAX) return;
  const cost = blessCost(b, lv);
  if (state.dust < cost) { AV.audio.ui('deny'); toast('星尘不足'); return; }
  state.dust -= cost; state.bless[b.id] = lv + 1;
  applyBlessings(); clampLuck(); save();
  AV.audio.bless(); toast(`祝福升级 · ${b.name} Lv ${lv + 1}`);
  renderBless(); renderHUD(); renderOddsTable();
}
function renderHistory() {
  const list = state.history;
  $('history-note').textContent = list.length ? `最近 ${list.length} 次观测` : '尚无记录';
  if (!list.length) {
    const empty = document.createElement('div'); empty.className = 'hist-empty'; empty.textContent = '每一次观测都会记录在这里';
    $('history').replaceChildren(empty); return;
  }
  $('history').replaceChildren(...list.map(h => {
    const c = parseCard(h.id), t = tiers[c.tier];
    const row = document.createElement('div'); row.className = 'hist-row';
    row.style.setProperty('--tier', t.color);
    const dot = document.createElement('span'); dot.className = 'dot';
    const name = document.createElement('b'); name.textContent = c.title;
    const dust = document.createElement('span'); dust.className = 'dust'; dust.textContent = `+${h.dust || 0}`;
    const odds = document.createElement('span'); odds.className = 'odds'; odds.textContent = h.odds;
    row.append(dot, name, dust, odds); return row;
  }));
}
function pushHistory(card, odds, dust) {
  state.history.unshift({id:card.id, odds:odds.phrase, dust});
  if (state.history.length > 40) state.history.length = 40;
}

/* ---------- 统计与成就 ---------- */
function computeStats() {
  const tierCount = tiers.map(() => 0), mutCount = MUTATIONS.map(() => 0);
  const regular = new Set(), mutKinds = new Set();
  let best = null, deepOwned = 0;
  for (const [id, n] of Object.entries(state.counts)) {
    const c = parseCard(id);
    tierCount[c.tier] += n; mutCount[c.mut] += n;
    if (c.tier < 6) regular.add(`${c.tier}:${c.variant}`);
    if (c.mut) mutKinds.add(c.mut);
    if (c.tier >= 6) deepOwned++;
    if (!best || c.tier > best.tier || (c.tier === best.tier && c.depth > best.depth)
      || (c.tier === best.tier && c.depth === best.depth && c.mut > best.mut)) best = c;
  }
  return {tierCount, mutCount, best, regularFound:regular.size, mutOwned:mutKinds.size, deepOwned};
}
const ACHIEVEMENTS = [
  {id:'first',  name:'初次观测',   desc:'完成第一次抽取',         test:s => s.total >= 1},
  {id:'r100',   name:'百次观测',   desc:'累计 100 抽',            test:s => s.total >= 100},
  {id:'r1000',  name:'千夜观测',   desc:'累计 1000 抽',           test:s => s.total >= 1000},
  {id:'t2',     name:'稀有来客',   desc:'抽到极光或更高',         test:(s, st) => st.tierCount.slice(2).some(n => n > 0)},
  {id:'t3',     name:'史诗时刻',   desc:'抽到星云或更高',         test:(s, st) => st.tierCount.slice(3).some(n => n > 0)},
  {id:'t4',     name:'传说降临',   desc:'抽到恒星或更高',         test:(s, st) => st.tierCount.slice(4).some(n => n > 0)},
  {id:'t5',     name:'神话现身',   desc:'抽到奇点或更高',         test:(s, st) => st.tierCount.slice(5).some(n => n > 0)},
  {id:'t6',     name:'星渊初见',   desc:'抽到星渊',               test:(s, st) => st.tierCount[6] > 0},
  {id:'t7',     name:'永夜守望',   desc:'抽到永夜',               test:(s, st) => st.tierCount[7] > 0},
  {id:'t8',     name:'寂灭回声',   desc:'抽到寂灭',               test:(s, st) => st.tierCount[8] > 0},
  {id:'t9',     name:'终焉之环',   desc:'抽到终焉',               test:(s, st) => st.tierCount[9] > 0},
  {id:'m1',     name:'棱镜之眼',   desc:'获得任意变异光环',       test:(s, st) => st.mutCount.slice(1).some(n => n > 0)},
  {id:'m4',     name:'虹彩收藏',   desc:'获得虹彩变异',           test:(s, st) => st.mutCount[4] > 0},
  {id:'m5',     name:'神铸加身',   desc:'获得神铸变异',           test:(s, st) => st.mutCount[5] > 0},
  {id:'full',   name:'常规全图鉴', desc:'集齐 18 张常规光环',     test:(s, st) => st.regularFound >= 18},
  {id:'deep5',  name:'深渊五层',   desc:'深层光环达到第 5 层',    test:s => Object.keys(s.counts).some(id => { const [t, v] = id.split(':'); return Number(t) >= 6 && BigInt(v) >= 5n; })},
  {id:'auto50', name:'自动观测者', desc:'自动观测累计 50 抽',     test:s => s.autoRolls >= 50},
  {id:'tide',   name:'星潮见证',   desc:'经历一次星潮',           test:s => s.tides > 0}
];
function statRow(label, color, count, total, note) {
  const row = document.createElement('div'); row.className = 'stat-row';
  row.style.setProperty('--tier', color);
  const name = document.createElement('span'); name.className = 'stat-name'; name.textContent = label;
  const bar = document.createElement('div'); bar.className = 'bar';
  const fill = document.createElement('i'); fill.style.width = `${Math.min(100, count / total * 100)}%`;
  bar.append(fill);
  const num = document.createElement('span'); num.className = 'stat-num';
  num.textContent = note ? `${count} · ${note}` : String(count);
  row.append(name, bar, num); return row;
}
function renderProgress() {
  const st = computeStats(), total = Math.max(1, state.total);
  $('stats-note').textContent = st.best
    ? `最稀有记录 · ${st.best.title} · ${tierOdds(st.best.tier, st.best).phrase}`
    : '尚无记录';
  const rows = tiers.map((t, i) => statRow(t.name, t.color, st.tierCount[i], total));
  for (let i = 1; i < MUTATIONS.length; i++) {
    rows.push(statRow(`${MUTATIONS[i].name}变异`, MUTATIONS[i].color, st.mutCount[i], total, `1 in ${MUT_DEN[i]}`));
  }
  $('stats').replaceChildren(...rows);
  const unlocked = ACHIEVEMENTS.filter(a => state.ach[a.id]).length;
  $('ach-note').textContent = `${unlocked} / ${ACHIEVEMENTS.length}`;
  $('ach').replaceChildren(...ACHIEVEMENTS.map(a => {
    const el = document.createElement('div'); el.className = 'badge' + (state.ach[a.id] ? ' on' : '');
    const b = document.createElement('b'); b.textContent = a.name;
    const sm = document.createElement('small'); sm.textContent = a.desc;
    el.append(b, sm); return el;
  }));
}
function checkAchievements() {
  const st = computeStats();
  const got = [];
  for (const a of ACHIEVEMENTS) {
    if (state.ach[a.id] || !a.test(state, st)) continue;
    state.ach[a.id] = true; got.push(a.name);
  }
  if (got.length) { save(); toast(`成就解锁 · ${got.join('、')}`); AV.audio.mutation(2); }
  renderProgress();
}

/* ---------- 星潮 ---------- */
function renderTide() {
  tideBar.hidden = state.tide <= 0;
  if (state.tide > 0) tideText.textContent = `星潮 ×3 · 非普通档大幅放大 · 剩余 ${state.tide} 抽`;
  stage.dataset.tide = state.tide > 0 ? '1' : '0';
}
function startTide() {
  state.tide = 5; state.tides += 1;
  renderTide(); renderHUD(); renderOddsTable();
  toast('星潮降临 · 非普通档大幅放大，持续 5 抽');
  AV.audio.tide(true);
  save();
  checkAchievements();
}
function endTide() {
  renderTide(); renderHUD(); renderOddsTable();
  toast('星潮退去');
  AV.audio.tide(false);
}

/* ---------- 演出 ---------- */
let active = null, frame = 0, autoTimer = 0, lastHover = null;
function hiddenPhase(t, tier) {
  const times = tiers[tier].times, base = tiers[tier].seconds;
  if (t >= base) return times.length;
  let p = 0; for (let i = 0; i < times.length; i++) if (t >= times[i]) p = i;
  return p;
}
function layerAt(t, tier) { return 2n + BigInt(Math.floor((t - tiers[tier].seconds) / 1.6)); }
/* 深层演出时长：层数封顶 999，防止被篡改的存档或极端输入算出天文时长 */
function duration(card) { return card.tier < 6 ? tiers[card.tier].seconds : tiers[card.tier].seconds + Math.min(Number(card.depth), 999) * 1.6; }
/* 自动观测速度：0 标准（完整演出）、1 快速（≤3.2 秒）、2 极速（约 0.34 秒） */
function runTime(card, mode) {
  if (mode === 2) return .34;
  if (mode === 1) return Math.min(duration(card), 3.2);
  return duration(card);
}
function scoreTime(tier, mode) {
  if (mode === 2) return 0;
  if (mode === 1) return 3;
  return AV.scoreSeconds?.[tier] || 30;
}
/* 档位对应的主题曲在 music[] 中的序号（音乐图鉴用）；下层档没有专属曲返回 -1 */
function tierMusicIndex(tier) { return tier >= 5 ? 4 + tier : -1; }
function showMut(mut) {
  const m = MUTATIONS[mut];
  cutMut.hidden = !mut;
  if (mut) { cutMut.textContent = `${m.rank} · ${m.name}变异`; cutMut.style.setProperty('--mut', m.color); }
}
/* 揭晓瞬间的冲击：闪白 + 分级震屏 */
function impact(tier) {
  if (state.reduced) return;
  flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go');
  if (tier < 3) return;
  stage.classList.remove('shake', 'shake-hard'); void stage.offsetWidth;
  stage.classList.add(tier >= 4 ? 'shake-hard' : 'shake');
}

/* 升格反转：先伪装成低档，再一阶一阶「翻倍」亮出真实稀有度。 */
function escLadder(tier) {
  if (tier < 2 || state.reduced) return [];
  const start = tier <= 4 ? 0 : tier - 3;
  const list = []; for (let i = start; i < tier; i++) list.push(i);
  return list;
}
function showEscalation(step, total) {
  const {card} = active;
  const shown = tiers[step];
  const mult = 2 ** (total - step);
  stage.style.setProperty('--aura', shown.color);
  cutFog.style.background = `radial-gradient(circle at 50% 50%, ${shown.color} 0%, transparent 62%)`;
  cutRank.textContent = `${shown.rank} · ${shown.cn}`;
  cutName.textContent = `信号升格中…`;
  cutOdds.textContent = '';
  showMut(0);
  cutscene.dataset.escalating = '1';
  cutMult.hidden = false; cutMult.textContent = `SIGNAL ×${mult.toLocaleString('en-US')}`;
  cutMult.classList.remove('pop'); void cutMult.offsetWidth; cutMult.classList.add('pop');
  cutSymbol.textContent = shown.glyph;
  cutSymbol.classList.remove('flash'); void cutSymbol.offsetWidth; cutSymbol.classList.add('flash');
  cutTrack.textContent = `信号不稳定 · 继续观测`;
  AV.engine.setAura({tier:step, variant:step, mut:0, glyph:shown.glyph, color:shown.color});
  AV.engine.burst(step); AV.audio.escalate(total - step - 1, card.tier);
  $('live').textContent = `信号升至 ${shown.rank}，继续放大…`;
}
function startCutscene() {
  const {card, odds, demo, mode} = active, t = tiers[card.tier];
  const ladder = active.ladder = escLadder(card.tier);
  active.escIndex = 0;
  stage.style.setProperty('--aura', t.color);
  stage.dataset.tier = String(card.tier);
  if (card.tier >= 4) stage.dataset.fever = '1'; else delete stage.dataset.fever;
  stage.dataset.phase = 'cut'; AV.engine.setPhase('cut');
  cutscene.hidden = false; cutscene.dataset.cut = String(t.cut);
  cutFog.style.background = `radial-gradient(circle at 50% 50%, ${t.color} 0%, transparent 62%)`;
  cutStar.style.display = ''; cutStar.style.fontSize = t.cut === 0 ? '58px' : '';
  cutSymbol.style.display = t.cut >= 1 ? '' : 'none';
  cutRank.textContent = `${t.rank} · ${t.cn}`;
  cutName.textContent = card.title;
  cutOdds.textContent = odds.phrase;
  cutMult.hidden = true; cutPhase.hidden = true; delete cutscene.dataset.escalating;
  cutscene.dataset.tier = String(card.tier);
  cutscene.dataset.mut = String(card.mut);
  showMut(card.mut);
  cutTrack.textContent = `${demo ? '基础概率' : '本次概率'} ${odds.phrase} · 主题曲 ${t.score}`;
  beam.hidden = t.cut < 2; announce.hidden = t.cut < 2;
  /* 高稀有度：升格走完后先走 Roblox 式仪式（静默黑屏→星→符号→白光爆发），再揭晓 */
  active.ritualPending = card.tier >= 6 && mode === 0 && !demo;
  if (ladder.length) showEscalation(ladder[0], ladder.length);
  else {
    if (t.cut >= 2) announceText.textContent = `[ 观测者 ] 发现了 [ ${card.title} ] · CHANCE OF ${odds.phrase}`;
    AV.engine.burst(card.tier); impact(card.tier);
    if (active.ritualPending) startRitual();
    else if (card.tier >= 5) AV.audio.enterEpic(card.tier, scoreTime(card.tier, mode));
  }
  AV.audio.reveal(card.tier, scoreTime(card.tier, mode), card.mut);
  if (card.tier >= 5) AV.audio.prepareEpic(card.tier);
}

/* === Roblox 式分级仪式 ===
   升格落定后：全场静音 → 黑屏 → 中心星旋转 → 专属符号脉冲两次 → 全屏白光 → 疯狂特效 → 揭晓。
   档位越高：星越大、仪式越长、符号脉冲越多、白光越猛。STAR/SYMBOL 用档位专属字形。 */
const RITUAL = {
  6:{dur:2.6, star:'✦', pulses:2, flash:1.0},
  7:{dur:3.1, star:'✧', pulses:2, flash:1.25},
  8:{dur:3.6, star:'✷', pulses:3, flash:1.5},
  9:{dur:4.3, star:'✶', pulses:4, flash:1.9}
};
function startRitual() {
  if (!active || active.ritual) return;
  const {card} = active, cfg = RITUAL[Math.min(9, Math.max(6, card.tier))];
  active.ritual = {t0:performance.now(), cfg, revealed:false, pulse:0, burst:false};
  stage.style.setProperty('--aura', tiers[card.tier].color);
  ritual.hidden = false; ritual.className = 'ritual enter';
  ritual.dataset.tier = String(card.tier);
  ritualStar.textContent = cfg.star;
  ritualSymbol.textContent = tiers[card.tier].glyph;
  ritualFlash.classList.remove('go');
  AV.audio.ritualSilence();          /* 所有声音消失 */
  AV.audio.prepareEpic(card.tier);   /* 静默期后台把主题曲解码好，白光瞬间零延迟砸下 */
  $('live').textContent = '信号临界…';
}
function updateRitual(now) {
  const r = active?.ritual; if (!r) return;
  const e = (now - r.t0) / 1000, cfg = r.cfg, cd = active.card;
  const {dur, pulses, flash} = cfg;
  /* 前半段：星旋转，符号按节奏脉冲（越稀有一次数越多） */
  const pulseAt = i => dur * .16 + i * (dur * .13);
  for (let i = r.pulse; i < pulses; i++) {
    if (e >= pulseAt(i)) {
      r.pulse = i + 1;
      ritualSymbol.classList.remove('pulse'); void ritualSymbol.offsetWidth;
      ritualSymbol.style.animationDuration = `${Math.max(.4,.82-i*.12)}s`;
      ritualSymbol.classList.add('pulse');
      AV.engine.burst(cd.tier - 2);
    }
  }
  /* 临界点：全屏白光 + 雷声爆发 + 疯狂特效，同时揭晓并砸下主题曲 */
  if (!r.burst && e >= dur) {
    r.burst = true;
    ritualFlash.style.animationDuration = `${flash}s`;
    ritualFlash.classList.remove('go'); void ritualFlash.offsetWidth; ritualFlash.classList.add('go');
    stage.classList.remove('ritual-shake'); void stage.offsetWidth;
    if (!state.reduced) stage.classList.add('ritual-shake');
    AV.audio.ritualBurst(cd.tier);
    /* 疯狂特效：多级爆发 + 闪电，越高档越密 */
    AV.engine.burst(cd.tier); AV.engine.burst(cd.tier);
    for (let i = 0; i < Math.min(6, cd.tier - 3); i++) AV.engine.burst(cd.tier);
    settleReveal();
  }
  /* 白光退去后移除仪式层，露出底下的揭晓画面 */
  if (r.burst && e >= dur + flash * .92) {
    ritual.classList.add('leaving');
    setTimeout(() => { ritual.hidden = true; ritual.className = 'ritual'; }, 520);
    AV.audio.ritualRestore();
    active.ritual = null;
    active.settled = true;
  }
}
function endRitual() {
  ritual.hidden = true; ritual.className = 'ritual';
  if (active) { active.ritual = null; active.ritualPending = false; }
  AV.audio.ritualRestore();
}
/* 完成全部升格后，切回真实光环并正式揭晓。 */
function settleReveal() {
  const {card, odds, demo} = active, t = tiers[card.tier];
  cutMult.hidden = true; delete cutscene.dataset.escalating;
  stage.style.setProperty('--aura', t.color);
  cutFog.style.background = `radial-gradient(circle at 50% 50%, ${t.color} 0%, transparent 62%)`;
  cutRank.textContent = `${t.rank} · ${t.cn}`;
  cutName.textContent = card.title;
  cutOdds.textContent = odds.phrase;
  showMut(card.mut);
  cutSymbol.textContent = t.glyph;
  cutSymbol.classList.remove('flash'); void cutSymbol.offsetWidth; cutSymbol.classList.add('flash');
  cutTrack.textContent = `${demo ? '基础概率' : '本次概率'} ${odds.phrase} · 主题曲 ${t.score}`;
  AV.engine.setAura(auraOf(card));
  AV.engine.burst(card.tier); impact(card.tier);
  /* 光环听觉身份 + 变异音色：闭眼也能判断稀有度与变异 */
  AV.audio.auraIdentity(card.tier);
  if (card.mut) AV.audio.mutationSting(card.mut);
  if (t.cut >= 2) announceText.textContent = `[ 观测者 ] 发现了 [ ${card.title} ] · CHANCE OF ${odds.phrase}`;
  $('live').textContent = `信号锁定：${t.rank} · ${card.title}`;
  /* 仪式档：主题曲由仪式白光瞬间接手；非仪式档升格走完即放 */
  if (card.tier >= 5 && !active.ritualPending) AV.audio.enterEpic(card.tier, scoreTime(card.tier, active.mode));
  if (card.tier >= 5 && active.ritual) AV.audio.enterEpic(card.tier, scoreTime(card.tier, active.mode));
}
function animate(now) {
  if (!active) return;
  if (now < active.started) {
    /* 蓄力：光环随踩拍延迟向中心汇聚 */
    if (active.delay > 0) AV.engine.setCharge(Math.min(1, 1 - (active.started - now) / (active.delay * 1000)));
    frame = requestAnimationFrame(animate); return;
  }
  const t = Math.max(0, (now - active.started) / 1000), card = active.card, tier = tiers[card.tier];
  btnRoll.style.setProperty('--roll-progress', Math.min(1, t / runTime(card, active.mode)).toFixed(3));
  if (!active.revealing) { active.revealing = true; AV.engine.setCharge(0); startCutscene(); }
  /* 升格反转：每阶停留 step 秒，"以为普通，其实越来越稀有"。
     用 floor 而非 1+floor：保证第一阶（伪装档）也能完整显示 step 秒，否则只有一阶时会被瞬间跳过。 */
  if (active.ladder?.length && !active.settled) {
    const step = active.mode === 2 ? .12 : active.mode === 1 ? .24 : .55;
    const want = Math.min(active.ladder.length, Math.floor(t / step));
    if (want !== active.escIndex) {
      active.escIndex = want;
      if (want < active.ladder.length) showEscalation(active.ladder[want], active.ladder.length);
      else { active.settled = true; if (active.ritualPending) startRitual(); else settleReveal(); }
    }
  }
  /* 仪式时间线：静默黑屏 → 星 → 符号脉冲 → 白光爆发 → 揭晓，期间冻结章节推进 */
  if (active.ritual) { updateRitual(now); frame = requestAnimationFrame(animate); return; }
  /* 全档位阶段曲线：每档都有自己的章节序列，数量 1→8 随稀有度递增 */
  if (tier.chapters?.length && !state.reduced && active.mode === 0) {
    const ph = hiddenPhase(t, card.tier), extra = t >= tier.seconds ? layerAt(t, card.tier) : 0n;
    if (ph !== active.phase || extra !== active.extra) {
      active.phase = ph; active.extra = extra;
      const deepest = ph >= tier.chapters.length;
      /* 深层回响保留终焉之环视觉（ch=7 封顶），不让加冕形态被清掉 */
      AV.engine.setChapter(deepest ? Math.min(7, tier.chapters.length - 1) : ph);   /* 阶段跃迁：光场形态随章节切换 */
      cutPhase.hidden = false;
      cutPhase.dataset.ch = String(ph);
      cutPhase.textContent = deepest
        ? `深层回响 · 第 ${extra} 层`
        : `阶段 ${ph + 1} / ${tier.chapters.length} · ${tier.chapters[ph]}`;
      cutPhase.classList.remove('pop'); void cutPhase.offsetWidth; cutPhase.classList.add('pop');
      cutTrack.textContent = deepest
        ? `深层回响 · ${extra} / ${card.depth} · 专属曲 ${tier.score}`
        : `${tier.chapters[ph]} · ${card.tier >= 5 ? `专属曲 ${tier.score}` : '主题曲 ' + tier.score}`;
      if (ph >= tier.chapters.length - 1 && !active.cueStarted) { active.cueStarted = true; AV.engine.burst(card.tier); }
      AV.audio.hiddenPhase(ph, extra, card.tier);
      /* 阶段听觉签名：与 u_chapter 视觉签名同索引，听得出推进到第几阶段 */
      AV.audio.chapterSign(deepest ? 7 : ph, card.tier);
      if (deepest) AV.engine.burst(card.tier);
    }
  }
  /* 全档位都有频谱脉冲，只是频率与规模按稀有度分级：低档点缀，高档连续轰炸 */
  if (card.tier >= 2 && !state.reduced && active.mode === 0) {
    const gap=[9999,9999,2200,1800,1400,900,720,560,440,340][card.tier];
    const gate=[0,0,.46,.43,.4,.36,.34,.3,.27,.24][card.tier];
    const lv = AV.audio.levels();
    if (Math.max(lv.bass, lv.rms * .8) > gate && (!active.pulseAt || now - active.pulseAt > gap)) {
      active.pulseAt = now;
      AV.engine.burst(Math.max(1, card.tier - (card.tier >= 5 ? 2 : 1)));
    }
  }
  if ((state.reduced && t >= .28) || t >= runTime(card, active.mode)) { finish(); return; }
  frame = requestAnimationFrame(animate);
}
function finish() {
  if (!active) return;
  cancelAnimationFrame(frame);
  const {card, demo, odds, mode} = active;
  /* 跳过/提前结束：若仪式正在进行，直接补完揭晓并把声音拉回，避免永久静音 */
  if (active.ritual) {
    if (!active.ritual.burst) { AV.audio.ritualBurst(card.tier); settleReveal(); }
    endRitual();
  }
  /* 神话以上主题曲播到音频自然结束，不在演出结束时硬切 */
  AV.audio.stopTransient(card.tier >= 5 && !demo);
  active = null;
  cutscene.hidden = true; beam.hidden = true; cutPhase.hidden = true;
  AV.engine.setCharge(0); AV.engine.setChapter(-1);
  stage.dataset.phase = 'reveal'; AV.engine.setPhase('reveal');
  busy(false);
  btnRoll.style.setProperty('--roll-progress','0');
  if (!demo) { equip(card); renderRecent(card, odds); }
  else { plateRank.textContent = 'DEMO'; plateName.textContent = card.title; plateOdds.textContent = `试看 · ${odds.phrase}`; }
  $('live').textContent = demo ? `试看完成：${card.title}` : `抽到${tiers[card.tier].cn}光环 ${card.title}，${odds.phrase}`;
  setTimeout(() => { if (!active) { stage.dataset.phase = 'idle'; AV.engine.setPhase('idle'); delete stage.dataset.fever; delete stage.dataset.tier; } }, 2600);
  setTimeout(() => { if (!active) announce.hidden = true; }, 4600);
  if (demo) return;
  if (state.tide > 0) { state.tide -= 1; if (state.tide === 0) endTide(); else { renderTide(); renderHUD(); renderOddsTable(); } }
  save();
  if (state.auto) {
    if (state.autoTarget >= 0 && card.tier >= state.autoTarget) {
      state.auto = false; save(); renderAuto();
      toast(`已达目标 · ${tiers[card.tier].name} · 自动观测停止`);
    } else {
      clearTimeout(autoTimer);
      autoTimer = setTimeout(() => { if (state.auto && !active) drawOnce(); }, mode === 2 ? 110 : 480);
    }
  }
}
function perform(card, demo, odds, delay, mode = 0) {
  if (active) return;
  /* 任何演出都把视口带回舞台：从底部观测台注入/试看时，否则仪式在顶部播放却完全看不到。
     自动观测连抽不滚动，避免打断用户阅读其他面板。 */
  if (mode === 0 && !state.auto && window.scrollY > 120) {
    stage.scrollIntoView({block:'start', behavior:state.reduced ? 'instant' : 'smooth'});
  }
  active = {card, demo, odds, mode, delay:delay || 0, started:performance.now() + (delay || 0) * 1000,
    revealing:false, settled:false, escIndex:0, ladder:[], phase:-1, extra:0n, cueStarted:false};
  stage.dataset.phase = 'roll'; AV.engine.setPhase('roll'); AV.engine.setChapter(-1);
  AV.engine.setCharge(delay ? .15 : 0);
  busy(true);
  plateRank.textContent = 'SIGNAL'; plateName.textContent = '正在解析光谱';
  plateOdds.textContent = '等待下一拍…';
  frame = requestAnimationFrame(animate);
}
function drawOnce() {
  if (active) return;
  /* 保留上一首主题曲到自然结束；新的高档曲目会在 cue() 里替换它 */
  AV.audio.stopTransient(true); AV.audio.stopScore();
  if (!AV.audio.started && AV.audio.on) AV.audio.enable();
  let tideStart = false;
  if (state.tide === 0 && randomInt(100) < tideChance()) { startTide(); tideStart = true; }
  const tide = state.tide > 0;
  /* 概率情绪铺垫：接近保护/回响阈值时混入极轻的上行 drone，纯程序化零体积 */
  AV.audio.mood(state.streak, state.echo, state.streak >= 7 && state.luckBase >= 25);
  /* 每日星象：本地日期种子，全服当天序列一致，记录第几抽出高档供比拼 */
  const today = new Date().toISOString().slice(0, 10);
  if (state.dailyDate !== today) { state.dailyDate = today; state.dailyCount = 0; state.dailyBest = ''; }
  state.dailyCount += 1;
  /* 运气每抽都参与：运气值 = 本抽进入幸运率池的百分比；第 10 抽后该值翻倍 */
  const luckValue = state.luckReady ? state.luckBase * 2 : state.luckBase;
  let card;
  try {
    card = drawCard(state.streak, luckValue, tide);
    if (state.luckReady) state.luckBase = rollLuck();
  } catch {
    plateOdds.textContent = '此浏览器无法读取随机数，请使用现代浏览器';
    return;
  }
  /* 定向深潜：消耗星尘把本抽抬到指定档位/层。它是「付费买确定性」的本地版本，
     只在玩家主动消费后生效一次，用完即清；不改概率池，公平透明。 */
  if (state.depthBoost > 0) {
    const bt = Math.min(9, Math.max(0, state.depthBoost));
    card = bt >= 6 ? makeCard(bt, BigInt(Math.max(1, state.seedOffset || 1)), rollMutation()) : makeCard(bt, randomInt(tiers[bt].names.length), rollMutation());
    state.depthBoost = 0; state.seedOffset = 0;
    toast(`深潜命中 · ${tiers[bt].name}`);
  }
  /* 新手里程碑保底：本机第 100 抽必送一枚神话·无光眼（Rynos Theme），震撼开局。
     只在新设备的自然抽取里触发一次；外挂注入与试看不计入，不影响概率池公平。 */
  let pityGift = false;
  if (!state.pity && state.total + 1 === 100) {
    card = makeCard(5, 0, 0);            /* 神话 · 无光眼 */
    state.pity = true; pityGift = true;
  }
  /* 星轨十连：批次内至少 1 次史诗以上。只在批次层记账，第 10 抽兜底，不改概率池。 */
  let batchGuarantee = false;
  if (state.batchLeft > 0) {
    if (card.tier >= 3) state.batchEpic = true;
    if (state.batchLeft === 1 && !state.batchEpic) {
      card = makeCard(3, randomInt(tiers[3].names.length), rollMutation());
      batchGuarantee = true;
      state.batchEpic = true;
    }
    state.batchLeft = Math.max(0, state.batchLeft - 1);
    if (typeof AV.systems?.renderBatch === 'function') AV.systems.renderBatch();
  }
  const odds = tierOdds(card.tier, card, state.streak >= 9, luckValue, tide);
  const isNew = !state.counts[card.id];
  /* 碎片熔铸：重复的光环熔为星辉碎片，给「重复」一个归宿；变异卡产出更高。 */
  if (!isNew && card.mut > 0) state.shards += 8 + card.tier * 3 + card.mut * 2;
  state.counts[card.id] = (state.counts[card.id] || 0) + 1;
  state.total += 1;
  if (state.auto) state.autoRolls += 1;
  /* 微光回响：连续低档累积到 3/6/9 抽时给可见的小惊喜（星尘 + 音效 + 提示），
     让运气不好的玩家也有「正在逼近好事」的正反馈；纯奖励层，不改任何概率。 */
  let echoGift = 0;
  if (card.tier >= 3) state.echo = 0;
  else {
    const next = state.streak + 1;
    if ((next === 3 || next === 6 || next === 9) && state.echo < next) {
      state.echo = next;
      echoGift = [0, 0, 0, 120, 0, 0, 360, 0, 0, 900][next];
    }
  }
  state.streak = nextStreak(state.streak, card);
  state.luckProgress = (state.luckProgress + 1) % 10;
  state.luckReady = state.luckProgress === 0;
  /* 纪录板：纯只读统计，供长线自我对标 */
  const rec = state.records;
  if (card.tier >= 5 && !rec.firstMythic) rec.firstMythic = state.total;
  if (card.depth > BigInt(rec.deepest)) rec.deepest = Math.min(999, Number(card.depth));
  rec.bestStreak = Math.max(rec.bestStreak, state.streak);
  rec.echoMax = Math.max(rec.echoMax, state.echo);
  if (state.dailyCount && card.tier >= 5 && !state.dailyBest) state.dailyBest = card.id;
  /* 音乐图鉴：首次听到该档主题曲即记录 */
  const scoreIdx = tierMusicIndex(card.tier);
  if (scoreIdx >= 0 && !state.seenMusic.includes(scoreIdx)) state.seenMusic.push(scoreIdx);
  /* 星尘收益：档位 × 变异 × 首次发现 × 祝福 × 热度 × 愿望单 */
  const wishHit = state.wish >= 0 && card.tier >= state.wish;
  const resonance = typeof AV.systems?.resonanceMult === 'function' ? AV.systems.resonanceMult() : 1;
  const dust = Math.round(DUST_BY_TIER[card.tier] * MUT_DUST[card.mut] * (isNew ? 3 : 1)
    * dustMult() * heatMult() * (wishHit ? 2 : 1) * resonance) + echoGift;
  state.dust += dust;
  const heatBefore = state.heat;
  state.heat = Math.min(100, state.heat + 6);
  pushHistory(card, odds, dust);
  save(); renderHUD(); renderOddsTable(); renderCollection(); renderAuto(); renderBless(); renderHistory();
  checkAchievements();
  /* 每日委托与星图共鸣：只在自然抽取结算后通知扩展系统，试看 / 外挂注入不会计入 */
  if (typeof AV.systems?.onRoll === 'function') {
    AV.systems.onRoll({card, isNew, dust, echoGift, tideStart, wishHit, pityGift, batchGuarantee});
  }
  AV.audio.preRoll(); AV.audio.dust(Math.min(9, card.tier));
  if (Math.floor(state.heat / 20) > Math.floor(heatBefore / 20)) AV.audio.combo(Math.floor(state.heat / 20) * 2);
  if (wishHit) { AV.audio.ui('wish'); toast(`愿望达成 · ${card.title} · 星尘 ×2`); }
  if (echoGift) setTimeout(() => { toast(`微光回响 · 连续 ${state.echo} 次观测 · 星尘 +${echoGift}`); AV.audio.milestone(); }, 500);
  if (pityGift) setTimeout(() => { toast('幸运回馈 · 第 100 抽 · 神话 · 无光眼'); AV.audio.milestone(); }, 650);
  if (batchGuarantee) setTimeout(() => { toast('星轨保底 · 批次末抽 · 史诗以上'); AV.audio.milestone(); }, 720);
  while (state.milestone < MILESTONES.length && state.total >= MILESTONES[state.milestone][0]) {
    const [n, reward] = MILESTONES[state.milestone];
    state.dust += reward; state.milestone += 1;
    setTimeout(() => { AV.audio.milestone(); toast(`里程碑 · 累计 ${n} 抽 · 奖励 ${reward.toLocaleString('en-US')} 星尘`); renderBless(); renderHUD(); }, 900);
  }
  /* 保底这一抽强制完整演出：哪怕开着自动极速也放慢，让神话主题曲完整砸下来
     演出速览三档：0 完整 / 1 精简(跳过章节只留白光+揭晓) / 2 静默(只出结果，高档仍强制完整) */
  let mode = pityGift ? 0 : (state.auto ? state.autoSpeed : 0);
  if (state.cutMode > 0 && !pityGift && state.auto === false && card.tier < 6) {
    /* 精简=快速档，静默=极速档；神话及以上强制完整，保护仪式感底线 */
    mode = state.cutMode === 1 ? 1 : 2;
  }
  const delay = (state.reduced || mode === 2) ? 0 : AV.audio.beatDelay();
  AV.audio.riser(delay);
  perform(card, false, odds, delay, mode);
}
function preview(card) {
  if (active) return;
  AV.audio.stopTransient(true); AV.audio.stopScore();
  if (!AV.audio.started && AV.audio.on) AV.audio.enable();
  perform(card, true, tierOdds(card.tier, card), 0, 0);
}
function setAuto(v) {
  state.auto = v; save(); renderAuto();
  clearTimeout(autoTimer);
  if (v) {
    toast('自动观测已开启');
    autoTimer = setTimeout(() => { if (state.auto && !active) drawOnce(); }, 320);
  } else toast('自动观测已停止');
}

/* ---------- 事件 ---------- */
btnRoll.addEventListener('click', () => { AV.audio.ui('press'); drawOnce(); });
$('wish').addEventListener('change', e => {
  state.wish = Number(e.target.value); save(); renderBless();
  if (state.wish >= 0) { AV.audio.ui('wish'); toast(`愿望单已设为「${tiers[state.wish].name}」及以上`); }
});
/* 观测热度：停止抽取后缓慢回落 */
setInterval(() => {
  if (active || state.heat <= 0) return;
  state.heat = Math.max(0, state.heat - 4);
  renderHUD(); updateDustNote();
}, 1500);
/* 按钮悬停与点击的细微音效 */
document.addEventListener('pointerover', e => {
  const b = e.target.closest && e.target.closest('button');
  if (b && b !== lastHover) { lastHover = b; AV.audio.ui('tick'); }
  else if (!b) lastHover = null;
});
btnSkip.addEventListener('click', () => { finish(); btnRoll.focus({preventScroll:true}); });
$('btn-auto').addEventListener('click', () => setAuto(!state.auto));
$('auto-target').addEventListener('change', e => { state.autoTarget = Number(e.target.value); save(); renderAuto(); });
$('auto-speed').addEventListener('change', e => { state.autoSpeed = Number(e.target.value); save(); renderAuto(); });
$('btn-sound').addEventListener('click', () => {
  const playing = AV.audio.toggle();
  $('btn-sound').textContent = playing ? '声音：开' : '声音：关';
  $('btn-sound').setAttribute('aria-pressed', String(playing));
});
$('btn-motion').addEventListener('click', () => {
  state.reduced = !state.reduced; save(); applyReduced();
  if (state.reduced && active) finish();
});
$('track').addEventListener('change', e => AV.audio.setTrack(Number(e.target.value)));
$('volume').addEventListener('input', e => AV.audio.setVolume(Number(e.target.value) / 100));
$('btn-preview-hidden').addEventListener('click', () => {
  const v = $('depth').value.trim(), tier = Number($('lab-tier').value);
  /* 层数封顶 999：更大的输入会让「1 in 2^层数」的分母计算撑爆内存 */
  if (!/^[1-9]\d{0,2}$/.test(v)) { $('depth-error').textContent = '请输入 1–999 的整数'; return; }
  $('depth-error').textContent = '';
  preview(makeCard(tier, BigInt(v), Number($('lab-mut').value)));
});
$('lab-mut').addEventListener('change', renderPresets);
$('btn-tide').addEventListener('click', () => { if (state.tide <= 0) startTide(); else toast('星潮已在持续中'); });
/* 空格 / 回车 = ROLL（焦点不在控件上时） */
addEventListener('keydown', e => {
  const tag = e.target && e.target.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'SUMMARY' || tag === 'A') return;
  if ((e.code === 'Space' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); drawOnce(); }
});
/* 彩蛋序列：↑ ↑ ↓ ↓ ← → ← → B A。也可连点页脚标记 7 次。 */
const KONAMI = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'];
let combo = 0, taps = 0, tapTimer = 0;
/* Konami 码只负责解锁，不再把已解锁的观测台误关掉；页脚标记才是开关。 */
function setLab(v) {
  state.lab = v; save(); applyLab();
  $('live').textContent = v ? '观测台已解锁' : '观测台已隐藏';
  if (v) lab.scrollIntoView({block:'center', behavior:state.reduced ? 'instant' : 'smooth'});
}
function unlockLab() { if (!state.lab) setLab(true); }
function toggleLab() { setLab(!state.lab); }
addEventListener('keydown', e => {
  const tag = e.target && e.target.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  combo = key === KONAMI[combo] ? combo + 1 : (key === KONAMI[0] ? 1 : 0);
  if (combo === KONAMI.length) { combo = 0; unlockLab(); }
});
labToggle.addEventListener('click', () => {
  if (++taps >= 7) { taps = 0; toggleLab(); }
  clearTimeout(tapTimer); tapTimer = setTimeout(() => { taps = 0; }, 1600);
});
/* 隐藏注入渠道：双击观测台标题才出现校验框；口令由字符码拼出，仓库里没有明文 */
const GATE_PIN = String.fromCharCode(0x31, 0x31, 0x34, 0x35, 0x31, 0x34);
const gate = $('cheat-gate'), pin = $('cheat-pin'), cheatPanel = $('cheat-panel');
function buildCheat() {
  if (cheatPanel.dataset.ready) return;
  cheatPanel.dataset.ready = '1';
  const tierSel = document.createElement('select');
  tiers.forEach((t, i) => { const o = document.createElement('option'); o.value = String(i); o.textContent = t.name; tierSel.append(o); });
  tierSel.value = '6';
  const mutSel = document.createElement('select');
  MUTATIONS.forEach((m, i) => { const o = document.createElement('option'); o.value = String(i); o.textContent = i ? m.name : '无变异'; mutSel.append(o); });
  const deep = document.createElement('input'); deep.type = 'number'; deep.min = '1'; deep.max = '999'; deep.value = '1';
  const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = '强制注入';
  const l1 = document.createElement('label'); l1.append('档位', tierSel);
  const l2 = document.createElement('label'); l2.append('层数', deep);
  const l3 = document.createElement('label'); l3.append('变异', mutSel);
  btn.addEventListener('click', () => {
    const tier = Number(tierSel.value), mut = Number(mutSel.value);
    const d = Math.max(1, Math.min(999, Math.floor(Number(deep.value) || 1)));
    const card = makeCard(tier, tier >= 6 ? BigInt(d) : 0, mut);
    const odds = tierOdds(card.tier, card);
    state.counts[card.id] = (state.counts[card.id] || 0) + 1;
    state.total += 1;
    state.streak = nextStreak(state.streak, card);
    pushHistory(card, odds, 0);
    save(); renderHUD(); renderOddsTable(); renderCollection(); renderBless(); renderHistory(); checkAchievements();
    toast(`注入完成 · ${tiers[tier].name} · ${card.title}`);
    AV.audio.milestone();
    perform(card, false, odds, 0, 0);
  });
  cheatPanel.append(l1, l2, l3, btn);
}
const labHead = lab.querySelector('.panel-head');
function openGate() {
  if (!state.lab) return;
  if (state.cheat) { buildCheat(); cheatPanel.hidden = false; return; }
  gate.hidden = false; pin.focus();
}
/* 双击标题栏任意位置，或点标题栏右侧几乎不显眼的 ⋯，都能打开校验框；移动端支持双击轻触。 */
labHead.addEventListener('dblclick', openGate);
labHead.addEventListener('click', e => { if (e.target.closest('#cheat-trigger')) openGate(); });
let lastTap = 0;
labHead.addEventListener('touchend', e => {
  const now = Date.now();
  if (now - lastTap < 380) { e.preventDefault(); openGate(); }
  lastTap = now;
}, {passive:false});
$('btn-cheat-unlock').addEventListener('click', () => {
  if (pin.value.trim() !== GATE_PIN) { pin.value = ''; toast('校验失败'); AV.audio.ui('deny'); return; }
  state.cheat = true; save(); gate.hidden = true; buildCheat(); cheatPanel.hidden = false;
  toast('注入通道已开启'); AV.audio.ui('wish');
});
pin.addEventListener('keydown', e => { if (e.key === 'Enter') $('btn-cheat-unlock').click(); });
AV.audio.statusSink(text => {
  $('audio-status').textContent = text;
  if (AV.audio.started) {
    const btn = $('btn-sound');
    btn.textContent = AV.audio.on ? '声音：开' : '声音：关';
    btn.setAttribute('aria-pressed', String(AV.audio.on));
  }
});

/* ---------- 启动 ---------- */
/* 自动观测不会在刷新后自己重启：恢复为关，避免页面一打开就无人操作地连抽 */
if (state.auto) { state.auto = false; save(); }
AV.engine.init($('gl'), $('fx'), stage);
writeCredits($('credits'));
setStagePhoto(-1);
applyReduced();
const tierSelect = $('lab-tier');
for (let i = 6; i < tiers.length; i++) {
  const o = document.createElement('option'); o.value = String(i); o.textContent = tiers[i].name;
  tierSelect.append(o);
}
const mutSelect = $('lab-mut');
MUTATIONS.forEach((m, i) => {
  const o = document.createElement('option'); o.value = String(i);
  o.textContent = i ? `${m.name} · 1 in ${MUT_DEN[i]}` : '无变异';
  mutSelect.append(o);
});
const autoTarget = $('auto-target');
for (const [value, label] of [[-1, '任意档位'], ...tiers.map((t, i) => [i, `${t.name}及以上`])]) {
  const o = document.createElement('option'); o.value = String(value); o.textContent = label;
  autoTarget.append(o);
}
const wishSelect = $('wish');
for (const [value, label] of [[-1, '未设置'], ...tiers.map((t, i) => [i, `${t.name}及以上`])]) {
  const o = document.createElement('option'); o.value = String(value); o.textContent = label;
  wishSelect.append(o);
}
renderHUD(); renderOddsTable(); renderFilters(); renderPresets(); renderCollection(); applyLab();
renderAuto(); renderTide(); renderProgress(); renderBless(); renderHistory();
/* 最近发现也要从存档恢复，否则刷新后会显示「尚无记录」而统计里已有抽取 */
if (state.history.length) {
  const h = state.history[0];
  renderRecent(parseCard(h.id), {phrase:h.odds, line:h.odds});
}
for (const i of bedTracks) {
  const o = document.createElement('option'); o.value = String(i); o.textContent = music[i].title;
  $('track').append(o);
}
AV.audio.setVolume(Number($('volume').value) / 100);
AV.audio.setTrack(bedTracks[0]);
AV.audio.enable();
$('btn-sound').textContent = AV.audio.started ? '声音：开' : '开启声音';
if (state.equipped) equip(parseCard(state.equipped));
else AV.engine.setAura({tier:1, variant:0, mut:0, glyph:'✦', color:'#b79bff'});

/* ---------- 对外接口：供 systems.js 扩展系统安全调用（只读状态 + 受控动作） ---------- */
AV.game = {
  state, tiers, MUTATIONS, music, DUST_BY_TIER,
  save, toast, renderHUD, renderCollection, renderBless,
  makeCard, parseCard, tierOdds, drawOnce, preview, equip, perform,
  get active(){return active;},
  /* 星轨十连：启动 10 抽保底批次（批次内至少 1 次史诗以上） */
  startBatch(){
    if(active) return false;
    state.batchLeft = 10; state.batchEpic = false; save();
    toast('星轨十连已启动 · 10 抽内至少 1 次史诗以上');
    if (typeof AV.systems?.renderBatch === 'function') AV.systems.renderBatch();
    AV.audio.bless(); return true;
  },
  /* 定向深潜：把下一抽的档位与层数按星尘预算抬升，返回是否成功 */
  applyDepthBoost(tier, depth){
    if(active) return false;
    const cost = 40 + tier*tier*30 + Number(depth)*25;
    if(state.dust < cost) { toast(`星尘不足 · 需要 ${cost.toLocaleString('en-US')}`); AV.audio.ui('deny'); return false; }
    state.dust -= cost; state.depthBoost = tier; state.seedOffset = Number(depth); save(); renderHUD(); renderBless();
    toast(`定向深潜已就绪 · ${tiers[tier].name} 第 ${depth} 层 · 消耗 ${cost.toLocaleString('en-US')} 星尘`);
    AV.audio.bless(); return true;
  }
};
})();
