(function () {
  function installMemoryStorage(prop) {
    try {
      var s = window[prop];
      var k = '__qe_test__';
      s.setItem(k, '1');
      s.removeItem(k);
    } catch (_) {
      var store = Object.create(null);
      var api = {
        getItem: function (key) {
          key = String(key);
          return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
        },
        setItem: function (key, val) {
          store[String(key)] = String(val);
        },
        removeItem: function (key) {
          delete store[String(key)];
        },
        clear: function () {
          store = Object.create(null);
        },
        key: function (idx) {
          var keys = Object.keys(store);
          return idx >= 0 && idx < keys.length ? keys[idx] : null;
        },
        get length() {
          return Object.keys(store).length;
        }
      };
      try {
        Object.defineProperty(window, prop, { configurable: true, get: function () { return api; } });
      } catch (__) {}
    }
  }
  installMemoryStorage('localStorage');
  installMemoryStorage('sessionStorage');

  function applyRuntimeState(payload) {
    var docs = Array.isArray(payload && payload.documents) ? payload.documents
      : Array.isArray(payload && payload.worldDocuments) ? payload.worldDocuments : [];
    var scenes = docs.filter(function (d) { return d && d.schemaVersion === 'qengine.scene/v1'; });
    var maps = docs.filter(function (d) { return d && d.schemaVersion === 'qengine.map/v1'; });
    var levels = docs.filter(function (d) { return d && d.schemaVersion === 'qengine.level/v1'; });
    function byId(list, id) {
      for (var i = 0; i < list.length; i++) {
        if (list[i] && list[i].id === id) return list[i];
      }
      return list[0] || null;
    }
    window.QEngineWorld = Object.freeze({
      projectId: (payload && payload.projectId) || '',
      documents: Object.freeze(docs),
      scenes: Object.freeze(scenes),
      maps: Object.freeze(maps),
      levels: Object.freeze(levels),
      getScene: function (id) { return byId(scenes, id); },
      getMap: function (id) { return byId(maps, id); },
      getLevel: function (id) { return byId(levels, id); }
    });
    if (payload && payload.dna) {
      window.QEngineDNA = Object.freeze(payload.dna);
    }
  }
  window.__qengineApplyRuntimeState = applyRuntimeState;

  window.addEventListener('message', function (ev) {
    if (ev.source !== window.parent) return;
    var data = ev.data;
    if (!data || data.type !== 'qengine-hot-reload') return;
    applyRuntimeState(data);
    try {
      window.dispatchEvent(new CustomEvent('qengine:hot-reload', {
        detail: {
          projectId: data.projectId || '',
          worldDocuments: Array.isArray(data.worldDocuments) ? data.worldDocuments : [],
          dna: data.dna || null
        }
      }));
    } catch (_) {}
  });

  function postLog(level, msg) {
    try {
      window.parent.postMessage({
        type: 'qengine-runtime-log',
        level: level,
        message: String(msg || '').slice(0, 400)
      }, '*');
    } catch (_) {}
  }

  ['log', 'info', 'warn', 'error'].forEach(function (method) {
    try {
      var orig = console[method];
      console[method] = function () {
        var text = Array.prototype.slice.call(arguments).map(function (a) {
          return typeof a === 'object' ? JSON.stringify(a) : String(a);
        }).join(' ');
        postLog(method === 'warn' ? 'warn' : method === 'error' ? 'error' : 'info', text);
        if (typeof orig === 'function') return orig.apply(console, arguments);
      };
    } catch (_) {}
  });

  window.addEventListener('error', function (ev) {
    var message = ev && ev.message ? String(ev.message) : 'Runtime error';
    try {
      window.parent.postMessage({
        type: 'qengine-runtime-error',
        message: message
      }, '*');
    } catch (_) {}
  });

  window.addEventListener('unhandledrejection', function (ev) {
    var reason = ev && ev.reason ? (ev.reason.message || String(ev.reason)) : 'Unhandled promise rejection';
    try {
      window.parent.postMessage({
        type: 'qengine-runtime-error',
        message: String(reason)
      }, '*');
    } catch (_) {}
  });
})();

(() => {
  'use strict';
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  let W = 640, H = 480;

  const TILE = 32;
  const MAP_W = 24, MAP_H = 18;
  // 0 grass, 1 path, 2 tree, 3 water, 4 village floor, 5 wall, 6 roof
  const rawMap = [
    '222222222222222222222222',
    '244444440000022200033302',
    '246666440000002000033302',
    '245445440000000000000002',
    '244114440011111100000202',
    '200100000010000100022202',
    '200111111110000100000002',
    '200000000000220111110002',
    '202200000000220000010002',
    '202200333000000000010002',
    '200000333000002000011102',
    '200000000000002000000102',
    '200022000001111111000102',
    '200022000001000001000102',
    '200000000001000001000002',
    '200000000221000000000002',
    '200000000220000000000002',
    '222222222222222222222222'
  ];
  const map = rawMap.map(r => r.split('').map(Number));

  const STATE = { MENU:'TITLE_MENU', PLAY:'PLAYING', PAUSE:'PAUSED', BATTLE:'BATTLE', OVER:'GAME_OVER' };
  let state = STATE.MENU;
  let score = 0, fps = 60, frameAcc = 0, frameCount = 0, lastTs = 0;

  const hero = { x:3, y:4, px:3*TILE, py:4*TILE, dir:2, hp:100, maxHp:100, mp:40, maxMp:40, lv:1, xp:0, nextXp:40, atk:18, gold:30, potions:2, crystals:0, steps:0, bossDefeated:false };
  const npcs = [
    { id:'elder', name:'Elder Arin', x:5, y:3, color:'#f5c542', text:'Kumpulkan 3 Kristal Cahaya di hutan & tepi danau, lalu kalahkan Guardian Slime di sudut tenggara!' },
    { id:'shop', name:'Pedagang Mira', x:2, y:3, color:'#fb7185', shop:true, text:'Selamat datang! Potion +50 HP seharga 20 Gold. Perisai Cahaya (+6 ATK) seharga 45 Gold.' }
  ];
  let crystals = [
    { x:20, y:2, taken:false },
    { x:3, y:15, taken:false },
    { x:15, y:6, taken:false }
  ];
  const boss = { x:20, y:14, alive:true, name:'Guardian Slime', hp:120, maxHp:120, atk:14, xp:90, gold:120 };
  let battle = null;
  let floaters = [];
  const particles = Array.from({length:48}, () => ({a:false,x:0,y:0,vx:0,vy:0,l:0,c:'#fff'}));
  let dlgText = '', dlgTimer = 0, dlgFull = '', dlgOpen = false, dlgTitle = '', dlgButtons = [];

  // 3D HRTF Surround Web Audio Engine
  let actx = null, master = null, muted = false, mediaDest = null, ambientNode = null, ambientPan = null, ambientAngle = 0;
  function createReverbIR(context, seconds = 1.6) {
    const len = Math.floor(context.sampleRate * seconds);
    const buf = context.createBuffer(2, len, context.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random()*2 - 1) * Math.pow(1 - i/len, 2.4) * 0.28;
    }
    return buf;
  }
  function initAudio() {
    try {
      if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      actx = new AC();
      const comp = actx.createDynamicsCompressor();
      master = actx.createGain();
      master.gain.value = muted ? 0 : 0.4;
      const conv = actx.createConvolver();
      conv.buffer = createReverbIR(actx, 1.5);
      const revGain = actx.createGain();
      revGain.gain.value = 0.24;
      mediaDest = actx.createMediaStreamDestination();
      master.connect(comp);
      master.connect(conv);
      conv.connect(revGain);
      revGain.connect(comp);
      comp.connect(actx.destination);
      comp.connect(mediaDest);
      if (actx.listener.positionX) {
        actx.listener.positionX.value = 0; actx.listener.positionY.value = 0; actx.listener.positionZ.value = 0;
      }
      // Ambient 3D orbiting forest chime/wind bed
      const osc = actx.createOscillator();
      osc.type = 'triangle'; osc.frequency.value = 196;
      const og = actx.createGain(); og.gain.value = 0.03;
      ambientPan = actx.createPanner();
      ambientPan.panningModel = 'HRTF';
      ambientPan.distanceModel = 'inverse';
      osc.connect(og); og.connect(ambientPan); ambientPan.connect(master);
      osc.start(); ambientNode = osc;
    } catch (_) {}
  }
  function playSfx(freq, dur = 0.14, type = 'sine', panX = 0, gainVal = 0.16) {
    if (!actx || muted) return;
    try {
      const o = actx.createOscillator();
      const g = actx.createGain();
      const p = actx.createPanner();
      p.panningModel = 'HRTF';
      if (p.positionX) { p.positionX.value = panX; p.positionY.value = 0; p.positionZ.value = -1; }
      else p.setPosition(panX, 0, -1);
      o.type = type; o.frequency.setValueAtTime(freq, actx.currentTime);
      o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.65), actx.currentTime + dur);
      g.gain.setValueAtTime(0.001, actx.currentTime);
      g.gain.linearRampToValueAtTime(gainVal, actx.currentTime + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + dur);
      o.connect(g); g.connect(p); p.connect(master);
      o.start(); o.stop(actx.currentTime + dur + 0.02);
    } catch (_) {}
  }

  function resize() {
    const r = canvas.parentElement.getBoundingClientRect();
    W = Math.max(280, Math.floor(r.width));
    H = Math.max(240, Math.floor(r.height));
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);

  function postScore() {
    try { window.parent.postMessage({ type: 'qengine-score', score: Math.floor(score) }, '*'); } catch (_) {}
  }
  function updateHud() {
    document.getElementById('lv').textContent = hero.lv;
    document.getElementById('hpBar').style.width = `${Math.max(0, Math.min(100, hero.hp/hero.maxHp*100))}%`;
    document.getElementById('hpTxt').textContent = `${Math.max(0, Math.floor(hero.hp))}/${hero.maxHp}`;
    document.getElementById('mpBar').style.width = `${Math.max(0, Math.min(100, hero.mp/hero.maxMp*100))}%`;
    document.getElementById('mpTxt').textContent = `${Math.max(0, Math.floor(hero.mp))}`;
    document.getElementById('gold').textContent = hero.gold;
    document.getElementById('crys').textContent = hero.crystals;
    document.getElementById('pot').textContent = hero.potions;
  }

  function showDialog(title, text, buttons = []) {
    dlgTitle = title; dlgFull = text; dlgText = ''; dlgTimer = 0; dlgOpen = true; dlgButtons = buttons;
    const box = document.getElementById('dialogBox');
    box.classList.add('open');
    document.getElementById('dlgTitle').textContent = title;
    const act = document.getElementById('dlgActions');
    act.innerHTML = '';
    if (!buttons.length) {
      const b = document.createElement('button');
      b.className = 'btn primary'; b.textContent = 'Tutup';
      b.onclick = closeDialog; act.appendChild(b);
    } else {
      buttons.forEach(cfg => {
        const b = document.createElement('button');
        b.className = 'btn ' + (cfg.cls || ''); b.textContent = cfg.label;
        b.onclick = cfg.onClick; act.appendChild(b);
      });
    }
  }
  function closeDialog() {
    dlgOpen = false;
    document.getElementById('dialogBox').classList.remove('open');
  }

  function spawnBurst(x, y, color, count = 12) {
    let n = 0;
    for (const p of particles) {
      if (!p.a) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 25 + Math.random() * 90;
        p.a = true; p.x = x; p.y = y; p.vx = Math.cos(ang)*spd; p.vy = Math.sin(ang)*spd; p.l = 0.5 + Math.random()*0.4; p.c = color;
        if (++n >= count) break;
      }
    }
  }

  function blocked(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return true;
    const t = map[ty][tx];
    if (t === 2 || t === 3 || t === 5 || t === 6) return true;
    return npcs.some(n => n.x === tx && n.y === ty);
  }

  function tryMove(dx, dy) {
    if (state !== STATE.PLAY || dlgOpen) return;
    const nx = hero.x + dx, ny = hero.y + dy;
    if (blocked(nx, ny)) { playSfx(110, 0.06, 'square', dx * 0.6, 0.07); return; }
    hero.x = nx; hero.y = ny; hero.steps++;
    playSfx(280 + (hero.steps%2)*40, 0.05, 'triangle', dx * 0.5, 0.06);

    const cr = crystals.find(c => !c.taken && c.x === hero.x && c.y === hero.y);
    if (cr) {
      cr.taken = true; hero.crystals++; score += 150; postScore();
      playSfx(660, 0.25, 'sine', 0, 0.22); playSfx(990, 0.35, 'triangle', 0.4, 0.16);
      spawnBurst(hero.x*TILE+16, hero.y*TILE+16, '#38bdf8', 18);
      showDialog('Kristal Ditemukan!', `Kamu menemukan Kristal Cahaya (${hero.crystals}/3)! +150 skor.`);
      updateHud(); return;
    }
    if (boss.alive && Math.abs(hero.x - boss.x) <= 1 && Math.abs(hero.y - boss.y) <= 1) {
      startBattle({ ...boss, isBoss: true }); return;
    }
    if (map[hero.y][hero.x] === 0 && hero.steps % 9 === 0 && Math.random() < 0.42) {
      const names = ['Slime Hijau', 'Goblin Daun', 'Kelelawar Kabut'];
      const nm = names[Math.floor(Math.random()*names.length)];
      startBattle({ name: nm, hp: 38 + hero.lv*12, maxHp: 38 + hero.lv*12, atk: 8 + hero.lv*3, xp: 24, gold: 18, isBoss: false });
    }
  }

  function interact() {
    if (state !== STATE.PLAY) return;
    if (dlgOpen) { closeDialog(); return; }
    const near = npcs.find(n => Math.abs(n.x - hero.x) + Math.abs(n.y - hero.y) <= 1);
    if (near) {
      playSfx(520, 0.12, 'triangle', 0, 0.12);
      if (near.shop) {
        showDialog(near.name, near.text, [
          { label:'Beli Potion (20G)', cls:'primary', onClick: () => {
            if (hero.gold >= 20) { hero.gold -= 20; hero.potions++; playSfx(740,0.12,'sine'); updateHud(); showDialog(near.name,'Potion ditambahkan ke tas!'); }
            else showDialog(near.name,'Gold belum cukup.');
          }},
          { label:'Upgrade ATK (45G)', onClick: () => {
            if (hero.gold >= 45) { hero.gold -= 45; hero.atk += 6; playSfx(880,0.2,'triangle'); updateHud(); showDialog(near.name,'Perisai Cahaya dipakai! ATK +6.'); }
            else showDialog(near.name,'Gold belum cukup.');
          }},
          { label:'Tutup', onClick: closeDialog }
        ]);
      } else {
        showDialog(near.name, `${near.text} (Kristal: ${hero.crystals}/3, Boss: ${boss.alive?'Belum':'Terkalahkan'})`);
      }
    }
  }

  function startBattle(enemy) {
    state = STATE.BATTLE; battle = { enemy, turn: 'player', shake: 0 };
    playSfx(180, 0.28, 'sawtooth', 0, 0.18);
    renderBattleDialog();
  }
  function addFloater(txt, x, y, color) { floaters.push({ txt, x, y, color, l: 0.9 }); }
  function renderBattleDialog() {
    if (!battle) return;
    const e = battle.enemy;
    showDialog(`⚔️ ${e.name}`, `HP Musuh: ${Math.max(0,e.hp)}/${e.maxHp} · Pilih aksi giliranmu:`, [
      { label:'Attack', cls:'primary', onClick: () => battleTurn('atk') },
      { label:'Fire (10 MP)', onClick: () => battleTurn('fire') },
      { label:`Heal (${hero.potions})`, onClick: () => battleTurn('heal') },
      { label:'Run', cls:'danger', onClick: () => battleTurn('run') }
    ]);
  }
  function battleTurn(cmd) {
    if (!battle || battle.turn !== 'player') return;
    const e = battle.enemy;
    if (cmd === 'run') {
      if (e.isBoss) { showDialog('⚔️ '+e.name, 'Tidak bisa kabur dari Guardian Slime!', [{label:'Lawan!', cls:'primary', onClick: renderBattleDialog}]); return; }
      playSfx(240, 0.18, 'triangle'); closeDialog(); battle = null; state = STATE.PLAY; return;
    }
    if (cmd === 'atk') {
      const dmg = Math.floor(hero.atk * (0.85 + Math.random()*0.3));
      e.hp -= dmg; battle.shake = 0.2; playSfx(320, 0.14, 'square', 0.5, 0.18);
      addFloater(`-${dmg}`, W*0.5, H*0.36, '#fde047');
    } else if (cmd === 'fire') {
      if (hero.mp < 10) { addFloater('MP kurang!', W*0.5, H*0.44, '#38bdf8'); return; }
      hero.mp -= 10; const dmg = Math.floor(hero.atk * 1.9);
      e.hp -= dmg; battle.shake = 0.28; playSfx(540, 0.26, 'sawtooth', 0.6, 0.2);
      addFloater(`🔥-${dmg}`, W*0.5, H*0.34, '#fb923c');
    } else if (cmd === 'heal') {
      if (hero.potions <= 0) { addFloater('Habis!', W*0.5, H*0.44, '#fb7185'); return; }
      hero.potions--; const h = 50; hero.hp = Math.min(hero.maxHp, hero.hp + h);
      playSfx(640, 0.22, 'sine', -0.4, 0.18); addFloater(`+${h} HP`, W*0.5, H*0.5, '#a4f36c');
    }
    updateHud();
    if (e.hp <= 0) {
      hero.xp += e.xp; hero.gold += e.gold; score += e.isBoss ? 500 : 80;
      while (hero.xp >= hero.nextXp) {
        hero.xp -= hero.nextXp; hero.lv++; hero.nextXp = Math.floor(hero.nextXp * 1.35);
        hero.maxHp += 20; hero.hp = hero.maxHp; hero.maxMp += 8; hero.mp = hero.maxMp; hero.atk += 5;
        playSfx(880, 0.3, 'triangle');
      }
      if (e.isBoss) { boss.alive = false; hero.bossDefeated = true; }
      postScore(); updateHud();
      const won = hero.bossDefeated && hero.crystals >= 3;
      closeDialog(); battle = null;
      if (won) finishGame('Kemenangan Sempurna!', `Semua 3 Kristal terkumpul & Guardian Slime dikalahkan! LV ${hero.lv} · Skor ${score}.`);
      else { state = STATE.PLAY; showDialog('Menang!', `Mengalahkan ${e.name}! +${e.xp} XP, +${e.gold} Gold.`); }
      return;
    }
    // Enemy turn
    const edmg = Math.max(4, Math.floor(e.atk * (0.8 + Math.random()*0.4) - hero.lv));
    hero.hp -= edmg; battle.shake = 0.22; playSfx(130, 0.18, 'sawtooth', -0.6, 0.2);
    addFloater(`-${edmg}`, W*0.5, H*0.52, '#fb7185');
    updateHud();
    if (hero.hp <= 0) {
      closeDialog(); battle = null;
      finishGame('Tumbang di Pertarungan', `Skor akhir ${score} · LV ${hero.lv} · Kristal ${hero.crystals}/3.`);
      return;
    }
    renderBattleDialog();
  }

  function finishGame(title, stats) {
    state = STATE.OVER;
    document.getElementById('endTitle').textContent = title;
    document.getElementById('endStats').textContent = stats;
    document.getElementById('endOverlay').classList.remove('hidden');
  }
  function resetGame() {
    Object.assign(hero, { x:3, y:4, px:3*TILE, py:4*TILE, hp:100, maxHp:100, mp:40, maxMp:40, lv:1, xp:0, nextXp:40, atk:18, gold:30, potions:2, crystals:0, steps:0, bossDefeated:false });
    crystals = [{x:20,y:2,taken:false},{x:3,y:15,taken:false},{x:15,y:6,taken:false}];
    boss.alive = true; score = 0; battle = null; closeDialog(); updateHud();
    document.getElementById('endOverlay').classList.add('hidden');
    document.getElementById('menuOverlay').classList.add('hidden');
    state = STATE.PLAY;
  }

  function saveLocal() {
    try {
      localStorage.setItem('lumina_tales_save', JSON.stringify({ hero, crystals, bossAlive: boss.alive, score }));
      showDialog('Tersimpan', 'Progres berhasil disimpan secara lokal.');
    } catch (_) { showDialog('Save Info', 'Penyimpanan sandbox terbatas; progres tetap aktif di sesi ini.'); }
  }
  function loadLocal() {
    try {
      const raw = localStorage.getItem('lumina_tales_save');
      if (!raw) { showDialog('Info', 'Belum ada data save tersimpan.'); return; }
      const d = JSON.parse(raw);
      Object.assign(hero, d.hero); crystals = d.crystals || crystals; boss.alive = Boolean(d.bossAlive); score = d.score || 0;
      document.getElementById('menuOverlay').classList.add('hidden'); updateHud(); state = STATE.PLAY;
    } catch (_) { resetGame(); }
  }

  // WebP Snapshot & Muxed WebM Recorder
  let recorder = null, recChunks = [];
  document.getElementById('btnSnap').onclick = () => {
    try {
      canvas.toBlob(blob => {
        if (!blob) return;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = 'lumina-tales.webp'; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      }, 'image/webp', 0.88);
    } catch (_) {}
  };
  document.getElementById('btnRec').onclick = (e) => {
    initAudio();
    if (recorder && recorder.state === 'recording') { recorder.stop(); e.target.textContent = 'REC'; return; }
    try {
      const stream = canvas.captureStream(30);
      if (mediaDest) mediaDest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
      const mime = ['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(m => MediaRecorder.isTypeSupported?.(m)) || '';
      recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      recChunks = [];
      recorder.ondataavailable = ev => { if (ev.data.size) recChunks.push(ev.data); };
      recorder.onstop = () => {
        const b = new Blob(recChunks, { type: mime || 'video/webm' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'lumina-tales.webm'; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      };
      recorder.start(); e.target.textContent = 'STOP';
    } catch (_) { e.target.textContent = 'N/A'; }
  };

  document.getElementById('btnStart').onclick = () => { initAudio(); resetGame(); };
  document.getElementById('btnLoad').onclick = () => { initAudio(); loadLocal(); };
  document.getElementById('btnReplay').onclick = () => { initAudio(); resetGame(); };
  document.getElementById('btnMute').onclick = (e) => {
    muted = !muted; if (master) master.gain.value = muted ? 0 : 0.4;
    e.target.textContent = muted ? 'OFF' : 'SFX';
  };
  document.getElementById('btnPause').onclick = () => {
    if (state === STATE.PLAY) { state = STATE.PAUSE; showDialog('Dijeda', 'Permainan dijeda.', [{label:'Lanjut', cls:'primary', onClick:()=>{state=STATE.PLAY;closeDialog();}}]); }
    else if (state === STATE.PAUSE) { state = STATE.PLAY; closeDialog(); }
  };
  document.getElementById('btnInv').onclick = () => {
    if (state !== STATE.PLAY) return;
    if (hero.potions > 0 && hero.hp < hero.maxHp) { hero.potions--; hero.hp = Math.min(hero.maxHp, hero.hp+50); playSfx(640,0.2,'sine'); updateHud(); showDialog('Tas', 'Meminum Potion! +50 HP.'); }
    else showDialog('Tas', `Potion: ${hero.potions} · ATK: ${hero.atk} · Kristal: ${hero.crystals}/3.`);
  };
  document.getElementById('btnAct').onclick = () => { initAudio(); interact(); };
  document.getElementById('btnSave').onclick = saveLocal;

  document.querySelectorAll('[data-dir]').forEach(btn => {
    btn.addEventListener('pointerdown', ev => {
      ev.preventDefault(); initAudio();
      const [dx, dy] = btn.dataset.dir.split(',').map(Number);
      tryMove(dx, dy);
    });
  });
  window.addEventListener('keydown', e => {
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') tryMove(0, -1);
    else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') tryMove(0, 1);
    else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') tryMove(-1, 0);
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') tryMove(1, 0);
    else if (e.key === 'Enter' || e.key === ' ') { initAudio(); interact(); }
  });

  function drawWorld(t) {
    const camX = hero.px - W/2 + TILE/2;
    const camY = hero.py - H/2 + TILE/2;
    ctx.fillStyle = '#0c141d'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(-camX, -camY);
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const tile = map[y][x], px = x*TILE, py = y*TILE;
        if (tile === 0) { ctx.fillStyle = (x+y)%2?'#1f4d36':'#1a422f'; ctx.fillRect(px,py,TILE,TILE); }
        else if (tile === 1) { ctx.fillStyle = '#9b7f55'; ctx.fillRect(px,py,TILE,TILE); }
        else if (tile === 2) { ctx.fillStyle = '#153626'; ctx.fillRect(px,py,TILE,TILE); ctx.fillStyle = '#2d6a4f'; ctx.beginPath(); ctx.arc(px+16,py+14,13,0,Math.PI*2); ctx.fill(); ctx.fillStyle='#5c3d2e'; ctx.fillRect(px+13,py+22,6,8); }
        else if (tile === 3) { ctx.fillStyle = '#1d4ed8'; ctx.fillRect(px,py,TILE,TILE); ctx.fillStyle = 'rgba(186,230,253,.35)'; ctx.fillRect(px+4+Math.sin(t*2+x)*3,py+10,14,3); }
        else if (tile === 4) { ctx.fillStyle = '#6b5b4b'; ctx.fillRect(px,py,TILE,TILE); }
        else if (tile === 5) { ctx.fillStyle = '#cbd5e1'; ctx.fillRect(px,py,TILE,TILE); ctx.fillStyle='#475569'; ctx.fillRect(px+2,py+2,28,12); }
        else if (tile === 6) { ctx.fillStyle = '#991b1b'; ctx.fillRect(px,py,TILE,TILE); ctx.fillStyle='#dc2626'; ctx.fillRect(px,py,TILE,10); }
      }
    }
    // Crystals
    crystals.forEach(c => {
      if (c.taken) return;
      const cx = c.x*TILE+16, cy = c.y*TILE+16+Math.sin(t*4+c.x)*3;
      ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.moveTo(cx,cy-10); ctx.lineTo(cx+8,cy); ctx.lineTo(cx,cy+10); ctx.lineTo(cx-8,cy); ctx.closePath(); ctx.fill();
    });
    // NPCs
    npcs.forEach(n => {
      ctx.fillStyle = n.color; ctx.fillRect(n.x*TILE+8, n.y*TILE+8, 16, 20);
      ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(n.x*TILE+16, n.y*TILE+10, 6, 0, Math.PI*2); ctx.fill();
    });
    // Boss
    if (boss.alive) {
      const bx = boss.x*TILE+16, by = boss.y*TILE+16+Math.sin(t*5)*2;
      ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(bx, by, 14, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#ecfccb'; ctx.fillRect(bx-6, by-4, 4, 4); ctx.fillRect(bx+3, by-4, 4, 4);
    }
    // Hero
    ctx.fillStyle = '#38bdf8'; ctx.fillRect(hero.px+8, hero.py+10, 16, 18);
    ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(hero.px+16, hero.py+9, 7, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#a4f36c'; ctx.fillRect(hero.px+22, hero.py+8, 4, 14);
    // Particles
    for (const p of particles) {
      if (!p.a) continue;
      ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, 4, 4);
    }
    ctx.restore();
  }

  function drawBattle(t) {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#0f172a'); grad.addColorStop(0.55, '#1e3a5f'); grad.addColorStop(1, '#14532d');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    const sx = battle?.shake > 0 ? (Math.random()-0.5)*10 : 0;
    ctx.save(); ctx.translate(sx, 0);
    const e = battle.enemy;
    ctx.fillStyle = e.isBoss ? '#4ade80' : '#22c55e';
    ctx.beginPath(); ctx.arc(W*0.5, H*0.36 + Math.sin(t*4)*5, e.isBoss?44:30, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#0f172a'; ctx.fillRect(W*0.5-14, H*0.34, 8, 8); ctx.fillRect(W*0.5+6, H*0.34, 8, 8);
    ctx.restore();
  }

  function loop(now) {
    const dt = Math.min((now - (lastTs || now)) / 1000, 0.05); lastTs = now;
    frameAcc += dt; frameCount++; if (frameAcc >= 0.5) { fps = Math.round(frameCount / frameAcc); frameAcc = 0; frameCount = 0; }
    ambientAngle += dt * 0.45;
    if (ambientPan && ambientPan.positionX) {
      ambientPan.positionX.value = Math.sin(ambientAngle) * 3;
      ambientPan.positionZ.value = Math.cos(ambientAngle) * 3;
    }
    hero.px += (hero.x*TILE - hero.px) * Math.min(1, dt * 14);
    hero.py += (hero.y*TILE - hero.py) * Math.min(1, dt * 14);
    for (const p of particles) { if (p.a) { p.x += p.vx*dt; p.y += p.vy*dt; p.l -= dt; if (p.l <= 0) p.a = false; } }
    if (battle && battle.shake > 0) battle.shake -= dt;
    if (dlgOpen && dlgText.length < dlgFull.length) {
      dlgTimer += dt * 65; dlgText = dlgFull.slice(0, Math.floor(dlgTimer));
      document.getElementById('dlgText').textContent = dlgText;
    }

    if (state === STATE.BATTLE && battle) drawBattle(now/1000);
    else drawWorld(now/1000);

    floaters = floaters.filter(f => {
      f.y -= dt * 36; f.l -= dt;
      ctx.fillStyle = f.color; ctx.font = 'bold 18px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(f.txt, f.x, f.y);
      return f.l > 0;
    });
    requestAnimationFrame(loop);
  }

  window.QEngineAV = { version: '1.1', renderer: 'canvas2d', get muted(){ return muted; }, getStats: () => ({ score, state, fps }) };
  resize(); updateHud(); requestAnimationFrame(loop);
})();