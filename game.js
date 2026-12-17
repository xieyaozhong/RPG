// Core game loop, Souls-like combat, multi-enemy AI, quests, bonfire progression & UI for Ashen Hollow.
import * as T from 'three';
import { SoundEngine } from './audio.js?v=6';
import { WORLD, createPalette, createSoftTexture, buildHero, buildWolf, buildSentinel, buildWorld } from './models.js?v=5';
import { createPostFX } from './postfx.js?v=5';

const SAVE_KEY = 'ashen-hollow-save-v2';
const $ = id => document.getElementById(id);

const ui = {
  hud: $('hud'),
  vignette: $('vignette'),
  worldLayer: $('worldLayer'),
  lockmark: $('lockmark'),
  lifeFill: $('lifeFill'),
  lifeGhost: $('lifeGhost'),
  lifeVal: $('lifeVal'),
  staminaFill: $('staminaFill'),
  staminaGhost: $('staminaGhost'),
  staminaVal: $('staminaVal'),
  focusFill: $('focusFill'),
  focusVal: $('focusVal'),
  levelText: $('levelText'),
  soulCount: $('soulCount'),
  quest: $('quest'),
  area: $('area'),
  telegraph: $('telegraph'),
  notice: $('notice'),
  banner: $('banner'),
  bannerTitle: $('bannerTitle'),
  bannerSub: $('bannerSub'),
  boss: $('boss'),
  bossName: $('bossName'),
  bossPhase: $('bossPhase'),
  bossFill: $('bossFill'),
  bossGhost: $('bossGhost'),
  mini: $('mini'),
  menuBtn: $('menuBtn'),
  zoomBtn: $('zoomBtn'),
  muteBtn: $('muteBtn'),
  pauseBtn: $('pauseBtn'),
  inventory: $('inventory'),
  items: $('items'),
  hint: $('hint'),
  potionBadge: $('potionBadge'),
  touch: $('touch'),
  knob: $('knob'),
  touchAtk: $('touchAtk'),
  touchRoll: $('touchRoll'),
  touchAct: $('touchAct'),
  intro: $('intro'),
  introKicker: $('introKicker'),
  introTitle: $('introTitle'),
  introDesc: $('introDesc'),
  startBtn: $('start'),
  continueBtn: $('continueBtn'),
  newGameBtn: $('newGameBtn'),
  error: $('error'),
  bonfireModal: $('bonfireModal'),
  bfLevel: $('bfLevel'),
  bfEmbers: $('bfEmbers'),
  bfUpgrades: $('bfUpgrades'),
  bfLeave: $('bfLeave'),
  pauseModal: $('pauseModal'),
  resumeBtn: $('resumeBtn'),
  fxToggleBtn: $('fxToggleBtn'),
  restartFromPause: $('restartFromPause'),
  victoryModal: $('victoryModal'),
  vicStats: $('vicStats'),
  vicContinue: $('vicContinue'),
  vicNgPlus: $('vicNgPlus'),
  slots: {}
};
document.querySelectorAll('.slot[data-s]').forEach(el => {
  ui.slots[el.dataset.s] = { el, cd: el.querySelector('.cd') };
});

const sfx = new SoundEngine();

function syncMuteBtn() {
  if (!ui.muteBtn) return;
  const muted = sfx.isMuted();
  ui.muteBtn.textContent = muted ? '靜音' : '音效';
  ui.muteBtn.classList.toggle('active', muted);
  ui.muteBtn.setAttribute('aria-pressed', String(muted));
}
syncMuteBtn();

// Renderer & Scene
let renderer;
try {
  renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch (err) {
  ui.error.style.display = 'block';
  ui.error.textContent = '此裝置無法啟動 WebGL，請確認瀏覽器支援硬體加速。';
  throw err;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
document.body.prepend(renderer.domElement);

const scene = new T.Scene();
const colSkyDusk = new T.Color(0x141c24);
const colSkyWet = new T.Color(0x0f161d);
const colSkyDawn = new T.Color(0x2d3033);
const colFogDusk = new T.Color(0x283641);
const colFogWet = new T.Color(0x1f2b35);
const colFogDawn = new T.Color(0x5b5248);
const colSunDusk = new T.Color(0xd2dfea);
const colSunDawn = new T.Color(0xf6cfa0);

scene.background = colSkyDusk.clone();
scene.fog = new T.FogExp2(0x283641, 0.0145);

// Telephoto isometric PerspectiveCamera preserves exact 45-degree controls while adding true 3D parallax & horizon depth
const camera = new T.PerspectiveCamera(30, window.innerWidth / Math.max(1, window.innerHeight), 0.5, 260);
const camTarget = new T.Vector3(WORLD.bonfire.x, 1.2, WORLD.bonfire.z - 0.8);
let postFX = null;
let fxEnabled = true;
function resize() {
  const w = window.innerWidth;
  const h = Math.max(1, window.innerHeight);
  const a = w / h;
  camera.aspect = a;
  camera.fov = a < 1 ? 38 : 30;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  if (postFX) postFX.setSize(w, h);
}
resize();
window.addEventListener('resize', resize);

const ambient = new T.HemisphereLight(0xaec8e0, 0x3e3226, 0.92);
scene.add(ambient);
const sun = new T.DirectionalLight(0xd6e3ee, 2.45);
sun.position.set(-15, 29, 14);
sun.castShadow = true;
const shadowRes = window.innerWidth < 760 ? 1024 : 2048;
sun.shadow.mapSize.set(shadowRes, shadowRes);
sun.shadow.normalBias = 0.032;
sun.shadow.radius = 2.5;
sun.shadow.bias = -0.0004;
Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 85 });
scene.add(sun, sun.target);
// Opposing warm rim light to sculpt metallic armor & fur silhouettes
const rimLight = new T.DirectionalLight(0xffcb94, 0.65);
rimLight.position.set(18, 16, -16);
scene.add(rimLight, rimLight.target);

// Build shared palette (with PMREM scene.environment) & 3D world
const softTex = createSoftTexture();
const palette = createPalette(renderer, scene);
const world = buildWorld(scene, palette, softTex);

// Non-blocking HDR post-processing init (falls back seamlessly to direct render until ready or on error)
createPostFX(renderer, scene, camera).then(fx => {
  postFX = fx;
  postFX.setEnabled(fxEnabled);
  postFX.setSize(window.innerWidth, window.innerHeight);
});

// Shared geometries for VFX (no per-hit geometry allocation)
const vfxGeo = {
  ring: new T.RingGeometry(0.72, 1.0, 32),
  disc: new T.CircleGeometry(1.0, 28),
  slashLight: new T.RingGeometry(0.95, 1.85, 16, 1, -1.05, 2.1),
  slashHeavy: new T.RingGeometry(1.05, 2.25, 18, 1, -1.25, 2.5),
  orb: new T.SphereGeometry(0.24, 12, 10),
  shadow: new T.CircleGeometry(0.48, 20)
};
vfxGeo.ring.rotateX(-Math.PI / 2);
vfxGeo.disc.rotateX(-Math.PI / 2);
vfxGeo.slashLight.rotateX(-Math.PI / 2);
vfxGeo.slashHeavy.rotateX(-Math.PI / 2);
vfxGeo.shadow.rotateX(-Math.PI / 2);

const effects = [];
const particles = [];
const projectiles = [];

function spawnRing(x, y, z, color, startScale, endScale, dur = 0.42, opacity = 0.9, hdr = 1.65) {
  const m = new T.MeshBasicMaterial({
    color: new T.Color(color).multiplyScalar(hdr),
    transparent: true,
    opacity,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false
  });
  const o = new T.Mesh(vfxGeo.ring, m);
  o.position.set(x, y + 0.08, z);
  o.scale.setScalar(startScale);
  scene.add(o);
  effects.push({ o, t: dur, dur, s0: startScale, s1: endScale, baseOp: opacity, kind: 'ring' });
}

function spawnSlash(x, y, z, heading, color, heavy = false, flip = false, tilt = 0) {
  const m = new T.MeshBasicMaterial({
    color: new T.Color(color).multiplyScalar(1.9),
    transparent: true,
    opacity: 0.9,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false
  });
  const o = new T.Mesh(heavy ? vfxGeo.slashHeavy : vfxGeo.slashLight, m);
  o.position.set(x, y + 1.05, z);
  // Rotate so ring arc center (+X) aligns with +Z facing then heading
  o.rotation.y = heading - Math.PI / 2 + (flip ? -0.45 : 0.45);
  o.rotation.z = tilt;
  scene.add(o);
  effects.push({ o, t: heavy ? 0.24 : 0.17, dur: heavy ? 0.24 : 0.17, spin: (flip ? 1 : -1) * (heavy ? 5.2 : 6.4), kind: 'slash' });
}

function spawnParticles(x, y, z, color, count = 10, speed = 3.2, size = 0.22, gravity = 7.5, life = 0.45) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = speed * (0.35 + Math.random() * 0.85);
    const m = new T.SpriteMaterial({
      map: softTex,
      color: new T.Color(color).multiplyScalar(1.55),
      transparent: true,
      opacity: 0.95,
      blending: T.AdditiveBlending,
      depthWrite: false,
      toneMapped: false
    });
    const spMesh = new T.Sprite(m);
    spMesh.position.set(x + (Math.random() - 0.5) * 0.25, y + Math.random() * 0.25, z + (Math.random() - 0.5) * 0.25);
    spMesh.scale.setScalar(size * (0.65 + Math.random() * 0.7));
    scene.add(spMesh);
    particles.push({
      o: spMesh,
      vx: Math.cos(a) * sp,
      vy: speed * (0.4 + Math.random() * 0.75),
      vz: Math.sin(a) * sp,
      g: gravity,
      t: life * (0.65 + Math.random() * 0.55),
      dur: life
    });
  }
}

// Grounded non-HDR dust / rain-spray puffs (NormalBlending so dirt doesn't glow like sparks)
function spawnDust(x, y, z, dirX = 0, dirZ = 0, count = 6, size = 0.34, wet = false) {
  const col = wet ? 0x9ab2c0 : 0x9c9686;
  const baseOp = wet ? 0.34 : 0.38;
  for (let i = 0; i < count; i++) {
    const spread = (Math.random() - 0.5) * 2.1;
    const baseAng = dirX || dirZ ? Math.atan2(dirZ, dirX) : Math.random() * Math.PI * 2;
    const a = baseAng + spread;
    const sp = 0.8 + Math.random() * 1.9;
    const m = new T.SpriteMaterial({
      map: softTex,
      color: col,
      transparent: true,
      opacity: baseOp,
      depthWrite: false
    });
    const spMesh = new T.Sprite(m);
    spMesh.position.set(x + (Math.random() - 0.5) * 0.28, y + Math.random() * 0.12, z + (Math.random() - 0.5) * 0.28);
    spMesh.scale.setScalar(size * (0.7 + Math.random() * 0.65));
    scene.add(spMesh);
    const life = 0.28 + Math.random() * 0.24;
    particles.push({
      o: spMesh,
      vx: Math.cos(a) * sp,
      vy: 0.45 + Math.random() * (wet ? 1.15 : 0.65),
      vz: Math.sin(a) * sp,
      g: wet ? 3.8 : 0.55,
      t: life,
      dur: life,
      smoke: true,
      grow: wet ? 0.22 : 0.68,
      baseOp
    });
  }
}

// Floating world-space damage numbers & projected helper
const tmpProj = new T.Vector3();
const tmpLerp = new T.Vector3();
const tmpRollVec = new T.Vector3();
function projectToScreen(x, y, z) {
  tmpProj.set(x, y, z).project(camera);
  return {
    x: (tmpProj.x * 0.5 + 0.5) * window.innerWidth,
    y: (-tmpProj.y * 0.5 + 0.5) * window.innerHeight,
    visible: tmpProj.z >= -1 && tmpProj.z <= 1
  };
}

function spawnDamageText(x, y, z, text, cls = 'normal') {
  const pt = projectToScreen(x, y, z);
  if (!pt.visible) return;
  const el = document.createElement('div');
  el.className = `dmg-num ${cls}`;
  el.textContent = text;
  el.style.left = `${pt.x + (Math.random() - 0.5) * 26}px`;
  el.style.top = `${pt.y + (Math.random() - 0.5) * 10}px`;
  ui.worldLayer.appendChild(el);
  setTimeout(() => el.remove(), 900);
}

// Terrain height & airtight collision (bridge ramp, village fence gate, watchtower stairs)
const { tower, stairs } = WORLD;
function smoothstep(edge0, edge1, x) {
  const t = T.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function getHeight(x, z) {
  if (Math.abs(z) < 1.5 && Math.abs(x) < 3.35) {
    return smoothstep(3.35, 2.70, Math.abs(x)) * 0.44;
  }
  if (Math.abs(x - stairs.x) < stairs.halfW + 0.08 && z >= stairs.zStart && z <= stairs.zEnd) {
    return ((z - stairs.zStart) / (stairs.zEnd - stairs.zStart)) * tower.topY;
  }
  if (Math.abs(x - tower.x) < tower.half + 0.02 && z > stairs.zEnd && z <= tower.z + tower.half) {
    return tower.topY;
  }
  return 0;
}

function isOnStone(x, z) {
  if (Math.abs(x) < 3.2 && Math.abs(z) < 1.5) return true;
  if (Math.abs(z) < 1.25 && x > -15 && x < 6.5) return true;
  if (Math.abs(x + 12) < 1.0 && z > 0 && z < 9.5) return true;
  if (Math.hypot(x - WORLD.plaza.x, z - WORLD.plaza.z) < WORLD.plaza.r) return true;
  if (Math.abs(x - tower.x) < 1.7 && z > 4.4 && z < 14.8) return true;
  return false;
}

function canStep(fx, fz, tx, tz, isEnemy = false) {
  if (tx < -28 || tx > 28 || tz < -30 || tz > 30) return false;
  // River & bridge parapets
  if (Math.abs(tx) < 2.55 && Math.abs(tz) > 1.12) return false;
  if (Math.abs(tx) < 3.08 && Math.abs(tz) > 1.12 && Math.abs(tz) < 1.66) return false;
  // Village fence (open gate at x = -12, width 2.4)
  if (tz > 3.76 && tz < 4.44 && tx > -17.4 && tx < -6.0 && Math.abs(tx + 12.0) >= 1.16) return false;

  // Watchtower & staircase footprint
  const fromOnTower = Math.abs(fx - tower.x) < 1.36 && fz >= stairs.zEnd - 0.12 && fz <= tower.z + 1.38;
  const fromOnStairs = Math.abs(fx - stairs.x) < 0.78 && fz >= stairs.zStart - 0.1 && fz < stairs.zEnd + 0.06;
  const toTowerOuter = Math.abs(tx - tower.x) < 1.9 && tz > stairs.zEnd - 0.24 && tz < tower.z + 1.95;
  const toStairOuter = Math.abs(tx - stairs.x) < 1.2 && tz > stairs.zStart + 0.12 && tz <= stairs.zEnd - 0.24;

  if (isEnemy) {
    if (Math.abs(tx - tower.x) < 1.95 && tz > stairs.zStart - 0.3 && tz < tower.z + 1.95) return false;
  } else {
    if (toTowerOuter) {
      if (!(fromOnTower || (fromOnStairs && fz > stairs.zEnd - 0.75))) return false;
      if (Math.abs(tx - tower.x) > 1.30 || tz > tower.z + 1.28) return false;
      if (Math.hypot(tx - tower.x, tz - (tower.z + 0.1)) < 0.56) return false; // beacon brazier
      if (tz < stairs.zEnd + 0.02 && Math.abs(tx - stairs.x) > 0.74) return false; // north parapet
    } else if (toStairOuter) {
      if (!(fromOnStairs || fromOnTower || fz <= stairs.zStart + 0.18)) return false;
      if (Math.abs(tx - stairs.x) > 0.74) return false;
    } else if (fromOnTower) {
      return false; // must exit down the north staircase
    }
  }

  // Static circular obstacles (skip when elevated on tower)
  if (!fromOnTower) {
    const pad = isEnemy ? 0.26 : 0.20;
    for (let i = 0; i < world.obstacles.length; i++) {
      const o = world.obstacles[i];
      if (Math.hypot(tx - o.x, tz - o.z) < o.r + pad) return false;
    }
  }
  return true;
}

function moveActor(a, dx, dz, isEnemy = false) {
  const nx = a.x + dx;
  const nz = a.z + dz;
  if (canStep(a.x, a.z, nx, a.z, isEnemy)) a.x = nx;
  if (canStep(a.x, a.z, a.x, nz, isEnemy)) a.z = nz;
}

// Persistent state & save/load
function defaultSave() {
  return {
    ng: 0,
    level: 1,
    vit: 0,
    end: 0,
    str: 0,
    embers: 0,
    stage: 0,
    collectedRelics: [],
    kills: 0,
    deaths: 0,
    elapsed: 0
  };
}

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || typeof parsed.level !== 'number') return null;
    return { ...defaultSave(), ...parsed };
  } catch {
    return null;
  }
}

let prog = defaultSave();
const maxHp = () => 100 + prog.vit * 15;
const maxStamina = () => 100 + prog.end * 12;
const maxMp = () => 60 + Math.floor((prog.level - 1) / 2) * 8;
const atkBonus = () => prog.str * 4;
const maxPotions = () => 3 + prog.collectedRelics.length;
const levelUpCost = () => 20 + (prog.level - 1) * 15;

function persist() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      ng: prog.ng,
      level: prog.level,
      vit: prog.vit,
      end: prog.end,
      str: prog.str,
      embers: prog.embers,
      stage: prog.stage,
      collectedRelics: prog.collectedRelics,
      kills: prog.kills,
      deaths: prog.deaths,
      elapsed: Math.round(prog.elapsed)
    }));
  } catch {}
}

// Create player & enemies
function createShadow(radius) {
  const m = new T.MeshBasicMaterial({ color: 0x070a0d, transparent: true, opacity: 0.38, depthWrite: false });
  const o = new T.Mesh(vfxGeo.shadow, m);
  o.scale.setScalar(radius / 0.48);
  scene.add(o);
  return o;
}

function createDangerIndicator(isCircle) {
  const group = new T.Group();
  const outerMat = new T.MeshBasicMaterial({ color: 0xd94b3b, transparent: true, opacity: 0.42, depthWrite: false, side: T.DoubleSide });
  const fillMat = new T.MeshBasicMaterial({ color: 0xff5a42, transparent: true, opacity: 0.24, depthWrite: false, side: T.DoubleSide });
  const outer = new T.Mesh(vfxGeo.ring, outerMat);
  const fill = new T.Mesh(vfxGeo.disc, fillMat);
  fill.scale.setScalar(0.01);
  if (!isCircle) {
    outer.scale.setScalar(1);
  }
  group.add(outer, fill);
  group.visible = false;
  scene.add(group);
  return { group, fill, outerMat, fillMat };
}

const playerObj = new T.Group();
scene.add(playerObj);
const player = {
  o: playerObj,
  sh: createShadow(0.50),
  rig: buildHero(playerObj, palette.C),
  type: 'hero',
  x: WORLD.bonfire.x,
  z: WORLD.bonfire.z - 2.0,
  heading: Math.PI * 0.14,
  lastX: WORLD.bonfire.x,
  lastZ: WORLD.bonfire.z - 2.0,
  hp: 100,
  mp: 60,
  stamina: 100,
  potions: 3,
  hit: 0,
  stepAcc: 0
};
playerObj.rotation.y = player.heading;

const ENEMY_SPECS = [
  { id: 'stalker1', kind: 'wolf', name: '迷霧惡狼', x: -6.8, z: -0.3, hp: 58, dmg: 12, speed: 2.35, range: 1.75, aggro: 7.2, embers: 15, windup: 0.68, shadowR: 0.46, barY: 1.65 },
  { id: 'stalker2', kind: 'wolf', name: '迷霧惡狼', x: -9.5, z: -8.5, hp: 60, dmg: 13, speed: 2.4, range: 1.75, aggro: 6.5, embers: 18, windup: 0.66, shadowR: 0.46, barY: 1.65 },
  { id: 'stalker3', kind: 'wolf', name: '迷霧惡狼', x: 5.2, z: 6.2, hp: 64, dmg: 14, speed: 2.45, range: 1.75, aggro: 6.8, embers: 18, windup: 0.64, shadowR: 0.46, barY: 1.65 },
  { id: 'sentinel1', kind: 'sentinel', name: '朽甲哨兵', x: 10.5, z: 6.2, hp: 96, dmg: 19, speed: 1.65, range: 2.25, aggro: 5.8, embers: 28, windup: 0.88, shadowR: 0.56, barY: 2.45, armored: true },
  { id: 'sentinel2', kind: 'sentinel', name: '朽甲哨兵', x: 15.0, z: -8.2, hp: 102, dmg: 20, speed: 1.65, range: 2.25, aggro: 6.5, embers: 30, windup: 0.86, shadowR: 0.56, barY: 2.45, armored: true },
  { id: 'boss', kind: 'boss', name: '灰脊 · 渡鴉之狼', x: 11.8, z: 0.0, hp: 220, dmg: 18, speed: 1.85, range: 2.15, aggro: 8.6, embers: 60, windup: 0.82, shadowR: 0.72, barY: 2.65 }
];

const enemies = ENEMY_SPECS.map(spec => {
  const o = new T.Group();
  scene.add(o);
  const rig = spec.kind === 'sentinel'
    ? buildSentinel(o, palette.C)
    : buildWolf(o, palette.C, spec.kind === 'boss');
  let barEl = null, fillEl = null, ghostEl = null;
  if (spec.kind !== 'boss') {
    barEl = document.createElement('div');
    barEl.className = 'enemy-bar hidden';
    barEl.innerHTML = '<div class="ghost"></div><div class="fill"></div>';
    ui.worldLayer.appendChild(barEl);
    ghostEl = barEl.querySelector('.ghost');
    fillEl = barEl.querySelector('.fill');
  }
  const e = {
    spec,
    id: spec.id,
    kind: spec.kind,
    type: spec.kind === 'sentinel' ? 'sentinel' : 'wolf',
    o,
    sh: createShadow(spec.shadowR),
    rig,
    danger: createDangerIndicator(true),
    barEl,
    fillEl,
    ghostEl,
    x: spec.x,
    z: spec.z,
    lastX: spec.x,
    lastZ: spec.z,
    heading: spec.kind === 'boss' ? -Math.PI / 2 : Math.PI * 0.25,
    hp: spec.hp,
    maxHp: spec.hp,
    dead: false,
    dissolve: 0,
    state: 'idle', // idle | windup | strike | follow | slam | recover | staggered
    timer: 0,
    windupTotal: spec.windup,
    attack: 0,
    attackDur: 0.56,
    hit: 0,
    phase: 1,
    aimX: 0,
    aimZ: 1,
    poise: spec.kind === 'boss' ? 80 : spec.kind === 'sentinel' ? 45 : 22,
    maxPoise: spec.kind === 'boss' ? 80 : spec.kind === 'sentinel' ? 45 : 22,
    attackKind: 'slash',
    slamCD: 0,
    jumpH: 0
  };
  o.rotation.y = e.heading;
  return e;
});

const boss = enemies.find(e => e.kind === 'boss');

// Combat & control state
let mode = 'title'; // title | play | bonfire | pause | dead | victory
let simTime = 0;
let lastNow = performance.now();
let hitstop = 0;
let shake = 0;
let hurtFlash = 0;
let parryFlash = 0;
let wetFactor = 0;
let dawnFactor = 0;
let currentArea = '';

let staminaDelay = 0;
let rollTimer = 0;
const ROLL_DUR = 0.50;
let rollRecover = 0;
const ROLL_RECOVER_DUR = 0.16;
let rollX = 0, rollZ = 1;
let rollTrailAcc = 0;
let rollLanded = false;
let rollEvaded = false;
let blocking = false;
let parryTimer = 0;
let staggerTimer = 0;
let healTimer = 0;
const HEAL_DUR = 0.78;
let spellCD = 0;
const SPELL_CD = 1.6;

let atkState = null; // { kind, dur, elapsed, hitAt, hitDone, dmg, range, arc, combo, flip }
let comboStep = 0;
let comboWindow = 0;
let buffer = null; // { act, ttl }

let lockedEnemy = null;
let moveGoal = null;
let lostEmbers = null; // { x, z, amount, o, halo }
let lastInvKey = '';
let lastBossPct = -1;
let lastHpPct = -1;

const keys = {};
const joy = { x: 0, y: 0 };

// Notifications & banners
let noticeTimer = 0;
function note(text) {
  ui.notice.textContent = text;
  ui.notice.style.opacity = '1';
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { ui.notice.style.opacity = '0'; }, 2200);
}

let bannerTimer = 0;
function showBanner(title, sub, danger = false, dur = 2600) {
  ui.bannerTitle.textContent = title;
  ui.bannerSub.textContent = sub;
  ui.banner.classList.toggle('danger', danger);
  ui.banner.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => ui.banner.classList.remove('show'), dur);
}

let areaTimer = 0;
function showArea(name) {
  if (name === currentArea) return;
  currentArea = name;
  ui.area.textContent = name;
  ui.area.style.opacity = '1';
  clearTimeout(areaTimer);
  areaTimer = setTimeout(() => { ui.area.style.opacity = '0'; }, 2400);
}

let vigTimer = 0;
function flashVignette(cls, ms = 260) {
  ui.vignette.classList.remove('hurt', 'parry');
  ui.vignette.classList.add(cls);
  if (cls === 'hurt') hurtFlash = 1;
  else if (cls === 'parry') parryFlash = 1;
  clearTimeout(vigTimer);
  vigTimer = setTimeout(() => ui.vignette.classList.remove('hurt', 'parry'), ms);
}

// Quest text & objective coordinates
function getObjective() {
  if (prog.stage === 0) {
    const s1 = enemies.find(e => e.id === 'stalker1');
    if (s1 && !s1.dead && player.x < -3.5) {
      return {
        title: '第一章 · 迷霧中的鐘聲',
        desc: '沿石道北行出村，擊退橋前的迷霧惡狼。',
        x: s1.x,
        z: s1.z
      };
    }
    return {
      title: '第一章 · 守橋惡獸',
      desc: '跨越渡鴉石橋，於東岸古石廣場討伐「灰脊」。',
      x: boss.x,
      z: boss.z
    };
  }
  if (prog.stage === 1) {
    return {
      title: '第一章 · 守望烽火',
      desc: '往南越過朽甲哨兵，登上烽火塔點燃烽火。',
      x: tower.x,
      z: tower.z + 0.1
    };
  }
  return {
    title: `第一章 · 黎明初現${prog.ng > 0 ? ` (NG+${prog.ng})` : ''}`,
    desc: `烽火已燃起，可自由探索古龕遺物（${prog.collectedRelics.length}/${WORLD.relics.length}）。`,
    x: WORLD.bonfire.x,
    z: WORLD.bonfire.z
  };
}

let lastQuestKey = '';
function syncQuest() {
  const obj = getObjective();
  const key = obj.title + '|' + obj.desc;
  if (key !== lastQuestKey) {
    lastQuestKey = key;
    ui.quest.innerHTML = `<strong>${obj.title}</strong>${obj.desc}`;
  }
  return obj;
}

// Sync relics visibility & beacon with progression
function syncWorldState() {
  for (const r of world.relicMeshes) {
    r.collected = prog.collectedRelics.includes(r.def.id);
    r.crystal.visible = r.halo.visible = !r.collected;
  }
  const lit = prog.stage >= 2;
  world.beacon.lit = lit;
  world.beacon.f.visible = world.beacon.glow.visible = lit;
  if (world.beacon.bed) world.beacon.bed.visible = lit;
  if (!lit && world.beacon.l) world.beacon.l.intensity = 0;
}

function resetEnemies(includeBoss) {
  const mult = 1 + prog.ng * 0.4;
  for (const e of enemies) {
    if (e.kind === 'boss' && !includeBoss && prog.stage >= 1) {
      e.dead = true;
      e.hp = 0;
      e.o.visible = e.sh.visible = e.danger.group.visible = false;
      continue;
    }
    e.x = e.spec.x;
    e.z = e.spec.z;
    e.lastX = e.x;
    e.lastZ = e.z;
    e.maxHp = Math.round(e.spec.hp * mult);
    e.hp = e.maxHp;
    e.dead = false;
    e.dissolve = 0;
    e.state = 'idle';
    e.timer = 0;
    e.attack = 0;
    e.hit = 0;
    e.phase = 1;
    e.poise = e.maxPoise;
    e.slamCD = 2.5;
    e.jumpH = 0;
    e.o.visible = e.sh.visible = true;
    e.sh.scale.setScalar(e.spec.shadowR / 0.48);
    e.danger.group.visible = false;
    e.heading = e.kind === 'boss' ? -Math.PI / 2 : Math.PI * 0.25;
    e.o.rotation.y = e.heading;
    if (e.kind === 'boss' && e.rig.eyes) {
      e.rig.eyes.forEach(eye => { eye.material = palette.C.eyeAmber; });
    }
    if (e.barEl) {
      e.barEl.classList.add('hidden');
      e.barEl.classList.remove('staggered');
      e.fillEl.style.width = '100%';
      e.ghostEl.style.width = '100%';
    }
    placeActor(e);
  }
  lockedEnemy = null;
  ui.boss.style.display = 'none';
  ui.boss.classList.remove('enraged');
  ui.telegraph.style.opacity = '0';
}

function clearLostEmbers() {
  if (!lostEmbers) return;
  scene.remove(lostEmbers.o, lostEmbers.halo);
  lostEmbers.o.material.dispose();
  lostEmbers.halo.material.dispose();
  lostEmbers = null;
}

function restorePlayerAtBonfire() {
  player.hp = maxHp();
  player.stamina = maxStamina();
  player.mp = maxMp();
  player.potions = maxPotions();
  player.x = WORLD.bonfire.x;
  player.z = WORLD.bonfire.z - 2.0;
  player.lastX = player.x;
  player.lastZ = player.z;
  player.heading = Math.PI * 0.14;
  player.o.rotation.y = player.heading;
  player.hit = 0;
  rollTimer = 0;
  rollRecover = 0;
  rollTrailAcc = 0;
  rollLanded = false;
  rollEvaded = false;
  player.rig.body.rotation.set(0, 0, 0);
  player.rig.body.position.set(0, 0, 0);
  player.rig.head.position.set(0, 1.72, 0);
  player.rig.torso.position.set(0, 0.98, 0);
  player.rig.pelvis.position.set(0, 0.88, 0);
  player.rig.pelvis.rotation.x = 0;
  atkState = null;
  blocking = false;
  parryTimer = 0;
  staggerTimer = 0;
  healTimer = 0;
  spellCD = 0;
  buffer = null;
  moveGoal = null;
  comboStep = 0;
  comboWindow = 0;
  Object.keys(keys).forEach(k => { keys[k] = false; });
  joy.x = joy.y = 0;
  ui.knob.style.transform = 'none';
  placeActor(player);
}

function startSession(fresh, ngPlus = false) {
  sfx.unlock();
  if (ngPlus) {
    prog.ng += 1;
    prog.stage = 0;
    prog.collectedRelics = [];
    clearLostEmbers();
  } else if (fresh) {
    prog = defaultSave();
    clearLostEmbers();
  }
  syncWorldState();
  resetEnemies(prog.stage === 0);
  restorePlayerAtBonfire();
  dawnFactor = prog.stage >= 2 ? 1 : 0;
  currentArea = '';
  mode = 'play';
  ui.intro.classList.add('hidden');
  ui.victoryModal.classList.add('hidden');
  ui.pauseModal.classList.add('hidden');
  ui.bonfireModal.classList.add('hidden');
  lastHpPct = -1;
  lastInvKey = '';
  syncQuest();
  updateHud(true);
  persist();
  sfx.bell(false);
  if (ngPlus) showBanner(`輪迴 · NG+${prog.ng}`, 'THE ASHES AWAKEN AGAIN');
  else if (fresh) note('探索河谷 · 沿石道北行出村');
  else note('已接續旅程');
}

// HUD updates (throttled DOM writes for inventory)
function updateHud(force = false) {
  const mHp = maxHp();
  const mSt = maxStamina();
  const mMp = maxMp();
  const hpPct = Math.max(0, (player.hp / mHp) * 100);
  const stPct = Math.max(0, (player.stamina / mSt) * 100);
  const mpPct = Math.max(0, (player.mp / mMp) * 100);

  ui.lifeFill.style.width = `${hpPct}%`;
  ui.lifeGhost.style.transition = force || hpPct > lastHpPct ? 'none' : 'width 0.36s ease';
  ui.lifeGhost.style.width = `${hpPct}%`;
  lastHpPct = hpPct;

  ui.staminaFill.style.width = `${stPct}%`;
  ui.staminaGhost.style.width = `${stPct}%`;
  ui.focusFill.style.width = `${mpPct}%`;
  ui.lifeVal.textContent = `${Math.ceil(player.hp)}/${mHp}`;
  ui.staminaVal.textContent = `${Math.floor(player.stamina)}`;
  ui.focusVal.textContent = `${Math.floor(player.mp)}`;
  ui.levelText.textContent = `LV.${prog.level}${prog.ng > 0 ? ` · NG+${prog.ng}` : ''}`;
  ui.soulCount.textContent = `餘燼 ${prog.embers}`;
  ui.potionBadge.textContent = String(player.potions);

  ui.vignette.classList.toggle('low-hp', player.hp > 0 && hpPct <= 28);

  if (ui.slots.lock) ui.slots.lock.el.classList.toggle('active', Boolean(lockedEnemy));
  if (ui.slots.block) ui.slots.block.el.classList.toggle('active', blocking || parryTimer > 0);
  if (ui.slots.roll) ui.slots.roll.el.classList.toggle('active', rollTimer > 0);
  if (ui.slots.spell) {
    ui.slots.spell.cd.style.height = `${Math.min(100, (spellCD / SPELL_CD) * 100)}%`;
  }
  if (ui.slots.heal) {
    ui.slots.heal.cd.style.height = healTimer > 0 ? `${(healTimer / HEAL_DUR) * 100}%` : '0%';
  }

  const invKey = `${prog.level}|${prog.embers}|${player.potions}|${maxPotions()}|${prog.vit}|${prog.end}|${prog.str}|${prog.kills}|${prog.collectedRelics.length}`;
  if (force || invKey !== lastInvKey) {
    lastInvKey = invKey;
    ui.items.innerHTML = `
      <div class="inv-row"><span>旅人長劍</span><span>+${prog.str}</span></div>
      <div class="inv-row"><span>暮鐵盾牌</span><span>格擋 72%</span></div>
      <div class="inv-row"><span>餘燼藥水</span><span>${player.potions} / ${maxPotions()}</span></div>
      <div class="inv-row"><span>古龕遺物</span><span>${prog.collectedRelics.length} / ${WORLD.relics.length}</span></div>
      <div class="inv-row"><span>持有餘燼</span><span>${prog.embers}</span></div>
      <div class="inv-stats">
        等級 LV.${prog.level} · 生命 ${mHp} · 體力 ${mSt}<br>
        攻擊加成 +${atkBonus()} · 擊殺 ${prog.kills} · 陣亡 ${prog.deaths}
      </div>
    `;
  }
}

// Bonfire rest & leveling menu
function openBonfire() {
  mode = 'bonfire';
  blocking = false;
  moveGoal = null;
  player.hp = maxHp();
  player.stamina = maxStamina();
  player.mp = maxMp();
  player.potions = maxPotions();
  resetEnemies(false); // respawns regular enemies, keeps defeated boss dead
  spawnRing(WORLD.bonfire.x, 0.05, WORLD.bonfire.z, 0xffc062, 0.5, 3.8, 0.8);
  spawnParticles(WORLD.bonfire.x, 0.6, WORLD.bonfire.z, 0xffbe55, 18, 2.2, 0.25, -2.5, 0.9);
  sfx.bell(false);
  showBanner('篝火休息', 'BONFIRE RESTED · FLASKS REPLENISHED', false, 2000);
  renderBonfireModal();
  ui.bonfireModal.classList.remove('hidden');
  persist();
  updateHud(true);
}

function renderBonfireModal() {
  const cost = levelUpCost();
  ui.bfLevel.textContent = `等級 LV.${prog.level}`;
  ui.bfEmbers.textContent = `餘燼 ${prog.embers}（升級需 ${cost}）`;
  const rows = [
    { key: 'vit', name: '生命力 Vitality', sub: `目前最大生命 ${maxHp()} → ${maxHp() + 15}`, val: prog.vit },
    { key: 'end', name: '持久力 Endurance', sub: `目前最大體力 ${maxStamina()} → ${maxStamina() + 12}`, val: prog.end },
    { key: 'str', name: '力量 Strength', sub: `目前攻擊加成 +${atkBonus()} → +${atkBonus() + 4}`, val: prog.str }
  ];
  ui.bfUpgrades.innerHTML = rows.map(r => `
    <div class="upgrade-item">
      <div>
        <strong>${r.name}（+${r.val}）</strong>
        <small>${r.sub}</small>
      </div>
      <button type="button" data-up="${r.key}" ${prog.embers < cost ? 'disabled' : ''}>強化 · ${cost}</button>
    </div>
  `).join('');
  ui.bfUpgrades.querySelectorAll('button[data-up]').forEach(btn => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.up;
      const c = levelUpCost();
      if (prog.embers < c) return;
      prog.embers -= c;
      prog.level += 1;
      prog[k] += 1;
      player.hp = maxHp();
      player.stamina = maxStamina();
      player.mp = maxMp();
      sfx.levelUp();
      spawnParticles(player.x, getHeight(player.x, player.z) + 1.0, player.z, 0xffe094, 14, 2.4, 0.22, -2.2, 0.7);
      persist();
      renderBonfireModal();
      updateHud(true);
    });
  });
}

function closeBonfire() {
  ui.bonfireModal.classList.add('hidden');
  mode = 'play';
  sfx.ui();
  updateHud(true);
}

// Helpers
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

function spendStamina(n) {
  if (player.stamina < n) {
    note('體力不足');
    return false;
  }
  player.stamina = Math.max(0, player.stamina - n);
  staminaDelay = 0.62;
  return true;
}

function inputDir() {
  const sx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + joy.x;
  const sy = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0) + joy.y;
  const x = (sx + sy) * 0.7071;
  const z = (-sx + sy) * 0.7071;
  const l = Math.hypot(x, z);
  return l > 0.1 ? { x: x / l, z: z / l } : null;
}

function cycleLock(toggle = true) {
  const living = enemies
    .filter(e => !e.dead && dist2(player, e) < 14.5)
    .sort((a, b) => dist2(player, a) - dist2(player, b));
  if (!living.length) {
    if (lockedEnemy) {
      lockedEnemy = null;
      note('解除鎖定');
    } else {
      note('附近沒有可鎖定目標');
    }
    return;
  }
  if (!lockedEnemy) {
    lockedEnemy = living[0];
    note(`已鎖定 · ${lockedEnemy.spec.name}`);
  } else if (toggle) {
    lockedEnemy = null;
    note('解除鎖定');
  } else {
    const idx = living.indexOf(lockedEnemy);
    lockedEnemy = living[(idx + 1) % living.length];
    note(`切換鎖定 · ${lockedEnemy.spec.name}`);
  }
}

function getNearestInteractable() {
  const dBeacon = Math.hypot(player.x - tower.x, player.z - (tower.z + 0.1));
  if (dBeacon < 2.2 && getHeight(player.x, player.z) > 2.6) {
    return { kind: 'beacon', label: prog.stage >= 2 ? 'E · 凝視烽火' : 'E · 點燃守望烽火' };
  }
  if (Math.hypot(player.x - WORLD.bonfire.x, player.z - WORLD.bonfire.z) < 2.75) {
    return { kind: 'bonfire', label: 'E · 於篝火休息／強化' };
  }
  for (const r of world.relicMeshes) {
    if (!r.collected && Math.hypot(player.x - r.def.x, player.z - r.def.z) < 2.15) {
      return { kind: 'relic', relic: r, label: `E · 拾取遺物（${r.def.name}）` };
    }
  }
  return null;
}

function interact() {
  const target = getNearestInteractable();
  if (!target) {
    note('附近沒有可互動物件');
    return;
  }
  if (target.kind === 'bonfire') {
    openBonfire();
    return;
  }
  if (target.kind === 'relic') {
    const r = target.relic;
    r.collected = true;
    r.crystal.visible = r.halo.visible = false;
    prog.collectedRelics.push(r.def.id);
    prog.embers += r.def.embers;
    player.potions = maxPotions();
    spawnRing(r.def.x, 0.5, r.def.z, 0xffd57a, 0.3, 3.0, 0.7);
    spawnParticles(r.def.x, 1.3, r.def.z, 0xffe094, 20, 3.2, 0.25, -1.5, 0.85);
    sfx.relic();
    showBanner('發現古龕遺物', `餘燼 +${r.def.embers} · 藥水上限 +${r.def.flask}`, false, 2400);
    syncQuest();
    persist();
    updateHud(true);
    return;
  }
  if (target.kind === 'beacon') {
    if (prog.stage < 1) {
      note('需先擊退東岸廣場的頭目「灰脊」');
      return;
    }
    if (prog.stage === 1) {
      prog.stage = 2;
      prog.embers += 40;
      syncWorldState();
      spawnRing(tower.x, tower.topY + 0.2, tower.z + 0.1, 0xffc668, 0.4, 5.5, 1.1);
      spawnParticles(tower.x, tower.topY + 0.8, tower.z + 0.1, 0xffd27a, 28, 3.8, 0.3, -2.5, 1.2);
      sfx.bell(true);
      showBanner('烽火已燃起', 'BEACON KINDLED · 餘燼 +40', false, 3000);
      syncQuest();
      persist();
      updateHud(true);
      setTimeout(() => {
        if (mode === 'play' && prog.stage === 2) showVictory();
      }, 1900);
    } else {
      note('守望烽火仍在熊熊燃燒。');
    }
  }
}

function showVictory() {
  mode = 'victory';
  const mins = Math.floor(prog.elapsed / 60);
  const secs = Math.floor(prog.elapsed % 60);
  ui.vicStats.innerHTML = `
    <div><b>${mins}:${String(secs).padStart(2, '0')}</b><span>通關時間</span></div>
    <div><b>${prog.kills}</b><span>擊敗敵人</span></div>
    <div><b>${prog.collectedRelics.length}/${WORLD.relics.length}</b><span>古龕遺物</span></div>
  `;
  ui.victoryModal.classList.remove('hidden');
}

function canAct(act = null) {
  if (mode !== 'play' || player.hp <= 0 || healTimer > 0 || staggerTimer > 0) return false;
  if (rollTimer > 0) {
    // Allow snappy Souls-like cancel during final 0.09s of roll recovery
    return rollTimer <= 0.09 && (act === 'attack' || act === 'heavy' || act === 'roll' || act === 'block');
  }
  if (atkState) {
    // Allow late attack follow-through roll cancel after hit frame resolves
    return act === 'roll' && atkState.hitDone && atkState.elapsed >= atkState.hitAt + 0.14;
  }
  return true;
}

function endRollCleanly() {
  if (rollTimer > 0) {
    rollTimer = 0;
    rollRecover = 0;
    player.rig.body.rotation.x = angleDiff(player.rig.body.rotation.x, 0);
  }
}

function requestAction(act) {
  sfx.unlock();
  if (mode !== 'play' || player.hp <= 0) return;
  if (act === 'lock') { cycleLock(true); updateHud(); return; }
  if (act === 'interact') { if (canAct()) interact(); return; }
  if (act === 'block') {
    if (canAct('block') && !blocking) {
      endRollCleanly();
      blocking = true;
      parryTimer = 0.24;
      moveGoal = null;
      sfx.ui();
    }
    return;
  }
  if (!canAct(act)) {
    buffer = { act, ttl: 0.26 };
    return;
  }
  executeAction(act);
}

function executeAction(act) {
  blocking = false;
  moveGoal = null;
  if (act === 'roll') {
    if (!spendStamina(20)) return;
    const dir = inputDir() || { x: Math.sin(player.heading), z: Math.cos(player.heading) };
    endRollCleanly();
    atkState = null;
    rollX = dir.x;
    rollZ = dir.z;
    player.heading = Math.atan2(rollX, rollZ);
    rollTimer = ROLL_DUR;
    rollRecover = 0;
    rollTrailAcc = 0;
    rollLanded = false;
    rollEvaded = false;
    comboStep = 0;
    comboWindow = 0;
    const py = getHeight(player.x, player.z);
    const wet = wetFactor > 0.35;
    sfx.roll(isOnStone(player.x, player.z), wet);
    spawnDust(player.x, py + 0.08, player.z, -rollX, -rollZ, 8, 0.38, wet);
    spawnRing(player.x, py + 0.26, player.z, 0xb8c8d6, 0.28, 1.18, 0.22, 0.26, 0.85);
    return;
  }
  endRollCleanly();
  if (act === 'heal') {
    if (player.potions <= 0) { note('沒有治療藥水了'); return; }
    if (player.hp >= maxHp()) { note('生命值已滿'); return; }
    healTimer = HEAL_DUR;
    note('飲用餘燼藥水…');
    return;
  }
  if (act === 'spell') {
    if (spellCD > 0) return;
    if (player.mp < 18) { note('專注力不足'); return; }
    if (!spendStamina(12)) return;
    player.mp -= 18;
    spellCD = SPELL_CD;
    faceCombatTarget();
    atkState = { kind: 'spell', dur: 0.48, elapsed: 0, hitAt: 0.22, hitDone: false };
    sfx.spellCast();
    return;
  }
  if (act === 'heavy') {
    if (!spendStamina(34)) return;
    faceCombatTarget();
    comboStep = 0;
    comboWindow = 0;
    atkState = {
      kind: 'heavy',
      dur: 0.90,
      elapsed: 0,
      hitAt: 0.40,
      hitDone: false,
      dmg: Math.round(46 + atkBonus() * 1.4),
      range: 2.65,
      arc: 1.42,
      poiseDmg: 48,
      flip: false
    };
    return;
  }
  if (act === 'attack') {
    const step = comboWindow > 0 ? comboStep : 0;
    const stam = step === 2 ? 23 : 17;
    if (!spendStamina(stam)) return;
    faceCombatTarget();
    const specs = [
      { dur: 0.44, hitAt: 0.18, dmg: 22 + atkBonus(), range: 2.25, arc: 1.25, poiseDmg: 16, flip: false },
      { dur: 0.44, hitAt: 0.17, dmg: 25 + atkBonus(), range: 2.25, arc: 1.25, poiseDmg: 18, flip: true },
      { dur: 0.60, hitAt: 0.24, dmg: Math.round(35 + atkBonus() * 1.15), range: 2.45, arc: 1.35, poiseDmg: 30, flip: false }
    ];
    const sp = specs[step];
    atkState = { kind: 'light', combo: step, elapsed: 0, hitDone: false, ...sp };
    comboStep = (step + 1) % 3;
    comboWindow = sp.dur + 0.52;
  }
}

function faceCombatTarget() {
  if (lockedEnemy && !lockedEnemy.dead) {
    player.heading = Math.atan2(lockedEnemy.x - player.x, lockedEnemy.z - player.z);
    return;
  }
  const dir = inputDir();
  if (dir) {
    player.heading = Math.atan2(dir.x, dir.z);
    return;
  }
  // Soft-assist toward very close enemy in front
  let best = null, bestD = 4.2;
  for (const e of enemies) {
    if (e.dead) continue;
    const d = dist2(player, e);
    if (d < bestD) { bestD = d; best = e; }
  }
  if (best) player.heading = Math.atan2(best.x - player.x, best.z - player.z);
}

function fireSpellBolt() {
  const py = getHeight(player.x, player.z) + 1.15;
  const vx = Math.sin(player.heading) * 14.5;
  const vz = Math.cos(player.heading) * 14.5;
  const mat = new T.MeshBasicMaterial({ color: new T.Color(0xc9b4ff).multiplyScalar(2.4), toneMapped: false });
  const mesh = new T.Mesh(vfxGeo.orb, mat);
  mesh.position.set(player.x + Math.sin(player.heading) * 0.6, py, player.z + Math.cos(player.heading) * 0.6);
  scene.add(mesh);
  const halo = new T.Sprite(new T.SpriteMaterial({
    map: softTex,
    color: new T.Color(0x9b7cff).multiplyScalar(1.9),
    transparent: true,
    opacity: 0.85,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false
  }));
  halo.scale.setScalar(1.55);
  mesh.add(halo);
  const boltLight = new T.PointLight(0xb290ff, 12, 7.8, 2);
  mesh.add(boltLight);
  projectiles.push({
    o: mesh,
    halo,
    x: mesh.position.x,
    z: mesh.position.z,
    y: py,
    vx,
    vz,
    life: 0.9,
    target: lockedEnemy && !lockedEnemy.dead ? lockedEnemy : null,
    dmg: Math.round(34 + atkBonus() * 0.9)
  });
}

function damageEnemy(e, dmg, opts = {}) {
  if (e.dead) return;
  let finalDmg = dmg;
  let crit = false;
  if (e.state === 'staggered' && !opts.magic) {
    finalDmg = Math.round(dmg * 1.85);
    crit = true;
    e.state = 'recover';
    e.timer = 0.55;
    e.poise = e.maxPoise;
    if (e.barEl) e.barEl.classList.remove('staggered');
  }
  e.hp = Math.max(0, e.hp - finalDmg);
  e.hit = opts.heavy || crit ? 0.34 : 0.16;
  e.poise -= opts.poiseDmg || 12;

  const ey = getHeight(e.x, e.z);
  const cls = crit ? 'crit' : opts.magic ? 'magic' : opts.heavy ? 'heavy' : 'normal';
  spawnDamageText(e.x, ey + e.spec.barY + 0.15, e.z, crit ? `重創 ${finalDmg}!` : String(finalDmg), cls);
  spawnParticles(e.x, ey + 1.0, e.z, opts.magic ? 0xb194ff : crit ? 0xffe291 : e.spec.armored ? 0xffcb80 : 0xc94938, crit ? 18 : opts.heavy ? 12 : 7, crit ? 4.8 : 3.4);
  spawnRing(e.x, ey + 0.1, e.z, opts.magic ? 0x9d7eff : crit ? 0xffe08a : 0xb83e2b, 0.25, crit ? 2.4 : 1.35, 0.32);

  if (crit) {
    hitstop = 0.085;
    shake = 0.32;
    sfx.parry();
  } else if (opts.heavy) {
    hitstop = 0.05;
    shake = 0.22;
    sfx.hit(true, e.spec.armored);
  } else {
    shake = Math.max(shake, 0.09);
    sfx.hit(false, e.spec.armored);
  }

  // Poise break or heavy interrupt during windup
  if (e.hp > 0 && e.state !== 'staggered' && (e.poise <= 0 || (opts.heavy && e.state === 'windup' && e.attackKind !== 'slam'))) {
    e.poise = e.maxPoise;
    e.state = 'staggered';
    e.timer = e.kind === 'boss' ? 1.45 : 1.9;
    e.attack = 0;
    e.danger.group.visible = false;
    ui.telegraph.style.opacity = '0';
    if (e.barEl) e.barEl.classList.add('staggered');
    spawnDamageText(e.x, ey + e.spec.barY + 0.55, e.z, '破防!', 'heavy');
  }

  // Boss Phase 2 enrage at 50% HP
  if (e.kind === 'boss' && e.hp > 0 && e.hp <= e.maxHp * 0.5 && e.phase === 1) {
    e.phase = 2;
    e.slamCD = 1.2;
    if (e.rig.eyes) e.rig.eyes.forEach(eye => { eye.material = palette.C.eyeCrimson; });
    ui.boss.classList.add('enraged');
    spawnRing(e.x, ey + 0.1, e.z, 0xe05530, 0.4, 4.5, 0.75);
    spawnParticles(e.x, ey + 1.2, e.z, 0xff6b3d, 22, 4.2, 0.28, -1.5, 0.8);
    shake = 0.32;
    sfx.howl();
    note('灰脊陷入狂暴！');
  }

  // Enemy death
  if (e.hp <= 0) {
    e.dead = true;
    e.dissolve = 0.75;
    e.danger.group.visible = false;
    if (e.barEl) e.barEl.classList.add('hidden');
    if (lockedEnemy === e) lockedEnemy = null;
    prog.kills += 1;
    prog.embers += e.spec.embers;
    spawnParticles(e.x, ey + 0.9, e.z, 0xffcf78, e.kind === 'boss' ? 30 : 14, 3.0, 0.26, -2.6, 0.95);
    spawnDamageText(e.x, ey + e.spec.barY + 0.3, e.z, `+${e.spec.embers} 餘燼`, 'heavy');

    if (e.kind === 'boss') {
      ui.boss.style.display = 'none';
      ui.telegraph.style.opacity = '0';
      hitstop = 0.11;
      shake = 0.36;
      sfx.bell(true);
      if (prog.stage < 1) prog.stage = 1;
      showBanner('強敵已討伐', `FOE VANQUISHED · 餘燼 +${e.spec.embers}`, false, 3000);
      persist();
    } else {
      note(`擊敗${e.spec.name} · 餘燼 +${e.spec.embers}`);
    }
    syncQuest();
  }
}

function hurtPlayer(dmg, attacker, unblockable = false) {
  if (mode !== 'play' || player.hp <= 0) return;
  // Immediate startup dodge-roll i-frames (first 0.36s of 0.50s; final 0.14s recovery punishable)
  if (rollTimer > ROLL_DUR - 0.36) {
    if (!rollEvaded) {
      rollEvaded = true;
      spawnParticles(player.x, getHeight(player.x, player.z) + 0.65, player.z, 0xc8d8e6, 5, 2.2, 0.14, 1.0, 0.24);
    }
    return;
  }

  const py = getHeight(player.x, player.z);
  const facingAttacker = attacker
    ? Math.abs(angleDiff(Math.atan2(attacker.x - player.x, attacker.z - player.z), player.heading)) < 1.65
    : false;

  // Perfect Parry
  if (!unblockable && parryTimer > 0 && facingAttacker) {
    parryTimer = 0;
    blocking = false;
    player.stamina = Math.min(maxStamina(), player.stamina + 16);
    hitstop = 0.095;
    shake = 0.24;
    flashVignette('parry', 300);
    sfx.parry();
    spawnRing(player.x, py + 0.8, player.z, 0xffe49c, 0.25, 2.2, 0.32);
    spawnParticles(player.x + Math.sin(player.heading) * 0.5, py + 1.1, player.z + Math.cos(player.heading) * 0.5, 0xffe6a3, 18, 4.6, 0.24, 5.0, 0.45);
    spawnDamageText(player.x, py + 2.25, player.z, '彈反!', 'crit');
    if (attacker && !attacker.dead) {
      attacker.state = 'staggered';
      attacker.timer = 2.15;
      attacker.attack = 0;
      attacker.danger.group.visible = false;
      ui.telegraph.style.opacity = '0';
      if (attacker.barEl) attacker.barEl.classList.add('staggered');
    }
    return;
  }

  // Shield Block
  if (!unblockable && blocking && facingAttacker) {
    const chip = Math.max(2, Math.round(dmg * 0.28));
    const stamCost = Math.round(dmg * 1.15);
    player.hp = Math.max(0, player.hp - chip);
    player.stamina = Math.max(0, player.stamina - stamCost);
    staminaDelay = 0.72;
    shake = 0.14;
    sfx.block();
    spawnParticles(player.x + Math.sin(player.heading) * 0.45, py + 1.1, player.z + Math.cos(player.heading) * 0.45, 0xd9e4f0, 9, 3.2, 0.18, 6.0, 0.3);
    spawnDamageText(player.x, py + 2.1, player.z, `格擋 -${chip}`, 'block');
    if (player.stamina <= 0) {
      blocking = false;
      staggerTimer = 0.55;
      note('防禦崩潰！');
    }
  } else {
    player.hp = Math.max(0, player.hp - dmg);
    player.hit = 0.26;
    staggerTimer = 0.30;
    endRollCleanly();
    atkState = null;
    healTimer = 0;
    blocking = false;
    shake = 0.22;
    flashVignette('hurt', 280);
    sfx.hurt();
    spawnParticles(player.x, py + 1.0, player.z, 0xc4362b, 10, 3.2, 0.2, 7.0, 0.4);
    spawnDamageText(player.x, py + 2.1, player.z, `-${dmg}`, 'player');
  }

  if (player.hp <= 0) {
    handlePlayerDeath();
  }
}

function handlePlayerDeath() {
  mode = 'dead';
  prog.deaths += 1;
  lockedEnemy = null;
  ui.lockmark.style.display = 'none';
  ui.telegraph.style.opacity = '0';
  clearLostEmbers();
  if (prog.embers > 0) {
    const py = getHeight(player.x, player.z);
    const col = new T.Mesh(
      new T.CylinderGeometry(0.12, 0.28, 2.2, 10, 1, true),
      new T.MeshBasicMaterial({ color: 0xe6c16a, transparent: true, opacity: 0.45, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false })
    );
    col.position.set(player.x, py + 1.1, player.z);
    scene.add(col);
    const halo = new T.Sprite(new T.SpriteMaterial({ map: softTex, color: 0xffd275, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false }));
    halo.position.set(player.x, py + 0.6, player.z);
    halo.scale.setScalar(1.8);
    scene.add(halo);
    lostEmbers = { x: player.x, z: player.z, amount: prog.embers, o: col, halo };
    prog.embers = 0;
  }
  sfx.death();
  showBanner('你已死亡', 'YOU DIED', true, 2400);
  persist();
  updateHud(true);

  setTimeout(() => {
    if (mode !== 'dead') return;
    ui.introKicker.textContent = 'ASHEN HOLLOW';
    ui.introTitle.textContent = '你已死亡';
    ui.introTitle.classList.add('danger');
    ui.introDesc.innerHTML = lostEmbers
      ? `你在荒野中遺落了 ${lostEmbers.amount} 餘燼。<br>返回原處即可取回。`
      : '餘火尚未熄滅，再次於篝火旁甦醒。';
    ui.startBtn.textContent = '於營火重生';
    ui.startBtn.classList.remove('hidden');
    ui.continueBtn.classList.add('hidden');
    ui.newGameBtn.classList.add('hidden');
    ui.intro.classList.remove('hidden');
  }, 1100);
}

function respawnPlayer() {
  sfx.unlock();
  restorePlayerAtBonfire();
  resetEnemies(false);
  ui.intro.classList.add('hidden');
  ui.introTitle.classList.remove('danger');
  mode = 'play';
  updateHud(true);
  sfx.bell(false);
  note('於營火重生');
}

// Articulated skeletal animation (frame-rate independent!)
function placeActor(a) {
  const y = getHeight(a.x, a.z) + (a.jumpH || 0);
  a.o.position.set(a.x, y, a.z);
  a.sh.position.set(a.x, getHeight(a.x, a.z) + 0.035, a.z);
}

function animateActor(a, walking, dt, isPlayer = false) {
  const r = a.rig;
  const wolf = a.type === 'wolf';
  const t = simTime;
  const rotLerp = 1 - Math.exp(-dt * (isPlayer && lockedEnemy ? 16 : 11));
  const damp = Math.exp(-dt * 14);

  const isRolling = isPlayer && rollTimer > 0;
  const dx = a.x - a.lastX;
  const dz = a.z - a.lastZ;
  if (Math.hypot(dx, dz) > 0.002 && (!isPlayer || (!atkState && !lockedEnemy && !isRolling)) && a.state !== 'windup' && a.state !== 'staggered') {
    a.heading = Math.atan2(dx, dz);
  }
  a.o.rotation.y += angleDiff(a.heading, a.o.rotation.y) * (isRolling ? 1 - Math.exp(-dt * 28) : rotLerp);
  a.lastX = a.x;
  a.lastZ = a.z;

  const stride = walking ? Math.sin(t * (wolf ? 10.5 : isPlayer && keys.shift ? 14 : 11)) : 0;
  const step = walking ? Math.abs(Math.sin(t * (isPlayer && keys.shift ? 14 : 11))) : 0;

  let atkProg = 0;
  let atkBell = 0;
  let isHeavy = false;
  let isMagic = false;
  let isFlip = false;
  if (isPlayer && atkState) {
    atkProg = T.MathUtils.clamp(atkState.elapsed / atkState.dur, 0, 1);
    atkBell = Math.sin(atkProg * Math.PI);
    isHeavy = atkState.kind === 'heavy';
    isMagic = atkState.kind === 'spell';
    isFlip = Boolean(atkState.flip);
  } else if (!isPlayer && a.attack > 0) {
    atkProg = T.MathUtils.clamp(1 - a.attack / a.attackDur, 0, 1);
    atkBell = Math.sin(atkProg * Math.PI);
  }

  r.body.position.y = step * 0.04 + Math.sin(t * 2.4) * 0.01;
  r.torso.rotation.x = (wolf ? 0.16 : 0) + (walking ? 0.08 : 0) + atkBell * (isHeavy ? 0.24 : 0.12);
  r.pelvis.rotation.y = walking ? stride * 0.085 : 0;
  r.pelvis.rotation.z = walking ? stride * 0.035 : 0;
  r.head.rotation.x = Math.sin(t * 2.1) * 0.028 - atkBell * 0.06;
  r.head.rotation.y = walking ? stride * 0.05 : Math.sin(t * 0.8 + a.x) * 0.06;

  // Smooth windup -> snap swing -> follow-through curve
  const swingWave = atkProg > 0 ? Math.sin(Math.pow(atkProg, 0.72) * Math.PI * 2) * (isFlip ? -1 : 1) : 0;
  r.torso.rotation.y = wolf ? atkBell * 0.16 : swingWave * (isHeavy ? 0.82 : 0.60);

  for (let i = 0; i < 2; i++) {
    const arm = r.arms[i];
    const leg = r.legs[i];
    const s = i === 0 ? -1 : 1;
    leg.hip.rotation.x = stride * s * (wolf ? 0.56 : 0.44);
    leg.knee.rotation.x = Math.max(0, -stride * s) * 0.58;
    leg.foot.rotation.x = -leg.knee.rotation.x * 0.4;
    arm.shoulder.rotation.z = s * (wolf ? 0.30 : 0.16);
    arm.shoulder.rotation.x = -stride * s * 0.25 - (wolf ? 0.22 : 0);
    arm.shoulder.rotation.y = 0;
    arm.elbow.rotation.x = wolf ? -0.36 : -0.24;

    if (atkProg > 0) {
      if (wolf) {
        arm.shoulder.rotation.x = -atkBell * 1.45;
        arm.shoulder.rotation.z = s * (0.35 + atkBell * 0.65);
        arm.elbow.rotation.x = -0.4 - atkBell * 0.55;
      } else if (i === 0) {
        arm.shoulder.rotation.x = -atkBell * (isMagic ? 1.55 : isHeavy ? 1.45 : 0.98);
        arm.shoulder.rotation.z = -0.15 - atkBell * (isMagic ? 0.4 : isHeavy ? 1.05 : 1.42) * (isFlip ? -0.3 : 1);
        arm.shoulder.rotation.y = isMagic ? 0 : swingWave * (isHeavy ? 0.95 : 0.75);
        arm.elbow.rotation.x = -0.22 - atkBell * (isHeavy ? 0.6 : 0.8);
      } else {
        arm.shoulder.rotation.x = -atkBell * 0.55;
        arm.elbow.rotation.x = -0.45 - atkBell * 0.4;
      }
    }
  }

  // Player shield block / parry pose
  if (isPlayer && (blocking || parryTimer > 0) && !atkState && rollTimer <= 0) {
    const leftArm = r.arms[1];
    const parryPush = parryTimer > 0 ? 0.45 : 0;
    leftArm.shoulder.rotation.x = -1.15 - parryPush;
    leftArm.shoulder.rotation.y = -0.55 - parryPush * 0.4;
    leftArm.shoulder.rotation.z = 0.18;
    leftArm.elbow.rotation.x = -0.85;
    r.torso.rotation.y = -0.28 - parryPush * 0.2;
  }

  if (r.sword) {
    r.sword.rotation.x = Math.PI / 2 - atkBell * (isHeavy ? 0.65 : 0.46);
    r.sword.rotation.z = swingWave * 0.52;
  }
  if (r.jaw) r.jaw.rotation.x = atkBell * 0.48 + (a.state === 'windup' ? 0.35 : 0) + Math.max(0, Math.sin(t * 2.4)) * 0.04;
  if (r.tail) r.tail.rotation.y = Math.sin(t * 4.2 + a.x) * 0.18 + stride * 0.16;

  // Center-of-mass diagonal combat shoulder roll (anticipation -> tight tuck -> lunge catch)
  let rollTuckAmt = 0;
  let rollFlare = 0;
  if (isRolling) {
    const p = T.MathUtils.clamp(1 - rollTimer / ROLL_DUR, 0, 1);
    const tuckIn = smoothstep(0.0, 0.16, p);
    const tuckOut = 1 - smoothstep(0.62, 0.88, p);
    const tuck = tuckIn * tuckOut;
    const catchPose = smoothstep(0.62, 0.82, p) * (1 - smoothstep(0.88, 1.0, p));
    rollTuckAmt = tuck;
    rollFlare = smoothstep(0.55, 0.92, p) * (1 - smoothstep(0.92, 1.0, p) * 0.4);

    // Weighted S-curve spin (crisp acceleration into shoulder roll, controlled finish into 2*PI)
    const spT = smoothstep(0.08, 0.84, p);
    const spin = (spT * 0.55 + spT * spT * (3 - 2 * spT) * 0.45) * Math.PI * 2;
    const bank = -0.34 * tuck; // drop shield-protected left shoulder slightly for martial diagonal roll
    const twist = -0.22 * tuck;

    // Bend torso & keep sibling head locked smoothly onto the gorget collar
    const crouch = (smoothstep(0.0, 0.14, p) * (1 - tuck) + catchPose) * 0.42;
    const tx = 0.78 * tuck + crouch;
    r.pelvis.position.set(0, 0.88 - 0.03 * tuck - catchPose * 0.16, -0.03 * tuck);
    r.pelvis.rotation.x = -0.26 * tuck + catchPose * 0.14;
    r.pelvis.rotation.y = 0.18 * catchPose;
    r.torso.position.set(0, 0.98 - 0.06 * tuck - catchPose * 0.16, 0.04 * tuck);
    r.torso.rotation.x = tx;
    r.torso.rotation.y = 0.22 * tuck - 0.16 * catchPose;
    r.head.position.set(0, r.torso.position.y + 0.74 * Math.cos(tx), r.torso.position.z + 0.74 * Math.sin(tx));
    r.head.rotation.x = tx + 0.52 * tuck - catchPose * 0.26;
    r.head.rotation.y = -0.34 * tuck;

    // Tight tucked legs during roll -> staggered heroic 3-point catch on landing
    r.legs[0].hip.rotation.x = -1.48 * tuck + 0.54 * catchPose;
    r.legs[0].knee.rotation.x = 2.22 * tuck + 0.72 * catchPose;
    r.legs[0].foot.rotation.x = 0.36 * tuck - 0.28 * catchPose;
    r.legs[1].hip.rotation.x = -1.52 * tuck - 0.84 * catchPose;
    r.legs[1].knee.rotation.x = 2.25 * tuck + 1.18 * catchPose;
    r.legs[1].foot.rotation.x = 0.36 * tuck - 0.34 * catchPose;

    // Sword arm pulls blade cleanly backward beside hip; shield arm hugs across chest
    r.arms[0].shoulder.rotation.x = 0.62 * tuck + 0.42 * catchPose;
    r.arms[0].shoulder.rotation.y = 0.25 * tuck;
    r.arms[0].shoulder.rotation.z = -0.32 * tuck - 0.36 * catchPose;
    r.arms[0].elbow.rotation.x = -1.32 * tuck - 0.45 * catchPose;
    if (r.sword) {
      r.sword.rotation.x = Math.PI / 2 + (Math.PI * 0.46) * (tuck + catchPose * 0.55);
      r.sword.rotation.z = -0.35 * tuck;
    }
    r.arms[1].shoulder.rotation.x = -1.28 * tuck - 0.72 * catchPose;
    r.arms[1].shoulder.rotation.y = -0.68 * tuck - 0.32 * catchPose;
    r.arms[1].shoulder.rotation.z = 0.22 * tuck + 0.26 * catchPose;
    r.arms[1].elbow.rotation.x = -1.28 * tuck - 0.62 * catchPose;

    // Exact center-of-mass pivot compensation (head never sinks underground!)
    const spinBlend = smoothstep(0.06, 0.20, p) * (1 - smoothstep(0.72, 0.90, p));
    const pivotY = 0.86 + 0.14 * tuck;
    const pivotZ = 0.24 * tuck;
    const crouchDrop = smoothstep(0.0, 0.14, p) * (1 - spinBlend) * 0.18 + catchPose * 0.16;
    const targetComY = T.MathUtils.lerp(pivotY - crouchDrop, 0.78 + 0.10 * Math.sin(p * Math.PI), spinBlend);
    r.body.rotation.set(spin, twist, bank);
    tmpRollVec.set(0, pivotY, pivotZ).applyEuler(r.body.rotation);
    r.body.position.set(-tmpRollVec.x, targetComY - tmpRollVec.y, -tmpRollVec.z);

    // Subtle flattened/widened contact shadow while close to cobblestones
    a.sh.scale.setScalar((0.50 / 0.48) * (1 + tuck * 0.28 + catchPose * 0.10));
  } else if (a.state === 'windup') {
    r.torso.rotation.x = wolf ? -0.22 : -0.18;
    r.arms.forEach((ar, idx) => {
      if (wolf || idx === 0) {
        ar.shoulder.rotation.x = -1.25;
        ar.shoulder.rotation.z = ar.s * 0.72;
      }
    });
  } else if (a.state === 'staggered') {
    r.torso.rotation.x = 0.36;
    r.head.rotation.x = 0.35;
    r.body.position.y = -0.14;
    r.body.rotation.z = Math.sin(t * 10) * 0.06;
  } else if (a.hit > 0) {
    r.body.rotation.z = Math.sin(t * 38) * 0.08;
    r.body.rotation.x = -0.09;
  } else {
    // Wrap X angle into [-PI, PI] before damping so ending a 2*PI roll never spins backward!
    r.body.rotation.x = angleDiff(r.body.rotation.x, 0) * damp;
    r.body.rotation.z *= damp;
  }

  // Always smoothly restore player joint offsets when not rolling (even during hit-stun interrupt!)
  if (isPlayer && !isRolling) {
    r.body.rotation.y *= damp;
    r.body.position.x *= damp;
    r.body.position.z *= damp;
    const rec = rollRecover > 0 ? smoothstep(0, ROLL_RECOVER_DUR, rollRecover) : 0;
    rollFlare = rec * 0.55;
    if (rec > 0 && !walking && !atkState && a.hit <= 0) {
      r.torso.rotation.x += rec * 0.32;
      r.legs[0].hip.rotation.x += rec * 0.30;
      r.legs[0].knee.rotation.x += rec * 0.42;
      r.legs[1].hip.rotation.x -= rec * 0.44;
      r.legs[1].knee.rotation.x += rec * 0.62;
      r.body.position.y -= rec * 0.12;
    }
    const posLerp = 1 - Math.exp(-dt * 18);
    r.pelvis.position.x += (0 - r.pelvis.position.x) * posLerp;
    r.pelvis.position.y += (0.88 - rec * 0.08 - r.pelvis.position.y) * posLerp;
    r.pelvis.position.z += (0 - r.pelvis.position.z) * posLerp;
    r.pelvis.rotation.x *= damp;
    r.torso.position.x += (0 - r.torso.position.x) * posLerp;
    r.torso.position.y += (0.98 - rec * 0.08 - r.torso.position.y) * posLerp;
    r.torso.position.z += (0 - r.torso.position.z) * posLerp;
    r.head.position.x += (0 - r.head.position.x) * posLerp;
    r.head.position.y += (1.72 - rec * 0.12 - r.head.position.y) * posLerp;
    r.head.position.z += (rec * 0.20 - r.head.position.z) * posLerp;
    const shS = a.sh.scale.x + ((0.50 / 0.48) - a.sh.scale.x) * posLerp;
    a.sh.scale.setScalar(shS);
  }

  // Update cape & scarf AFTER roll pose so collar tracks torso bend and wraps tightly mid-roll
  if (r.cape) {
    const p = r.cape.mesh.geometry.attributes.position;
    const b = r.cape.base;
    const cols = r.cape.cols;
    const tx = isPlayer && (isRolling || rollRecover > 0) ? r.torso.rotation.x : 0;
    const anchorY = isPlayer ? (r.torso.position.y - 0.98) + 0.64 * (Math.cos(tx) - 1) : 0;
    const anchorZ = isPlayer ? r.torso.position.z + 0.64 * Math.sin(tx) : 0;
    const wrap = rollTuckAmt;
    const wind = isRolling ? 0.48 + rollFlare * 0.35 : walking ? 0.24 : 0.05 + rollFlare * 0.28;
    for (let i = 0; i < p.count; i++) {
      const v = Math.floor(i / (cols + 1)) / r.cape.rows;
      const u = (i % (cols + 1)) / cols;
      const wrapY = wrap * v * 0.62;
      const wrapZ = wrap * v * 0.26;
      p.setXYZ(
        i,
        b[i * 3] * (1 - wrap * 0.28 * v) + Math.sin(t * 4.2 + v * 4.0) * v * 0.04,
        b[i * 3 + 1] + anchorY + wrapY + Math.sin(t * 5.0 + u * 4.0) * v * 0.024,
        b[i * 3 + 2] + anchorZ + wrapZ - v * wind + Math.sin(t * (isRolling ? 12 : 5.2) + v * 5.0 + u * 8.0) * v * (isRolling ? 0.035 : 0.065)
      );
    }
    p.needsUpdate = true;
    r.cape.mesh.geometry.computeVertexNormals();
  }
  if (r.scarf) {
    const p = r.scarf.mesh.geometry.attributes.position;
    const b = r.scarf.base;
    const cols = r.scarf.cols;
    const tx = isRolling || rollRecover > 0 ? r.torso.rotation.x : 0;
    const anchorY = (r.torso.position.y - 0.98) + 0.63 * (Math.cos(tx) - 1);
    const anchorZ = r.torso.position.z + 0.63 * Math.sin(tx);
    const gust = isRolling ? 0.62 + rollFlare * 0.35 : walking ? (isPlayer && keys.shift ? 0.52 : 0.34) : 0.10 + rollFlare * 0.42;
    for (let i = 0; i < p.count; i++) {
      const v = Math.floor(i / (cols + 1)) / r.scarf.rows;
      p.setXYZ(
        i,
        b[i * 3] - v * gust * 0.45 + Math.sin(t * 7.2 + v * 5.5) * v * 0.085,
        b[i * 3 + 1] + anchorY + rollTuckAmt * v * 0.48 + v * gust * 0.28 + Math.cos(t * 6.4 + v * 4.8) * v * 0.045,
        b[i * 3 + 2] + anchorZ + rollTuckAmt * v * 0.18 - v * gust + Math.sin(t * (isRolling ? 14 : 8.4) + v * 6.8) * v * 0.095
      );
    }
    p.needsUpdate = true;
    r.scarf.mesh.geometry.computeVertexNormals();
  }

  placeActor(a);
}

// Enemy AI update
function updateEnemies(dt) {
  let activeBoss = false;
  let showTelegraph = '';

  for (const e of enemies) {
    if (e.dead) {
      if (e.dissolve > 0) {
        e.dissolve = Math.max(0, e.dissolve - dt);
        const s = e.dissolve / 0.75;
        e.o.position.y = getHeight(e.x, e.z) - (1 - s) * 0.85;
        e.sh.scale.setScalar((e.spec.shadowR / 0.48) * s);
        if (e.dissolve <= 0) {
          e.o.visible = e.sh.visible = false;
        }
      }
      continue;
    }

    e.hit = Math.max(0, e.hit - dt);
    e.attack = Math.max(0, e.attack - dt);
    e.slamCD = Math.max(0, e.slamCD - dt);
    e.timer -= dt;
    // Slowly recover poise when idle
    if (e.state === 'idle' && e.poise < e.maxPoise) e.poise = Math.min(e.maxPoise, e.poise + dt * 6);

    const d = dist2(player, e);
    const homeD = Math.hypot(e.x - e.spec.x, e.z - e.spec.z);
    const aggro = mode === 'play' && player.hp > 0 && (d < e.spec.aggro || (e.state !== 'idle' && d < 15.5));
    let walking = false;

    if (e.kind === 'boss' && (aggro || (e.hp < e.maxHp && d < 14.5)) && mode === 'play') {
      activeBoss = true;
      const pct = Math.max(0, (e.hp / e.maxHp) * 100);
      ui.bossFill.style.width = `${pct}%`;
      if (Math.abs(pct - lastBossPct) > 0.1) {
        ui.bossGhost.style.width = `${pct}%`;
        lastBossPct = pct;
      }
      ui.bossPhase.textContent = e.state === 'staggered' ? '破防！' : e.phase === 2 ? '狂暴階段' : '';
    }

    if (e.state === 'staggered') {
      e.danger.group.visible = false;
      if (e.timer <= 0) {
        e.state = 'idle';
        if (e.barEl) e.barEl.classList.remove('staggered');
      }
    } else if (aggro) {
      const spMult = e.phase === 2 ? 1.32 : 1.0;
      const dmgMult = (1 + prog.ng * 0.35) * (e.phase === 2 ? 1.25 : 1.0);
      const ey = getHeight(e.x, e.z);

      if (e.state === 'idle') {
        e.danger.group.visible = false;
        // Boss Phase 2 leap slam when at mid range
        if (e.kind === 'boss' && e.phase === 2 && e.slamCD <= 0 && d > 3.2 && d < 7.8) {
          e.state = 'windup';
          e.attackKind = 'slam';
          e.windupTotal = 0.92;
          e.timer = e.windupTotal;
          e.slamCD = 7.2;
          e.aimX = player.x;
          e.aimZ = player.z;
          e.heading = Math.atan2(player.x - e.x, player.z - e.z);
          sfx.howl();
        } else if (d > e.spec.range) {
          moveActor(e, ((player.x - e.x) / d) * dt * e.spec.speed * spMult, ((player.z - e.z) / d) * dt * e.spec.speed * spMult, true);
          walking = true;
        } else {
          e.state = 'windup';
          e.attackKind = 'slash';
          e.windupTotal = e.spec.windup * (e.phase === 2 ? 0.78 : 1.0);
          e.timer = e.windupTotal;
          e.heading = Math.atan2(player.x - e.x, player.z - e.z);
          sfx.telegraph();
        }
      } else if (e.state === 'windup') {
        const p = T.MathUtils.clamp(1 - e.timer / e.windupTotal, 0, 1);
        if (e.attackKind === 'slam') {
          showTelegraph = '灰脊蓄力躍擊 · 閃避紅圈！';
          e.danger.group.visible = true;
          e.danger.group.position.set(e.aimX, getHeight(e.aimX, e.aimZ) + 0.06, e.aimZ);
          e.danger.outerMat.opacity = 0.65;
          e.danger.group.scale.setScalar(3.1);
          e.danger.fill.scale.setScalar(Math.max(0.05, p));
          if (e.timer <= 0) {
            e.state = 'slam';
            e.timer = 0.42;
            e.startX = e.x;
            e.startZ = e.z;
          }
        } else {
          if (e.kind === 'boss') showTelegraph = e.phase === 2 ? '狂暴 · 連環撕裂' : '灰脊正在蓄力';
          // Slightly track player during first half of windup
          if (p < 0.45) e.heading = Math.atan2(player.x - e.x, player.z - e.z);
          const rad = e.spec.range + 0.35;
          e.danger.group.visible = true;
          e.danger.group.position.set(e.x + Math.sin(e.heading) * (rad * 0.48), ey + 0.06, e.z + Math.cos(e.heading) * (rad * 0.48));
          e.danger.group.scale.setScalar(rad * 0.68);
          e.danger.fill.scale.setScalar(Math.max(0.05, p));
          if (e.timer <= 0) {
            e.aimX = Math.sin(e.heading);
            e.aimZ = Math.cos(e.heading);
            e.state = 'strike';
            e.timer = 0.22;
            e.attack = e.attackDur;
            e.danger.group.visible = false;
            spawnSlash(e.x, ey, e.z, e.heading, 0xe84c3d, e.kind === 'boss' || e.kind === 'sentinel', false);
          }
        }
      } else if (e.state === 'strike') {
        moveActor(e, e.aimX * dt * (e.kind === 'sentinel' ? 2.4 : 3.8), e.aimZ * dt * (e.kind === 'sentinel' ? 2.4 : 3.8), true);
        if (e.timer <= 0) {
          if (dist2(player, e) < e.spec.range + 0.45) {
            hurtPlayer(Math.round(e.spec.dmg * dmgMult), e, false);
          }
          if (e.kind === 'boss' && e.phase === 2) {
            e.state = 'follow';
            e.timer = 0.42;
          } else {
            e.state = 'recover';
            e.timer = e.kind === 'sentinel' ? 1.15 : 0.92;
          }
        }
      } else if (e.state === 'follow') {
        if (e.timer <= 0) {
          e.attack = e.attackDur;
          e.heading = Math.atan2(player.x - e.x, player.z - e.z);
          spawnSlash(e.x, ey, e.z, e.heading, 0xff6238, true, true);
          if (dist2(player, e) < e.spec.range + 0.5) {
            hurtPlayer(Math.round(e.spec.dmg * dmgMult * 0.8), e, false);
          }
          e.state = 'recover';
          e.timer = 0.88;
        }
      } else if (e.state === 'slam') {
        const p = T.MathUtils.clamp(1 - e.timer / 0.42, 0, 1);
        const nx = T.MathUtils.lerp(e.startX, e.aimX, p);
        const nz = T.MathUtils.lerp(e.startZ, e.aimZ, p);
        if (canStep(e.x, e.z, nx, nz, true)) { e.x = nx; e.z = nz; }
        e.jumpH = Math.sin(p * Math.PI) * 2.8;
        if (e.timer <= 0) {
          e.jumpH = 0;
          e.danger.group.visible = false;
          const ly = getHeight(e.x, e.z);
          spawnRing(e.x, ly + 0.08, e.z, 0xff5a36, 0.4, 3.6, 0.48);
          spawnParticles(e.x, ly + 0.4, e.z, 0xff8c52, 20, 4.8, 0.28, 7.0, 0.55);
          shake = 0.34;
          sfx.slam();
          if (dist2(player, e) < 3.15) {
            hurtPlayer(Math.round(e.spec.dmg * dmgMult * 1.45), e, true);
          }
          e.state = 'recover';
          e.timer = 1.25;
        }
      } else if (e.state === 'recover') {
        if (e.timer <= 0) e.state = 'idle';
      }
    } else {
      e.danger.group.visible = false;
      e.state = 'idle';
      // Gently leash back to home post
      if (homeD > 0.6) {
        moveActor(e, ((e.spec.x - e.x) / homeD) * dt * e.spec.speed * 0.7, ((e.spec.z - e.z) / homeD) * dt * e.spec.speed * 0.7, true);
        walking = true;
      }
    }

    // Soft enemy-enemy separation
    for (const o of enemies) {
      if (o === e || o.dead) continue;
      const sx = e.x - o.x;
      const sz = e.z - o.z;
      const sd = Math.hypot(sx, sz);
      if (sd > 0.01 && sd < 1.15) {
        const push = (1.15 - sd) * dt * 2.5;
        moveActor(e, (sx / sd) * push, (sz / sd) * push, true);
      }
    }

    animateActor(e, walking, dt, false);

    // Project non-boss floating HP bar
    if (e.barEl) {
      if (mode === 'play' && (e.hp < e.maxHp || lockedEnemy === e || e.state === 'staggered')) {
        const pt = projectToScreen(e.x, getHeight(e.x, e.z) + e.spec.barY, e.z);
        if (pt.visible) {
          e.barEl.classList.remove('hidden');
          e.barEl.style.left = `${pt.x}px`;
          e.barEl.style.top = `${pt.y}px`;
          const pct = `${Math.max(0, (e.hp / e.maxHp) * 100)}%`;
          e.fillEl.style.width = pct;
          e.ghostEl.style.width = pct;
        } else {
          e.barEl.classList.add('hidden');
        }
      } else {
        e.barEl.classList.add('hidden');
      }
    }
  }

  ui.boss.style.display = activeBoss ? 'block' : 'none';
  if (showTelegraph) {
    ui.telegraph.textContent = showTelegraph;
    ui.telegraph.style.opacity = '1';
  } else {
    ui.telegraph.style.opacity = '0';
  }
}

// Atmosphere, flames, rain, relics & smooth lighting transitions
function updateAtmosphere(dt) {
  world.waterClock.value = simTime;
  const targetDawn = prog.stage >= 2 ? 1 : 0;
  dawnFactor += (targetDawn - dawnFactor) * (1 - Math.exp(-dt * 0.6));
  const inWet = (player.x < -4 && player.z > 3) || (player.x > 5 && player.z > 4);
  const targetWet = inWet && dawnFactor < 0.5 ? 1 : 0;
  wetFactor += (targetWet - wetFactor) * (1 - Math.exp(-dt * 1.4));

  scene.background.copy(colSkyDusk).lerp(colSkyWet, wetFactor).lerp(colSkyDawn, dawnFactor);
  scene.fog.color.copy(colFogDusk).lerp(colFogWet, wetFactor).lerp(colFogDawn, dawnFactor);
  scene.fog.density = T.MathUtils.lerp(T.MathUtils.lerp(0.0145, 0.0175, wetFactor), 0.0095, dawnFactor);
  if (world.skyMat) world.skyMat.uniforms.uDawn.value = dawnFactor;
  if (world.wetUniform) world.wetUniform.value = 0.26 + wetFactor * 0.74;
  if (world.mistMat) {
    world.mistMat.uniforms.uDawn.value = dawnFactor;
    world.mistMat.uniforms.uOpacity.value = 0.085 * (1 - dawnFactor * 0.55);
  }
  sun.color.copy(colSunDusk).lerp(colSunDawn, dawnFactor);
  sun.intensity = T.MathUtils.lerp(T.MathUtils.lerp(2.45, 1.65, wetFactor), 2.95, dawnFactor);
  ambient.intensity = T.MathUtils.lerp(T.MathUtils.lerp(0.95, 0.88, wetFactor), 1.12, dawnFactor);

  // Flames flicker (multi-layer teardrop tongues) & proximity fire audio
  let nearestFire = 999;
  for (const f of world.flames) {
    if (!f.lit) continue;
    const ph = f.f.position.x * 1.7 + f.f.position.z * 0.9;
    const v = 1 + Math.sin(simTime * 15 + ph) * 0.14;
    f.f.scale.set(f.scale * (0.96 + 0.05 * Math.cos(simTime * 11 + ph)), f.scale * v, f.scale * (0.96 + 0.05 * Math.sin(simTime * 13 + ph)));
    if (f.mid) f.mid.rotation.z = -0.12 + Math.sin(simTime * 18 + ph) * 0.14;
    if (f.tongue) f.tongue.rotation.z = 0.24 + Math.cos(simTime * 16 - ph) * 0.18;
    if (f.l) f.l.intensity = (16 + Math.sin(simTime * 11 + f.f.position.z) * 3) * f.scale;
    f.glow.material.opacity = 0.20 + 0.055 * Math.sin(simTime * 12 + f.f.position.x);
    f.glow.scale.setScalar((3.8 + 0.25 * Math.sin(simTime * 8 + f.f.position.z)) * f.scale);
    const d = Math.hypot(player.x - f.f.position.x, player.z - f.f.position.z);
    if (d < nearestFire) nearestFire = d;
  }
  sfx.updateAmbience(dt, wetFactor, Math.max(0, 1 - nearestFire / 8.5));

  // Subtle flicker on hero rear-belt hip-lantern (brighter in mist/rain)
  if (player.rig.lanternLight) {
    player.rig.lanternLight.intensity = (2.8 + wetFactor * 1.4) + Math.sin(simTime * 14) * 0.30;
  }

  // Rising bonfire & brazier ember sparks + gentle chimney smoke wisps (capped for perf)
  if (particles.length < 95) {
    for (const em of world.emberEmitters || []) {
      if (!em.ref.lit) continue;
      if (Math.random() < dt * em.rate && Math.hypot(em.x - camTarget.x, em.z - camTarget.z) < 22) {
        spawnParticles(em.x, em.y, em.z, Math.random() < 0.5 ? 0xffb347 : 0xffe08a, 1, 0.55, 0.14, -1.6, 1.35);
      }
    }
    for (const sm of world.smokeEmitters || []) {
      if (Math.random() < dt * 1.15 && Math.hypot(sm.x - camTarget.x, sm.z - camTarget.z) < 26) {
        const m = new T.SpriteMaterial({ map: softTex, color: 0xaab4bc, transparent: true, opacity: 0.22, depthWrite: false });
        const sp = new T.Sprite(m);
        sp.position.set(sm.x + (Math.random() - 0.5) * 0.12, sm.y, sm.z + (Math.random() - 0.5) * 0.12);
        sp.scale.setScalar(0.55 + Math.random() * 0.45);
        scene.add(sp);
        particles.push({ o: sp, vx: 0.28 + Math.random() * 0.16, vy: 0.82 + Math.random() * 0.28, vz: -0.14, g: -0.05, t: 2.6, dur: 2.6, smoke: true });
      }
    }
    // Subtle rising HDR crimson ember sparks around enraged Boss Greyridge
    if (boss && !boss.dead && boss.phase === 2 && Math.random() < dt * 7.5 && Math.hypot(boss.x - camTarget.x, boss.z - camTarget.z) < 22) {
      spawnParticles(boss.x, getHeight(boss.x, boss.z) + 0.9, boss.z, 0xff4526, 1, 0.9, 0.16, -2.0, 1.0);
    }
  }

  // Gentle wind wave on heraldic plaza banners
  for (const b of world.banners || []) {
    const p = b.geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = Math.floor(i / (b.cols + 1)) / b.rows;
      p.setZ(i, Math.sin(simTime * 3.4 + v * 5.0 + b.phase) * v * 0.18 + v * 0.08);
    }
    p.needsUpdate = true;
    b.geo.computeVertexNormals();
  }

  // River ripples
  for (const r of world.ripples) {
    r.position.z += dt * 0.72;
    if (r.position.z > 34) r.position.z = -34;
    r.scale.x = 0.35 + 0.18 * Math.sin(simTime * 2 + r.position.z);
  }

  // Drifting mist
  for (const fg of world.fogs) {
    fg.position.x += dt * 0.18;
    if (fg.position.x > 30) fg.position.x = -30;
  }
  world.fogMat.opacity = 0.055 * (1 - dawnFactor * 0.55);

  // Rain
  world.rainMat.opacity = wetFactor * 0.21;
  world.rain.visible = world.rainMat.opacity > 0.01;
  if (world.rain.visible) {
    const pos = world.rainPos;
    const drops = world.drops;
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i];
      d.y -= dt * d.s;
      if (d.y < 0) {
        d.y = 17;
        d.x = (Math.random() - 0.5) * 34;
        d.z = (Math.random() - 0.5) * 34;
      }
      const a = i * 6;
      pos[a] = player.x + d.x;
      pos[a + 1] = d.y;
      pos[a + 2] = player.z + d.z;
      pos[a + 3] = player.x + d.x - 0.08;
      pos[a + 4] = d.y + 0.5;
      pos[a + 5] = player.z + d.z - 0.05;
    }
    world.rainGeo.attributes.position.needsUpdate = true;
  }

  // Relics bobbing + counter-rotating brass armillary rings
  for (const r of world.relicMeshes) {
    if (r.collected) continue;
    r.crystal.rotation.y += dt * 1.4;
    r.crystal.position.y = 1.56 + Math.sin(simTime * 2.8 + r.def.x) * 0.14;
    if (r.ring1) r.ring1.rotation.x += dt * 1.8;
    if (r.ring2) r.ring2.rotation.z -= dt * 1.4;
    if (r.ring3) r.ring3.rotation.y += dt * 1.15;
    r.halo.position.y = r.crystal.position.y;
  }

  // Lost embers pulse
  if (lostEmbers) {
    lostEmbers.o.rotation.y += dt * 1.2;
    lostEmbers.halo.scale.setScalar(1.7 + Math.sin(simTime * 4) * 0.25);
  }
}

// Minimap with objective edge chevron, buildings, relics, enemies & bloodstain
const mctx = ui.mini.getContext('2d');
function drawMinimap(obj) {
  const S = 140;
  const cx = S / 2;
  const cy = S / 2;
  const scale = 2.05;
  const toX = x => cx + x * scale;
  const toY = z => cy + z * scale;

  mctx.clearRect(0, 0, S, S);
  mctx.fillStyle = '#24302a';
  mctx.fillRect(0, 0, S, S);

  // River
  mctx.fillStyle = '#2f5566';
  mctx.fillRect(toX(-2.4), 0, 4.8 * scale, S);

  // Roads
  mctx.fillStyle = '#8b7f65';
  mctx.fillRect(toX(-15), toY(-1.1), 21.5 * scale, 2.2 * scale);
  mctx.fillRect(toX(-12.9), toY(0), 1.8 * scale, 9.2 * scale);
  mctx.fillRect(toX(9.6), toY(4.5), 1.8 * scale, 3.6 * scale);
  // Boss plaza
  mctx.beginPath();
  mctx.arc(toX(WORLD.plaza.x), toY(WORLD.plaza.z), WORLD.plaza.r * scale, 0, Math.PI * 2);
  mctx.fill();
  // Bridge
  mctx.fillStyle = '#b4ab96';
  mctx.fillRect(toX(-3), toY(-1.4), 6 * scale, 2.8 * scale);

  // Houses
  mctx.fillStyle = '#4e463a';
  for (const [hx, hz, hw, hd] of world.houses) {
    mctx.fillRect(toX(hx - hw / 2), toY(hz - hd / 2), hw * scale, hd * scale);
  }

  // Watchtower
  mctx.fillStyle = prog.stage >= 2 ? '#ffd36b' : '#b89a67';
  mctx.fillRect(toX(tower.x - 1.6), toY(tower.z - 1.6), 3.2 * scale, 3.2 * scale);

  const dot = (x, z, c, r) => {
    mctx.fillStyle = c;
    mctx.beginPath();
    mctx.arc(toX(x), toY(z), r, 0, Math.PI * 2);
    mctx.fill();
  };

  // Bonfire
  dot(WORLD.bonfire.x, WORLD.bonfire.z, '#ffae45', 4.2);

  // Uncollected relics
  for (const r of world.relicMeshes) {
    if (!r.collected) dot(r.def.x, r.def.z, '#ffe082', 3);
  }

  // Lost embers
  if (lostEmbers) dot(lostEmbers.x, lostEmbers.z, '#f7d57c', 3.5);

  // Enemies
  for (const e of enemies) {
    if (e.dead) continue;
    dot(e.x, e.z, e.kind === 'boss' ? '#e04236' : e.kind === 'sentinel' ? '#c96f4b' : '#b54c44', e.kind === 'boss' ? 4.4 : 2.7);
  }

  // Objective direction ring/dot
  if (obj && Math.hypot(obj.x - player.x, obj.z - player.z) > 2.5) {
    const pulse = 5.5 + Math.sin(simTime * 5) * 1.5;
    mctx.strokeStyle = 'rgba(255, 224, 140, 0.85)';
    mctx.lineWidth = 1.6;
    mctx.beginPath();
    mctx.arc(toX(obj.x), toY(obj.z), pulse, 0, Math.PI * 2);
    mctx.stroke();
  }

  // Player dot + facing tick
  dot(player.x, player.z, '#fff5cc', 3.6);
  mctx.strokeStyle = '#fff5cc';
  mctx.lineWidth = 1.6;
  mctx.beginPath();
  mctx.moveTo(toX(player.x), toY(player.z));
  mctx.lineTo(toX(player.x + Math.sin(player.heading) * 2.4), toY(player.z + Math.cos(player.heading) * 2.4));
  mctx.stroke();
}

// Camera zoom & controls (tuned for 30-deg telephoto PerspectiveCamera)
let zoomGoal = 1.04;
function setZoom(val) {
  zoomGoal = T.MathUtils.clamp(val, 0.72, 2.25);
  ui.zoomBtn.classList.toggle('active', zoomGoal > 1.38);
  ui.zoomBtn.textContent = zoomGoal > 1.38 ? '遠景' : '近景';
}
setZoom(1.04);
ui.zoomBtn.addEventListener('click', () => { sfx.ui(); setZoom(zoomGoal > 1.38 ? 1.02 : 1.72); });
renderer.domElement.addEventListener('wheel', e => {
  e.preventDefault();
  setZoom(zoomGoal - e.deltaY * 0.0014);
}, { passive: false });

ui.muteBtn.addEventListener('click', () => {
  sfx.unlock();
  sfx.toggleMute();
  syncMuteBtn();
});

ui.menuBtn.addEventListener('click', () => {
  sfx.ui();
  const open = ui.inventory.style.display === 'block';
  ui.inventory.style.display = open ? 'none' : 'block';
  ui.menuBtn.classList.toggle('active', !open);
});

function togglePause() {
  if (mode === 'play') {
    mode = 'pause';
    blocking = false;
    ui.pauseModal.classList.remove('hidden');
    sfx.ui();
  } else if (mode === 'pause') {
    mode = 'play';
    ui.pauseModal.classList.add('hidden');
    sfx.ui();
  } else if (mode === 'bonfire') {
    closeBonfire();
  }
}
ui.pauseBtn.addEventListener('click', togglePause);
ui.resumeBtn.addEventListener('click', togglePause);
ui.fxToggleBtn?.addEventListener('click', () => {
  fxEnabled = !fxEnabled;
  if (postFX) postFX.setEnabled(fxEnabled);
  ui.fxToggleBtn.textContent = fxEnabled ? '高畫質光暈：開' : '高畫質光暈：關';
  sfx.ui();
});
ui.restartFromPause.addEventListener('click', () => {
  ui.pauseModal.classList.add('hidden');
  respawnPlayer();
});
ui.bfLeave.addEventListener('click', closeBonfire);
ui.vicContinue.addEventListener('click', () => {
  ui.victoryModal.classList.add('hidden');
  mode = 'play';
  sfx.ui();
});
ui.vicNgPlus.addEventListener('click', () => startSession(false, true));

// Keyboard input
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  keys[k] = true;
  if (['1', '2', '3', '4', ' ', 'tab', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
    e.preventDefault();
  }
  if (e.repeat) return;
  if (k === 'escape') { togglePause(); return; }
  if (k === 'm') { sfx.unlock(); sfx.toggleMute(); syncMuteBtn(); return; }
  if (k === 'tab' && mode === 'play') { cycleLock(false); return; }
  if (k === 'i' && mode === 'play') { ui.menuBtn.click(); return; }
  if (mode !== 'play') return;
  if (k === '1' || k === 'j') requestAction('attack');
  else if (k === '4' || k === 'k') requestAction('heavy');
  else if (k === ' ') requestAction('roll');
  else if (k === 'f') requestAction('block');
  else if (k === 'q') requestAction('lock');
  else if (k === '2' || k === 'u') requestAction('spell');
  else if (k === '3' || k === 'r') requestAction('heal');
  else if (k === 'e') requestAction('interact');
});

window.addEventListener('keyup', e => {
  const k = e.key.toLowerCase();
  keys[k] = false;
  if (k === 'f') blocking = false;
});

window.addEventListener('blur', () => {
  Object.keys(keys).forEach(k => { keys[k] = false; });
  joy.x = joy.y = 0;
  blocking = false;
});

// Bottom skill dock buttons
document.querySelectorAll('.slot[data-s]').forEach(btn => {
  const act = btn.dataset.s;
  btn.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    requestAction(act);
  });
  if (act === 'block') {
    const release = () => { blocking = false; };
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('pointerleave', release);
  }
});

// Touch joystick & right action buttons
let stickId = null;
function updateStick(e) {
  const b = ui.touch.getBoundingClientRect();
  let x = e.clientX - b.left - b.width / 2;
  let y = e.clientY - b.top - b.height / 2;
  const d = Math.hypot(x, y);
  if (d > 40) { x *= 40 / d; y *= 40 / d; }
  joy.x = x / 40;
  joy.y = y / 40;
  ui.knob.style.transform = `translate(${x}px, ${y}px)`;
  moveGoal = null;
}
ui.touch.addEventListener('pointerdown', e => {
  stickId = e.pointerId;
  ui.touch.setPointerCapture(stickId);
  updateStick(e);
});
ui.touch.addEventListener('pointermove', e => { if (e.pointerId === stickId) updateStick(e); });
function resetStick() { stickId = null; joy.x = joy.y = 0; ui.knob.style.transform = 'none'; }
ui.touch.addEventListener('pointerup', resetStick);
ui.touch.addEventListener('pointercancel', resetStick);
ui.touchAtk?.addEventListener('pointerdown', e => { e.preventDefault(); requestAction('attack'); });
ui.touchRoll?.addEventListener('pointerdown', e => { e.preventDefault(); requestAction('roll'); });
ui.touchAct?.addEventListener('pointerdown', e => { e.preventDefault(); requestAction('interact'); });

// Mouse click-to-move / click-to-attack + right-click block/parry
const ray = new T.Raycaster();
const groundPlane = new T.Plane(new T.Vector3(0, 1, 0), 0);
const ndc = new T.Vector2();
renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());
renderer.domElement.addEventListener('pointerdown', e => {
  if (mode !== 'play' || player.hp <= 0) return;
  if (e.button === 2) {
    requestAction('block');
    return;
  }
  if (e.button !== 0) return;
  ndc.set((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2);
  ray.setFromCamera(ndc, camera);
  for (const en of enemies) {
    if (en.dead) continue;
    if (ray.intersectObject(en.o, true).length) {
      if (dist2(player, en) < 2.35) {
        player.heading = Math.atan2(en.x - player.x, en.z - player.z);
        requestAction('attack');
      } else {
        moveGoal = { x: en.x, z: en.z, follow: en };
      }
      return;
    }
  }
  const hit = new T.Vector3();
  if (ray.ray.intersectPlane(groundPlane, hit)) {
    moveGoal = { x: hit.x, z: hit.z };
    spawnRing(hit.x, getHeight(hit.x, hit.z), hit.z, 0xd4bb82, 0.12, 0.55, 0.34);
  }
});
window.addEventListener('pointerup', e => { if (e.button === 2) blocking = false; });

// Title screen setup (check saved progress)
const existingSave = loadSave();
ui.startBtn.disabled = false;
if (existingSave) {
  prog = existingSave;
  syncWorldState();
  ui.startBtn.classList.add('hidden');
  ui.continueBtn.classList.remove('hidden');
  ui.newGameBtn.classList.remove('hidden');
  ui.continueBtn.textContent = `繼續旅程（LV.${existingSave.level}）`;
  ui.continueBtn.addEventListener('click', () => startSession(false));
  ui.newGameBtn.addEventListener('click', () => startSession(true));
} else {
  ui.startBtn.textContent = '踏入迷霧';
}
ui.startBtn.addEventListener('click', () => {
  if (mode === 'dead') respawnPlayer();
  else startSession(true);
});

// Initial placement
placeActor(player);
resetEnemies(true);
syncQuest();
updateHud(true);

function renderFrame() {
  if (postFX) postFX.render(simTime, dawnFactor, hurtFlash, parryFlash);
  else renderer.render(scene, camera);
}

// Main loop
function loop(now) {
  requestAnimationFrame(loop);
  const rawDt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;

  if (mode === 'pause') return;
  if (hitstop > 0) {
    hitstop = Math.max(0, hitstop - rawDt);
    renderFrame();
    return;
  }

  const dt = rawDt;
  simTime += dt;
  hurtFlash = Math.max(0, hurtFlash - dt * 3.6);
  parryFlash = Math.max(0, parryFlash - dt * 3.6);
  updateAtmosphere(dt);

  if (mode === 'play' && player.hp > 0) {
    prog.elapsed += dt;
    player.hit = Math.max(0, player.hit - dt);
    staggerTimer = Math.max(0, staggerTimer - dt);
    staminaDelay = Math.max(0, staminaDelay - dt);
    parryTimer = Math.max(0, parryTimer - dt);
    spellCD = Math.max(0, spellCD - dt);
    comboWindow = Math.max(0, comboWindow - dt);
    shake = Math.max(0, shake - dt);

    // Consume buffered action when ready (respecting roll/attack cancel windows)
    if (buffer) {
      buffer.ttl -= dt;
      if (canAct(buffer.act)) {
        const nextAct = buffer.act;
        buffer = null;
        executeAction(nextAct);
      } else if (buffer.ttl <= 0) {
        buffer = null;
      }
    }

    // Movement vector
    let dx = 0, dz = 0;
    const dir = inputDir();
    if (dir) {
      moveGoal = null;
      dx = dir.x;
      dz = dir.z;
    } else if (moveGoal) {
      if (moveGoal.follow && !moveGoal.follow.dead) {
        moveGoal.x = moveGoal.follow.x;
        moveGoal.z = moveGoal.follow.z;
      }
      const gx = moveGoal.x - player.x;
      const gz = moveGoal.z - player.z;
      const gl = Math.hypot(gx, gz);
      const stopR = moveGoal.follow ? 2.0 : 0.28;
      if (gl <= stopR) {
        if (moveGoal.follow && !moveGoal.follow.dead) requestAction('attack');
        moveGoal = null;
      } else {
        dx = gx / gl;
        dz = gz / gl;
      }
    }
    const moving = Math.hypot(dx, dz) > 0.08;

    if (rollTimer > 0) {
      const p = T.MathUtils.clamp(1 - rollTimer / ROLL_DUR, 0, 1);
      // Explosive burst -> fast shoulder glide -> weighty foot-plant deceleration (~4.4m total)
      const rollSpeed = p < 0.14
        ? T.MathUtils.lerp(8.5, 12.2, p / 0.14)
        : p < 0.56
          ? T.MathUtils.lerp(12.2, 9.6, (p - 0.14) / 0.42)
          : T.MathUtils.lerp(9.6, 3.0, smoothstep(0.56, 1.0, p));
      moveActor(player, rollX * dt * rollSpeed, rollZ * dt * rollSpeed, false);

      const py = getHeight(player.x, player.z);
      const wet = wetFactor > 0.35;
      if (p > 0.18 && p < 0.62) {
        rollTrailAcc += dt;
        if (rollTrailAcc >= 0.075) {
          rollTrailAcc = 0;
          spawnDust(player.x, py + 0.06, player.z, -rollX, -rollZ, 2, 0.28, wet);
        }
      }
      if (!rollLanded && p >= 0.74) {
        rollLanded = true;
        spawnDust(player.x, py + 0.07, player.z, rollX, rollZ, 6, 0.32, wet);
        sfx.step(isOnStone(player.x, player.z));
        shake = Math.max(shake, 0.045);
      }

      rollTimer = Math.max(0, rollTimer - dt);
      if (rollTimer === 0) {
        rollRecover = ROLL_RECOVER_DUR;
        player.rig.body.rotation.x = angleDiff(player.rig.body.rotation.x, 0);
      }
    } else if (staggerTimer <= 0) {
      if (rollRecover > 0) rollRecover = Math.max(0, rollRecover - dt);
      const sprinting = keys.shift && moving && player.stamina > 1 && !atkState && healTimer <= 0 && !blocking;
      if (sprinting) {
        player.stamina = Math.max(0, player.stamina - dt * 19);
        staminaDelay = 0.45;
      }
      let speed = atkState ? 0.55 : healTimer > 0 ? 1.35 : blocking ? 1.95 : sprinting ? 6.0 : 3.75;
      moveActor(player, dx * dt * speed, dz * dt * speed, false);
      if (moving && !atkState) {
        player.stepAcc += dt * (sprinting ? 3.2 : blocking ? 1.4 : 2.2);
        if (player.stepAcc >= 1) {
          player.stepAcc = 0;
          sfx.step(isOnStone(player.x, player.z));
        }
      }
    }

    // Stamina & MP regeneration
    if (staminaDelay <= 0 && rollTimer <= 0 && !atkState && healTimer <= 0) {
      const regen = blocking ? 14 : 30;
      player.stamina = Math.min(maxStamina(), player.stamina + dt * regen);
    }
    player.mp = Math.min(maxMp(), player.mp + dt * 1.4);

    // Resolve active player attack
    if (atkState) {
      atkState.elapsed += dt;
      // Subtle forward lunge during strike window
      if (atkState.kind !== 'spell' && atkState.elapsed > atkState.hitAt * 0.4 && atkState.elapsed < atkState.hitAt + 0.08) {
        const lunge = atkState.kind === 'heavy' ? 3.4 : 1.7;
        moveActor(player, Math.sin(player.heading) * dt * lunge, Math.cos(player.heading) * dt * lunge, false);
      }
      if (!atkState.hitDone && atkState.elapsed >= atkState.hitAt) {
        atkState.hitDone = true;
        if (atkState.kind === 'spell') {
          fireSpellBolt();
        } else {
          const isHeavy = atkState.kind === 'heavy';
          const py = getHeight(player.x, player.z);
          sfx.swing(isHeavy, atkState.combo || 0);
          spawnSlash(player.x, py, player.z, player.heading, isHeavy ? 0xffcb6e : 0xf5e8c8, isHeavy, atkState.flip, isHeavy ? 0.14 : atkState.combo === 2 ? 0.45 : 0);
          for (const e of enemies) {
            if (e.dead) continue;
            if (dist2(player, e) <= atkState.range) {
              const ang = Math.atan2(e.x - player.x, e.z - player.z);
              if (Math.abs(angleDiff(ang, player.heading)) <= atkState.arc || dist2(player, e) < 0.9) {
                damageEnemy(e, atkState.dmg, { heavy: isHeavy, poiseDmg: atkState.poiseDmg });
              }
            }
          }
        }
      }
      if (atkState && atkState.elapsed >= atkState.dur) {
        atkState = null;
      }
    }

    // Heal flask completion
    if (healTimer > 0) {
      healTimer = Math.max(0, healTimer - dt);
      if (healTimer === 0) {
        player.potions = Math.max(0, player.potions - 1);
        const amount = Math.max(48, Math.round(maxHp() * 0.48));
        player.hp = Math.min(maxHp(), player.hp + amount);
        const py = getHeight(player.x, player.z);
        spawnRing(player.x, py + 0.1, player.z, 0xdcb86a, 0.25, 1.8, 0.45);
        spawnParticles(player.x, py + 0.8, player.z, 0xa8e89e, 14, 2.2, 0.22, -2.2, 0.65);
        spawnDamageText(player.x, py + 2.1, player.z, `+${amount}`, 'heal');
        sfx.heal();
      }
    }

    // Recover lost embers on walk-over
    if (lostEmbers && Math.hypot(player.x - lostEmbers.x, player.z - lostEmbers.z) < 1.15) {
      prog.embers += lostEmbers.amount;
      showBanner('餘燼已取回', `EMBERS RETRIEVED · +${lostEmbers.amount}`, false, 2000);
      sfx.relic();
      clearLostEmbers();
      persist();
    }

    // Lock-on validation & facing
    if (lockedEnemy && (lockedEnemy.dead || dist2(player, lockedEnemy) > 15.0)) {
      lockedEnemy = null;
    }
    if (lockedEnemy && rollTimer <= 0) {
      player.heading = Math.atan2(lockedEnemy.x - player.x, lockedEnemy.z - player.z);
    }

    animateActor(player, moving && rollTimer <= 0 && !atkState, dt, true);

    // Zone banner
    const zone = player.x < -4 && player.z > 3
      ? '霧雨村 · Mistfall'
      : Math.abs(player.x) < 3.8
        ? '渡鴉石橋 · Raven Crossing'
        : Math.hypot(player.x - WORLD.plaza.x, player.z - WORLD.plaza.z) < WORLD.plaza.r + 0.8
          ? '古石廣場 · Ash Plaza'
          : player.x > 6 && player.z > 6
            ? '守望烽火 · Last Beacon'
            : '沉寂河谷 · Silent Vale';
    showArea(zone);

    // Interact hint
    const inter = getNearestInteractable();
    ui.hint.textContent = inter ? inter.label : '';
    ui.hint.style.display = inter ? 'block' : 'none';
  } else {
    animateActor(player, false, dt, true);
    ui.hint.style.display = 'none';
  }

  updateEnemies(dt);

  // Update spell projectiles
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life -= dt;
    if (p.target && !p.target.dead) {
      const tx = p.target.x - p.x;
      const tz = p.target.z - p.z;
      const tl = Math.max(0.01, Math.hypot(tx, tz));
      p.vx = T.MathUtils.lerp(p.vx, (tx / tl) * 14.5, 1 - Math.exp(-dt * 5.5));
      p.vz = T.MathUtils.lerp(p.vz, (tz / tl) * 14.5, 1 - Math.exp(-dt * 5.5));
    }
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.o.position.set(p.x, getHeight(p.x, p.z) + 1.15, p.z);
    if (Math.random() < 0.65) spawnParticles(p.x, p.o.position.y, p.z, 0xb296ff, 1, 0.8, 0.16, 0, 0.25);

    let hit = p.life <= 0;
    if (!hit) {
      for (const e of enemies) {
        if (!e.dead && Math.hypot(e.x - p.x, e.z - p.z) < (e.kind === 'boss' ? 1.15 : 0.82)) {
          hit = true;
          break;
        }
      }
    }
    if (hit) {
      const by = getHeight(p.x, p.z);
      spawnRing(p.x, by + 0.15, p.z, 0xb092ff, 0.25, 2.9, 0.38);
      spawnParticles(p.x, by + 1.0, p.z, 0xc7b0ff, 16, 4.2, 0.24, 3.0, 0.45);
      sfx.spellBurst();
      for (const e of enemies) {
        if (!e.dead && Math.hypot(e.x - p.x, e.z - p.z) < 2.65) {
          damageEnemy(e, p.dmg, { magic: true, poiseDmg: 14 });
        }
      }
      scene.remove(p.o);
      p.o.material.dispose();
      p.halo.material.dispose();
      projectiles.splice(i, 1);
    }
  }

  // Update VFX rings & slashes
  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i];
    e.t -= dt;
    const p = 1 - Math.max(0, e.t / e.dur);
    if (e.kind === 'ring') {
      e.o.scale.setScalar(T.MathUtils.lerp(e.s0, e.s1, p));
      e.o.material.opacity = (1 - p) * (e.baseOp ?? 0.88);
    } else if (e.kind === 'slash') {
      e.o.rotation.y += e.spin * dt;
      e.o.material.opacity = (1 - p) * 0.88;
    }
    if (e.t <= 0) {
      scene.remove(e.o);
      e.o.material.dispose();
      effects.splice(i, 1);
    }
  }

  // Update particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.t -= dt;
    pt.vy -= pt.g * dt;
    pt.o.position.x += pt.vx * dt;
    pt.o.position.y += pt.vy * dt;
    pt.o.position.z += pt.vz * dt;
    if (pt.smoke) pt.o.scale.addScalar(dt * (pt.grow ?? 0.42));
    pt.o.material.opacity = Math.max(0, (pt.t / pt.dur) * (pt.baseOp ?? (pt.smoke ? 0.24 : 1)));
    if (pt.t <= 0) {
      scene.remove(pt.o);
      pt.o.material.dispose();
      particles.splice(i, 1);
    }
  }

  // Camera follow (dramatic low-angle courtyard orbit on title screen; telephoto isometric in play)
  const camLerp = 1 - Math.exp(-dt * 6);
  if (mode === 'title') {
    const desiredZoom = 0.88;
    camera.zoom += (desiredZoom - camera.zoom) * camLerp;
    camera.updateProjectionMatrix();
    // Offset target slightly east so hero & bonfire glow prominently beside the centered title card
    tmpLerp.set(WORLD.bonfire.x + 1.85, 1.45, WORLD.bonfire.z - 0.6);
    camTarget.lerp(tmpLerp, camLerp);
    const orbit = Math.PI * 0.44 + Math.sin(simTime * 0.14) * 0.10;
    camera.position.set(camTarget.x + Math.cos(orbit) * 14.5, camTarget.y + 4.5, camTarget.z + Math.sin(orbit) * 14.5);
  } else {
    const battleZoom = lockedEnemy ? Math.max(1.22, zoomGoal) : mode === 'bonfire' ? 1.58 : zoomGoal;
    camera.zoom += (battleZoom - camera.zoom) * camLerp;
    camera.updateProjectionMatrix();
    const mix = lockedEnemy && !lockedEnemy.dead ? 0.26 : 0;
    const tx = player.x + (lockedEnemy ? (lockedEnemy.x - player.x) * mix : 0);
    const tz = player.z + (lockedEnemy ? (lockedEnemy.z - player.z) * mix : 0);
    const rollDip = rollTimer > 0 ? Math.sin((1 - rollTimer / ROLL_DUR) * Math.PI) * 0.16 : 0;
    tmpLerp.set(tx, getHeight(player.x, player.z) * 0.72 + (camera.zoom - 0.9) * 0.26 - rollDip, tz);
    camTarget.lerp(tmpLerp, camLerp);
    const j = shake > 0 ? Math.sin(simTime * 95) * shake * 0.38 : 0;
    camera.position.set(camTarget.x + 19 + j, camTarget.y + 23 + j * 0.45, camTarget.z + 19 - j);
  }
  camera.lookAt(camTarget);
  camera.updateMatrixWorld();
  if (world.skyDome) world.skyDome.position.set(camera.position.x, 0, camera.position.z);

  // Texel-snap directional shadow frustum to eliminate shadow shimmer when panning
  const snap = 48 / sun.shadow.mapSize.x;
  const sunX = Math.round(camTarget.x / snap) * snap;
  const sunZ = Math.round(camTarget.z / snap) * snap;
  sun.target.position.set(sunX, 0, sunZ);
  sun.position.set(sunX - 15, 29, sunZ + 14);
  rimLight.target.position.copy(camTarget);
  rimLight.position.set(camTarget.x + 18, 16 + camTarget.y * 0.4, camTarget.z - 16);

  // Lock-on diamond marker
  if (lockedEnemy && !lockedEnemy.dead && mode === 'play') {
    const pt = projectToScreen(lockedEnemy.x, getHeight(lockedEnemy.x, lockedEnemy.z) + lockedEnemy.spec.barY * 0.65, lockedEnemy.z);
    ui.lockmark.style.display = pt.visible ? 'block' : 'none';
    if (pt.visible) {
      ui.lockmark.style.left = `${pt.x}px`;
      ui.lockmark.style.top = `${pt.y}px`;
    }
  } else {
    ui.lockmark.style.display = 'none';
  }

  const obj = syncQuest();
  if (mode === 'play') updateHud(false);
  drawMinimap(obj);
  renderFrame();
}

requestAnimationFrame(loop);
