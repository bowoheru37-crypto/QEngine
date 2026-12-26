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
  const STATE = { MENU:'TITLE_MENU', PLAY:'PLAYING', PAUSE:'PAUSED', OVER:'GAME_OVER' };
  let state = STATE.MENU, score = 0, wave = 1, combo = 0, comboTimer = 0, hitStop = 0, shake = 0, fps = 60, fAcc = 0, fCnt = 0, last = 0;

  const player = { x:0, z:0, yaw:0, vx:0, vz:0, hp:100, maxHp:100, st:100, ult:100, atkCd:0, atkStep:0, atkTimer:0, dashTimer:0, invuln:0 };
  const pillars = [{x:-7,z:-7},{x:7,z:-7},{x:-7,z:7},{x:7,z:7}];
  let enemies = [], rings = [];
  const particles = Array.from({length:60}, () => ({a:false,x:0,y:0,z:0,vx:0,vy:0,vz:0,l:0,c:'#38bdf8'}));
  const keys = {};
  let joyX = 0, joyY = 0;

  let actx = null, master = null, muted = false, mediaDest = null, ambPan = null, ambAng = 0;
  function initAudio() {
    try {
      if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      actx = new AC();
      const comp = actx.createDynamicsCompressor();
      master = actx.createGain(); master.gain.value = muted ? 0 : 0.42;
      const conv = actx.createConvolver();
      const irLen = Math.floor(actx.sampleRate * 1.3);
      const ir = actx.createBuffer(2, irLen, actx.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < irLen; i++) d[i] = (Math.random()*2-1)*Math.pow(1-i/irLen,2.2)*0.3; }
      conv.buffer = ir;
      const rg = actx.createGain(); rg.gain.value = 0.28;
      mediaDest = actx.createMediaStreamDestination();
      master.connect(comp); master.connect(conv); conv.connect(rg); rg.connect(comp);
      comp.connect(actx.destination); comp.connect(mediaDest);
      const o = actx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 55;
      const flt = actx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 180;
      const og = actx.createGain(); og.gain.value = 0.08;
      ambPan = actx.createPanner(); ambPan.panningModel = 'HRTF';
      o.connect(flt); flt.connect(og); og.connect(ambPan); ambPan.connect(master); o.start();
    } catch (_) {}
  }
  function sfx(freq, dur, type, x=0, z=-1, vol=0.18) {
    if (!actx || muted) return;
    try {
      const o = actx.createOscillator(), g = actx.createGain(), p = actx.createPanner();
      p.panningModel = 'HRTF';
      if (p.positionX) { p.positionX.value = x; p.positionY.value = 0; p.positionZ.value = z; }
      o.type = type; o.frequency.setValueAtTime(freq, actx.currentTime);
      o.frequency.exponentialRampToValueAtTime(Math.max(40, freq*0.35), actx.currentTime + dur);
      g.gain.setValueAtTime(0.001, actx.currentTime);
      g.gain.linearRampToValueAtTime(vol, actx.currentTime + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + dur);
      o.connect(g); g.connect(p); p.connect(master); o.start(); o.stop(actx.currentTime + dur + 0.02);
    } catch (_) {}
  }

  function resize() {
    const r = canvas.parentElement.getBoundingClientRect();
    W = Math.max(280, Math.floor(r.width)); H = Math.max(240, Math.floor(r.height));
    canvas.width = Math.floor(W * dpr); canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  function postScore() { try { window.parent.postMessage({ type: 'qengine-score', score: Math.floor(score) }, '*'); } catch (_) {} }
  function emitBurst(x, y, z, col, n=12) {
    let k = 0;
    for (const p of particles) if (!p.a) {
      const a = Math.random()*Math.PI*2, s = 2+Math.random()*6;
      p.a=true; p.x=x; p.y=y; p.z=z; p.vx=Math.cos(a)*s; p.vy=2+Math.random()*4; p.vz=Math.sin(a)*s; p.l=0.4+Math.random()*0.3; p.c=col;
      if (++k >= n) break;
    }
  }
  function spawnWave(w) {
    const count = 3 + w * 2;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const dist = 11 + Math.random()*3;
      const isBoss = w % 2 === 0 && i === 0;
      enemies.push({
        x: Math.cos(ang)*dist, z: Math.sin(ang)*dist, hp: isBoss ? 110 + w*25 : 32 + w*10, maxHp: isBoss ? 110 + w*25 : 32 + w*10,
        spd: isBoss ? 2.6 : 3.2 + Math.min(2, w*0.25), r: isBoss ? 1.15 : 0.65, boss: isBoss, cd: 0.6 + Math.random(), flash: 0
      });
    }
  }
  function reset() {
    Object.assign(player, { x:0, z:0, yaw:0, vx:0, vz:0, hp:100, st:100, ult:50, atkCd:0, atkStep:0, atkTimer:0, dashTimer:0, invuln:0.6 });
    enemies = []; rings = []; wave = 1; score = 0; combo = 0; comboTimer = 0; spawnWave(1);
    document.getElementById('menuOverlay').classList.add('hidden');
    document.getElementById('endOverlay').classList.add('hidden');
    state = STATE.PLAY;
  }
  function doSlash() {
    if (state !== STATE.PLAY || player.atkCd > 0) return;
    player.atkStep = (player.atkStep + 1) % 3;
    player.atkTimer = 0.22; player.atkCd = 0.22;
    sfx(360 + player.atkStep * 90, 0.14, 'sawtooth', 0, -1, 0.18);
    let hit = false;
    for (const e of enemies) {
      const dx = e.x - player.x, dz = e.z - player.z, d = Math.hypot(dx, dz);
      if (d < 3.4 + e.r) {
        const dmg = 18 + player.atkStep * 8;
        e.hp -= dmg; e.flash = 0.14; e.x += (dx/(d||1))*0.9; e.z += (dz/(d||1))*0.9;
        emitBurst(e.x, 1.0, e.z, '#f43f5e', 8); hit = true;
        combo++; comboTimer = 2.6; score += 20 * Math.min(8, combo); player.ult = Math.min(100, player.ult + 6);
      }
    }
    if (hit) { hitStop = 0.045; shake = 0.2; sfx(160, 0.12, 'square', 0.3, -1, 0.2); postScore(); }
  }
  function doDash() {
    if (state !== STATE.PLAY || player.st < 28 || player.dashTimer > 0) return;
    player.st -= 28; player.dashTimer = 0.22; player.invuln = 0.32;
    sfx(520, 0.18, 'triangle', 0, -1, 0.14);
  }
  function doUlt() {
    if (state !== STATE.PLAY || player.ult < 100) return;
    player.ult = 0; shake = 0.45; hitStop = 0.07;
    rings.push({ x: player.x, z: player.z, r: 0.6, maxR: 8.5, l: 0.55 });
    sfx(120, 0.55, 'sawtooth', 0, 0, 0.28); sfx(680, 0.35, 'sine', 0, -2, 0.18);
    for (const e of enemies) {
      const d = Math.hypot(e.x - player.x, e.z - player.z);
      if (d < 8.5) { e.hp -= 55; e.flash = 0.25; emitBurst(e.x, 1.2, e.z, '#a78bfa', 14); combo++; comboTimer = 3; score += 60; }
    }
    postScore();
  }

  // Projection 3D (elevated dynamic third-person camera)
  function project(wx, wy, wz, camX, camY, camZ) {
    const dx = wx - camX, dy = wy - camY, dz = wz - camZ;
    const tilt = 0.58;
    const ry = dy * Math.cos(tilt) - dz * Math.sin(tilt);
    const rz = dy * Math.sin(tilt) + dz * Math.cos(tilt);
    if (rz <= 0.6) return null;
    const f = Math.min(W, H) * 0.9;
    return { x: W * 0.5 + (dx / rz) * f, y: H * 0.52 - (ry / rz) * f, s: f / rz, z: rz };
  }
  function drawBox(cx, cy, cz, sx, sy, sz, topCol, sideCol, cam) {
    const p1 = project(cx, cy, cz, cam.x, cam.y, cam.z);
    if (!p1) return;
    const w = sx * p1.s, h = sy * p1.s;
    const distFog = Math.min(0.75, Math.max(0, (p1.z - 12) / 28));
    ctx.globalAlpha = 1 - distFog * 0.7;
    ctx.fillStyle = sideCol; ctx.fillRect(p1.x - w/2, p1.y - h, w, h);
    ctx.fillStyle = topCol; ctx.fillRect(p1.x - w/2, p1.y - h - w*0.22, w, w*0.22);
    ctx.globalAlpha = 1;
  }

  function render() {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#04060f'); bg.addColorStop(0.42, '#0f172a'); bg.addColorStop(1, '#091124');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const shx = shake > 0 ? (Math.random()-0.5)*10 : 0, shy = shake > 0 ? (Math.random()-0.5)*10 : 0;
    const cam = { x: player.x * 0.72 + shx*0.02, y: 11.5 + shy*0.02, z: player.z * 0.72 - 14.5 };

    // 3D Arena Floor Grid
    ctx.strokeStyle = 'rgba(56,189,248,0.22)'; ctx.lineWidth = 1;
    for (let g = -14; g <= 14; g += 2) {
      const a = project(g, 0, -14, cam.x, cam.y, cam.z), b = project(g, 0, 14, cam.x, cam.y, cam.z);
      if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
      const c = project(-14, 0, g, cam.x, cam.y, cam.z), d = project(14, 0, g, cam.x, cam.y, cam.z);
      if (c && d) { ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.stroke(); }
    }
    // Shockwave rings
    rings.forEach(r => {
      const pr = project(r.x, 0.1, r.z, cam.x, cam.y, cam.z);
      if (!pr) return;
      ctx.strokeStyle = `rgba(167,139,250,${r.l/0.55})`; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(pr.x, pr.y, r.r * pr.s, r.r * pr.s * 0.45, 0, 0, Math.PI*2); ctx.stroke();
    });
    // Depth-sorted entities
    const items = [];
    pillars.forEach(pl => items.push({ z: pl.z, draw: () => drawBox(pl.x, 0, pl.z, 1.5, 4.2, 1.5, '#38bdf8', '#1e293b', cam) }));
    enemies.forEach(e => items.push({ z: e.z, draw: () => {
      const col = e.flash > 0 ? '#ffffff' : e.boss ? '#a855f7' : '#f43f5e';
      drawBox(e.x, 0, e.z, e.r*1.5, e.boss?2.7:1.8, e.r*1.5, col, e.flash>0?'#fda4af':e.boss?'#581c87':'#881337', cam);
      const pr = project(e.x, e.boss?3.1:2.2, e.z, cam.x, cam.y, cam.z);
      if (pr) { ctx.fillStyle='#111'; ctx.fillRect(pr.x-20, pr.y, 40, 5); ctx.fillStyle=col; ctx.fillRect(pr.x-20, pr.y, 40*Math.max(0,e.hp/e.maxHp), 5); }
    }}));
    items.push({ z: player.z, draw: () => {
      drawBox(player.x, 0, player.z, 1.1, 2.0, 1.1, player.invuln>0?'#a4f36c':'#38bdf8', '#0284c7', cam);
      if (player.atkTimer > 0) {
        const pr = project(player.x, 1.0, player.z, cam.x, cam.y, cam.z);
        if (pr) { ctx.strokeStyle = '#a4f36c'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.s*2.8, player.yaw-1.0, player.yaw+1.0); ctx.stroke(); }
      }
    }});
    items.sort((a, b) => b.z - a.z).forEach(it => it.draw());
    particles.forEach(p => {
      if (!p.a) return;
      const pr = project(p.x, p.y, p.z, cam.x, cam.y, cam.z);
      if (pr) { ctx.fillStyle = p.c; ctx.fillRect(pr.x-2, pr.y-2, 4, 4); }
    });
  }

  function step(dt) {
    if (state !== STATE.PLAY) return;
    if (hitStop > 0) { hitStop -= dt; return; }
    shake = Math.max(0, shake - dt);
    player.atkCd = Math.max(0, player.atkCd - dt);
    player.atkTimer = Math.max(0, player.atkTimer - dt);
    player.dashTimer = Math.max(0, player.dashTimer - dt);
    player.invuln = Math.max(0, player.invuln - dt);
    player.st = Math.min(100, player.st + dt * 22);
    if (comboTimer > 0) { comboTimer -= dt; if (comboTimer <= 0) combo = 0; }

    let ix = joyX, iz = -joyY;
    if (keys.ArrowLeft || keys.KeyA) ix -= 1;
    if (keys.ArrowRight || keys.KeyD) ix += 1;
    if (keys.ArrowUp || keys.KeyW) iz += 1;
    if (keys.ArrowDown || keys.KeyS) iz -= 1;
    const mag = Math.hypot(ix, iz);
    if (mag > 0.05) { ix /= Math.max(1, mag); iz /= Math.max(1, mag); player.yaw = Math.atan2(-iz, ix); }
    const spd = player.dashTimer > 0 ? 15 : 6.8;
    player.x = Math.max(-13, Math.min(13, player.x + ix * spd * dt));
    player.z = Math.max(-13, Math.min(13, player.z + iz * spd * dt));
    // Pillar collision
    pillars.forEach(pl => {
      const dx = player.x - pl.x, dz = player.z - pl.z, d = Math.hypot(dx, dz);
      if (d < 1.35) { player.x = pl.x + (dx/(d||1))*1.35; player.z = pl.z + (dz/(d||1))*1.35; }
    });

    enemies = enemies.filter(e => {
      e.flash = Math.max(0, e.flash - dt);
      if (e.hp <= 0) { score += e.boss ? 250 : 50; player.ult = Math.min(100, player.ult + 12); emitBurst(e.x,1,e.z,'#a4f36c',14); postScore(); return false; }
      const dx = player.x - e.x, dz = player.z - e.z, d = Math.hypot(dx, dz);
      if (d > e.r + 0.7) { e.x += (dx/d)*e.spd*dt; e.z += (dz/d)*e.spd*dt; }
      e.cd -= dt;
      if (d < e.r + 1.25 && e.cd <= 0 && player.invuln <= 0) {
        e.cd = 1.05; player.hp -= e.boss ? 16 : 9; player.invuln = 0.45; shake = 0.25;
        sfx(110, 0.2, 'square', (e.x - player.x)*0.2, -1, 0.22);
        if (player.hp <= 0) {
          state = STATE.OVER;
          document.getElementById('endStats').textContent = `Wave ${wave} · Skor ${score} · Combo puncak ${combo}x`;
          document.getElementById('endOverlay').classList.remove('hidden');
        }
      }
      return true;
    });
    if (enemies.length === 0) { wave++; player.hp = Math.min(player.maxHp, player.hp + 20); spawnWave(wave); sfx(660,0.3,'triangle'); }
    rings = rings.filter(r => { r.r += (r.maxR - r.r)*dt*6; r.l -= dt; return r.l > 0; });
    particles.forEach(p => { if (!p.a) return; p.x += p.vx*dt; p.y += p.vy*dt; p.z += p.vz*dt; p.vy -= 9*dt; p.l -= dt; if (p.l <= 0) p.a = false; });

    document.getElementById('wave').textContent = wave;
    document.getElementById('hpBar').style.width = `${Math.max(0, player.hp)}%`;
    document.getElementById('stBar').style.width = `${Math.max(0, player.st)}%`;
    document.getElementById('combo').textContent = combo;
    document.getElementById('score').textContent = Math.floor(score);
    document.getElementById('btnUlt').textContent = player.ult >= 100 ? 'ULT!' : `${Math.floor(player.ult)}%`;
  }

  // Controls
  window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code === 'Space') { initAudio(); doSlash(); }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') doDash();
    if (e.code === 'KeyE') doUlt();
  });
  window.addEventListener('keyup', e => { keys[e.code] = false; });
  const pad = document.getElementById('pad'), knob = document.getElementById('knob');
  let padId = null;
  const movePad = (ev) => {
    const r = pad.getBoundingClientRect();
    const dx = ev.clientX - (r.left + r.width/2), dy = ev.clientY - (r.top + r.height/2);
    const maxR = r.width * 0.36, d = Math.hypot(dx, dy), s = d > maxR ? maxR/d : 1;
    joyX = (dx*s)/maxR; joyY = (dy*s)/maxR;
    knob.style.transform = `translate(${dx*s}px, ${dy*s}px)`;
  };
  pad.addEventListener('pointerdown', e => { padId = e.pointerId; pad.setPointerCapture(e.pointerId); initAudio(); movePad(e); });
  pad.addEventListener('pointermove', e => { if (e.pointerId === padId) movePad(e); });
  const endPad = e => { if (e.pointerId === padId) { padId = null; joyX = 0; joyY = 0; knob.style.transform = ''; } };
  pad.addEventListener('pointerup', endPad); pad.addEventListener('pointercancel', endPad);

  document.getElementById('btnAtk').onclick = () => { initAudio(); doSlash(); };
  document.getElementById('btnDash').onclick = () => { initAudio(); doDash(); };
  document.getElementById('btnUlt').onclick = () => { initAudio(); doUlt(); };
  document.getElementById('btnStart').onclick = () => { initAudio(); reset(); };
  document.getElementById('btnReplay').onclick = () => { initAudio(); reset(); };
  document.getElementById('btnMute').onclick = e => { muted = !muted; if (master) master.gain.value = muted?0:0.42; e.target.textContent = muted?'OFF':'SFX'; };
  document.getElementById('btnPause').onclick = e => { if (state===STATE.PLAY){state=STATE.PAUSE;e.target.textContent='▶';} else if (state===STATE.PAUSE){state=STATE.PLAY;e.target.textContent='II';} };
  document.getElementById('btnSnap').onclick = () => { try { canvas.toBlob(b => { if (!b) return; const a=document.createElement('a'); a.href=URL.createObjectURL(b); a.download='bladepulse-3d.webp'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),2000); }, 'image/webp', 0.88); } catch (_) {} };
  let rec = null, chunks = [];
  document.getElementById('btnRec').onclick = e => {
    initAudio(); if (rec && rec.state==='recording'){ rec.stop(); e.target.textContent='REC'; return; }
    try { const s=canvas.captureStream(30); if(mediaDest) mediaDest.stream.getAudioTracks().forEach(t=>s.addTrack(t));
      const m=['video/webm;codecs=vp9,opus','video/webm'].find(x=>MediaRecorder.isTypeSupported?.(x))||'';
      rec=m?new MediaRecorder(s,{mimeType:m}):new MediaRecorder(s); chunks=[];
      rec.ondataavailable=ev=>{if(ev.data.size)chunks.push(ev.data);};
      rec.onstop=()=>{const b=new Blob(chunks,{type:m||'video/webm'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='bladepulse-3d.webm';a.click();};
      rec.start(); e.target.textContent='STOP';
    } catch (_) { e.target.textContent='N/A'; }
  };

  function loop(now) {
    const dt = Math.min((now - (last || now)) / 1000, 0.05); last = now;
    fAcc += dt; fCnt++; if (fAcc >= 0.5) { fps = Math.round(fCnt/fAcc); fAcc=0; fCnt=0; }
    ambAng += dt * 0.55; if (ambPan && ambPan.positionX) { ambPan.positionX.value = Math.sin(ambAng)*4; ambPan.positionZ.value = Math.cos(ambAng)*4; }
    step(dt); render(); requestAnimationFrame(loop);
  }
  window.QEngineAV = { version: '1.1', renderer: 'canvas2d', get muted(){return muted;}, getStats: () => ({ score, state, fps }) };
  resize(); spawnWave(1); requestAnimationFrame(loop);
})();