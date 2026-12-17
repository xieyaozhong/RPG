// Commercial-grade sculpted articulated 3D character rigs for Ashen Hollow:
// Hero Knight (fluted armet with curved arc comb crest, fluttering crimson scarf,
// diamond-section longsword, heraldic Silent-Bell heater shield, caged hip-lantern),
// Boss Greyridge (shackled chained dire werewolf with bone spines & layered plume mane),
// Ashfang Stalker (lean hunched pack predator), and Hollow Sentinel (crowned horned greathelm).
import * as T from 'three';
import { createShieldCrestTexture } from './textures.js?v=5';

const upVec = new T.Vector3(0, 1, 0);
const tmpDummy = new T.Object3D();

// Curved swept fur-plume blade (replaces straight cones for rich sculpted beast manes)
function makeFurPlumeGeo() {
  const pos = [
    -0.28, 0.0, 0.06,
     0.28, 0.0, 0.06,
     0.0,  0.04, -0.14,
    -0.19, 0.52, 0.22,
     0.19, 0.52, 0.22,
     0.0,  0.54, 0.04,
     0.0,  1.0,  0.46
  ];
  const idx = [
    0, 1, 3, 1, 4, 3,
    1, 2, 4, 2, 5, 4,
    2, 0, 5, 0, 3, 5,
    3, 4, 6, 4, 5, 6, 5, 3, 6
  ];
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Gracefully curved Gothic armet comb crest arching from brow (+Z) over crown to nape (-Z)
function makeArcCrestGeo() {
  const s = new T.Shape();
  s.moveTo(0.135, 0.205);
  s.quadraticCurveTo(0.055, 0.365, -0.045, 0.365);
  s.quadraticCurveTo(-0.155, 0.345, -0.195, 0.205);
  s.lineTo(-0.165, 0.145);
  s.quadraticCurveTo(-0.085, 0.265, 0.015, 0.275);
  s.quadraticCurveTo(0.09, 0.265, 0.12, 0.175);
  s.closePath();
  const g = new T.ExtrudeGeometry(s, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 14
  });
  g.translate(0, 0, -0.008);
  g.rotateY(-Math.PI / 2); // +X -> +Z (front brow)
  g.computeVertexNormals();
  return g;
}

// Razor-sharp faceted diamond-cross-section 3D sword blade (non-indexed for crisp specular ridge)
function makeDiamondBladeGeo(baseHalfW, midHalfW, midY, tipY, thickZ) {
  const mt = thickZ * 0.78;
  const v = [
    [-baseHalfW, 0, 0], [0, 0, thickZ], [baseHalfW, 0, 0], [0, 0, -thickZ],
    [-midHalfW, midY, 0], [0, midY, mt], [midHalfW, midY, 0], [0, midY, -mt],
    [0, tipY, 0]
  ];
  const tris = [];
  const push = (a, b, c) => { tris.push(...v[a], ...v[b], ...v[c]); };
  for (let k = 0; k < 4; k++) {
    const kn = (k + 1) % 4;
    push(k, kn, kn + 4);
    push(k, kn + 4, k + 4);
    push(k + 4, kn + 4, 8);
  }
  push(0, 3, 2);
  push(0, 2, 1);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(tris, 3));
  g.computeVertexNormals();
  return g;
}

// Convex curved heater shield geometry with clean normalized [0..1] front-face UVs for heraldry
function makeCurvedShieldGeo(outline, depth, curve = 2.2) {
  const s = new T.Shape();
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  outline.forEach(([x, y], i) => {
    if (i) s.lineTo(x, y);
    else s.moveTo(x, y);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  });
  s.closePath();
  const g = new T.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.014,
    bevelSegments: 2,
    curveSegments: 8,
    steps: 1
  });
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  const spanX = Math.max(0.001, maxX - minX);
  const spanY = Math.max(0.001, maxY - minY);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    if (uv) uv.setXY(i, T.MathUtils.clamp((x - minX) / spanX, 0, 1), T.MathUtils.clamp((y - minY) / spanY, 0, 1));
    p.setZ(i, z - x * x * curve - Math.max(0, -y - 0.08) * 0.14);
  }
  p.needsUpdate = true;
  if (uv) uv.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

function makeLathe(pts, segs = 16) {
  return new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(Math.max(0.002, r), y)), segs);
}

// Sculpted shared geometries
const G = {
  sphere: new T.SphereGeometry(1, 16, 12),
  box: new T.BoxGeometry(1, 1, 1),
  cyl: new T.CylinderGeometry(1, 1, 1, 14),
  cone: new T.ConeGeometry(1, 1, 10),
  octa: new T.OctahedronGeometry(1, 0),
  ring: new T.TorusGeometry(1, 0.14, 7, 20),
  chainLink: new T.TorusGeometry(0.038, 0.010, 6, 12),
  unitRod: new T.CylinderGeometry(1, 1, 1, 10),
  pauldronShell: new T.SphereGeometry(1, 16, 10, 0, Math.PI * 1.15, 0, Math.PI * 0.62),
  arcCrest: makeArcCrestGeo(),
  heroBlade: makeDiamondBladeGeo(0.056, 0.044, 0.80, 1.08, 0.022),
  greatBlade: makeDiamondBladeGeo(0.080, 0.064, 1.02, 1.38, 0.028),
  cuirass: makeLathe([
    [0.21, 0.04], [0.23, 0.18], [0.295, 0.38], [0.315, 0.50], [0.245, 0.60], [0.125, 0.64]
  ], 18),
  greave: makeLathe([
    [0.068, -0.35], [0.084, -0.22], [0.104, -0.09], [0.096, 0.02]
  ], 14),
  vambrace: makeLathe([
    [0.058, -0.25], [0.072, -0.14], [0.088, -0.02]
  ], 12),
  wolfTorso: makeLathe([
    [0.24, -0.02], [0.29, 0.16], [0.44, 0.42], [0.46, 0.58], [0.35, 0.72], [0.18, 0.78]
  ], 18),
  furPlume: makeFurPlumeGeo(),
  curvedClaw: new T.TubeGeometry(
    new T.QuadraticBezierCurve3(new T.Vector3(0, 0, 0), new T.Vector3(0, -0.075, 0.038), new T.Vector3(0, -0.135, 0.015)),
    6, 0.019, 6, false
  ),
  quillons: new T.TubeGeometry(
    new T.CatmullRomCurve3([
      new T.Vector3(-0.20, 0.185, 0),
      new T.Vector3(-0.10, 0.150, 0.010),
      new T.Vector3(0, 0.146, 0.012),
      new T.Vector3(0.10, 0.150, 0.010),
      new T.Vector3(0.20, 0.185, 0)
    ]),
    16, 0.018, 8, false
  ),
  hornR: new T.TubeGeometry(
    new T.CatmullRomCurve3([
      new T.Vector3(0.10, 0.21, 0),
      new T.Vector3(0.22, 0.26, 0.03),
      new T.Vector3(0.29, 0.37, 0.06),
      new T.Vector3(0.24, 0.50, 0.09)
    ]),
    10, 0.026, 7, false
  ),
  hornL: new T.TubeGeometry(
    new T.CatmullRomCurve3([
      new T.Vector3(-0.10, 0.21, 0),
      new T.Vector3(-0.22, 0.26, 0.03),
      new T.Vector3(-0.29, 0.37, 0.06),
      new T.Vector3(-0.24, 0.50, 0.09)
    ]),
    10, 0.026, 7, false
  ),
  shieldOuter: makeCurvedShieldGeo([[-0.235, 0.275], [0, 0.355], [0.235, 0.275], [0.225, -0.08], [0, -0.355], [-0.225, -0.08]], 0.034, 2.3),
  shieldInner: makeCurvedShieldGeo([[-0.198, 0.235], [0, 0.305], [0.198, 0.235], [0.188, -0.065], [0, -0.30], [-0.188, -0.065]], 0.030, 2.3),
  hoodDome: makeLathe([
    [0.145, -0.08], [0.168, 0.05], [0.165, 0.18], [0.125, 0.27], [0.055, 0.32], [0.008, 0.33]
  ], 18)
};

// Taper curvedClaw & horn tips nicely
for (const [geo, fn] of [
  [G.curvedClaw, t => 1 - t * 0.88],
  [G.hornR, t => 1 - t * 0.82],
  [G.hornL, t => 1 - t * 0.82]
]) {
  const p = geo.attributes.position;
  geo.computeBoundingBox();
  const minY = geo.boundingBox.min.y;
  const maxY = geo.boundingBox.max.y;
  const span = Math.max(0.001, maxY - minY);
  if (geo === G.curvedClaw) {
    for (let i = 0; i < p.count; i++) {
      const t = Math.max(0, Math.min(1, -p.getY(i) / span));
      p.setX(i, p.getX(i) * fn(t));
    }
  } else {
    for (let i = 0; i < p.count; i++) {
      const t = Math.max(0, Math.min(1, (p.getY(i) - minY) / span));
      p.setZ(i, p.getZ(i) * (0.45 + 0.55 * fn(t)));
    }
  }
  p.needsUpdate = true;
  geo.computeVertexNormals();
}

const furInstMat = new T.MeshStandardMaterial({
  color: 0xffffff,
  roughness: 0.94,
  envMapIntensity: 0.24,
  flatShading: true
});

let cachedShieldMat = null;
function getShieldCrestMat(C) {
  if (cachedShieldMat) return cachedShieldMat;
  const crestTex = createShieldCrestTexture();
  cachedShieldMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    map: crestTex,
    metalness: 0.48,
    roughness: 0.36,
    envMap: C.steel.envMap || null,
    envMapIntensity: 0.88
  });
  return cachedShieldMat;
}

function part(parent, g, m, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, cast = true) {
  const o = new T.Mesh(g, m);
  o.position.set(x, y, z);
  o.scale.set(sx, sy, sz);
  o.rotation.set(rx, ry, rz);
  o.castShadow = cast;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
const ell = (p, m, x, y, z, a, b, c, rx = 0, ry = 0, rz = 0, cast = true) => part(p, G.sphere, m, x, y, z, a, b, c, rx, ry, rz, cast);
const block = (p, m, x, y, z, a, b, c, rx = 0, ry = 0, rz = 0, cast = true) => part(p, G.box, m, x, y, z, a, b, c, rx, ry, rz, cast);

function joint(p, x, y, z) {
  const g = new T.Group();
  g.position.set(x, y, z);
  p.add(g);
  return g;
}

function rod(p, m, a, b, r1, r2 = r1, segments = 10) {
  const A = new T.Vector3(...a);
  const B = new T.Vector3(...b);
  const d = B.clone().sub(A);
  const len = Math.max(0.001, d.length());
  const g = r1 === r2 && segments <= 10 ? G.unitRod : new T.CylinderGeometry(r2, r1, len, segments);
  const o = new T.Mesh(g, m);
  o.position.copy(A.add(B).multiplyScalar(0.5));
  o.quaternion.setFromUnitVectors(upVec, d.divideScalar(len));
  if (g === G.unitRod) o.scale.set(r1, len, r1);
  o.castShadow = true;
  o.receiveShadow = true;
  p.add(o);
  return o;
}

function plate(p, m, outline, depth = 0.036, x = 0, y = 0, z = 0) {
  const s = new T.Shape();
  outline.forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b)));
  s.closePath();
  const g = new T.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.010,
    bevelSize: 0.012,
    bevelSegments: 2,
    steps: 1
  });
  return part(p, g, m, x, y, z, 1, 1, 1);
}

function studs(p, m, pts, r = 0.017) {
  for (const [x, y, z] of pts) ell(p, m, x, y, z, r, r, r);
}

function seam(parent, pts, m, r = 0.007) {
  for (let j = 1; j < pts.length; j++) rod(parent, m, pts[j - 1], pts[j], r, r, 6);
}

function localBatch(parent, geo, material, items) {
  if (!items.length) return null;
  const b = new T.InstancedMesh(geo, material, items.length);
  items.forEach((v, i) => {
    tmpDummy.position.set(...v.p);
    tmpDummy.scale.set(...v.s);
    tmpDummy.rotation.set(0, 0, 0);
    if (v.dir) tmpDummy.quaternion.setFromUnitVectors(upVec, new T.Vector3(...v.dir).normalize());
    else if (v.rot) tmpDummy.rotation.set(...v.rot);
    tmpDummy.updateMatrix();
    b.setMatrixAt(i, tmpDummy.matrix);
    if (v.c) b.setColorAt(i, new T.Color(v.c));
  });
  b.instanceMatrix.needsUpdate = true;
  if (b.instanceColor) b.instanceColor.needsUpdate = true;
  b.castShadow = false;
  b.receiveShadow = true;
  parent.add(b);
  return b;
}

function makeCape(parent, material, widthTop = 0.62, widthBot = 1.16, length = 1.26, tattered = false) {
  const cols = 10;
  const rows = 12;
  const pos = [];
  const uv = [];
  const idx = [];
  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    for (let i = 0; i <= cols; i++) {
      const u = i / cols;
      const notch = v > 0.78 ? Math.sin(u * Math.PI * (tattered ? 7 : 3)) * (tattered ? 0.14 : 0.05) * ((v - 0.78) / 0.22) : 0;
      pos.push(
        (u - 0.5) * (widthTop + v * (widthBot - widthTop)),
        1.62 - v * length + notch,
        -0.21 - v * 0.14 + Math.cos(u * 5 * Math.PI) * 0.028
      );
      uv.push(u, 1 - v);
      if (j < rows && i < cols) {
        const a = j * (cols + 1) + i;
        idx.push(a, a + cols + 1, a + 1, a + 1, a + cols + 1, a + cols + 2);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = part(parent, geo, material, 0, 0, 0, 1, 1, 1);
  return { mesh, base: pos, cols, rows };
}

// Fluttering crimson trailing scarf ribbon over right-rear shoulder (Souls-like silhouette!)
function makeScarf(parent, material) {
  const cols = 3;
  const rows = 10;
  const pos = [];
  const uv = [];
  const idx = [];
  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    const w = 0.145 * (1 - v * 0.28);
    const tailNotch = v > 0.85 ? (v - 0.85) * 0.45 : 0;
    for (let i = 0; i <= cols; i++) {
      const u = i / cols;
      const swallow = (1 - Math.abs(u - 0.5) * 2) * tailNotch;
      pos.push(
        -0.12 - v * 0.22 + (u - 0.5) * w,
        1.61 - v * 0.92 + swallow,
        -0.20 - v * 0.28 - v * v * 0.10
      );
      uv.push(u, 1 - v);
      if (j < rows && i < cols) {
        const a = j * (cols + 1) + i;
        idx.push(a, a + cols + 1, a + 1, a + 1, a + cols + 1, a + cols + 2);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = part(parent, geo, material, 0, 0, 0, 1, 1, 1);
  return { mesh, base: pos, cols, rows };
}

function addChain(parent, mat, x, y, z, links = 4) {
  for (let i = 0; i < links; i++) {
    part(parent, G.chainLink, mat, x, y - i * 0.055, z, 1, 1.15, 1, 0, (i % 2) * (Math.PI / 2), 0);
  }
}

export function buildHero(root, C) {
  const body = joint(root, 0, 0, 0);
  const pelvis = joint(body, 0, 0.88, 0);
  ell(pelvis, C.leatherDark, 0, 0.02, 0, 0.25, 0.16, 0.17);

  // Sculpted wasp-waist 3-lame plackart cuirass + gorget + baldric + back scabbard
  const torso = joint(body, 0, 0.98, 0);
  part(torso, G.cuirass, C.steel, 0, 0.0, 0.01, 1.0, 1.0, 0.72);
  part(torso, G.cuirass, C.darksteel, 0, 0.02, -0.02, 0.94, 0.96, 0.68);
  // Central vertical tapul breastplate, keel ridge & brass Silent-Bell insignia
  plate(torso, C.steel, [[-0.145, 0.49], [0, 0.575], [0.145, 0.49], [0.095, 0.22], [0, 0.15], [-0.095, 0.22]], 0.032, 0, 0.01, 0.195);
  rod(torso, C.edge, [0, 0.16, 0.242], [0, 0.57, 0.242], 0.011);
  // 3 stepped Gothic plackart belly lames with brass rivets
  for (let j = 0; j < 3; j++) {
    const wy = 0.20 + j * 0.062;
    const ww = 0.135 + j * 0.016;
    seam(torso, [[-ww, wy, 0.225], [0, wy + 0.032, 0.242], [ww, wy, 0.225]], j === 1 ? C.brass : C.edge, 0.008);
    studs(torso, C.rivet, [[-ww * 0.78, wy + 0.01, 0.232], [ww * 0.78, wy + 0.01, 0.232]], 0.012);
  }
  plate(torso, C.brass, [[0, 0.505], [0.048, 0.43], [0.056, 0.36], [-0.056, 0.36], [-0.048, 0.43]], 0.013, 0, 0.01, 0.238);
  ell(torso, C.rivet, 0, 0.355, 0.252, 0.015, 0.015, 0.012);
  // High beveled gorget collar & layered crimson cowl scarf
  part(torso, G.ring, C.redCloth, 0, 0.605, -0.01, 0.198, 0.198, 0.34, Math.PI / 2);
  part(torso, G.ring, C.darksteel, 0, 0.645, 0.01, 0.168, 0.168, 0.24, Math.PI / 2);
  part(torso, G.ring, C.brass, 0, 0.668, 0.01, 0.165, 0.165, 0.08, Math.PI / 2);
  // Diagonal leather baldric strap across chest
  rod(torso, C.leather, [0.24, 0.54, 0.14], [-0.21, 0.08, 0.19], 0.032, 0.028);
  rod(torso, C.leather, [0.24, 0.54, -0.17], [-0.20, 0.08, -0.18], 0.030, 0.026);
  // Angled empty leather scabbard on back/hip with brass locket & chape
  rod(torso, C.leatherDark, [-0.14, 0.02, -0.22], [0.28, 0.56, -0.26], 0.038, 0.032);
  part(torso, G.cyl, C.brass, 0.26, 0.53, -0.26, 0.044, 0.075, 0.036, 0, 0, -0.68);
  part(torso, G.cone, C.brass, -0.17, -0.02, -0.22, 0.036, 0.095, 0.03, 0, 0, 2.46);

  // Layered waist faulds & double leather belt + embroidered split crimson tabard
  for (let j = 0; j < 3; j++) {
    part(torso, G.ring, j % 2 ? C.darksteel : C.steel, 0, 0.06 + j * 0.052, 0.02, 0.23 - j * 0.008, 0.185, 0.22, Math.PI / 2);
  }
  part(pelvis, G.cyl, C.leatherDark, 0, 0.05, 0.01, 0.275, 0.10, 0.22);
  block(pelvis, C.brass, 0, 0.05, 0.22, 0.112, 0.084, 0.028);
  block(pelvis, C.darksteel, 0, 0.05, 0.238, 0.048, 0.038, 0.018);
  plate(pelvis, C.redCloth, [[-0.088, 0.01], [0.088, 0.01], [0.108, -0.33], [0, -0.42], [-0.108, -0.33]], 0.014, 0, -0.03, 0.215);
  seam(pelvis, [[-0.074, -0.05, 0.238], [-0.088, -0.32, 0.238], [0, -0.39, 0.238], [0.088, -0.32, 0.238], [0.074, -0.05, 0.238]], C.brass, 0.006);

  // Caged brass hip lantern tucked on rear right belt (keeps front heater shield heraldry unobstructed!)
  const lantern = joint(pelvis, -0.25, -0.02, -0.15);
  part(lantern, G.cyl, C.brass, 0, 0.065, 0, 0.048, 0.020, 0.048, 0, 0, 0, false);
  part(lantern, G.cone, C.brass, 0, 0.092, 0, 0.044, 0.038, 0.044, 0, 0, 0, false);
  part(lantern, G.cyl, C.brass, 0, -0.065, 0, 0.050, 0.020, 0.050, 0, 0, 0, false);
  part(lantern, G.octa, C.lanternGlass, 0, -0.002, 0, 0.038, 0.056, 0.038, 0, 0, 0, false);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    block(lantern, C.iron, Math.cos(a) * 0.042, -0.002, Math.sin(a) * 0.042, 0.008, 0.125, 0.008, 0, 0, 0, false);
  }
  const lanternLight = new T.PointLight(0xffb866, 3.0, 5.8, 2);
  lanternLight.position.set(0.05, 0.28, 0.34);
  lantern.add(lanternLight);

  // Master-crafted Elite-Knight armet helmet with gracefully arched comb crest, bevor & bellows visor
  const head = joint(body, 0, 1.72, 0);
  ell(head, C.black, 0, -0.07, 0, 0.095, 0.11, 0.095);
  ell(head, C.steel, 0, 0.11, 0.01, 0.155, 0.185, 0.168);
  part(head, G.hoodDome, C.steel, 0, 0.05, 0.02, 0.92, 0.86, 0.96);
  // Gracefully curved ExtrudeGeometry arc comb crest (replaces boxy flat rectangle!)
  part(head, G.arcCrest, C.edge, 0, 0.0, 0.0);
  seam(head, [[0, 0.21, 0.135], [0, 0.328, 0.045], [0, 0.332, -0.055], [0, 0.21, -0.19]], C.brass, 0.006);
  // Pointed bellows visor faceplate with dark eye slit & breather notches
  plate(head, C.steel, [[-0.128, 0.13], [-0.08, 0.195], [0, 0.22], [0.08, 0.195], [0.128, 0.13], [0.106, -0.01], [0, -0.068], [-0.106, -0.01]], 0.058, 0, 0.01, 0.125);
  // Flared bevor chin-guard wrapping lower jaw
  part(head, G.ring, C.darksteel, 0, 0.005, 0.05, 0.138, 0.125, 0.18, Math.PI / 2 - 0.18);
  block(head, C.black, 0, 0.108, 0.188, 0.188, 0.028, 0.028); // recessed dark eye slit
  for (const s of [-1, 1]) {
    for (let b = 0; b < 3; b++) {
      block(head, C.black, s * (0.042 + b * 0.016), 0.055 - b * 0.018, 0.191 - b * 0.006, 0.026, 0.007, 0.010, 0, -s * 0.25, -s * 0.18, false);
    }
  }
  rod(head, C.edge, [0, -0.05, 0.204], [0, 0.22, 0.184], 0.011); // sharp vertical visor ridge
  seam(head, [[-0.132, 0.148, 0.165], [0, 0.208, 0.196], [0.132, 0.148, 0.165]], C.brass, 0.012); // brass brow crown
  seam(head, [[-0.112, 0.018, 0.174], [0, -0.05, 0.195], [0.112, 0.018, 0.174]], C.brass, 0.008); // brass chin trim
  // Open-front weathered slate hood draped strictly behind/around the back of the helm
  part(head, G.cone, C.clothMid, 0, 0.15, -0.205, 0.13, 0.34, 0.12, -1.18);
  part(head, G.ring, C.clothMid, 0, 0.09, -0.02, 0.158, 0.185, 0.22, 0.12, 0, 0);

  // Arms & legs with sculpted 3-lame pauldrons + haute-piece neck-guards, winged couters & poleyns
  const arms = [];
  const legs = [];
  for (const s of [-1, 1]) {
    plate(pelvis, C.steel, [[-0.11, 0.02], [0.11, 0.02], [0.13, -0.20], [0, -0.27], [-0.13, -0.20]], 0.042, s * 0.20, -0.04, 0.105);
    studs(pelvis, C.rivet, [[s * 0.15, 0.04, 0.18], [s * 0.25, 0.04, 0.17]]);
    ell(torso, C.brass, s * 0.25, 0.56, 0.185, 0.048, 0.048, 0.022); // cape clasp
    ell(pelvis, C.leather, s * 0.245, -0.04, -0.04, 0.085, 0.11, 0.07); // pouch

    const shoulder = joint(torso, s * 0.34, 0.48, 0);
    // Raised Gothic haute-piece neck-guard blade flanking helmet
    plate(shoulder, C.edge, [[-0.012, 0.04], [0.012, 0.04], [s * 0.020, 0.165], [-s * 0.008, 0.18]], 0.17, -s * 0.068, 0.075, -0.085);
    // 3 overlapping curved pauldron lames (positive scale; sphere phi oriented outward)
    for (let j = 0; j < 3; j++) {
      const pMat = j === 0 ? C.steel : j === 1 ? C.darksteel : C.edge;
      part(shoulder, G.pauldronShell, pMat, s * (0.02 + j * 0.024), 0.04 - j * 0.058, 0, 0.215 - j * 0.018, 0.185 - j * 0.015, 0.225 - j * 0.012, 0, s === -1 ? -Math.PI * 0.57 : Math.PI * 0.43, -s * (0.32 + j * 0.16));
      studs(shoulder, C.rivet, [[s * (0.11 + j * 0.02), -0.01 - j * 0.05, 0.168 - j * 0.012]], 0.014);
    }
    rod(shoulder, C.clothMid, [0, -0.06, 0], [s * 0.02, -0.29, 0], 0.085, 0.072);
    const elbow = joint(shoulder, s * 0.02, -0.29, 0);
    // Winged elbow couter
    part(elbow, G.pauldronShell, C.steel, s * 0.02, 0.02, -0.02, 0.115, 0.115, 0.125, -Math.PI / 2, 0, s * 0.4);
    part(elbow, G.octa, C.brass, s * 0.105, 0.01, -0.02, 0.032, 0.068, 0.052, 0, 0, -s * 0.35);
    part(elbow, G.vambrace, C.steel, 0, 0, 0.01, 1.0, 1.0, 1.05);
    seam(elbow, [[0, -0.02, 0.095], [0, -0.23, 0.082]], C.brass, 0.008);
    const hand = joint(elbow, 0, -0.27, 0.012);
    ell(hand, C.leatherDark, 0, -0.025, 0, 0.062, 0.08, 0.054);
    block(hand, C.steel, 0, -0.015, 0.036, 0.098, 0.068, 0.028);
    block(hand, C.edge, 0, -0.058, 0.034, 0.092, 0.024, 0.024);
    arms.push({ shoulder, elbow, hand, s });

    const hip = joint(pelvis, s * 0.145, -0.06, 0);
    rod(hip, C.cloth, [0, 0, 0], [0, -0.35, 0], 0.108, 0.090);
    part(hip, G.greave, C.darksteel, 0, -0.01, 0.01, 1.20, 1.0, 1.12); // cuisse thigh plate
    const knee = joint(hip, 0, -0.355, 0);
    // Winged poleyn knee-guard
    part(knee, G.octa, C.edge, 0, 0.0, 0.088, 0.098, 0.098, 0.068);
    part(knee, G.octa, C.brass, s * 0.105, 0.0, 0.04, 0.030, 0.072, 0.056, 0, s * 0.25, -s * 0.2);
    part(knee, G.greave, C.steel, 0, 0.0, 0.0, 1.0, 1.0, 1.06); // sculpted fluted greave
    seam(knee, [[0, -0.05, 0.108], [0, -0.30, 0.084]], C.edge, 0.008);
    const foot = joint(knee, 0, -0.36, 0);
    ell(foot, C.darksteel, 0, -0.012, 0.068, 0.098, 0.072, 0.165);
    part(foot, G.cone, C.steel, 0, -0.012, 0.195, 0.078, 0.145, 0.058, Math.PI / 2); // laminated armored sabaton
    block(foot, C.edge, 0, 0.032, 0.095, 0.14, 0.018, 0.042, 0.3, 0, 0, false);
    legs.push({ hip, knee, foot, s });
  }

  // Faceted diamond-cross-section 3D longsword (forked curved Gothic quillons & fluted pommel)
  const sword = joint(arms[0].hand, 0, -0.015, 0.02);
  sword.rotation.x = Math.PI / 2;
  rod(sword, C.leatherDark, [0, -0.15, 0], [0, 0.145, 0], 0.026);
  for (let j = 0; j < 5; j++) part(sword, G.ring, C.brass, 0, -0.11 + j * 0.05, 0, 0.028, 0.028, 0.016, Math.PI / 2);
  part(sword, G.octa, C.brass, 0, -0.185, 0, 0.050, 0.068, 0.044); // fluted teardrop pommel
  part(sword, G.ring, C.rivet, 0, -0.185, 0, 0.046, 0.046, 0.014, 0, 0, 0, false);
  part(sword, G.quillons, C.brass, 0, 0, 0); // swept S-curve crossguard
  ell(sword, C.rivet, 0, 0.152, 0.024, 0.028, 0.032, 0.02);
  for (const s of [-1, 1]) {
    part(sword, G.cone, C.brass, s * 0.215, 0.195, 0, 0.020, 0.052, 0.020, 0, 0, -s * 1.15);
  }
  part(sword, G.heroBlade, C.blade, 0, 0.155, 0);
  block(sword, C.darksteel, 0, 0.50, 0.019, 0.016, 0.52, 0.008, 0, 0, 0, false); // recessed fuller
  block(sword, C.darksteel, 0, 0.50, -0.019, 0.016, 0.52, 0.008, 0, 0, 0, false);

  // Convex curved heater shield bearing the gilded Silent-Bell & crescent heraldry
  const shield = joint(arms[1].hand, 0.04, 0.0, 0.01);
  shield.rotation.set(-0.24, 0.24, 0.06);
  part(shield, G.shieldOuter, C.brass, 0, 0.05, 0.08);
  part(shield, G.shieldInner, getShieldCrestMat(C), 0, 0.05, 0.108);
  // Subtle perimeter rivets leaving the gilded Silent-Bell crest unobstructed
  studs(shield, C.rivet, [[0, 0.365, 0.122], [-0.21, 0.285, 0.045], [0.21, 0.285, 0.045], [0, -0.265, 0.095]], 0.014);

  const cape = makeCape(body, C.cape, 0.62, 1.16, 1.26, false);
  const scarf = makeScarf(body, C.redCloth);
  root.scale.setScalar(1.04);
  return { body, pelvis, torso, head, arms, legs, sword, shield, cape, scarf, lanternLight };
}

export function buildSentinel(root, C) {
  const body = joint(root, 0, 0, 0);
  const pelvis = joint(body, 0, 0.92, 0);
  ell(pelvis, C.black, 0, 0.01, 0, 0.27, 0.17, 0.17);

  const torso = joint(body, 0, 1.02, 0);
  part(torso, G.cuirass, C.rust, 0, 0, 0, 1.06, 1.06, 0.76);
  plate(torso, C.darksteel, [[-0.15, 0.52], [0, 0.60], [0.15, 0.52], [0.10, 0.22], [0, 0.16], [-0.10, 0.22]], 0.028, 0, 0.02, 0.21);
  part(torso, G.ring, C.rustEdge, 0, 0.66, 0, 0.19, 0.19, 0.28, Math.PI / 2);
  // Diagonal rusted iron chain sash
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    part(torso, G.chainLink, C.iron, -0.22 + t * 0.44, 0.56 - t * 0.46, 0.23, 0.95, 1.1, 0.95, 0.3, (i % 2) * 1.4, -0.7);
  }

  block(pelvis, C.leatherDark, 0, 0.04, 0, 0.55, 0.11, 0.39);
  plate(pelvis, C.redCloth, [[-0.09, 0.01], [0.09, 0.01], [0.13, -0.38], [0.04, -0.29], [-0.02, -0.44], [-0.11, -0.32]], 0.014, 0, -0.04, 0.22);

  // Crowned horned Gothic greathelm (independent hornL/hornR, zero negative scale!) + HDR crimson eyes
  const head = joint(body, 0, 1.82, 0);
  part(head, G.hoodDome, C.rust, 0, 0.0, 0, 1.05, 1.05, 1.08);
  part(head, G.cyl, C.darksteel, 0, 0.10, 0, 0.148, 0.26, 0.156);
  part(head, G.ring, C.brass, 0, 0.225, 0, 0.155, 0.155, 0.10, Math.PI / 2); // rusted crown band
  for (let c = 0; c < 6; c++) {
    const ca = (c / 6) * Math.PI * 2;
    part(head, G.cone, C.brass, Math.cos(ca) * 0.148, 0.285, Math.sin(ca) * 0.148, 0.020, c === 0 ? 0.11 : 0.075, 0.020);
  }
  block(head, C.black, 0, 0.11, 0.14, 0.20, 0.044, 0.045);
  rod(head, C.rustEdge, [0, -0.02, 0.165], [0, 0.31, 0.12], 0.014);
  for (const s of [-1, 1]) {
    block(head, C.eyeCrimson, s * 0.054, 0.11, 0.166, 0.052, 0.020, 0.014, 0, 0, 0, false);
    part(head, s === 1 ? G.hornR : G.hornL, C.iron, 0, 0.0, 0);
  }

  const arms = [];
  const legs = [];
  for (const s of [-1, 1]) {
    const shoulder = joint(torso, s * 0.37, 0.51, 0);
    part(shoulder, G.pauldronShell, C.rust, s * 0.03, 0.05, 0, 0.25, 0.21, 0.26, 0, s === -1 ? -Math.PI * 0.57 : Math.PI * 0.43, -s * 0.35);
    part(shoulder, G.cone, C.rustEdge, s * 0.18, 0.12, 0, 0.034, 0.22, 0.034, 0, 0, -s * 0.65);
    part(shoulder, G.cone, C.iron, s * 0.10, 0.19, 0.04, 0.024, 0.14, 0.024, 0.2, 0, -s * 0.35);
    rod(shoulder, C.black, [0, -0.06, 0], [s * 0.02, -0.32, 0], 0.09, 0.075);
    const elbow = joint(shoulder, s * 0.02, -0.31, 0);
    part(elbow, G.octa, C.rustEdge, 0, 0, -0.05, 0.10, 0.10, 0.09);
    part(elbow, G.vambrace, C.rust, 0, 0, 0.01, 1.08, 1.08, 1.1);
    const hand = joint(elbow, 0, -0.30, 0.01);
    block(hand, C.darksteel, 0, -0.02, 0.01, 0.11, 0.09, 0.09);
    arms.push({ shoulder, elbow, hand, s });

    const hip = joint(pelvis, s * 0.155, -0.06, 0);
    rod(hip, C.black, [0, 0, 0], [0, -0.38, 0], 0.11, 0.09);
    part(hip, G.greave, C.rust, 0, -0.02, 0.01, 1.24, 1.04, 1.18);
    const knee = joint(hip, 0, -0.37, 0);
    part(knee, G.octa, C.rustEdge, 0, 0, 0.09, 0.10, 0.11, 0.07);
    part(knee, G.greave, C.rust, 0, 0, 0, 1.06, 1.06, 1.1);
    const foot = joint(knee, 0, -0.38, 0);
    ell(foot, C.darksteel, 0, -0.01, 0.07, 0.11, 0.08, 0.18);
    legs.push({ hip, knee, foot, s });
  }

  // Monumental rune-etched diamond-section colossal greatsword
  const sword = joint(arms[0].hand, 0, -0.02, 0.02);
  sword.rotation.x = Math.PI / 2;
  rod(sword, C.leatherDark, [0, -0.22, 0], [0, 0.18, 0], 0.032);
  part(sword, G.octa, C.rustEdge, 0, -0.265, 0, 0.058, 0.072, 0.050);
  part(sword, G.quillons, C.iron, 0, 0.04, 0, 1.38, 1.28, 1.2);
  part(sword, G.greatBlade, C.rustEdge, 0, 0.185, 0);
  block(sword, C.black, 0, 0.64, 0.024, 0.022, 0.72, 0.010, 0, 0, 0, false);
  for (let r = 0; r < 4; r++) {
    block(sword, C.eyeCrimson, 0, 0.42 + r * 0.16, 0.030, 0.012, 0.042, 0.008, 0, 0, 0, false);
  }

  const cape = makeCape(body, C.redCloth, 0.62, 1.08, 1.36, true);
  root.scale.setScalar(1.09);
  return { body, pelvis, torso, head, arms, legs, sword, cape, isSentinel: true };
}

function furMane(parent, center, axes, num, len, colors, region) {
  const a = [];
  for (let i = 0; i < num; i++) {
    const u = (i + 0.5) / num;
    const yy = 1 - 2 * u;
    const rad = Math.sqrt(1 - yy * yy);
    const ang = i * 2.399963;
    const normal = [Math.cos(ang) * rad, yy, Math.sin(ang) * rad];
    if (region && !region(normal)) continue;
    const p = center.map((v, j) => v + axes[j] * normal[j]);
    const l = len * (0.72 + 0.56 * Math.sin(i * 19.3) ** 2);
    const dir = [normal[0] * 0.68, normal[1] * 0.32 - 0.62, normal[2] * 0.45 - 0.38];
    a.push({ p, s: [l * 0.52, l, l * 0.46], dir, c: colors[i % colors.length] });
  }
  localBatch(parent, G.furPlume, furInstMat, a);
}

export function buildWolf(root, C, isBoss = true) {
  const bodyMat = isBoss ? C.fur : C.stalkerFur;
  const furColors = isBoss
    ? ['#c8beb0', '#96877a', '#5b5047', '#3f3834', '#ded5c8']
    : ['#464654', '#32323d', '#24252e', '#6f7482'];
  const eyeMat = isBoss ? C.eyeAmber : C.eyePale;
  const d = isBoss ? 1.15 : 0.46;

  const body = joint(root, 0, 0, 0);
  const pelvis = joint(body, 0, isBoss ? 1.02 : 0.94, 0);
  const torso = joint(body, 0, isBoss ? 1.04 : 0.96, 0);
  ell(pelvis, C.furDark, 0, 0, 0, isBoss ? 0.32 : 0.27, 0.22, 0.22);
  // Muscular sculpted barrel-chest ribcage tapering to lean waist (stalker is leaner & more hunched)
  part(torso, G.wolfTorso, bodyMat, 0, 0, 0, isBoss ? 1.05 : 0.88, isBoss ? 1.02 : 0.94, isBoss ? 0.74 : 0.66, isBoss ? 0.24 : 0.36);
  ell(torso, isBoss ? C.furLight : C.fur, 0, 0.36, 0.16, isBoss ? 0.30 : 0.24, 0.34, 0.18);
  ell(torso, C.furDark, 0, 0.56, -0.14, isBoss ? 0.41 : 0.32, 0.30, 0.24); // hunched wolf hump

  if (isBoss) {
    // Torn ancient iron collar/yoke + broken front ring & dangling chains
    part(torso, G.ring, C.iron, 0, 0.72, 0.08, 0.25, 0.25, 0.28, Math.PI / 2 - 0.38);
    part(torso, G.ring, C.rustEdge, 0, 0.62, 0.32, 0.068, 0.068, 0.18, 0.25);
    addChain(torso, C.iron, 0, 0.56, 0.35, 3);
    // 6 jagged pale-bone dorsal spines
    for (let i = 0; i < 6; i++) {
      const sc = 1 - i * 0.11;
      part(torso, G.cone, C.fang, 0, 0.74 - i * 0.11, -0.22 - i * 0.045, 0.046 * sc, 0.28 * sc, 0.054 * sc, -1.08 + i * 0.06);
    }
    // 3 diagonal chest battle scars
    for (let i = 0; i < 3; i++) {
      rod(torso, C.scar, [-0.14 + i * 0.065, 0.52, 0.315], [0.08 + i * 0.065, 0.26, 0.305], 0.012);
    }
  } else {
    // Distinct frosty-grey dorsal stripe ridge on Ashfang Stalkers
    for (let i = 0; i < 5; i++) {
      part(torso, G.furPlume, C.furSilver, 0, 0.64 - i * 0.11, -0.18 - i * 0.04, 0.075, 0.16, 0.075, -1.15);
    }
  }

  // Sculpted angular lupine cranium & elongated muzzle
  const head = joint(torso, 0, isBoss ? 0.80 : 0.72, isBoss ? 0.15 : 0.20);
  ell(head, bodyMat, 0, 0.08, 0, 0.22, 0.22, 0.22);
  ell(head, C.furDark, 0, 0.08, 0.13, 0.165, 0.13, 0.18);
  plate(head, bodyMat, [[-0.125, 0.07], [0.125, 0.07], [0.085, -0.02], [-0.085, -0.02]], 0.25, 0, 0.01, 0.15);
  ell(head, isBoss ? C.furLight : C.fur, 0, -0.01, 0.25, 0.125, 0.07, 0.18);
  ell(head, C.black, 0, 0.028, 0.42, 0.068, 0.048, 0.048); // wet nose leather

  const eyes = [];
  for (const s of [-1, 1]) {
    // Boss left ear is slightly battle-nicked/shorter for silhouette storytelling
    const earH = isBoss && s === -1 ? 0.25 : 0.32;
    part(head, G.cone, bodyMat, s * 0.155, 0.29 - (0.32 - earH) * 0.5, -0.02, 0.095, earH, 0.095, 0.08, 0, -s * 0.24);
    part(head, G.cone, C.skinshadow, s * 0.158, 0.27 - (0.32 - earH) * 0.4, 0.032, 0.050, earH * 0.62, 0.04, 0.08, 0, -s * 0.24);
    // Heavy fierce overhanging brow ridge & glowing HDR almond eyes (no blob obscuring bloom!)
    ell(head, C.furDark, s * 0.105, 0.135, 0.175, 0.090, 0.038, 0.046, 0.2, 0, s * 0.28);
    eyes.push(ell(head, eyeMat, s * 0.104, 0.092, 0.208, 0.044, 0.020, 0.016, 0, 0, s * 0.14, false));
    // Cheek ruff blades
    for (let j = 0; j < 3; j++) {
      part(head, G.furPlume, isBoss ? C.furSilver : C.furDark, s * (0.17 + j * 0.018), -0.02 + j * 0.055, 0.04, 0.10, 0.25, 0.10, -0.4, 0, -s * 2.15);
    }
    // Snarling curved upper fangs
    part(head, G.cone, C.fang, s * 0.068, -0.042, 0.335, 0.021, 0.112, 0.021, Math.PI + 0.12);
    part(head, G.cone, C.fang, s * 0.082, -0.038, 0.265, 0.014, 0.068, 0.014, Math.PI + 0.08);
  }

  // Articulated lower jaw with fangs & inner crimson tongue
  const jaw = joint(head, 0, -0.045, 0.12);
  ell(jaw, C.furDark, 0, -0.022, 0.12, 0.108, 0.038, 0.155);
  ell(jaw, C.scar, 0, -0.002, 0.13, 0.068, 0.014, 0.105);
  for (const s of [-1, 1]) {
    part(jaw, G.cone, C.fang, s * 0.054, 0.026, 0.215, 0.016, 0.074, 0.016, 0.12);
  }

  const arms = [];
  const legs = [];
  for (const s of [-1, 1]) {
    const shoulder = joint(torso, s * (isBoss ? 0.44 : 0.38), 0.53, 0.02);
    ell(shoulder, C.furDark, 0, -0.06, 0, isBoss ? 0.25 : 0.20, 0.24, 0.23);
    ell(shoulder, bodyMat, s * 0.02, -0.22, 0.015, isBoss ? 0.165 : 0.135, 0.27, 0.155);
    const elbow = joint(shoulder, s * 0.03, -0.40, 0);
    ell(elbow, bodyMat, 0, -0.18, 0.015, isBoss ? 0.148 : 0.122, 0.25, 0.135);
    // Boss broken iron wrist shackles & dangling 4-link chains
    if (isBoss) {
      part(elbow, G.cyl, C.iron, 0, -0.32, 0.02, 0.142, 0.098, 0.142);
      addChain(elbow, C.iron, s * 0.138, -0.38, 0.02, 4);
    }
    const hand = joint(elbow, 0, -0.39, 0.025);
    ell(hand, C.furDark, 0, -0.04, 0.025, 0.128, 0.12, 0.11);
    for (let j = 0; j < 4; j++) {
      const cx = (j - 1.5) * 0.058;
      part(hand, G.curvedClaw, C.fang, cx, -0.095, 0.055, 1.0, isBoss ? 1.2 : 0.9, 1.0);
    }
    arms.push({ shoulder, elbow, hand, s });

    const hip = joint(pelvis, s * 0.20, -0.06, 0);
    ell(hip, bodyMat, 0, -0.20, 0.025, isBoss ? 0.185 : 0.155, 0.30, 0.17);
    const knee = joint(hip, 0, -0.40, 0.05);
    rod(knee, C.furDark, [0, 0, 0], [0, -0.27, -0.11], 0.115, 0.070);
    ell(knee, bodyMat, 0, -0.08, 0, 0.115, 0.155, 0.115);
    const foot = joint(knee, 0, -0.29, -0.11);
    ell(foot, C.furDark, 0, -0.04, 0.10, 0.14, 0.095, 0.205);
    for (let j = 0; j < 3; j++) {
      part(foot, G.curvedClaw, C.fang, (j - 1) * 0.068, -0.045, 0.23, 0.85, 0.72, 0.85, -1.25);
    }
    legs.push({ hip, knee, foot, s });

    if (isBoss) {
      furMane(shoulder, [0, -0.04, 0], [0.25, 0.25, 0.25], 48, 0.21, furColors, n => n[1] > -0.2);
    }
  }

  // Swept feathered bushy silver-tipped tail
  const tail = joint(pelvis, 0, 0.02, -0.22);
  rod(tail, bodyMat, [0, 0, 0], [0, -0.10, -0.38], 0.10, 0.075);
  rod(tail, C.furDark, [0, -0.10, -0.38], [0, 0.06, -0.68], 0.078, 0.022);
  furMane(tail, [0, -0.04, -0.38], [0.09, 0.09, 0.30], Math.round(42 * d), 0.18, isBoss ? ['#ded5c8', '#c8beb0', '#5b5047'] : furColors);

  // Dense multi-layered curved fur-plume mane & shoulder hackles
  furMane(torso, [0, 0.54, -0.04], [0.47, 0.35, 0.31], Math.round(130 * d), isBoss ? 0.26 : 0.14, furColors, n => n[1] > -0.25 && n[2] < 0.65);
  furMane(torso, [0, 0.36, 0.02], [0.44, 0.38, 0.29], Math.round(88 * d), isBoss ? 0.18 : 0.10, furColors, n => n[2] < 0.45);
  furMane(head, [0, 0.10, -0.04], [0.23, 0.21, 0.20], Math.round(54 * d), isBoss ? 0.17 : 0.09, furColors, n => n[2] < 0.42);

  root.scale.setScalar(isBoss ? 1.32 : 0.84);
  return { body, pelvis, torso, head, arms, legs, tail, jaw, eyes };
}
