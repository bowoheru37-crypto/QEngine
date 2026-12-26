import type { GeneratedGame } from '../types/game';

export const PROMPT_PRESETS = [
  {
    label: 'Space Boss Shooter',
    prompt:
      'Buat game arcade 2D top-down penembak pesawat luar angkasa dengan 3 tipe musuh, power-up triple laser, shield energi, boss gelombang setiap 500 poin, efek partikel ledakan, dan kontrol sentuh responsif untuk HP.',
  },
  {
    label: 'Cyber Dash Platformer',
    prompt:
      'Buat game platformer runner 2D berkecepatan tinggi dengan double jump, wall-slide, rintangan laser bergerak, koin energi, combo skor, dan tombol lompat/dash untuk layar sentuh.',
  },
  {
    label: 'Hex Grid Tower Defense',
    prompt:
      'Buat game strategi tower defense berbasis grid di mana pemain menempatkan 3 jenis menara (Laser, Frost, Splash) untuk menahan gelombang drone menuju markas dengan sistem upgrade dan gold.',
  },
  {
    label: 'Endless Dungeon Survivor',
    prompt:
      'Buat game survival arena top-down ala vampire survivors dengan senjata otomatis, XP gems, pemilihan upgrade kartu saat naik level, gelombang monster, dan kontrol joystick virtual sentuh.',
  },
];

export const STARTER_GAME: GeneratedGame = {
  id: 'starter-orbital-core',
  title: 'Orbital Core Defender',
  genre: 'Arcade Defense',
  summary:
    'Putar perisai plasma mengelilingi inti energi untuk menangkis meteoroid dan mengumpulkan orb emas. Gunakan panah Kiri/Kanan, A/D, mouse/sentuh, atau tombol layar sentuh.',
  controls: [
    'Desktop: Arrow Left/Right, A/D, atau gerak Mouse/Pointer',
    'Mobile: Sentuh & geser layar atau tekan tombol kiri/kanan di bawah',
    'Pause: P · Mute SFX: Tombol Audio di HUD',
  ],
  announcerLine:
    'Sistem pertahanan aktif! Putar perisai orbital dan lindungi inti energi dari hujan meteoroid.',
  assetManifest: [
    'Procedural Plasma Shield Arc & Energy Core Vector',
    'Pooled Particle Burst System (Max 60 particles, zero GC churn)',
    'Web Audio API Synth SFX (Triangle/Sine/Sawtooth)',
  ],
  promptUsed: 'Game pertahanan orbital 2D dengan perisai berputar, kombo skor, efek partikel, dan kontrol sentuh.',
  godotModules: [
    'engine/godot/core/input/input_enums.h',
    'engine/godot/core/math/vector2.h',
    'engine/godot/drivers/gles3/shaders/canvas.glsl',
    'engine/godot/drivers/gles3/shaders/particles.glsl',
    'engine/godot/editor/export/editor_export_preset.h',
  ],
  htmlGame: `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<title>Orbital Core Defender</title>
<style>
  * { box-sizing: border-box; user-select: none; -webkit-user-select: none; }
  html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #070b14; color: #edf3ff; font-family: system-ui, -apple-system, sans-serif; }
  canvas { display: block; width: 100%; height: 100%; touch-action: none; }
  .hud { position: fixed; top: 12px; left: 12px; right: 12px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; pointer-events: none; font-variant-numeric: tabular-nums; }
  .hud-group { display: flex; flex-wrap: wrap; gap: 14px; max-width: 100%; font-size: 13px; font-weight: 700; background: rgba(12,18,32,0.78); border: 1px solid rgba(255,255,255,0.12); padding: 8px 12px; border-radius: 10px; }
  .hud-actions { display: flex; flex-wrap: wrap; gap: 8px; pointer-events: auto; margin-left: auto; max-width: 100%; }
  .btn-sm { background: rgba(18,28,48,0.88); color: #edf3ff; border: 1px solid rgba(255,255,255,0.16); border-radius: 8px; padding: 7px 11px; min-height: 40px; font-size: 12px; font-weight: 700; cursor: pointer; white-space: nowrap; touch-action: manipulation; }
  .overlay { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(7,11,20,0.78); padding: 20px; }
  .card { max-width: 380px; width: 100%; background: #0f172a; border: 1px solid rgba(164,243,108,0.35); border-radius: 16px; padding: 24px; text-align: center; }
  .card h1 { margin: 0 0 8px; font-size: 24px; color: #a4f36c; }
  .card p { margin: 0 0 18px; font-size: 13px; line-height: 1.5; color: #cbd5e1; }
  .play-btn { width: 100%; padding: 12px 18px; border: 0; border-radius: 10px; background: #a4f36c; color: #07101d; font-size: 15px; font-weight: 800; cursor: pointer; touch-action: manipulation; }
  .touch-bar { position: fixed; bottom: 14px; left: 14px; right: 14px; display: flex; justify-content: space-between; gap: 10px; pointer-events: none; }
  .touch-btn { pointer-events: auto; width: clamp(54px, 20vw, 72px); height: clamp(44px, 14vw, 52px); max-width: calc(50% - 6px); border-radius: 12px; border: 1px solid rgba(255,255,255,0.18); background: rgba(15,23,42,0.68); color: #edf3ff; font-size: 18px; font-weight: 800; cursor: pointer; touch-action: manipulation; }
  @media (max-width: 359px) {
    .hud { top: 8px; left: 8px; right: 8px; gap: 6px; }
    .hud-group { gap: 8px; font-size: 11px; padding: 6px 9px; }
    .hud-actions { gap: 6px; }
    .btn-sm { padding: 6px 9px; font-size: 11px; min-height: 36px; }
    .overlay { padding: 12px; }
    .card { padding: 16px; border-radius: 14px; }
    .card h1 { font-size: 20px; }
    .card p { font-size: 12px; margin-bottom: 12px; }
    .touch-bar { bottom: 10px; left: 10px; right: 10px; }
  }
</style>
</head>
<body>
<canvas id="c"></canvas>
<div class="hud">
  <div class="hud-group">
    <span id="scoreEl">SCORE 0</span>
    <span id="comboEl">x1</span>
    <span id="hpEl">HP 3/3</span>
  </div>
  <div class="hud-actions">
    <button class="btn-sm" id="pauseBtn" type="button">Pause</button>
    <button class="btn-sm" id="muteBtn" type="button">SFX On</button>
  </div>
</div>
<div class="touch-bar" id="touchBar">
  <button class="touch-btn" id="leftBtn" type="button" aria-label="Rotate Left">◀</button>
  <button class="touch-btn" id="rightBtn" type="button" aria-label="Rotate Right">▶</button>
</div>
<div class="overlay" id="overlay">
  <div class="card">
    <h1 id="ovTitle">Orbital Core Defender</h1>
    <p id="ovDesc">Putar perisai plasma untuk memblokir meteoroid merah dan tangkap orb hijau untuk bonus skor. Kontrol: tombol Kiri/Kanan, geser area permainan, A/D atau panah. Inti memiliki 5 lapis energi.</p>
    <button class="play-btn" id="startBtn" type="button">Start Game</button>
  </div>
</div>
<script>
(() => {
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('scoreEl');
  const comboEl = document.getElementById('comboEl');
  const hpEl = document.getElementById('hpEl');
  const overlay = document.getElementById('overlay');
  const ovTitle = document.getElementById('ovTitle');
  const ovDesc = document.getElementById('ovDesc');
  const startBtn = document.getElementById('startBtn');
  const pauseBtn = document.getElementById('pauseBtn');
  const muteBtn = document.getElementById('muteBtn');
  const leftBtn = document.getElementById('leftBtn');
  const rightBtn = document.getElementById('rightBtn');

  let W = 0, H = 0, cx = 0, cy = 0, dpr = 1;
  let state = 'TITLE_MENU';
  let score = 0, highScore = 0, combo = 1, hp = 5, elapsed = 0, damageCooldown = 0;
  let shieldAngle = -Math.PI / 2;
  let shieldArc = 1.55;
  let shake = 0;
  let muted = false;
  let audioCtx = null;
  let keys = { left: false, right: false };
  let projectiles = [];
  let particles = [];
  let popups = [];
  let spawnTimer = 0;

  try { highScore = Number(localStorage.getItem('qengine_orbital_hi') || 0); } catch {}

  function ensureAudio() {
    if (muted) return;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  }

  function beep(freq, dur, type = 'triangle', vol = 0.08) {
    if (muted || !audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx = W / 2;
    cy = H / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function postScore(val) {
    try { window.parent.postMessage({ type: 'qengine-score', score: Math.floor(val) }, '*'); } catch {}
  }

  function resetGame() {
    score = 0;
    combo = 1;
    hp = 5;
    elapsed = 0;
    damageCooldown = 0;
    shake = 0;
    shieldAngle = -Math.PI / 2;
    projectiles = [];
    particles = [];
    popups = [];
    spawnTimer = 1.25;
    updateHud();
  }

  function updateHud() {
    scoreEl.textContent = 'SCORE ' + score;
    comboEl.textContent = 'x' + combo;
    hpEl.textContent = 'HP ' + hp + '/5';
  }

  function startGame() {
    ensureAudio();
    resetGame();
    state = 'PLAYING';
    overlay.style.display = 'none';
    beep(520, 0.12, 'sine', 0.1);
  }

  function togglePause() {
    if (state === 'PLAYING') {
      state = 'PAUSED';
      ovTitle.textContent = 'Game Paused';
      ovDesc.textContent = 'Tekan tombol di bawah atau huruf P untuk melanjutkan.';
      startBtn.textContent = 'Resume';
      overlay.style.display = 'flex';
    } else if (state === 'PAUSED') {
      state = 'PLAYING';
      overlay.style.display = 'none';
    }
  }

  function gameOver() {
    state = 'GAME_OVER';
    if (score > highScore) {
      highScore = score;
      try { localStorage.setItem('qengine_orbital_hi', String(highScore)); } catch {}
    }
    postScore(score);
    ovTitle.textContent = 'Core Breached';
    ovDesc.textContent = 'Skor Akhir: ' + score + ' · Rekor Terbaik: ' + highScore;
    startBtn.textContent = 'Play Again';
    overlay.style.display = 'flex';
    beep(140, 0.35, 'sawtooth', 0.12);
  }

  function spawnBurst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      if (particles.length >= 60) particles.shift();
      const a = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 190;
      particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: 0.45, max: 0.45, color });
    }
  }

  function spawnProjectile() {
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.hypot(cx, cy) + 30;
    const isOrb = Math.random() < 0.24;
    const speed = (88 + Math.min(elapsed * 2.4, 130)) * (isOrb ? 0.92 : 1);
    projectiles.push({
      x: cx + Math.cos(angle) * dist,
      y: cy + Math.sin(angle) * dist,
      angle,
      dist,
      speed,
      r: isOrb ? 9 : 11,
      isOrb
    });
  }

  function angleDiff(a, b) {
    let d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return Math.abs(d);
  }

  startBtn.onclick = () => {
    if (state === 'PAUSED') togglePause();
    else startGame();
  };
  pauseBtn.onclick = togglePause;
  muteBtn.onclick = () => {
    muted = !muted;
    muteBtn.textContent = muted ? 'SFX Off' : 'SFX On';
  };

  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
    if ((e.key === ' ' || e.key === 'Enter') && (state === 'TITLE_MENU' || state === 'GAME_OVER')) startGame();
    if (e.key === 'p' || e.key === 'P') togglePause();
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
  });

  function aimAt(clientX, clientY) {
    if (state !== 'PLAYING') return;
    shieldAngle = Math.atan2(clientY - cy, clientX - cx);
  }
  canvas.addEventListener('pointerdown', (e) => { ensureAudio(); aimAt(e.clientX, e.clientY); });
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || e.buttons) aimAt(e.clientX, e.clientY); });

  const bindHold = (el, side) => {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); ensureAudio(); keys[side] = true; });
    el.addEventListener('pointerup', () => { keys[side] = false; });
    el.addEventListener('pointercancel', () => { keys[side] = false; });
    el.addEventListener('pointerleave', () => { keys[side] = false; });
  };
  bindHold(leftBtn, 'left');
  bindHold(rightBtn, 'right');

  let last = performance.now();
  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;

    if (state === 'PLAYING') {
      elapsed += dt;
      damageCooldown = Math.max(0, damageCooldown - dt);
      if (keys.left) shieldAngle -= 4.3 * dt;
      if (keys.right) shieldAngle += 4.3 * dt;
      if (shake > 0) shake = Math.max(0, shake - dt * 28);

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnProjectile();
        spawnTimer = Math.max(0.62, 1.5 - elapsed * 0.012);
      }

      const shieldRadius = Math.min(cx, cy) * 0.28 + 34;
      const coreRadius = 24;

      for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        p.dist -= p.speed * dt;
        p.x = cx + Math.cos(p.angle) * p.dist;
        p.y = cy + Math.sin(p.angle) * p.dist;

        if (p.dist <= shieldRadius + p.r && p.dist >= shieldRadius - 12) {
          if (angleDiff(p.angle, shieldAngle) <= shieldArc * 0.56) {
            if (p.isOrb) {
              combo = 1;
              spawnBurst(p.x, p.y, '#94a3b8', 8);
              beep(260, 0.08, 'sine', 0.05);
            } else {
              const pts = 10 * combo;
              score += pts;
              combo = Math.min(combo + 1, 8);
              spawnBurst(p.x, p.y, '#a4f36c', 14);
              popups.push({ x: p.x, y: p.y, text: '+' + pts, life: 0.65, color: '#a4f36c' });
              beep(440 + combo * 45, 0.09, 'triangle', 0.09);
              postScore(score);
            }
            projectiles.splice(i, 1);
            updateHud();
            continue;
          }
        }

        if (p.dist <= coreRadius + p.r) {
          if (p.isOrb) {
            const pts = 25 * combo;
            score += pts;
            spawnBurst(cx, cy, '#38bdf8', 16);
            popups.push({ x: cx, y: cy - 30, text: '+' + pts + ' CORE', life: 0.75, color: '#38bdf8' });
            beep(680, 0.14, 'sine', 0.1);
            postScore(score);
          } else {
            if (damageCooldown <= 0) {
              hp -= 1;
              damageCooldown = 0.85;
            }
            combo = 1;
            shake = 10;
            spawnBurst(cx, cy, '#f43f5e', 20);
            beep(180, 0.2, 'sawtooth', 0.11);
            if (hp <= 0) {
              projectiles.splice(i, 1);
              updateHud();
              gameOver();
              break;
            }
          }
          projectiles.splice(i, 1);
          updateHud();
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) particles.splice(i, 1);
      }

      for (let i = popups.length - 1; i >= 0; i--) {
        const pp = popups[i];
        pp.y -= 32 * dt;
        pp.life -= dt;
        if (pp.life <= 0) popups.splice(i, 1);
      }
    }

    ctx.save();
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, W, H);
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

    const shieldRadius = Math.min(cx, cy) * 0.28 + 34;

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, shieldRadius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.strokeStyle = '#a4f36c';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, shieldRadius, shieldAngle - shieldArc / 2, shieldAngle + shieldArc / 2);
    ctx.stroke();

    for (const p of projectiles) {
      ctx.fillStyle = p.isOrb ? '#38bdf8' : '#f43f5e';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.max);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - 2.5, pt.y - 2.5, 5, 5);
    }
    ctx.globalAlpha = 1;

    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const pp of popups) {
      ctx.globalAlpha = Math.max(0, pp.life / 0.75);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, pp.x, pp.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
</script>
</body>
</html>`,
  godotProject: `; Engine configuration file.
config_version=5

[application]
config/name="Orbital Core Defender"
run/main_scene="res://scenes/main.tscn"
config/features=PackedStringArray("4.8", "GL Compatibility")

[display]
window/size/viewport_width=1280
window/size/viewport_height=720
window/stretch/mode="canvas_items"
window/stretch/aspect="expand"

[rendering]
renderer/rendering_method="gl_compatibility"
renderer/rendering_method.mobile="gl_compatibility"
anti_aliasing/quality/msaa_2d=0
`,
  godotMainScene: `[gd_scene load_steps=2 format=3]

[ext_resource type="Script" path="res://scripts/main.gd" id="1_main"]

[node name="Main" type="Node2D"]
script = ExtResource("1_main")
`,
  godotMainScript: `extends Node2D

var score: int = 0
var combo: int = 1
var hp: int = 5
var shield_angle: float = -PI * 0.5
var shield_arc: float = 1.55
var elapsed: float = 0.0
var spawn_timer: float = 1.25
var damage_cooldown: float = 0.0
var game_over: bool = false
var projectiles: Array[Dictionary] = []
var rng := RandomNumberGenerator.new()

func _ready() -> void:
	Engine.max_fps = 30
	rng.randomize()

func _process(delta: float) -> void:
	if game_over:
		if Input.is_action_just_pressed("ui_accept"):
			_reset_game()
		queue_redraw()
		return

	elapsed += delta
	damage_cooldown = max(0.0, damage_cooldown - delta)
	var turn := Input.get_axis("ui_left", "ui_right")
	shield_angle += turn * 4.3 * delta

	spawn_timer -= delta
	if spawn_timer <= 0.0:
		_spawn_projectile()
		spawn_timer = max(0.62, 1.5 - elapsed * 0.012)

	var center := get_viewport_rect().size * 0.5
	var shield_radius: float = min(center.x, center.y) * 0.28 + 34.0
	var core_radius: float = 24.0

	for i in range(projectiles.size() - 1, -1, -1):
		var p: Dictionary = projectiles[i]
		p["dist"] -= p["speed"] * delta
		if p["dist"] <= shield_radius + p["r"] and p["dist"] >= shield_radius - 12.0:
			if abs(angle_difference(p["angle"], shield_angle)) <= shield_arc * 0.56:
				if not p["is_orb"]:
					score += 10 * combo
					combo = min(combo + 1, 8)
				else:
					combo = 1
				projectiles.remove_at(i)
				continue

		if p["dist"] <= core_radius + p["r"]:
			if p["is_orb"]:
				score += 25 * combo
			else:
				if damage_cooldown <= 0.0:
					hp -= 1
					damage_cooldown = 0.85
				combo = 1
				if hp <= 0:
					game_over = true
			projectiles.remove_at(i)

	queue_redraw()

func _input(event: InputEvent) -> void:
	if event is InputEventMouseMotion or event is InputEventScreenTouch:
		var center := get_viewport_rect().size * 0.5
		shield_angle = (event.position - center).angle()

func _spawn_projectile() -> void:
	var center := get_viewport_rect().size * 0.5
	var angle := rng.randf_range(0.0, TAU)
	var dist := center.length() + 30.0
	var is_orb := rng.randf() < 0.24
	projectiles.append({
		"angle": angle,
		"dist": dist,
		"speed": (88.0 + min(elapsed * 2.4, 130.0)),
		"r": 9.0 if is_orb else 11.0,
		"is_orb": is_orb,
	})

func _reset_game() -> void:
	score = 0
	combo = 1
	hp = 5
	elapsed = 0.0
	damage_cooldown = 0.0
	game_over = false
	projectiles.clear()

func _draw() -> void:
	var center := get_viewport_rect().size * 0.5
	var shield_radius: float = min(center.x, center.y) * 0.28 + 34.0
	draw_circle(center, 24.0, Color("#1d4ed8"))
	draw_arc(center, shield_radius, shield_angle - shield_arc * 0.5, shield_angle + shield_arc * 0.5, 32, Color("#a4f36c"), 8.0)
	for p in projectiles:
		var pos := center + Vector2.from_angle(p["angle"]) * p["dist"]
		draw_circle(pos, p["r"], Color("#38bdf8") if p["is_orb"] else Color("#f43f5e"))
`,
  godotAssetsScript: `extends Node
class_name QEngineAssets

const PALETTE := {
	"bg": Color("#070b14"),
	"core": Color("#1d4ed8"),
	"shield": Color("#a4f36c"),
	"orb": Color("#38bdf8"),
	"meteor": Color("#f43f5e"),
}

static func draw_glow_ring(canvas: CanvasItem, center: Vector2, radius: float, color: Color) -> void:
	canvas.draw_arc(center, radius, 0.0, TAU, 32, Color(color, 0.2), 2.0)
`,
  godotExportPreset: `[preset.0]
name="Web"
platform="Web"
runnable=true
export_filter="all_resources"

[preset.0.options]
variant/extensions_support=false
vram_texture_compression/for_desktop=true
vram_texture_compression/for_mobile=true

[preset.1]
name="Android"
platform="Android"
runnable=true
export_filter="all_resources"
`,
  engineeringPrompt:
    'Orbital Core Defender dibangun di atas arsitektur Godot 4 GL Compatibility (engine/godot/drivers/gles3) dan core input/math pipeline (Vector2, InputEvent, RandomNumberGenerator). Gunakan preset Web & Android untuk distribusi lintas perangkat.',
};
