// Upgraded sculpted 3D dark-fantasy world builder for Ashen Hollow:
// Half-timbered Tudor cottages, arched masonry bridge, coiled-sword bonfire,
// Gothic rune boss plaza, battlemented watchtower, ruined shrines, & organic instanced nature.
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';
import {
  makeRand,
  createSoftTexture,
  createPalette,
  createSurfaceTexture,
  createPlazaTexture,
  createWindowTexture,
  createEmberBedTexture,
  createFlameTexture
} from './textures.js?v=4';
import { buildHero, buildWolf, buildSentinel } from './characters.js?v=4';

export { createSoftTexture, createPalette, buildHero, buildWolf, buildSentinel };

export const WORLD = {
  bonfire: { x: -12.0, z: 9.6 },
  plaza: { x: 10.5, z: 0.0, r: 5.2 },
  tower: { x: 10.5, z: 13.0, half: 1.6, topY: 3.36 },
  stairs: { x: 10.5, halfW: 0.85, zStart: 7.8, zEnd: 11.4 },
  relics: [
    { id: 'nw_shrine', x: -11.0, z: -11.0, name: '北林古龕', embers: 25, flask: 1 },
    { id: 'ne_grove', x: 16.5, z: -10.5, name: '東嶺石環', embers: 35, flask: 1 }
  ]
};

// Shared sculpted procedural environment geometries
function makeFlagstoneGeo() {
  const s = new T.Shape();
  const pts = [
    [-0.44, -0.24], [-0.22, -0.44], [0.26, -0.40], [0.46, -0.14],
    [0.38, 0.28], [0.06, 0.44], [-0.36, 0.34], [-0.48, 0.06]
  ];
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  const g = new T.ExtrudeGeometry(s, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.065,
    bevelSegments: 2
  });
  g.rotateX(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

function makePineWhorlGeo() {
  // Organic 8-lobe drooping serrated spruce bough tier (replaces plain smooth cones!)
  const lobes = 8;
  const pos = [0, 0.96, 0]; // apex
  const idx = [];
  for (let i = 0; i < lobes * 2; i++) {
    const a = (i / (lobes * 2)) * Math.PI * 2;
    const isTip = i % 2 === 0;
    const r = isTip ? 1.02 + Math.sin(i * 2.1) * 0.12 : 0.48 + Math.cos(i * 1.7) * 0.06;
    const y = isTip ? -0.18 + Math.cos(i * 1.3) * 0.06 : 0.16;
    pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
  }
  const n = lobes * 2;
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    idx.push(0, 1 + next, 1 + i);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function makeRockGeo() {
  // Faceted angular mossy boulder (replaces bare Dodecahedron)
  const g = new T.IcosahedronGeometry(1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = 0.80 + 0.24 * Math.sin(x * 3.7 + y * 2.3) * Math.cos(z * 4.1 - x * 1.9);
    const flatTop = y > 0.35 ? 0.78 : 1.0;
    const flatBot = y < -0.25 ? 0.55 : 1.0;
    p.setXYZ(i, x * n, y * n * flatTop * flatBot, z * n);
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

function makeFernGeo() {
  // 5 arched crossed fern fronds in one tiny mesh
  const pos = [];
  const idx = [];
  const fronds = 5;
  for (let f = 0; f < fronds; f++) {
    const a = (f / fronds) * Math.PI * 2 + 0.3;
    const ca = Math.cos(a), sa = Math.sin(a);
    const px = -sa, pz = ca;
    const base = pos.length / 3;
    pos.push(
      px * 0.06, 0, pz * 0.06,
      -px * 0.06, 0, -pz * 0.06,
      ca * 0.48 + px * 0.16, 0.34, sa * 0.48 + pz * 0.16,
      ca * 0.48 - px * 0.16, 0.34, sa * 0.48 - pz * 0.16,
      ca * 0.96, 0.10, sa * 0.96
    );
    idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function makeFlameTeardropGeo() {
  const pts = [
    [0.01, 0.0], [0.16, 0.09], [0.22, 0.24], [0.17, 0.44], [0.09, 0.66], [0.005, 0.88]
  ];
  return new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), 10);
}

function makeBarrelGeo() {
  const pts = [
    [0.19, 0.0], [0.22, 0.09], [0.25, 0.26], [0.25, 0.38], [0.22, 0.55], [0.19, 0.64], [0.01, 0.64]
  ];
  return new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), 12);
}

function makeBrazierBowlGeo() {
  const pts = [
    [0.01, 0.0], [0.14, 0.02], [0.22, 0.09], [0.34, 0.22], [0.39, 0.30], [0.34, 0.31], [0.26, 0.18], [0.01, 0.14]
  ];
  return new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), 12);
}

function makeFlutedColumnGeo(broken = false) {
  const segs = 18;
  const g = new T.CylinderGeometry(0.35, 0.39, 1.0, segs, 6);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.atan2(z, x);
    const r = Math.hypot(x, z);
    if (r > 0.1 && y > -0.48 && y < 0.48) {
      const flute = 1 - Math.abs(Math.sin(a * 6)) * 0.075;
      p.setX(i, x * flute);
      p.setZ(i, z * flute);
    }
    if (broken && y > 0.32) {
      const chip = (Math.sin(a * 2.0 + 0.6) * 0.14 + Math.cos(a * 5.0) * 0.05) * ((y - 0.32) / 0.18);
      p.setY(i, y + chip);
    }
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

function makeBridgeArchGeo() {
  // True arched masonry span extruded along Z (width 2.92); arch apex at y = +0.10 below deck y = 0.44
  const s = new T.Shape();
  s.moveTo(-2.95, 0.38);
  s.lineTo(-2.95, -0.58);
  s.lineTo(-1.82, -0.58);
  s.quadraticCurveTo(0, 0.78, 1.82, -0.58);
  s.lineTo(2.95, -0.58);
  s.lineTo(2.95, 0.38);
  s.lineTo(2.45, 0.44);
  s.lineTo(-2.45, 0.44);
  s.closePath();
  const g = new T.ExtrudeGeometry(s, {
    depth: 2.92,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2
  });
  g.translate(0, 0, -1.46);
  g.computeVertexNormals();
  return g;
}

function makeGothicArchGeo() {
  const s = new T.Shape();
  s.moveTo(-1.35, 0);
  s.lineTo(-1.35, 1.75);
  s.quadraticCurveTo(-1.35, 2.75, 0, 3.35);
  s.quadraticCurveTo(1.35, 2.75, 1.35, 1.75);
  s.lineTo(1.35, 0);
  s.lineTo(0.82, 0);
  s.lineTo(0.82, 1.65);
  s.quadraticCurveTo(0.82, 2.35, 0, 2.82);
  s.quadraticCurveTo(-0.82, 2.35, -0.82, 1.65);
  s.lineTo(-0.82, 0);
  s.closePath();
  const g = new T.ExtrudeGeometry(s, {
    depth: 0.48,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2
  });
  g.translate(0, 0, -0.24);
  g.computeVertexNormals();
  return g;
}

function makeBannerGeo() {
  const cols = 4, rows = 8;
  const pos = [], idx = [];
  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    for (let i = 0; i <= cols; i++) {
      const u = i / cols;
      const w = 0.56 * (1 - v * 0.14);
      const swallow = v > 0.72 ? (1 - Math.abs(u - 0.5) * 2) * 0.36 * ((v - 0.72) / 0.28) : 0;
      pos.push((u - 0.5) * w, -v * 1.45 + swallow, 0);
      if (j < rows && i < cols) {
        const a = j * (cols + 1) + i;
        idx.push(a, a + cols + 1, a + 1, a + 1, a + cols + 1, a + cols + 2);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return { geo: g, base: pos, cols, rows };
}

export function buildWorld(scene, palette, softTex) {
  const { C, maxAniso, mat } = palette;
  const rnd = makeRand(821);
  const dr = makeRand(91283);

  // Shared high-detail procedural textures (generated once each)
  const earthTex = createSurfaceTexture('earth', maxAniso);
  earthTex.repeat.set(15, 18);
  const stoneTex = createSurfaceTexture('stone', maxAniso);
  const timberTex = createSurfaceTexture('timber', maxAniso);
  const slateTex = createSurfaceTexture('slate', maxAniso);
  const plasterTex = createSurfaceTexture('plaster', maxAniso);
  const plazaTex = createPlazaTexture(maxAniso);
  const windowTex = createWindowTexture();
  const emberBedTex = createEmberBedTexture();
  const flameTex = createFlameTexture();

  const grass = mat(0xc4bfa8, { map: earthTex, bumpMap: earthTex, bumpScale: 0.18 });
  const dirtBed = mat(0x9e957d, { map: earthTex, bumpMap: earthTex, bumpScale: 0.12 });
  const bankMat = mat(0x928a74, { map: earthTex, bumpMap: earthTex, bumpScale: 0.16 });
  const stone = mat(0xbcb9ae, { map: stoneTex, bumpMap: stoneTex, bumpScale: 0.16, roughness: 0.86 });
  const stoneLight = mat(0xd2cfc2, { map: stoneTex, bumpMap: stoneTex, bumpScale: 0.14, roughness: 0.84 });
  const stoneDark = mat(0x7c7d76, { map: stoneTex, bumpMap: stoneTex, bumpScale: 0.18, roughness: 0.90 });
  const plaster = mat(0xe2d8c3, { map: plasterTex, bumpMap: plasterTex, bumpScale: 0.10, roughness: 0.92 });
  const timber = mat(0xb59570, { map: timberTex, bumpMap: timberTex, bumpScale: 0.14 });
  const timberDark = mat(0x7c6045, { map: timberTex, bumpMap: timberTex, bumpScale: 0.16 });
  const roofMat = mat(0x9ea6ac, { map: slateTex, bumpMap: slateTex, bumpScale: 0.14, roughness: 0.84 });
  const barkMat = mat(0xffffff, { map: timberTex, bumpMap: timberTex, bumpScale: 0.20 });
  const deadBarkMat = mat(0x595249, { map: timberTex, bumpMap: timberTex, bumpScale: 0.22 });
  const darkRecess = mat(0x161a1e, { roughness: 1 });
  const winGlowMat = new T.MeshBasicMaterial({ map: windowTex });
  const emberBedMat = new T.MeshBasicMaterial({ map: emberBedTex });
  const clayMat = mat(0x7c4a38, { roughness: 0.88 });
  const rockInstMat = mat(0xffffff, { flatShading: true, roughness: 0.90 });

  // Shared geometries
  const cube = new T.BoxGeometry(1, 1, 1);
  const cyl = new T.CylinderGeometry(1, 1, 1, 10);
  const cyl12 = new T.CylinderGeometry(1, 1, 1, 12);
  const cyl16 = new T.CylinderGeometry(1, 1, 1, 16);
  const flagGeo = makeFlagstoneGeo();
  const pineWhorlGeo = makePineWhorlGeo();
  const rockGeo = makeRockGeo();
  const fernGeo = makeFernGeo();
  const flameGeo = makeFlameTeardropGeo();
  const barrelGeo = makeBarrelGeo();
  const brazierBowlGeo = makeBrazierBowlGeo();
  const colGeo = makeFlutedColumnGeo(false);
  const colBrokenGeo = makeFlutedColumnGeo(true);
  const bridgeArchGeo = makeBridgeArchGeo();
  const gothicArchGeo = makeGothicArchGeo();
  const trunkGeo = new T.CylinderGeometry(0.08, 0.24, 1.0, 9);

  const mesh = (g, m, x, y, z, sx = 1, sy = 1, sz = 1, shadow = true) => {
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    o.castShadow = shadow;
    o.receiveShadow = true;
    scene.add(o);
    return o;
  };
  const box = (m, x, y, z, a, b, c, shadow = true) => mesh(cube, m, x, y, z, a, b, c, shadow);

  const dummy = new T.Object3D();
  const instances = (geo, material, items, cast = false) => {
    if (!items.length) return null;
    const m = new T.InstancedMesh(geo, material, items.length);
    items.forEach((a, i) => {
      dummy.position.set(a.x, a.y, a.z);
      dummy.rotation.set(a.rx || 0, a.ry || 0, a.rz || 0);
      dummy.scale.set(a.sx, a.sy, a.sz);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      if (a.col) m.setColorAt(i, new T.Color(a.col));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.castShadow = cast;
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };

  // Terrain banks + sloped muddy river embankments (no harsh 90-degree vertical drop!)
  box(grass, -17.3, -0.52, 0, 29.6, 1, 72, false);
  box(grass, 17.3, -0.52, 0, 29.6, 1, 72, false);
  for (const side of [-1, 1]) {
    const bank = box(bankMat, side * 2.28, -0.26, 0, 1.05, 0.52, 72, false);
    bank.rotation.z = side * 0.42;
  }
  box(mat(0x1b282c), 0, -0.66, 0, 5.4, 0.14, 72, false);

  // Recessed warm packed-earth roadbeds (slightly narrower than flagstones so edges feel organic)
  box(dirtBed, -9.8, 0.002, 0, 13.8, 0.012, 1.95, false);
  box(dirtBed, 4.65, 0.002, 0, 3.4, 0.012, 1.95, false);
  box(dirtBed, -12.0, 0.002, 4.7, 1.65, 0.012, 9.2, false);
  box(dirtBed, 10.5, 0.002, 6.2, 1.75, 0.012, 3.4, false);
  // Courtyard packed-earth clearing around bonfire & well
  const yard = mesh(cyl16, dirtBed, -12.0, 0.003, 9.9, 3.35, 0.015, 3.9, false);
  yard.rotation.y = 0.2;

  // Upgraded animated Fresnel/caustic shader river water
  const waterClock = { value: 0 };
  const water = new T.MeshStandardMaterial({
    color: 0x335d68,
    metalness: 0.42,
    roughness: 0.20,
    transparent: true,
    opacity: 0.94
  });
  water.onBeforeCompile = s => {
    s.uniforms.uTime = waterClock;
    s.vertexShader = 'varying vec3 vWater;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWater=(modelMatrix*vec4(position,1.0)).xyz;');
    s.fragmentShader = 'uniform float uTime; varying vec3 vWater;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float w1 = sin(vWater.z * 7.5 + sin(vWater.x * 5.0 + uTime * 0.65) * 1.4 - uTime * 2.2);
        float w2 = sin(vWater.x * 13.5 - vWater.z * 14.5 + uTime * 1.85);
        float w3 = sin((vWater.x + vWater.z) * 21.0 - uTime * 2.9);
        float caustic = pow(max(0.0, (w1 * 0.5 + 0.5) * (w2 * 0.5 + 0.5)), 3.2);
        float sparkle = pow(max(0.0, w1 * w2 * w3), 5.0);
        float shore = smoothstep(1.55, 2.22, abs(vWater.x));
        float foam = shore * smoothstep(-0.15, 0.65, sin(vWater.z * 12.0 - uTime * 2.6 + abs(vWater.x) * 8.0));
        float bridgeShade = 1.0 - 0.52 * smoothstep(2.0, 0.9, abs(vWater.z)) * smoothstep(2.4, 1.2, abs(vWater.x));
        diffuseColor.rgb = mix(diffuseColor.rgb * 0.72, diffuseColor.rgb * 1.15, shore);
        diffuseColor.rgb += vec3(0.24, 0.38, 0.42) * caustic * 0.38;
        diffuseColor.rgb += vec3(0.75, 0.86, 0.88) * sparkle * 0.55;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.80, 0.79), foam * 0.48);
        diffuseColor.rgb *= bridgeShade;`
      );
  };
  box(water, 0, -0.32, 0, 4.9, 0.1, 72, false);

  const ripples = [];
  const rippleMat = new T.MeshBasicMaterial({ color: 0xaad0d4, transparent: true, opacity: 0.11, depthWrite: false });
  for (let i = 0; i < 48; i++) {
    ripples.push(mesh(cube, rippleMat, (rnd() - 0.5) * 3.8, -0.26, (rnd() - 0.5) * 68, 0.12 + rnd() * 0.65, 0.008, 0.025 + rnd() * 0.04, false));
  }

  const obstacles = [];
  const flames = [];
  const smokeEmitters = [];
  const emberEmitters = [];
  const banners = [];
  const winGlowMatSprite = new T.SpriteMaterial({
    map: softTex,
    color: 0xffb75e,
    transparent: true,
    opacity: 0.36,
    blending: T.AdditiveBlending,
    depthWrite: false
  });

  // Luminous additive gradient multi-layer teardrop flames
  const flameOuterMat = new T.MeshBasicMaterial({ map: flameTex, color: 0xff8a3d, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
  const flameMidMat = new T.MeshBasicMaterial({ map: flameTex, color: 0xffd066, transparent: true, opacity: 0.92, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
  const flameCoreMat = new T.MeshBasicMaterial({ map: flameTex, color: 0xfff8d6, transparent: true, opacity: 0.98, blending: T.AdditiveBlending, depthWrite: false });

  function addFlameCluster(x, y, z, scale = 1, lit = true, withLight = true, lightRange = 11) {
    const group = new T.Group();
    group.position.set(x, y, z);
    const f = new T.Mesh(flameGeo, flameOuterMat);
    f.scale.set(1.12, 1.15, 1.12);
    const mid = new T.Mesh(flameGeo, flameMidMat);
    mid.scale.set(0.78, 0.88, 0.78);
    mid.position.set(0.03, 0.02, -0.02);
    mid.rotation.z = -0.14;
    const core = new T.Mesh(flameGeo, flameCoreMat);
    core.scale.set(0.42, 0.58, 0.42);
    const tongue = new T.Mesh(flameGeo, flameOuterMat);
    tongue.scale.set(0.58, 0.82, 0.58);
    tongue.position.set(-0.07, 0.04, 0.05);
    tongue.rotation.set(0.18, 0.5, 0.28);
    group.add(f, mid, core, tongue);
    group.scale.setScalar(scale);
    scene.add(group);

    let l = null;
    if (withLight) {
      l = new T.PointLight(0xff9f40, lit ? 16 * scale : 0, lightRange * scale, 2);
      l.position.set(x, y + 0.65 * scale, z);
      scene.add(l);
    }
    const glow = new T.Sprite(new T.SpriteMaterial({
      map: softTex,
      color: 0xffa042,
      transparent: true,
      opacity: 0.26,
      blending: T.AdditiveBlending,
      depthWrite: false
    }));
    glow.position.set(x, y + 0.36 * scale, z);
    glow.scale.setScalar(3.9 * scale);
    scene.add(glow);

    group.visible = glow.visible = lit;
    const obj = { f: group, core, mid, tongue, l, glow, lit, scale, baseY: y };
    flames.push(obj);
    return obj;
  }

  function addBrazier(x, y, z, lit = true, withPost = true, scale = 1, withLight = true) {
    if (withPost) {
      // Stepped stone pedestal + wrought-iron fluted shaft + tripod brackets
      mesh(cyl, stoneDark, x, y - 1.24, z, 0.24, 0.28, 0.24);
      mesh(cyl, C.iron, x, y - 0.60, z, 0.068, 1.12, 0.068);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const strut = box(C.iron, x + Math.cos(a) * 0.14, y - 0.12, z + Math.sin(a) * 0.14, 0.032, 0.30, 0.032);
        strut.rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55);
      }
    }
    mesh(brazierBowlGeo, C.iron, x, y - 0.04, z, scale, scale, scale);
    const bed = mesh(cyl12, emberBedMat, x, y + 0.18 * scale, z, 0.28 * scale, 0.03, 0.28 * scale, false);
    const obj = addFlameCluster(x, y + 0.17 * scale, z, scale * 0.92, lit, withLight);
    obj.bed = bed;
    bed.visible = lit;
    if (lit && scale >= 0.85) emberEmitters.push({ x, y: y + 0.28 * scale, z, ref: obj, rate: scale * 2.2 });
    return obj;
  }

  function addGothicLantern(x, y, z, withLight = false) {
    // Ornate wrought-iron standing lantern for bridge piers & gateposts
    const g = new T.Group();
    g.position.set(x, y, z);
    const addP = (geo, m, px, py, pz, sx, sy, sz) => {
      const o = new T.Mesh(geo, m);
      o.position.set(px, py, pz);
      o.scale.set(sx, sy, sz);
      o.castShadow = true;
      g.add(o);
    };
    addP(cyl, C.iron, 0, 0.06, 0, 0.14, 0.12, 0.14);
    addP(cyl, C.iron, 0, 0.48, 0, 0.042, 0.78, 0.042);
    addP(cube, C.iron, 0, 0.88, 0, 0.26, 0.05, 0.26);
    addP(cube, C.lanternGlass, 0, 1.07, 0, 0.19, 0.30, 0.19);
    for (const sx of [-0.10, 0.10]) for (const sz of [-0.10, 0.10]) {
      addP(cube, C.iron, sx, 1.07, sz, 0.024, 0.33, 0.024);
    }
    const roofCap = new T.Mesh(new T.ConeGeometry(0.22, 0.22, 4), C.iron);
    roofCap.position.y = 1.33;
    roofCap.rotation.y = Math.PI / 4;
    roofCap.castShadow = true;
    g.add(roofCap);
    addP(new T.OctahedronGeometry(0.045, 0), C.brass, 0, 1.48, 0, 1, 1.2, 1);
    scene.add(g);

    const glow = new T.Sprite(winGlowMatSprite);
    glow.position.set(x, y + 1.08, z);
    glow.scale.setScalar(2.4);
    scene.add(glow);
    if (withLight) {
      const l = new T.PointLight(0xffb45c, 11, 9.5, 2);
      l.position.set(x, y + 1.15, z);
      scene.add(l);
    }
  }

  // Iconic Coiled-Sword Bonfire at Village Courtyard (-12, 9.6)
  {
    const { x, z } = WORLD.bonfire;
    // Layered conical ash mound
    mesh(cyl16, mat(0x3a3632), x, 0.08, z, 1.18, 0.16, 1.18, false);
    mesh(new T.ConeGeometry(0.76, 0.42, 12), mat(0x4b4640), x, 0.22, z, 1, 1, 1, true);
    // Glowing cracked ember bed ring
    mesh(cyl16, emberBedMat, x, 0.18, z, 0.68, 0.05, 0.68, false);
    // Ring of angular weathered stones + small pale bone/skull details
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const r = mesh(rockGeo, stoneDark, x + Math.cos(a) * 0.86, 0.14, z + Math.sin(a) * 0.86, 0.22, 0.15, 0.20);
      r.rotation.set(rnd() * 0.4, a, rnd() * 0.3);
    }
    const boneMat = mat(0xc7bca5, { roughness: 0.85 });
    for (let i = 0; i < 5; i++) {
      const a = i * 1.25 + 0.4;
      const bone = box(boneMat, x + Math.cos(a) * 0.42, 0.24, z + Math.sin(a) * 0.42, 0.34, 0.045, 0.045);
      bone.rotation.set(0.3, a + 0.6, 0.35);
      if (i % 2 === 0) {
        mesh(new T.SphereGeometry(0.085, 8, 7), boneMat, x + Math.cos(a + 0.3) * 0.56, 0.22, z + Math.sin(a + 0.3) * 0.56, 1.0, 0.88, 1.12);
      }
    }
    // Charred logs
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI;
      const log = mesh(cyl, mat(0x231a15), x, 0.20, z, 0.068, 1.05, 0.068);
      log.rotation.set(Math.PI / 2 - 0.32, a, 0.25);
    }
    // True helical twisted Coiled Sword (TubeGeometry!)
    const sw = new T.Group();
    sw.position.set(x, 0.24, z);
    sw.rotation.set(0.14, 0.42, -0.10);
    const helixPts = [];
    for (let i = 0; i <= 36; i++) {
      const t = i / 36;
      const a = t * Math.PI * 7.0;
      const rad = (1 - t * 0.72) * 0.055;
      helixPts.push(new T.Vector3(Math.cos(a) * rad, t * 1.24, Math.sin(a) * rad));
    }
    const coilGeo = new T.TubeGeometry(new T.CatmullRomCurve3(helixPts), 40, 0.024, 6, false);
    const coil = new T.Mesh(coilGeo, C.rustEdge);
    coil.castShadow = true;
    sw.add(coil);
    const coreBlade = new T.Mesh(new T.CylinderGeometry(0.015, 0.036, 1.28, 6), C.iron);
    coreBlade.position.y = 0.64;
    sw.add(coreBlade);
    // Swept ornate S-curve crossguard + spiral grip + ringed pommel
    const guardCurve = new T.CatmullRomCurve3([
      new T.Vector3(-0.34, 1.32, 0.04),
      new T.Vector3(-0.16, 1.20, -0.02),
      new T.Vector3(0, 1.22, 0),
      new T.Vector3(0.16, 1.20, 0.02),
      new T.Vector3(0.34, 1.32, -0.04)
    ]);
    sw.add(new T.Mesh(new T.TubeGeometry(guardCurve, 18, 0.028, 6, false), C.brass));
    const grip = new T.Mesh(new T.CylinderGeometry(0.028, 0.024, 0.34, 8), C.leatherDark);
    grip.position.y = 1.40;
    sw.add(grip);
    const pommel = new T.Mesh(new T.TorusGeometry(0.068, 0.018, 7, 14), C.brass);
    pommel.position.y = 1.62;
    sw.add(pommel);
    scene.add(sw);

    const bf = addFlameCluster(x, 0.24, z, 1.22, true, true, 12.5);
    emberEmitters.push({ x, y: 0.42, z, ref: bf, rate: 5.5 });
    obstacles.push({ x, z, r: 0.68 });
  }

  // Stone Village Well with timber A-frame roof (-12, 13.0)
  {
    const wx = -12.0, wz = 13.0;
    mesh(cyl12, stoneDark, wx, 0.08, wz, 0.86, 0.16, 0.86, false);
    mesh(cyl12, stone, wx, 0.46, wz, 0.66, 0.62, 0.66);
    mesh(new T.TorusGeometry(0.62, 0.095, 8, 14), stoneLight, wx, 0.78, wz, 1, 1, 1).rotation.x = Math.PI / 2;
    mesh(cyl12, mat(0x1b343d), wx, 0.66, wz, 0.54, 0.06, 0.54, false);
    for (const s of [-1, 1]) {
      box(timberDark, wx + s * 0.58, 1.38, wz, 0.11, 1.22, 0.11);
      const rPlane = box(roofMat, wx, 2.08, wz + s * 0.34, 1.56, 0.08, 0.86);
      rPlane.rotation.x = s * 0.64;
    }
    box(timberDark, wx, 2.34, wz, 1.62, 0.10, 0.10);
    // Wooden windlass axle & hanging bucket
    mesh(cyl, timber, wx, 1.52, wz, 0.045, 1.18, 0.045).rotation.z = Math.PI / 2;
    mesh(cyl, mat(0x9a8c6c), wx, 1.22, wz, 0.012, 0.58, 0.012, false);
    mesh(barrelGeo, timber, wx, 0.82, wz, 0.62, 0.42, 0.62);
    obstacles.push({ x: wx, z: wz, r: 0.74 });
  }

  // Helper props: barrel, firewood pile, wooden signpost
  const addBarrel = (x, z, scale = 1) => {
    mesh(barrelGeo, timber, x, 0, z, scale, scale, scale);
    for (const hy of [0.14, 0.48]) {
      const hoop = mesh(new T.TorusGeometry(0.24 * scale, 0.015 * scale, 6, 12), C.iron, x, hy * scale, z, 1, 1, 1, false);
      hoop.rotation.x = Math.PI / 2;
    }
  };
  const addFirewood = (x, z, rot = 0) => {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    for (let row = 0; row < 3; row++) {
      const cnt = 4 - row;
      for (let i = 0; i < cnt; i++) {
        const l = new T.Mesh(cyl, timberDark);
        l.scale.set(0.065, 0.62, 0.065);
        l.rotation.x = Math.PI / 2;
        l.position.set((i - (cnt - 1) / 2) * 0.135, 0.065 + row * 0.11, 0);
        l.castShadow = true;
        g.add(l);
      }
    }
    scene.add(g);
  };
  // Wooden signpost at village-lane / main-road T-junction
  {
    const sx = -10.35, sz = 1.65;
    box(timberDark, sx, 1.05, sz, 0.11, 2.1, 0.11);
    const arrow = new T.Shape();
    arrow.moveTo(0, -0.14); arrow.lineTo(0.88, -0.14); arrow.lineTo(1.08, 0); arrow.lineTo(0.88, 0.14); arrow.lineTo(0, 0.14); arrow.closePath();
    const aGeo = new T.ExtrudeGeometry(arrow, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 1 });
    const sign1 = new T.Mesh(aGeo, timber);
    sign1.position.set(sx - 0.05, 1.72, sz - 0.025);
    sign1.rotation.y = 0.08;
    sign1.castShadow = true;
    scene.add(sign1);
    const sign2 = new T.Mesh(aGeo, timber);
    sign2.position.set(sx + 0.05, 1.38, sz - 0.025);
    sign2.rotation.y = -Math.PI / 2 + 0.15;
    sign2.castShadow = true;
    scene.add(sign2);
    obstacles.push({ x: sx, z: sz, r: 0.24 });
  }

  // Sculpted Half-Timbered Tudor Village Cottages (overhanging eaves, shutters, quoins, dormer, chimney smoke!)
  const houses = [
    [-8.4, 7.2, 3.1, 2.5],
    [-15.6, 7.2, 3.7, 2.9],
    [-8.4, 13.5, 3.5, 3.2],
    [-15.6, 13.9, 3.0, 2.9]
  ];
  const slates = [];
  const timberBits = [];

  for (let hi = 0; hi < houses.length; hi++) {
    const [x, z, w, d] = houses[hi];
    // Stepped stone plinth foundation + alternating corner quoins
    box(stoneDark, x, 0.18, z, w + 0.34, 0.36, d + 0.34);
    box(stone, x, 0.50, z, w + 0.18, 0.34, d + 0.18);
    // Warm weathered wattle-and-daub plaster main body
    box(plaster, x, 1.46, z, w, 1.62, d);

    // Corner timber posts + alternating stone quoins at base
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        timberBits.push({ x: x + sx * (w / 2 + 0.02), y: 1.46, z: z + sz * (d / 2 + 0.02), sx: 0.15, sy: 1.66, sz: 0.15, col: '#7e6145' });
        box(stoneLight, x + sx * (w / 2 + 0.06), 0.38, z + sz * (d / 2 + 0.06), 0.24, 0.36, 0.24);
      }
      // Side wall horizontal beams & X-brace timbering (facing courtyard & road!)
      timberBits.push({ x: x + sx * (w / 2 + 0.04), y: 0.72, z, sx: 0.09, sy: 0.11, sz: d + 0.08, col: '#7e6145' });
      timberBits.push({ x: x + sx * (w / 2 + 0.04), y: 1.50, z, sx: 0.09, sy: 0.10, sz: d + 0.08, col: '#7e6145' });
      timberBits.push({ x: x + sx * (w / 2 + 0.04), y: 2.24, z, sx: 0.11, sy: 0.12, sz: d + 0.10, col: '#7e6145' });
      timberBits.push({ x: x + sx * (w / 2 + 0.04), y: 1.46, z, sx: 0.09, sy: 1.58, sz: 0.11, col: '#7e6145' });
      for (const sz of [-1, 1]) {
        timberBits.push({ x: x + sx * (w / 2 + 0.04), y: 1.12, z: z + sz * (d * 0.24), sx: 0.07, sy: 0.96, sz: 0.08, rx: sz * 0.62, col: '#7e6145' });
      }
    }
    // Front & back horizontal beams & middle studs
    for (const sz of [-1, 1]) {
      timberBits.push({ x, y: 0.72, z: z + sz * (d / 2 + 0.04), sx: w + 0.08, sy: 0.11, sz: 0.09, col: '#7e6145' });
      timberBits.push({ x, y: 1.50, z: z + sz * (d / 2 + 0.04), sx: w + 0.08, sy: 0.10, sz: 0.09, col: '#7e6145' });
      timberBits.push({ x, y: 2.24, z: z + sz * (d / 2 + 0.04), sx: w + 0.10, sy: 0.12, sz: 0.11, col: '#7e6145' });
      for (const sx of [-0.22, 0.22]) {
        timberBits.push({ x: x + sx * w, y: 1.46, z: z + sz * (d / 2 + 0.04), sx: 0.10, sy: 1.56, sz: 0.09, col: '#7e6145' });
      }
    }

    // Plaster gable triangles + carved wooden bargeboards
    const ridgeH = w * 0.36;
    const gableShape = new T.Shape();
    gableShape.moveTo(-w * 0.5, 0);
    gableShape.lineTo(w * 0.5, 0);
    gableShape.lineTo(0, ridgeH);
    gableShape.closePath();
    const gableGeo = new T.ExtrudeGeometry(gableShape, { depth: 0.08, bevelEnabled: false });
    const pitch = Math.atan2(ridgeH, w * 0.5);
    const slopeLen = Math.hypot(w * 0.5, ridgeH) + 0.52;
    const roofMidY = 2.26 + ridgeH * 0.5 + 0.02;

    for (const sz of [-1, 1]) {
      const g = new T.Mesh(gableGeo, plaster);
      g.position.set(x, 2.26, z + sz * (d / 2) - 0.04);
      g.castShadow = true;
      g.receiveShadow = true;
      scene.add(g);
      // Gable vertical king-post
      timberBits.push({ x, y: 2.26 + ridgeH * 0.45, z: z + sz * (d / 2 + 0.04), sx: 0.11, sy: ridgeH * 0.9, sz: 0.09, col: '#7e6145' });
      // Overhanging bargeboards
      for (const sx of [-1, 1]) {
        const bb = box(timberDark, x + sx * (w * 0.28), roofMidY - 0.04, z + sz * (d / 2 + 0.34), slopeLen + 0.06, 0.14, 0.08);
        bb.rotation.z = -sx * pitch;
      }
    }

    // Deep overhanging pitched roof slabs + raised ridge cap + exposed rafter tails
    const roofD = d + 0.78;
    for (const sx of [-1, 1]) {
      const rSlab = box(roofMat, x + sx * (w * 0.28), roofMidY, z, slopeLen, 0.11, roofD);
      rSlab.rotation.z = -sx * pitch;
      // Instanced overlapping weathered slate shingles
      const rows = Math.ceil(slopeLen / 0.28);
      const cols = Math.ceil(roofD / 0.30);
      for (let j = 0; j < rows; j++) {
        const frac = (j + 0.5) / rows - 0.5;
        const distAlong = frac * slopeLen;
        for (let k = 0; k < cols; k++) {
          const isMoss = dr() < 0.09;
          slates.push({
            x: x + sx * (w * 0.28) + sx * distAlong * Math.cos(pitch),
            y: roofMidY - distAlong * Math.sin(pitch) + 0.078,
            z: z - roofD / 2 + (k + 0.5) * (roofD / cols) + (j % 2) * 0.07,
            sx: 0.29,
            sy: 0.036,
            sz: 0.27,
            rz: -sx * (pitch + 0.05),
            col: isMoss ? '#49563a' : ['#4b545c', '#3c444c', '#5e6870', '#343c43'][Math.floor(dr() * 4)]
          });
        }
      }
      // Exposed rafter tails along eaves
      for (let rz = z - d / 2; rz <= z + d / 2; rz += 0.58) {
        timberBits.push({ x: x + sx * (w * 0.5 + 0.28), y: 2.18, z: rz, sx: 0.28, sy: 0.075, sz: 0.075, rz: -sx * pitch, col: '#402e1f' });
      }
    }
    // Raised slate ridge beam cap
    box(stoneDark, x, 2.26 + ridgeH + 0.16, z, 0.20, 0.16, roofD + 0.06);

    // Optional roof dormer facing camera (+X) on the 2 larger houses
    if (w >= 3.4) {
      box(plaster, x + w * 0.31, roofMidY + 0.24, z, 0.72, 0.58, 0.76);
      for (const sz of [-1, 1]) {
        const drf = box(roofMat, x + w * 0.34, roofMidY + 0.60, z + sz * 0.25, 0.88, 0.07, 0.60);
        drf.rotation.x = sz * 0.58;
      }
      box(timberDark, x + w * 0.31 + 0.36, roofMidY + 0.24, z, 0.05, 0.44, 0.46, false);
      box(winGlowMat, x + w * 0.31 + 0.39, roofMidY + 0.24, z, 0.025, 0.36, 0.38, false);
    }

    // Recessed timber front door (+Z) with stone doorstep, iron hinges & mini canopy awning
    const fz = z + d / 2;
    box(stoneLight, x, 0.11, fz + 0.28, 1.05, 0.22, 0.48);
    box(timberDark, x, 0.88, fz + 0.03, 0.80, 1.48, 0.09);
    box(timber, x, 0.86, fz + 0.055, 0.62, 1.38, 0.07);
    box(C.iron, x - 0.14, 1.18, fz + 0.10, 0.32, 0.04, 0.02, false);
    box(C.iron, x - 0.14, 0.56, fz + 0.10, 0.32, 0.04, 0.02, false);
    mesh(new T.TorusGeometry(0.04, 0.01, 5, 10), C.brass, x + 0.20, 0.86, fz + 0.10, 1, 1, 1, false);
    const awning = box(roofMat, x, 1.72, fz + 0.26, 1.06, 0.07, 0.48);
    awning.rotation.x = 0.42;

    // Leaded-glass mullioned glowing windows + hinged shutters + warm glow sprite
    const addWindow = (wx, wy, wz, rotY) => {
      const wg = new T.Group();
      wg.position.set(wx, wy, wz);
      wg.rotation.y = rotY;
      const wp = (m, px, py, pz, sx, sy, sz, sh = false) => {
        const o = new T.Mesh(cube, m);
        o.position.set(px, py, pz);
        o.scale.set(sx, sy, sz);
        o.castShadow = sh;
        wg.add(o);
      };
      wp(timberDark, 0, 0, 0.02, 0.56, 0.66, 0.06, true); // frame
      wp(stoneLight, 0, -0.35, 0.07, 0.64, 0.08, 0.14, true); // sill
      wp(timberDark, 0, 0.35, 0.06, 0.64, 0.08, 0.12, true); // lintel
      wp(winGlowMat, 0, 0, 0.048, 0.42, 0.52, 0.02); // warm leaded gradient glass
      wp(timberDark, 0, 0, 0.062, 0.045, 0.54, 0.02); // vertical mullion
      wp(timberDark, 0, 0, 0.062, 0.44, 0.045, 0.02); // horizontal mullion
      // Slightly ajar hinged wooden shutters
      for (const s of [-1, 1]) {
        const sh = new T.Mesh(cube, timber);
        sh.scale.set(0.20, 0.58, 0.035);
        sh.position.set(s * 0.37, 0, 0.07);
        sh.rotation.y = -s * 0.28;
        sh.castShadow = true;
        wg.add(sh);
      }
      scene.add(wg);
      const sp = new T.Sprite(winGlowMatSprite);
      sp.position.set(wx + Math.sin(rotY) * 0.22, wy, wz + Math.cos(rotY) * 0.22);
      sp.scale.setScalar(1.9);
      scene.add(sp);
    };
    addWindow(x - w * 0.34, 1.48, fz, 0);
    addWindow(x + w * 0.34, 1.48, fz, 0);
    // Extra window on the courtyard-facing / camera-facing side (+X or -X)
    const sideDir = x < -12 ? 1 : -1;
    addWindow(x + sideDir * (w / 2), 1.48, z, sideDir * (Math.PI / 2));

    // Stepped stone chimney with corbeled crown & terracotta pot + smoke emitter
    const chX = x + (hi % 2 ? -w * 0.28 : w * 0.28);
    const chZ = z - d * 0.16;
    const chTop = 2.26 + ridgeH + 0.62;
    box(stoneDark, chX, chTop - 0.55, chZ, 0.46, 1.15, 0.46);
    box(stoneLight, chX, chTop + 0.04, chZ, 0.58, 0.14, 0.58);
    mesh(cyl, clayMat, chX, chTop + 0.22, chZ, 0.13, 0.28, 0.13);
    smokeEmitters.push({ x: chX, y: chTop + 0.38, z: chZ, phase: hi * 1.7 });

    // Snug storytelling props beside cottages
    addBarrel(x + w * 0.5 + 0.28, z - d * 0.22, 0.95);
    if (hi % 2 === 0) addBarrel(x + w * 0.5 + 0.54, z + 0.18, 0.80);
    addFirewood(x - w * 0.5 - 0.34, z + d * 0.2, Math.PI / 2);

    obstacles.push({ x, z, r: Math.max(w, d) * 0.51 });
  }

  // Village fence with OPEN GATE at x = -12 + ornate Gothic gate lanterns
  const fenceBits = [];
  for (let x = -17.2; x <= -6.2; x += 0.58) {
    if (Math.abs(x + 12.0) < 1.25) continue;
    fenceBits.push({ x, y: 0.58, z: 4.1, sx: 0.13, sy: 1.18, sz: 0.13, ry: (dr() - 0.5) * 0.12, col: '#8c6f52' });
    if (Math.abs(x + 0.3 + 12.0) >= 1.25 && x < -6.6) {
      fenceBits.push({ x: x + 0.29, y: 0.78, z: 4.1, sx: 0.62, sy: 0.085, sz: 0.075, col: '#9c7e5e' });
      fenceBits.push({ x: x + 0.29, y: 0.38, z: 4.1, sx: 0.62, sy: 0.085, sz: 0.075, col: '#9c7e5e' });
    }
  }
  for (const gx of [-13.38, -10.62]) {
    box(stoneDark, gx, 0.62, 4.1, 0.52, 1.24, 0.52);
    box(stoneLight, gx, 1.28, 4.1, 0.62, 0.14, 0.62);
    addGothicLantern(gx, 1.35, 4.1, gx < -12);
  }

  // True Arched Masonry Stone Bridge (渡鴉石橋) with voussoir rings, cutwater piers & 4 Gothic lanterns!
  {
    const span = new T.Mesh(bridgeArchGeo, stone);
    span.castShadow = true;
    span.receiveShadow = true;
    scene.add(span);
    // Radial keystone voussoir blocks along the quadratic arch curve
    for (const sz of [-1.49, 1.49]) {
      for (let i = 1; i <= 7; i++) {
        const t = i / 8;
        const u = 1 - t;
        const vx = u * u * -1.82 + 2 * u * t * 0 + t * t * 1.82;
        const vy = u * u * -0.58 + 2 * u * t * 0.78 + t * t * -0.58;
        const txv = 2 * u * 1.82 + 2 * t * 1.82;
        const tyv = 2 * u * 1.36 + 2 * t * -1.36;
        const vBlock = box(stoneLight, vx, vy + 0.09, sz, i === 4 ? 0.34 : 0.28, i === 4 ? 0.24 : 0.19, 0.09);
        vBlock.rotation.z = Math.atan2(tyv, txv);
      }
    }
    // Approach ramps & triangular cutwater piers
    for (const side of [-1, 1]) {
      const ramp = box(stone, side * 3.06, 0.11, 0, 0.76, 0.22, 2.86);
      ramp.rotation.z = -side * 0.34;
      for (const sz of [-1.52, 1.52]) {
        const pier = box(stoneDark, side * 2.08, -0.18, sz, 0.62, 0.92, 0.62);
        pier.rotation.y = Math.PI / 4;
      }
    }
    // Beveled stone parapet walls, baluster pillars & 4 corner lantern piers
    for (const sz of [-1.44, 1.44]) {
      box(stoneDark, 0, 0.50, sz, 5.4, 0.16, 0.30);
      box(stoneLight, 0, 0.88, sz, 5.5, 0.11, 0.36);
      for (let bx = -2.25; bx <= 2.25; bx += 0.50) {
        mesh(cyl, stone, bx, 0.69, sz, 0.085, 0.28, 0.085);
      }
      for (const px of [-2.85, 2.85]) {
        box(stoneDark, px, 0.68, sz, 0.52, 0.98, 0.50);
        box(stoneLight, px, 1.21, sz, 0.62, 0.12, 0.60);
        addGothicLantern(px, 1.27, sz, (px < 0 && sz < 0) || (px > 0 && sz > 0));
      }
    }
  }

  // Eastern Boss Plaza (古石廣場 at 10.5, 0, r = 5.2) with engraved rune mosaic & fluted ruined columns
  {
    const { x: px, z: pz, r: pr } = WORLD.plaza;
    const plazaMat = mat(0xc8c3b4, { map: plazaTex, bumpMap: plazaTex, bumpScale: 0.14, roughness: 0.84 });
    mesh(cyl16, stoneDark, px, 0.01, pz, pr + 0.55, 0.03, pr + 0.55, false); // outer bevel step
    const disc = new T.Mesh(new T.CylinderGeometry(pr + 0.2, pr + 0.28, 0.04, 32), [stoneDark, plazaMat, stoneDark]);
    disc.position.set(px, 0.025, pz);
    disc.receiveShadow = true;
    scene.add(disc);

    // Low perimeter curb segments (leaving wide West and South entrances)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const cx = px + Math.cos(a) * (pr - 0.15);
      const cz = pz + Math.sin(a) * (pr - 0.15);
      if (Math.abs(cz) < 1.9 && cx < px) continue;
      if (Math.abs(cx - px) < 1.9 && cz > pz) continue;
      const isTall = i === 1 || i === 3 || i === 5 || i === 7;
      const h = isTall ? 2.65 : 1.45 + (i % 2) * 0.65;
      // Molded square plinth + torus base + fluted column shaft
      box(stoneDark, cx, 0.20, cz, 1.04, 0.34, 1.04);
      const baseTorus = mesh(new T.TorusGeometry(0.39, 0.08, 7, 14), stoneLight, cx, 0.42, cz, 1, 1, 1);
      baseTorus.rotation.x = Math.PI / 2;
      const shaft = mesh(isTall ? colGeo : colBrokenGeo, stone, cx, 0.42 + h / 2, cz, 1, h, 1);
      shaft.rotation.y = a;
      if (isTall) {
        // Stepped carved capital + wrought-iron fire brazier
        box(stoneLight, cx, 0.42 + h + 0.12, cz, 0.96, 0.22, 0.96);
        box(stoneDark, cx, 0.42 + h + 0.26, cz, 0.78, 0.10, 0.78);
        addBrazier(cx, 0.42 + h + 0.34, cz, true, false, 0.92, i === 1 || i === 5);
      }
      obstacles.push({ x: cx, z: cz, r: 0.58 });
    }
    // Fallen broken column drums outside plaza rim
    for (const [fx, fz, ry] of [[15.3, -4.6, 0.7], [16.1, 3.6, -0.5]]) {
      const drum = mesh(colBrokenGeo, stone, fx, 0.36, fz, 0.95, 1.35, 0.95);
      drum.rotation.set(Math.PI / 2, ry, 0.3);
      obstacles.push({ x: fx, z: fz, r: 0.62 });
    }
    // Two weathered tattered heraldic banners flanking West plaza entrance
    const bMat = C.redCloth;
    for (const bz of [-2.15, 2.15]) {
      mesh(cyl, C.iron, 6.0, 1.65, bz, 0.055, 3.3, 0.055);
      box(C.iron, 6.0, 3.05, bz, 0.06, 0.06, 0.72);
      const bData = makeBannerGeo();
      const bm = new T.Mesh(bData.geo, bMat);
      bm.position.set(6.0, 3.02, bz);
      bm.rotation.y = Math.PI / 2;
      bm.castShadow = true;
      scene.add(bm);
      banners.push({ mesh: bm, ...bData, phase: bz });
      obstacles.push({ x: 6.0, z: bz, r: 0.22 });
    }
  }

  // Battlemented Gothic Watchtower (守望烽火塔) with corner quoins, arrow slits, corbels & Great Beacon!
  const { x: tx, z: tz, topY } = WORLD.tower;
  const { zStart, zEnd } = WORLD.stairs;
  // Battered flared plinth base + main stone shaft
  box(stoneDark, tx, 0.38, tz, 3.65, 0.76, 3.65);
  box(stone, tx, topY / 2 + 0.05, tz, 3.18, topY - 0.12, 3.18);
  // Alternating corner stone quoins
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let q = 0; q < 6; q++) {
        const alt = q % 2 === 0;
        box(stoneLight, tx + sx * 1.56, 0.92 + q * 0.38, tz + sz * 1.56, alt ? 0.36 : 0.24, 0.28, alt ? 0.24 : 0.36);
      }
    }
  }
  // Recessed arrow slits on East/West/South walls + timber door on South
  for (const side of [-1, 1]) {
    box(darkRecess, tx + side * 1.60, 1.95, tz, 0.08, 0.78, 0.14, false);
    box(darkRecess, tx + side * 1.60, 2.08, tz, 0.08, 0.10, 0.42, false);
    box(stoneLight, tx + side * 1.60, 1.52, tz, 0.14, 0.08, 0.36, false);
  }
  box(darkRecess, tx, 1.95, tz + 1.60, 0.14, 0.78, 0.08, false);
  box(darkRecess, tx, 2.08, tz + 1.60, 0.42, 0.10, 0.08, false);

  // Corbeled machicolation stone brackets under overhanging upper deck
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    for (const s of [-1, 1]) {
      box(stoneDark, tx + i * 0.44, topY - 0.30, tz + s * 1.68, 0.16, 0.28, 0.28);
      box(stoneDark, tx + s * 1.68, topY - 0.30, tz + i * 0.44, 0.28, 0.28, 0.16);
    }
  }
  // Overhanging upper parapet deck (flush top at y = topY = 3.36)
  box(stoneLight, tx, topY - 0.11, tz, 3.68, 0.22, 3.68);
  // Battlement merlons with beveled capstones — SKIPPING open north stair entrance (ix=0, iz=-1)!
  for (let ix = -1; ix <= 1; ix++) {
    for (let iz = -1; iz <= 1; iz++) {
      if ((ix === 0 && iz === 0) || (ix === 0 && iz === -1)) continue;
      box(stone, tx + ix * 1.46, topY + 0.34, tz + iz * 1.46, 0.64, 0.68, 0.64);
      box(stoneLight, tx + ix * 1.46, topY + 0.72, tz + iz * 1.46, 0.74, 0.10, 0.74);
    }
  }
  // 12 accurately graded solid stone steps with cap treads & stepped balustrades (0 -> 3.36)
  const stepCount = 12;
  const stepDepth = (zEnd - zStart) / stepCount;
  for (let i = 0; i < stepCount; i++) {
    const h = ((i + 1) / stepCount) * topY;
    const sz = zStart + (i + 0.5) * stepDepth;
    box(stone, tx, h / 2, sz, 1.78, h, stepDepth + 0.04);
    box(stoneLight, tx, h - 0.025, sz, 1.82, 0.05, stepDepth + 0.07, false);
    if (i % 2 === 1) {
      for (const side of [-1, 1]) {
        box(stoneDark, tx + side * 0.96, h / 2 + 0.20, sz, 0.20, h + 0.40, stepDepth * 2.02);
        box(stoneLight, tx + side * 0.96, h + 0.42, sz, 0.26, 0.08, stepDepth * 2.08);
      }
    }
  }
  // Flanking stair-foot wrought-iron braziers
  addBrazier(tx - 1.28, 1.55, zStart - 0.05, true, true, 0.88, false);
  addBrazier(tx + 1.28, 1.55, zStart - 0.05, true, true, 0.88, true);

  // Monumental Great Beacon Cauldron on tower deck (unlit until stage 2)
  mesh(cyl12, stoneDark, tx, topY + 0.14, tz + 0.1, 0.68, 0.28, 0.68);
  const beacon = addBrazier(tx, topY + 0.34, tz + 0.1, false, false, 1.75, true);
  emberEmitters.push({ x: tx, y: topY + 0.85, z: tz + 0.1, ref: beacon, rate: 7.5 });

  // 2 Gothic Pointed-Arch Ember Relic Shrines with rotating astrolabe rings
  const relicMeshes = [];
  const relicRingGeo = new T.TorusGeometry(0.42, 0.028, 7, 22);
  for (const rel of WORLD.relics) {
    mesh(cyl12, stoneDark, rel.x, 0.035, rel.z, 1.75, 0.07, 1.75, false);
    mesh(cyl12, stone, rel.x, 0.085, rel.z, 1.25, 0.06, 1.25, false);
    // Pointed Gothic stone arch
    const arch = new T.Mesh(gothicArchGeo, stone);
    arch.position.set(rel.x, 0.18, rel.z - 0.72);
    arch.castShadow = true;
    arch.receiveShadow = true;
    scene.add(arch);
    obstacles.push({ x: rel.x - 1.08, z: rel.z - 0.72, r: 0.38 });
    obstacles.push({ x: rel.x + 1.08, z: rel.z - 0.72, r: 0.38 });
    // Carved stone altar pedestal
    box(stoneDark, rel.x, 0.60, rel.z, 0.72, 0.62, 0.72);
    box(stoneLight, rel.x, 0.94, rel.z, 0.88, 0.10, 0.88);
    // Leaning weathered mossy gravestones nearby
    for (const s of [-1, 1]) {
      const gs = box(stoneDark, rel.x + s * 1.95, 0.42, rel.z + 0.65, 0.44, 0.82, 0.12);
      gs.rotation.set(0.12, -s * 0.45, s * 0.18);
    }
    // Floating golden relic crystal + counter-rotating brass armillary rings
    const crystal = new T.Mesh(new T.OctahedronGeometry(0.26, 0), new T.MeshBasicMaterial({ color: 0xffe08a }));
    crystal.position.set(rel.x, 1.56, rel.z);
    const ring1 = new T.Mesh(relicRingGeo, C.brass);
    const ring2 = new T.Mesh(relicRingGeo, C.brass);
    ring2.scale.setScalar(1.22);
    ring2.rotation.x = Math.PI / 2;
    crystal.add(ring1, ring2);
    scene.add(crystal);
    const halo = new T.Sprite(new T.SpriteMaterial({
      map: softTex,
      color: 0xffc055,
      transparent: true,
      opacity: 0.62,
      blending: T.AdditiveBlending,
      depthWrite: false
    }));
    halo.position.set(rel.x, 1.56, rel.z);
    halo.scale.setScalar(2.7);
    scene.add(halo);
    relicMeshes.push({ def: rel, crystal, ring1, ring2, halo, collected: false });
  }

  // Clearance helper
  const isClearZone = (x, z, pad = 0) => {
    if (Math.abs(x) < 3.6 + pad) return true;
    if (Math.abs(z) < 2.2 + pad && x > -16.5 && x < 16) return true;
    if (Math.abs(x + 12) < 2.0 + pad && z > -2 && z < 14.5) return true;
    if (x < -5.2 + pad && x > -18.8 - pad && z > 2.8 - pad && z < 17.5 + pad) return true;
    if (Math.hypot(x - WORLD.plaza.x, z - WORLD.plaza.z) < WORLD.plaza.r + 1.6 + pad) return true;
    if (Math.abs(x - tx) < 3.1 + pad && z > 4.2 && z < 16.5 + pad) return true;
    for (const rel of WORLD.relics) {
      if (Math.hypot(x - rel.x, z - rel.z) < 3.3 + pad) return true;
    }
    if (Math.hypot(x + 9.5, z + 8.5) < 2.2) return true;
    if (Math.hypot(x - 15.0, z + 8.2) < 2.2) return true;
    if (Math.hypot(x - 5.2, z - 6.2) < 2.4) return true;
    return false;
  };

  // Tightly-fitted organic beveled flagstone paths with subtle mossy seams
  const paving = [];
  const paveCols = ['#7e796a', '#8c8675', '#6e6c5e', '#827c6c', '#656458'];
  const addStone = (x, z, sx, sz, y = 0.01) => {
    paving.push({
      x,
      y: y + (dr() - 0.5) * 0.008,
      z,
      sx,
      sy: 0.16,
      sz,
      rx: (dr() - 0.5) * 0.04,
      ry: dr() * Math.PI * 2,
      rz: (dr() - 0.5) * 0.04,
      col: paveCols[Math.floor(dr() * paveCols.length)]
    });
  };
  for (let x = -14.2; x <= 6.2; x += 0.54) {
    if (Math.abs(x) < 3.22) continue;
    for (let j = -1.5; j <= 1.5; j += 1) {
      if (dr() < 0.03) continue;
      addStone(x + (dr() - 0.5) * 0.18, j * 0.56 + (dr() - 0.5) * 0.16, 0.56 + dr() * 0.24, 0.52 + dr() * 0.22);
    }
  }
  // Weathered tapering loose flagstones at western road end
  for (let i = 0; i < 24; i++) {
    const t = i / 24;
    if (dr() < t * 0.45) continue;
    addStone(-14.5 - t * 4.4 + (dr() - 0.5) * 0.45, (dr() - 0.5) * (2.3 - t * 1.15), 0.36 + dr() * 0.28, 0.34 + dr() * 0.24);
  }
  // Village N-S lane + courtyard hearthstones around bonfire
  for (let z = 1.1; z <= 8.2; z += 0.52) {
    for (let j = -1.5; j <= 1.5; j += 1) {
      if (dr() < 0.03) continue;
      addStone(-12.0 + j * 0.50 + (dr() - 0.5) * 0.15, z + (dr() - 0.5) * 0.15, 0.52 + dr() * 0.20, 0.48 + dr() * 0.20);
    }
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    addStone(WORLD.bonfire.x + Math.cos(a) * 1.52, WORLD.bonfire.z + Math.sin(a) * 1.52, 0.58 + dr() * 0.16, 0.52 + dr() * 0.16);
  }
  // Plaza-to-tower path
  for (let z = 4.9; z <= 7.6; z += 0.52) {
    for (let j = -1.5; j <= 1.5; j += 1) {
      addStone(tx + j * 0.52 + (dr() - 0.5) * 0.14, z + (dr() - 0.5) * 0.14, 0.54 + dr() * 0.18, 0.50 + dr() * 0.18);
    }
  }
  // Bridge flagstones
  for (let x = -2.45; x <= 2.45; x += 0.52) {
    for (let z = -0.95; z <= 0.95; z += 0.52) {
      addStone(x + (dr() - 0.5) * 0.08, z + (dr() - 0.5) * 0.08, 0.56, 0.54, 0.43);
    }
  }
  instances(flagGeo, rockInstMat, paving, false);

  // Riverbank rocks, stepping boulders & riverside reeds/cattails
  const rocks = [];
  const reeds = [];
  const cattails = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 58; i++) {
      const z = -33 + i * 1.15;
      if (Math.abs(z) < 1.95) continue;
      rocks.push({
        x: side * (2.15 + rnd() * 0.72),
        y: -0.08,
        z,
        sx: 0.24 + rnd() * 0.52,
        sy: 0.18 + rnd() * 0.28,
        sz: 0.28 + rnd() * 0.58,
        ry: rnd() * 6.28,
        col: rnd() < 0.35 ? '#5c664a' : rnd() < 0.65 ? '#7c8075' : '#63675e'
      });
      if (rnd() < 0.32) {
        const rx = side * (1.78 + rnd() * 0.38);
        for (let k = 0; k < 5; k++) {
          const rh = 0.65 + rnd() * 0.55;
          reeds.push({
            x: rx + (rnd() - 0.5) * 0.35,
            y: -0.28 + rh / 2,
            z: z + (rnd() - 0.5) * 0.45,
            sx: 0.018,
            sy: rh,
            sz: 0.018,
            rx: (rnd() - 0.5) * 0.22,
            rz: (rnd() - 0.5) * 0.22,
            col: '#4a5a34'
          });
          if (k === 0) cattails.push({ x: rx, y: -0.28 + rh * 0.88, z, sx: 0.045, sy: 0.18, sz: 0.045, col: '#4a3122' });
        }
      }
    }
  }
  instances(cyl, mat(0xffffff), reeds, false);
  instances(cyl, mat(0xffffff), cattails, false);

  // Layered Nordic Pine Trees (5 serrated drooping whorls + buttress roots) + Gnarled Dead Trees!
  const trunks = [];
  const roots = [];
  const whorls = [];
  const treeColors = ['#2e432d', '#3b4f32', '#22362c', '#354830', '#445536'];
  for (let i = 0; i < 122; i++) {
    const x = (rnd() - 0.5) * 56;
    const z = (rnd() - 0.5) * 62;
    if (isClearZone(x, z, 0.95)) continue;
    const isDead = rnd() < 0.18;
    const h = 3.2 + rnd() * 4.4;
    if (isDead) {
      // Sculpted gnarled twisted dead ash tree with forked TubeGeometry branches
      const trunkCurve = new T.CatmullRomCurve3([
        new T.Vector3(0, 0, 0),
        new T.Vector3((rnd() - 0.5) * 0.35, h * 0.32, (rnd() - 0.5) * 0.35),
        new T.Vector3((rnd() - 0.5) * 0.55, h * 0.65, (rnd() - 0.5) * 0.55),
        new T.Vector3((rnd() - 0.5) * 0.45, h * 0.92, (rnd() - 0.5) * 0.45)
      ]);
      const dg = new T.Group();
      dg.position.set(x, 0, z);
      const tm = new T.Mesh(new T.TubeGeometry(trunkCurve, 8, 0.13, 6, false), deadBarkMat);
      tm.castShadow = true;
      dg.add(tm);
      for (let b = 0; b < 3; b++) {
        const ba = (b / 3) * Math.PI * 2 + rnd();
        const by = h * (0.45 + b * 0.15);
        const bc = new T.CatmullRomCurve3([
          new T.Vector3(0, by, 0),
          new T.Vector3(Math.cos(ba) * 0.85, by + 0.55, Math.sin(ba) * 0.85),
          new T.Vector3(Math.cos(ba + 0.3) * 1.45, by + 0.85, Math.sin(ba + 0.3) * 1.45)
        ]);
        const bm = new T.Mesh(new T.TubeGeometry(bc, 5, 0.048, 5, false), deadBarkMat);
        bm.castShadow = true;
        dg.add(bm);
      }
      scene.add(dg);
    } else {
      trunks.push({ x, y: h * 0.42, z, sx: 1.0, sy: h * 0.84, sz: 1.0, rz: (rnd() - 0.5) * 0.07, col: '#695543' });
      const tiers = 5;
      for (let k = 0; k < tiers; k++) {
        const frac = k / (tiers - 1);
        const rad = h * (0.34 - frac * 0.21);
        const th = h * (0.36 - frac * 0.12);
        whorls.push({
          x: x + (rnd() - 0.5) * 0.12,
          y: h * (0.28 + frac * 0.54),
          z: z + (rnd() - 0.5) * 0.12,
          sx: rad,
          sy: th,
          sz: rad,
          ry: k * 0.72 + rnd() * 0.6,
          col: treeColors[Math.floor(rnd() * treeColors.length)]
        });
      }
    }
    // Flared buttress roots gripping soil
    for (let r = 0; r < 4; r++) {
      const ra = (r / 4) * Math.PI * 2 + rnd() * 0.6;
      roots.push({
        x: x + Math.cos(ra) * 0.28,
        y: 0.08,
        z: z + Math.sin(ra) * 0.28,
        sx: 0.08,
        sy: 0.55,
        sz: 0.08,
        rx: 0,
        ry: -ra,
        rz: 1.15,
        col: isDead ? '#4f4840' : '#584737'
      });
    }
    obstacles.push({ x, z, r: 0.42 });
  }
  instances(trunkGeo, barkMat, trunks, true);
  instances(cyl, mat(0xffffff), roots, false);
  instances(pineWhorlGeo, mat(0xffffff, { flatShading: true, side: T.DoubleSide, roughness: 0.94 }), whorls, true);

  // Scattered mossy faceted boulders, ferns & tiny pale glowing mushrooms near shrines
  const occupied = (x, z) => obstacles.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 0.24);
  for (let i = 0; i < 340; i++) {
    const x = (dr() - 0.5) * 58;
    const z = (dr() - 0.5) * 64;
    if (isClearZone(x, z, 0) || occupied(x, z)) continue;
    const s = 0.08 + dr() * 0.28;
    rocks.push({
      x,
      y: s * 0.28,
      z,
      sx: s * (0.9 + dr() * 0.45),
      sy: s * 0.52,
      sz: s,
      ry: dr() * 6.28,
      col: dr() < 0.25 ? '#5c6648' : ['#8b8879', '#5a5648', '#797866', '#9d9078'][Math.floor(dr() * 4)]
    });
  }
  instances(rockGeo, rockInstMat, rocks, false);

  const ferns = [];
  for (let i = 0; i < 240; i++) {
    const x = (dr() - 0.5) * 55;
    const z = (dr() - 0.5) * 60;
    if (isClearZone(x, z, 0.3) || occupied(x, z)) continue;
    const s = 0.35 + dr() * 0.48;
    ferns.push({
      x,
      y: 0.01,
      z,
      sx: s,
      sy: s * (0.75 + dr() * 0.4),
      sz: s,
      ry: dr() * 6.28,
      col: ['#455630', '#36492c', '#536238'][Math.floor(dr() * 3)]
    });
  }
  instances(fernGeo, mat(0xffffff, { side: T.DoubleSide, roughness: 0.94 }), ferns, false);

  // Subtle glowing pale-teal forest mushrooms around the 2 relic shrines
  const mushCaps = [];
  const mushStems = [];
  for (const rel of WORLD.relics) {
    for (let i = 0; i < 12; i++) {
      const a = dr() * Math.PI * 2;
      const rr = 1.9 + dr() * 1.4;
      const mx = rel.x + Math.cos(a) * rr;
      const mz = rel.z + Math.sin(a) * rr;
      const ms = 0.7 + dr() * 0.7;
      mushStems.push({ x: mx, y: 0.06 * ms, z: mz, sx: 0.025 * ms, sy: 0.12 * ms, sz: 0.025 * ms, col: '#cfc9b8' });
      mushCaps.push({ x: mx, y: 0.13 * ms, z: mz, sx: 0.09 * ms, sy: 0.055 * ms, sz: 0.09 * ms, col: '#9ee0cf' });
    }
  }
  instances(cyl, mat(0xffffff), mushStems, false);
  instances(new T.SphereGeometry(1, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), new T.MeshBasicMaterial({ color: 0xffffff }), mushCaps, false);

  instances(cube, mat(0xffffff, { roughness: 0.88 }), slates, false);
  instances(cube, mat(0xebd8c0, { map: timberTex, bumpMap: timberTex, bumpScale: 0.12 }), timberBits, true);
  instances(cube, mat(0xf0dec6, { map: timberTex, bumpMap: timberTex, bumpScale: 0.12 }), fenceBits, true);

  // Wind-swaying instanced grass blades
  const grassBlades = [];
  const bladeCols = ['#4e592d', '#64663c', '#6f7545', '#3b4327', '#86845d'];
  for (let i = 0; i < 11500; i++) {
    const x = (dr() - 0.5) * 56;
    const z = (dr() - 0.5) * 62;
    if (isClearZone(x, z, -0.35) || occupied(x, z)) continue;
    const patch = Math.sin(x * 1.15 + Math.cos(z * 0.72)) * Math.cos(z * 0.68);
    if (patch < -0.22 && dr() < 0.78) continue;
    grassBlades.push({
      x,
      y: 0.005,
      z,
      sx: 0.5 + dr() * 0.95,
      sy: 0.20 + dr() * 0.58,
      sz: 0.9,
      ry: dr() * 6.28,
      col: bladeCols[Math.floor(dr() * bladeCols.length)]
    });
  }
  const bladeGeo = new T.BufferGeometry();
  bladeGeo.setAttribute('position', new T.Float32BufferAttribute([
    -0.04, 0, 0, 0.04, 0, 0, 0.015, 0.55, 0.07,
    -0.04, 0, 0, 0.015, 0.55, 0.07, -0.018, 0.24, 0.02
  ], 3));
  bladeGeo.computeVertexNormals();
  const bladeMat = mat(0xffffff, { side: T.DoubleSide, roughness: 0.98 });
  bladeMat.onBeforeCompile = s => {
    s.uniforms.uTime = waterClock;
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
      float sway = sin(uTime * 2.2 + instanceMatrix[3][0] * 0.7 + instanceMatrix[3][2] * 0.5) * 0.095 * position.y;
      transformed.x += sway;
      transformed.z += sway * 0.45;
      #endif`
    );
  };
  instances(bladeGeo, bladeMat, grassBlades, false);

  // Batched soft contact shadows under all obstacles (1 draw call)
  const shadowGeo = new T.PlaneGeometry(1, 1);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new T.MeshBasicMaterial({ map: softTex, color: 0x111711, transparent: true, opacity: 0.38, depthWrite: false });
  instances(shadowGeo, shadowMat, obstacles.map(o => ({ x: o.x, y: 0.018, z: o.z, sx: o.r * 3.1, sy: 1, sz: o.r * 2.6 })), false);

  // Drifting low ground mist sprites
  const fogs = [];
  const fogMat = new T.SpriteMaterial({ map: softTex, color: 0xa2b8c7, transparent: true, opacity: 0.055, depthWrite: false });
  for (let i = 0; i < 24; i++) {
    const p = new T.Sprite(fogMat);
    p.position.set((dr() - 0.5) * 54, 0.6 + dr() * 1.6, (dr() - 0.5) * 58);
    p.scale.set(9 + dr() * 11, 1.4 + dr() * 2.2, 1);
    scene.add(p);
    fogs.push(p);
  }

  // Slanted rain lines
  const rainCount = 380;
  const rainPos = new Float32Array(rainCount * 6);
  const rainGeo = new T.BufferGeometry();
  rainGeo.setAttribute('position', new T.BufferAttribute(rainPos, 3));
  const rainMat = new T.LineBasicMaterial({ color: 0x9ebcd6, transparent: true, opacity: 0.0, depthWrite: false });
  const rain = new T.LineSegments(rainGeo, rainMat);
  rain.frustumCulled = false;
  scene.add(rain);
  const drops = Array.from({ length: rainCount }, () => ({
    x: (dr() - 0.5) * 34,
    y: dr() * 17,
    z: (dr() - 0.5) * 34,
    s: 10 + dr() * 8
  }));

  return {
    obstacles,
    houses,
    flames,
    beacon,
    relicMeshes,
    ripples,
    fogs,
    fogMat,
    rain,
    rainMat,
    rainGeo,
    rainPos,
    drops,
    waterClock,
    smokeEmitters,
    emberEmitters,
    banners
  };
}
