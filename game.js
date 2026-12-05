'use strict';
/* 星渊档案 · 抽取流程与界面编排 */
(function () {
const $ = id => document.getElementById(id);
/* 概率池 SCALE = 10^18。深层档权重更小，逐层再用公平二选一加深，无预设下限。 */
const SCALE = 1_000_000_000_000_000_000n;
const tiers = [
  {name:'尘埃', rank:'COMMON',       cn:'普通', color:'#bbc3e0', weight:650_000_000_000_000_000n, seconds:2.6,  glyph:'✧', names:['微光尘','碎岩','静默冰核'],           score:'尘光',       cut:0},
  {name:'辉石', rank:'UNCOMMON',     cn:'少见', color:'#77b7ff', weight:240_000_000_000_000_000n, seconds:3.2,  glyph:'◇', names:['磁晶','蓝潮石','共振晶'],               score:'蓝潮',       cut:0},
  {name:'极光', rank:'RARE',         cn:'稀有', color:'#68f4d2', weight:80_000_000_000_000_000n,  seconds:5.5,  glyph:'❋', names:['极光带','离子羽','光帆'],                 score:'极光之帆',   cut:1},
  {name:'星云', rank:'EPIC',         cn:'史诗', color:'#c597ff', weight:25_000_000_000_000_000n,  seconds:8,    glyph:'✺', names:['潮汐云','紫雾核','脉冲花'],                score:'猎户座来信', cut:1},
  {name:'恒星', rank:'LEGENDARY',    cn:'传说', color:'#ffc66f', weight:4_500_000_000_000_000n,   seconds:14,   glyph:'☉', names:['金冕','双日','焰心'],                     score:'日冕序曲',   cut:2},
  {name:'奇点', rank:'MYTHIC',       cn:'神话', color:'#ff819c', weight:499_989_989_989_999n,     seconds:20,   glyph:'◉', names:['无光眼','坍缩门','逆轨环'],                score:'引力赞歌',   cut:2},
  {name:'星渊', rank:'TRANSCENDENT', cn:'隐藏', color:'#e9daff', weight:10_000_000_000n,          seconds:30,   glyph:'✷', names:[], score:'星河重生', cut:3, chapters:['临界静默','引力聚焦','星门碎裂','穿越视界','星河重生'], times:[0,2.4,7,11.8,18.6]},
  {name:'永夜', rank:'ETERNAL',      cn:'永夜', color:'#9fb8ff', weight:10_000_000n,              seconds:38,   glyph:'❂', names:[], score:'永夜低语', cut:4, chapters:['临界静默','引力聚焦','星门碎裂','穿越视界','星河重生','永夜降临'], times:[0,2.8,8.4,14,22,30]},
  {name:'寂灭', rank:'ABYSSAL',      cn:'寂灭', color:'#ff739f', weight:10_000n,                  seconds:48,   glyph:'◍', names:[], score:'寂灭回响', cut:4, chapters:['临界静默','引力聚焦','星门碎裂','穿越视界','星河重生','永夜降临','寂灭回声'], times:[0,3.2,9.6,16,25.2,34,41]},
  {name:'终焉', rank:'OMEGA',        cn:'终焉', color:'#fff0c4', weight:1n,                        seconds:60,   glyph:'✶', names:[], score:'终焉交响', cut:5, chapters:['临界静默','引力聚焦','星门碎裂','穿越视界','星河重生','永夜降临','寂灭回声','终焉之环'], times:[0,3.8,11.2,18.8,29.4,39.6,48.2,55]}
];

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
function rollLuck() { return 1 + randomInt(50); }

/* ---------- 概率池 ---------- */
function weightAt(i, protect, doubled = false) {
  const base = tiers[i].weight + (protect ? (i === 0 ? -65_000_000_000_000_000n : i === 3 ? 65_000_000_000_000_000n : 0n) : 0n);
  if (!doubled) return base;
  return i === 0 ? 2n * base - SCALE : 2n * base;
}
function effectiveWeight(i, protect, luckValue) {
  const a = weightAt(i, protect), b = weightAt(i, protect, true);
  return (a * BigInt(100 - luckValue) + b * BigInt(luckValue)) / 100n;
}
function makeCard(tier, variant) {
  const depth = tier >= 6 ? BigInt(variant) : 0n;
  return {tier, depth, id:`${tier}:${variant}`,
    title: tier >= 6 ? `${tiers[tier].name} · 第 ${depth} 层` : tiers[tier].names[variant]};
}
function drawCard(streak, luckValue) {
  const doubled = luckValue > 0 && randomInt(100) < luckValue;
  let ticket = randomBig(SCALE);
  for (let i = 0; i < tiers.length; i++) {
    ticket -= weightAt(i, streak >= 9, doubled);
    if (ticket < 0n) {
      if (i < 6) return makeCard(i, randomInt(tiers[i].names.length));
      let depth = 1n;
      while (randomInt(2) === 1) depth++;
      return makeCard(i, depth);
    }
  }
  throw new RangeError('无效抽卡票号');
}
function nextStreak(streak, card) { return card.tier >= 3 ? 0 : Math.min(9, streak + 1); }

/* 精确分数式：1 in N + 百分比。weight 为该档整档权重（BigInt）；传 card 则算具体卡/层。 */
function oddsParts(weight, card) {
  const tier = card ? card.tier : 0;
  const depth = card?.depth || 0n;
  const variants = card && tier < 6 ? BigInt(tiers[tier].names.length) : 1n;
  const w = typeof weight === 'bigint' ? weight : BigInt(Math.max(1, Math.round(weight)));
  const numerator = w * 100n;
  let phrase, pct;
  if (depth > 60n) {
    phrase = `1 in (${SCALE.toLocaleString('en-US')} × 2^${depth}${variants > 1n ? ` × ${variants}` : ''})`;
    const log10 = Math.log10(Number(w) / Number(SCALE)) - Number(depth) * Math.log10(2) - Math.log10(Number(variants));
    pct = `${Math.pow(10, log10 + 2).toExponential(3)}%`;
  } else {
    const D = 100n * SCALE * variants * (1n << depth);
    if (numerator > 0n && D % numerator === 0n) phrase = `1 in ${(D / numerator).toLocaleString('en-US')}`;
    else {
      const q = numerator > 0n ? D / numerator : D;
      phrase = q < 100n
        ? `约 1 in ${(Number(D) / Number(numerator)).toLocaleString('en-US', {maximumFractionDigits:2})}`
        : `约 1 in ${((D + numerator / 2n) / numerator).toLocaleString('en-US')}`;
    }
    const p = Number(numerator) / Number(D);
    pct = p >= 1e-9 ? `${(p * 100).toFixed(8).replace(/\.?0+$/, '')}%` : `${(p * 100).toExponential(3)}%`;
  }
  return {phrase, pct, line:`${phrase} · ${pct}`};
}

/* ---------- 存档 ---------- */
const SAVE = 'astral-vault/v3';
const CARD_ID = /^(?:[0-5]:[0-2]|[6-9]:[1-9]\d*)$/;
function natural(v, d = 0) { return Number.isSafeInteger(v) && v >= 0 ? v : d; }
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE) || '{}');
    const counts = Object.fromEntries(Object.entries(s.counts || {}).filter(([id, n]) =>
      CARD_ID.test(id) && natural(n)));
    return {
      counts, total:natural(s.total),
      streak:Math.min(9, natural(s.streak)),
      luckProgress:Math.min(9, natural(s.luckProgress)),
      luckBase:Number.isInteger(s.luckBase) && s.luckBase >= 1 && s.luckBase <= 50 ? s.luckBase : rollLuck(),
      luckReady:Boolean(s.luckReady),
      reduced:typeof s.reduced === 'boolean' ? s.reduced : matchMedia('(prefers-reduced-motion: reduce)').matches,
      equipped:typeof s.equipped === 'string' && CARD_ID.test(s.equipped) ? s.equipped : null,
      filter:Number.isInteger(s.filter) && s.filter >= -1 && s.filter <= 9 ? s.filter : -1,
      lab:Boolean(s.lab)
    };
  } catch {
    return {counts:{}, total:0, streak:0, luckProgress:0, luckBase:rollLuck(), luckReady:false,
      reduced:matchMedia('(prefers-reduced-motion: reduce)').matches, equipped:null, filter:-1, lab:false};
  }
}
const state = load();
function save() {
  try { localStorage.setItem(SAVE, JSON.stringify(state)); }
  catch { $('live').textContent = '浏览器存储不可用，本次结果仅在当前页面保留'; }
}
function parseCard(id) {
  const [t, v] = id.split(':');
  return makeCard(Number(t), Number(t) >= 6 ? BigInt(v) : Number(v));
}

/* ---------- DOM ---------- */
const stage=$('stage'), sky=$('sky'), plateRank=$('plate-rank'), plateName=$('plate-name'),
  plateOdds=$('plate-odds'), cutscene=$('cutscene'), cutFog=$('cut-fog'), cutStar=$('cut-star'),
  cutSymbol=$('cut-symbol'), cutRank=$('cut-rank'), cutName=$('cut-name'), cutOdds=$('cut-odds'),
  cutMult=$('cut-mult'), cutTrack=$('cut-track'), announce=$('announce'), announceText=$('announce-text'), beam=$('beam'),
  credit=$('credit'), btnSkip=$('btn-skip'), btnRoll=$('btn-roll'), filters=$('filters'),
  collection=$('collection'), presets=$('presets'), oddsTable=$('odds-table'),
  lab=$('lab'), labToggle=$('lab-toggle');

/* ---------- 渲染 ---------- */
function setStagePhoto(tier) {
  const p = photos[Math.max(0, tier)];
  sky.src = photoFile(p);
  credit.replaceChildren(photoSource(p), ' · ', makeSource('CC BY 4.0', attributionLicense));
}
function equip(card) {
  state.equipped = card.id; save();
  const t = tiers[card.tier];
  stage.style.setProperty('--aura', t.color);
  AV.engine.setAura({tier:card.tier, variant:card.depth ? Number(card.depth % 13n) : Number(card.id.split(':')[1]),
    glyph:t.glyph, color:t.color, phase:card.tier >= 6 ? card.tier - 5 : 0});
  setStagePhoto(card.tier);
  plateRank.textContent = t.rank;
  plateName.textContent = card.title;
  plateOdds.textContent = `基础 ${oddsParts(t.weight, card).phrase} · 已装备`;
  renderCollection();
}
function renderHUD() {
  const luck = state.luckReady ? state.luckBase * 2 : 0;
  $('hud-luck').textContent = luck ? `${luck} ×2` : `${state.luckBase}`;
  $('hud-luck-note').textContent = luck ? `下一抽 ${luck}% 进入双倍率池` : '累计 10 抽后翻倍';
  const prog = state.luckReady ? 10 : state.luckProgress;
  $('hud-progress').textContent = `${prog} / 10`;
  $('bar-luck').style.width = `${prog * 10}%`;
  $('hud-pity').textContent = `${state.streak} / 9`;
  $('bar-pity').style.width = `${state.streak / 9 * 100}%`;
  $('stat-rolls').textContent = state.total.toLocaleString('zh-CN');
  $('stat-found').textContent = Object.keys(state.counts).length.toLocaleString('zh-CN');
}
function renderOddsTable() {
  const protect = state.streak >= 9, luck = state.luckReady ? state.luckBase * 2 : 0;
  oddsTable.replaceChildren(...tiers.map((t, i) => {
    const o = oddsParts(effectiveWeight(i, protect, luck), null);
    const row = document.createElement('div'); row.className = 'odd-row';
    row.style.setProperty('--tier', t.color);
    const dot = document.createElement('span'); dot.className = 'dot';
    const txt = document.createElement('div');
    const b = document.createElement('b'); b.textContent = `${t.name} · ${t.cn}`;
    const sm = document.createElement('small'); sm.textContent = i >= 6 ? `整档 ${o.phrase}` : o.phrase;
    txt.append(b, sm);
    const pct = document.createElement('span'); pct.className = 'pct'; pct.textContent = o.pct;
    row.append(dot, txt, pct); return row;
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
  if (found) {
    const img = document.createElement('img'); img.src = photoFile(photos[card.tier]);
    img.alt = photos[card.tier][1]; img.loading = 'lazy'; el.append(img);
  } else {
    const g = document.createElement('div'); g.className = 'glyph'; g.textContent = t.glyph; el.append(g);
  }
  const name = document.createElement('b'); name.textContent = found ? card.title : '未发现'; el.append(name);
  const odds = document.createElement('div'); odds.className = 'odds';
  odds.textContent = oddsParts(t.weight, card).phrase; el.append(odds);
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
function renderCollection() {
  const catalog = tiers.slice(0, 6).flatMap((t, i) => t.names.map((_, v) => makeCard(i, v)));
  const deepCards = Object.keys(state.counts).filter(k => /^[6-9]:/.test(k))
    .map(k => { const [t, v] = k.split(':'); return makeCard(Number(t), BigInt(v)); })
    .sort((a, b) => a.tier - b.tier || (a.depth < b.depth ? -1 : a.depth > b.depth ? 1 : 0));
  if (!deepCards.some(c => c.tier === 6)) deepCards.push(makeCard(6, 1n));
  const entries = [...catalog, ...deepCards].filter(c => state.filter === -1 || c.tier === state.filter);
  $('archive-note').textContent = `已发现 ${Object.keys(state.counts).length} 种 · 常规 ${catalog.filter(c => state.counts[c.id]).length}/18 · 深层 ${deepCards.length}`;
  collection.replaceChildren(...entries.map(tile));
}
function renderRecent(card, odds) {
  const t = tiers[card.tier];
  $('recent-note').textContent = `本次概率 · ${odds.phrase}`;
  const el = document.createElement('div');
  el.className = 'tile'; el.style.setProperty('--tier', t.color);
  el.style.cssText = `display:flex;flex-direction:row;align-items:center;gap:14px;min-height:96px;max-width:460px`;
  const img = document.createElement('img'); img.src = photoFile(photos[card.tier]);
  img.alt = photos[card.tier][1]; img.style.cssText = 'width:88px;height:88px;flex:none'; el.append(img);
  const info = document.createElement('div'); info.style.cssText = 'display:flex;flex-direction:column;gap:4px;min-width:0';
  const rank = document.createElement('div'); rank.className = 'odds'; rank.textContent = `${t.rank} · ${t.cn}`;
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
    b.textContent = `${t.name} · ${revealScores[i].name}`;
    b.style.setProperty('--tier', t.color);
    b.addEventListener('click', () => preview(makeCard(i, i >= 6 ? 1n : 0)));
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
}
function applyReduced() {
  document.documentElement.classList.toggle('reduced', state.reduced);
  $('btn-motion').setAttribute('aria-pressed', String(state.reduced));
  $('btn-motion').textContent = state.reduced ? '已减少动态' : '减少动态';
  AV.engine.setReduced(state.reduced);
}

/* ---------- 演出 ---------- */
let active = null, frame = 0;
function hiddenPhase(t, tier) {
  const times = tiers[tier].times, base = tiers[tier].seconds;
  if (t >= base) return times.length;
  let p = 0; for (let i = 0; i < times.length; i++) if (t >= times[i]) p = i;
  return p;
}
function layerAt(t, tier) { return 2n + BigInt(Math.floor((t - tiers[tier].seconds) / 1.6)); }
function duration(card) { return card.tier < 6 ? tiers[card.tier].seconds : tiers[card.tier].seconds + Number(card.depth) * 1.6; }

/* 升格反转：先伪装成低档，再一阶一阶「翻倍」亮出真实稀有度。 */
function escLadder(tier) {
  if (tier < 2 || state.reduced) return [];
  const start = tier <= 4 ? 0 : tier - 3;
  const list = []; for (let i = start; i < tier; i++) list.push(i);
  return list;
}
function showEscalation(step, total) {
  const {card, odds} = active, real = tiers[card.tier];
  const shown = tiers[step];
  const mult = 2 ** (total - step);
  stage.style.setProperty('--aura', shown.color);
  cutFog.style.background = `radial-gradient(circle at 50% 50%, ${shown.color} 0%, transparent 62%)`;
  cutRank.textContent = `${shown.rank} · ${shown.cn}`;
  cutName.textContent = `信号升格中…`;
  cutOdds.textContent = '';
  cutscene.dataset.escalating = '1';
  cutMult.hidden = false; cutMult.textContent = `SIGNAL ×${mult.toLocaleString('en-US')}`;
  cutMult.classList.remove('pop'); void cutMult.offsetWidth; cutMult.classList.add('pop');
  cutSymbol.textContent = shown.glyph;
  cutSymbol.classList.remove('flash'); void cutSymbol.offsetWidth; cutSymbol.classList.add('flash');
  cutTrack.textContent = `信号不稳定 · 继续观测`;
  AV.engine.setAura({tier:step, variant:step, glyph:shown.glyph, color:shown.color});
  AV.engine.burst(); AV.audio.escalate(total - step - 1, card.tier);
  $('live').textContent = `信号升至 ${shown.rank}，继续放大…`;
}
function startCutscene() {
  const {card, odds, demo} = active, t = tiers[card.tier];
  const ladder = active.ladder = escLadder(card.tier);
  active.escIndex = 0;
  stage.style.setProperty('--aura', t.color);
  stage.dataset.phase = 'cut'; AV.engine.setPhase('cut');
  cutscene.hidden = false; cutscene.dataset.cut = String(t.cut);
  cutscene.style.background = t.cut === 0 ? '#03040ac8' : '#03040a';
  cutFog.style.background = `radial-gradient(circle at 50% 50%, ${t.color} 0%, transparent 62%)`;
  cutStar.style.display = ''; cutStar.style.fontSize = t.cut === 0 ? '58px' : '';
  cutSymbol.style.display = t.cut >= 1 ? '' : 'none';
  cutRank.textContent = `${t.rank} · ${t.cn}`;
  cutName.textContent = card.title;
  cutOdds.textContent = odds.phrase;
  cutMult.hidden = true; delete cutscene.dataset.escalating;
  cutscene.dataset.tier = String(card.tier);
  cutTrack.textContent = `${demo ? '基础概率' : '本次概率'} · ${odds.pct} · 主题曲 ${t.score}`;
  beam.hidden = t.cut < 2; announce.hidden = t.cut < 2;
  if (ladder.length) showEscalation(ladder[0], ladder.length);
  else if (t.cut >= 2) {
    announceText.textContent = `[ 观测者 ] 发现了 [ ${card.title} ] · CHANCE OF ${odds.phrase}`;
    AV.engine.burst();
  }
  if (card.tier < 6) AV.audio.reveal(card.tier, Math.max(t.seconds, AV.scoreSeconds?.[card.tier] || 30));
  else AV.audio.hiddenPhase(0, 0n, card.tier);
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
  cutSymbol.textContent = t.glyph;
  cutSymbol.classList.remove('flash'); void cutSymbol.offsetWidth; cutSymbol.classList.add('flash');
  cutTrack.textContent = `${demo ? '基础概率' : '本次概率'} · ${odds.pct} · 主题曲 ${t.score}`;
  AV.engine.setAura({tier:card.tier, variant:card.depth ? Number(card.depth % 13n) : Number(card.id.split(':')[1]),
    glyph:t.glyph, color:t.color});
  AV.engine.burst();
  if (t.cut >= 2) announceText.textContent = `[ 观测者 ] 发现了 [ ${card.title} ] · CHANCE OF ${odds.phrase}`;
  $('live').textContent = `信号锁定：${t.rank} · ${card.title}`;
}
function animate(now) {
  if (!active) return;
  if (now < active.started) { frame = requestAnimationFrame(animate); return; }
  const t = Math.max(0, (now - active.started) / 1000), card = active.card, tier = tiers[card.tier];
  if (!active.revealing) { active.revealing = true; startCutscene(); }
  /* 升格反转：每 0.55 秒翻一阶，"以为普通，其实越来越稀有" */
  if (active.ladder?.length && !active.settled) {
    const want = Math.min(active.ladder.length, 1 + Math.floor(t / .55));
    if (want !== active.escIndex) {
      active.escIndex = want;
      if (want < active.ladder.length) showEscalation(active.ladder[want], active.ladder.length);
      else { active.settled = true; settleReveal(); }
    }
  }
  if (card.tier >= 6 && !state.reduced) {
    const ph = hiddenPhase(t, card.tier), extra = t >= tier.seconds ? layerAt(t, card.tier) : 0n;
    if (ph !== active.phase || extra !== active.extra) {
      active.phase = ph; active.extra = extra;
      const deepest = ph >= tier.chapters.length;
      cutTrack.textContent = deepest
        ? `深层回响 · ${extra} / ${card.depth} · 专属曲 ${tier.score}`
        : `${tier.chapters[ph]} · 专属曲 ${tier.score}`;
      if (ph >= tier.chapters.length - 1 && !active.cueStarted) {
        active.cueStarted = true; AV.audio.reveal(card.tier, 3.5); AV.engine.burst();
      }
      AV.audio.hiddenPhase(ph, extra, card.tier);
      if (deepest) AV.engine.burst();
    }
  }
  if ((state.reduced && t >= .28) || t >= duration(card)) { finish(); return; }
  frame = requestAnimationFrame(animate);
}
function finish() {
  if (!active) return;
  cancelAnimationFrame(frame);
  AV.audio.stopTransient();
  const {card, demo, odds} = active; active = null;
  cutscene.hidden = true; beam.hidden = true;
  stage.dataset.phase = 'reveal'; AV.engine.setPhase('reveal');
  busy(false);
  if (!demo) { equip(card); renderRecent(card, odds); }
  else { plateRank.textContent = 'DEMO'; plateName.textContent = card.title; plateOdds.textContent = `试看 · ${odds.phrase}`; }
  $('live').textContent = demo ? `试看完成：${card.title}` : `抽到${tiers[card.tier].cn}光环 ${card.title}，${odds.phrase}`;
  setTimeout(() => { if (!active) { stage.dataset.phase = 'idle'; AV.engine.setPhase('idle'); } }, 2600);
  setTimeout(() => { if (!active) announce.hidden = true; }, 4600);
}
function perform(card, demo, odds, delay) {
  if (active) return;
  active = {card, demo, odds, started:performance.now() + (delay || 0) * 1000,
    revealing:false, settled:false, escIndex:0, ladder:[], phase:-1, extra:0n, cueStarted:false};
  stage.dataset.phase = 'roll'; AV.engine.setPhase('roll');
  busy(true);
  plateRank.textContent = 'SIGNAL'; plateName.textContent = '正在解析光谱';
  plateOdds.textContent = '等待下一拍…';
  frame = requestAnimationFrame(animate);
}
function drawOnce() {
  if (active) return;
  AV.audio.stopScore();
  if (!AV.audio.started && AV.audio.on) AV.audio.enable();
  const luckValue = state.luckReady ? state.luckBase * 2 : 0;
  let card;
  try {
    card = drawCard(state.streak, luckValue);
    if (state.luckReady) state.luckBase = rollLuck();
  } catch {
    plateOdds.textContent = '此浏览器无法读取随机数，请使用现代浏览器';
    return;
  }
  const odds = oddsParts(effectiveWeight(card.tier, state.streak >= 9, luckValue), card);
  state.counts[card.id] = (state.counts[card.id] || 0) + 1;
  state.total += 1;
  state.streak = nextStreak(state.streak, card);
  state.luckProgress = (state.luckProgress + 1) % 10;
  state.luckReady = state.luckProgress === 0;
  save(); renderHUD(); renderOddsTable(); renderCollection();
  AV.audio.preRoll();
  perform(card, false, odds, state.reduced ? 0 : AV.audio.beatDelay());
}
function preview(card) {
  if (active) return;
  if (!AV.audio.started && AV.audio.on) AV.audio.enable();
  stage.scrollIntoView({block:'center', behavior:state.reduced ? 'instant' : 'smooth'});
  perform(card, true, oddsParts(tiers[card.tier].weight, card), 0);
}

/* ---------- 事件 ---------- */
btnRoll.addEventListener('click', drawOnce);
btnSkip.addEventListener('click', () => { finish(); btnRoll.focus({preventScroll:true}); });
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
  if (!/^[1-9]\d*$/.test(v)) { $('depth-error').textContent = '请输入大于 0 的整数'; return; }
  $('depth-error').textContent = '';
  preview(makeCard(tier, BigInt(v)));
});
/* 彩蛋序列：↑ ↑ ↓ ↓ ← → ← → B A。也可连点页脚标记 7 次。 */
const KONAMI = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'];
let combo = 0, taps = 0, tapTimer = 0;
function unlockLab() {
  state.lab = !state.lab; save(); applyLab();
  $('live').textContent = state.lab ? '观测台已解锁' : '观测台已隐藏';
  if (state.lab) lab.scrollIntoView({block:'center', behavior:state.reduced ? 'instant' : 'smooth'});
}
addEventListener('keydown', e => {
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  combo = key === KONAMI[combo] ? combo + 1 : (key === KONAMI[0] ? 1 : 0);
  if (combo === KONAMI.length) { combo = 0; unlockLab(); }
});
labToggle.addEventListener('click', () => {
  if (++taps >= 7) { taps = 0; unlockLab(); }
  clearTimeout(tapTimer); tapTimer = setTimeout(() => { taps = 0; }, 1600);
});
AV.audio.statusSink(text => {
  $('audio-status').textContent = text;
  if (AV.audio.started) {
    const btn = $('btn-sound');
    btn.textContent = AV.audio.on ? '声音：开' : '声音：关';
    btn.setAttribute('aria-pressed', String(AV.audio.on));
  }
});

/* ---------- 启动 ---------- */
AV.engine.init($('gl'), $('fx'), stage);
writeCredits($('credits'));
setStagePhoto(-1);
applyReduced();
const tierSelect = $('lab-tier');
for (let i = 6; i < tiers.length; i++) {
  const o = document.createElement('option'); o.value = String(i); o.textContent = tiers[i].name;
  tierSelect.append(o);
}
renderHUD(); renderOddsTable(); renderFilters(); renderPresets(); renderCollection(); applyLab();
for (const [i, track] of music.entries()) {
  if (i > 1) break;
  const o = document.createElement('option'); o.value = String(i); o.textContent = track.title;
  $('track').append(o);
}
AV.audio.setVolume(Number($('volume').value) / 100);
AV.audio.setTrack(0);
AV.audio.enable();
$('btn-sound').textContent = AV.audio.started ? '声音：开' : '开启声音';
if (state.equipped) equip(parseCard(state.equipped));
else AV.engine.setAura({tier:1, variant:0, glyph:'✦', color:'#b79bff'});
})();
