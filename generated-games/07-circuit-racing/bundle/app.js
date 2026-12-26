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
  const SEG_LEN = 200, TOTAL_SEGS = 240, LAPS = 3, TRACK_LEN = TOTAL_SEGS * SEG_LEN;
  const segs = Array.from({length: TOTAL_SEGS}, (_, i) => ({
    curve: (i > 25 && i < 65) ? 2.8 : (i > 95 && i < 135) ? -3.1 : (i > 165 && i < 205) ? 2.4 : 0,
    hill: Math.sin(i / 22) * 18
  }));

  const STATE = { MENU:'TITLE_MENU', PLAY:'PLAYING', PAUSE:'PAUSED', OVER:'GAME_OVER' };
  let state = STATE.MENU, pos = 0, speed = 0, playerX = 0, nitro = 100, lap = 1, raceTime = 0, score = 0, fps = 60, fAcc = 0, fCnt = 0, last = 0;
  let aiCars = [];
  const inp = { l:false, r:false, gas:false, brk:false, nit:false };

  let actx=null, master=null, muted=false, mediaDest=null, engOsc=null, engGain=null;
  function initAudio(){
    try{
      if(actx){if(actx.state==='suspended')actx.resume();return;}
      const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
      actx=new AC(); const comp=actx.createDynamicsCompressor();
      master=actx.createGain(); master.gain.value=muted?0:0.38;
      const conv=actx.createConvolver(); const len=Math.floor(actx.sampleRate*0.9);
      const ir=actx.createBuffer(2,len,actx.sampleRate);
      for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.8)*0.2;}
      conv.buffer=ir; const rg=actx.createGain(); rg.gain.value=0.18;
      mediaDest=actx.createMediaStreamDestination();
      master.connect(comp); master.connect(conv); conv.connect(rg); rg.connect(comp);
      comp.connect(actx.destination); comp.connect(mediaDest);
      engOsc=actx.createOscillator(); engOsc.type='sawtooth'; engOsc.frequency.value=68;
      const flt=actx.createBiquadFilter(); flt.type='lowpass'; flt.frequency.value=420;
      engGain=actx.createGain(); engGain.gain.value=0.1;
      const pan=actx.createPanner(); pan.panningModel='HRTF';
      engOsc.connect(flt); flt.connect(engGain); engGain.connect(pan); pan.connect(master); engOsc.start();
    }catch(_){}
  }

  function resize(){const r=canvas.parentElement.getBoundingClientRect();W=Math.max(280,Math.floor(r.width));H=Math.max(240,Math.floor(r.height));canvas.width=Math.floor(W*dpr);canvas.height=Math.floor(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);}
  window.addEventListener('resize', resize);
  function postScore(){try{window.parent.postMessage({type:'qengine-score',score:Math.floor(score)},'*');}catch(_){}}
  function reset(){
    pos=0; speed=0; playerX=0; nitro=100; lap=1; raceTime=0; score=0;
    aiCars = ['#38bdf8','#a4f36c','#facc15','#a78bfa','#f43f5e'].map((col,i)=>({
      z: (i+1)*950, x: ((i%2)?0.42:-0.42), spd: 185 + i*14, col
    }));
    document.getElementById('menuOverlay').classList.add('hidden');
    document.getElementById('endOverlay').classList.add('hidden');
    state=STATE.PLAY;
  }

  function step(dt){
    if(state!==STATE.PLAY)return;
    raceTime += dt;
    const maxSpd = inp.nit && nitro > 2 ? 360 : 275;
    if(inp.gas) speed += (inp.nit && nitro>2 ? 210 : 120)*dt;
    else speed -= 70*dt;
    if(inp.brk) speed -= 240*dt;
    if(inp.nit && nitro>0 && inp.gas) nitro=Math.max(0, nitro-dt*32);
    else nitro=Math.min(100, nitro+dt*9);
    const segIdx = Math.floor(pos / SEG_LEN) % TOTAL_SEGS;
    const curve = segs[segIdx].curve;
    if(inp.l) playerX -= dt*(speed/210)*1.35;
    if(inp.r) playerX += dt*(speed/210)*1.35;
    playerX -= curve * dt * (speed / 280) * 0.42;
    playerX = Math.max(-1.6, Math.min(1.6, playerX));
    if(Math.abs(playerX) > 1.02) speed = Math.min(speed, 130);
    speed = Math.max(0, Math.min(maxSpd, speed));
    pos += speed * dt * 5.2;

    if(engOsc && actx) engOsc.frequency.setTargetAtTime(55 + speed*0.65, actx.currentTime, 0.05);

    aiCars.forEach(c => { c.z += c.spd * dt * 5.2; });
    aiCars.forEach(c => {
      const dz = Math.abs(c.z - pos);
      if(dz < 140 && Math.abs(c.x - playerX) < 0.34) speed *= 0.85;
    });

    const curLap = Math.floor(pos / TRACK_LEN) + 1;
    if(curLap > lap){ lap = curLap; score += 300; postScore(); }
    const place = 1 + aiCars.filter(c => c.z > pos).length;
    document.getElementById('pos').textContent = place;
    document.getElementById('lap').textContent = Math.min(LAPS, lap);
    document.getElementById('spd').textContent = Math.round(speed);
    document.getElementById('nitro').textContent = Math.round(nitro);
    document.getElementById('time').textContent = `${raceTime.toFixed(1)}s`;

    if(lap > LAPS){
      state=STATE.OVER; score = Math.max(100, Math.round(1800 - place*180 - raceTime*4)); postScore();
      document.getElementById('endTitle').textContent = place===1?'JUARA 1!':`FINISH P${place}`;
      document.getElementById('endStats').textContent = `Waktu ${raceTime.toFixed(1)}s · Skor ${score}`;
      document.getElementById('endOverlay').classList.remove('hidden');
    }
  }

  function render(){
    // Sunset Sky
    const sky=ctx.createLinearGradient(0,0,0,H*0.52);
    sky.addColorStop(0,'#0f172a'); sky.addColorStop(0.65,'#4c1d95'); sky.addColorStop(1,'#f97316');
    ctx.fillStyle=sky; ctx.fillRect(0,0,W,H*0.52);
    ctx.fillStyle='#14532d'; ctx.fillRect(0,H*0.52,W,H*0.48);

    const startIdx = Math.floor(pos / SEG_LEN);
    const horizon = H * 0.48;
    let x = 0, dx = 0;
    const roadRows = [];
    for(let n = 1; n < 72; n++){
      const seg = segs[(startIdx + n) % TOTAL_SEGS];
      dx += seg.curve * 0.008; x += dx;
      const p = 1 / n;
      const y = horizon + p * (H * 0.56) * 4.5;
      const nextP = 1 / (n + 1);
      const ny = horizon + nextP * (H * 0.56) * 4.5;
      if(y > H + 20) continue;
      roadRows.push({ n, y, ny, x, p, odd: ((startIdx + n) % 2) === 0 });
    }
    for(let i = roadRows.length - 1; i >= 0; i--){
      const r = roadRows[i];
      const halfW = W * 0.72 * r.p * 4.2;
      const cx = W/2 + (r.x - playerX * 0.9) * W * r.p * 1.4;
      const kerb = halfW * 1.12;
      ctx.fillStyle = r.odd ? '#15803d' : '#166534';
      ctx.fillRect(0, r.ny, W, r.y - r.ny + 2);
      ctx.fillStyle = r.odd ? '#ef4444' : '#f8fafc';
      ctx.fillRect(cx - kerb, r.ny, kerb*2, r.y - r.ny + 2);
      ctx.fillStyle = r.odd ? '#334155' : '#273449';
      ctx.fillRect(cx - halfW, r.ny, halfW*2, r.y - r.ny + 2);
      if(r.odd){
        ctx.fillStyle='#f8fafc'; ctx.fillRect(cx - halfW*0.03, r.ny, Math.max(2, halfW*0.06), r.y - r.ny + 1);
      }
      // Draw AI cars on this slice
      for(const c of aiCars){
        const rel = Math.floor((c.z - pos) / SEG_LEN);
        if(rel === r.n){
          const cw = halfW * 0.36, ch = cw * 0.55;
          const ax = cx + c.x * halfW * 0.7;
          ctx.fillStyle = c.col; ctx.fillRect(ax - cw/2, r.y - ch, cw, ch);
          ctx.fillStyle = '#0f172a'; ctx.fillRect(ax - cw*0.35, r.y - ch*0.85, cw*0.7, ch*0.3);
        }
      }
    }
    // Player Car
    const pw = Math.min(110, W*0.24), ph = pw*0.46;
    const px = W/2 - pw/2, py = H - ph - 36;
    ctx.fillStyle='#f97316'; ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle='#0f172a'; ctx.fillRect(px+pw*0.16, py-ph*0.35, pw*0.68, ph*0.42);
    ctx.fillStyle=inp.nit?'#38bdf8':'#ef4444'; ctx.fillRect(px+8, py+ph*0.4, 14, 8); ctx.fillRect(px+pw-22, py+ph*0.4, 14, 8);

    // Minimap
    const mx=W-46, my=92, mr=28;
    ctx.fillStyle='rgba(0,0,0,0.6)'; ctx.beginPath(); ctx.arc(mx,my,mr+6,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='#94a3b8'; ctx.lineWidth=3; ctx.beginPath(); ctx.arc(mx,my,mr,0,Math.PI*2); ctx.stroke();
    const ang = ((pos%TRACK_LEN)/TRACK_LEN)*Math.PI*2 - Math.PI/2;
    ctx.fillStyle='#fb923c'; ctx.beginPath(); ctx.arc(mx+Math.cos(ang)*mr, my+Math.sin(ang)*mr, 4.5, 0, Math.PI*2); ctx.fill();
  }

  const bindHold = (id, key) => {
    const el=document.getElementById(id);
    el.addEventListener('pointerdown',e=>{e.preventDefault();initAudio();inp[key]=true;});
    el.addEventListener('pointerup',()=>inp[key]=false);
    el.addEventListener('pointercancel',()=>inp[key]=false);
    el.addEventListener('pointerleave',()=>inp[key]=false);
  };
  bindHold('btnLeft','l'); bindHold('btnRight','r'); bindHold('btnGas','gas'); bindHold('btnBrake','brk'); bindHold('btnNitro','nit');
  window.addEventListener('keydown',e=>{if(e.code==='ArrowLeft'||e.code==='KeyA')inp.l=true;if(e.code==='ArrowRight'||e.code==='KeyD')inp.r=true;if(e.code==='ArrowUp'||e.code==='KeyW'){initAudio();inp.gas=true;}if(e.code==='ArrowDown'||e.code==='KeyS')inp.brk=true;if(e.code==='ShiftLeft'||e.code==='Space')inp.nit=true;});
  window.addEventListener('keyup',e=>{if(e.code==='ArrowLeft'||e.code==='KeyA')inp.l=false;if(e.code==='ArrowRight'||e.code==='KeyD')inp.r=false;if(e.code==='ArrowUp'||e.code==='KeyW')inp.gas=false;if(e.code==='ArrowDown'||e.code==='KeyS')inp.brk=false;if(e.code==='ShiftLeft'||e.code==='Space')inp.nit=false;});

  document.getElementById('btnStart').onclick=()=>{initAudio();reset();};
  document.getElementById('btnReplay').onclick=()=>{initAudio();reset();};
  document.getElementById('btnMute').onclick=e=>{muted=!muted;if(master)master.gain.value=muted?0:0.38;e.target.textContent=muted?'OFF':'SFX';};
  document.getElementById('btnPause').onclick=e=>{if(state===STATE.PLAY){state=STATE.PAUSE;e.target.textContent='▶';}else if(state===STATE.PAUSE){state=STATE.PLAY;e.target.textContent='II';}};
  document.getElementById('btnSnap').onclick=()=>{try{canvas.toBlob(b=>{if(!b)return;const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='apex-circuit-gp.webp';a.click();},'image/webp',0.88);}catch(_){}};
  let rec=null,ch=[];
  document.getElementById('btnRec').onclick=e=>{initAudio();if(rec&&rec.state==='recording'){rec.stop();e.target.textContent='REC';return;}try{const s=canvas.captureStream(30);if(mediaDest)mediaDest.stream.getAudioTracks().forEach(t=>s.addTrack(t));const m=['video/webm;codecs=vp9,opus','video/webm'].find(x=>MediaRecorder.isTypeSupported?.(x))||'';rec=m?new MediaRecorder(s,{mimeType:m}):new MediaRecorder(s);ch=[];rec.ondataavailable=ev=>{if(ev.data.size)ch.push(ev.data);};rec.onstop=()=>{const b=new Blob(ch,{type:m||'video/webm'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='apex-circuit-gp.webm';a.click();};rec.start();e.target.textContent='STOP';}catch(_){e.target.textContent='N/A';}};

  function loop(now){const dt=Math.min((now-(last||now))/1000,0.05);last=now;fAcc+=dt;fCnt++;if(fAcc>=0.5){fps=Math.round(fCnt/fAcc);fAcc=0;fCnt=0;}step(dt);render();requestAnimationFrame(loop);}
  window.QEngineAV={version:'1.1',renderer:'canvas2d',get muted(){return muted;},getStats:()=>({score,state,fps})};
  resize(); requestAnimationFrame(loop);
})();