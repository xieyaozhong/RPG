// Commercial-grade sculpted 3D dark-fantasy world builder for Ashen Hollow (v5):
// Atmospheric GLSL sky dome + moon + layered misty mountain ring, continuous displaced
// vertex-splat terrain with wet rain-puddle shader, volumetric ground mist, GLSL HDR
// flames, PBR half-timbered Tudor cottages with flared eaves, arched raven bridge,
// coiled-sword bonfire, rune boss plaza, battlemented watchtower, shrines & 7-tier pines.
import * as T from 'three';
import {
  makeRand,
  createSoftTexture,
  createPalette,
  createPBRSurface,
  createPlazaPBR,
  createWindowTexture,
  createEmberBedTexture,
  createFlameShaderMaterial
} from './textures.js?v=5';
import { buildHero, buildWolf, buildSentinel } from './characters.js?v=5';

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

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

// Continuous terrain height: strictly y=0 on ALL walkable land ([-27.5,27.5]x[-29,29]),
// smoothly sculpting the river channel (|x| < 2.55) and outer hillside ring beyond playable bounds.
export function getTerrainY(x, z) {
  if (Math.abs(x) < 2.55) {
    return -0.90 * smoothstep(2.55, 1.45, Math.abs(x));
  }
  const ex = Math.max(0, Math.abs(x) - 27.8);
  const ez = Math.max(0, Math.abs(z) - 29.4);
  const edge = Math.hypot(ex, ez);
  if (edge > 0) {
    const t = Math.min(1, edge / 17.5);
    const wave = 2.9 + 1.45 * Math.sin(x * 0.17 + 0.6) * Math.cos(z * 0.15 - 0.3);
    return t * t * wave;
  }
  return 0;
}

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
  // Organic 9-lobe irregular drooping serrated spruce bough tier
  const lobes = 9;
  const pos = [0, 0.96, 0];
  const idx = [];
  for (let i = 0; i < lobes * 2; i++) {
    const a = (i / (lobes * 2)) * Math.PI * 2;
    const isTip = i % 2 === 0;
    const r = isTip ? 1.04 + Math.sin(i * 2.3) * 0.15 : 0.45 + Math.cos(i * 1.9) * 0.07;
    const y = isTip ? -0.22 + Math.cos(i * 1.5) * 0.08 : 0.18;
    pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
  }
  const n = lobes * 2;
  for (let i = 0; i < n; i++) {
    idx.push(0, 1 + ((i + 1) % n), 1 + i);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function makeMountainGeo() {
  // Jagged angular dark-fantasy mountain peak
  const g = new T.ConeGeometry(1, 1, 9, 4);
  g.translate(0, 0.5, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y > 0.02 && y < 0.98) {
      const a = Math.atan2(z, x);
      const ridge = 0.78 + 0.34 * Math.abs(Math.sin(a * 2.5 + y * 2.2)) + 0.12 * Math.cos(a * 5.0 - y * 3.1);
      p.setX(i, x * ridge);
      p.setZ(i, z * ridge);
    }
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

function makeRockGeo() {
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
  const pos = [];
  const idx = [];
  const fronds = 6;
  for (let f = 0; f < fronds; f++) {
    const a = (f / fronds) * Math.PI * 2 + 0.3;
    const ca = Math.cos(a), sa = Math.sin(a);
    const px = -sa, pz = ca;
    const base = pos.length / 3;
    pos.push(
      px * 0.055, 0, pz * 0.055,
      -px * 0.055, 0, -pz * 0.055,
      ca * 0.48 + px * 0.16, 0.36, sa * 0.48 + pz * 0.16,
      ca * 0.48 - px * 0.16, 0.36, sa * 0.48 - pz * 0.16,
      ca * 0.98, 0.08, sa * 0.98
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
    [0.01, 0.0], [0.16, 0.09], [0.23, 0.25], [0.18, 0.46], [0.09, 0.68], [0.005, 0.92]
  ];
  return new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), 12);
}

function makeBarrelGeo() {
  const pts = [
    [0.19, 0.0], [0.22, 0.09], [0.25, 0.26], [0.25, 0.38], [0.22, 0.55], [0.19, 0.64], [0.01, 0.64]
  ];
  return new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), 12);
}

function makeSackGeo() {
  const pts = [
    [0.01, 0.0], [0.22, 0.02], [0.27, 0.16], [0.24, 0.34], [0.13, 0.45], [0.09, 0.50], [0.16, 0.58], [0.01, 0.56]
  ];
  return new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), 12);
}

function makeBrazierBowlGeo() {
  const pts = [
    [0.01, 0.0], [0.14, 0.02], [0.22, 0.09], [0.34, 0.22], [0.40, 0.30], [0.35, 0.31], [0.26, 0.18], [0.01, 0.14]
  ];
  return new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), 14);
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

// Concave gracefully flared Tudor roof curve & double-sided thick extruded shell
function roofProfileY(t, ridgeH) {
  return ridgeH * Math.pow(1 - t, 1.28) - 0.14 * t;
}

function makeFlaredRoofGeo(halfSpan, ridgeH, roofD) {
  const segs = 7;
  const thick = 0.11;
  const s = new T.Shape();
  for (let i = -segs; i <= segs; i++) {
    const t = Math.abs(i) / segs;
    const x = Math.sign(i) * t * halfSpan;
    const y = roofProfileY(t, ridgeH) + thick;
    if (i === -segs) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  for (let i = segs; i >= -segs; i--) {
    const t = Math.abs(i) / segs;
    const x = Math.sign(i) * t * (halfSpan - 0.04);
    const y = roofProfileY(t, ridgeH);
    s.lineTo(x, y);
  }
  s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: roofD, bevelEnabled: false });
  g.translate(0, 0, -roofD / 2);
  g.computeVertexNormals();
  return g;
}

function makeBannerGeo(wBase = 0.56, len = 1.45) {
  const cols = 4, rows = 8;
  const pos = [], idx = [];
  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    for (let i = 0; i <= cols; i++) {
      const u = i / cols;
      const w = wBase * (1 - v * 0.14);
      const swallow = v > 0.72 ? (1 - Math.abs(u - 0.5) * 2) * (len * 0.25) * ((v - 0.72) / 0.28) : 0;
      pos.push((u - 0.5) * w, -v * len + swallow, 0);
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

// Tapered 10-sided curved-feel stone raven finial for Raven Crossing bridge
function addStoneRaven(scene, stoneDark, stoneLight, x, y, z, rotY) {
  const g = new T.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const addP = (geo, m, px, py, pz, sx, sy, sz, rx = 0, ry = 0, rz = 0) => {
    const o = new T.Mesh(geo, m);
    o.position.set(px, py, pz);
    o.scale.set(sx, sy, sz);
    o.rotation.set(rx, ry, rz);
    o.castShadow = true;
    g.add(o);
  };
  const sph = new T.SphereGeometry(1, 10, 8);
  const cone = new T.ConeGeometry(1, 1, 7);
  const box = new T.BoxGeometry(1, 1, 1);
  addP(box, stoneLight, 0, 0.05, 0, 0.30, 0.10, 0.30); // plinth
  addP(sph, stoneDark, 0, 0.24, -0.02, 0.105, 0.165, 0.14, 0.38); // hunched body
  addP(sph, stoneDark, 0, 0.42, 0.06, 0.072, 0.072, 0.088); // head
  addP(cone, stoneLight, 0, 0.41, 0.175, 0.028, 0.13, 0.032, Math.PI / 2 + 0.15); // sharp beak
  addP(cone, stoneDark, 0, 0.15, -0.18, 0.065, 0.22, 0.032, -1.15); // tail feathers
  for (const s of [-1, 1]) {
    addP(sph, stoneDark, s * 0.10, 0.25, -0.05, 0.042, 0.16, 0.12, 0.48, -s * 0.15, s * 0.22); // folded wing
  }
  scene.add(g);
}

export function buildWorld(scene, palette, softTex) {
  const { C, maxAniso, mat } = palette;
  const rnd = makeRand(821);
  const dr = makeRand(91283);

  const waterClock = { value: 0 };
  const wetUniform = { value: 0.28 };

  // Full procedural PBR triplets ({ map, normalMap, roughnessMap })
  const earthPBR = createPBRSurface('earth', maxAniso);
  for (const t of [earthPBR.map, earthPBR.normalMap, earthPBR.roughnessMap]) t.repeat.set(18, 19);
  const stonePBR = createPBRSurface('stone', maxAniso);
  const timberPBR = createPBRSurface('timber', maxAniso);
  const slatePBR = createPBRSurface('slate', maxAniso);
  const plasterPBR = createPBRSurface('plaster', maxAniso);
  const plazaPBR = createPlazaPBR(maxAniso);
  const windowTex = createWindowTexture();
  const emberBedTex = createEmberBedTexture();
  const flameMat = createFlameShaderMaterial(waterClock);

  const pbrOpts = (pbr, ns = 1.0) => ({
    map: pbr.map,
    normalMap: pbr.normalMap,
    normalScale: new T.Vector2(ns, ns),
    roughnessMap: pbr.roughnessMap,
    roughness: 1.0
  });

  const stone = mat(0xc4c1b5, { ...pbrOpts(stonePBR, 1.15), envMapIntensity: 0.34 });
  const stoneLight = mat(0xd8d5c8, { ...pbrOpts(stonePBR, 1.0), envMapIntensity: 0.38 });
  const stoneDark = mat(0x82837c, { ...pbrOpts(stonePBR, 1.25), envMapIntensity: 0.28 });
  const plaster = mat(0xe4dac6, { ...pbrOpts(plasterPBR, 0.85), envMapIntensity: 0.26 });
  const timber = mat(0xb89872, { ...pbrOpts(timberPBR, 1.05), envMapIntensity: 0.26 });
  const timberDark = mat(0x7e6246, { ...pbrOpts(timberPBR, 1.15), envMapIntensity: 0.24 });
  const roofMat = mat(0xa4acb2, { ...pbrOpts(slatePBR, 1.1), envMapIntensity: 0.42 });
  const barkMat = mat(0xffffff, { ...pbrOpts(timberPBR, 1.3), envMapIntensity: 0.22 });
  const deadBarkMat = mat(0x5d564c, { ...pbrOpts(timberPBR, 1.35), envMapIntensity: 0.20 });
  const darkRecess = mat(0x14181c, { roughness: 1, envMapIntensity: 0.1 });
  const clayMat = mat(0x844e3a, { roughness: 0.86, envMapIntensity: 0.26 });
  const linenMat = mat(0xa4926c, { roughness: 0.94, envMapIntensity: 0.22 });
  const rockInstMat = mat(0xffffff, {
    normalMap: stonePBR.normalMap,
    normalScale: new T.Vector2(0.75, 0.75),
    roughnessMap: stonePBR.roughnessMap,
    roughness: 0.92,
    envMapIntensity: 0.38,
    flatShading: true
  });
  const flagInstMat = mat(0xffffff, {
    normalMap: stonePBR.normalMap,
    normalScale: new T.Vector2(0.65, 0.65),
    roughnessMap: stonePBR.roughnessMap,
    roughness: 0.80,
    envMapIntensity: 0.48
  });

  // HDR emissive window & glowing coal-bed materials (bloom softly via UnrealBloomPass!)
  const winGlowMat = new T.MeshBasicMaterial({
    map: windowTex,
    color: new T.Color(1.62, 1.28, 0.90),
    toneMapped: false
  });
  const emberBedMat = new T.MeshBasicMaterial({
    map: emberBedTex,
    color: new T.Color(1.45, 0.86, 0.42),
    toneMapped: false
  });

  // Shared geometries
  const cube = new T.BoxGeometry(1, 1, 1);
  const cyl = new T.CylinderGeometry(1, 1, 1, 10);
  const cyl12 = new T.CylinderGeometry(1, 1, 1, 12);
  const cyl16 = new T.CylinderGeometry(1, 1, 1, 16);
  const flagGeo = makeFlagstoneGeo();
  const pineWhorlGeo = makePineWhorlGeo();
  const mtnGeo = makeMountainGeo();
  const rockGeo = makeRockGeo();
  const fernGeo = makeFernGeo();
  const flameGeo = makeFlameTeardropGeo();
  const barrelGeo = makeBarrelGeo();
  const sackGeo = makeSackGeo();
  const brazierBowlGeo = makeBrazierBowlGeo();
  const colGeo = makeFlutedColumnGeo(false);
  const colBrokenGeo = makeFlutedColumnGeo(true);
  const bridgeArchGeo = makeBridgeArchGeo();
  const gothicArchGeo = makeGothicArchGeo();
  const trunkGeo = new T.CylinderGeometry(0.075, 0.25, 1.0, 9);
  const wheelRimGeo = new T.TorusGeometry(0.46, 0.045, 7, 16);
  const smallChainGeo = new T.TorusGeometry(0.032, 0.009, 5, 10);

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

  // 1. Atmospheric GLSL Sky Dome (stars, wispy moonlit clouds, HDR pale moon, warm dawn transition)
  const skyMat = new T.ShaderMaterial({
    uniforms: {
      uTime: waterClock,
      uDawn: { value: 0 },
      uWet: wetUniform
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uDawn;
      uniform float uWet;
      varying vec3 vDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float cloudNoise(vec2 p) {
        return sin(p.x * 1.4 + sin(p.y * 1.1 + uTime * 0.015)) * 0.5
             + cos(p.y * 2.1 - sin(p.x * 1.7 - uTime * 0.012)) * 0.3
             + sin((p.x + p.y) * 3.4 + uTime * 0.02) * 0.2;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 zenDusk = vec3(0.016, 0.028, 0.058);
        vec3 horDusk = vec3(0.075, 0.125, 0.185);
        vec3 zenWet = vec3(0.012, 0.020, 0.040);
        vec3 horWet = vec3(0.050, 0.082, 0.122);
        vec3 zenDawn = vec3(0.085, 0.145, 0.265);
        vec3 horDawn = vec3(0.56, 0.29, 0.13);

        vec3 zen = mix(mix(zenDusk, zenWet, uWet * 0.6), zenDawn, uDawn);
        vec3 hor = mix(mix(horDusk, horWet, uWet * 0.6), horDawn, uDawn);
        vec3 col = mix(hor, zen, pow(h, 0.52));

        // Golden dawn horizon glow in the east
        vec3 sunDir = normalize(vec3(0.76, 0.18, -0.62));
        float sunAmt = max(0.0, dot(d, sunDir));
        col += vec3(1.15, 0.55, 0.20) * pow(sunAmt, 5.0) * uDawn * 0.85;

        // Luminous HDR pale moon & atmospheric halo in NW sky (visible behind village!)
        vec3 moonDir = normalize(vec3(-0.68, 0.28, -0.68));
        float mDot = dot(d, moonDir);
        float moonHalo = pow(max(0.0, mDot), 10.0) * 0.42 + pow(max(0.0, mDot), 72.0) * 0.72;
        float moonDisc = smoothstep(0.9984, 0.9991, mDot);
        float moonVis = (1.0 - uDawn * 0.72) * (1.0 - uWet * 0.22);
        col += vec3(0.32, 0.46, 0.68) * moonHalo * moonVis;
        col = mix(col, vec3(2.45, 2.65, 3.05), moonDisc * moonVis);

        // Subtle wispy cloud bands catching moonlight / dawn
        if (d.y > 0.02) {
          vec2 cuv = d.xz / (h + 0.24) * 1.45 + vec2(uTime * 0.004, -uTime * 0.002);
          float cn = smoothstep(0.08, 0.78, cloudNoise(cuv));
          vec3 cloudCol = mix(vec3(0.11, 0.16, 0.23), vec3(0.78, 0.48, 0.28), uDawn);
          cloudCol += vec3(0.18, 0.26, 0.36) * pow(max(0.0, mDot), 4.0) * moonVis;
          col = mix(col, cloudCol, cn * smoothstep(0.02, 0.22, h) * 0.38);
        }

        // Crisp twinkling stars above horizon mist
        if (d.y > 0.14) {
          vec2 suv = floor(d.xz / (h + 0.18) * 155.0);
          float st = hash21(suv);
          if (st > 0.9945) {
            float tw = 0.55 + 0.45 * sin(uTime * 2.8 + st * 400.0);
            float vis = smoothstep(0.14, 0.42, h) * (1.0 - uDawn) * (1.0 - uWet * 0.65);
            col += vec3(0.95, 1.0, 1.15) * tw * vis * 0.9;
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: T.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: false
  });
  const skyDome = new T.Mesh(new T.SphereGeometry(175, 32, 20), skyMat);
  scene.add(skyDome);

  // Layered jagged distant mountain & cliff ring (strictly outside playable r > 41)
  const mtns = [];
  for (let ring = 0; ring < 2; ring++) {
    const count = ring === 0 ? 28 : 34;
    const baseR = ring === 0 ? 50 : 70;
    const cols = ring === 0 ? ['#1d2833', '#222f3b', '#19232d'] : ['#141d26', '#18222c', '#1c2733'];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + ring * 0.11 + (rnd() - 0.5) * 0.08;
      const rr = baseR + rnd() * (ring === 0 ? 9 : 14);
      const rad = (ring === 0 ? 8.5 : 13.5) + rnd() * 6.5;
      const h = (ring === 0 ? 11.5 : 21.0) + rnd() * (ring === 0 ? 10.5 : 15.0);
      mtns.push({
        x: Math.cos(a) * rr,
        y: -1.5,
        z: Math.sin(a) * rr,
        sx: rad,
        sy: h,
        sz: rad * (0.78 + rnd() * 0.42),
        ry: rnd() * Math.PI * 2,
        col: cols[i % cols.length]
      });
    }
  }
  instances(mtnGeo, mat(0xffffff, { flatShading: true, roughness: 0.96, envMapIntensity: 0.18 }), mtns, false);

  // 2. Continuous Sculpted Terrain Mesh with Vertex-Color Biome Splatting & Wet Rain-Puddle Shader
  {
    const tGeo = new T.PlaneGeometry(98, 102, 114, 118);
    tGeo.rotateX(-Math.PI / 2);
    const pos = tGeo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const cMeadow = new T.Color(0x8e9d6a);
    const cLoam = new T.Color(0x637151);
    const cRoad = new T.Color(0xcab58f);
    const cMud = new T.Color(0x5d5849);
    const cPlaza = new T.Color(0xa6a08e);
    const tmp = new T.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getTerrainY(x, z);
      pos.setY(i, y);

      // Organic meadow vs dark mossy forest loam
      const patch = Math.sin(x * 0.22 + Math.cos(z * 0.19) * 1.4) * Math.cos(z * 0.21) * 0.5 + 0.5;
      tmp.copy(cMeadow).lerp(cLoam, smoothstep(0.32, 0.78, patch));

      // Warm packed-earth roadbeds (replaces old boxy rectangular dirtBed slabs!)
      const dEW = (x > -17.5 && x < 6.4) ? Math.abs(z) : 99;
      const dLane = (z > -0.2 && z < 9.8) ? Math.abs(x + 12.0) : 99;
      const dTowerLane = (z > 4.2 && z < 8.4) ? Math.abs(x - WORLD.tower.x) : 99;
      const dYard = Math.hypot((x + 12.0) / 3.9, (z - 10.0) / 4.4) * 1.25;
      const dRoad = Math.min(dEW, dLane, dTowerLane, dYard);
      const roadW = smoothstep(1.95, 0.92, dRoad);
      tmp.lerp(cRoad, roadW * 0.90);

      // Mossy gravel apron around Boss Plaza & Relic Shrines
      const dPl = Math.hypot(x - WORLD.plaza.x, z - WORLD.plaza.z);
      tmp.lerp(cPlaza, smoothstep(WORLD.plaza.r + 2.2, WORLD.plaza.r - 0.1, dPl) * 0.85);
      for (const rel of WORLD.relics) {
        const dRel = Math.hypot(x - rel.x, z - rel.z);
        tmp.lerp(cPlaza, smoothstep(3.1, 1.4, dRel) * 0.75);
      }

      // Damp muddy river embankments & riverbed
      const bankW = smoothstep(3.55, 1.75, Math.abs(x));
      tmp.lerp(cMud, bankW);

      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    tGeo.setAttribute('color', new T.BufferAttribute(cols, 3));
    tGeo.computeVertexNormals();

    const terrainMat = new T.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: earthPBR.map,
      normalMap: earthPBR.normalMap,
      normalScale: new T.Vector2(1.05, 1.05),
      roughnessMap: earthPBR.roughnessMap,
      roughness: 0.96,
      envMapIntensity: 0.62
    });
    terrainMat.onBeforeCompile = s => {
      s.uniforms.uTime = waterClock;
      s.uniforms.uWet = wetUniform;
      s.vertexShader = 'varying vec3 vWPos;\n' + s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(position, 1.0)).xyz;'
      );
      s.fragmentShader = `
        uniform float uTime;
        uniform float uWet;
        varying vec3 vWPos;
        float puddleMask(vec3 wp) {
          float n = sin(wp.x * 0.42 + sin(wp.z * 0.37) * 1.3) * 0.5
                  + cos(wp.z * 0.51 - sin(wp.x * 0.46) * 1.1) * 0.35
                  + sin((wp.x - wp.z) * 0.95) * 0.15;
          float m = smoothstep(0.30, 0.58, n);
          m *= smoothstep(2.65, 3.65, abs(wp.x)); // outside river
          m *= smoothstep(5.35, 6.25, length(wp.xz - vec2(10.5, 0.0))); // outside plaza disc
          m *= smoothstep(1.35, 2.45, length(wp.xz - vec2(-12.0, 9.6))); // dry around bonfire
          m *= smoothstep(0.14, 0.0, wp.y); // flat valleys only
          return m;
        }
      \n` + s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float _pMask = puddleMask(vWPos) * uWet;
          diffuseColor.rgb *= mix(1.0, 0.66, _pMask);
          // Subtle rain-damp darkening across earth
          diffuseColor.rgb *= mix(1.0, 0.88, uWet * 0.55);
          // Expanding concentric raindrop ripples inside wet puddles
          if (_pMask > 0.08 && uWet > 0.22) {
            vec2 cell = floor(vWPos.xz * 0.85);
            vec2 f = fract(vWPos.xz * 0.85) - 0.5;
            float ph = fract(sin(dot(cell, vec2(12.989, 78.233))) * 43758.5453 + uTime * 1.05);
            float ring = smoothstep(0.06, 0.0, abs(length(f) - ph * 0.42)) * (1.0 - ph);
            diffuseColor.rgb += vec3(0.16, 0.22, 0.26) * ring * _pMask * uWet;
          }`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          float _rMask = puddleMask(vWPos) * uWet;
          roughnessFactor *= mix(1.0, 0.78, uWet);
          roughnessFactor = mix(roughnessFactor, 0.07, _rMask);`
        );
    };
    const terrain = new T.Mesh(tGeo, terrainMat);
    terrain.receiveShadow = true;
    scene.add(terrain);
  }

  // 3. Upgraded animated Fresnel/caustic shader river water
  const water = new T.MeshStandardMaterial({
    color: 0x2d5864,
    metalness: 0.52,
    roughness: 0.14,
    envMapIntensity: 0.98,
    normalMap: earthPBR.normalMap,
    normalScale: new T.Vector2(0.10, 0.10),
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
        // Rotated incommensurate wave angles avoid repeating grid-like specular dots
        float p1 = dot(vWater.xz, vec2(0.82, 0.57)) * 6.4 - uTime * 2.05;
        float p2 = dot(vWater.xz, vec2(-0.41, 0.91)) * 10.8 + uTime * 1.65;
        float p3 = dot(vWater.xz, vec2(0.28, -0.96)) * 16.3 - uTime * 2.45;
        float w1 = sin(p1 + sin(p2 * 0.45) * 1.3);
        float w2 = sin(p2 + cos(p3 * 0.35) * 1.1);
        float w3 = sin(p3 - sin(p1 * 0.55) * 0.9);
        float caustic = pow(max(0.0, (w1 * 0.5 + 0.5) * (w2 * 0.5 + 0.5)), 3.0);
        float sparkle = smoothstep(0.72, 0.98, w1 * w2 * 0.65 + w3 * 0.35) * 0.48;
        float shore = smoothstep(1.50, 2.22, abs(vWater.x));
        float foam = shore * smoothstep(-0.15, 0.65, sin(vWater.z * 11.0 - uTime * 2.5 + sin(vWater.x * 7.0) * 1.4));
        float bridgeShade = 1.0 - 0.54 * smoothstep(2.05, 0.9, abs(vWater.z)) * smoothstep(2.45, 1.2, abs(vWater.x));
        diffuseColor.rgb = mix(diffuseColor.rgb * 0.68, diffuseColor.rgb * 1.18, shore);
        diffuseColor.rgb += vec3(0.22, 0.40, 0.45) * caustic * 0.38;
        diffuseColor.rgb += vec3(0.85, 0.96, 1.02) * sparkle;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.82, 0.81), foam * 0.50);
        diffuseColor.rgb *= bridgeShade;`
      );
  };
  box(water, 0, -0.32, 0, 5.1, 0.08, 96, false);

  const ripples = [];
  const rippleMat = new T.MeshBasicMaterial({ color: 0xaad0d4, transparent: true, opacity: 0.11, depthWrite: false });
  for (let i = 0; i < 48; i++) {
    ripples.push(mesh(cube, rippleMat, (rnd() - 0.5) * 3.8, -0.27, (rnd() - 0.5) * 68, 0.12 + rnd() * 0.65, 0.008, 0.025 + rnd() * 0.04, false));
  }

  const obstacles = [];
  const flames = [];
  const smokeEmitters = [];
  const emberEmitters = [];
  const banners = [];
  const winGlowMatSprite = new T.SpriteMaterial({
    map: softTex,
    color: new T.Color(1.4, 0.92, 0.42),
    transparent: true,
    opacity: 0.30,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false
  });

  // 4. GLSL Volumetric HDR Flame Clusters (bloom naturally via UnrealBloomPass!)
  function addFlameCluster(x, y, z, scale = 1, lit = true, withLight = true, lightRange = 11.5) {
    const group = new T.Group();
    group.position.set(x, y, z);
    const f = new T.Mesh(flameGeo, flameMat);
    f.scale.set(1.16, 1.18, 1.16);
    const mid = new T.Mesh(flameGeo, flameMat);
    mid.scale.set(0.80, 0.94, 0.80);
    mid.position.set(0.04, 0.02, -0.02);
    mid.rotation.set(0.08, 1.4, -0.14);
    const core = new T.Mesh(flameGeo, flameMat);
    core.scale.set(0.48, 0.68, 0.48);
    core.rotation.y = 2.8;
    const tongue = new T.Mesh(flameGeo, flameMat);
    tongue.scale.set(0.60, 0.88, 0.60);
    tongue.position.set(-0.07, 0.04, 0.05);
    tongue.rotation.set(0.18, 0.5, 0.28);
    group.add(f, mid, core, tongue);
    group.scale.setScalar(scale);
    scene.add(group);

    let l = null;
    if (withLight) {
      l = new T.PointLight(0xff9f40, lit ? 17 * scale : 0, lightRange * scale, 2);
      l.position.set(x, y + 0.68 * scale, z);
      scene.add(l);
    }
    const glow = new T.Sprite(new T.SpriteMaterial({
      map: softTex,
      color: new T.Color(1.05, 0.48, 0.14),
      transparent: true,
      opacity: 0.16,
      blending: T.AdditiveBlending,
      depthWrite: false,
      toneMapped: false
    }));
    glow.position.set(x, y + 0.36 * scale, z);
    glow.scale.setScalar(4.0 * scale);
    scene.add(glow);

    group.visible = glow.visible = lit;
    const obj = { f: group, core, mid, tongue, l, glow, lit, scale, baseY: y };
    flames.push(obj);
    return obj;
  }

  function addBrazier(x, y, z, lit = true, withPost = true, scale = 1, withLight = true, dragonRibs = false) {
    if (withPost) {
      mesh(cyl, stoneDark, x, y - 1.24, z, 0.24, 0.28, 0.24);
      mesh(cyl, C.iron, x, y - 0.60, z, 0.068, 1.12, 0.068);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const strut = box(C.iron, x + Math.cos(a) * 0.14, y - 0.12, z + Math.sin(a) * 0.14, 0.032, 0.30, 0.032);
        strut.rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55);
      }
    }
    mesh(brazierBowlGeo, C.iron, x, y - 0.04, z, scale, scale, scale);
    if (dragonRibs) {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const ca = Math.cos(a), sa = Math.sin(a);
        const ribCurve = new T.QuadraticBezierCurve3(
          new T.Vector3(ca * 0.24 * scale, -0.02, sa * 0.24 * scale),
          new T.Vector3(ca * 0.52 * scale, 0.16 * scale, sa * 0.52 * scale),
          new T.Vector3(ca * 0.38 * scale, 0.44 * scale, sa * 0.38 * scale)
        );
        const rib = new T.Mesh(new T.TubeGeometry(ribCurve, 8, 0.034 * scale, 6, false), C.brass);
        rib.position.set(x, y, z);
        rib.castShadow = true;
        scene.add(rib);
      }
    }
    const bed = mesh(cyl12, emberBedMat, x, y + 0.18 * scale, z, 0.29 * scale, 0.03, 0.29 * scale, false);
    const obj = addFlameCluster(x, y + 0.17 * scale, z, scale * 0.94, lit, withLight);
    obj.bed = bed;
    bed.visible = lit;
    if (lit && scale >= 0.85) emberEmitters.push({ x, y: y + 0.28 * scale, z, ref: obj, rate: scale * 2.2 });
    return obj;
  }

  function addGothicLantern(x, y, z, withLight = false) {
    const g = new T.Group();
    g.position.set(x, y, z);
    const addP = (geo, m, px, py, pz, sx, sy, sz, cast = true) => {
      const o = new T.Mesh(geo, m);
      o.position.set(px, py, pz);
      o.scale.set(sx, sy, sz);
      o.castShadow = cast;
      g.add(o);
    };
    addP(cyl, C.iron, 0, 0.06, 0, 0.14, 0.12, 0.14);
    addP(cyl, C.iron, 0, 0.48, 0, 0.042, 0.78, 0.042);
    addP(cube, C.iron, 0, 0.88, 0, 0.26, 0.05, 0.26);
    addP(cube, C.lanternGlass, 0, 1.07, 0, 0.19, 0.30, 0.19, false);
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
    glow.scale.setScalar(2.2);
    scene.add(glow);
    if (withLight) {
      const l = new T.PointLight(0xffb45c, 12, 10, 2);
      l.position.set(x, y + 1.15, z);
      scene.add(l);
    }
  }

  function addHangingLantern(x, y, z) {
    box(C.iron, x, y + 0.16, z, 0.08, 0.03, 0.08, false);
    mesh(new T.OctahedronGeometry(0.075, 0), C.lanternGlass, x, y + 0.06, z, 0.9, 1.25, 0.9, false);
    const cap = mesh(new T.ConeGeometry(0.11, 0.09, 4), C.iron, x, y + 0.19, z, 1, 1, 1, false);
    cap.rotation.y = Math.PI / 4;
    const sp = new T.Sprite(winGlowMatSprite);
    sp.position.set(x, y + 0.06, z);
    sp.scale.setScalar(1.35);
    scene.add(sp);
  }

  // 5. Iconic Coiled-Sword Bonfire at Village Courtyard (-12, 9.6)
  {
    const { x, z } = WORLD.bonfire;
    mesh(cyl16, mat(0x3a3632), x, 0.08, z, 1.18, 0.16, 1.18, false);
    mesh(new T.ConeGeometry(0.76, 0.42, 12), mat(0x4b4640), x, 0.22, z, 1, 1, 1, true);
    mesh(cyl16, emberBedMat, x, 0.18, z, 0.70, 0.05, 0.70, false);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const r = mesh(rockGeo, stoneDark, x + Math.cos(a) * 0.86, 0.14, z + Math.sin(a) * 0.86, 0.22, 0.15, 0.20);
      r.rotation.set(rnd() * 0.4, a, rnd() * 0.3);
    }
    const boneMat = mat(0xc9bea7, { roughness: 0.85 });
    for (let i = 0; i < 5; i++) {
      const a = i * 1.25 + 0.4;
      const bone = box(boneMat, x + Math.cos(a) * 0.42, 0.24, z + Math.sin(a) * 0.42, 0.34, 0.045, 0.045);
      bone.rotation.set(0.3, a + 0.6, 0.35);
      if (i % 2 === 0) {
        mesh(new T.SphereGeometry(0.085, 8, 7), boneMat, x + Math.cos(a + 0.3) * 0.56, 0.22, z + Math.sin(a + 0.3) * 0.56, 1.0, 0.88, 1.12);
      }
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI;
      const log = mesh(cyl, mat(0x231a15), x, 0.20, z, 0.068, 1.05, 0.068);
      log.rotation.set(Math.PI / 2 - 0.32, a, 0.25);
    }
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
    const coil = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(helixPts), 40, 0.024, 6, false), C.rustEdge);
    coil.castShadow = true;
    sw.add(coil);
    const coreBlade = new T.Mesh(new T.CylinderGeometry(0.015, 0.036, 1.28, 6), C.iron);
    coreBlade.position.y = 0.64;
    sw.add(coreBlade);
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

    const bf = addFlameCluster(x, 0.24, z, 1.25, true, true, 13.5);
    emberEmitters.push({ x, y: 0.42, z, ref: bf, rate: 5.8 });
    obstacles.push({ x, z, r: 0.68 });
  }

  // 6. Stone Village Well with iron-chain bucket & slate A-frame roof (-12, 13.0)
  {
    const wx = -12.0, wz = 13.0;
    mesh(cyl12, stoneDark, wx, 0.08, wz, 0.86, 0.16, 0.86, false);
    mesh(cyl12, stone, wx, 0.46, wz, 0.66, 0.62, 0.66);
    mesh(new T.TorusGeometry(0.62, 0.095, 8, 14), stoneLight, wx, 0.78, wz, 1, 1, 1).rotation.x = Math.PI / 2;
    mesh(cyl12, mat(0x1b3842, { roughness: 0.14, metalness: 0.5, envMapIntensity: 0.9 }), wx, 0.66, wz, 0.54, 0.06, 0.54, false);
    for (const s of [-1, 1]) {
      box(timberDark, wx + s * 0.58, 1.38, wz, 0.11, 1.22, 0.11);
      const rPlane = box(roofMat, wx, 2.08, wz + s * 0.34, 1.56, 0.08, 0.86);
      rPlane.rotation.x = s * 0.64;
    }
    box(timberDark, wx, 2.34, wz, 1.62, 0.10, 0.10);
    mesh(cyl, timber, wx, 1.52, wz, 0.045, 1.18, 0.045).rotation.z = Math.PI / 2;
    // Linked iron chain down to bucket
    for (let i = 0; i < 10; i++) {
      const lk = mesh(smallChainGeo, C.iron, wx, 1.48 - i * 0.048, wz, 1, 1.15, 1, false);
      lk.rotation.y = (i % 2) * (Math.PI / 2);
    }
    mesh(barrelGeo, timber, wx, 0.78, wz, 0.62, 0.42, 0.62);
    obstacles.push({ x: wx, z: wz, r: 0.74 });
  }

  // Storytelling prop helpers: barrel, burlap sack, firewood pile, broken spoked hand-cart
  const addBarrel = (x, z, scale = 1) => {
    mesh(barrelGeo, timber, x, 0, z, scale, scale, scale);
    for (const hy of [0.14, 0.48]) {
      const hoop = mesh(new T.TorusGeometry(0.24 * scale, 0.015 * scale, 6, 12), C.iron, x, hy * scale, z, 1, 1, 1, false);
      hoop.rotation.x = Math.PI / 2;
    }
  };
  const addSack = (x, z, scale = 1, ry = 0) => {
    const s = mesh(sackGeo, linenMat, x, 0, z, scale * 0.92, scale * 0.88, scale);
    s.rotation.y = ry;
    const tie = mesh(new T.TorusGeometry(0.11 * scale, 0.012 * scale, 5, 10), timberDark, x, 0.42 * scale, z, 1, 1, 1, false);
    tie.rotation.x = Math.PI / 2;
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
  // Broken wooden hand-cart nestled between western cottages (-14.55, 10.45)
  {
    const cx = -14.55, cz = 10.45;
    const cg = new T.Group();
    cg.position.set(cx, 0.42, cz);
    cg.rotation.set(0.14, 0.58, -0.18);
    const bed = new T.Mesh(cube, timber);
    bed.scale.set(1.05, 0.07, 0.78);
    bed.castShadow = true;
    cg.add(bed);
    for (const sz of [-0.36, 0.36]) {
      const rail = new T.Mesh(cube, timberDark);
      rail.position.set(0, 0.18, sz);
      rail.scale.set(1.08, 0.28, 0.06);
      rail.castShadow = true;
      cg.add(rail);
      const shaft = new T.Mesh(cube, timberDark);
      shaft.position.set(0.88, -0.04, sz * 0.72);
      shaft.scale.set(0.76, 0.06, 0.06);
      shaft.rotation.z = -0.22;
      cg.add(shaft);
      const wh = new T.Group();
      wh.position.set(-0.08, -0.06, sz * 1.24);
      if (sz < 0) { wh.position.set(-0.22, -0.34, sz * 1.65); wh.rotation.x = 1.28; } // detached broken wheel!
      const rim = new T.Mesh(wheelRimGeo, timberDark);
      rim.castShadow = true;
      wh.add(rim);
      for (let sp = 0; sp < 4; sp++) {
        const spoke = new T.Mesh(cube, timber);
        spoke.scale.set(0.86, 0.036, 0.036);
        spoke.rotation.z = (sp / 4) * Math.PI;
        wh.add(spoke);
      }
      cg.add(wh);
    }
    scene.add(cg);
    addSack(cx - 0.12, cz + 0.06, 0.72, 0.4);
    obstacles.push({ x: cx, z: cz, r: 0.68 });
  }

  // Wooden signpost at village-lane / main-road T-junction with hanging glowing lantern!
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
    // Wrought-iron lantern bracket arm + warm hanging beacon lantern
    box(C.iron, sx - 0.24, 1.98, sz, 0.48, 0.04, 0.04, false);
    addHangingLantern(sx - 0.44, 1.72, sz);
    mesh(new T.OctahedronGeometry(0.105, 0), C.lanternGlass, sx - 0.44, 1.78, sz, 0.95, 1.35, 0.95, false);
    const signLight = new T.PointLight(0xffb45c, 6.2, 6.2, 2);
    signLight.position.set(sx - 0.44, 1.82, sz);
    scene.add(signLight);
    obstacles.push({ x: sx, z: sz, r: 0.24 });
  }

  // 7. Sculpted Half-Timbered Tudor Village Cottages (flared concave roofs, corbels, flower boxes, porch lantern, finials)
  const houses = [
    [-8.4, 7.2, 3.1, 2.5],
    [-15.6, 7.2, 3.7, 2.9],
    [-8.4, 13.5, 3.5, 3.2],
    [-15.6, 13.9, 3.0, 2.9]
  ];
  const slates = [];
  const timberBits = [];
  const ironBits = [];

  for (let hi = 0; hi < houses.length; hi++) {
    const [x, z, w, d] = houses[hi];
    box(stoneDark, x, 0.18, z, w + 0.34, 0.36, d + 0.34);
    box(stone, x, 0.50, z, w + 0.18, 0.34, d + 0.18);
    box(plaster, x, 1.46, z, w, 1.62, d);

    // Corner timber posts, quoins, X-brace framing & overhanging jetty corbels
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        timberBits.push({ x: x + sx * (w / 2 + 0.02), y: 1.46, z: z + sz * (d / 2 + 0.02), sx: 0.15, sy: 1.66, sz: 0.15, col: '#86684a' });
        box(stoneLight, x + sx * (w / 2 + 0.06), 0.38, z + sz * (d / 2 + 0.06), 0.24, 0.36, 0.24);
      }
      timberBits.push({ x: x + sx * (w / 2 + 0.04), y: 0.72, z, sx: 0.09, sy: 0.11, sz: d + 0.08, col: '#86684a' });
      timberBits.push({ x: x + sx * (w / 2 + 0.04), y: 1.50, z, sx: 0.09, sy: 0.10, sz: d + 0.08, col: '#86684a' });
      timberBits.push({ x: x + sx * (w / 2 + 0.07), y: 2.24, z, sx: 0.16, sy: 0.13, sz: d + 0.14, col: '#74593e' });
      timberBits.push({ x: x + sx * (w / 2 + 0.04), y: 1.46, z, sx: 0.09, sy: 1.58, sz: 0.11, col: '#86684a' });
      for (const sz of [-1, 1]) {
        timberBits.push({ x: x + sx * (w / 2 + 0.04), y: 1.12, z: z + sz * (d * 0.24), sx: 0.07, sy: 0.96, sz: 0.08, rx: sz * 0.62, col: '#86684a' });
      }
      // Carved jetty corbel brackets along eaves
      for (let cz = z - d * 0.36; cz <= z + d * 0.38; cz += d * 0.36) {
        timberBits.push({ x: x + sx * (w / 2 + 0.10), y: 2.10, z: cz, sx: 0.16, sy: 0.22, sz: 0.09, rz: sx * 0.42, col: '#5a432e' });
      }
    }
    for (const sz of [-1, 1]) {
      timberBits.push({ x, y: 0.72, z: z + sz * (d / 2 + 0.04), sx: w + 0.08, sy: 0.11, sz: 0.09, col: '#86684a' });
      timberBits.push({ x, y: 1.50, z: z + sz * (d / 2 + 0.04), sx: w + 0.08, sy: 0.10, sz: 0.09, col: '#86684a' });
      timberBits.push({ x, y: 2.24, z: z + sz * (d / 2 + 0.07), sx: w + 0.14, sy: 0.13, sz: 0.16, col: '#74593e' });
      for (const sx of [-0.22, 0.22]) {
        timberBits.push({ x: x + sx * w, y: 1.46, z: z + sz * (d / 2 + 0.04), sx: 0.10, sy: 1.56, sz: 0.09, col: '#86684a' });
      }
    }

    // Concave flared gothic-Tudor roof & matching curved plaster gables
    const ridgeH = w * 0.40;
    const halfSpan = w * 0.5 + 0.44;
    const roofD = d + 0.80;
    const roofBaseY = 2.24;

    const gableShape = new T.Shape();
    for (let i = -6; i <= 6; i++) {
      const t = Math.abs(i) / 6;
      const gx = Math.sign(i) * t * (w * 0.5);
      const gy = Math.max(0, roofProfileY(t * (w * 0.5 / halfSpan), ridgeH));
      if (i === -6) gableShape.moveTo(gx, 0);
      gableShape.lineTo(gx, gy);
    }
    gableShape.lineTo(w * 0.5, 0);
    gableShape.closePath();
    const gableGeo = new T.ExtrudeGeometry(gableShape, { depth: 0.08, bevelEnabled: false });

    for (const sz of [-1, 1]) {
      const g = new T.Mesh(gableGeo, plaster);
      g.position.set(x, roofBaseY, z + sz * (d / 2) - 0.04);
      g.castShadow = true;
      g.receiveShadow = true;
      scene.add(g);
      timberBits.push({ x, y: roofBaseY + ridgeH * 0.46, z: z + sz * (d / 2 + 0.04), sx: 0.11, sy: ridgeH * 0.9, sz: 0.09, col: '#86684a' });
      // Spiked wrought-iron gable finial at ridge end
      ironBits.push({ x, y: roofBaseY + ridgeH + 0.34, z: z + sz * (roofD / 2 + 0.02), sx: 0.04, sy: 0.52, sz: 0.04, col: '#2a3036' });
      ironBits.push({ x, y: roofBaseY + ridgeH + 0.44, z: z + sz * (roofD / 2 + 0.02), sx: 0.20, sy: 0.036, sz: 0.036, col: '#2a3036' });
    }

    const roofShell = new T.Mesh(makeFlaredRoofGeo(halfSpan, ridgeH, roofD), roofMat);
    roofShell.position.set(x, roofBaseY, z);
    roofShell.castShadow = true;
    roofShell.receiveShadow = true;
    scene.add(roofShell);

    // Overlapping instanced weathered slate shingles hugging the concave roof flare!
    const rows = 7;
    const cols = Math.ceil(roofD / 0.32);
    for (const sx of [-1, 1]) {
      for (let j = 0; j < rows; j++) {
        const t = (j + 0.5) / rows;
        const tNext = Math.min(1, t + 0.08);
        const rx = sx * t * halfSpan;
        const ry = roofBaseY + roofProfileY(t, ridgeH) + 0.125;
        const dy = roofProfileY(tNext, ridgeH) - roofProfileY(t, ridgeH);
        const dx = (tNext - t) * halfSpan;
        const localPitch = Math.atan2(-dy, dx);
        for (let k = 0; k < cols; k++) {
          const isMoss = dr() < 0.07;
          slates.push({
            x: x + rx + (dr() - 0.5) * 0.02,
            y: ry + (dr() - 0.5) * 0.008,
            z: z - roofD / 2 + (k + 0.5) * (roofD / cols) + (j % 2) * 0.08 + (dr() - 0.5) * 0.02,
            sx: (halfSpan / rows) * (1.16 + (dr() - 0.5) * 0.08),
            sy: 0.032,
            sz: 0.28 + (dr() - 0.5) * 0.04,
            rx: (dr() - 0.5) * 0.05,
            ry: (dr() - 0.5) * 0.05,
            rz: -sx * (localPitch + 0.04 + (dr() - 0.5) * 0.04),
            col: isMoss ? '#404f36' : ['#3d4650', '#363f48', '#46505b', '#333b44'][Math.floor(dr() * 4)]
          });
        }
      }
      // Exposed rafter tails along flared eaves
      for (let rz = z - d / 2; rz <= z + d / 2; rz += 0.58) {
        timberBits.push({ x: x + sx * (halfSpan - 0.08), y: roofBaseY - 0.12, z: rz, sx: 0.26, sy: 0.075, sz: 0.075, rz: -sx * 0.22, col: '#402e1f' });
      }
    }
    box(stoneDark, x, roofBaseY + ridgeH + 0.16, z, 0.20, 0.15, roofD + 0.06);

    // Roof dormer facing camera (+X) on larger cottages with proud timber framing
    if (w >= 3.4) {
      const dyBase = roofBaseY + ridgeH * 0.52 + 0.18;
      box(plaster, x + w * 0.30, dyBase, z, 0.78, 0.60, 0.80);
      for (const sz of [-1, 1]) {
        const drf = box(roofMat, x + w * 0.34, dyBase + 0.38, z + sz * 0.27, 0.94, 0.07, 0.64);
        drf.rotation.x = sz * 0.58;
        timberBits.push({ x: x + w * 0.30 + 0.38, y: dyBase, z: z + sz * 0.38, sx: 0.06, sy: 0.62, sz: 0.06, col: '#5a432e' });
      }
      box(timberDark, x + w * 0.30 + 0.40, dyBase, z, 0.05, 0.44, 0.46, false);
      box(winGlowMat, x + w * 0.30 + 0.43, dyBase, z, 0.025, 0.36, 0.38, false);
      ironBits.push({ x: x + w * 0.30 + 0.46, y: dyBase + 0.64, z, sx: 0.03, sy: 0.26, sz: 0.03, col: '#2a3036' });
    }

    // Arched recessed front door (+Z) with stone frame, iron hinges, brass knocker & hanging porch lantern
    const fz = z + d / 2;
    box(stoneLight, x, 0.11, fz + 0.28, 1.08, 0.22, 0.50);
    box(stoneLight, x, 0.90, fz + 0.03, 0.88, 1.50, 0.10);
    box(timber, x, 0.86, fz + 0.065, 0.64, 1.38, 0.07);
    box(C.iron, x - 0.14, 1.18, fz + 0.11, 0.32, 0.04, 0.02, false);
    box(C.iron, x - 0.14, 0.56, fz + 0.11, 0.32, 0.04, 0.02, false);
    mesh(new T.TorusGeometry(0.04, 0.01, 5, 10), C.brass, x + 0.20, 0.86, fz + 0.11, 1, 1, 1, false);
    const awning = box(roofMat, x, 1.72, fz + 0.28, 1.12, 0.07, 0.52);
    awning.rotation.x = 0.42;
    addHangingLantern(x + 0.52, 1.48, fz + 0.24);

    // HDR leaded-glass mullioned windows + hinged shutters + heather flower boxes
    const addWindow = (wx, wy, wz, rotY, withBox = true) => {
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
      wp(timberDark, 0, 0, 0.02, 0.56, 0.66, 0.06, true);
      wp(stoneLight, 0, -0.35, 0.07, 0.64, 0.08, 0.14, true);
      wp(timberDark, 0, 0.35, 0.06, 0.64, 0.08, 0.12, true);
      wp(winGlowMat, 0, 0, 0.048, 0.42, 0.52, 0.02);
      wp(timberDark, 0, 0, 0.062, 0.045, 0.54, 0.02);
      wp(timberDark, 0, 0, 0.062, 0.44, 0.045, 0.02);
      for (const s of [-1, 1]) {
        const sh = new T.Mesh(cube, timber);
        sh.scale.set(0.20, 0.58, 0.035);
        sh.position.set(s * 0.37, 0, 0.07);
        sh.rotation.y = -s * 0.28;
        sh.castShadow = true;
        wg.add(sh);
      }
      if (withBox) {
        wp(timberDark, 0, -0.46, 0.10, 0.54, 0.12, 0.14, true);
        wp(mat(0x3a4d2c), 0, -0.38, 0.10, 0.48, 0.07, 0.12);
        wp(mat(0x7c485e), -0.14, -0.35, 0.11, 0.10, 0.06, 0.09);
        wp(mat(0x9a6042), 0.12, -0.35, 0.11, 0.11, 0.06, 0.09);
      }
      scene.add(wg);
      const sp = new T.Sprite(winGlowMatSprite);
      sp.position.set(wx + Math.sin(rotY) * 0.24, wy, wz + Math.cos(rotY) * 0.24);
      sp.scale.setScalar(1.8);
      scene.add(sp);
    };
    addWindow(x - w * 0.34, 1.48, fz, 0, true);
    addWindow(x + w * 0.34, 1.48, fz, 0, true);
    const sideDir = x < -12 ? 1 : -1;
    addWindow(x + sideDir * (w / 2), 1.48, z, sideDir * (Math.PI / 2), hi % 2 === 0);

    // Crooked stepped stone chimney with twin terracotta pots & smoke emitter
    const chX = x + (hi % 2 ? -w * 0.28 : w * 0.28);
    const chZ = z - d * 0.16;
    const chTop = roofBaseY + ridgeH + 0.68;
    const ch = box(stoneDark, chX, chTop - 0.58, chZ, 0.48, 1.22, 0.48);
    ch.rotation.z = hi % 2 ? 0.04 : -0.04;
    box(stoneLight, chX, chTop + 0.04, chZ, 0.62, 0.14, 0.62);
    mesh(cyl, clayMat, chX - 0.12, chTop + 0.22, chZ, 0.10, 0.28, 0.10);
    mesh(cyl, clayMat, chX + 0.13, chTop + 0.20, chZ + 0.02, 0.09, 0.24, 0.09);
    smokeEmitters.push({ x: chX - 0.12, y: chTop + 0.38, z: chZ, phase: hi * 1.7 });

    // Snug storytelling props: barrels, burlap sacks & firewood
    addBarrel(x + w * 0.5 + 0.28, z - d * 0.22, 0.95);
    addSack(x + w * 0.5 + 0.34, z + d * 0.12, 0.85, hi * 1.1);
    if (hi % 2 === 0) addBarrel(x + w * 0.5 + 0.62, z - d * 0.08, 0.78);
    addFirewood(x - w * 0.5 - 0.34, z + d * 0.2, Math.PI / 2);

    obstacles.push({ x, z, r: Math.max(w, d) * 0.51 });
  }

  // 8. Mossy Stone Boundary Wall + Spiked Wrought-Iron Railings + Open Gate at x = -12 (z = 4.1)
  for (const [x0, x1] of [[-17.2, -13.55], [-10.45, -6.2]]) {
    const cx = (x0 + x1) * 0.5;
    const len = x1 - x0;
    box(stoneDark, cx, 0.26, 4.1, len, 0.52, 0.32);
    box(stoneLight, cx, 0.56, 4.1, len + 0.08, 0.10, 0.40);
    ironBits.push({ x: cx, y: 1.08, z: 4.1, sx: len, sy: 0.045, sz: 0.045, col: '#252a30' });
    ironBits.push({ x: cx, y: 0.74, z: 4.1, sx: len, sy: 0.04, sz: 0.04, col: '#252a30' });
    for (let px = x0 + 0.16; px <= x1 - 0.14; px += 0.30) {
      ironBits.push({ x: px, y: 0.92, z: 4.1, sx: 0.032, sy: 0.68, sz: 0.032, col: '#2a3036' });
    }
  }
  for (const gx of [-13.38, -10.62]) {
    box(stoneDark, gx, 0.62, 4.1, 0.56, 1.24, 0.56);
    box(stoneLight, gx, 1.28, 4.1, 0.66, 0.14, 0.66);
    addGothicLantern(gx, 1.35, 4.1, gx < -12);
  }

  // 9. True Arched Masonry Stone Bridge (渡鴉石橋) with voussoirs, cutwaters, 4 raven finials, 4 lanterns & hanging ivy!
  {
    const span = new T.Mesh(bridgeArchGeo, stone);
    span.castShadow = true;
    span.receiveShadow = true;
    scene.add(span);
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
      // Hanging ivy vines draped along bridge spandrel walls
      const ivyMat = mat(0x2f4329, { roughness: 0.94 });
      for (const ix of [-2.25, -1.65, 1.45, 2.15]) {
        const len = 0.42 + dr() * 0.34;
        const ivy = box(ivyMat, ix, 0.34 - len * 0.5, sz * 1.01, 0.24, len, 0.06, false);
        ivy.rotation.z = (dr() - 0.5) * 0.18;
      }
    }
    for (const side of [-1, 1]) {
      const ramp = box(stone, side * 3.06, 0.11, 0, 0.76, 0.22, 2.86);
      ramp.rotation.z = -side * 0.34;
      for (const sz of [-1.52, 1.52]) {
        const pier = box(stoneDark, side * 2.08, -0.18, sz, 0.62, 0.92, 0.62);
        pier.rotation.y = Math.PI / 4;
      }
    }
    for (const sz of [-1.44, 1.44]) {
      box(stoneDark, 0, 0.50, sz, 5.4, 0.16, 0.30);
      box(stoneLight, 0, 0.88, sz, 5.5, 0.11, 0.36);
      for (let bx = -2.25; bx <= 2.25; bx += 0.50) {
        mesh(cyl, stone, bx, 0.69, sz, 0.085, 0.28, 0.085);
      }
      // 4 sculpted stone raven finials perched on mid-bridge piers
      for (const rx of [-1.25, 1.25]) {
        box(stoneDark, rx, 0.72, sz, 0.34, 0.46, 0.38);
        addStoneRaven(scene, stoneDark, stoneLight, rx, 0.94, sz, rx < 0 ? -Math.PI / 2 : Math.PI / 2);
      }
      for (const px of [-2.85, 2.85]) {
        box(stoneDark, px, 0.68, sz, 0.52, 0.98, 0.50);
        box(stoneLight, px, 1.21, sz, 0.62, 0.12, 0.60);
        addGothicLantern(px, 1.27, sz, (px < 0 && sz < 0) || (px > 0 && sz > 0));
      }
    }
  }

  // 10. Eastern Boss Plaza (古石廣場 at 10.5, 0, r = 5.2) with full PBR rune mosaic, fluted columns & dwarf walls
  {
    const { x: px, z: pz, r: pr } = WORLD.plaza;
    const plazaMat = mat(0xcfcab8, { ...pbrOpts(plazaPBR, 1.35), envMapIntensity: 0.44 });
    mesh(cyl16, stoneDark, px, 0.01, pz, pr + 0.55, 0.03, pr + 0.55, false);
    const disc = new T.Mesh(new T.CylinderGeometry(pr + 0.2, pr + 0.28, 0.04, 36), [stoneDark, plazaMat, stoneDark]);
    disc.position.set(px, 0.025, pz);
    disc.receiveShadow = true;
    scene.add(disc);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const cx = px + Math.cos(a) * (pr - 0.15);
      const cz = pz + Math.sin(a) * (pr - 0.15);
      if (Math.abs(cz) < 1.9 && cx < px) continue; // wide West entrance (i=4)
      if (Math.abs(cx - px) < 1.9 && cz > pz) continue; // wide South entrance (i=2)
      const isTall = i === 1 || i === 3 || i === 5 || i === 7;
      const h = isTall ? 2.68 : 1.48;
      box(stoneDark, cx, 0.20, cz, 1.04, 0.34, 1.04);
      const baseTorus = mesh(new T.TorusGeometry(0.39, 0.08, 7, 14), stoneLight, cx, 0.42, cz, 1, 1, 1);
      baseTorus.rotation.x = Math.PI / 2;
      const shaft = mesh(isTall ? colGeo : colBrokenGeo, stone, cx, 0.42 + h / 2, cz, 1, h, 1);
      shaft.rotation.y = a;
      if (isTall) {
        box(stoneLight, cx, 0.42 + h + 0.12, cz, 0.96, 0.22, 0.96);
        box(stoneDark, cx, 0.42 + h + 0.26, cz, 0.78, 0.10, 0.78);
        addBrazier(cx, 0.42 + h + 0.34, cz, true, false, 0.94, i === 1 || i === 5);
      }
      obstacles.push({ x: cx, z: cz, r: 0.58 });
    }
    // Cracked low dwarf-wall segments bridging non-entrance northern/eastern bays
    for (const [i0, i1] of [[5, 6], [6, 7], [7, 0], [0, 1]]) {
      const a0 = (i0 / 8) * Math.PI * 2;
      const a1 = (i1 / 8) * Math.PI * 2;
      const am = (a0 + a1) * 0.5 + (i0 === 7 ? Math.PI : 0);
      const wx = px + Math.cos(am) * (pr - 0.15);
      const wz = pz + Math.sin(am) * (pr - 0.15);
      const wBody = box(stoneDark, wx, 0.32, wz, 0.36, 0.64, 2.25);
      wBody.rotation.y = -am;
      const wCap = box(stoneLight, wx, 0.68, wz, 0.44, 0.10, 2.10);
      wCap.rotation.y = -am;
      obstacles.push({ x: wx, z: wz, r: 0.52 });
    }
    for (const [fx, fz, ry] of [[15.3, -4.6, 0.7], [16.1, 3.6, -0.5]]) {
      const drum = mesh(colBrokenGeo, stone, fx, 0.36, fz, 0.95, 1.35, 0.95);
      drum.rotation.set(Math.PI / 2, ry, 0.3);
      obstacles.push({ x: fx, z: fz, r: 0.62 });
    }
    for (const bz of [-2.15, 2.15]) {
      mesh(cyl, C.iron, 6.0, 1.65, bz, 0.055, 3.3, 0.055);
      box(C.iron, 6.0, 3.05, bz, 0.06, 0.06, 0.72);
      const bData = makeBannerGeo(0.58, 1.48);
      const bm = new T.Mesh(bData.geo, C.redCloth);
      bm.position.set(6.0, 3.02, bz);
      bm.rotation.y = Math.PI / 2;
      bm.castShadow = true;
      scene.add(bm);
      banners.push({ mesh: bm, ...bData, phase: bz });
      obstacles.push({ x: 6.0, z: bz, r: 0.22 });
    }
  }

  // 11. Battlemented Gothic Watchtower (守望烽火塔) — preserves exact WORLD.tower & stairs collision!
  const { x: tx, z: tz, topY } = WORLD.tower;
  const { zStart, zEnd } = WORLD.stairs;
  box(stoneDark, tx, 0.38, tz, 3.65, 0.76, 3.65);
  box(stone, tx, topY / 2 + 0.05, tz, 3.18, topY - 0.12, 3.18);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      // Battered corner buttresses flush within tower outer collision footprint
      box(stoneDark, tx + sx * 1.56, 0.95, tz + sz * 1.56, 0.52, 1.90, 0.52);
      for (let q = 0; q < 6; q++) {
        const alt = q % 2 === 0;
        box(stoneLight, tx + sx * 1.56, 0.92 + q * 0.38, tz + sz * 1.56, alt ? 0.36 : 0.24, 0.28, alt ? 0.24 : 0.36);
      }
    }
  }
  // Recessed pointed lancet windows + iron-studded arched door on south face
  for (const side of [-1, 1]) {
    box(darkRecess, tx + side * 1.60, 1.95, tz, 0.08, 0.88, 0.18, false);
    box(darkRecess, tx + side * 1.60, 2.08, tz, 0.08, 0.10, 0.44, false);
    box(stoneLight, tx + side * 1.60, 1.48, tz, 0.16, 0.09, 0.38, false);
    box(stoneLight, tx + side * 1.60, 2.42, tz, 0.14, 0.14, 0.28, false);
  }
  box(stoneLight, tx, 0.92, tz + 1.61, 0.94, 1.44, 0.12);
  box(timberDark, tx, 0.88, tz + 1.65, 0.72, 1.32, 0.08);
  box(C.iron, tx, 1.18, tz + 1.70, 0.68, 0.05, 0.03, false);
  box(C.iron, tx, 0.62, tz + 1.70, 0.68, 0.05, 0.03, false);
  box(darkRecess, tx, 2.15, tz + 1.60, 0.18, 0.68, 0.08, false);
  // Draped swaying crimson wall banner on West face
  {
    box(C.iron, tx - 1.68, 2.75, tz, 0.08, 0.06, 0.92);
    const wb = makeBannerGeo(0.76, 1.85);
    const wbm = new T.Mesh(wb.geo, C.redCloth);
    wbm.position.set(tx - 1.68, 2.72, tz);
    wbm.rotation.y = -Math.PI / 2;
    wbm.castShadow = true;
    scene.add(wbm);
    banners.push({ mesh: wbm, ...wb, phase: 4.2 });
  }
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    for (const s of [-1, 1]) {
      box(stoneDark, tx + i * 0.44, topY - 0.30, tz + s * 1.68, 0.16, 0.28, 0.28);
      box(stoneDark, tx + s * 1.68, topY - 0.30, tz + i * 0.44, 0.28, 0.28, 0.16);
    }
  }
  box(stoneLight, tx, topY - 0.11, tz, 3.68, 0.22, 3.68);
  for (let ix = -1; ix <= 1; ix++) {
    for (let iz = -1; iz <= 1; iz++) {
      if ((ix === 0 && iz === 0) || (ix === 0 && iz === -1)) continue; // KEEP open north stair exit!
      box(stone, tx + ix * 1.46, topY + 0.34, tz + iz * 1.46, 0.64, 0.68, 0.64);
      box(stoneLight, tx + ix * 1.46, topY + 0.72, tz + iz * 1.46, 0.74, 0.10, 0.74);
    }
  }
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
  addBrazier(tx - 1.28, 1.55, zStart - 0.05, true, true, 0.88, false);
  addBrazier(tx + 1.28, 1.55, zStart - 0.05, true, true, 0.88, true);

  // Monumental dragon-ribbed Great Beacon Cauldron
  mesh(cyl12, stoneDark, tx, topY + 0.14, tz + 0.1, 0.68, 0.28, 0.68);
  const beacon = addBrazier(tx, topY + 0.34, tz + 0.1, false, false, 1.75, true, true);
  emberEmitters.push({ x: tx, y: topY + 0.85, z: tz + 0.1, ref: beacon, rate: 7.8 });

  // 12. 2 Gothic Pointed-Arch Ember Relic Shrines with apex tracery, stone crosses & 3 counter-rotating brass armillary rings
  const relicMeshes = [];
  const relicRingGeo = new T.TorusGeometry(0.42, 0.026, 7, 24);
  for (const rel of WORLD.relics) {
    mesh(cyl12, stoneDark, rel.x, 0.035, rel.z, 1.78, 0.07, 1.78, false);
    mesh(cyl12, stone, rel.x, 0.085, rel.z, 1.26, 0.06, 1.26, false);
    const arch = new T.Mesh(gothicArchGeo, stone);
    arch.position.set(rel.x, 0.18, rel.z - 0.72);
    arch.castShadow = true;
    arch.receiveShadow = true;
    scene.add(arch);
    // Pierced rose/trefoil tracery ring inside arch apex + finial cross
    mesh(new T.TorusGeometry(0.30, 0.048, 7, 18), stoneLight, rel.x, 2.52, rel.z - 0.72, 1, 1, 1, true);
    box(stoneLight, rel.x, 3.74, rel.z - 0.72, 0.11, 0.56, 0.11);
    box(stoneLight, rel.x, 3.84, rel.z - 0.72, 0.34, 0.10, 0.11);
    obstacles.push({ x: rel.x - 1.08, z: rel.z - 0.72, r: 0.38 });
    obstacles.push({ x: rel.x + 1.08, z: rel.z - 0.72, r: 0.38 });
    box(stoneDark, rel.x, 0.60, rel.z, 0.72, 0.62, 0.72);
    box(stoneLight, rel.x, 0.94, rel.z, 0.88, 0.10, 0.88);
    // Leaning mossy gravestones & weathered stone cross
    for (const s of [-1, 1]) {
      const gs = box(stoneDark, rel.x + s * 1.98, 0.42, rel.z + 0.65, 0.44, 0.82, 0.12);
      gs.rotation.set(0.12, -s * 0.45, s * 0.18);
    }
    const cx = rel.x - 2.15, cz = rel.z - 1.05;
    const sc1 = box(stoneDark, cx, 0.56, cz, 0.14, 1.12, 0.14);
    sc1.rotation.z = 0.12;
    const sc2 = box(stoneDark, cx - 0.03, 0.82, cz, 0.52, 0.13, 0.14);
    sc2.rotation.z = 0.12;

    const crystal = new T.Mesh(new T.OctahedronGeometry(0.26, 0), C.relicGold);
    crystal.position.set(rel.x, 1.58, rel.z);
    const ring1 = new T.Mesh(relicRingGeo, C.brass);
    const ring2 = new T.Mesh(relicRingGeo, C.brass);
    ring2.scale.setScalar(1.22);
    ring2.rotation.x = Math.PI / 2;
    const ring3 = new T.Mesh(relicRingGeo, C.rivet);
    ring3.scale.setScalar(1.44);
    ring3.rotation.y = Math.PI / 3;
    crystal.add(ring1, ring2, ring3);
    scene.add(crystal);
    const halo = new T.Sprite(new T.SpriteMaterial({
      map: softTex,
      color: new T.Color(1.45, 1.05, 0.42),
      transparent: true,
      opacity: 0.54,
      blending: T.AdditiveBlending,
      depthWrite: false,
      toneMapped: false
    }));
    halo.position.set(rel.x, 1.58, rel.z);
    halo.scale.setScalar(2.6);
    scene.add(halo);
    relicMeshes.push({ def: rel, crystal, ring1, ring2, ring3, halo, collected: false });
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

  // 13. Tightly-fitted organic beveled flagstone paths (PBR normal/roughness sheen!)
  const paving = [];
  const paveCols = ['#847e6e', '#928c7a', '#747264', '#888272', '#6b6a5e'];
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
  for (let i = 0; i < 24; i++) {
    const t = i / 24;
    if (dr() < t * 0.45) continue;
    addStone(-14.5 - t * 4.4 + (dr() - 0.5) * 0.45, (dr() - 0.5) * (2.3 - t * 1.15), 0.36 + dr() * 0.28, 0.34 + dr() * 0.24);
  }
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
  for (let z = 4.9; z <= 7.6; z += 0.52) {
    for (let j = -1.5; j <= 1.5; j += 1) {
      addStone(tx + j * 0.52 + (dr() - 0.5) * 0.14, z + (dr() - 0.5) * 0.14, 0.54 + dr() * 0.18, 0.50 + dr() * 0.18);
    }
  }
  for (let x = -2.45; x <= 2.45; x += 0.52) {
    for (let z = -0.95; z <= 0.95; z += 0.52) {
      addStone(x + (dr() - 0.5) * 0.08, z + (dr() - 0.5) * 0.08, 0.56, 0.54, 0.43);
    }
  }
  instances(flagGeo, flagInstMat, paving, false);

  // Riverbank rocks, reeds & cattails
  const rocks = [];
  const reeds = [];
  const cattails = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 64; i++) {
      const z = -36 + i * 1.15;
      if (Math.abs(z) < 1.95) continue;
      rocks.push({
        x: side * (2.15 + rnd() * 0.72),
        y: -0.10,
        z,
        sx: 0.24 + rnd() * 0.52,
        sy: 0.18 + rnd() * 0.28,
        sz: 0.28 + rnd() * 0.58,
        ry: rnd() * 6.28,
        col: rnd() < 0.35 ? '#5c664a' : rnd() < 0.65 ? '#7c8075' : '#63675e'
      });
      if (rnd() < 0.34) {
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

  // 14. 7-Tier Wind-Swaying Nordic Spruce Trees (with AO lower-tier shading) + Gnarled Moss-Draped Dead Trees
  const trunks = [];
  const roots = [];
  const whorls = [];
  const mossWisps = [];
  const cLower = new T.Color();
  const cUpper = new T.Color();
  const cMix = new T.Color();
  const upperPalette = ['#385233', '#435c38', '#2c4435', '#3e5434', '#4a5d3a'];

  const spawnTree = (x, z, outer = false) => {
    const gy = getTerrainY(x, z);
    const isDead = !outer && rnd() < 0.18;
    const h = (outer ? 4.8 : 3.4) + rnd() * 4.4;
    if (isDead) {
      const trunkCurve = new T.CatmullRomCurve3([
        new T.Vector3(0, 0, 0),
        new T.Vector3((rnd() - 0.5) * 0.35, h * 0.32, (rnd() - 0.5) * 0.35),
        new T.Vector3((rnd() - 0.5) * 0.55, h * 0.65, (rnd() - 0.5) * 0.55),
        new T.Vector3((rnd() - 0.5) * 0.45, h * 0.92, (rnd() - 0.5) * 0.45)
      ]);
      const dg = new T.Group();
      dg.position.set(x, gy, z);
      const tm = new T.Mesh(new T.TubeGeometry(trunkCurve, 8, 0.13, 6, false), deadBarkMat);
      tm.castShadow = true;
      dg.add(tm);
      for (let b = 0; b < 4; b++) {
        const ba = (b / 4) * Math.PI * 2 + rnd();
        const by = h * (0.42 + b * 0.13);
        const mx = Math.cos(ba) * 0.85, my = by + 0.52, mz = Math.sin(ba) * 0.85;
        const bc = new T.CatmullRomCurve3([
          new T.Vector3(0, by, 0),
          new T.Vector3(mx, my, mz),
          new T.Vector3(Math.cos(ba + 0.32) * 1.48, by + 0.88, Math.sin(ba + 0.32) * 1.48)
        ]);
        const bm = new T.Mesh(new T.TubeGeometry(bc, 5, 0.046, 5, false), deadBarkMat);
        bm.castShadow = true;
        dg.add(bm);
        // Hanging pale-moss wisp
        mossWisps.push({ x: x + mx, y: gy + my - 0.28, z: z + mz, sx: 0.055, sy: 0.48 + rnd() * 0.28, sz: 0.055, col: '#788466' });
      }
      scene.add(dg);
    } else {
      const leanX = (rnd() - 0.5) * 0.06;
      const leanZ = (rnd() - 0.5) * 0.06;
      trunks.push({ x, y: gy + h * 0.42, z, sx: 1.0, sy: h * 0.86, sz: 1.0, rx: leanX, rz: leanZ, col: '#b2977b' });
      const tiers = 7;
      cLower.set('#18251c');
      cUpper.set(upperPalette[Math.floor(rnd() * upperPalette.length)]);
      for (let k = 0; k < tiers; k++) {
        const frac = k / (tiers - 1);
        const rad = h * (0.35 - frac * 0.24) * (0.90 + rnd() * 0.20);
        const th = h * (0.30 - frac * 0.11);
        cMix.copy(cLower).lerp(cUpper, Math.pow(frac, 0.72));
        whorls.push({
          x: x + (rnd() - 0.5) * 0.12,
          y: gy + h * (0.24 + frac * 0.62),
          z: z + (rnd() - 0.5) * 0.12,
          sx: rad,
          sy: th,
          sz: rad,
          rx: (rnd() - 0.5) * 0.08,
          ry: k * 0.78 + rnd() * 0.5,
          rz: (rnd() - 0.5) * 0.08,
          col: '#' + cMix.getHexString()
        });
      }
    }
    if (!outer) {
      for (let r = 0; r < 4; r++) {
        const ra = (r / 4) * Math.PI * 2 + rnd() * 0.6;
        roots.push({
          x: x + Math.cos(ra) * 0.28,
          y: gy + 0.08,
          z: z + Math.sin(ra) * 0.28,
          sx: 0.08,
          sy: 0.55,
          sz: 0.08,
          ry: -ra,
          rz: 1.15,
          col: isDead ? '#4f4840' : '#584737'
        });
      }
      obstacles.push({ x, z, r: 0.42 });
    }
  };

  for (let i = 0; i < 126; i++) {
    const x = (rnd() - 0.5) * 56;
    const z = (rnd() - 0.5) * 62;
    if (isClearZone(x, z, 0.95)) continue;
    spawnTree(x, z, false);
  }
  // Outer hillside forest ring blending into distant mountains
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2 + (rnd() - 0.5) * 0.12;
    const rr = 32 + rnd() * 10;
    const x = Math.cos(a) * rr;
    const z = Math.sin(a) * rr;
    if (Math.abs(x) < 4.5) continue;
    spawnTree(x, z, true);
  }

  const pineWhorlMat = mat(0xffffff, { flatShading: true, side: T.DoubleSide, roughness: 0.94, envMapIntensity: 0.24 });
  pineWhorlMat.onBeforeCompile = s => {
    s.uniforms.uTime = waterClock;
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
      float hW = max(0.0, instanceMatrix[3][1] - 1.2) * 0.018;
      float pSway = sin(uTime * 1.45 + instanceMatrix[3][0] * 0.28 + instanceMatrix[3][2] * 0.22) * hW;
      transformed.x += pSway;
      transformed.z += pSway * 0.6;
      #endif`
    );
  };
  instances(trunkGeo, barkMat, trunks, true);
  instances(cyl, mat(0xffffff), roots, false);
  instances(pineWhorlGeo, pineWhorlMat, whorls, true);
  instances(new T.ConeGeometry(0.9, 1.0, 5), mat(0xffffff, { roughness: 0.96 }), mossWisps.map(w => ({ ...w, rx: Math.PI })), false);

  // Fallen mossy forest logs
  const occupied = (x, z, pad = 0.24) => obstacles.some(o => Math.hypot(o.x - x, o.z - z) < o.r + pad);
  const logs = [];
  for (let i = 0; i < 42 && logs.length < 18; i++) {
    const x = (dr() - 0.5) * 52;
    const z = (dr() - 0.5) * 56;
    if (isClearZone(x, z, 1.0) || occupied(x, z, 0.9)) continue;
    const len = 1.6 + dr() * 1.8;
    const rad = 0.16 + dr() * 0.10;
    const ry = dr() * Math.PI;
    logs.push({ x, y: getTerrainY(x, z) + rad * 0.72, z, sx: rad, sy: len, sz: rad, rx: Math.PI / 2, ry, col: '#b4987a' });
    logs.push({ x, y: getTerrainY(x, z) + rad * 1.38, z, sx: rad * 0.75, sy: len * 0.62, sz: rad * 0.28, rx: Math.PI / 2, ry, col: '#6d8250' });
  }
  instances(cyl, barkMat, logs, true);

  // Scattered mossy faceted boulders & ferns
  for (let i = 0; i < 340; i++) {
    const x = (dr() - 0.5) * 58;
    const z = (dr() - 0.5) * 64;
    if (isClearZone(x, z, 0) || occupied(x, z)) continue;
    const s = 0.08 + dr() * 0.28;
    rocks.push({
      x,
      y: getTerrainY(x, z) + s * 0.28,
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
  for (let i = 0; i < 260; i++) {
    const x = (dr() - 0.5) * 55;
    const z = (dr() - 0.5) * 60;
    if (isClearZone(x, z, 0.3) || occupied(x, z)) continue;
    const s = 0.35 + dr() * 0.48;
    ferns.push({
      x,
      y: getTerrainY(x, z) + 0.01,
      z,
      sx: s,
      sy: s * (0.75 + dr() * 0.4),
      sz: s,
      ry: dr() * 6.28,
      col: ['#455630', '#36492c', '#536238'][Math.floor(dr() * 3)]
    });
  }
  instances(fernGeo, mat(0xffffff, { side: T.DoubleSide, roughness: 0.94 }), ferns, false);

  // HDR bioluminescent mushroom clusters around the 2 relic shrines
  const mushCaps = [];
  const mushStems = [];
  for (const rel of WORLD.relics) {
    for (let i = 0; i < 16; i++) {
      const a = dr() * Math.PI * 2;
      const rr = 1.85 + dr() * 1.65;
      const mx = rel.x + Math.cos(a) * rr;
      const mz = rel.z + Math.sin(a) * rr;
      const ms = 0.7 + dr() * 0.75;
      mushStems.push({ x: mx, y: 0.06 * ms, z: mz, sx: 0.025 * ms, sy: 0.12 * ms, sz: 0.025 * ms, col: '#cfc9b8' });
      mushCaps.push({ x: mx, y: 0.13 * ms, z: mz, sx: 0.09 * ms, sy: 0.055 * ms, sz: 0.09 * ms });
    }
  }
  instances(cyl, mat(0xffffff), mushStems, false);
  instances(new T.SphereGeometry(1, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), C.mushGlow, mushCaps, false);

  instances(cube, mat(0xffffff, { roughness: 0.84, envMapIntensity: 0.40 }), slates, false);
  instances(cube, mat(0xebd8c0, { ...pbrOpts(timberPBR, 0.95), envMapIntensity: 0.24 }), timberBits, true);
  // Strip per-instance col so C.iron isn't double-darkened by instanceColor multiplication
  instances(cube, C.iron, ironBits.map(({ col, ...rest }) => rest), true);

  // Wind-swaying instanced grass blades seated on sculpted terrain (softer blended olive tones)
  const grassBlades = [];
  const bladeCols = ['#626e3c', '#747a48', '#7d8452', '#525d36', '#868a5c'];
  for (let i = 0; i < 12500; i++) {
    const x = (dr() - 0.5) * 56;
    const z = (dr() - 0.5) * 62;
    if (isClearZone(x, z, -0.35) || occupied(x, z)) continue;
    const patch = Math.sin(x * 1.15 + Math.cos(z * 0.72)) * Math.cos(z * 0.68);
    if (patch < -0.22 && dr() < 0.72) continue;
    grassBlades.push({
      x,
      y: getTerrainY(x, z) + 0.004,
      z,
      sx: 0.85 + dr() * 0.95,
      sy: 0.18 + dr() * 0.44,
      sz: 0.95,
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
  const bladeMat = mat(0xffffff, { side: T.DoubleSide, roughness: 0.98, envMapIntensity: 0.20 });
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
  const shadowMat = new T.MeshBasicMaterial({ map: softTex, color: 0x101610, transparent: true, opacity: 0.36, depthWrite: false });
  instances(shadowGeo, shadowMat, obstacles.map(o => ({ x: o.x, y: getTerrainY(o.x, o.z) + 0.018, z: o.z, sx: o.r * 3.1, sy: 1, sz: o.r * 2.6 })), false);

  // 15. Layered Volumetric Ground Mist Sheets (drifting GLSL haze over river & forest)
  const mistMat = new T.ShaderMaterial({
    uniforms: {
      uTime: waterClock,
      uDawn: { value: 0 },
      uOpacity: { value: 0.085 }
    },
    vertexShader: `
      varying vec3 vWp;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWp = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uDawn;
      uniform float uOpacity;
      varying vec3 vWp;
      void main() {
        vec2 p = vWp.xz * 0.14;
        float drift = uTime * 0.12 + vWp.y * 4.2;
        float n1 = sin(p.x + drift + sin(p.y * 0.85 - drift * 0.5)) * 0.5 + 0.5;
        float n2 = cos(p.y * 1.3 - drift * 0.7 + cos(p.x * 0.9 + drift * 0.4)) * 0.5 + 0.5;
        float wisp = smoothstep(0.28, 0.82, n1 * n2 * 1.45);
        float riverBoost = 1.0 + 0.95 * smoothstep(5.8, 1.8, abs(vWp.x));
        float fireClear = smoothstep(2.4, 7.2, length(vWp.xz - vec2(-12.0, 9.6)));
        float edgeFade = smoothstep(42.0, 26.0, length(vWp.xz));
        float a = wisp * riverBoost * (0.28 + 0.72 * fireClear) * edgeFade * uOpacity;
        if (a < 0.004) discard;
        // Keep mist colors in linear space (matches FogExp2 without glowing white)
        vec3 col = mix(vec3(0.08, 0.12, 0.16), vec3(0.42, 0.30, 0.19), uDawn);
        gl_FragColor = vec4(col, min(0.20, a));
      }
    `,
    transparent: true,
    depthWrite: false
  });
  const mistGeo = new T.PlaneGeometry(82, 86);
  mistGeo.rotateX(-Math.PI / 2);
  for (const my of [0.16, 0.34, 0.58]) {
    const ms = new T.Mesh(mistGeo, mistMat);
    ms.position.y = my;
    ms.renderOrder = 1;
    scene.add(ms);
  }

  // Soft high drifting mist sprites
  const fogs = [];
  const fogMat = new T.SpriteMaterial({ map: softTex, color: 0xa2b8c7, transparent: true, opacity: 0.045, depthWrite: false });
  for (let i = 0; i < 20; i++) {
    const p = new T.Sprite(fogMat);
    p.position.set((dr() - 0.5) * 54, 0.75 + dr() * 1.8, (dr() - 0.5) * 58);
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
    mistMat,
    skyDome,
    skyMat,
    wetUniform,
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
