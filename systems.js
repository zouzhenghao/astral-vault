'use strict';
/* 星渊档案 · 扩展系统
   玩法侧：十连批次、定向深潜、节拍共鸣、变异谱系、碎片熔铸、收藏阶梯、
   演出速览、种子回放、光环陈列、纪元轮换、星渊手记、纪录板、每日星象、
   战绩卡、隐藏称号、音乐图鉴、自定义混音。
   全部纯 localStorage，无后端、无付费，只读 AV.game 受控接口。 */
window.AV = window.AV || {};
AV.systems = (function () {
  const G = () => AV.game, S = () => G().state;
  const $ = id => document.getElementById(id);
  const KEY = 'astral-vault/systems';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const num = (v, d = 0) => Number.isFinite(v) ? v : d;

  /* ---------- 独立持久化：不污染主存档结构 ---------- */
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || '{}');
      return {
        combo: clamp(Math.floor(num(s.combo)), 0, 9999),        /* 节拍共鸣累计 */
        spectrums: Array.isArray(s.spectrums) ? s.spectrums.filter(x => Number.isInteger(x) && x >= 0 && x <= 5).slice(0, 6) : [],
        fusion: (s.fusion && typeof s.fusion === 'object') ? s.fusion : {},  /* tier -> 品阶 */
        journal: Array.isArray(s.journal) ? s.journal.filter(x => typeof x === 'string').slice(0, 40) : [],
        titles: Array.isArray(s.titles) ? s.titles.filter(x => typeof x === 'string') : [],
        mix: (s.mix && typeof s.mix === 'object') ? s.mix : null,
        epochSeen: typeof s.epochSeen === 'string' ? s.epochSeen : '',
        lastReplay: (s.lastReplay && typeof s.lastReplay === 'object') ? s.lastReplay : null,
        mission: (s.mission && typeof s.mission === 'object') ? s.mission : null,
        resonanceSeen: Array.isArray(s.resonanceSeen) ? s.resonanceSeen.filter(x => typeof x === 'string').slice(0, 16) : []
      };
    } catch {
      return {combo:0, spectrums:[], fusion:{}, journal:[], titles:[], mix:null, epochSeen:'', lastReplay:null,
        mission:null, resonanceSeen:[]};
    }
  }
  let X = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(X)); } catch {} }

  /* ---------- 每日委托：按本地日期刷新，完成后领取星尘 / 星辉碎片 ---------- */
  const MISSIONS = [
    {id:'rolls',     name:'持续观测', desc:'今日完成 10 次自然抽取',   target:10, metric:'rolls',     reward:{dust:300},  glyph:'✧'},
    {id:'discover',  name:'新光谱',   desc:'今日发现 3 种新光环',     target:3,  metric:'newCards',  reward:{shards:20}, glyph:'❖'},
    {id:'tide',      name:'守候星潮', desc:'今日见证 1 次星潮降临',   target:1,  metric:'tides',     reward:{dust:600},  glyph:'≈'},
    {id:'echo',      name:'微光守望', desc:'今日触发 1 次微光回响',   target:1,  metric:'echoes',    reward:{shards:30}, glyph:'✦'},
    {id:'mutation',  name:'变异档案', desc:'今日观测 1 枚变异光环',   target:1,  metric:'mutations', reward:{dust:900},  glyph:'◈'},
    {id:'epic',      name:'高档信号', desc:'今日见证 1 次史诗及以上', target:1,  metric:'epics',     reward:{shards:45}, glyph:'✵'}
  ];
  const METRICS = MISSIONS.map(m => m.metric);
  function dayKey(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function missionState() {
    const date = dayKey();
    if (!X.mission || X.mission.date !== date) {
      X.mission = {date, p:Object.fromEntries(METRICS.map(k => [k, 0])), claimed:{}};
      save();
      return X.mission;
    }
    const m = X.mission;
    if (!m.p || typeof m.p !== 'object') m.p = {};
    if (!m.claimed || typeof m.claimed !== 'object') m.claimed = {};
    for (const k of METRICS) m.p[k] = clamp(Math.floor(num(m.p[k])), 0, 9999);
    return m;
  }
  function missionText(def, m) {
    const v = clamp(Math.floor(num(m.p[def.metric])), 0, def.target);
    const reward = def.reward.dust ? `星尘 +${def.reward.dust}` : `星辉碎片 +${def.reward.shards}`;
    return `${v} / ${def.target} · ${reward}`;
  }
  /* 由 game.js 在每次自然抽取结算后调用一次；试看与外挂注入不会进入这里 */
  function onRoll(info = {}) {
    const m = missionState();
    const card = info.card || {};
    const gains = {
      rolls:1,
      newCards:info.isNew ? 1 : 0,
      tides:info.tideStart ? 1 : 0,
      echoes:num(info.echoGift) > 0 ? 1 : 0,
      mutations:num(card.mut) > 0 ? 1 : 0,
      epics:num(card.tier) >= 3 ? 1 : 0
    };
    for (const k of METRICS) m.p[k] = Math.min(9999, Math.floor(num(m.p[k])) + gains[k]);
    save();
    renderMissions();
    checkResonance();
  }
  function claimMission(id) {
    const def = MISSIONS.find(x => x.id === id);
    if (!def) return;
    const m = missionState();
    if (m.claimed[id]) { G().toast('今日委托已领取'); return; }
    if (num(m.p[def.metric]) < def.target) { G().toast(`委托未完成 · ${missionText(def, m)}`); AV.audio.ui('deny'); return; }
    m.claimed[id] = true;
    const st = S();
    if (def.reward.dust) st.dust += def.reward.dust;
    if (def.reward.shards) st.shards += def.reward.shards;
    save(); G().save(); G().renderHUD(); G().renderBless();
    AV.audio.milestone();
    G().toast(`委托完成 · ${def.name} · ${def.reward.dust ? `星尘 +${def.reward.dust}` : `星辉碎片 +${def.reward.shards}`}`);
    renderMissions();
  }
  function renderMissions() {
    const el = $('sys-missions'); if (!el) return;
    const m = missionState();
    const head = document.createElement('small'); head.className = 'sys-note';
    const done = MISSIONS.filter(d => m.claimed[d.id]).length;
    head.textContent = `本地日期 ${m.date} · 今日已领取 ${done}/${MISSIONS.length} · 每天 00:00 自动刷新`;
    const list = document.createElement('div'); list.className = 'quest-list';
    for (const def of MISSIONS) {
      const v = clamp(Math.floor(num(m.p[def.metric])), 0, def.target);
      const claimed = !!m.claimed[def.id], ready = v >= def.target;
      const row = document.createElement('div'); row.className = 'quest-row' + (claimed ? ' done' : ready ? ' ready' : '');
      const icon = document.createElement('span'); icon.className = 'quest-icon'; icon.textContent = def.glyph;
      const main = document.createElement('div'); main.className = 'quest-main';
      const name = document.createElement('b'); name.textContent = def.name;
      const desc = document.createElement('small'); desc.textContent = def.desc;
      const bar = document.createElement('div'); bar.className = 'quest-bar';
      const fill = document.createElement('i'); fill.style.width = `${(v / def.target) * 100}%`; bar.append(fill);
      main.append(name, desc, bar);
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'quest-claim';
      btn.textContent = claimed ? '已领取' : ready ? '领取' : missionText(def, m);
      btn.disabled = claimed || !ready;
      btn.addEventListener('click', () => claimMission(def.id));
      row.append(icon, main, btn); list.append(row);
    }
    el.replaceChildren(head, list);
  }

  /* ---------- 星图共鸣：收集组合解锁常驻星尘加成与舞台星环 ---------- */
  const CONSTELLATIONS = [
    {id:'genesis', name:'创世四重', glyph:'✧', color:'#ffd58a', desc:'集齐尘埃 / 辉石 / 极光 / 星云各 1 种',
      test:() => [0,1,2,3].every(t => Object.keys(S().counts).some(id => id.startsWith(`${t}:`)))},
    {id:'corona', name:'日冕双生', glyph:'☼', color:'#ffb85c', desc:'恒星档收集 3 种不同变体',
      test:() => Object.keys(S().counts).filter(id => id.startsWith('4:')).length >= 3},
    {id:'spectrum', name:'万象谱系', glyph:'◈', color:'#7fe9ff', desc:'任意档位集齐 5 种变异',
      test:() => Array.from({length:10}, (_, i) => i).some(i => spectrumState(i).complete)},
    {id:'depth', name:'深层回响', glyph:'◎', color:'#b79bff', desc:'抵达星渊 / 永夜 / 寂灭各至少 1 层',
      test:() => [6,7,8].every(t => Object.keys(S().counts).some(id => id.startsWith(`${t}:`)))},
    {id:'omega', name:'终焉加冕', glyph:'✶', color:'#fff0c9', desc:'见证终焉光环',
      test:() => Object.keys(S().counts).some(id => id.startsWith('9:'))}
  ];
  function completedConstellations() { return CONSTELLATIONS.filter(c => c.test(S())); }
  /* 每完成一组，星尘收益 +2%（最多 +10%）；不改概率池，作为收藏的长线回报 */
  function resonanceMult() { return 1 + .02 * completedConstellations().length; }
  let resFlareTimer = 0;
  function renderResonance(flare = false) {
    const el = $('resonance'); if (!el) return;
    const done = completedConstellations();
    el.hidden = done.length === 0;
    if (!done.length) return;
    const last = done[done.length - 1];
    el.dataset.count = String(done.length);
    el.style.setProperty('--res-color', last.color);
    const b = el.querySelector('b'); if (b) b.textContent = last.glyph;
    el.title = `星图共鸣 ${done.length}/5 · ${done.map(c => c.name).join(' / ')}`;
    if (flare) {
      clearTimeout(resFlareTimer);
      el.classList.remove('flare'); void el.offsetWidth; el.classList.add('flare');
      resFlareTimer = setTimeout(() => el.classList.remove('flare'), 1200);
    }
  }
  function renderConstellations() {
    const el = $('sys-constellations'); if (!el) return;
    const done = completedConstellations(), ids = new Set(done.map(c => c.id));
    const list = document.createElement('div'); list.className = 'con-grid';
    for (const c of CONSTELLATIONS) {
      const on = ids.has(c.id);
      const row = document.createElement('div'); row.className = 'con-row' + (on ? ' done' : '');
      row.style.setProperty('--rc', c.color);
      const icon = document.createElement('span'); icon.className = 'con-glyph'; icon.textContent = c.glyph;
      const body = document.createElement('div');
      const name = document.createElement('b'); name.textContent = c.name;
      const desc = document.createElement('small'); desc.textContent = c.desc;
      body.append(name, desc); row.append(icon, body); list.append(row);
    }
    const note = document.createElement('small'); note.className = 'sys-note';
    note.textContent = `已完成 ${done.length}/${CONSTELLATIONS.length} 组 · 每组让所有星尘收益 +2% · 舞台星环随组数增强`;
    el.replaceChildren(list, note);
  }
  function checkResonance(silent = false) {
    const done = completedConstellations();
    let changed = false;
    for (const c of done) {
      if (!X.resonanceSeen.includes(c.id)) {
        X.resonanceSeen.push(c.id); changed = true;
        if (!silent) { G().toast(`星图共鸣 · ${c.name} · 星尘收益 +2%`); AV.audio.milestone(); }
      }
    }
    if (changed) save();
    renderConstellations(); renderResonance(!silent && changed);
  }

  /* ---------- 纪元：本地「赛季」，按月份确定性轮换 ---------- */
  const EPOCHS = [
    {name:'静默纪', tone:'临界静默', target:5, desc:'观测神话及以上光环'},
    {name:'棱镜纪', tone:'色散之月', target:1, desc:'集齐任意变异光环'},
    {name:'深潜纪', tone:'无底之环', target:6, desc:'抵达第 3 层以上深层'},
    {name:'永夜纪', tone:'冷光长夜', target:7, desc:'观测永夜及以上光环'},
    {name:'加冕纪', tone:'终焉之环', target:9, desc:'见证终焉光环'}
  ];
  function epochNow() {
    const d = new Date();
    return EPOCHS[(d.getFullYear() * 12 + d.getMonth()) % EPOCHS.length];
  }
  function epochProgress() {
    const ep = epochNow(), st = S();
    const done = Object.keys(st.counts).some(id => {
      const tier = Number(id.split(':')[0]), depth = tier >= 6 ? Number(id.split(':')[1]) : 0;
      if (ep.target === 1) return Number(id.split(':')[2] || 0) > 0;
      return tier >= ep.target && (ep.target < 6 || depth >= 3);
    });
    return {ep, done};
  }

  /* ---------- 变异谱系：同档集齐 5 种变异 ---------- */
  function spectrumState(tier) {
    const st = S(), have = new Set();
    for (const id of Object.keys(st.counts)) {
      const [t, , m] = id.split(':');
      if (Number(t) === tier && Number(m || 0) > 0) have.add(Number(m));
    }
    return {have, complete: have.size >= 5, count: have.size};
  }
  function renderSpectrums() {
    const el = $('sys-spectrum'); if (!el) return;
    const G2 = G();
    el.replaceChildren(...G2.tiers.map((t, i) => {
      const sp = spectrumState(i);
      const row = document.createElement('div');
      row.className = 'sp-row' + (sp.complete ? ' done' : '');
      row.style.setProperty('--tier', t.color);
      const name = document.createElement('span'); name.className = 'sp-name'; name.textContent = `${t.name}谱系`;
      const pips = document.createElement('span'); pips.className = 'sp-pips';
      for (let m = 1; m <= 5; m++) {
        const p = document.createElement('i');
        p.className = sp.have.has(m) ? 'on' : '';
        p.title = G2.MUTATIONS[m].name;
        pips.append(p);
      }
      const lab = document.createElement('small'); lab.textContent = sp.complete ? '已共鸣' : `${sp.count}/5`;
      row.append(name, pips, lab); return row;
    }));
  }

  /* ---------- 碎片熔铸：重复光环可熔为碎片，给该档升品阶（仅外观） ---------- */
  function refineTier(tier) {
    const st = S(), cost = 20 + tier * 40;
    if (st.shards < cost) { G().toast(`星辉碎片不足 · 需要 ${cost}`); AV.audio.ui('deny'); return; }
    if (!spectrumState(tier).count) { G().toast('先发现该档的变异光环'); AV.audio.ui('deny'); return; }
    const cur = X.fusion[tier] || 0;
    if (cur >= 5) { G().toast('该档品阶已满'); return; }
    st.shards -= cost; X.fusion[tier] = cur + 1; save(); G().save();
    G().toast(`${G().tiers[tier].name} 品阶提升至 ${cur + 1}`);
    AV.audio.bless(); renderFusion();
  }
  function renderFusion() {
    const el = $('sys-fusion'); if (!el) return;
    const st = S(), G2 = G();
    const info = document.createElement('div'); info.className = 'sys-note';
    info.textContent = `星辉碎片 ${st.shards.toLocaleString('en-US')} · 重复变异光环熔铸可得（每次 +8～40）`;
    const grid = document.createElement('div'); grid.className = 'fusion-grid';
    for (let i = 0; i < 10; i++) {
      const b = document.createElement('button'); b.type = 'button';
      b.className = 'fusion-btn'; b.style.setProperty('--tier', G2.tiers[i].color);
      const lv = X.fusion[i] || 0;
      b.textContent = `${G2.tiers[i].name} · 品阶 ${lv}/5`;
      b.title = `消耗 ${20 + i * 40} 碎片提升品阶（仅光效强度，不改稀有度）`;
      b.addEventListener('click', () => refineTier(i));
      grid.append(b);
    }
    el.replaceChildren(info, grid);
  }

  /* ---------- 收藏完成度阶梯 ---------- */
  function renderLadder() {
    const el = $('sys-ladder'); if (!el) return;
    const st = S(), G2 = G();
    const total = 18 + 5 * 6, found = Object.keys(st.counts).length;
    const pct = clamp(found / total, 0, 1);
    const steps = [10, 25, 50, 75, 100];
    const el2 = document.createElement('div'); el2.className = 'ladder-wrap';
    const bar = document.createElement('div'); bar.className = 'ladder-bar';
    const fill = document.createElement('i'); fill.style.width = `${pct * 100}%`; bar.append(fill);
    const labels = document.createElement('div'); labels.className = 'ladder-labels';
    for (const s of steps) {
      const sp = document.createElement('span');
      sp.className = pct * 100 >= s ? 'on' : '';
      sp.textContent = `${s}%`; labels.append(sp);
    }
    const note = document.createElement('small'); note.className = 'sys-note';
    note.textContent = `当前 ${(pct * 100).toFixed(1)}% · 跨过阶梯可获得永久祝福与称号`;
    el2.append(bar, labels, note); el.replaceChildren(el2);
  }

  /* ---------- 定向深潜 ---------- */
  function renderDive() {
    const el = $('sys-dive'); if (!el) return;
    const G2 = G();
    const row = document.createElement('div'); row.className = 'dive-row';
    const sel = document.createElement('select'); sel.setAttribute('aria-label', '深潜目标档位');
    for (let i = 5; i <= 9; i++) {
      const o = document.createElement('option'); o.value = String(i); o.textContent = G2.tiers[i].name; sel.append(o);
    }
    const depth = document.createElement('input'); depth.type = 'text'; depth.inputMode = 'numeric'; depth.value = '1';
    depth.setAttribute('aria-label', '起始层数'); depth.maxLength = 4;
    const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = '启动深潜';
    btn.addEventListener('click', () => {
      const t = Number(sel.value), d = clamp(Math.floor(Number(depth.value) || 1), 1, 99);
      G2.applyDepthBoost(t, d);
    });
    row.append(sel, depth, btn);
    const note = document.createElement('small'); note.className = 'sys-note';
    note.textContent = '消耗星尘把下一抽直接送到指定档位/层。用完即清，不改概率池。';
    el.replaceChildren(row, note);
  }

  /* ---------- 星轨十连进度 ---------- */
  function renderBatch() {
    const el = $('sys-batch-note'); if (!el) return;
    const st = S();
    if (st.batchLeft > 0) el.textContent = `批次进行中 · 剩余 ${st.batchLeft} 抽 · ${st.batchEpic ? '已出史诗以上 ✓' : '尚未出史诗'}`;
    else el.textContent = '未启动 · 点上方按钮开启 10 抽保底批次';
  }

  /* ---------- 演出速览三档 ---------- */
  function renderCutMode() {
    const el = $('sys-cutmode'); if (!el) return;
    const st = S();
    const wrap = document.createElement('div'); wrap.className = 'seg';
    [['完整', 0], ['精简', 1], ['静默', 2]].forEach(([lab, v]) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = lab;
      b.setAttribute('aria-pressed', String(st.cutMode === v));
      b.addEventListener('click', () => {
        st.cutMode = v; G().save(); AV.audio.ui('tick'); renderCutMode();
        G().toast(v === 0 ? '完整演出' : v === 1 ? '精简演出 · 保留揭晓' : '静默演出 · 仅结果');
      });
      wrap.append(b);
    });
    const note = document.createElement('small'); note.className = 'sys-note';
    note.textContent = '神话及以上强制完整演出，保护仪式感底线。';
    el.replaceChildren(wrap, note);
  }

  /* ---------- 自定义混音 ---------- */
  function renderMix() {
    const el = $('sys-mix'); if (!el) return;
    const st = S(), mp = st.mixPrefs;
    const rows = [];
    const mk = (label, key, min, max, step) => {
      const wrap = document.createElement('label'); wrap.className = 'mix-row';
      const span = document.createElement('span'); span.textContent = label;
      const r = document.createElement('input'); r.type = 'range';
      r.min = String(min); r.max = String(max); r.step = String(step); r.value = String(mp[key]);
      const val = document.createElement('b'); val.textContent = mp[key].toFixed(2);
      r.addEventListener('input', () => {
        mp[key] = Number(r.value); val.textContent = mp[key].toFixed(2);
        AV.audio.applyMix(mp); G().save();
      });
      wrap.append(span, r, val); return wrap;
    };
    rows.push(mk('氛围音量', 'bed', 0, 1, .05));
    rows.push(mk('演出强度', 'intensity', .3, 1.5, .05));
    rows.push(mk('叠音密度', 'density', .3, 1.5, .05));
    const note = document.createElement('small'); note.className = 'sys-note';
    note.textContent = '只影响音量与密度，不改变任何稀有度与概率。';
    el.replaceChildren(...rows, note);
    AV.audio.applyMix(mp);
  }

  /* ---------- 音乐图鉴 ---------- */
  function renderMusicCodex() {
    const el = $('sys-music'); if (!el) return;
    const st = S(), G2 = G();
    const seen = new Set(st.seenMusic);
    const list = document.createElement('div'); list.className = 'music-list';
    G2.music.forEach((m, i) => {
      const bed = !!m.bed, unlocked = bed || seen.has(i) || st.heardTitles.includes(m.title);
      const row = document.createElement('div'); row.className = 'music-row' + (unlocked ? '' : ' locked');
      const tag = document.createElement('span'); tag.className = 'music-tag';
      tag.textContent = bed ? '氛围' : m.epic ? '高潮' : '主题';
      const name = document.createElement('b'); name.textContent = unlocked ? m.title : '未解锁曲目';
      const src = document.createElement('small'); src.textContent = unlocked ? (m.vocal ? '含人声' : '纯器乐') : '抽到对应档位解锁';
      row.append(tag, name, src);
      if (unlocked && bed) {
        const play = document.createElement('button'); play.type = 'button'; play.textContent = '播放';
        play.addEventListener('click', () => { AV.audio.setTrack(i); AV.audio.enable(); G().toast(`播放 ${m.title}`); });
        row.append(play);
      }
      list.append(row);
    });
    const note = document.createElement('small'); note.className = 'sys-note';
    note.textContent = `已收录 ${seen.size} 首专属主题曲 · 氛围曲可随时切换`;
    el.replaceChildren(list, note);
  }

  /* ---------- 个人纪录板 ---------- */
  function renderRecords() {
    const el = $('sys-records'); if (!el) return;
    const st = S(), rec = st.records, G2 = G();
    const data = [
      ['首次神话', rec.firstMythic ? `第 ${rec.firstMythic} 抽` : '—'],
      ['最深层级', rec.deepest ? `第 ${rec.deepest} 层` : '—'],
      ['最长连低', `${rec.bestStreak} 抽`],
      ['回响最高', `${rec.echoMax} 档`],
      ['累计抽取', st.total.toLocaleString('en-US')],
      ['今日观测', `${st.dailyCount} 抽`]
    ];
    const grid = document.createElement('div'); grid.className = 'rec-grid';
    for (const [k, v] of data) {
      const c = document.createElement('div'); c.className = 'rec-cell';
      const a = document.createElement('small'); a.textContent = k;
      const b = document.createElement('b'); b.textContent = v;
      c.append(a, b); grid.append(c);
    }
    el.replaceChildren(grid);
  }

  /* ---------- 每日星象 ---------- */
  function renderDaily() {
    const el = $('sys-daily'); if (!el) return;
    const st = S(), G2 = G();
    const ep = epochNow();
    const seed = AV.audio.dailySeed();
    const wrap = document.createElement('div'); wrap.className = 'daily-wrap';
    const day = document.createElement('div'); day.className = 'daily-day';
    day.textContent = `今日星象种子 · ${seed.toString(16).toUpperCase().padStart(8, '0')}`;
    const note = document.createElement('small'); note.className = 'sys-note';
    const best = st.dailyBest ? G2.parseCard(st.dailyBest).title : '尚无高档记录';
    note.textContent = `全服当天种子一致，序列可复现 · 今日第 ${st.dailyCount} 抽 · 最佳：${best}`;
    const share = document.createElement('button'); share.type = 'button'; share.textContent = '复制今日战报';
    share.addEventListener('click', () => {
      const text = `【星渊档案·每日星象】种子 ${seed.toString(16).toUpperCase()} · 今日 ${st.dailyCount} 抽 · 最佳 ${best} · 纪元「${ep.name}」`;
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => G().toast('战报已复制'), () => G().toast(text));
      else G().toast(text);
    });
    wrap.append(day, note, share); el.replaceChildren(wrap);
  }

  /* ---------- 战绩卡（Canvas 导出 PNG） ---------- */
  function shareCard() {
    const st = S(), G2 = G();
    const card = st.equipped ? G2.parseCard(st.equipped) : null;
    const cv = document.createElement('canvas'); cv.width = 720; cv.height = 400;
    const c = cv.getContext('2d');
    c.fillStyle = '#05060d'; c.fillRect(0, 0, 720, 400);
    c.fillStyle = '#f7e6b8'; c.font = 'bold 18px serif'; c.fillText('AURA OBSERVATORY · 星渊档案', 40, 52);
    c.fillStyle = '#8892b8'; c.font = '13px sans-serif';
    c.fillText(`累计 ${st.total} 抽 · 发现 ${Object.keys(st.counts).length} 种 · 星尘 ${st.dust.toLocaleString('en-US')}`, 40, 82);
    if (card) {
      const t = G2.tiers[card.tier];
      c.fillStyle = t.color; c.font = 'bold 44px serif'; c.fillText(card.title, 40, 160);
      c.fillStyle = '#c9d2ee'; c.font = '14px sans-serif';
      c.fillText(`${t.rank} · ${G2.tierOdds(card.tier, card).phrase}`, 40, 192);
    } else { c.fillStyle = '#c9d2ee'; c.font = '20px serif'; c.fillText('尚未装备光环', 40, 160); }
    const rec = st.records;
    c.fillStyle = '#8892b8'; c.font = '13px sans-serif';
    c.fillText(`首次神话 第 ${rec.firstMythic || '—'} 抽 · 最深 第 ${rec.deepest || '—'} 层 · 今日 ${st.dailyCount} 抽`, 40, 250);
    c.fillStyle = '#5b6199'; c.font = '12px sans-serif';
    c.fillText('无账号 · 无付费 · 本机存档 · zouzhenghao.github.io/astral-vault', 40, 360);
    const a = document.createElement('a'); a.download = `astral-vault-${Date.now()}.png`;
    a.href = cv.toDataURL('image/png'); a.click();
    G().toast('战绩卡已导出');
  }

  /* ---------- 星渊手记：随收集解锁的世界观短句 ---------- */
  const LORE = [
    '尘埃记：光起于无声。第一粒尘落下时，观测台还没有名字。',
    '辉石记：蓝潮漫过棱镜，光谱第一次被拆成两种心跳。',
    '极光记：有人在极夜尽头听见了粒子的合唱。',
    '星云记：潮汐云深处，一封来自猎户座的信被拆成七份。',
    '恒星记：双日并悬，金冕加身——那是引力写下的第一句承诺。',
    '奇点记：无光眼睁开时，所有方向都指向同一个中心。',
    '星渊记：越过视界之后，时间开始以层为单位坠落。',
    '永夜记：冷光长夜里，唯一的光是尚未熄灭的观测欲。',
    '寂灭记：回声不是残响，是尚未抵达的未来在倒着说话。',
    '终焉记：当第八环合拢，观测者终于成为了被观测的光。'
  ];
  function renderJournal() {
    const el = $('sys-journal'); if (!el) return;
    const st = S(), G2 = G();
    const unlocked = new Set();
    for (const id of Object.keys(st.counts)) unlocked.add(Number(id.split(':')[0]));
    const list = document.createElement('div'); list.className = 'journal-list';
    LORE.forEach((text, i) => {
      const row = document.createElement('div');
      row.className = 'journal-row' + (unlocked.has(i) ? '' : ' locked');
      const b = document.createElement('b'); b.textContent = unlocked.has(i) ? G2.tiers[i].name + '记' : '未解锁';
      const p = document.createElement('p'); p.textContent = unlocked.has(i) ? text : '发现该档光环后解锁。';
      row.append(b, p); list.append(row);
    });
    el.replaceChildren(list);
  }

  /* ---------- 光环陈列馆：当前装备的只读展示 + 品阶 ---------- */
  function renderGallery() {
    const el = $('sys-gallery'); if (!el) return;
    const st = S(), G2 = G();
    const card = st.equipped ? G2.parseCard(st.equipped) : null;
    const box = document.createElement('div'); box.className = 'gallery-box';
    if (card) {
      const t = G2.tiers[card.tier];
      box.style.setProperty('--tier', t.color);
      const glow = document.createElement('div'); glow.className = 'gallery-glow'; glow.textContent = t.glyph;
      const name = document.createElement('b'); name.textContent = card.title;
      const sub = document.createElement('small');
      sub.textContent = `${t.rank} · 品阶 ${X.fusion[card.tier] || 0}/5 · ${G2.tierOdds(card.tier, card).phrase}`;
      box.append(glow, name, sub);
    } else {
      const empty = document.createElement('div'); empty.className = 'sys-note'; empty.textContent = '装备一枚光环后在陈列馆展示。';
      box.append(empty);
    }
    el.replaceChildren(box);
  }

  /* ---------- 隐藏称号：非酋之光等趣味反向成就 ---------- */
  const TITLES = [
    {id:'glimmer', name:'微光守望者', test:s => s.records.echoMax >= 9},
    {id:'humble', name:'尘埃鉴赏家', test:s => s.total >= 100 && Object.keys(s.counts).length < 8},
    {id:'patient', name:'十抽不悔', test:s => s.total >= 300},
    {id:'alpha', name:'初代观测者', test:s => s.total >= 1000}
  ];
  function checkTitles() {
    const st = S(); let changed = false;
    for (const t of TITLES) if (!X.titles.includes(t.id) && t.test(st)) { X.titles.push(t.id); changed = true; G().toast(`隐藏称号解锁 · ${t.name}`); }
    if (changed) { save(); renderTitles(); }
  }
  function renderTitles() {
    const el = $('sys-titles'); if (!el) return;
    const got = new Set(X.titles);
    const wrap = document.createElement('div'); wrap.className = 'title-list';
    let any = '';
    for (const t of TITLES) {
      const b = document.createElement('span'); b.className = 'title-chip' + (got.has(t.id) ? ' on' : '');
      b.textContent = got.has(t.id) ? t.name : '???'; wrap.append(b);
      if (got.has(t.id)) any = t.name;
    }
    if (any) { S().equipped && null; }
    el.replaceChildren(wrap);
  }

  /* ---------- 节拍共鸣：ROLL 按下时对齐拍点给微奖励 ---------- */
  function onBeatPress() {
    if (!AV.audio.on || !AV.audio.started) return;
    const d = AV.audio.beatDelay();
    if (d > 0 && d < .09) {
      X.combo += 1; save();
      if (X.combo % 10 === 0) {
        S().dust += 5; G().save(); G().renderHUD();
        G().toast(`节拍共鸣 · ${X.combo} 连 · 星尘 +5`);
        AV.audio.dust(6);
      }
    }
  }

  /* ---------- 种子回放：保存最近一次结果，可确定性重演演出 ---------- */
  function captureReplay() {
    const st = S();
    if (!st.history.length) return;
    const h = st.history[0];
    X.lastReplay = {id:h.id, odds:h.odds}; save();
  }
  function replay() {
    if (!X.lastReplay) { G().toast('暂无可回放的记录'); return; }
    const card = G().parseCard(X.lastReplay.id);
    G().preview(card);
    G().toast(`回放 · ${card.title}`);
  }

  /* ---------- 每日危机：新纪元首次进入提示 ---------- */
  function epochKey() { const d = new Date(); return `${d.getFullYear()}-${d.getMonth()}`; }
  function checkEpoch() {
    const key = epochKey();
    if (X.epochSeen !== key) {
      X.epochSeen = key; save();
      G().toast(`新纪元 · ${epochNow().name} · ${epochNow().desc}`);
    }
  }

  /* ---------- 面板构建 ---------- */
  function section(title, note, id) {
    const s = document.createElement('section'); s.className = 'panel sys-panel';
    const h = document.createElement('div'); h.className = 'panel-head';
    const t = document.createElement('h2'); t.textContent = title;
    const n = document.createElement('small'); n.textContent = note;
    h.append(t, n); s.append(h);
    const body = document.createElement('div'); body.className = 'sys-body'; body.id = id;
    s.append(body); return s;
  }
  function build() {
    const host = document.getElementById('systems');
    if (!host) return;
    const panels = [
      section('每日委托', '每天刷新，做完就领', 'sys-missions'),
      section('星图共鸣', '收藏组合的长线回报', 'sys-constellations'),
      section('观测模式', '选择你想要的抽取节奏', 'sys-modes'),
      section('定向深潜', '用星尘买确定性', 'sys-dive'),
      section('变异谱系', '同档集齐五种变异', 'sys-spectrum'),
      section('碎片熔铸', '重复光环的新归宿', 'sys-fusion'),
      section('收藏阶梯', '完成度与永久回报', 'sys-ladder'),
      section('光环陈列馆', '当前装备展示', 'sys-gallery'),
      section('音乐图鉴与混音', '曲目收集与偏好', 'sys-musicwrap')
    ];
    host.replaceChildren(...panels);
    // 模式面板组合
    const modes = $('sys-modes');
    const blab = document.createElement('div'); blab.className = 'sys-label'; blab.textContent = '星轨十连';
    const brw = document.createElement('div'); brw.className = 'dive-row';
    const bbtn = document.createElement('button'); bbtn.type = 'button'; bbtn.textContent = '启动十连批次';
    bbtn.addEventListener('click', () => { if (G().startBatch()) { renderBatch(); } });
    const binfo = document.createElement('small'); binfo.className = 'sys-note'; binfo.id = 'sys-batch-note';
    brw.append(bbtn);
    const bnote = document.createElement('small'); bnote.className = 'sys-note';
    bnote.textContent = '10 抽内至少 1 次史诗以上；只在批次层兜底，不改任何概率。';
    brw.append(binfo);
    const cm = document.createElement('div'); cm.className = 'sys-label'; cm.textContent = '演出速览';
    const cmb = document.createElement('div'); cmb.id = 'sys-cutmode';
    const rlab = document.createElement('div'); rlab.className = 'sys-label'; rlab.textContent = '种子回放';
    const rwb = document.createElement('div'); rwb.className = 'dive-row';
    const rbtn = document.createElement('button'); rbtn.type = 'button'; rbtn.textContent = '重演上一次演出';
    rbtn.addEventListener('click', replay); rwb.append(rbtn);
    const share = document.createElement('button'); share.type = 'button'; share.textContent = '导出战绩卡';
    share.addEventListener('click', shareCard); rwb.append(share);
    modes.append(blab, brw, bnote, cm, cmb, rlab, rwb);
    renderBatch();
    // 音乐面板组合
    const mw = $('sys-musicwrap');
    const ml = document.createElement('div'); ml.className = 'sys-label'; ml.textContent = '曲目图鉴';
    const mlb = document.createElement('div'); mlb.id = 'sys-music';
    const xm = document.createElement('div'); xm.className = 'sys-label'; xm.textContent = '自定义混音';
    const xmb = document.createElement('div'); xmb.id = 'sys-mix';
    mw.append(ml, mlb, xm, xmb);
    // 附加面板：纪录 / 每日 / 手记 / 称号
    const more = [
      section('个人纪录', '和自己的最好成绩竞速', 'sys-records'),
      section('每日星象', '全服同种子，可复现', 'sys-daily'),
      section('星渊手记', '随发现解锁的观测日志', 'sys-journal'),
      section('纪元与称号', '本地赛季与隐藏趣味成就', 'sys-extra')
    ];
    host.append(...more);
    const ex = $('sys-extra');
    const el = document.createElement('div'); el.className = 'sys-label'; el.textContent = '当前纪元';
    const eb = document.createElement('div'); eb.className = 'sys-note';
    const ep = epochProgress(); eb.textContent = `${ep.ep.name} · ${ep.ep.desc} · ${ep.done ? '本纪元目标已达成' : '目标进行中'}`;
    const tl = document.createElement('div'); tl.className = 'sys-label'; tl.textContent = '隐藏称号';
    const tb = document.createElement('div'); tb.id = 'sys-titles';
    ex.append(el, eb, tl, tb);

    renderMissions(); renderSpectrums(); renderFusion(); renderLadder(); renderDive();
    renderCutMode(); renderMix(); renderMusicCodex(); renderRecords();
    renderDaily(); renderJournal(); renderGallery(); renderTitles();
    renderConstellations(); renderResonance();
  }

  /* ---------- 初始化：DOM 挂载 + 事件 ---------- */
  function init() {
    build();
    checkEpoch(); checkTitles(); captureReplay(); checkResonance(true);
    /* ROLL 按下节拍检测：捕获阶段，先于游戏自身处理 */
    const roll = $('btn-roll');
    if (roll) roll.addEventListener('pointerdown', onBeatPress, {capture:true});
    /* 记录回放 + 音乐图鉴：监听状态播报 */
    AV.audio.statusSink(t => {
      if (typeof t === 'string' && t.includes('高潮 ·')) {
        const seen = S().seenMusic;
        G().music.forEach((m, i) => { if (t.includes(m.title) && !seen.includes(i)) seen.push(i); });
        G().save(); renderMusicCodex();
      }
    });
    /* 每抽结束后刷新扩展面板（用轻量轮询 active 释放） */
    let wasActive = false;
    setInterval(() => {
      if (dayKey() !== X.mission?.date) { missionState(); renderMissions(); }
      const a = !!(AV.game && AV.game.active);
      if (wasActive && !a) {
        captureReplay(); checkTitles();
        renderLadder(); renderRecords(); renderDaily(); renderJournal();
        renderSpectrums(); renderGallery(); renderTitles(); renderBatch();
        renderMissions();
      }
      wasActive = a;
    }, 600);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  return {init, renderAll:build, shareCard, replay, onRoll, resonanceMult, renderBatch,
    get data(){return X;}};
})();
