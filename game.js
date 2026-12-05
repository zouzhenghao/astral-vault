'use strict';
/* 星渊档案 · 抽取流程与界面编排 */
(function () {
const $ = id => document.getElementById(id);
const SCALE = 100_000_000;
const tiers = [
  {name:'尘埃', rank:'COMMON',       cn:'普通', color:'#bbc3e0', weight:65_000_000, seconds:.6,  glyph:'✧', names:['微光尘','碎岩','静默冰核'],           score:'尘光',       cut:0},
  {name:'辉石', rank:'UNCOMMON',     cn:'少见', color:'#77b7ff', weight:24_000_000, seconds:.9,  glyph:'◇', names:['磁晶','蓝潮石','共振晶'],               score:'蓝潮',       cut:0},
  {name:'极光', rank:'RARE',         cn:'稀有', color:'#68f4d2', weight:8_000_000,  seconds:1.4, glyph:'❋', names:['极光带','离子羽','光帆'],                 score:'极光之帆',   cut:1},
  {name:'星云', rank:'EPIC',         cn:'史诗', color:'#c597ff', weight:2_500_000,  seconds:2.1, glyph:'✺', names:['潮汐云','紫雾核','脉冲花'],                score:'猎户座来信', cut:1},
  {name:'恒星', rank:'LEGENDARY',    cn:'传说', color:'#ffc66f', weight:450_000,    seconds:3,   glyph:'☉', names:['金冕','双日','焰心'],                     score:'日冕序曲',   cut:2},
  {name:'奇点', rank:'MYTHIC',       cn:'神话', color:'#ff819c', weight:49_999,     seconds:4.5, glyph:'◉', names:['无光眼','坍缩门','逆轨环'],                score:'引力赞歌',   cut:2},
  {name:'星渊', rank:'TRANSCENDENT', cn:'隐藏', color:'#e9daff', weight:1,          seconds:12,  glyph:'✷', names:[],                                      score:'星河重生',   cut:3}
];

/* ---------- 无偏随机 ---------- */
const word = new Uint32Array(1);
function randomInt(max) {
  const limit = 2 ** 32 - (2 ** 32 % max);
  do { crypto.getRandomValues(word); } while (word[0] >= limit);
  return word[0] % max;
}
function rollLuck() { return 1 + randomInt(50); }

/* ---------- 概率池 ---------- */
function weightAt(i, protect, doubled = false) {
  const base = tiers[i].weight + (protect ? (i === 0 ? -10_000_000 : i === 3 ? 10_000_000 : 0) : 0);
  if (!doubled) return base;
  return i === 0 ? 2 * base - SCALE : 2 * base;
}
function effectiveWeight(i, protect, luckValue) {
  const a = weightAt(i, protect), b = weightAt(i, protect, true);
  return (a * (100 - luckValue) + b * luckValue) / 100;
}
function makeCard(tier, variant) {
  const depth = tier === 6 ? BigInt(variant) : 0n;
  return {tier, depth, id:`${tier}:${variant}`,
    title: tier === 6 ? `星渊 · 第 ${depth} 层` : tiers[tier].names[variant]};
}
function drawCard(streak, luckValue) {
  const doubled = luckValue > 0 && randomInt(100) < luckValue;
  let ticket = randomInt(SCALE);
  for (let i = 0; i < tiers.length; i++) {
    ticket -= weightAt(i, streak >= 9, doubled);
    if (ticket < 0) {
      if (i < 6) return makeCard(i, randomInt(tiers[i].names.length));
      let depth = 1n;
      while (randomInt(2) === 1) depth++;
      return makeCard(i, depth);
    }
  }
  throw new RangeError('无效抽卡票号');
}
function nextStreak(streak, card) { return card.tier >= 3 ? 0 : Math.min(9, streak + 1); }

/* 精确分数式：1 in N + 百分比。weight 为该档整档权重；传 card 则算具体卡/层。 */
function oddsParts(weight, card) {
  const tier = card ? card.tier : 0;
  const depth = card?.depth || 0n;
  const variants = card && tier < 6 ? BigInt(tiers[tier].names.length) : 1n;
  const numerator = BigInt(Math.max(1, Math.round(weight * 100)));
  let phrase, pct;
  if (depth > 60n) {
    phrase = `1 in (100,000,000 × 2^${depth}${variants > 1n ? ` × ${variants}` : ''})`;
    const log10 = Math.LOG10E * Math.log(100 / SCALE) - Number(depth) * Math.log10(2) - Math.log10(Number(variants));
    pct = `${Math.pow(10, log10).toExponential(3)}%`;
  } else {
    const D = 100n * BigInt(SCALE) * variants * (1n << depth);
    if (D % numerator === 0n) phrase = `1 in ${(D / numerator).toLocaleString('en-US')}`;
    else {
      const q = D / numerator;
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
const SAVE = 'astral-vault/v2';
function natural(v, d = 0) { return Number.isSafeInteger(v) && v >= 0 ? v : d; }
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE) || '{}');
    const counts = Object.fromEntries(Object.entries(s.counts || {}).filter(([id, n]) =>
      /^(?:[0-5]:[0-2]|6:[1-9]\d*)$/.test(id) && natural(n)));
    return {
      counts, total:natural(s.total),
      streak:Math.min(9, natural(s.streak)),
      luckProgress:Math.min(9, natural(s.luckProgress)),
      luckBase:Number.isInteger(s.luckBase) && s.luckBase >= 1 && s.luckBase <= 50 ? s.luckBase : rollLuck(),
      luckReady:Boolean(s.luckReady),
      reduced:typeof s.reduced === 'boolean' ? s.reduced : matchMedia('(prefers-reduced-motion: reduce)').matches,
      equipped:typeof s.equipped === 'string' && /^(?:[0-5]:[0-2]|6:[1-9]\d*)$/.test(s.equipped) ? s.equipped : null,
      filter:Number.isInteger(s.filter) && s.filter >= -1 && s.filter <= 6 ? s.filter : -1
    };
  } catch {
    return {counts:{}, total:0, streak:0, luckProgress:0, luckBase:rollLuck(), luckReady:false,
      reduced:matchMedia('(prefers-reduced-motion: reduce)').matches, equipped:null, filter:-1};
  }
}
const state = load();
function save() {
  try { localStorage.setItem(SAVE, JSON.stringify(state)); }
  catch { $('live').textContent = '浏览器存储不可用，本次结果仅在当前页面保留'; }
}
function parseCard(id) {
  const [t, v] = id.split(':');
  return makeCard(Number(t), Number(t) === 6 ? BigInt(v) : Number(v));
}

/* ---------- DOM ---------- */
const stage=$('stage'), sky=$('sky'), plateRank=$('plate-rank'), plateName=$('plate-name'),
  plateOdds=$('plate-odds'), cutscene=$('cutscene'), cutFog=$('cut-fog'), cutStar=$('cut-star'),
  cutSymbol=$('cut-symbol'), cutRank=$('cut-rank'), cutName=$('cut-name'), cutOdds=$('cut-odds'),
  cutTrack=$('cut-track'), announce=$('announce'), announceText=$('announce-text'), beam=$('beam'),
  credit=$('credit'), btnSkip=$('btn-skip'), btnRoll=$('btn-roll'), filters=$('filters'),
  collection=$('collection'), presets=$('presets'), oddsTable=$('odds-table');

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
    glyph:t.glyph, color:t.color});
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
    const sm = document.createElement('small'); sm.textContent = i === 6 ? `整档 ${o.phrase}` : o.phrase;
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
  const depthCards = Object.keys(state.counts).filter(k => k.startsWith('6:'))
    .map(k => makeCard(6, k.slice(2))).sort((a, b) => a.depth < b.depth ? -1 : a.depth > b.depth ? 1 : 0);
  if (!depthCards.length) depthCards.push(makeCard(6, 1n));
  const entries = [...catalog, ...depthCards].filter(c => state.filter === -1 || c.tier === state.filter);
  $('archive-note').textContent = `已发现 ${Object.keys(state.counts).length} 种 · 常规 ${catalog.filter(c => state.counts[c.id]).length}/18 · 星渊 ${depthCards.length} 层`;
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
    b.addEventListener('click', () => preview(makeCard(i, i === 6 ? 1n : 0)));
    return b;
  }));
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
const chapterNames = ['临界静默', '引力聚焦', '星门碎裂', '穿越视界', '星河重生'];
const chapterTimes = [0, 1.1, 3.4, 5.6, 8.4];
function hiddenPhase(t) {
  if (t >= 12) return 5;
  let p = 0; for (let i = 0; i < chapterTimes.length; i++) if (t >= chapterTimes[i]) p = i;
  return p;
}
function layerAt(t) { return 2n + BigInt(Math.floor((t - 12) / 1.6)); }
function duration(card) { return card.tier < 6 ? tiers[card.tier].seconds : 12 + Number(card.depth) * 1.6; }

function startCutscene() {
  const {card, odds, demo} = active, t = tiers[card.tier];
  stage.style.setProperty('--aura', t.color);
  stage.dataset.phase = 'cut'; AV.engine.setPhase('cut');
  cutscene.hidden = false; cutscene.dataset.cut = String(t.cut);
  cutscene.style.background = t.cut === 0 ? '#03040ac8' : '#03040a';
  cutFog.style.background = `radial-gradient(circle at 50% 50%, ${t.color} 0%, transparent 62%)`;
  cutStar.style.display = t.cut >= 0 ? '' : 'none';
  cutStar.style.fontSize = t.cut === 0 ? '58px' : '';
  cutSymbol.style.display = t.cut >= 1 ? '' : 'none';
  cutSymbol.textContent = t.glyph;
  cutSymbol.classList.remove('flash'); void cutSymbol.offsetWidth; cutSymbol.classList.add('flash');
  cutRank.textContent = `${t.rank} · ${t.cn}`;
  cutName.textContent = card.title;
  cutOdds.textContent = odds.phrase;
  cutTrack.textContent = `${demo ? '基础概率' : '本次概率'} · ${odds.pct} · 专属揭晓曲 ${t.score}`;
  beam.hidden = t.cut < 2; announce.hidden = t.cut < 2;
  if (t.cut >= 2) {
    announceText.textContent = `[ 观测者 ] 发现了 [ ${card.title} ] · CHANCE OF ${odds.phrase}`;
    AV.engine.burst();
  }
  if (card.tier < 6) AV.audio.reveal(card.tier, t.seconds);
  else AV.audio.hiddenPhase(0, 0n);
}
function animate(now) {
  if (!active) return;
  if (now < active.started) { frame = requestAnimationFrame(animate); return; }
  const t = Math.max(0, (now - active.started) / 1000), card = active.card, tier = tiers[card.tier];
  if (!active.revealing) { active.revealing = true; startCutscene(); }
  if (card.tier === 6 && !state.reduced) {
    const ph = hiddenPhase(t), extra = t >= 12 ? layerAt(t) : 0n;
    if (ph !== active.phase || extra !== active.extra) {
      active.phase = ph; active.extra = extra;
      cutTrack.textContent = ph === 5
        ? `深层回响 · ${extra} / ${card.depth} · 专属曲 ${tier.score}`
        : `${chapterNames[ph]} · 专属曲 ${tier.score}`;
      if (ph >= 4 && !active.cueStarted) {
        active.cueStarted = true; AV.audio.reveal(6, 3.5); AV.engine.burst();
      }
      AV.audio.hiddenPhase(ph, extra);
      if (ph === 5) AV.engine.burst();
    }
  }
  if ((state.reduced && t >= .28) || t >= duration(card)) { finish(); return; }
  frame = requestAnimationFrame(animate);
}
function finish() {
  if (!active) return;
  cancelAnimationFrame(frame);
  AV.audio.stopAll();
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
    revealing:false, phase:-1, extra:0n, cueStarted:false};
  stage.dataset.phase = 'roll'; AV.engine.setPhase('roll');
  busy(true);
  plateRank.textContent = 'SIGNAL'; plateName.textContent = '正在解析光谱';
  plateOdds.textContent = '等待下一拍…';
  frame = requestAnimationFrame(animate);
}
function drawOnce() {
  if (active) return;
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
  const v = $('depth').value.trim();
  if (!/^[1-9]\d*$/.test(v)) { $('depth-error').textContent = '请输入大于 0 的整数'; return; }
  $('depth-error').textContent = '';
  preview(makeCard(6, BigInt(v)));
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
renderHUD(); renderOddsTable(); renderFilters(); renderPresets(); renderCollection();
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
