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
  let state = STATE.MENU, res = 140, score = 0, fps = 60, fAcc = 0, fCnt = 0, last = 0, aiTimer = 5;
  let units = [], shots = [], pHq = null, eHq = null;

  let actx=null, master=null, muted=false, mediaDest=null;
  function initAudio(){try{if(actx){if(actx.state==='suspended')actx.resume();return;}const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;actx=new AC();const comp=actx.createDynamicsCompressor();master=actx.createGain();master.gain.value=muted?0:0.36;const conv=actx.createConvolver();const len=Math.floor(actx.sampleRate*1.0);const ir=actx.createBuffer(2,len,actx.sampleRate);for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.5)*0.22;}conv.buffer=ir;const rg=actx.createGain();rg.gain.value=0.2;mediaDest=actx.createMediaStreamDestination();master.connect(comp);master.connect(conv);conv.connect(rg);rg.connect(comp);comp.connect(actx.destination);comp.connect(mediaDest);}catch(_){}}
  function sfx(f=420,dur=0.09,type='square',px=0){if(!actx||muted)return;try{const o=actx.createOscillator(),g=actx.createGain(),p=actx.createPanner();p.panningModel='HRTF';if(p.positionX){p.positionX.value=px;p.positionZ.value=-1;}o.type=type;o.frequency.setValueAtTime(f,actx.currentTime);o.frequency.exponentialRampToValueAtTime(Math.max(50,f*0.4),actx.currentTime+dur);g.gain.setValueAtTime(0.001,actx.currentTime);g.linearRampToValueAtTime(0.14,actx.currentTime+0.01);g.gain.exponentialRampToValueAtTime(0.001,actx.currentTime+dur);o.connect(g);g.connect(p);p.connect(master);o.start();o.stop(actx.currentTime+dur+0.02);}catch(_){}}

  function resize(){const r=canvas.parentElement.getBoundingClientRect();W=Math.max(280,Math.floor(r.width));H=Math.max(240,Math.floor(r.height));canvas.width=Math.floor(W*dpr);canvas.height=Math.floor(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);}
  window.addEventListener('resize', resize);
  function postScore(){try{window.parent.postMessage({type:'qengine-score',score:Math.floor(score)},'*');}catch(_){}}

  const DEFS = {
    scout: { hp:55, atk:10, rng:75, spd:95, r:7, col:'#38bdf8' },
    tank: { hp:150, atk:20, rng:95, spd:48, r:11, col:'#a4f36c' },
    art: { hp:65, atk:34, rng:185, spd:42, r:9, col:'#facc15' }
  };
  function spawn(team, kind, x, y){
    const d=DEFS[kind];
    units.push({ team, kind, x, y, tx:team===0?W*0.5:W*0.5, ty:team===0?H*0.52:H*0.48, hp:d.hp, maxHp:d.hp, atk:d.atk, rng:d.rng, spd:d.spd, r:d.r, col:team===0?d.col:'#f43f5e', cd:0 });
  }
  function reset(){
    res=140; score=0; aiTimer=4.5; units=[]; shots=[];
    pHq={ team:0, x:W*0.14, y:H*0.5, hp:400, maxHp:400, r:26 };
    eHq={ team:1, x:W*0.86, y:H*0.5, hp:400, maxHp:400, r:26 };
    spawn(0,'scout',pHq.x+50,pHq.y-25); spawn(0,'tank',pHq.x+50,pHq.y+25);
    spawn(1,'scout',eHq.x-50,eHq.y-20); spawn(1,'scout',eHq.x-50,eHq.y+20);
    document.getElementById('menuOverlay').classList.add('hidden');
    document.getElementById('endOverlay').classList.add('hidden');
    state=STATE.PLAY;
  }

  function step(dt){
    if(state!==STATE.PLAY)return;
    res += dt * 16; aiTimer -= dt;
    if(aiTimer<=0){
      aiTimer = 4.5 + Math.random()*2;
      const k = Math.random()<0.45?'scout':Math.random()<0.8?'tank':'art';
      spawn(1, k, eHq.x-42, eHq.y+(Math.random()-0.5)*100);
    }
    for(const u of units){
      if(u.hp<=0)continue; u.cd=Math.max(0,u.cd-dt);
      let tgt=null, bd=u.rng+70;
      for(const o of units){ if(o.team===u.team||o.hp<=0)continue; const d=Math.hypot(o.x-u.x,o.y-u.y); if(d<bd){bd=d;tgt=o;} }
      const enemyHq = u.team===0?eHq:pHq;
      if(!tgt && Math.hypot(enemyHq.x-u.x,enemyHq.y-u.y)<u.rng+enemyHq.r+40) tgt=enemyHq;
      if(tgt){
        const d=Math.hypot(tgt.x-u.x,tgt.y-u.y);
        if(d<=u.rng+(tgt.r||12)){
          if(u.cd<=0){ u.cd=u.kind==='art'?1.7:u.kind==='tank'?1.2:0.75; shots.push({x:u.x,y:u.y,tx:tgt.x,ty:tgt.y,tgt,dmg:u.atk,col:u.col,team:u.team}); sfx(u.kind==='art'?160:340,0.06,'square',u.x/W*2-1); }
        } else { u.x+=(tgt.x-u.x)/d*u.spd*dt; u.y+=(tgt.y-u.y)/d*u.spd*dt; }
      } else {
        const dx=u.tx-u.x, dy=u.ty-u.y, d=Math.hypot(dx,dy);
        if(d>14){ u.x+=(dx/d)*u.spd*dt; u.y+=(dy/d)*u.spd*dt; }
        else if(u.team===1){ u.tx=pHq.x; u.ty=pHq.y; }
      }
    }
    shots = shots.filter(s=>{
      const dx=s.tx-s.x, dy=s.ty-s.y, d=Math.hypot(dx,dy);
      if(d<12){ if(s.tgt&&s.tgt.hp>0){ s.tgt.hp-=s.dmg; if(s.tgt.hp<=0&&s.team===0){ score+=60; res+=15; postScore(); } } return false; }
      s.x+=(dx/d)*360*dt; s.y+=(dy/d)*360*dt; return true;
    });
    units = units.filter(u=>u.hp>0);

    document.getElementById('res').textContent=Math.floor(res);
    document.getElementById('ucnt').textContent=units.filter(u=>u.team===0).length;
    document.getElementById('phq').textContent=Math.max(0,Math.ceil(pHq.hp));
    document.getElementById('ehq').textContent=Math.max(0,Math.ceil(eHq.hp));
    document.getElementById('score').textContent=score;
    if(eHq.hp<=0){ state=STATE.OVER; score+=400; postScore(); document.getElementById('endTitle').textContent='VICTORY!'; document.getElementById('endStats').textContent=`HQ Musuh hancur! Skor ${score}.`; document.getElementById('endOverlay').classList.remove('hidden'); }
    else if(pHq.hp<=0){ state=STATE.OVER; document.getElementById('endTitle').textContent='DEFEAT'; document.getElementById('endStats').textContent=`HQ Anda runtuh. Skor ${score}.`; document.getElementById('endOverlay').classList.remove('hidden'); }
  }

  function render(){
    ctx.fillStyle='#0d1822'; ctx.fillRect(0,0,W,H);
    // Grid & river
    ctx.strokeStyle='rgba(148,163,184,0.08)'; ctx.lineWidth=1;
    for(let x=0;x<W;x+=40){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}
    for(let y=0;y<H;y+=40){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
    ctx.fillStyle='rgba(56,189,248,0.16)'; ctx.fillRect(W*0.47,0,W*0.06,H);
    ctx.fillStyle='#475569'; ctx.fillRect(W*0.45,H*0.44,W*0.1,H*0.12);
    // HQs
    if(pHq){ ctx.fillStyle='#0284c7'; ctx.beginPath(); ctx.arc(pHq.x,pHq.y,pHq.r,0,Math.PI*2); ctx.fill(); ctx.fillStyle='#a4f36c'; ctx.fillRect(pHq.x-28,pHq.y-38,56*(Math.max(0,pHq.hp)/400),5); }
    if(eHq){ ctx.fillStyle='#be123c'; ctx.beginPath(); ctx.arc(eHq.x,eHq.y,eHq.r,0,Math.PI*2); ctx.fill(); ctx.fillStyle='#fb7185'; ctx.fillRect(eHq.x-28,eHq.y-38,56*(Math.max(0,eHq.hp)/400),5); }
    units.forEach(u=>{ ctx.fillStyle=u.col; ctx.beginPath(); ctx.arc(u.x,u.y,u.r,0,Math.PI*2); ctx.fill(); ctx.fillStyle='#111'; ctx.fillRect(u.x-10,u.y-u.r-6,20,3); ctx.fillStyle=u.team===0?'#a4f36c':'#fb7185'; ctx.fillRect(u.x-10,u.y-u.r-6,20*(u.hp/u.maxHp),3); });
    shots.forEach(s=>{ ctx.fillStyle=s.col; ctx.beginPath(); ctx.arc(s.x,s.y,3,0,Math.PI*2); ctx.fill(); });
  }

  canvas.addEventListener('pointerdown',e=>{
    if(state!==STATE.PLAY)return; initAudio();
    const r=canvas.getBoundingClientRect(), tx=e.clientX-r.left, ty=e.clientY-r.top;
    units.filter(u=>u.team===0).forEach(u=>{ u.tx=tx+(Math.random()-0.5)*36; u.ty=ty+(Math.random()-0.5)*36; });
    sfx(680,0.06,'sine',tx/W*2-1);
  });
  document.getElementById('bScout').onclick=()=>{initAudio();if(res>=40){res-=40;spawn(0,'scout',pHq.x+46,pHq.y+(Math.random()-0.5)*80);sfx(520,0.08,'triangle');}};
  document.getElementById('bTank').onclick=()=>{initAudio();if(res>=85){res-=85;spawn(0,'tank',pHq.x+46,pHq.y+(Math.random()-0.5)*80);sfx(280,0.12,'triangle');}};
  document.getElementById('bArt').onclick=()=>{initAudio();if(res>=110){res-=110;spawn(0,'art',pHq.x+46,pHq.y+(Math.random()-0.5)*80);sfx(210,0.14,'sawtooth');}};
  document.getElementById('bAttack').onclick=()=>{initAudio();units.filter(u=>u.team===0).forEach(u=>{u.tx=eHq.x;u.ty=eHq.y;});sfx(620,0.2,'sawtooth');};
  document.getElementById('btnStart').onclick=()=>{initAudio();reset();};
  document.getElementById('btnReplay').onclick=()=>{initAudio();reset();};
  document.getElementById('btnMute').onclick=e=>{muted=!muted;if(master)master.gain.value=muted?0:0.36;e.target.textContent=muted?'OFF':'SFX';};
  document.getElementById('btnPause').onclick=e=>{if(state===STATE.PLAY){state=STATE.PAUSE;e.target.textContent='▶';}else if(state===STATE.PAUSE){state=STATE.PLAY;e.target.textContent='II';}};
  document.getElementById('btnSnap').onclick=()=>{try{canvas.toBlob(b=>{if(!b)return;const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='frontline-grid-rts.webp';a.click();},'image/webp',0.88);}catch(_){}};
  let rec=null,ch=[];
  document.getElementById('btnRec').onclick=e=>{initAudio();if(rec&&rec.state==='recording'){rec.stop();e.target.textContent='REC';return;}try{const s=canvas.captureStream(30);if(mediaDest)mediaDest.stream.getAudioTracks().forEach(t=>s.addTrack(t));const m=['video/webm;codecs=vp9,opus','video/webm'].find(x=>MediaRecorder.isTypeSupported?.(x))||'';rec=m?new MediaRecorder(s,{mimeType:m}):new MediaRecorder(s);ch=[];rec.ondataavailable=ev=>{if(ev.data.size)ch.push(ev.data);};rec.onstop=()=>{const b=new Blob(ch,{type:m||'video/webm'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='frontline-grid-rts.webm';a.click();};rec.start();e.target.textContent='STOP';}catch(_){e.target.textContent='N/A';}};

  function loop(now){const dt=Math.min((now-(last||now))/1000,0.05);last=now;fAcc+=dt;fCnt++;if(fAcc>=0.5){fps=Math.round(fCnt/fAcc);fAcc=0;fCnt=0;}step(dt);render();requestAnimationFrame(loop);}
  window.QEngineAV={version:'1.1',renderer:'canvas2d',get muted(){return muted;},getStats:()=>({score,state,fps})};
  resize(); requestAnimationFrame(loop);
})();