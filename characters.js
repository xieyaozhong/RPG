// Sculpted articulated 3D character rigs: Hero Knight, Werewolf (Boss Greyridge & Ashfang Stalker), Hollow Sentinel.
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';

const upVec = new T.Vector3(0, 1, 0);
const tmpDummy = new T.Object3D();

// Curved swept fur-plume blade (replaces straight cones for rich sculpted beast manes)
function makeFurPlumeGeo() {
  const pos = [
    // Base triangle (slightly cupped)
    -0.28, 0.0, 0.06,
     0.28, 0.0, 0.06,
     0.0,  0.04, -0.14,
    // Mid ring (arches outward & curves)
    -0.19, 0.52, 0.22,
     0.19, 0.52, 0.22,
     0.0,  0.54, 0.04,
    // Tapered sweeping tip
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

// Convex curved heater shield geometry
function makeCurvedShieldGeo(outline, depth, curve = 2.2) {
  const s = new T.Shape();
  outline.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  const g = new T.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.014,
    bevelSegments: 2,
    curveSegments: 6,
    steps: 1
  });
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    p.setZ(i, z - x * x * curve - Math.max(0, -y - 0.08) * 0.14);
  }
  p.needsUpdate = true;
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
  pauldronShell: new T.SphereGeometry(1, 14, 10, 0, Math.PI * 1.15, 0, Math.PI * 0.62),
  cuirass: makeLathe([
    [0.21, 0.04], [0.23, 0.18], [0.29, 0.38], [0.31, 0.50], [0.24, 0.60], [0.12, 0.64]
  ], 16),
  greave: makeLathe([
    [0.068, -0.35], [0.082, -0.22], [0.102, -0.09], [0.096, 0.02]
  ], 14),
  vambrace: makeLathe([
    [0.058, -0.25], [0.072, -0.14], [0.088, -0.02]
  ], 12),
  wolfTorso: makeLathe([
    [0.24, -0.02], [0.29, 0.16], [0.43, 0.42], [0.45, 0.58], [0.34, 0.72], [0.18, 0.78]
  ], 16),
  furPlume: makeFurPlumeGeo(),
  curvedClaw: new T.TubeGeometry(
    new T.QuadraticBezierCurve3(new T.Vector3(0, 0, 0), new T.Vector3(0, -0.075, 0.038), new T.Vector3(0, -0.135, 0.015)),
    6, 0.019, 6, false
  ),
  quillons: new T.TubeGeometry(
    new T.CatmullRomCurve3([
      new T.Vector3(-0.185, 0.175, 0),
      new T.Vector3(-0.09, 0.148, 0.008),
      new T.Vector3(0, 0.145, 0.01),
      new T.Vector3(0.09, 0.148, 0.008),
      new T.Vector3(0.185, 0.175, 0)
    ]),
    14, 0.018, 7, false
  ),
  hornR: new T.TubeGeometry(
    new T.CatmullRomCurve3([
      new T.Vector3(0.10, 0.21, 0),
      new T.Vector3(0.21, 0.26, 0.03),
      new T.Vector3(0.28, 0.36, 0.06),
      new T.Vector3(0.24, 0.48, 0.08)
    ]),
    10, 0.026, 7, false
  ),
  hornL: new T.TubeGeometry(
    new T.CatmullRomCurve3([
      new T.Vector3(-0.10, 0.21, 0),
      new T.Vector3(-0.21, 0.26, 0.03),
      new T.Vector3(-0.28, 0.36, 0.06),
      new T.Vector3(-0.24, 0.48, 0.08)
    ]),
    10, 0.026, 7, false
  ),
  shieldOuter: makeCurvedShieldGeo([[-0.23, 0.27], [0, 0.35], [0.23, 0.27], [0.22, -0.08], [0, -0.35], [-0.22, -0.08]], 0.034, 2.3),
  shieldInner: makeCurvedShieldGeo([[-0.195, 0.23], [0, 0.30], [0.195, 0.23], [0.185, -0.065], [0, -0.295], [-0.185, -0.065]], 0.028, 2.3),
  hoodDome: makeLathe([
    [0.145, -0.08], [0.168, 0.05], [0.165, 0.18], [0.125, 0.27], [0.055, 0.32], [0.008, 0.33]
  ], 16)
};

// Taper curvedClaw & horn tips nicely
for (const [geo, fn] of [
  [G.curvedClaw, t => 1 - t * 0.88],
  [G.hornR, t => 1 - t * 0.82],
  [G.hornL, t => 1 - t * 0.82]
]) {
  const p = geo.attributes.position;
  const minY = geo.boundingBox ? geo.boundingBox.min.y : (geo.computeBoundingBox(), geo.boundingBox.min.y);
  const maxY = geo.boundingBox.max.y;
  const span = Math.max(0.001, maxY - minY);
  if (geo === G.curvedClaw) {
    // Taper along length from y=0 down to tip
    for (let i = 0; i < p.count; i++) {
      const t = Math.max(0, Math.min(1, -p.getY(i) / span));
      const s = fn(t);
      p.setX(i, p.getX(i) * s);
    }
  } else {
    for (let i = 0; i < p.count; i++) {
      const t = Math.max(0, Math.min(1, (p.getY(i) - minY) / span));
      const s = fn(t);
      p.setZ(i, p.getZ(i) * (0.45 + 0.55 * s));
    }
  }
  p.needsUpdate = true;
  geo.computeVertexNormals();
}

const furInstMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, flatShading: true });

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
const ell = (p, m, x, y, z, a, b, c, rx = 0, ry = 0, rz = 0) => part(p, G.sphere, m, x, y, z, a, b, c, rx, ry, rz);
const block = (p, m, x, y, z, a, b, c, rx = 0, ry = 0, rz = 0) => part(p, G.box, m, x, y, z, a, b, c, rx, ry, rz);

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
    bevelThickness: 0.011,
    bevelSize: 0.013,
    bevelSegments: 2,
    steps: 1
  });
  return part(p, g, m, x, y, z, 1, 1, 1);
}

function studs(p, m, pts, r = 0.018) {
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

function makeCape(parent, material, widthTop = 0.60, widthBot = 1.12, length = 1.24, tattered = false) {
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

function addChain(parent, mat, x, y, z, links = 4) {
  for (let i = 0; i < links; i++) {
    part(parent, G.chainLink, mat, x, y - i * 0.055, z, 1, 1.15, 1, 0, (i % 2) * (Math.PI / 2), 0);
  }
}

export function buildHero(root, C) {
  const body = joint(root, 0, 0, 0);
  const pelvis = joint(body, 0, 0.88, 0);
  ell(pelvis, C.leatherDark, 0, 0.02, 0, 0.25, 0.16, 0.17);

  // Sculpted wasp-waist cuirass + gorget + baldric + back scabbard
  const torso = joint(body, 0, 0.98, 0);
  part(torso, G.cuirass, C.steel, 0, 0.0, 0.01, 1.0, 1.0, 0.72);
  part(torso, G.cuirass, C.darksteel, 0, 0.02, -0.02, 0.94, 0.96, 0.68);
  // Central vertical tapul breastplate & brass emblem
  plate(torso, C.steel, [[-0.14, 0.49], [0, 0.57], [0.14, 0.49], [0.095, 0.22], [0, 0.15], [-0.095, 0.22]], 0.032, 0, 0.01, 0.195);
  rod(torso, C.edge, [0, 0.17, 0.24], [0, 0.56, 0.24], 0.011);
  plate(torso, C.brass, [[0, 0.49], [0.052, 0.42], [0, 0.34], [-0.052, 0.42]], 0.014, 0, 0.01, 0.236);
  // High beveled gorget collar & dark crimson cowl scarf
  part(torso, G.ring, C.redCloth, 0, 0.61, -0.01, 0.19, 0.19, 0.32, Math.PI / 2);
  part(torso, G.ring, C.darksteel, 0, 0.64, 0.01, 0.165, 0.165, 0.24, Math.PI / 2);
  part(torso, G.ring, C.brass, 0, 0.66, 0.01, 0.162, 0.162, 0.08, Math.PI / 2);
  // Diagonal leather baldric strap across chest
  rod(torso, C.leather, [0.24, 0.54, 0.14], [-0.21, 0.08, 0.19], 0.032, 0.028);
  rod(torso, C.leather, [0.24, 0.54, -0.17], [-0.20, 0.08, -0.18], 0.030, 0.026);
  // Angled empty scabbard on back/hip
  rod(torso, C.leatherDark, [-0.14, 0.02, -0.22], [0.28, 0.56, -0.26], 0.038, 0.032);
  part(torso, G.cyl, C.brass, 0.26, 0.53, -0.26, 0.044, 0.07, 0.036, 0, 0, -0.68);
  part(torso, G.cone, C.brass, -0.17, -0.02, -0.22, 0.036, 0.09, 0.03, 0, 0, 2.46);

  // Layered waist faulds & double leather belt + crimson tabard
  for (let j = 0; j < 3; j++) {
    part(torso, G.ring, j % 2 ? C.darksteel : C.steel, 0, 0.06 + j * 0.052, 0.02, 0.23 - j * 0.008, 0.185, 0.22, Math.PI / 2);
  }
  part(pelvis, G.cyl, C.leatherDark, 0, 0.05, 0.01, 0.275, 0.10, 0.22);
  block(pelvis, C.brass, 0, 0.05, 0.22, 0.11, 0.082, 0.028);
  block(pelvis, C.darksteel, 0, 0.05, 0.238, 0.048, 0.038, 0.018);
  // Split embroidered crimson tabard
  plate(pelvis, C.redCloth, [[-0.085, 0.01], [0.085, 0.01], [0.105, -0.32], [0, -0.40], [-0.105, -0.32]], 0.014, 0, -0.03, 0.215);
  seam(pelvis, [[-0.072, -0.05, 0.238], [-0.086, -0.31, 0.238], [0, -0.37, 0.238], [0.086, -0.31, 0.238], [0.072, -0.05, 0.238]], C.brass, 0.006);

  // Sculpted brass hip lantern (Bloodborne / Elden Ring silhouette rim-light!)
  const lantern = joint(pelvis, 0.285, -0.02, 0.11);
  part(lantern, G.cyl, C.brass, 0, 0.06, 0, 0.05, 0.022, 0.05, 0, 0, 0, false);
  part(lantern, G.cyl, C.brass, 0, -0.07, 0, 0.052, 0.022, 0.052, 0, 0, 0, false);
  part(lantern, G.octa, C.lanternGlass, 0, -0.005, 0, 0.044, 0.062, 0.044, 0, 0, 0, false);
  const lanternLight = new T.PointLight(0xffb866, 5.2, 6.4, 2);
  lanternLight.position.set(0.08, 0.22, 0.24);
  lantern.add(lanternLight);

  // Gleaming sculpted Elite-Knight armet/sallet helmet with open-front hooded cowl behind it
  const head = joint(body, 0, 1.72, 0);
  ell(head, C.black, 0, -0.07, 0, 0.095, 0.11, 0.095);
  // Bright sculpted steel helm dome + beveled visor face-guard (fully visible in front!)
  ell(head, C.steel, 0, 0.11, 0.01, 0.155, 0.185, 0.168);
  part(head, G.hoodDome, C.steel, 0, 0.05, 0.02, 0.92, 0.86, 0.96);
  // Central bright steel comb crest curving from brow over crown to nape
  plate(head, C.edge, [[-0.012, 0.14], [0.012, 0.14], [0.010, 0.34], [-0.010, 0.34]], 0.24, 0, 0.02, -0.10);
  // Pointed knight visor faceplate with brass brow crown & dark horizontal eye slit
  plate(head, C.steel, [[-0.125, 0.13], [-0.08, 0.19], [0, 0.215], [0.08, 0.19], [0.125, 0.13], [0.105, -0.01], [0, -0.06], [-0.105, -0.01]], 0.055, 0, 0.01, 0.125);
  block(head, C.black, 0, 0.105, 0.186, 0.185, 0.030, 0.028); // recessed dark visor slit
  rod(head, C.edge, [0, -0.04, 0.198], [0, 0.22, 0.182], 0.011); // sharp vertical visor ridge
  seam(head, [[-0.13, 0.145, 0.165], [0, 0.205, 0.195], [0.13, 0.145, 0.165]], C.brass, 0.012); // brass brow crown
  seam(head, [[-0.11, 0.02, 0.172], [0, -0.045, 0.192], [0.11, 0.02, 0.172]], C.brass, 0.008); // brass chin trim
  // Soft subtle slate-blue hooded cowl draped ONLY behind/around the back of the helm
  part(head, G.cone, C.clothMid, 0, 0.15, -0.20, 0.13, 0.32, 0.12, -1.18);
  part(head, G.ring, C.clothMid, 0, 0.09, -0.02, 0.158, 0.185, 0.22, 0.12, 0, 0);

  // Arms & legs with sculpted 3-lame pauldrons, vambraces, greaves & tassets
  const arms = [];
  const legs = [];
  for (const s of [-1, 1]) {
    plate(pelvis, C.steel, [[-0.11, 0.02], [0.11, 0.02], [0.13, -0.20], [0, -0.26], [-0.13, -0.20]], 0.042, s * 0.20, -0.04, 0.105);
    studs(pelvis, C.rivet, [[s * 0.15, 0.04, 0.18], [s * 0.25, 0.04, 0.17]]);
    ell(torso, C.brass, s * 0.25, 0.56, 0.185, 0.046, 0.046, 0.022); // cape clasp
    ell(pelvis, C.leather, s * 0.245, -0.04, -0.04, 0.085, 0.11, 0.07); // pouch

    const shoulder = joint(torso, s * 0.34, 0.48, 0);
    // 3 overlapping curved pauldron lames
    for (let j = 0; j < 3; j++) {
      const pMat = j === 0 ? C.steel : j === 1 ? C.darksteel : C.edge;
      part(shoulder, G.pauldronShell, pMat, s * (0.02 + j * 0.024), 0.04 - j * 0.058, 0, 0.21 - j * 0.018, 0.18 - j * 0.015, 0.22 - j * 0.012, 0, s === -1 ? -Math.PI * 0.57 : Math.PI * 0.43, -s * (0.32 + j * 0.16));
      studs(shoulder, C.rivet, [[s * (0.11 + j * 0.02), -0.01 - j * 0.05, 0.165 - j * 0.012]], 0.014);
    }
    rod(shoulder, C.clothMid, [0, -0.06, 0], [s * 0.02, -0.29, 0], 0.085, 0.072);
    const elbow = joint(shoulder, s * 0.02, -0.29, 0);
    part(elbow, G.pauldronShell, C.steel, s * 0.02, 0.02, -0.02, 0.11, 0.11, 0.12, -Math.PI / 2, 0, s * 0.4); // couter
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
    part(knee, G.octa, C.edge, 0, 0.0, 0.085, 0.095, 0.095, 0.065); // poleyn knee cop
    part(knee, G.greave, C.steel, 0, 0.0, 0.0, 1.0, 1.0, 1.06); // sculpted fluted greave
    seam(knee, [[0, -0.05, 0.106], [0, -0.30, 0.082]], C.edge, 0.008);
    const foot = joint(knee, 0, -0.36, 0);
    ell(foot, C.darksteel, 0, -0.012, 0.068, 0.098, 0.072, 0.165);
    part(foot, G.cone, C.steel, 0, -0.012, 0.19, 0.078, 0.14, 0.058, Math.PI / 2); // pointed armored sabaton
    legs.push({ hip, knee, foot, s });
  }

  // Sculpted broadsword (curved quillons, faceted pommel, fuller groove)
  const sword = joint(arms[0].hand, 0, -0.015, 0.02);
  sword.rotation.x = Math.PI / 2;
  rod(sword, C.leatherDark, [0, -0.14, 0], [0, 0.145, 0], 0.026);
  for (let j = 0; j < 5; j++) part(sword, G.ring, C.brass, 0, -0.10 + j * 0.048, 0, 0.028, 0.028, 0.016, Math.PI / 2);
  part(sword, G.octa, C.brass, 0, -0.175, 0, 0.048, 0.062, 0.042); // teardrop pommel
  part(sword, G.quillons, C.brass, 0, 0, 0); // swept S-curve crossguard
  ell(sword, C.rivet, 0, 0.15, 0.024, 0.028, 0.032, 0.02);
  const bladeShape = [[-0.052, 0], [0.052, 0], [0.044, 0.78], [0, 1.02], [-0.044, 0.78]];
  plate(sword, C.blade, bladeShape, 0.016, 0, 0.16, -0.008);
  block(sword, C.darksteel, 0, 0.50, 0.009, 0.018, 0.56, 0.010); // recessed fuller
  block(sword, C.darksteel, 0, 0.50, -0.009, 0.018, 0.56, 0.010);

  // Convex curved heater shield
  const shield = joint(arms[1].hand, 0.04, 0.0, 0.01);
  shield.rotation.set(-0.24, 0.24, 0.06);
  part(shield, G.shieldOuter, C.brass, 0, 0.05, 0.08);
  part(shield, G.shieldInner, C.cloth, 0, 0.05, 0.108);
  ell(shield, C.edge, 0, 0.05, 0.155, 0.072, 0.074, 0.044); // center umbo boss
  block(shield, C.brass, 0, 0.05, 0.146, 0.032, 0.36, 0.016);
  block(shield, C.brass, 0, 0.07, 0.146, 0.24, 0.032, 0.016);

  const cape = makeCape(body, C.cape, 0.60, 1.12, 1.24, false);
  return { body, pelvis, torso, head, arms, legs, sword, shield, cape, lanternLight };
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

  // Fluted Gothic greathelm + twin curved TubeGeometry horns + crimson glowing eyes
  const head = joint(body, 0, 1.82, 0);
  part(head, G.hoodDome, C.rust, 0, 0.0, 0, 1.05, 1.05, 1.08);
  part(head, G.cyl, C.darksteel, 0, 0.10, 0, 0.148, 0.26, 0.156);
  block(head, C.black, 0, 0.11, 0.14, 0.20, 0.044, 0.045);
  rod(head, C.rustEdge, [0, -0.02, 0.165], [0, 0.31, 0.12], 0.014);
  for (const s of [-1, 1]) {
    block(head, C.eyeCrimson, s * 0.054, 0.11, 0.164, 0.050, 0.019, 0.014, 0, 0, 0, false);
    part(head, s === 1 ? G.hornR : G.hornL, C.iron, 0, 0.0, 0);
  }

  const arms = [];
  const legs = [];
  for (const s of [-1, 1]) {
    const shoulder = joint(torso, s * 0.37, 0.51, 0);
    part(shoulder, G.pauldronShell, C.rust, s * 0.03, 0.05, 0, 0.25, 0.21, 0.26, 0, s === -1 ? -Math.PI * 0.57 : Math.PI * 0.43, -s * 0.35);
    part(shoulder, G.cone, C.rustEdge, s * 0.18, 0.12, 0, 0.034, 0.20, 0.034, 0, 0, -s * 0.65);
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

  // Monumental chipped greatsword
  const sword = joint(arms[0].hand, 0, -0.02, 0.02);
  sword.rotation.x = Math.PI / 2;
  rod(sword, C.leatherDark, [0, -0.22, 0], [0, 0.18, 0], 0.032);
  part(sword, G.octa, C.rustEdge, 0, -0.26, 0, 0.056, 0.068, 0.048);
  part(sword, G.quillons, C.iron, 0, 0.04, 0, 1.35, 1.25, 1.2);
  plate(sword, C.rustEdge, [[-0.072, 0], [0.072, 0], [0.062, 0.98], [0, 1.32], [-0.062, 0.98]], 0.022, 0, 0.19, -0.011);
  block(sword, C.black, 0, 0.62, 0.012, 0.022, 0.72, 0.012);

  const cape = makeCape(body, C.redCloth, 0.60, 1.05, 1.34, true);
  root.scale.setScalar(1.07);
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
    const l = len * (0.72 + 0.55 * Math.sin(i * 19.3) ** 2);
    const dir = [normal[0] * 0.68, normal[1] * 0.32 - 0.62, normal[2] * 0.45 - 0.38];
    a.push({ p, s: [l * 0.52, l, l * 0.46], dir, c: colors[i % colors.length] });
  }
  localBatch(parent, G.furPlume, furInstMat, a);
}

export function buildWolf(root, C, isBoss = true) {
  const bodyMat = isBoss ? C.fur : C.stalkerFur;
  const furColors = isBoss
    ? ['#bfb5a8', '#8d7f72', '#5b5047', '#423b37', '#d2c9bc']
    : ['#4d4b52', '#38363c', '#2a2930', '#5c5856'];
  const eyeMat = isBoss ? C.eyeAmber : C.eyePale;
  const d = isBoss ? 1.0 : 0.48;

  const body = joint(root, 0, 0, 0);
  const pelvis = joint(body, 0, 1.02, 0);
  const torso = joint(body, 0, 1.04, 0);
  ell(pelvis, C.furDark, 0, 0, 0, 0.31, 0.22, 0.22);
  // Muscular sculpted barrel-chest ribcage tapering to lean waist
  part(torso, G.wolfTorso, bodyMat, 0, 0, 0, 1.02, 1.0, 0.72, 0.22);
  ell(torso, isBoss ? C.furLight : C.fur, 0, 0.36, 0.16, 0.29, 0.34, 0.18);
  ell(torso, C.furDark, 0, 0.56, -0.14, 0.39, 0.30, 0.24); // hunched wolf hump

  // Boss-only jagged pale-bone dorsal spines & diagonal chest battle scars
  if (isBoss) {
    for (let i = 0; i < 6; i++) {
      const sc = 1 - i * 0.11;
      part(torso, G.cone, C.fang, 0, 0.72 - i * 0.11, -0.22 - i * 0.045, 0.044 * sc, 0.25 * sc, 0.052 * sc, -1.08 + i * 0.06);
    }
    for (let i = 0; i < 3; i++) {
      rod(torso, C.scar, [-0.14 + i * 0.065, 0.52, 0.31], [0.08 + i * 0.065, 0.26, 0.30], 0.011);
    }
  }

  // Sculpted angular lupine cranium & elongated muzzle
  const head = joint(torso, 0, 0.78, 0.14);
  ell(head, bodyMat, 0, 0.08, 0, 0.22, 0.22, 0.22);
  ell(head, C.furDark, 0, 0.08, 0.13, 0.165, 0.13, 0.18);
  // Tapered upper snout bridge
  plate(head, bodyMat, [[-0.125, 0.07], [0.125, 0.07], [0.085, -0.02], [-0.085, -0.02]], 0.24, 0, 0.01, 0.15);
  ell(head, isBoss ? C.furLight : C.fur, 0, -0.01, 0.25, 0.125, 0.07, 0.18);
  ell(head, C.black, 0, 0.028, 0.415, 0.068, 0.048, 0.048); // wet nose leather

  const eyes = [];
  for (const s of [-1, 1]) {
    // Tall pointed ears with dark inner ear
    part(head, G.cone, bodyMat, s * 0.155, 0.29, -0.02, 0.095, 0.31, 0.095, 0.08, 0, -s * 0.24);
    part(head, G.cone, C.skinshadow, s * 0.158, 0.27, 0.032, 0.052, 0.20, 0.04, 0.08, 0, -s * 0.24);
    // Heavy fierce overhanging brow ridge & glowing almond eyes
    ell(head, C.furDark, s * 0.105, 0.13, 0.175, 0.088, 0.036, 0.045, 0.2, 0, s * 0.26);
    eyes.push(ell(head, eyeMat, s * 0.104, 0.09, 0.205, 0.042, 0.02, 0.016));
    ell(head, C.eyeDark, s * 0.104, 0.09, 0.218, 0.008, 0.016, 0.006);
    // Cheek ruff blades
    for (let j = 0; j < 3; j++) {
      part(head, G.furPlume, isBoss ? C.furSilver : C.furDark, s * (0.17 + j * 0.018), -0.02 + j * 0.055, 0.04, 0.10, 0.24, 0.10, -0.4, 0, -s * 2.15);
    }
    // Upper fangs
    part(head, G.cone, C.fang, s * 0.068, -0.042, 0.33, 0.020, 0.105, 0.020, Math.PI);
    part(head, G.cone, C.fang, s * 0.082, -0.038, 0.26, 0.014, 0.065, 0.014, Math.PI);
  }

  // Articulated lower jaw with fangs & inner crimson tongue
  const jaw = joint(head, 0, -0.045, 0.12);
  ell(jaw, C.furDark, 0, -0.022, 0.12, 0.108, 0.038, 0.155);
  ell(jaw, C.scar, 0, -0.002, 0.13, 0.068, 0.014, 0.105);
  for (const s of [-1, 1]) {
    part(jaw, G.cone, C.fang, s * 0.054, 0.024, 0.21, 0.015, 0.07, 0.015, 0.1);
  }

  const arms = [];
  const legs = [];
  for (const s of [-1, 1]) {
    const shoulder = joint(torso, s * 0.43, 0.53, 0.02);
    ell(shoulder, C.furDark, 0, -0.06, 0, 0.24, 0.24, 0.23);
    ell(shoulder, bodyMat, s * 0.02, -0.22, 0.015, 0.155, 0.27, 0.155);
    const elbow = joint(shoulder, s * 0.03, -0.40, 0);
    ell(elbow, bodyMat, 0, -0.18, 0.015, 0.14, 0.25, 0.135);
    // Boss broken iron wrist shackles & dangling chains!
    if (isBoss) {
      part(elbow, G.cyl, C.iron, 0, -0.32, 0.02, 0.135, 0.095, 0.135);
      addChain(elbow, C.iron, s * 0.13, -0.38, 0.02, s === -1 ? 4 : 3);
    }
    const hand = joint(elbow, 0, -0.39, 0.025);
    ell(hand, C.furDark, 0, -0.04, 0.025, 0.128, 0.12, 0.11);
    for (let j = 0; j < 4; j++) {
      const cx = (j - 1.5) * 0.058;
      part(hand, G.curvedClaw, C.fang, cx, -0.095, 0.055, 1.0, isBoss ? 1.15 : 0.9, 1.0);
    }
    arms.push({ shoulder, elbow, hand, s });

    const hip = joint(pelvis, s * 0.20, -0.06, 0);
    ell(hip, bodyMat, 0, -0.20, 0.025, 0.18, 0.30, 0.17);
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
      furMane(shoulder, [0, -0.04, 0], [0.24, 0.24, 0.24], 42, 0.20, furColors, n => n[1] > -0.2);
    }
  }

  // Swept feathered bushy tail
  const tail = joint(pelvis, 0, 0.02, -0.22);
  rod(tail, bodyMat, [0, 0, 0], [0, -0.10, -0.38], 0.10, 0.075);
  rod(tail, C.furDark, [0, -0.10, -0.38], [0, 0.06, -0.68], 0.078, 0.022);
  furMane(tail, [0, -0.04, -0.38], [0.09, 0.09, 0.28], Math.round(36 * d), 0.17, furColors);

  // Sculpted curved fur-plume mane & shoulder hackles
  furMane(torso, [0, 0.54, -0.04], [0.46, 0.34, 0.30], Math.round(115 * d), isBoss ? 0.24 : 0.15, furColors, n => n[1] > -0.25 && n[2] < 0.65);
  furMane(torso, [0, 0.36, 0.02], [0.43, 0.38, 0.28], Math.round(80 * d), isBoss ? 0.17 : 0.11, furColors, n => n[2] < 0.45);
  furMane(head, [0, 0.10, -0.04], [0.23, 0.21, 0.20], Math.round(48 * d), isBoss ? 0.16 : 0.10, furColors, n => n[2] < 0.42);

  root.scale.setScalar(isBoss ? 1.26 : 0.82);
  return { body, pelvis, torso, head, arms, legs, tail, jaw, eyes };
}
