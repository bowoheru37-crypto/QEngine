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
  const WORLD = 1400;
  const HERO_DEFS = [
    { name:'Vanguard', hp:360, atk:28, rng:68, spd:175, col:'#38bdf8' },
    { name:'Arcane', hp:260, atk:32, rng:165, spd:168, col:'#a78bfa' },
    { name:'Archer', hp:240, atk:34, rng:195, spd:190, col:'#a4f36c' }
  ];
  const STATE = { MENU:'TITLE_MENU', PLAY:'PLAYING', PAUSE:'PAUSED', OVER:'GAME_OVER' };
  let state = STATE.MENU, picked = 0, score = 0, fps = 60, fAcc = 0, fCnt = 0, last = 0, waveTimer = 2;
  let k = 0, d = 0, a = 0, gold = 120, lv = 1, xp = 0;
  let player = null, units = [], towers = [], projs = [];
  let s1cd=0, s2cd=0, s3cd=0, atkCd=0, respawn=0;
  const keys = {}; let joyX = 0, joyY = 0;

  let actx=null, master=null, muted=false, mediaDest=null;
  function initAudio(){try{if(actx){if(actx.state==='suspended')actx.resume();return;}const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;actx=new AC();const comp=actx.createDynamicsCompressor();master=actx.createGain();master.gain.value=muted?0:0.4;const conv=actx.createConvolver();const len=Math.floor(actx.sampleRate*1.2);const ir=actx.createBuffer(2,len,actx.sampleRate);for(let c=0;c<2;c++){const dt=ir.getChannelData(c);for(let i=0;i<len;i++)dt[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.4)*0.22;}conv.buffer=ir;const rg=actx.createGain();rg.gain.value=0.22;mediaDest=actx.createMediaStreamDestination();master.connect(comp);master.connect(conv);conv.connect(rg);rg.connect(comp);comp.connect(actx.destination);comp.connect(mediaDest);}catch(_){}}
  function sfx(f,dur=0.14,type='triangle',px=0,vol=0.18){if(!actx||muted)return;try{const o=actx.createOscillator(),g=actx.createGain(),p=actx.createPanner();p.panningModel='HRTF';if(p.positionX){p.positionX.value=px;p.positionZ.value=-1;}o.type=type;o.frequency.setValueAtTime(f,actx.currentTime);o.frequency.exponentialRampToValueAtTime(Math.max(40,f*0.5),actx.currentTime+dur);g.gain.setValueAtTime(0.001,actx.currentTime);g.linearRampToValueAtTime(vol,actx.currentTime+0.01);g.gain.exponentialRampToValueAtTime(0.001,actx.currentTime+dur);o.connect(g);g.connect(p);p.connect(master);o.start();o.stop(actx.currentTime+dur+0.02);}catch(_){}}

  function resize(){const r=canvas.parentElement.getBoundingClientRect();W=Math.max(280,Math.floor(r.width));H=Math.max(240,Math.floor(r.height));canvas.width=Math.floor(W*dpr);canvas.height=Math.floor(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);}
  window.addEventListener('resize', resize);
  function postScore(){try{window.parent.postMessage({type:'qengine-score',score:Math.floor(score)},'*');}catch(_){}}

  function makeHero(team, def, x, y, isPlayer=false){
    return { team, hero:true, isPlayer, name:def.name, x, y, hp:def.hp, maxHp:def.hp, atk:def.atk, rng:def.rng, spd:def.spd, col:isPlayer?def.col:team===0?'#60a5fa':'#fb7185', r:18, cd:0, respawn:0 };
  }
  function spawnWave(){
    for(let i=0;i<3;i++){
      units.push({ team:0, hero:false, x:240+i*24, y:WORLD-240-i*24, hp:85, maxHp:85, atk:10, rng:55, spd:90, col:'#7dd3fc', r:10, cd:0 });
      units.push({ team:1, hero:false, x:WORLD-240-i*24, y:240+i*24, hp:85, maxHp:85, atk:10, rng:55, spd:90, col:'#fda4af', r:10, cd:0 });
    }
  }
  function reset(){
    const hd = HERO_DEFS[picked];
    player = makeHero(0, hd, 210, WORLD-210, true);
    units = [
      player,
      makeHero(0, HERO_DEFS[(picked+1)%3], 250, WORLD-150),
      makeHero(0, HERO_DEFS[(picked+2)%3], 150, WORLD-250),
      makeHero(1, HERO_DEFS[0], WORLD-210, 210),
      makeHero(1, HERO_DEFS[1], WORLD-260, 160),
      makeHero(1, HERO_DEFS[2], WORLD-160, 260)
    ];
    towers = [
      { team:0, core:true, x:130, y:WORLD-130, hp:900, maxHp:900, atk:36, rng:190, cd:0 },
      { team:0, core:false, x:420, y:WORLD-420, hp:520, maxHp:520, atk:28, rng:170, cd:0 },
      { team:1, core:true, x:WORLD-130, y:130, hp:900, maxHp:900, atk:36, rng:190, cd:0 },
      { team:1, core:false, x:WORLD-420, y:420, hp:520, maxHp:520, atk:28, rng:170, cd:0 }
    ];
    projs = []; k=0; d=0; a=0; gold=120; lv=1; xp=0; score=0; waveTimer=1.5; s1cd=0; s2cd=0; s3cd=0; respawn=0;
    spawnWave();
    document.getElementById('menuOverlay').classList.add('hidden');
    document.getElementById('endOverlay').classList.add('hidden');
    state = STATE.PLAY;
  }

  function findTarget(u, range){
    let best=null, bd=range;
    for(const o of units){ if(o.team===u.team||o.hp<=0)continue; const dist=Math.hypot(o.x-u.x,o.y-u.y); if(dist<bd){bd=dist;best=o;} }
    if(!best) for(const t of towers){ if(t.team===u.team||t.hp<=0)continue; const dist=Math.hypot(t.x-u.x,t.y-u.y); if(dist<bd){bd=dist;best=t;} }
    return best;
  }
  function playerAttack(){
    if(state!==STATE.PLAY||respawn>0||atkCd>0)return;
    const tgt = findTarget(player, player.rng+45);
    if(!tgt){ sfx(220,0.06,'sine',0,0.08); return; }
    atkCd = 0.42; sfx(460,0.1,'sawtooth',0.2,0.14);
    projs.push({ team:0, x:player.x, y:player.y, tx:tgt.x, ty:tgt.y, target:tgt, dmg:player.atk, col:player.col, r:6, owner:player });
  }
  function castSkill(n){
    if(state!==STATE.PLAY||respawn>0)return;
    if(n===1 && s1cd<=0){
      s1cd=3.5; sfx(620,0.2,'triangle',0.3,0.18);
      for(const u of units) if(u.team===1&&u.hp>0&&Math.hypot(u.x-player.x,u.y-player.y)<200){ u.hp-=player.atk*2.1; if(u.hp<=0) rewardKill(u); }
    } else if(n===2 && s2cd<=0){
      s2cd=6; player.hp=Math.min(player.maxHp, player.hp+90); sfx(740,0.24,'sine',-0.2,0.18);
    } else if(n===3 && s3cd<=0){
      s3cd=12; sfx(160,0.45,'sawtooth',0,0.26);
      for(const u of units) if(u.team===1&&u.hp>0&&Math.hypot(u.x-player.x,u.y-player.y)<260){ u.hp-=player.atk*3.5; if(u.hp<=0) rewardKill(u); }
      for(const t of towers) if(t.team===1&&t.hp>0&&Math.hypot(t.x-player.x,t.y-player.y)<240) t.hp-=player.atk*1.8;
    }
  }
  function rewardKill(u){
    gold += u.hero ? 140 : 25; xp += u.hero ? 80 : 18; score += u.hero ? 200 : 30;
    if(u.hero) k++;
    if(xp>=100){ xp-=100; lv++; player.maxHp+=30; player.hp=player.maxHp; player.atk+=6; }
    postScore();
  }

  function step(dt){
    if(state!==STATE.PLAY)return;
    atkCd=Math.max(0,atkCd-dt); s1cd=Math.max(0,s1cd-dt); s2cd=Math.max(0,s2cd-dt); s3cd=Math.max(0,s3cd-dt);
    waveTimer-=dt; if(waveTimer<=0){ waveTimer=12; if(units.filter(u=>!u.hero).length<22) spawnWave(); }
    if(respawn>0){ respawn-=dt; if(respawn<=0){ player.hp=player.maxHp; player.x=180; player.y=WORLD-180; } }
    else {
      let mx=joyX, my=joyY;
      if(keys.KeyA||keys.ArrowLeft) mx-=1; if(keys.KeyD||keys.ArrowRight) mx+=1;
      if(keys.KeyW||keys.ArrowUp) my-=1; if(keys.KeyS||keys.ArrowDown) my+=1;
      const m=Math.hypot(mx,my); if(m>0.05){ player.x+=mx/Math.max(1,m)*player.spd*dt; player.y+=my/Math.max(1,m)*player.spd*dt; }
      player.x=Math.max(40,Math.min(WORLD-40,player.x)); player.y=Math.max(40,Math.min(WORLD-40,player.y));
    }

    // AI & minions
    for(const u of units){
      if(u.isPlayer||u.hp<=0)continue;
      u.cd=Math.max(0,u.cd-dt);
      const tgt = findTarget(u, u.hero?260:190);
      if(tgt){
        const dist=Math.hypot(tgt.x-u.x,tgt.y-u.y);
        if(dist>u.rng){ u.x+=(tgt.x-u.x)/dist*u.spd*dt; u.y+=(tgt.y-u.y)/dist*u.spd*dt; }
        else if(u.cd<=0){ u.cd=u.hero?0.9:1.1; projs.push({team:u.team,x:u.x,y:u.y,target:tgt,dmg:u.atk,col:u.col,r:4,owner:u}); }
      } else {
        const gx=u.team===0?WORLD-130:130, gy=u.team===0?130:WORLD-130;
        const dist=Math.hypot(gx-u.x,gy-u.y); if(dist>30){ u.x+=(gx-u.x)/dist*u.spd*dt; u.y+=(gy-u.y)/dist*u.spd*dt; }
      }
    }
    for(const t of towers){
      if(t.hp<=0)continue; t.cd=Math.max(0,t.cd-dt);
      const tgt=findTarget(t, t.rng);
      if(tgt && t.cd<=0){ t.cd=1.05; projs.push({team:t.team,x:t.x,y:t.y,target:tgt,dmg:t.atk,col:t.team===0?'#38bdf8':'#f43f5e',r:7,owner:t}); }
    }
    projs = projs.filter(p => {
      if(!p.target||p.target.hp<=0)return false;
      const dx=p.target.x-p.x, dy=p.target.y-p.y, dist=Math.hypot(dx,dy);
      if(dist<18){
        p.target.hp-=p.dmg;
        if(p.target.hp<=0 && p.owner===player) rewardKill(p.target);
        if(p.target===player && player.hp<=0 && respawn<=0){ d++; respawn=4; sfx(120,0.4,'sawtooth'); }
        return false;
      }
      p.x+=(dx/dist)*440*dt; p.y+=(dy/dist)*440*dt; return true;
    });
    units = units.filter(u => u.isPlayer || u.hp > 0);
    // Respawn fallen AI heroes
    if(units.filter(u=>u.hero&&u.team===1).length < 3 && Math.random()<dt*0.25) units.push(makeHero(1,HERO_DEFS[Math.floor(Math.random()*3)],WORLD-190,190));
    if(units.filter(u=>u.hero&&u.team===0).length < 3 && Math.random()<dt*0.25) units.push(makeHero(0,HERO_DEFS[Math.floor(Math.random()*3)],190,WORLD-190));

    const bc = towers.find(t=>t.team===0&&t.core), rc = towers.find(t=>t.team===1&&t.core);
    const bp = Math.max(0, Math.round((bc?.hp||0)/9)), rp = Math.max(0, Math.round((rc?.hp||0)/9));
    document.getElementById('blueCore').textContent = bp;
    document.getElementById('redCore').textContent = rp;
    document.getElementById('kda').textContent = `${k}/${d}/${a}`;
    document.getElementById('lv').textContent = lv;
    document.getElementById('gold').textContent = gold;
    document.getElementById('btnS1').textContent = s1cd>0?s1cd.toFixed(1):'S1';
    document.getElementById('btnS2').textContent = s2cd>0?s2cd.toFixed(1):'S2';
    document.getElementById('btnS3').textContent = s3cd>0?s3cd.toFixed(1):'ULT';
    if(rp<=0){ state=STATE.OVER; score+=500; postScore(); document.getElementById('endTitle').textContent='VICTORY!'; document.getElementById('endStats').textContent=`KDA ${k}/${d}/${a} · LV ${lv} · Skor ${score}`; document.getElementById('endOverlay').classList.remove('hidden'); }
    else if(bp<=0){ state=STATE.OVER; document.getElementById('endTitle').textContent='DEFEAT'; document.getElementById('endStats').textContent=`KDA ${k}/${d}/${a} · Skor ${score}`; document.getElementById('endOverlay').classList.remove('hidden'); }
  }

  function render(){
    const cx = player ? player.x - W/2 : WORLD/2 - W/2;
    const cy = player ? player.y - H/2 : WORLD/2 - H/2;
    ctx.fillStyle='#10261e'; ctx.fillRect(0,0,W,H);
    ctx.save(); ctx.translate(-cx,-cy);
    // Main lane & river
    ctx.strokeStyle='#3d3528'; ctx.lineWidth=130; ctx.beginPath(); ctx.moveTo(90,WORLD-90); ctx.lineTo(WORLD-90,90); ctx.stroke();
    ctx.strokeStyle='rgba(56,189,248,0.22)'; ctx.lineWidth=90; ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(WORLD,WORLD); ctx.stroke();
    // Bases
    ctx.fillStyle='rgba(56,189,248,0.18)'; ctx.beginPath(); ctx.arc(130,WORLD-130,150,0,Math.PI*2); ctx.fill();
    ctx.fillStyle='rgba(244,63,94,0.18)'; ctx.beginPath(); ctx.arc(WORLD-130,130,150,0,Math.PI*2); ctx.fill();
    towers.forEach(t=>{ if(t.hp<=0)return; ctx.fillStyle=t.team===0?'#0284c7':'#be123c'; ctx.beginPath(); ctx.arc(t.x,t.y,t.core?34:22,0,Math.PI*2); ctx.fill(); ctx.fillStyle='#111'; ctx.fillRect(t.x-26,t.y-42,52,6); ctx.fillStyle=t.team===0?'#38bdf8':'#f43f5e'; ctx.fillRect(t.x-26,t.y-42,52*(t.hp/t.maxHp),6); });
    units.forEach(u=>{ if(u.hp<=0)return; ctx.fillStyle=u.col; ctx.beginPath(); ctx.arc(u.x,u.y,u.r,0,Math.PI*2); ctx.fill(); if(u.isPlayer){ctx.strokeStyle='#fff';ctx.lineWidth=2.5;ctx.stroke();} ctx.fillStyle='#111'; ctx.fillRect(u.x-16,u.y-u.r-9,32,4); ctx.fillStyle=u.team===0?'#a4f36c':'#fb7185'; ctx.fillRect(u.x-16,u.y-u.r-9,32*Math.max(0,u.hp/u.maxHp),4); });
    projs.forEach(p=>{ ctx.fillStyle=p.col; ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2); ctx.fill(); });
    ctx.restore();
    // Minimap
    const ms=78, mx=W-ms-10, my=58;
    ctx.fillStyle='rgba(7,12,20,0.78)'; ctx.fillRect(mx,my,ms,ms); ctx.strokeStyle='rgba(148,163,184,0.4)'; ctx.strokeRect(mx,my,ms,ms);
    towers.forEach(t=>{if(t.hp<=0)return;ctx.fillStyle=t.team===0?'#38bdf8':'#f43f5e';ctx.fillRect(mx+t.x/WORLD*ms-3,my+t.y/WORLD*ms-3,6,6);});
    units.forEach(u=>{ctx.fillStyle=u.isPlayer?'#a4f36c':u.team===0?'#7dd3fc':'#fb7185';ctx.fillRect(mx+u.x/WORLD*ms-2,my+u.y/WORLD*ms-2,u.hero?4:2,u.hero?4:2);});
  }

  document.querySelectorAll('#heroPick [data-hero]').forEach(b=>{
    b.onclick=()=>{ picked=Number(b.dataset.hero); document.querySelectorAll('#heroPick .btn').forEach(x=>x.classList.toggle('sel',x===b)); };
  });
  window.addEventListener('keydown', e=>{ keys[e.code]=true; if(e.code==='Space'){initAudio();playerAttack();} if(e.code==='Digit1')castSkill(1); if(e.code==='Digit2')castSkill(2); if(e.code==='Digit3')castSkill(3); });
  window.addEventListener('keyup', e=>{ keys[e.code]=false; });
  const pad=document.getElementById('pad'), knob=document.getElementById('knob'); let pid=null;
  const mv=e=>{const r=pad.getBoundingClientRect();const dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2;const mr=r.width*0.36,dist=Math.hypot(dx,dy),s=dist>mr?mr/dist:1;joyX=(dx*s)/mr;joyY=(dy*s)/mr;knob.style.transform=`translate(${dx*s}px,${dy*s}px)`;};
  pad.addEventListener('pointerdown',e=>{pid=e.pointerId;pad.setPointerCapture(e.pointerId);initAudio();mv(e);});
  pad.addEventListener('pointermove',e=>{if(e.pointerId===pid)mv(e);});
  const endP=e=>{if(e.pointerId===pid){pid=null;joyX=0;joyY=0;knob.style.transform='';}};
  pad.addEventListener('pointerup',endP); pad.addEventListener('pointercancel',endP);

  document.getElementById('btnStart').onclick=()=>{initAudio();reset();};
  document.getElementById('btnReplay').onclick=()=>{initAudio();reset();};
  document.getElementById('btnAtk').onclick=()=>{initAudio();playerAttack();};
  document.getElementById('btnS1').onclick=()=>{initAudio();castSkill(1);};
  document.getElementById('btnS2').onclick=()=>{initAudio();castSkill(2);};
  document.getElementById('btnS3').onclick=()=>{initAudio();castSkill(3);};
  document.getElementById('btnRecall').onclick=()=>{initAudio();if(player){player.x=180;player.y=WORLD-180;player.hp=player.maxHp;sfx(580,0.2,'sine');}};
  document.getElementById('btnShop').onclick=()=>{if(gold>=100&&player){gold-=100;player.atk+=8;sfx(820,0.18,'triangle');}};
  document.getElementById('btnMute').onclick=e=>{muted=!muted;if(master)master.gain.value=muted?0:0.4;e.target.textContent=muted?'OFF':'SFX';};
  document.getElementById('btnPause').onclick=e=>{if(state===STATE.PLAY){state=STATE.PAUSE;e.target.textContent='▶';}else if(state===STATE.PAUSE){state=STATE.PLAY;e.target.textContent='II';}};
  document.getElementById('btnSnap').onclick=()=>{try{canvas.toBlob(b=>{if(!b)return;const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='apex-lanes-moba.webp';a.click();},'image/webp',0.88);}catch(_){}};
  let rec=null,ch=[];
  document.getElementById('btnRec').onclick=e=>{initAudio();if(rec&&rec.state==='recording'){rec.stop();e.target.textContent='REC';return;}try{const s=canvas.captureStream(30);if(mediaDest)mediaDest.stream.getAudioTracks().forEach(t=>s.addTrack(t));const m=['video/webm;codecs=vp9,opus','video/webm'].find(x=>MediaRecorder.isTypeSupported?.(x))||'';rec=m?new MediaRecorder(s,{mimeType:m}):new MediaRecorder(s);ch=[];rec.ondataavailable=ev=>{if(ev.data.size)ch.push(ev.data);};rec.onstop=()=>{const b=new Blob(ch,{type:m||'video/webm'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='apex-lanes-moba.webm';a.click();};rec.start();e.target.textContent='STOP';}catch(_){e.target.textContent='N/A';}};

  function loop(now){const dt=Math.min((now-(last||now))/1000,0.05);last=now;fAcc+=dt;fCnt++;if(fAcc>=0.5){fps=Math.round(fCnt/fAcc);fAcc=0;fCnt=0;}step(dt);render();requestAnimationFrame(loop);}
  window.QEngineAV={version:'1.1',renderer:'canvas2d',get muted(){return muted;},getStats:()=>({score,state,fps})};
  resize(); requestAnimationFrame(loop);
})();