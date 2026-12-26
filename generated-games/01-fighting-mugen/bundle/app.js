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

(function(){const canvas=document.getElementById('gameCanvas'),ctx=canvas.getContext('2d',{alpha:false});const dpr=Math.min(window.devicePixelRatio||1,1.25);let W=800,H=450;const reduceMotion=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;const FIGHTERS=[{id:'kaito',name:'Kaito Flame',color:'#ff4d2e',glow:'#fb923c',spd:290,pwr:1.05,def:1.0,hp:100,proj:'Blaze Orb'},{id:'sera',name:'Sera Frost',color:'#38bdf8',glow:'#bae6fd',spd:340,pwr:0.9,def:0.95,hp:95,proj:'Glacier Lance'},{id:'bima',name:'Bima Thunder',color:'#facc15',glow:'#fef08a',spd:235,pwr:1.25,def:1.15,hp:115,proj:'Volt Crash'},{id:'nyx',name:'Nyx Shadow',color:'#c084fc',glow:'#e9d5ff',spd:325,pwr:1.0,def:0.9,hp:95,proj:'Void Kunai'}];const STAGES=[{name:'Neo-Tokyo',sky1:'#070b19',sky2:'#1e1b4b',floor:'#111827',neon:'#00e5ff'},{name:'Aether Temple',sky1:'#1f0a18',sky2:'#4c1d24',floor:'#1c1917',neon:'#f59e0b'}];let selFighter=0,selStage=0,selDiff=1,bestScore=0,score=0;let state='TITLE_MENU',roundNum=1,roundTimer=99,p1Wins=0,p2Wins=0,hitStop=0,shakeTime=0,shakeMag=0,announcerTimer=0;let p1,p2,projs=[],particles=[];const MAX_PARTICLES=32;for(let i=0;i<MAX_PARTICLES;i++)particles.push({active:false,x:0,y:0,vx:0,vy:0,life:0,max:1,size:3,color:'#fff'});let audioCtx=null,masterGain=null,compNode=null,muted=false;function initAudio(){try{if(audioCtx){if(audioCtx.state==='suspended')audioCtx.resume();return;}const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;audioCtx=new AC();compNode=audioCtx.createDynamicsCompressor();masterGain=audioCtx.createGain();masterGain.gain.value=muted?0:0.7;compNode.connect(masterGain);masterGain.connect(audioCtx.destination);}catch(e){}}function playSfx(type,xNorm){if(muted||!audioCtx)return;try{const now=audioCtx.currentTime;const panner=audioCtx.createPanner?audioCtx.createPanner():null;if(panner){panner.panningModel='HRTF';panner.setPosition((xNorm-0.5)*4,0,-1.5);panner.connect(compNode);}const dest=panner||compNode;const osc=audioCtx.createOscillator(),g=audioCtx.createGain();osc.connect(g);g.connect(dest);if(type==='light'){osc.type='triangle';osc.frequency.setValueAtTime(260,now);osc.frequency.exponentialRampToValueAtTime(80,now+0.09);g.gain.setValueAtTime(0.35,now);g.gain.exponentialRampToValueAtTime(0.01,now+0.1);osc.start(now);osc.stop(now+0.1);}else if(type==='heavy'){osc.type='sawtooth';osc.frequency.setValueAtTime(160,now);osc.frequency.exponentialRampToValueAtTime(42,now+0.2);g.gain.setValueAtTime(0.5,now);g.gain.exponentialRampToValueAtTime(0.01,now+0.22);osc.start(now);osc.stop(now+0.22);}else if(type==='block'){osc.type='square';osc.frequency.setValueAtTime(520,now);osc.frequency.exponentialRampToValueAtTime(300,now+0.08);g.gain.setValueAtTime(0.25,now);g.gain.exponentialRampToValueAtTime(0.01,now+0.09);osc.start(now);osc.stop(now+0.09);}else if(type==='whoosh'){osc.type='sine';osc.frequency.setValueAtTime(420,now);osc.frequency.exponentialRampToValueAtTime(980,now+0.15);g.gain.setValueAtTime(0.28,now);g.gain.exponentialRampToValueAtTime(0.01,now+0.18);osc.start(now);osc.stop(now+0.18);}else if(type==='ko'){osc.type='sawtooth';osc.frequency.setValueAtTime(120,now);osc.frequency.exponentialRampToValueAtTime(28,now+0.55);g.gain.setValueAtTime(0.6,now);g.gain.exponentialRampToValueAtTime(0.01,now+0.6);osc.start(now);osc.stop(now+0.6);}}catch(e){}}function spawnParticles(x,y,color,count){let spawned=0;for(let i=0;i<MAX_PARTICLES&&spawned<count;i++){const p=particles[i];if(!p.active){p.active=true;p.x=x;p.y=y;const ang=Math.random()*Math.PI*2,sp=80+Math.random()*220;p.vx=Math.cos(ang)*sp;p.vy=Math.sin(ang)*sp;p.max=0.25+Math.random()*0.25;p.life=p.max;p.size=3+Math.random()*4;p.color=color;spawned++;}}}function createFighter(idx,isP1){const f=FIGHTERS[idx];return{idx,isP1,name:f.name,color:f.color,glow:f.glow,spd:f.spd,pwr:f.pwr,def:f.def,maxHp:f.hp,hp:f.hp,guard:100,superE:0,x:isP1?W*0.26:W*0.74,y:0,vx:0,vy:0,dir:isP1?1:-1,grounded:true,state:'idle',stateTimer:0,atkType:'',atkHit:false,combo:0,comboTimer:0,aiTimer:0,aiAction:'idle'};}function announce(txt,dur){const el=document.getElementById('announcer');el.textContent=txt;el.style.opacity='1';announcerTimer=dur||1.3;}function resetRound(){const oppIdx=(selFighter+1+Math.floor(Math.random()*3))%FIGHTERS.length;if(!p1||roundNum===1){p1=createFighter(selFighter,true);p2=createFighter(oppIdx,false);}else{const p2i=p2.idx;p1=createFighter(selFighter,true);p2=createFighter(p2i,false);}projs.length=0;roundTimer=99;hitStop=0;shakeTime=0;document.getElementById('p1-name').textContent=p1.name;document.getElementById('p2-name').textContent=p2.name;updatePips();announce('ROUND '+roundNum+' — FIGHT!',1.4);}function updatePips(){const p1p=document.getElementById('p1-pips').children,p2p=document.getElementById('p2-pips').children;for(let i=0;i<2;i++){p1p[i].classList.toggle('win',i<p1Wins);p2p[i].classList.toggle('win',i<p2Wins);}}const keys={left:false,right:false,jump:false,block:false,light:false,heavy:false,special:false,dash:false};let dashCool=0;function triggerDash(f){if(dashCool>0||f.state==='hit'||f.state==='atk')return;f.vx=f.dir*f.spd*2.2;f.state='dash';f.stateTimer=0.16;dashCool=0.45;spawnParticles(f.x,H*0.78-20,f.glow,5);playSfx('whoosh',f.x/W);}function startAttack(f,type){if(f.state==='hit'||f.state==='atk'||f.state==='dash')return;if(type==='special'){if(f.superE>=100){f.superE=0;f.state='atk';f.atkType='super';f.stateTimer=0.35;f.atkHit=false;projs.push({x:f.x+f.dir*36,y:H*0.78-52,vx:f.dir*520,owner:f.isP1?1:2,dmg:24*f.pwr,color:f.color,r:18,super:true});playSfx('whoosh',f.x/W);return;}f.state='atk';f.atkType='special';f.stateTimer=0.32;f.atkHit=false;projs.push({x:f.x+f.dir*32,y:H*0.78-50,vx:f.dir*420,owner:f.isP1?1:2,dmg:12*f.pwr,color:f.color,r:11,super:false});playSfx('whoosh',f.x/W);return;}f.state='atk';f.atkType=type;f.stateTimer=type==='light'?0.22:0.38;f.atkHit=false;playSfx('whoosh',f.x/W);}function applyHit(att,def,dmg,isHeavy){if(def.state==='block'&&def.guard>0){const chip=dmg*0.2;def.hp=Math.max(0,def.hp-chip);def.guard=Math.max(0,def.guard-(isHeavy?28:14));def.vx=att.dir*140;att.superE=Math.min(100,att.superE+6);def.superE=Math.min(100,def.superE+8);spawnParticles(def.x,H*0.78-48,'#60a5fa',6);playSfx('block',def.x/W);if(def.guard<=0){def.state='hit';def.stateTimer=0.45;announce('GUARD BREAK!',0.9);}return;}const finalDmg=dmg/def.def;def.hp=Math.max(0,def.hp-finalDmg);def.state='hit';def.stateTimer=isHeavy?0.34:0.2;def.vx=att.dir*(isHeavy?280:160);att.combo++;att.comboTimer=1.4;att.superE=Math.min(100,att.superE+(isHeavy?18:10));def.superE=Math.min(100,def.superE+8);if(att.isP1){score+=Math.round(finalDmg*10*(1+att.combo*0.2));try{window.parent.postMessage({type:'qengine-score',score:Math.floor(score)},'*');}catch(e){}}hitStop=isHeavy?0.075:0.04;if(!reduceMotion){shakeTime=isHeavy?0.22:0.1;shakeMag=isHeavy?9:4;}spawnParticles(def.x,H*0.78-48,att.color,isHeavy?12:7);playSfx(isHeavy?'heavy':'light',def.x/W);}function updateAI(dt){p2.aiTimer-=dt;const dist=Math.abs(p1.x-p2.x);const agg=selDiff===0?0.35:selDiff===1?0.65:0.92;if(p2.aiTimer<=0){p2.aiTimer=selDiff===0?0.45:selDiff===1?0.26:0.14;const r=Math.random();if(p1.state==='atk'&&dist<110&&r<agg*0.65){p2.aiAction='block';}else if(dist>240){p2.aiAction=r<0.35*agg?'special':'approach';}else if(dist>95){p2.aiAction=r<0.5?'approach':r<0.75?'special':'idle';}else{if(r<0.45*agg)p2.aiAction='light';else if(r<0.75*agg)p2.aiAction='heavy';else if(r<0.9)p2.aiAction='block';else p2.aiAction='back';}}if(p2.state==='idle'||p2.state==='move'||p2.state==='block'){if(p2.aiAction==='approach'){p2.vx=p2.dir*p2.spd*0.85;}else if(p2.aiAction==='back'){p2.vx=-p2.dir*p2.spd*0.7;}else if(p2.aiAction==='block'){p2.state='block';p2.vx=0;}else if(p2.aiAction==='light'){startAttack(p2,'light');p2.aiAction='idle';}else if(p2.aiAction==='heavy'){startAttack(p2,'heavy');p2.aiAction='idle';}else if(p2.aiAction==='special'){startAttack(p2,'special');p2.aiAction='idle';}else{p2.vx=0;}}}function updateFighter(f,opp,dt){f.dir=opp.x>=f.x?1:-1;if(f.comboTimer>0){f.comboTimer-=dt;if(f.comboTimer<=0)f.combo=0;}if(f.state!=='block'&&f.guard<100)f.guard=Math.min(100,f.guard+12*dt);if(f.stateTimer>0){f.stateTimer-=dt;if(f.stateTimer<=0){f.state='idle';f.atkType='';}}if(f.isP1&&(f.state==='idle'||f.state==='move'||f.state==='block')){if(keys.block&&f.guard>0){f.state='block';f.vx=0;}else{if(f.state==='block')f.state='idle';let mv=0;if(keys.left)mv-=1;if(keys.right)mv+=1;f.vx=mv*f.spd;if(keys.jump&&f.grounded){f.vy=-520;f.grounded=false;}}}if(f.state==='atk'&&!f.atkHit&&f.atkType!=='special'&&f.atkType!=='super'){const reach=f.atkType==='heavy'?88:68;if(Math.abs(f.x+f.dir*36-opp.x)<reach&&Math.abs(f.y-opp.y)<70){f.atkHit=true;applyHit(f,opp,(f.atkType==='heavy'?16:8)*f.pwr,f.atkType==='heavy');}}f.x+=f.vx*dt;f.vy+=1350*dt;f.y+=f.vy*dt;const floorY=H*0.78;if(f.y>=floorY){f.y=floorY;f.vy=0;f.grounded=true;}if(f.x<34)f.x=34;if(f.x>W-34)f.x=W-34;if(f.state==='hit'||f.state==='dash')f.vx*=0.88;}function endRound(winner){playSfx('ko',0.5);if(winner===1){p1Wins++;announce('K.O.! YOU WIN ROUND',1.8);}else if(winner===2){p2Wins++;announce('K.O.! CPU WINS ROUND',1.8);}else{announce('TIME OVER!',1.8);}updatePips();if(p1Wins>=2||p2Wins>=2){state='GAME_OVER';if(score>bestScore)bestScore=score;document.getElementById('go-title').textContent=p1Wins>=2?'CHAMPION!':'DEFEATED';document.getElementById('go-stats').textContent='Score: '+score+' • Best: '+bestScore;document.getElementById('gameover-overlay').classList.remove('hidden');document.getElementById('mobile-controls').classList.remove('active');}else{roundNum++;setTimeout(()=>{if(state==='PLAYING')resetRound();},1600);}}function update(dt){if(announcerTimer>0){announcerTimer-=dt;if(announcerTimer<=0)document.getElementById('announcer').style.opacity='0';}if(state!=='PLAYING')return;if(hitStop>0){hitStop-=dt;return;}if(shakeTime>0)shakeTime-=dt;if(dashCool>0)dashCool-=dt;roundTimer-=dt;if(roundTimer<=0){roundTimer=0;endRound(p1.hp>=p2.hp?1:2);return;}updateAI(dt);updateFighter(p1,p2,dt);updateFighter(p2,p1,dt);if(Math.abs(p1.x-p2.x)<42&&Math.abs(p1.y-p2.y)<60){const push=(42-Math.abs(p1.x-p2.x))*0.5;if(p1.x<p2.x){p1.x-=push;p2.x+=push;}else{p1.x+=push;p2.x-=push;}}for(let i=projs.length-1;i>=0;i--){const pr=projs[i];pr.x+=pr.vx*dt;const target=pr.owner===1?p2:p1,att=pr.owner===1?p1:p2;if(Math.abs(pr.x-target.x)<28+pr.r&&Math.abs(pr.y-(target.y-46))<46){applyHit(att,target,pr.dmg,pr.super);projs.splice(i,1);continue;}if(pr.x<-40||pr.x>W+40)projs.splice(i,1);}for(let i=0;i<MAX_PARTICLES;i++){const p=particles[i];if(p.active){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;if(p.life<=0)p.active=false;}}if(p1.hp<=0){endRound(2);return;}if(p2.hp<=0){endRound(1);return;}document.getElementById('p1-hp').style.width=(p1.hp/p1.maxHp*100)+'%';document.getElementById('p2-hp').style.width=(p2.hp/p2.maxHp*100)+'%';document.getElementById('p1-guard').style.width=p1.guard+'%';document.getElementById('p2-guard').style.width=p2.guard+'%';document.getElementById('p1-super').style.width=p1.superE+'%';document.getElementById('p2-super').style.width=p2.superE+'%';document.getElementById('round-timer').textContent=Math.ceil(roundTimer);const cd=document.getElementById('combo-display');if(p1.combo>=2){cd.textContent=p1.combo+' HITS!';cd.style.opacity='1';}else cd.style.opacity='0';}function drawStage(){const st=STAGES[selStage];const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,st.sky1);g.addColorStop(1,st.sky2);ctx.fillStyle=g;ctx.fillRect(0,0,W,H);ctx.fillStyle='rgba(0,0,0,0.35)';for(let i=0;i<7;i++){const bw=W/7,bh=80+(i*37)%110;ctx.fillRect(i*bw+4,H*0.78-bh,bw-8,bh);}const fy=H*0.78;ctx.fillStyle=st.floor;ctx.fillRect(0,fy,W,H-fy);ctx.strokeStyle=st.neon;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,fy);ctx.lineTo(W,fy);ctx.stroke();}function drawFighter(f){ctx.save();ctx.translate(f.x,f.y);ctx.fillStyle='rgba(0,0,0,0.45)';ctx.beginPath();ctx.ellipse(0,0,26,7,0,0,Math.PI*2);ctx.fill();ctx.scale(f.dir,1);ctx.fillStyle=f.state==='hit'?'#ffffff':f.color;ctx.shadowColor=f.glow;ctx.shadowBlur=12;ctx.fillRect(-14,-74,28,46);ctx.beginPath();ctx.arc(0,-86,12,0,Math.PI*2);ctx.fill();ctx.fillRect(-13,-28,10,28);ctx.fillRect(3,-28,10,28);if(f.state==='atk'){ctx.fillStyle=f.glow;ctx.fillRect(10,-66,f.atkType==='heavy'?42:28,12);}else if(f.state==='block'){ctx.strokeStyle='#60a5fa';ctx.lineWidth=4;ctx.beginPath();ctx.arc(12,-50,28,-1.1,1.1);ctx.stroke();}ctx.restore();}function render(){ctx.save();if(shakeTime>0&&!reduceMotion){ctx.translate((Math.random()-0.5)*shakeMag,(Math.random()-0.5)*shakeMag);}drawStage();if(p1&&p2){drawFighter(p1);drawFighter(p2);}for(let i=0;i<projs.length;i++){const pr=projs[i];ctx.save();ctx.fillStyle=pr.color;ctx.shadowColor=pr.color;ctx.shadowBlur=16;ctx.beginPath();ctx.arc(pr.x,pr.y,pr.r,0,Math.PI*2);ctx.fill();ctx.restore();}for(let i=0;i<MAX_PARTICLES;i++){const p=particles[i];if(p.active){ctx.globalAlpha=p.life/p.max;ctx.fillStyle=p.color;ctx.fillRect(p.x-p.size*0.5,p.y-p.size*0.5,p.size,p.size);}}ctx.globalAlpha=1;ctx.restore();}function resize(){W=window.innerWidth;H=window.innerHeight;canvas.width=Math.floor(W*dpr);canvas.height=Math.floor(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);if(p1){p1.y=H*0.78;p2.y=H*0.78;}}window.addEventListener('resize',resize);resize();const fg=document.getElementById('fighter-grid');FIGHTERS.forEach((f,i)=>{const b=document.createElement('button');b.className='pick-btn'+(i===0?' active':'');b.innerHTML='<span class="pick-name" style="color:'+f.color+'">'+f.name+'</span><span class="pick-stat">SPD '+Math.round(f.spd/35)+' • PWR '+Math.round(f.pwr*8)+'</span>';b.onclick=()=>{selFighter=i;Array.from(fg.children).forEach((c,idx)=>c.classList.toggle('active',idx===i));};fg.appendChild(b);});document.getElementById('stage-row').onclick=(e)=>{const b=e.target.closest('[data-stage]');if(!b)return;selStage=+b.dataset.stage;Array.from(e.currentTarget.children).forEach(c=>c.classList.toggle('active',c===b));};document.getElementById('diff-row').onclick=(e)=>{const b=e.target.closest('[data-diff]');if(!b)return;selDiff=+b.dataset.diff;Array.from(e.currentTarget.children).forEach(c=>c.classList.toggle('active',c===b));};function startMatch(){try{initAudio();}catch(e){}score=0;roundNum=1;p1Wins=0;p2Wins=0;state='PLAYING';document.getElementById('menu-overlay').classList.add('hidden');document.getElementById('gameover-overlay').classList.add('hidden');document.getElementById('hud').style.display='flex';document.getElementById('mobile-controls').classList.add('active');resetRound();}document.getElementById('btn-start').onclick=startMatch;document.getElementById('btn-again').onclick=startMatch;document.getElementById('btn-menu').onclick=()=>{state='TITLE_MENU';document.getElementById('gameover-overlay').classList.add('hidden');document.getElementById('menu-overlay').classList.remove('hidden');document.getElementById('hud').style.display='none';};document.getElementById('btn-pause').onclick=()=>{if(state==='PLAYING'){state='PAUSED';document.getElementById('pause-overlay').classList.remove('hidden');}};document.getElementById('btn-resume').onclick=()=>{state='PLAYING';document.getElementById('pause-overlay').classList.add('hidden');};document.getElementById('btn-quit').onclick=()=>{state='TITLE_MENU';document.getElementById('pause-overlay').classList.add('hidden');document.getElementById('menu-overlay').classList.remove('hidden');document.getElementById('hud').style.display='none';};document.getElementById('btn-mute').onclick=(e)=>{muted=!muted;if(masterGain)masterGain.gain.value=muted?0:0.7;e.target.textContent=muted?'MUTED':'SFX ON';if(window.QEngineAV)window.QEngineAV.muted=muted;};window.addEventListener('keydown',(e)=>{if(state!=='PLAYING')return;const k=e.key.toLowerCase();if(k==='a'||k==='arrowleft')keys.left=true;if(k==='d'||k==='arrowright')keys.right=true;if(k==='w'||k==='arrowup')keys.jump=true;if(k==='s'||k==='arrowdown'||k==='l')keys.block=true;if(k==='j')startAttack(p1,'light');if(k==='k')startAttack(p1,'heavy');if(k==='u')startAttack(p1,'special');if(k===' '||k==='shift')triggerDash(p1);});window.addEventListener('keyup',(e)=>{const k=e.key.toLowerCase();if(k==='a'||k==='arrowleft')keys.left=false;if(k==='d'||k==='arrowright')keys.right=false;if(k==='w'||k==='arrowup')keys.jump=false;if(k==='s'||k==='arrowdown'||k==='l')keys.block=false;});document.querySelectorAll('.touch-btn').forEach(btn=>{const act=btn.dataset.key;const on=(e)=>{e.preventDefault();btn.classList.add('pressed');if(state!=='PLAYING')return;if(act==='left')keys.left=true;else if(act==='right')keys.right=true;else if(act==='jump')keys.jump=true;else if(act==='block')keys.block=true;else if(act==='light')startAttack(p1,'light');else if(act==='heavy')startAttack(p1,'heavy');else if(act==='special')startAttack(p1,'special');else if(act==='dash')triggerDash(p1);};const off=(e)=>{e.preventDefault();btn.classList.remove('pressed');if(act==='left')keys.left=false;else if(act==='right')keys.right=false;else if(act==='jump')keys.jump=false;else if(act==='block')keys.block=false;};btn.addEventListener('pointerdown',on);btn.addEventListener('pointerup',off);btn.addEventListener('pointercancel',off);});window.QEngineAV={version:'1.1',renderer:'canvas2d',muted:false,getStats:()=>({score,state,fps:30})};let last=performance.now();function loop(now){const dt=Math.min((now-last)/1000,0.05);last=now;update(dt);render();requestAnimationFrame(loop);}requestAnimationFrame(loop);})();