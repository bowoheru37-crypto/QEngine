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
  const MAP_S = 16;
  const map = [
    '1111111111111111',
    '1000000000000001',
    '1022000110002201',
    '1020000000000201',
    '1000010000100001',
    '1000010000100001',
    '1001000220001001',
    '1001000220001001',
    '1000000000000001',
    '1020010000100201',
    '1020011101100201',
    '1000000000000001',
    '1002200000022001',
    '1000000110000001',
    '1000000000000001',
    '1111111111111111'
  ].map(r => r.split('').map(Number));

  const WEAPONS = [
    { name:'PISTOL', mag:12, dmg:24, rate:0.28, reload:0.9, spread:0.015 },
    { name:'SMG', mag:25, dmg:14, rate:0.10, reload:1.2, spread:0.045 },
    { name:'RIFLE', mag:30, dmg:22, rate:0.14, reload:1.4, spread:0.024 }
  ];
  const STATE = { MENU:'TITLE_MENU', PLAY:'PLAYING', PAUSE:'PAUSED', OVER:'GAME_OVER' };
  let state = STATE.MENU, score = 0, kills = 0, fps = 60, fAcc = 0, fCnt = 0, last = 0;
  let player = { x:2.5, y:2.5, a:0.7, hp:100, armor:60, w:2, ammo:[12,25,30], reloading:0, cd:0, muzzle:0, hitMark:0 };
  let bots = [], medkits = [], zoneR = 10.5, zoneTimer = 0;
  const keys = {};
  let joyX = 0, joyY = 0, lookDragId = null, lookLastX = 0, firing = false;

  let actx = null, master = null, muted = false, mediaDest = null;
  function initAudio() {
    try {
      if (actx) { if (actx.state==='suspended') actx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      actx = new AC();
      const comp = actx.createDynamicsCompressor();
      master = actx.createGain(); master.gain.value = muted?0:0.42;
      const conv = actx.createConvolver();
      const len = Math.floor(actx.sampleRate * 1.1);
      const ir = actx.createBuffer(2, len, actx.sampleRate);
      for (let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.6)*0.25;}
      conv.buffer = ir;
      const rg = actx.createGain(); rg.gain.value = 0.25;
      mediaDest = actx.createMediaStreamDestination();
      master.connect(comp); master.connect(conv); conv.connect(rg); rg.connect(comp);
      comp.connect(actx.destination); comp.connect(mediaDest);
    } catch (_) {}
  }
  function gunSfx(px=0, pz=-1, freq=180, dur=0.11, vol=0.25) {
    if (!actx || muted) return;
    try {
      const buf = actx.createBuffer(1, Math.floor(actx.sampleRate*dur), actx.sampleRate);
      const d = buf.getChannelData(0); for (let i=0;i<d.length;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,2.2);
      const src = actx.createBufferSource(); src.buffer = buf;
      const flt = actx.createBiquadFilter(); flt.type='bandpass'; flt.frequency.value=freq*4;
      const g = actx.createGain(); g.gain.value = vol;
      const p = actx.createPanner(); p.panningModel='HRTF';
      if (p.positionX) { p.positionX.value=px; p.positionY.value=0; p.positionZ.value=pz; }
      src.connect(flt); flt.connect(g); g.connect(p); p.connect(master); src.start();
    } catch (_) {}
  }

  function resize() {
    const r = canvas.parentElement.getBoundingClientRect();
    W = Math.max(280, Math.floor(r.width)); H = Math.max(240, Math.floor(r.height));
    canvas.width = Math.floor(W*dpr); canvas.height = Math.floor(H*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  window.addEventListener('resize', resize);
  function wallAt(x, y) { const ix=Math.floor(x), iy=Math.floor(y); if(ix<0||iy<0||ix>=MAP_S||iy>=MAP_S)return 1; return map[iy][ix]; }
  function postScore() { try { window.parent.postMessage({ type: 'qengine-score', score: Math.floor(score) }, '*'); } catch (_) {} }

  function reset() {
    player = { x:2.5, y:2.5, a:0.7, hp:100, armor:60, w:2, ammo:[12,25,30], reloading:0, cd:0, muzzle:0, hitMark:0 };
    kills = 0; score = 0; zoneR = 10.5; zoneTimer = 0;
    bots = [
      {x:13.5,y:2.5,hp:80,cd:1.2,a:3},{x:13.5,y:13.5,hp:90,cd:1.6,a:2.2},
      {x:2.5,y:13.5,hp:80,cd:1.4,a:-1},{x:8.5,y:4.5,hp:75,cd:1.5,a:1.5},
      {x:8.5,y:11.5,hp:85,cd:1.8,a:-1.5},{x:11.5,y:8.5,hp:95,cd:1.3,a:3}
    ];
    medkits = [{x:4.5,y:8.5,t:false},{x:12.5,y:5.5,t:false},{x:7.5,y:13.5,t:false}];
    document.getElementById('menuOverlay').classList.add('hidden');
    document.getElementById('endOverlay').classList.add('hidden');
    state = STATE.PLAY;
  }

  function selectWeapon(idx) {
    player.w = idx; player.reloading = 0;
    ['w1','w2','w3'].forEach((id,i)=>document.getElementById(id).classList.toggle('active',i===idx));
  }
  function startReload() {
    const wp = WEAPONS[player.w];
    if (player.reloading > 0 || player.ammo[player.w] === wp.mag) return;
    player.reloading = wp.reload; gunSfx(0, -0.5, 420, 0.08, 0.12);
  }
  function shoot() {
    if (state !== STATE.PLAY || player.cd > 0 || player.reloading > 0) return;
    const wp = WEAPONS[player.w];
    if (player.ammo[player.w] <= 0) { startReload(); return; }
    player.ammo[player.w]--; player.cd = wp.rate; player.muzzle = 0.08;
    gunSfx(0, -0.8, player.w===0?260:player.w===1?220:150, 0.11, 0.25);
    const rayA = player.a + (Math.random()-0.5)*wp.spread;
    const cos = Math.cos(rayA), sin = Math.sin(rayA);
    let wallD = 16;
    for (let d = 0.2; d < 16; d += 0.12) {
      if (wallAt(player.x + cos*d, player.y + sin*d) > 0) { wallD = d; break; }
    }
    let hitBot = null, bestD = wallD;
    for (const b of bots) {
      if (b.hp <= 0) continue;
      const dx = b.x - player.x, dy = b.y - player.y, d = Math.hypot(dx, dy);
      if (d > bestD) continue;
      const angDiff = Math.atan2(Math.sin(Math.atan2(dy,dx)-rayA), Math.cos(Math.atan2(dy,dx)-rayA));
      if (Math.abs(angDiff) < 0.28 / Math.max(0.8, d * 0.45)) { bestD = d; hitBot = b; }
    }
    if (hitBot) {
      hitBot.hp -= wp.dmg; player.hitMark = 0.16; score += 25;
      if (hitBot.hp <= 0) { kills++; score += 150; gunSfx(0,-1,620,0.18,0.16); }
      postScore();
    }
  }

  function step(dt) {
    if (state !== STATE.PLAY) return;
    player.cd = Math.max(0, player.cd - dt);
    player.muzzle = Math.max(0, player.muzzle - dt);
    player.hitMark = Math.max(0, player.hitMark - dt);
    if (player.reloading > 0) {
      player.reloading -= dt;
      if (player.reloading <= 0) player.ammo[player.w] = WEAPONS[player.w].mag;
    }
    if (firing) shoot();

    let fwd = -joyY, strafe = joyX;
    if (keys.KeyW || keys.ArrowUp) fwd += 1;
    if (keys.KeyS || keys.ArrowDown) fwd -= 1;
    if (keys.KeyA) strafe -= 1;
    if (keys.KeyD) strafe += 1;
    if (keys.ArrowLeft) player.a -= 2.2 * dt;
    if (keys.ArrowRight) player.a += 2.2 * dt;

    const spd = 4.2 * dt;
    const nx = player.x + (Math.cos(player.a)*fwd - Math.sin(player.a)*strafe)*spd;
    const ny = player.y + (Math.sin(player.a)*fwd + Math.cos(player.a)*strafe)*spd;
    if (wallAt(nx, player.y) === 0) player.x = nx;
    if (wallAt(player.x, ny) === 0) player.y = ny;

    // Zone shrink
    zoneTimer += dt; zoneR = Math.max(2.8, 10.5 - zoneTimer * 0.09);
    const distCenter = Math.hypot(player.x - 8, player.y - 8);
    if (distCenter > zoneR) player.hp -= dt * 4.5;

    medkits.forEach(m => {
      if (!m.t && Math.hypot(m.x-player.x, m.y-player.y) < 0.7) {
        m.t = true; player.hp = Math.min(100, player.hp+40); player.armor = Math.min(100, player.armor+25); score += 30;
      }
    });

    bots = bots.filter(b => b.hp > 0);
    bots.forEach(b => {
      const dx = player.x - b.x, dy = player.y - b.y, d = Math.hypot(dx, dy);
      if (d > 2.8) {
        const bx = b.x + (dx/d)*1.5*dt, by = b.y + (dy/d)*1.5*dt;
        if (wallAt(bx, b.y) === 0) b.x = bx;
        if (wallAt(b.x, by) === 0) b.y = by;
      }
      b.cd -= dt;
      if (b.cd <= 0 && d < 9) {
        b.cd = 1.6 + Math.random()*0.9;
        // Line-of-sight check
        let blocked = false;
        for (let s = 0.3; s < d; s += 0.3) if (wallAt(b.x+(dx/d)*s, b.y+(dy/d)*s)>0) { blocked=true; break; }
        if (!blocked) {
          const pan = Math.sin(Math.atan2(b.y-player.y, b.x-player.x)-player.a);
          gunSfx(pan*3, -1, 140, 0.1, 0.14);
          if (Math.random() < 0.55) {
            const dmg = 8;
            if (player.armor > 0) { player.armor = Math.max(0, player.armor - dmg*0.6); player.hp -= dmg*0.4; }
            else player.hp -= dmg;
          }
        }
      }
    });

    if (bots.length === 0) {
      state = STATE.OVER; score += 300; postScore();
      document.getElementById('endTitle').textContent = 'BOOYAH / VICTORY!';
      document.getElementById('endStats').textContent = `Semua ${kills} bot dieliminasi! Skor ${score} · Sisa HP ${Math.ceil(player.hp)}.`;
      document.getElementById('endOverlay').classList.remove('hidden');
    } else if (player.hp <= 0) {
      state = STATE.OVER;
      document.getElementById('endTitle').textContent = 'Eliminated';
      document.getElementById('endStats').textContent = `Eliminasi: ${kills} · Skor: ${score} · Sisa musuh: ${bots.length}.`;
      document.getElementById('endOverlay').classList.remove('hidden');
    }

    document.getElementById('hp').textContent = Math.max(0, Math.ceil(player.hp));
    document.getElementById('armor').textContent = Math.max(0, Math.ceil(player.armor));
    document.getElementById('kills').textContent = kills;
    document.getElementById('alive').textContent = bots.length + 1;
    const wp = WEAPONS[player.w];
    document.getElementById('ammoTxt').textContent = player.reloading > 0 ? 'RELOAD...' : `${wp.name} ${player.ammo[player.w]}/${wp.mag}`;
  }

  function render() {
    // Sky & ground
    const sky = ctx.createLinearGradient(0,0,0,H/2); sky.addColorStop(0,'#1e293b'); sky.addColorStop(1,'#475569');
    ctx.fillStyle = sky; ctx.fillRect(0,0,W,H/2);
    const fl = ctx.createLinearGradient(0,H/2,0,H); fl.addColorStop(0,'#3f3628'); fl.addColorStop(1,'#1e1b16');
    ctx.fillStyle = fl; ctx.fillRect(0,H/2,W,H/2);

    const fov = 1.04, rays = Math.min(180, Math.floor(W / 3)), zBuf = new Float32Array(rays);
    const stripW = W / rays;
    for (let i = 0; i < rays; i++) {
      const rayA = player.a - fov/2 + (i/rays)*fov;
      const cos = Math.cos(rayA), sin = Math.sin(rayA);
      let d = 0.1, hit = 0;
      while (d < 18) { d += 0.08; hit = wallAt(player.x + cos*d, player.y + sin*d); if (hit > 0) break; }
      const corrD = Math.max(0.15, d * Math.cos(rayA - player.a));
      zBuf[i] = corrD;
      const h = Math.min(H * 1.4, H / corrD);
      const shade = Math.max(0.22, 1 - corrD / 16);
      ctx.fillStyle = hit === 2
        ? `rgb(${Math.floor(160*shade)},${Math.floor(125*shade)},${Math.floor(70*shade)})`
        : `rgb(${Math.floor(95*shade)},${Math.floor(105*shade)},${Math.floor(120*shade)})`;
      ctx.fillRect(i*stripW, (H-h)/2, stripW+1, h);
    }
    // Sprite bots sorted back-to-front
    bots.map(b => ({ b, d: Math.hypot(b.x-player.x, b.y-player.y) }))
      .sort((x,y)=>y.d-x.d).forEach(({b, d}) => {
        const ang = Math.atan2(Math.sin(Math.atan2(b.y-player.y, b.x-player.x)-player.a), Math.cos(Math.atan2(b.y-player.y, b.x-player.x)-player.a));
        if (Math.abs(ang) > fov * 0.65) return;
        const sx = (0.5 + ang/fov) * W;
        const idx = Math.max(0, Math.min(rays-1, Math.floor((sx/W)*rays)));
        if (d > zBuf[idx] + 0.25) return;
        const sh = Math.min(H, (H * 0.9) / Math.max(0.3, d));
        const sw = sh * 0.45;
        ctx.fillStyle = '#ef4444'; ctx.fillRect(sx-sw/2, H/2 - sh*0.35, sw, sh*0.75);
        ctx.fillStyle = '#fde68a'; ctx.fillRect(sx-sw*0.24, H/2 - sh*0.5, sw*0.48, sh*0.2);
      });

    // Weapon viewmodel + muzzle
    ctx.fillStyle = player.muzzle > 0 ? '#facc15' : '#0f172a';
    if (player.muzzle > 0) { ctx.beginPath(); ctx.arc(W*0.5, H*0.54, 18, 0, Math.PI*2); ctx.fill(); }
    ctx.fillStyle = '#1e293b'; ctx.fillRect(W*0.56, H*0.74, W*0.18, H*0.28);
    ctx.fillStyle = '#334155'; ctx.fillRect(W*0.59, H*0.66, W*0.07, H*0.14);
    if (player.hitMark > 0) {
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(W/2-10,H/2-10); ctx.lineTo(W/2+10,H/2+10); ctx.moveTo(W/2+10,H/2-10); ctx.lineTo(W/2-10,H/2+10); ctx.stroke();
    }

    // Minimap radar
    const mr = 38, mx = W - mr - 10, my = 56 + mr;
    ctx.fillStyle = 'rgba(0,0,0,0.62)'; ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI*2); ctx.fill();
    ctx.strokeStyle = 'rgba(56,189,248,0.6)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(mx, my, Math.min(mr, (zoneR/8)*mr), 0, Math.PI*2); ctx.stroke();
    bots.forEach(b => {
      const bx = mx + ((b.x-player.x)/10)*mr, by = my + ((b.y-player.y)/10)*mr;
      if (Math.hypot(bx-mx, by-my) < mr-3) { ctx.fillStyle='#ef4444'; ctx.fillRect(bx-2,by-2,4,4); }
    });
    ctx.fillStyle='#a4f36c'; ctx.beginPath(); ctx.arc(mx,my,3,0,Math.PI*2); ctx.fill();
  }

  window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code==='Digit1') selectWeapon(0);
    if (e.code==='Digit2') selectWeapon(1);
    if (e.code==='Digit3') selectWeapon(2);
    if (e.code==='KeyR') startReload();
    if (e.code==='Space') { initAudio(); firing = true; shoot(); }
  });
  window.addEventListener('keyup', e => { keys[e.code] = false; if (e.code==='Space') firing = false; });

  canvas.addEventListener('pointerdown', e => { initAudio(); if (lookDragId===null) { lookDragId=e.pointerId; lookLastX=e.clientX; } });
  canvas.addEventListener('pointermove', e => { if (e.pointerId===lookDragId) { player.a += (e.clientX-lookLastX)*0.007; lookLastX=e.clientX; } });
  canvas.addEventListener('pointerup', e => { if (e.pointerId===lookDragId) lookDragId=null; });
  canvas.addEventListener('pointercancel', e => { if (e.pointerId===lookDragId) lookDragId=null; });

  const pad = document.getElementById('pad'), knob = document.getElementById('knob');
  let pId = null;
  const mv = e => { const r=pad.getBoundingClientRect(); const dx=e.clientX-r.left-r.width/2, dy=e.clientY-r.top-r.height/2; const mr=r.width*0.36, d=Math.hypot(dx,dy), s=d>mr?mr/d:1; joyX=(dx*s)/mr; joyY=(dy*s)/mr; knob.style.transform=`translate(${dx*s}px,${dy*s}px)`; };
  pad.addEventListener('pointerdown', e => { pId=e.pointerId; pad.setPointerCapture(e.pointerId); initAudio(); mv(e); });
  pad.addEventListener('pointermove', e => { if(e.pointerId===pId) mv(e); });
  const endP = e => { if(e.pointerId===pId){ pId=null; joyX=0; joyY=0; knob.style.transform=''; } };
  pad.addEventListener('pointerup', endP); pad.addEventListener('pointercancel', endP);

  document.getElementById('btnFire').addEventListener('pointerdown', e => { e.preventDefault(); initAudio(); firing=true; shoot(); });
  document.getElementById('btnFire').addEventListener('pointerup', () => firing=false);
  document.getElementById('btnFire').addEventListener('pointercancel', () => firing=false);
  document.getElementById('w1').onclick = () => selectWeapon(0);
  document.getElementById('w2').onclick = () => selectWeapon(1);
  document.getElementById('w3').onclick = () => selectWeapon(2);
  document.getElementById('btnR').onclick = startReload;
  document.getElementById('btnStart').onclick = () => { initAudio(); reset(); };
  document.getElementById('btnReplay').onclick = () => { initAudio(); reset(); };
  document.getElementById('btnMute').onclick = e => { muted=!muted; if(master) master.gain.value=muted?0:0.42; e.target.textContent=muted?'OFF':'SFX'; };
  document.getElementById('btnPause').onclick = e => { if(state===STATE.PLAY){state=STATE.PAUSE;e.target.textContent='▶';}else if(state===STATE.PAUSE){state=STATE.PLAY;e.target.textContent='II';} };
  document.getElementById('btnSnap').onclick = () => { try { canvas.toBlob(b=>{if(!b)return;const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='strikezone-3d.webp';a.click();},'image/webp',0.88); } catch(_){} };
  let rec=null, ch=[];
  document.getElementById('btnRec').onclick = e => { initAudio(); if(rec&&rec.state==='recording'){rec.stop();e.target.textContent='REC';return;} try{const s=canvas.captureStream(30);if(mediaDest)mediaDest.stream.getAudioTracks().forEach(t=>s.addTrack(t));const m=['video/webm;codecs=vp9,opus','video/webm'].find(x=>MediaRecorder.isTypeSupported?.(x))||'';rec=m?new MediaRecorder(s,{mimeType:m}):new MediaRecorder(s);ch=[];rec.ondataavailable=ev=>{if(ev.data.size)ch.push(ev.data);};rec.onstop=()=>{const b=new Blob(ch,{type:m||'video/webm'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='strikezone-3d.webm';a.click();};rec.start();e.target.textContent='STOP';}catch(_){e.target.textContent='N/A';} };

  function loop(now) {
    const dt = Math.min((now - (last || now)) / 1000, 0.05); last = now;
    fAcc += dt; fCnt++; if (fAcc>=0.5){ fps=Math.round(fCnt/fAcc); fAcc=0; fCnt=0; }
    step(dt); render(); requestAnimationFrame(loop);
  }
  window.QEngineAV = { version: '1.1', renderer: 'canvas2d', get muted(){return muted;}, getStats: () => ({ score, state, fps }) };
  resize(); requestAnimationFrame(loop);
})();