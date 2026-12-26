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
  let W = 600, H = 120;
  const STATE = { MENU:'TITLE_MENU', PLAY:'PLAYING', PAUSE:'PAUSED', OVER:'GAME_OVER' };
  let state = STATE.MENU, simSpeed = 1, day = 1, dayAcc = 0, cash = 800, stock = 40, rep = 55, staff = 2, price = 8, quality = 1, mktDays = 0, score = 0, fps = 60, fAcc = 0, fCnt = 0, last = 0;
  let history = [800];
  const guests = Array.from({length:12},(_,i)=>({x:i*50,spd:28+Math.random()*30,col:i%2?'#38bdf8':'#facc15'}));

  let actx=null, master=null, muted=false, mediaDest=null;
  function initAudio(){try{if(actx){if(actx.state==='suspended')actx.resume();return;}const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;actx=new AC();const comp=actx.createDynamicsCompressor();master=actx.createGain();master.gain.value=muted?0:0.32;const conv=actx.createConvolver();const len=Math.floor(actx.sampleRate*1.0);const ir=actx.createBuffer(2,len,actx.sampleRate);for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.5)*0.18;}conv.buffer=ir;const rg=actx.createGain();rg.gain.value=0.18;mediaDest=actx.createMediaStreamDestination();master.connect(comp);master.connect(conv);conv.connect(rg);rg.connect(comp);comp.connect(actx.destination);comp.connect(mediaDest);}catch(_){}}
  function chime(f=780){if(!actx||muted)return;try{const o=actx.createOscillator(),g=actx.createGain(),p=actx.createPanner();p.panningModel='HRTF';o.type='sine';o.frequency.setValueAtTime(f,actx.currentTime);o.frequency.exponentialRampToValueAtTime(f*1.3,actx.currentTime+0.09);g.gain.setValueAtTime(0.001,actx.currentTime);g.linearRampToValueAtTime(0.14,actx.currentTime+0.01);g.gain.exponentialRampToValueAtTime(0.001,actx.currentTime+0.14);o.connect(g);g.connect(p);p.connect(master);o.start();o.stop(actx.currentTime+0.15);}catch(_){}}

  function resize(){const r=canvas.getBoundingClientRect();W=Math.max(260,Math.floor(r.width));H=120;canvas.width=Math.floor(W*dpr);canvas.height=Math.floor(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);}
  window.addEventListener('resize', resize);
  function postScore(){try{window.parent.postMessage({type:'qengine-score',score:Math.floor(score)},'*');}catch(_){}}
  function updateChart(){
    const maxV = Math.max(1000, ...history), minV = Math.min(0, ...history), rng = Math.max(1, maxV - minV);
    const pts = history.map((v,i)=>`${(i/Math.max(1,history.length-1))*240},${64 - ((v-minV)/rng)*56}`).join(' ');
    document.getElementById('chartLine').setAttribute('points', pts);
  }
  function updateUI(){
    document.getElementById('day').textContent=day;
    document.getElementById('cash').textContent=Math.floor(cash);
    document.getElementById('stock').textContent=stock;
    document.getElementById('rep').textContent=Math.round(rep);
    document.getElementById('staff').textContent=staff;
    document.getElementById('price').textContent=price;
    document.getElementById('margin').textContent=price-3;
  }
  function simDay(){
    day++;
    const priceFactor = Math.max(0.25, 1.55 - price*0.09 + quality*0.18);
    const mktBoost = mktDays > 0 ? 1.45 : 1; if(mktDays>0) mktDays--;
    const demand = Math.floor((8 + rep*0.18) * priceFactor * mktBoost);
    const cap = staff * 14;
    const sold = Math.min(stock, demand, cap);
    stock -= sold;
    const revenue = sold * price;
    const payroll = staff * 24 + 35; // gaji + sewa
    cash += revenue - payroll;
    rep = Math.max(10, Math.min(100, rep + (sold >= demand*0.8 ? 1.8 : -2.2) + (price > 13 ? -2 : 0.4)));
    // Dynamic market event
    const roll = Math.random();
    let msg = `Hari ${day}: terjual ${sold} cup (+$${revenue}, biaya -$${payroll}).`;
    if(roll < 0.14){ const b=120; cash+=b; msg=`🔥 Viral tren kopi! Bonus pesanan +$${b}.`; chime(920); }
    else if(roll > 0.90){ cash-=75; msg=`⚠️ Kompetitor diskon besar; margin tertekan (-$75).`; chime(220); }
    document.getElementById('eventLog').textContent = msg;
    history.push(cash); if(history.length > 24) history.shift();
    score = Math.max(score, Math.floor(cash)); postScore(); updateChart(); updateUI();
    if(cash >= 5000){
      state=STATE.OVER; document.getElementById('endTitle').textContent='SUKSES IPO!';
      document.getElementById('endStats').textContent=`Tercapai di Hari ${day} · Kas $${Math.floor(cash)} · Reputasi ${Math.round(rep)}%.`;
      document.getElementById('endOverlay').classList.remove('hidden');
    } else if(cash < -200){
      state=STATE.OVER; document.getElementById('endTitle').textContent='Bangkrut';
      document.getElementById('endStats').textContent=`Bertahan ${day} hari · Reputasi ${Math.round(rep)}%.`;
      document.getElementById('endOverlay').classList.remove('hidden');
    }
  }
  function reset(){
    day=1; dayAcc=0; cash=800; stock=40; rep=55; staff=2; price=8; quality=1; mktDays=0; score=0; history=[800];
    document.getElementById('eventLog').textContent='Pasar stabil. Target IPO: Kas $5.000!';
    document.getElementById('menuOverlay').classList.add('hidden');
    document.getElementById('endOverlay').classList.add('hidden');
    updateChart(); updateUI(); state=STATE.PLAY;
  }

  function step(dt){
    if(state!==STATE.PLAY)return;
    guests.forEach(g=>{ g.x += g.spd*dt*(0.5+simSpeed*0.5); if(g.x>W+20) g.x=-20; });
    dayAcc += dt * simSpeed;
    if(dayAcc >= 2.2){ dayAcc = 0; simDay(); }
  }
  function draw(){
    ctx.fillStyle='#0b1019'; ctx.fillRect(0,0,W,H);
    ctx.fillStyle='#3f2d21'; ctx.fillRect(16,20,W-32,58);
    ctx.fillStyle='#fb923c'; ctx.fillRect(16,14,W-32,12);
    ctx.fillStyle='#facc15'; for(let i=0;i<Math.min(10,staff);i++) ctx.fillRect(36+i*28,44,14,22);
    ctx.fillStyle='#334155'; ctx.fillRect(0,82,W,38);
    guests.forEach(g=>{ ctx.fillStyle=g.col; ctx.beginPath(); ctx.arc(g.x,96,7,0,Math.PI*2); ctx.fill(); });
  }

  const setSpd = s => {
    simSpeed=s; state=s===0?STATE.PAUSE:STATE.PLAY;
    ['spd0','spd1','spd2'].forEach((id,idx)=>document.getElementById(id).classList.toggle('active',idx===s));
  };
  document.getElementById('spd0').onclick=()=>setSpd(0);
  document.getElementById('spd1').onclick=()=>setSpd(1);
  document.getElementById('spd2').onclick=()=>setSpd(2);
  document.getElementById('pDown').onclick=()=>{price=Math.max(4,price-1);updateUI();};
  document.getElementById('pUp').onclick=()=>{price=Math.min(20,price+1);updateUI();};
  document.getElementById('bRestock').onclick=()=>{initAudio();if(cash>=90){cash-=90;stock+=30;chime(660);updateUI();}};
  document.getElementById('bHire').onclick=()=>{initAudio();if(cash>=200){cash-=200;staff++;chime(720);updateUI();}};
  document.getElementById('bMkt').onclick=()=>{initAudio();if(cash>=140){cash-=140;mktDays+=5;chime(840);updateUI();}};
  document.getElementById('bRnd').onclick=()=>{initAudio();if(cash>=260){cash-=260;quality+=1;rep=Math.min(100,rep+5);chime(960);updateUI();}};
  document.getElementById('btnStart').onclick=()=>{initAudio();reset();};
  document.getElementById('btnReplay').onclick=()=>{initAudio();reset();};
  document.getElementById('btnMute').onclick=e=>{muted=!muted;if(master)master.gain.value=muted?0:0.32;e.target.textContent=muted?'OFF':'SFX';};
  document.getElementById('btnSnap').onclick=()=>{try{canvas.toBlob(b=>{if(!b)return;const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='kopi-nusantara-sim.webp';a.click();},'image/webp',0.88);}catch(_){}};
  let rec=null,ch=[];
  document.getElementById('btnRec').onclick=e=>{initAudio();if(rec&&rec.state==='recording'){rec.stop();e.target.textContent='REC';return;}try{const s=canvas.captureStream(30);if(mediaDest)mediaDest.stream.getAudioTracks().forEach(t=>s.addTrack(t));const m=['video/webm;codecs=vp9,opus','video/webm'].find(x=>MediaRecorder.isTypeSupported?.(x))||'';rec=m?new MediaRecorder(s,{mimeType:m}):new MediaRecorder(s);ch=[];rec.ondataavailable=ev=>{if(ev.data.size)ch.push(ev.data);};rec.onstop=()=>{const b=new Blob(ch,{type:m||'video/webm'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='kopi-nusantara-sim.webm';a.click();};rec.start();e.target.textContent='STOP';}catch(_){e.target.textContent='N/A';}};

  function loop(now){const dt=Math.min((now-(last||now))/1000,0.05);last=now;fAcc+=dt;fCnt++;if(fAcc>=0.5){fps=Math.round(fCnt/fAcc);fAcc=0;fCnt=0;}step(dt);draw();requestAnimationFrame(loop);}
  window.QEngineAV={version:'1.1',renderer:'canvas2d',get muted(){return muted;},getStats:()=>({score,state,fps})};
  resize(); updateUI(); requestAnimationFrame(loop);
})();