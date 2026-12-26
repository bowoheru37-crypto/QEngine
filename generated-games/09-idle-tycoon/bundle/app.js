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
  let W = 600, H = 145;
  const STATE = { MENU:'TITLE_MENU', PLAY:'PLAYING', PAUSE:'PAUSED' };
  let state = STATE.MENU, cash = 10, totalEarned = 0, crystals = 0, buyMode = 1, score = 0, combo = 1, comboT = 0, fps = 60, fAcc = 0, fCnt = 0, last = 0;

  const units = [
    { name:'Kios Kopi', base:10, inc:1.2, lvl:0, mgr:false, mgrCost:80, col:'#fb923c' },
    { name:'Studio Aplikasi', base:65, inc:8, lvl:0, mgr:false, mgrCost:420, col:'#38bdf8' },
    { name:'Pabrik Gadget', base:360, inc:42, lvl:0, mgr:false, mgrCost:2400, col:'#a78bfa' },
    { name:'Cloud Center', base:1900, inc:195, lvl:0, mgr:false, mgrCost:11000, col:'#a4f36c' },
    { name:'Energi Surya', base:9800, inc:890, lvl:0, mgr:false, mgrCost:52000, col:'#facc15' },
    { name:'Stasiun Logistik', base:48000, inc:4100, lvl:0, mgr:false, mgrCost:240000, col:'#fb7185' }
  ];
  const coins = Array.from({length:30},()=>({a:false,x:0,y:0,vy:0,l:0}));
  const drone = { x:-60, active:false, timer:14 };

  let actx=null, master=null, muted=false, mediaDest=null;
  function initAudio(){try{if(actx){if(actx.state==='suspended')actx.resume();return;}const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;actx=new AC();const comp=actx.createDynamicsCompressor();master=actx.createGain();master.gain.value=muted?0:0.32;const conv=actx.createConvolver();const len=Math.floor(actx.sampleRate*1.1);const ir=actx.createBuffer(2,len,actx.sampleRate);for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.5)*0.2;}conv.buffer=ir;const rg=actx.createGain();rg.gain.value=0.2;mediaDest=actx.createMediaStreamDestination();master.connect(comp);master.connect(conv);conv.connect(rg);rg.connect(comp);comp.connect(actx.destination);comp.connect(mediaDest);}catch(_){}}
  function chime(f=720, px=0){if(!actx||muted)return;try{const o=actx.createOscillator(),g=actx.createGain(),p=actx.createPanner();p.panningModel='HRTF';if(p.positionX){p.positionX.value=px;p.positionY.value=1.5;p.positionZ.value=-1;}o.type='sine';o.frequency.setValueAtTime(f,actx.currentTime);o.frequency.exponentialRampToValueAtTime(f*1.25,actx.currentTime+0.11);g.gain.setValueAtTime(0.001,actx.currentTime);g.linearRampToValueAtTime(0.16,actx.currentTime+0.01);g.gain.exponentialRampToValueAtTime(0.001,actx.currentTime+0.16);o.connect(g);g.connect(p);p.connect(master);o.start();o.stop(actx.currentTime+0.18);}catch(_){}}

  function fmt(n){if(n>=1e9)return(n/1e9).toFixed(2)+'B';if(n>=1e6)return(n/1e6).toFixed(2)+'M';if(n>=1e3)return(n/1e3).toFixed(1)+'K';return Math.floor(n).toString();}
  function mult(){return 1 + crystals * 0.5;}
  function unitCost(u, count=buyMode){let total=0;for(let i=0;i<count;i++)total+=Math.floor(u.base*Math.pow(1.16,u.lvl+i));return total;}
  function cps(){return units.reduce((s,u)=>s + u.lvl*u.inc*(u.mgr?1.35:1), 0) * mult();}
  function resize(){const r=canvas.parentElement.getBoundingClientRect();W=Math.max(260,Math.floor(r.width));H=Math.max(100,Math.floor(r.height));canvas.width=Math.floor(W*dpr);canvas.height=Math.floor(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);}
  window.addEventListener('resize',resize);
  function postScore(){try{window.parent.postMessage({type:'qengine-score',score:Math.floor(score)},'*');}catch(_){}}

  function spawnCoin(x){const c=coins.find(k=>!k.a);if(!c)return;c.a=true;c.x=x;c.y=H-36;c.vy=-70-Math.random()*40;c.l=0.8;}
  function save(){try{localStorage.setItem('brewtech_tycoon',JSON.stringify({cash,totalEarned,crystals,ts:Date.now(),units:units.map(u=>({l:u.lvl,m:u.mgr}))}));}catch(_){}}
  function load(){try{const raw=localStorage.getItem('brewtech_tycoon');if(!raw)return;const d=JSON.parse(raw);cash=d.cash||10;totalEarned=d.totalEarned||0;crystals=d.crystals||0;(d.units||[]).forEach((x,i)=>{if(units[i]){units[i].lvl=x.l||0;units[i].mgr=Boolean(x.m);}});const offSec=Math.min(3600,Math.max(0,(Date.now()-(d.ts||Date.now()))/1000));if(offSec>5)cash+=cps()*offSec*0.5;}catch(_){}}

  function renderUnits(){
    const el=document.getElementById('unitList'); el.innerHTML='';
    units.forEach((u,i)=>{
      const cost=unitCost(u, buyMode);
      const card=document.createElement('div'); card.className='unit';
      card.innerHTML=`<h3><span>${u.name}</span><span style="color:${u.col}">LV ${u.lvl}</span></h3><small>+${fmt(u.inc*mult())}/dtk per lv${u.mgr?' · AUTO ON':''}</small>`;
      const row=document.createElement('div'); row.style.cssText='display:flex;gap:6px;flex-wrap:wrap';
      const bBuy=document.createElement('button'); bBuy.className='btn primary'; bBuy.style.flex='1'; bBuy.textContent=`Beli x${buyMode} ($${fmt(cost)})`; bBuy.disabled=cash<cost;
      bBuy.onclick=()=>{if(cash<cost)return;cash-=cost;u.lvl+=buyMode;score+=15*buyMode;chime(560+i*60,(i-2.5)*0.4);postScore();save();renderUnits();};
      const bMgr=document.createElement('button'); bMgr.className='btn'; bMgr.textContent=u.mgr?'AUTO':`Mgr $${fmt(u.mgrCost)}`; bMgr.disabled=u.mgr||cash<u.mgrCost;
      bMgr.onclick=()=>{if(u.mgr||cash<u.mgrCost)return;cash-=u.mgrCost;u.mgr=true;score+=120;chime(880,0.2);save();renderUnits();};
      row.appendChild(bBuy); row.appendChild(bMgr); card.appendChild(row); el.appendChild(card);
    });
  }

  function step(dt){
    if(state!==STATE.PLAY)return;
    const gain=cps()*dt; cash+=gain; totalEarned+=gain; score=Math.max(score, Math.floor(totalEarned/5));
    if(comboT>0){comboT-=dt;if(comboT<=0)combo=1;}
    drone.timer-=dt;
    if(!drone.active && drone.timer<=0){drone.active=true;drone.x=-40;}
    if(drone.active){drone.x+=dt*85;if(drone.x>W+40){drone.active=false;drone.timer=18;}}
    coins.forEach(c=>{if(!c.a)return;c.y+=c.vy*dt;c.vy+=120*dt;c.l-=dt;if(c.l<=0)c.a=false;});
    document.getElementById('cash').textContent=fmt(cash);
    document.getElementById('cps').textContent=fmt(cps());
    document.getElementById('crys').textContent=crystals;
    document.getElementById('mult').textContent=mult().toFixed(1);
    document.getElementById('tapVal').textContent=fmt(Math.max(1,1+cps()*0.08)*combo*mult());
    if(Math.random()<dt*2) renderUnits();
  }
  function draw(t){
    const grad=ctx.createLinearGradient(0,0,0,H); grad.addColorStop(0,'#0f172a'); grad.addColorStop(1,'#1e293b');
    ctx.fillStyle=grad; ctx.fillRect(0,0,W,H);
    ctx.fillStyle='#334155'; ctx.fillRect(0,H-28,W,28);
    units.forEach((u,i)=>{
      const bw=Math.max(28,(W-40)/6-8), x=20+i*(bw+8), bh=u.lvl>0?Math.min(H-48,26+u.lvl*4):14;
      ctx.fillStyle=u.lvl>0?u.col:'#475569'; ctx.fillRect(x, H-28-bh, bw, bh);
      if(u.lvl>0){ ctx.fillStyle='rgba(255,255,255,0.65)'; ctx.fillRect(x+6, H-28-bh+6+((t*18+i*7)%Math.max(4,bh-12)), bw-12, 3); }
    });
    if(drone.active){ ctx.fillStyle='#facc15'; ctx.fillRect(drone.x-16,22,32,12); ctx.fillStyle='#fef08a'; ctx.fillRect(drone.x-6,14,12,8); }
    coins.forEach(c=>{ if(!c.a)return; ctx.fillStyle='#facc15'; ctx.beginPath(); ctx.arc(c.x,c.y,5,0,Math.PI*2); ctx.fill(); });
  }

  canvas.addEventListener('pointerdown',e=>{
    const r=canvas.getBoundingClientRect(), mx=e.clientX-r.left, my=e.clientY-r.top;
    if(drone.active && Math.hypot(mx-drone.x,my-28)<36){
      const bonus=Math.max(50, cps()*18); cash+=bonus; totalEarned+=bonus; drone.active=false; drone.timer=20;
      chime(1040,0); spawnCoin(drone.x); save(); renderUnits();
    }
  });
  document.getElementById('btnTap').onclick=()=>{initAudio();const v=Math.max(1,1+cps()*0.08)*combo*mult();cash+=v;totalEarned+=v;combo=Math.min(5,combo+0.25);comboT=2.2;spawnCoin(W*0.2+Math.random()*W*0.6);chime(660+combo*50,(Math.random()-0.5)*1.2);postScore();renderUnits();};
  document.getElementById('btnBuyMode').onclick=e=>{buyMode=buyMode===1?10:1;e.target.textContent=`x${buyMode}`;renderUnits();};
  document.getElementById('btnPrestige').onclick=()=>{if(totalEarned<2000)return;const gain=Math.floor(Math.sqrt(totalEarned/1500));crystals+=Math.max(1,gain);cash=10;totalEarned=0;units.forEach(u=>{u.lvl=0;u.mgr=false;});chime(980,0);save();renderUnits();};
  document.getElementById('btnStart').onclick=()=>{initAudio();load();document.getElementById('menuOverlay').classList.add('hidden');state=STATE.PLAY;renderUnits();};
  document.getElementById('btnPause').onclick=e=>{if(state===STATE.PLAY){state=STATE.PAUSE;e.target.textContent='▶';}else if(state===STATE.PAUSE){state=STATE.PLAY;e.target.textContent='II';}};
  document.getElementById('btnMute').onclick=e=>{muted=!muted;if(master)master.gain.value=muted?0:0.32;e.target.textContent=muted?'OFF':'SFX';};
  document.getElementById('btnSnap').onclick=()=>{try{canvas.toBlob(b=>{if(!b)return;const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='brewtech-empire.webp';a.click();},'image/webp',0.88);}catch(_){}};
  let rec=null,ch=[];
  document.getElementById('btnRec').onclick=e=>{initAudio();if(rec&&rec.state==='recording'){rec.stop();e.target.textContent='REC';return;}try{const s=canvas.captureStream(30);if(mediaDest)mediaDest.stream.getAudioTracks().forEach(t=>s.addTrack(t));const m=['video/webm;codecs=vp9,opus','video/webm'].find(x=>MediaRecorder.isTypeSupported?.(x))||'';rec=m?new MediaRecorder(s,{mimeType:m}):new MediaRecorder(s);ch=[];rec.ondataavailable=ev=>{if(ev.data.size)ch.push(ev.data);};rec.onstop=()=>{const b=new Blob(ch,{type:m||'video/webm'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='brewtech-empire.webm';a.click();};rec.start();e.target.textContent='STOP';}catch(_){e.target.textContent='N/A';}};

  function loop(now){const dt=Math.min((now-(last||now))/1000,0.05);last=now;fAcc+=dt;fCnt++;if(fAcc>=0.5){fps=Math.round(fCnt/fAcc);fAcc=0;fCnt=0;}step(dt);draw(now/1000);requestAnimationFrame(loop);}
  window.QEngineAV={version:'1.1',renderer:'canvas2d',get muted(){return muted;},getStats:()=>({score,state,fps})};
  resize(); renderUnits(); requestAnimationFrame(loop);
})();