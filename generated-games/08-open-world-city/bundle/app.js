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
  let state = STATE.MENU, score = 0, cash = 0, stars = 0, tokensGot = 0, inCar = false, fps = 60, fAcc = 0, fCnt = 0, last = 0;

  const player = { x:0, z:0, a:0 };
  const car = { x:3.2, z:2.2, a:0, spd:0 };
  const buildings = [];
  for(let gx=-2; gx<=2; gx++){
    for(let gz=-2; gz<=2; gz++){
      if(gx===0 && gz===0) continue;
      buildings.push({ x:gx*16, z:gz*16, w:8, h:6 + Math.abs(gx*3+gz*5)%10, col: (gx+gz)%2?'#1e3a5f':'#334155' });
    }
  }
  const traffic = [
    { x:-8, z:-20, vz:6, col:'#fb7185' },
    { x:8, z:20, vz:-6, col:'#38bdf8' },
    { x:24, z:-10, vz:5, col:'#a4f36c' }
  ];
  let tokens = [
    {x:0,z:12,t:false},{x:16,z:8,t:false},{x:-16,z:-8,t:false},
    {x:8,z:-24,t:false},{x:-8,z:24,t:false},{x:24,z:24,t:false}
  ];
  const drone = { x:-18, z:18, ang:0 };
  const keys = {}; let joyX = 0, joyY = 0;

  let actx=null, master=null, muted=false, mediaDest=null, ambPan=null;
  function initAudio(){try{if(actx){if(actx.state==='suspended')actx.resume();return;}const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;actx=new AC();const comp=actx.createDynamicsCompressor();master=actx.createGain();master.gain.value=muted?0:0.4;const conv=actx.createConvolver();const len=Math.floor(actx.sampleRate*1.2);const ir=actx.createBuffer(2,len,actx.sampleRate);for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.5)*0.24;}conv.buffer=ir;const rg=actx.createGain();rg.gain.value=0.22;mediaDest=actx.createMediaStreamDestination();master.connect(comp);master.connect(conv);conv.connect(rg);rg.connect(comp);comp.connect(actx.destination);comp.connect(mediaDest);const o=actx.createOscillator();o.type='sine';o.frequency.value=65;const og=actx.createGain();og.gain.value=0.05;ambPan=actx.createPanner();ambPan.panningModel='HRTF';o.connect(og);og.connect(ambPan);ambPan.connect(master);o.start();}catch(_){}}
  function sfx(f,dur=0.16,type='triangle',px=0,vol=0.2){if(!actx||muted)return;try{const o=actx.createOscillator(),g=actx.createGain(),p=actx.createPanner();p.panningModel='HRTF';if(p.positionX){p.positionX.value=px;p.positionZ.value=-1;}o.type=type;o.frequency.setValueAtTime(f,actx.currentTime);o.frequency.exponentialRampToValueAtTime(Math.max(50,f*0.6),actx.currentTime+dur);g.gain.setValueAtTime(0.001,actx.currentTime);g.linearRampToValueAtTime(vol,actx.currentTime+0.01);g.gain.exponentialRampToValueAtTime(0.001,actx.currentTime+dur);o.connect(g);g.connect(p);p.connect(master);o.start();o.stop(actx.currentTime+dur+0.02);}catch(_){}}

  function resize(){const r=canvas.parentElement.getBoundingClientRect();W=Math.max(280,Math.floor(r.width));H=Math.max(240,Math.floor(r.height));canvas.width=Math.floor(W*dpr);canvas.height=Math.floor(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);}
  window.addEventListener('resize', resize);
  function postScore(){try{window.parent.postMessage({type:'qengine-score',score:Math.floor(score)},'*');}catch(_){}}
  function toggleCar(){
    if(state!==STATE.PLAY)return;
    if(inCar){ inCar=false; player.x=car.x+1.6; player.z=car.z; sfx(280,0.12,'triangle'); }
    else if(Math.hypot(player.x-car.x, player.z-car.z)<4.5){ inCar=true; sfx(420,0.18,'sawtooth'); }
    document.getElementById('mode').textContent = inCar ? 'MOBIL' : 'JALAN';
  }
  function reset(){
    player.x=0; player.z=0; player.a=0; car.x=3.2; car.z=2.2; car.a=0; car.spd=0; inCar=false;
    cash=0; stars=0; tokensGot=0; score=0;
    tokens = [{x:0,z:12,t:false},{x:16,z:8,t:false},{x:-16,z:-8,t:false},{x:8,z:-24,t:false},{x:-8,z:24,t:false},{x:24,z:24,t:false}];
    document.getElementById('mode').textContent='JALAN';
    document.getElementById('menuOverlay').classList.add('hidden');
    document.getElementById('endOverlay').classList.add('hidden');
    state=STATE.PLAY;
  }

  function step(dt){
    if(state!==STATE.PLAY)return;
    let ix=joyX, iy=-joyY;
    if(keys.KeyA||keys.ArrowLeft)ix-=1; if(keys.KeyD||keys.ArrowRight)ix+=1;
    if(keys.KeyW||keys.ArrowUp)iy+=1; if(keys.KeyS||keys.ArrowDown)iy-=1;
    const active = inCar ? car : player;
    const spd = inCar ? 15 : 6.2;
    if(Math.hypot(ix,iy)>0.05){
      const m=Math.hypot(ix,iy);
      active.x += (ix/Math.max(1,m))*spd*dt; active.z += (iy/Math.max(1,m))*spd*dt;
      active.a = Math.atan2(ix, iy);
    }
    active.x=Math.max(-36,Math.min(36,active.x)); active.z=Math.max(-36,Math.min(36,active.z));
    if(inCar){ player.x=car.x; player.z=car.z; }

    traffic.forEach(c=>{ c.z += c.vz*dt; if(c.z>36)c.z=-36; if(c.z<-36)c.z=36; });
    drone.ang += dt*0.65; drone.x = Math.sin(drone.ang)*22; drone.z = Math.cos(drone.ang)*22;
    if(ambPan && ambPan.positionX){ ambPan.positionX.value=(drone.x-active.x)*0.15; ambPan.positionZ.value=(drone.z-active.z)*0.15; }

    tokens.forEach(tk=>{
      if(!tk.t && Math.hypot(tk.x-active.x, tk.z-active.z)<2.6){
        tk.t=true; tokensGot++; cash+=250; score+=250; stars=Math.min(3, Math.floor(tokensGot/2));
        sfx(760,0.22,'sine',0,0.2); postScore();
      }
    });
    document.getElementById('cash').textContent=cash;
    document.getElementById('stars').textContent=stars;
    document.getElementById('tok').textContent=tokensGot;
    if(tokensGot===tokens.length){
      state=STATE.OVER; score+=400; postScore();
      document.getElementById('endStats').textContent=`Cash $${cash} · Skor ${score} · Bintang ${stars}/3`;
      document.getElementById('endOverlay').classList.remove('hidden');
    }
  }

  function proj(wx,wy,wz,cam){
    const dx=wx-cam.x, dy=wy-cam.y, dz=wz-cam.z;
    const tilt=0.56, ry=dy*Math.cos(tilt)-dz*Math.sin(tilt), rz=dy*Math.sin(tilt)+dz*Math.cos(tilt);
    if(rz<=0.8)return null;
    const f=Math.min(W,H)*0.9;
    return { x:W/2+(dx/rz)*f, y:H*0.52-(ry/rz)*f, s:f/rz, z:rz };
  }
  function drawB(x,y,z,sx,sy,top,side,cam){
    const p=proj(x,y,z,cam); if(!p)return;
    const w=sx*p.s, h=sy*p.s;
    ctx.fillStyle=side; ctx.fillRect(p.x-w/2, p.y-h, w, h);
    ctx.fillStyle=top; ctx.fillRect(p.x-w/2, p.y-h-w*0.24, w, w*0.24);
  }
  function render(){
    const focus = inCar ? car : player;
    const cam = { x:focus.x, y:16, z:focus.z-20 };
    const sky=ctx.createLinearGradient(0,0,0,H); sky.addColorStop(0,'#0f172a'); sky.addColorStop(0.45,'#1d4ed8'); sky.addColorStop(1,'#0f172a');
    ctx.fillStyle=sky; ctx.fillRect(0,0,W,H);
    // Road grid
    ctx.strokeStyle='#334155'; ctx.lineWidth=14;
    for(let g=-32; g<=32; g+=16){
      const a=proj(g+8,0,-36,cam), b=proj(g+8,0,36,cam); if(a&&b){ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();}
      const c=proj(-36,0,g+8,cam), d=proj(36,0,g+8,cam); if(c&&d){ctx.beginPath();ctx.moveTo(c.x,c.y);ctx.lineTo(d.x,d.y);ctx.stroke();}
    }
    const items=[];
    buildings.forEach(b=>items.push({z:b.z,fn:()=>drawB(b.x,0,b.z,b.w,b.h,'#475569',b.col,cam)}));
    traffic.forEach(t=>items.push({z:t.z,fn:()=>drawB(t.x,0,t.z,1.8,1.1,t.col,'#1e293b',cam)}));
    tokens.forEach(tk=>{if(!tk.t)items.push({z:tk.z,fn:()=>{const p=proj(tk.x,1.5,tk.z,cam);if(!p)return;ctx.fillStyle='#facc15';ctx.beginPath();ctx.arc(p.x,p.y,Math.max(4,p.s*0.6),0,Math.PI*2);ctx.fill();}});});
    items.push({z:car.z,fn:()=>drawB(car.x,0,car.z,2.0,1.2,'#facc15','#b45309',cam)});
    if(!inCar) items.push({z:player.z,fn:()=>drawB(player.x,0,player.z,0.9,1.8,'#a4f36c','#15803d',cam)});
    items.push({z:drone.z,fn:()=>drawB(drone.x,6,drone.z,1.2,0.5,'#fb7185','#be123c',cam)});
    items.sort((a,b)=>b.z-a.z).forEach(i=>i.fn());
    // GPS Minimap
    const ms=74, mx=W-ms-10, my=58;
    ctx.fillStyle='rgba(7,12,20,0.78)'; ctx.fillRect(mx,my,ms,ms); ctx.strokeStyle='rgba(250,204,21,0.5)'; ctx.strokeRect(mx,my,ms,ms);
    tokens.forEach(tk=>{if(tk.t)return;ctx.fillStyle='#facc15';ctx.fillRect(mx+(tk.x+36)/72*ms-2,my+(tk.z+36)/72*ms-2,4,4);});
    ctx.fillStyle='#a4f36c'; ctx.fillRect(mx+(focus.x+36)/72*ms-3,my+(focus.z+36)/72*ms-3,6,6);
  }

  window.addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='KeyE'){initAudio();toggleCar();}});
  window.addEventListener('keyup',e=>{keys[e.code]=false;});
  const pad=document.getElementById('pad'), knob=document.getElementById('knob'); let pid=null;
  const mv=e=>{const r=pad.getBoundingClientRect();const dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2;const mr=r.width*0.36,dist=Math.hypot(dx,dy),s=dist>mr?mr/dist:1;joyX=(dx*s)/mr;joyY=(dy*s)/mr;knob.style.transform=`translate(${dx*s}px,${dy*s}px)`;};
  pad.addEventListener('pointerdown',e=>{pid=e.pointerId;pad.setPointerCapture(e.pointerId);initAudio();mv(e);});
  pad.addEventListener('pointermove',e=>{if(e.pointerId===pid)mv(e);});
  const endP=e=>{if(e.pointerId===pid){pid=null;joyX=0;joyY=0;knob.style.transform='';}};
  pad.addEventListener('pointerup',endP); pad.addEventListener('pointercancel',endP);

  document.getElementById('btnCar').onclick=()=>{initAudio();toggleCar();};
  document.getElementById('btnHorn').onclick=()=>{initAudio();sfx(390,0.28,'sawtooth',0,0.16);};
  document.getElementById('btnStart').onclick=()=>{initAudio();reset();};
  document.getElementById('btnReplay').onclick=()=>{initAudio();reset();};
  document.getElementById('btnMute').onclick=e=>{muted=!muted;if(master)master.gain.value=muted?0:0.4;e.target.textContent=muted?'OFF':'SFX';};
  document.getElementById('btnPause').onclick=e=>{if(state===STATE.PLAY){state=STATE.PAUSE;e.target.textContent='▶';}else if(state===STATE.PAUSE){state=STATE.PLAY;e.target.textContent='II';}};
  document.getElementById('btnSnap').onclick=()=>{try{canvas.toBlob(b=>{if(!b)return;const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='solara-coast-3d.webp';a.click();},'image/webp',0.88);}catch(_){}};
  let rec=null,ch=[];
  document.getElementById('btnRec').onclick=e=>{initAudio();if(rec&&rec.state==='recording'){rec.stop();e.target.textContent='REC';return;}try{const s=canvas.captureStream(30);if(mediaDest)mediaDest.stream.getAudioTracks().forEach(t=>s.addTrack(t));const m=['video/webm;codecs=vp9,opus','video/webm'].find(x=>MediaRecorder.isTypeSupported?.(x))||'';rec=m?new MediaRecorder(s,{mimeType:m}):new MediaRecorder(s);ch=[];rec.ondataavailable=ev=>{if(ev.data.size)ch.push(ev.data);};rec.onstop=()=>{const b=new Blob(ch,{type:m||'video/webm'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='solara-coast-3d.webm';a.click();};rec.start();e.target.textContent='STOP';}catch(_){e.target.textContent='N/A';}};

  function loop(now){const dt=Math.min((now-(last||now))/1000,0.05);last=now;fAcc+=dt;fCnt++;if(fAcc>=0.5){fps=Math.round(fCnt/fAcc);fAcc=0;fCnt=0;}step(dt);render();requestAnimationFrame(loop);}
  window.QEngineAV={version:'1.1',renderer:'canvas2d',get muted(){return muted;},getStats:()=>({score,state,fps})};
  resize(); requestAnimationFrame(loop);
})();