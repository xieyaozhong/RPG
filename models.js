// Procedural textures, articulated 3D character rigs (Knight, Werewolf, Hollow Sentinel),
// and batched dark-fantasy world builder for Ashen Hollow.
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';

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

function makeRand(seed) {
  let k = seed >>> 0;
  return () => {
    k = (Math.imul(k, 1664525) + 1013904223) >>> 0;
    return k / 4294967296;
  };
}

export function createSoftTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.28, 'rgba(255,255,255,0.48)');
  r.addColorStop(0.62, 'rgba(255,255,255,0.14)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}

function makeSurfaceTexture(kind, maxAniso) {
  const c = document.createElement('canvas');
  c.width = c.height = 384; // Crisp + fast startup (44% fewer pixels than 512, generated once per kind)
  const q = c.getContext('2d');
  const n = c.width;
  const im = q.createImageData(n, n);
  const hash = (x, y) => {
    const v = Math.sin(x * 127.1 + y * 311.7 + 41.3) * 43758.5453;
    return v - Math.floor(v);
  };
  const noise = (x, y, s) => {
    const a = Math.floor(x / s);
    const b = Math.floor(y / s);
    let u = x / s - a;
    let v = y / s - b;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    return (hash(a, b) * (1 - u) + hash(a + 1, b) * u) * (1 - v) +
      (hash(a, b + 1) * (1 - u) + hash(a + 1, b + 1) * u) * v;
  };
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const a = noise(x, y, 72) * 0.46 + noise(x, y, 24) * 0.26 + noise(x, y, 7) * 0.19 + noise(x, y, 2) * 0.09;
      const b = hash(x, y) * 16 - 8;
      const k = (y * n + x) * 4;
      const rgb = kind === 'earth'
        ? [62 + a * 64, 59 + a * 56, 39 + a * 42]
        : kind === 'slate'
          ? [34 + a * 50, 41 + a * 54, 46 + a * 56]
          : kind === 'timber'
            ? [54 + a * 76, 39 + a * 54, 27 + a * 36]
            : [78 + a * 82, 77 + a * 77, 70 + a * 69];
      if (kind === 'earth' && noise(x + 400, y, 52) > 0.58) {
        rgb[0] -= 13;
        rgb[1] += 5;
        rgb[2] -= 4;
      }
      im.data[k] = Math.max(0, Math.min(255, rgb[0] + b));
      im.data[k + 1] = Math.max(0, Math.min(255, rgb[1] + b));
      im.data[k + 2] = Math.max(0, Math.min(255, rgb[2] + b));
      im.data[k + 3] = 255;
    }
  }
  q.putImageData(im, 0, 0);

  const line = (x1, y1, x2, y2, col, w) => {
    q.strokeStyle = col;
    q.lineWidth = w;
    q.beginPath();
    q.moveTo(x1, y1);
    q.lineTo(x2, y2);
    q.stroke();
  };

  if (kind === 'stone' || kind === 'slate') {
    const sy = kind === 'slate' ? 32 : 48;
    const sx = kind === 'slate' ? 48 : 96;
    for (let row = -1; row < n / sy + 1; row++) {
      const y = row * sy;
      for (let col = -1; col < n / sx + 1; col++) {
        const x = col * sx + (row % 2) * sx * 0.5;
        const d = hash(col, row);
        q.fillStyle = `rgba(${d > 0.5 ? '210,202,174' : '12,15,15'},${0.05 + Math.abs(d - 0.5) * 0.16})`;
        q.fillRect(x + 2, y + 2, sx - 4, sy - 4);
        line(x, y, x + sx, y, '#242829', 3);
        line(x, y, x, y + sy, '#272827', 2.5);
        line(x + 2, y + 2, x + sx - 2, y + 2, '#93908466', 1.5);
      }
    }
  } else if (kind === 'timber') {
    for (let j = 0; j < 110; j++) {
      const y = hash(j, 10) * n;
      q.strokeStyle = j % 3 ? '#201a1640' : '#b0956a44';
      q.lineWidth = 0.5 + hash(j, 11) * 1.6;
      q.beginPath();
      q.moveTo(0, y);
      q.bezierCurveTo(110, y + hash(j, 20) * 11, 250, y - hash(j, 30) * 12, n, y + 2);
      q.stroke();
    }
    for (let y = 0; y < n; y += 48) {
      line(0, y, n, y, '#241c17', 3);
      line(0, y + 2, n, y + 2, '#a88a6655', 1.5);
    }
  } else if (kind === 'earth') {
    for (let j = 0; j < 3200; j++) {
      const x = hash(j, 71) * n;
      const y = hash(j, 73) * n;
      const l = 1 + hash(j, 79) * 4;
      q.strokeStyle = j % 4 === 0 ? '#9c916155' : j % 3 ? '#252d1d66' : '#76815477';
      q.lineWidth = 1;
      q.beginPath();
      q.moveTo(x, y);
      q.lineTo(x + l, y - l * 0.6);
      q.stroke();
    }
  }

  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = Math.min(8, maxAniso);
  return t;
}

function makeCharMap(kind, maxAniso) {
  const c = document.createElement('canvas');
  c.width = c.height = 192;
  const q = c.getContext('2d');
  const rand = makeRand(kind.charCodeAt(0) * 131 + 177);
  q.fillStyle = kind === 'steel' ? '#b3b3b3' : kind === 'wool' ? '#aaa4a3' : kind === 'fur' ? '#a59b8f' : '#aba49a';
  q.fillRect(0, 0, 192, 192);
  for (let j = 0; j < 7000; j++) {
    const x = rand() * 192;
    const y = rand() * 192;
    const l = 1 + rand() * 4;
    q.strokeStyle = rand() < 0.5 ? '#22222222' : '#ffffff29';
    q.lineWidth = kind === 'fur' ? 0.85 : 0.5;
    q.beginPath();
    q.moveTo(x, y);
    q.lineTo(x + (kind === 'fur' ? l * 0.32 : l), y + (kind === 'fur' ? l * 1.9 : rand() * 1.2));
    q.stroke();
  }
  if (kind === 'wool') {
    for (let j = 0; j < 192; j += 3) {
      q.fillStyle = '#22222219';
      q.fillRect(j, 0, 1, 192);
      q.fillRect(0, j, 192, 1);
    }
  } else if (kind === 'steel') {
    for (let j = 0; j < 90; j++) {
      const x = rand() * 192;
      const y = rand() * 192;
      q.strokeStyle = '#ffffff36';
      q.beginPath();
      q.moveTo(x, y);
      q.lineTo(x + rand() * 20, y + rand() * 2.5);
      q.stroke();
    }
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = Math.min(4, maxAniso);
  return t;
}

export function createPalette(renderer) {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const mat = (color, extra = {}) => new T.MeshStandardMaterial({ color, roughness: 0.94, ...extra });
  const metal = (color, r = 0.36) => new T.MeshStandardMaterial({ color, metalness: 0.72, roughness: r });

  const steelMap = makeCharMap('steel', maxAniso);
  const woolMap = makeCharMap('wool', maxAniso);
  const leatherMap = makeCharMap('leather', maxAniso);
  const furMap = makeCharMap('fur', maxAniso);

  const C = {
    steel: metal(0x66707a, 0.35),
    edge: metal(0xb8c0c2, 0.28),
    darksteel: metal(0x313a43, 0.44),
    rust: metal(0x463d39, 0.58),
    rustEdge: metal(0x7c6a5c, 0.46),
    brass: metal(0xa6894b, 0.38),
    trim: metal(0x88754a, 0.4),
    rivet: metal(0xb9a882, 0.32),
    blade: metal(0xc3cfd4, 0.22),
    cloth: mat(0x333b47),
    cape: mat(0x34313d, { side: T.DoubleSide }),
    redCloth: mat(0x5c363a, { side: T.DoubleSide }),
    leather: mat(0x49392e),
    black: mat(0x1f242a),
    skin: mat(0xb69c83),
    skinshadow: mat(0x745c4d),
    fur: mat(0x4a423d),
    furLight: mat(0x83756a),
    furDark: mat(0x28282c),
    fang: mat(0xdccfb4),
    eyeAmber: new T.MeshBasicMaterial({ color: 0xf0b24d }),
    eyeCrimson: new T.MeshBasicMaterial({ color: 0xff4b3a }),
    eyePale: new T.MeshBasicMaterial({ color: 0xe6d48a }),
    eyeDark: mat(0x222024),
    emberGlow: new T.MeshBasicMaterial({ color: 0xffb34d })
  };

  for (const m of [C.steel, C.darksteel, C.rust, C.rustEdge, C.edge, C.blade, C.brass, C.trim, C.rivet]) {
    m.bumpMap = steelMap;
    m.bumpScale = 0.014;
    m.roughness = Math.max(0.26, m.roughness);
  }
  for (const m of [C.cloth, C.cape, C.redCloth]) {
    m.map = woolMap;
    m.bumpMap = woolMap;
    m.bumpScale = 0.016;
  }
  C.leather.map = leatherMap;
  C.leather.bumpMap = leatherMap;
  C.leather.bumpScale = 0.017;
  for (const m of [C.fur, C.furLight, C.furDark]) {
    m.map = furMap;
    m.bumpMap = furMap;
    m.bumpScale = 0.032;
  }

  // Procedural studio reflection map for metallic armor & blades
  try {
    const envScene = new T.Scene();
    envScene.background = new T.Color(0x505a65);
    const lightGeo = new T.PlaneGeometry(15, 12);
    for (const [x, y, z, col, power] of [
      [-8, 8, 6, 0xe4f1ff, 3.2],
      [8, 4, -7, 0xe0be90, 2.3],
      [0, 12, 0, 0xc3d1e0, 2.6]
    ]) {
      const p = new T.Mesh(
        lightGeo,
        new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(power), side: T.DoubleSide })
      );
      p.position.set(x, y, z);
      p.lookAt(0, 0, 0);
      envScene.add(p);
    }
    const pm = new T.PMREMGenerator(renderer);
    const env = pm.fromScene(envScene, 0.07, 0.1, 60);
    for (const m of [C.steel, C.darksteel, C.rust, C.rustEdge, C.edge, C.blade, C.brass, C.trim, C.rivet]) {
      m.envMap = env.texture;
      m.envMapIntensity = 0.65;
    }
    pm.dispose();
    envScene.traverse(o => { if (o.material) o.material.dispose(); });
    lightGeo.dispose();
  } catch (e) {
    console.warn('Character reflections unavailable', e);
  }

  return { C, maxAniso, mat };
}

// Shared primitive geometries for all articulated rigs (reused across enemies)
const charGeo = {
  sphere: new T.SphereGeometry(1, 16, 12),
  box: new T.BoxGeometry(1, 1, 1),
  cyl: new T.CylinderGeometry(1, 1, 1, 12),
  cone: new T.ConeGeometry(1, 1, 10),
  furCone: new T.ConeGeometry(1, 1, 5),
  ring: new T.TorusGeometry(1, 0.13, 6, 20),
  unitRod: new T.CylinderGeometry(1, 1, 1, 8)
};
const furInstMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96 });
const upVec = new T.Vector3(0, 1, 0);
const tmpDummy = new T.Object3D();

function part(parent, g, m, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, cast = true) {
  const o = new T.Mesh(g, m);
  o.position.set(x, y, z);
  o.scale.set(sx, sy, sz);
  o.rotation.set(rx, ry, rz);
  o.castShadow = cast;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
const ell = (p, m, x, y, z, a, b, c, rx = 0, ry = 0, rz = 0) => part(p, charGeo.sphere, m, x, y, z, a, b, c, rx, ry, rz);
const block = (p, m, x, y, z, a, b, c, rx = 0, ry = 0, rz = 0) => part(p, charGeo.box, m, x, y, z, a, b, c, rx, ry, rz);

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
  const g = r1 === r2 && segments <= 8 ? charGeo.unitRod : new T.CylinderGeometry(r2, r1, d.length(), segments);
  const o = new T.Mesh(g, m);
  o.position.copy(A.add(B).multiplyScalar(0.5));
  o.quaternion.setFromUnitVectors(upVec, d.clone().normalize());
  if (g === charGeo.unitRod) o.scale.set(r1, d.length(), r1);
  o.castShadow = true;
  p.add(o);
  return o;
}

function plate(p, m, outline, depth = 0.04, x = 0, y = 0, z = 0) {
  const s = new T.Shape();
  outline.forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b)));
  s.closePath();
  const g = new T.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.013,
    bevelSize: 0.015,
    bevelSegments: 2,
    steps: 1
  });
  return part(p, g, m, x, y, z, 1, 1, 1);
}

function studs(p, m, pts, r = 0.02) {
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

function makeCape(parent, material, widthTop = 0.57, widthBot = 1.05, length = 1.17) {
  const cols = 10;
  const rows = 12;
  const pos = [];
  const uv = [];
  const idx = [];
  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    for (let i = 0; i <= cols; i++) {
      const u = i / cols;
      pos.push(
        (u - 0.5) * (widthTop + v * (widthBot - widthTop)),
        1.61 - v * length,
        -0.19 - v * 0.12 + Math.cos(u * 6 * Math.PI) * 0.024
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

function mail(parent, mat, x, y, z, w, height) {
  const a = [];
  for (let j = 0; j < Math.ceil(height / 0.042); j++) {
    for (let i = 0; i < Math.ceil(w / 0.048); i++) {
      const px = x - w / 2 + i * 0.048 + (j % 2) * 0.024;
      if (px > x + w / 2) continue;
      a.push({ p: [px, y - j * 0.042, z - Math.abs(px - x) * 0.13], s: [0.022, 0.022, 0.01], rot: [0, 0, j % 2 ? 0.45 : -0.45] });
    }
  }
  localBatch(parent, charGeo.ring, mat, a);
}

export function buildHero(root, C) {
  const body = joint(root, 0, 0, 0);
  const pelvis = joint(body, 0, 0.88, 0);
  ell(pelvis, C.leather, 0, 0.01, 0, 0.26, 0.18, 0.17);

  const torso = joint(body, 0, 0.98, 0);
  ell(torso, C.cloth, 0, 0.27, 0, 0.32, 0.35, 0.2);
  ell(torso, C.darksteel, 0, 0.31, -0.065, 0.3, 0.31, 0.13);
  plate(torso, C.steel, [[-0.29, 0.49], [-0.19, 0.61], [0.19, 0.61], [0.29, 0.49], [0.23, 0.21], [0, 0.12], [-0.23, 0.21]], 0.07, 0, 0, 0.14);
  plate(torso, C.darksteel, [[-0.13, 0.49], [0, 0.56], [0.13, 0.49], [0.09, 0.25], [0, 0.20], [-0.09, 0.25]], 0.025, 0, 0, 0.22);
  rod(torso, C.edge, [-0.27, 0.47, 0.225], [0, 0.24, 0.25], 0.012);
  rod(torso, C.edge, [0.27, 0.47, 0.225], [0, 0.24, 0.25], 0.012);
  for (let j = 0; j < 4; j++) {
    ell(torso, j % 2 ? C.steel : C.darksteel, 0, 0.09 + j * 0.047, 0.12, 0.235 - j * 0.006, 0.045, 0.09);
  }
  plate(torso, C.brass, [[-0.035, 0.45], [0, 0.50], [0.035, 0.45], [0, 0.39]], 0.017, 0, 0, 0.257);

  block(pelvis, C.leather, 0, 0.035, 0.008, 0.51, 0.105, 0.36);
  block(pelvis, C.brass, 0, 0.035, 0.205, 0.115, 0.085, 0.028);
  block(pelvis, C.darksteel, 0, 0.035, 0.225, 0.052, 0.041, 0.019);
  for (const s of [-1, 1]) {
    plate(pelvis, C.darksteel, [[-0.105, 0.025], [0.105, 0.025], [0.12, -0.18], [0, -0.235], [-0.12, -0.18]], 0.055, s * 0.19, -0.035, 0.11);
    studs(pelvis, C.brass, [[s * 0.16, 0.05, 0.19], [s * 0.25, 0.05, 0.19]]);
  }

  const head = joint(body, 0, 1.73, 0);
  ell(head, C.black, 0, -0.09, 0, 0.105, 0.13, 0.102);
  ell(head, C.skin, 0, 0.065, 0.032, 0.118, 0.155, 0.115);
  ell(head, C.skinshadow, 0, -0.002, 0.099, 0.082, 0.063, 0.056);
  ell(head, C.skin, 0, 0.052, 0.151, 0.024, 0.045, 0.026);
  ell(head, C.cloth, 0, 0.10, -0.052, 0.155, 0.20, 0.15);
  ell(head, C.cloth, -0.117, 0.075, 0.023, 0.047, 0.145, 0.11, 0, 0, -0.10);
  ell(head, C.cloth, 0.117, 0.075, 0.023, 0.047, 0.145, 0.11, 0, 0, 0.10);
  plate(head, C.darksteel, [[-0.135, 0.14], [-0.10, 0.235], [0, 0.275], [0.10, 0.235], [0.135, 0.14], [0.055, 0.12], [0, 0.15], [-0.055, 0.12]], 0.034, 0, 0, 0.106);
  plate(head, C.darksteel, [[-0.11, 0.14], [-0.07, 0.20], [0, 0.23], [0.07, 0.20], [0.11, 0.14], [0.08, 0.13], [0, 0.155], [-0.08, 0.13]], 0.022, 0, 0, 0.145);
  rod(head, C.trim, [0, 0.26, 0.115], [0, 0.18, 0.171], 0.008);
  rod(head, C.brass, [-0.10, 0.154, 0.15], [0, 0.19, 0.158], 0.009);
  rod(head, C.brass, [0, 0.19, 0.158], [0.10, 0.154, 0.15], 0.009);

  const arms = [];
  const legs = [];
  for (const s of [-1, 1]) {
    ell(head, C.skinshadow, s * 0.048, 0.083, 0.133, 0.041, 0.018, 0.021);
    ell(head, C.eyeDark, s * 0.046, 0.083, 0.151, 0.024, 0.008, 0.007);
    rod(head, C.darksteel, [s * 0.116, 0.14, 0.12], [s * 0.11, -0.025, 0.105], 0.018);

    const shoulder = joint(torso, s * 0.33, 0.47, 0);
    ell(shoulder, C.darksteel, 0, -0.065, 0, 0.16, 0.15, 0.19);
    ell(shoulder, C.steel, s * 0.018, -0.015, 0.015, 0.185, 0.13, 0.205, 0, 0, s * 0.12);
    ell(shoulder, C.edge, s * 0.055, -0.04, 0.012, 0.145, 0.055, 0.195, 0, 0, s * 0.14);
    studs(shoulder, C.brass, [[s * 0.085, 0.015, 0.166], [s * 0.13, -0.05, 0.13]]);
    for (let j = 0; j < 2; j++) {
      ell(shoulder, j === 1 ? C.edge : C.darksteel, s * (0.048 + j * 0.04), -0.066 - j * 0.045, 0.02, 0.15 - j * 0.025, 0.055, 0.175 - j * 0.014, 0, 0, s * 0.24);
    }
    rod(shoulder, C.cloth, [0, -0.06, 0], [s * 0.025, -0.30, 0], 0.089, 0.075);
    ell(shoulder, C.steel, s * 0.012, -0.17, 0.018, 0.09, 0.13, 0.105);

    const elbow = joint(shoulder, s * 0.025, -0.29, 0);
    ell(elbow, C.darksteel, 0, 0, 0, 0.093, 0.088, 0.095);
    rod(elbow, C.leather, [0, 0, 0], [0, -0.26, 0.013], 0.08, 0.061);
    ell(elbow, C.steel, 0, -0.12, 0.02, 0.087, 0.13, 0.092);
    ell(elbow, C.edge, 0, -0.21, 0.013, 0.078, 0.038, 0.084);
    seam(elbow, [[0, -0.025, 0.105], [0, -0.22, 0.108]], C.trim, 0.008);

    const hand = joint(elbow, 0, -0.27, 0.013);
    ell(hand, C.leather, 0, -0.025, 0, 0.064, 0.082, 0.055);
    ell(hand, C.steel, 0, -0.018, 0.035, 0.056, 0.05, 0.028);
    arms.push({ shoulder, elbow, hand, s });

    const hip = joint(pelvis, s * 0.14, -0.06, 0);
    rod(hip, C.cloth, [0, 0, 0], [0, -0.36, 0], 0.113, 0.093);
    ell(hip, C.darksteel, 0, -0.155, 0.035, 0.12, 0.21, 0.116);
    plate(hip, C.steel, [[-0.082, 0.04], [0.082, 0.04], [0.1, -0.19], [0, -0.27], [-0.1, -0.19]], 0.025, 0, 0, 0.125);

    const knee = joint(hip, 0, -0.355, 0);
    ell(knee, C.steel, 0, 0, 0.058, 0.114, 0.102, 0.105);
    rod(knee, C.leather, [0, -0.04, 0], [0, -0.35, 0], 0.091, 0.067);
    ell(knee, C.darksteel, 0, -0.18, 0.033, 0.088, 0.19, 0.09);
    plate(knee, C.steel, [[-0.072, 0.02], [0.072, 0.02], [0.067, -0.26], [0, -0.31], [-0.067, -0.26]], 0.025, 0, -0.055, 0.104);
    seam(knee, [[0, -0.075, 0.16], [0, -0.24, 0.158]], C.edge, 0.008);

    const foot = joint(knee, 0, -0.36, 0);
    ell(foot, C.leather, 0, -0.015, 0.067, 0.105, 0.078, 0.171);
    ell(foot, C.steel, 0, -0.005, 0.145, 0.101, 0.065, 0.09);
    legs.push({ hip, knee, foot, s });

    // Trim, clasps, chainmail, pouches
    seam(torso, [[s * 0.285, 0.48, 0.225], [s * 0.19, 0.60, 0.225], [s * 0.075, 0.60, 0.225]], C.trim, 0.011);
    seam(torso, [[s * 0.025, 0.43, 0.263], [s * 0.076, 0.385, 0.263], [s * 0.10, 0.33, 0.255]], C.trim, 0.006);
    mail(torso, C.darksteel, s * 0.255, 0.48, 0.11, 0.11, 0.28);
    ell(torso, C.trim, s * 0.24, 0.53, 0.225, 0.055, 0.055, 0.025);
    rod(torso, C.leather, [s * 0.235, 0.52, -0.18], [-s * 0.17, 0.08, -0.205], 0.026, 0.022);
    ell(pelvis, C.leather, s * 0.235, -0.055, -0.03, 0.092, 0.115, 0.072);
  }

  // Front crimson tabard with brass border
  plate(pelvis, C.redCloth, [[-0.075, 0.01], [0.075, 0.01], [0.09, -0.28], [0, -0.35], [-0.09, -0.28]], 0.016, 0, -0.036, 0.205);
  seam(pelvis, [[-0.064, -0.06, 0.232], [-0.071, -0.28, 0.232], [0, -0.33, 0.232], [0.071, -0.28, 0.232], [0.064, -0.06, 0.232]], C.trim, 0.006);

  // Broadsword (right hand, s = -1 in +Z forward)
  const sword = joint(arms[0].hand, 0, -0.015, 0.02);
  sword.rotation.x = Math.PI / 2;
  rod(sword, C.leather, [0, -0.11, 0], [0, 0.15, 0], 0.027);
  ell(sword, C.brass, 0, -0.13, 0, 0.044, 0.044, 0.038);
  block(sword, C.brass, 0, 0.15, 0, 0.30, 0.045, 0.052);
  for (const s of [-1, 1]) ell(sword, C.rivet, s * 0.15, 0.15, 0, 0.025, 0.025, 0.027);
  const bladeShape = [[-0.05, 0], [0.05, 0], [0.046, 0.72], [0, 0.94], [-0.046, 0.72]];
  plate(sword, C.blade, bladeShape, 0.019, 0, 0.17, -0.009);
  rod(sword, C.edge, [0, 0.19, 0.014], [0, 0.92, 0.014], 0.006);

  // Heater shield (left hand)
  const shield = joint(arms[1].hand, 0.03, 0, 0);
  shield.rotation.x = -0.25;
  shield.rotation.y = 0.2;
  const outline = [[-0.22, 0.26], [0, 0.34], [0.22, 0.26], [0.22, -0.08], [0, -0.34], [-0.22, -0.08]];
  plate(shield, C.brass, outline, 0.044, 0, 0.05, 0.08);
  plate(shield, C.darksteel, outline.map(([x, y]) => [x * 0.86, y * 0.86]), 0.036, 0, 0.05, 0.13);
  ell(shield, C.steel, 0, 0.04, 0.185, 0.075, 0.077, 0.045);
  plate(shield, C.brass, [[-0.018, 0.13], [0.018, 0.13], [0.018, 0.015], [0.10, 0.015], [0.10, -0.015], [0.018, -0.015], [0.018, -0.14], [-0.018, -0.14], [-0.018, -0.015], [-0.10, -0.015], [-0.10, 0.015], [-0.018, 0.015]], 0.012, 0, 0.04, 0.196);

  const cape = makeCape(body, C.cape);
  return { body, pelvis, torso, head, arms, legs, sword, shield, cape };
}

export function buildSentinel(root, C) {
  // Hollow Sentinel: taller, weathered rusted-iron knight with crimson visor eyes & greatsword
  const body = joint(root, 0, 0, 0);
  const pelvis = joint(body, 0, 0.92, 0);
  ell(pelvis, C.black, 0, 0.01, 0, 0.27, 0.18, 0.17);

  const torso = joint(body, 0, 1.02, 0);
  ell(torso, C.black, 0, 0.29, 0, 0.33, 0.36, 0.21);
  plate(torso, C.rust, [[-0.31, 0.52], [-0.20, 0.64], [0.20, 0.64], [0.31, 0.52], [0.24, 0.20], [0, 0.11], [-0.24, 0.20]], 0.075, 0, 0, 0.14);
  plate(torso, C.darksteel, [[-0.14, 0.50], [0, 0.57], [0.14, 0.50], [0.09, 0.23], [0, 0.18], [-0.09, 0.23]], 0.028, 0, 0, 0.22);
  block(pelvis, C.leather, 0, 0.04, 0, 0.54, 0.11, 0.38);
  plate(pelvis, C.redCloth, [[-0.08, 0.01], [0.08, 0.01], [0.11, -0.34], [0.03, -0.28], [-0.02, -0.40], [-0.10, -0.30]], 0.015, 0, -0.04, 0.21);

  // Greathelm with curved rusted horns & glowing crimson visor slits
  const head = joint(body, 0, 1.80, 0);
  part(head, charGeo.cyl, C.rust, 0, 0.10, 0, 0.145, 0.30, 0.155);
  ell(head, C.darksteel, 0, 0.23, 0, 0.148, 0.09, 0.158);
  block(head, C.black, 0, 0.10, 0.135, 0.19, 0.042, 0.045);
  for (const s of [-1, 1]) {
    block(head, C.eyeCrimson, s * 0.052, 0.10, 0.16, 0.048, 0.018, 0.014);
    part(head, charGeo.cone, C.rustEdge, s * 0.19, 0.26, 0.01, 0.042, 0.28, 0.042, 0.15, 0, -s * 0.68);
  }

  const arms = [];
  const legs = [];
  for (const s of [-1, 1]) {
    const shoulder = joint(torso, s * 0.36, 0.50, 0);
    ell(shoulder, C.rust, s * 0.02, -0.02, 0, 0.20, 0.15, 0.22, 0, 0, s * 0.18);
    part(shoulder, charGeo.cone, C.rustEdge, s * 0.15, 0.08, 0, 0.03, 0.16, 0.03, 0, 0, -s * 0.72);
    rod(shoulder, C.black, [0, -0.06, 0], [s * 0.02, -0.32, 0], 0.09, 0.075);
    const elbow = joint(shoulder, s * 0.02, -0.31, 0);
    ell(elbow, C.darksteel, 0, 0, 0, 0.095, 0.09, 0.095);
    rod(elbow, C.rust, [0, 0, 0], [0, -0.29, 0.01], 0.082, 0.062);
    const hand = joint(elbow, 0, -0.30, 0.01);
    ell(hand, C.darksteel, 0, -0.02, 0, 0.068, 0.082, 0.058);
    arms.push({ shoulder, elbow, hand, s });

    const hip = joint(pelvis, s * 0.15, -0.06, 0);
    rod(hip, C.black, [0, 0, 0], [0, -0.38, 0], 0.11, 0.09);
    ell(hip, C.rust, 0, -0.16, 0.03, 0.115, 0.21, 0.11);
    const knee = joint(hip, 0, -0.37, 0);
    ell(knee, C.rustEdge, 0, 0, 0.055, 0.11, 0.10, 0.10);
    rod(knee, C.rust, [0, -0.04, 0], [0, -0.37, 0], 0.09, 0.068);
    const foot = joint(knee, 0, -0.38, 0);
    ell(foot, C.darksteel, 0, -0.01, 0.07, 0.11, 0.08, 0.18);
    legs.push({ hip, knee, foot, s });
  }

  // Heavy greatsword
  const sword = joint(arms[0].hand, 0, -0.02, 0.02);
  sword.rotation.x = Math.PI / 2;
  rod(sword, C.leather, [0, -0.18, 0], [0, 0.18, 0], 0.032);
  block(sword, C.rustEdge, 0, 0.18, 0, 0.38, 0.055, 0.06);
  plate(sword, C.rustEdge, [[-0.068, 0], [0.068, 0], [0.058, 0.96], [0, 1.24], [-0.058, 0.96]], 0.022, 0, 0.20, -0.011);

  const cape = makeCape(body, C.redCloth, 0.56, 0.96, 1.28);
  root.scale.setScalar(1.06);
  return { body, pelvis, torso, head, arms, legs, sword, cape, isSentinel: true };
}

function furField(parent, center, axes, num, len, colors, region) {
  const a = [];
  for (let i = 0; i < num; i++) {
    const u = (i + 0.5) / num;
    const yy = 1 - 2 * u;
    const rad = Math.sqrt(1 - yy * yy);
    const ang = i * 2.399963;
    const normal = [Math.cos(ang) * rad, yy, Math.sin(ang) * rad];
    if (region && !region(normal)) continue;
    const p = center.map((v, j) => v + axes[j] * normal[j]);
    const l = len * (0.65 + 0.55 * Math.sin(i * 17.8) ** 2);
    const dir = [normal[0] * 0.54, normal[1] * 0.54 - 0.64, normal[2] * 0.68];
    a.push({ p, s: [l * 0.24, l, l * 0.32], dir, c: colors[i % colors.length] });
  }
  localBatch(parent, charGeo.furCone, furInstMat, a);
}

export function buildWolf(root, C, isBoss = true) {
  const furColors = isBoss
    ? ['#9b8774', '#695c52', '#4c433c', '#3c3633', '#b8a996']
    : ['#4d4a4c', '#363438', '#2a292d', '#5c5550'];
  const eyeMat = isBoss ? C.eyeAmber : C.eyePale;
  const density = isBoss ? 1 : 0.42;

  const body = joint(root, 0, 0, 0);
  const pelvis = joint(body, 0, 1.03, 0);
  const torso = joint(body, 0, 1.05, 0);
  ell(pelvis, C.furDark, 0, 0, 0, 0.33, 0.24, 0.22);
  ell(torso, isBoss ? C.fur : C.furDark, 0, 0.34, 0, 0.45, 0.48, 0.27, 0.19);
  ell(torso, isBoss ? C.furLight : C.fur, 0, 0.30, 0.14, 0.30, 0.34, 0.19);
  ell(torso, C.furDark, 0, 0.51, -0.12, 0.37, 0.31, 0.22);

  // Silver dorsal ridge spikes for the Boss ("Greyridge")
  if (isBoss) {
    for (let i = 0; i < 4; i++) {
      part(torso, charGeo.cone, C.fang, 0, 0.62 - i * 0.11, -0.26 - i * 0.04, 0.048, 0.22 - i * 0.02, 0.048, -0.95);
    }
  }

  const head = joint(torso, 0, 0.75, 0.09);
  ell(head, isBoss ? C.fur : C.furDark, 0, 0.075, 0, 0.235, 0.245, 0.21);
  ell(head, C.furDark, 0, 0.07, 0.13, 0.18, 0.145, 0.17);
  ell(head, isBoss ? C.furLight : C.fur, 0, -0.015, 0.22, 0.15, 0.09, 0.19);
  ell(head, C.black, 0, 0.015, 0.373, 0.08, 0.055, 0.055);
  ell(head, C.furDark, 0, -0.079, 0.208, 0.133, 0.045, 0.15);

  const eyes = [];
  for (const s of [-1, 1]) {
    part(head, charGeo.cone, isBoss ? C.fur : C.furDark, s * 0.16, 0.28, -0.02, 0.10, 0.29, 0.10, 0, 0, -s * 0.23);
    part(head, charGeo.cone, C.skinshadow, s * 0.162, 0.26, 0.037, 0.056, 0.18, 0.045, 0, 0, -s * 0.23);
    ell(head, C.furDark, s * 0.103, 0.085, 0.172, 0.071, 0.051, 0.04);
    eyes.push(ell(head, eyeMat, s * 0.106, 0.088, 0.205, 0.04, 0.02, 0.015));
    ell(head, C.eyeDark, s * 0.106, 0.088, 0.216, 0.008, 0.016, 0.006);
    part(head, charGeo.cone, C.fang, s * 0.073, -0.068, 0.29, 0.022, 0.115, 0.023, Math.PI);
    for (let j = 0; j < 3; j++) {
      part(head, charGeo.cone, isBoss ? C.fur : C.furDark, s * (0.18 + j * 0.015), -0.05 + j * 0.06, 0.02, 0.068, 0.18, 0.06, 0, 0, -s * 0.85);
    }
    ell(head, C.furDark, s * 0.113, 0.125, 0.181, 0.085, 0.035, 0.039, 0, 0, s * 0.20);
  }

  const jaw = joint(head, 0, -0.06, 0.11);
  ell(jaw, C.furDark, 0, -0.025, 0.10, 0.119, 0.038, 0.14);
  ell(jaw, C.skinshadow, 0, -0.004, 0.125, 0.073, 0.013, 0.09);

  const arms = [];
  const legs = [];
  for (const s of [-1, 1]) {
    const shoulder = joint(torso, s * 0.43, 0.51, 0);
    ell(shoulder, C.furDark, 0, -0.07, 0, 0.23, 0.23, 0.23);
    ell(shoulder, isBoss ? C.fur : C.furDark, s * 0.02, -0.22, 0.015, 0.15, 0.27, 0.15);
    const elbow = joint(shoulder, s * 0.03, -0.40, 0);
    ell(elbow, isBoss ? C.fur : C.furDark, 0, -0.18, 0.015, 0.14, 0.25, 0.135);
    const hand = joint(elbow, 0, -0.39, 0.025);
    ell(hand, C.furDark, 0, -0.04, 0.025, 0.13, 0.13, 0.11);
    for (let j = 0; j < 4; j++) {
      const x = (j - 1.5) * 0.06;
      ell(hand, isBoss ? C.fur : C.furDark, x, -0.13, 0.045, 0.035, 0.085, 0.039);
      part(hand, charGeo.cone, C.fang, x, -0.208, 0.072, 0.024, 0.115, 0.024, Math.PI - 0.22);
    }
    arms.push({ shoulder, elbow, hand, s });

    const hip = joint(pelvis, s * 0.21, -0.07, 0);
    ell(hip, isBoss ? C.fur : C.furDark, 0, -0.20, 0.025, 0.18, 0.30, 0.17);
    const knee = joint(hip, 0, -0.40, 0.05);
    rod(knee, C.furDark, [0, 0, 0], [0, -0.27, -0.11], 0.115, 0.072);
    ell(knee, isBoss ? C.fur : C.furDark, 0, -0.08, 0, 0.12, 0.16, 0.12);
    const foot = joint(knee, 0, -0.29, -0.11);
    ell(foot, C.furDark, 0, -0.04, 0.10, 0.145, 0.1, 0.21);
    for (let j = 0; j < 3; j++) {
      part(foot, charGeo.cone, C.fang, (j - 1) * 0.071, -0.06, 0.27, 0.018, 0.075, 0.018, Math.PI / 2);
    }
    legs.push({ hip, knee, foot, s });

    if (isBoss) {
      furField(shoulder, [0, -0.11, 0], [0.21, 0.23, 0.22], 65, 0.095, furColors);
      furField(elbow, [0, -0.18, 0.01], [0.135, 0.24, 0.125], 55, 0.075, furColors);
    }
  }

  const tail = joint(pelvis, 0, 0, -0.22);
  rod(tail, isBoss ? C.fur : C.furDark, [0, 0, 0], [0, -0.12, -0.37], 0.105, 0.065);
  rod(tail, C.furDark, [0, -0.12, -0.37], [0, 0.03, -0.62], 0.067, 0.018);

  furField(torso, [0, 0.37, 0], [0.44, 0.45, 0.27], Math.round(220 * density), 0.105, furColors, n => n[2] < 0.58 || n[1] > 0.05);
  furField(torso, [0, 0.49, -0.13], [0.37, 0.30, 0.22], Math.round(130 * density), 0.15, furColors, n => n[2] < 0.4);
  furField(head, [0, 0.075, 0], [0.23, 0.23, 0.20], Math.round(110 * density), 0.075, furColors, n => n[2] < 0.58 || Math.abs(n[0]) > 0.72);
  furField(tail, [0, -0.08, -0.25], [0.075, 0.075, 0.20], Math.round(45 * density), 0.07, furColors);

  root.scale.setScalar(isBoss ? 1.24 : 0.80);
  return { body, pelvis, torso, head, arms, legs, tail, jaw, eyes };
}

export function buildWorld(scene, palette, softTex) {
  const { C, maxAniso, mat } = palette;
  const rnd = makeRand(821);
  const dr = makeRand(91283);

  // Each procedural texture generated ONCE and shared/reused
  const earthTex = makeSurfaceTexture('earth', maxAniso);
  earthTex.repeat.set(16, 18);
  const stoneTex = makeSurfaceTexture('stone', maxAniso);
  const timberTex = makeSurfaceTexture('timber', maxAniso);
  const slateTex = makeSurfaceTexture('slate', maxAniso);
  const dirtTex = earthTex.clone();
  dirtTex.needsUpdate = true;
  dirtTex.repeat.set(2, 2);

  const grass = mat(0xc2bda6, { map: earthTex, bumpMap: earthTex, bumpScale: 0.16 });
  const stone = mat(0xb6b4aa, { map: stoneTex, bumpMap: stoneTex, bumpScale: 0.14 });
  const stoneDark = mat(0x7c7d78, { map: stoneTex, bumpMap: stoneTex, bumpScale: 0.16 });
  const wood = mat(0xb6a184, { map: timberTex, bumpMap: timberTex, bumpScale: 0.10 });
  const roof = mat(0xa8aeb2, { map: slateTex, bumpMap: slateTex, bumpScale: 0.12 });
  const pathmat = mat(0xaaa08d, { map: dirtTex, bumpMap: dirtTex, bumpScale: 0.09 });
  const bark = mat(0x554536, { map: timberTex, bumpMap: timberTex, bumpScale: 0.18 });
  const rockm = mat(0x83877b);
  const dark = mat(0x1b2022);
  const goldWin = new T.MeshBasicMaterial({ color: 0xffc670 });

  const cube = new T.BoxGeometry(1, 1, 1);
  const rockgeo = new T.DodecahedronGeometry(1, 0);
  const cone = new T.ConeGeometry(1, 1, 7);
  const cyl = new T.CylinderGeometry(1, 1, 1, 8);
  const cyl12 = new T.CylinderGeometry(1, 1, 1, 12);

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

  // Terrain banks on either side of the river
  box(grass, -17, -0.52, 0, 30, 1, 72, false);
  box(grass, 17, -0.52, 0, 30, 1, 72, false);
  // Riverbed
  box(mat(0x1f2d30), 0, -0.62, 0, 5.2, 0.15, 72, false);

  // Animated shader river water
  const waterClock = { value: 0 };
  const water = new T.MeshStandardMaterial({
    color: 0x355c66,
    metalness: 0.34,
    roughness: 0.24,
    transparent: true,
    opacity: 0.96
  });
  water.onBeforeCompile = s => {
    s.uniforms.uTime = waterClock;
    s.vertexShader = 'varying vec3 vWater;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWater=(modelMatrix*vec4(position,1.0)).xyz;');
    s.fragmentShader = 'uniform float uTime; varying vec3 vWater;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float wave = sin(vWater.z * 8.5 + sin(vWater.x * 5.5 + uTime * 0.6) * 1.5 - uTime * 2.1);
        float w2 = sin(vWater.x * 13.0 + vWater.z * 16.0 + uTime * 1.7);
        float shine = pow(max(0.0, wave * w2), 7.0);
        float edge = smoothstep(1.75, 2.35, abs(vWater.x));
        diffuseColor.rgb *= 0.78 + 0.16 * wave + 0.12 * w2;
        diffuseColor.rgb += vec3(0.32, 0.44, 0.46) * (shine * 0.42 + edge * 0.13);`
      );
  };
  box(water, 0, -0.32, 0, 4.8, 0.1, 72, false);

  const ripples = [];
  const rippleMat = new T.MeshBasicMaterial({ color: 0xa4c9cc, transparent: true, opacity: 0.11, depthWrite: false });
  for (let i = 0; i < 64; i++) {
    ripples.push(mesh(cube, rippleMat, (rnd() - 0.5) * 4.0, -0.26, (rnd() - 0.5) * 68, 0.14 + rnd() * 0.72, 0.008, 0.03 + rnd() * 0.04, false));
  }

  const obstacles = [];
  const riverRocks = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 60; i++) {
      const z = -33 + i * 1.12;
      if (Math.abs(z) < 1.7) continue;
      riverRocks.push({
        x: side * (2.25 + rnd() * 0.65),
        y: -0.05,
        z,
        sx: 0.22 + rnd() * 0.48,
        sy: 0.16 + rnd() * 0.24,
        sz: 0.28 + rnd() * 0.56,
        ry: rnd() * 6.28,
        col: rnd() < 0.5 ? '#7c8075' : '#656960'
      });
    }
  }
  instances(rockgeo, mat(0xffffff), riverRocks, true);

  // Stone Bridge (with slight end ramps, parapets, and support piers)
  box(stone, 0, 0.20, 0, 5.7, 0.44, 2.95);
  // Approach ramps
  for (const side of [-1, 1]) {
    const ramp = box(stone, side * 3.02, 0.09, 0, 0.72, 0.22, 2.8);
    ramp.rotation.z = -side * 0.34;
    // Piers into river
    box(stoneDark, side * 1.7, -0.28, -1.25, 0.55, 0.72, 0.55);
    box(stoneDark, side * 1.7, -0.28, 1.25, 0.55, 0.72, 0.55);
  }
  for (const z of [-1.42, 1.42]) {
    for (let x = -2.6; x <= 2.6; x += 0.65) {
      box(stone, x, 0.62, z, 0.56, 0.36, 0.28);
    }
    for (const x of [-2.85, 2.85]) {
      box(stone, x, 0.74, z, 0.48, 0.92, 0.46);
    }
  }

  // Batched fire braziers
  const flames = [];
  const flameOuterGeo = new T.ConeGeometry(0.19, 0.64, 7);
  const flameCoreGeo = new T.ConeGeometry(0.09, 0.42, 6);
  const addBrazier = (x, y, z, lit = true, withPost = true, scale = 1, withLight = true) => {
    if (withPost) box(wood, x, y - 0.68, z, 0.14, 1.38, 0.14);
    mesh(cyl, stoneDark, x, y - 0.05, z, 0.28 * scale, 0.18 * scale, 0.28 * scale);
    const f = new T.Mesh(flameOuterGeo, new T.MeshBasicMaterial({ color: 0xffab44, transparent: true, opacity: 0.92 }));
    f.position.set(x, y + 0.22 * scale, z);
    f.scale.setScalar(scale);
    scene.add(f);
    const core = new T.Mesh(flameCoreGeo, new T.MeshBasicMaterial({ color: 0xfff0b3 }));
    core.position.set(x, y + 0.15 * scale, z);
    core.scale.setScalar(scale);
    scene.add(core);
    let l = null;
    if (withLight) {
      l = new T.PointLight(0xffa44a, lit ? 16 * scale : 0, 11 * scale, 2);
      l.position.set(x, y + 0.65 * scale, z);
      scene.add(l);
    }
    const glow = new T.Sprite(new T.SpriteMaterial({
      map: softTex,
      color: 0xffaa52,
      transparent: true,
      opacity: 0.24,
      blending: T.AdditiveBlending,
      depthWrite: false
    }));
    glow.position.set(x, y + 0.25 * scale, z);
    glow.scale.setScalar(3.8 * scale);
    scene.add(glow);
    f.visible = core.visible = glow.visible = lit;
    const obj = { f, core, l, glow, lit, scale, baseY: y };
    flames.push(obj);
    return obj;
  };

  // Iconic Coiled-Sword Bonfire at Village Courtyard (-12, 9.6)
  {
    const { x, z } = WORLD.bonfire;
    mesh(cyl12, mat(0x2d2926), x, 0.06, z, 0.95, 0.12, 0.95, false); // ash mound
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = mesh(rockgeo, stoneDark, x + Math.cos(a) * 0.72, 0.12, z + Math.sin(a) * 0.72, 0.22, 0.15, 0.22);
      r.rotation.y = a;
    }
    // Charred logs
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI;
      const log = box(mat(0x2a1f19), x, 0.14, z, 0.95, 0.11, 0.13);
      log.rotation.set(0.25, a, 0.2);
    }
    // Coiled sword thrust into ash
    const sw = new T.Group();
    sw.position.set(x, 0.12, z);
    sw.rotation.set(0.14, 0.4, -0.1);
    const blade = new T.Mesh(new T.CylinderGeometry(0.025, 0.06, 1.45, 6), C.rustEdge);
    blade.position.y = 0.72;
    sw.add(blade);
    const guard = new T.Mesh(cube, C.brass);
    guard.position.y = 1.18;
    guard.scale.set(0.46, 0.06, 0.07);
    sw.add(guard);
    const pommel = new T.Mesh(charGeo.sphere, C.brass);
    pommel.position.y = 1.50;
    pommel.scale.setScalar(0.06);
    sw.add(pommel);
    scene.add(sw);
    addBrazier(x, 0.24, z, true, false, 1.35, true);
    obstacles.push({ x, z, r: 0.62 });
  }

  // Village Cottages (wider courtyard around the coiled-sword bonfire)
  const houses = [
    [-8.4, 7.2, 3.1, 2.5],
    [-15.6, 7.2, 3.7, 2.9],
    [-8.4, 13.5, 3.5, 3.2],
    [-15.6, 13.9, 3.0, 2.9]
  ];
  const slates = [];
  const timberBits = [];
  for (const [x, z, w, d] of houses) {
    box(stone, x, 0.34, z, w + 0.2, 0.68, d + 0.2);
    box(wood, x, 1.35, z, w, 1.65, d);
    for (const side of [-1, 1]) {
      const a = box(roof, x + side * w * 0.25, 2.48, z, w * 0.66, 0.12, d + 0.55);
      a.rotation.z = -side * 0.58;
    }
    // Gable triangles
    const gableShape = new T.Shape();
    gableShape.moveTo(-w * 0.5, 0);
    gableShape.lineTo(w * 0.5, 0);
    gableShape.lineTo(0, w * 0.32);
    gableShape.closePath();
    const gableGeo = new T.ExtrudeGeometry(gableShape, { depth: 0.08, bevelEnabled: false });
    for (const side of [-1, 1]) {
      const g = new T.Mesh(gableGeo, wood);
      g.position.set(x, 2.16, z + side * (d / 2) - 0.04);
      g.castShadow = true;
      g.receiveShadow = true;
      scene.add(g);
    }
    box(dark, x, 0.79, z + d / 2 + 0.015, 0.62, 1.5, 0.06);
    for (const xx of [-w * 0.32, w * 0.32]) {
      box(dark, x + xx, 1.5, z + d / 2 + 0.025, 0.53, 0.66, 0.07);
      box(goldWin, x + xx, 1.5, z + d / 2 + 0.065, 0.39, 0.51, 0.04, false);
      box(wood, x + xx, 1.5, z + d / 2 + 0.10, 0.045, 0.51, 0.03, false);
    }
    box(stone, x + w * 0.3, 2.9, z - 0.3, 0.36, 1.05, 0.42);
    for (let j = 0; j < 4; j++) {
      timberBits.push({ x: x - w / 2 + j * (w / 3), y: 1.4, z: z + d / 2 + 0.08, sx: 0.10, sy: 1.6, sz: 0.10, col: '#68533e' });
    }
    for (const side of [-1, 1]) {
      for (let j = 0; j < Math.ceil((w * 0.56) / 0.28); j++) {
        const u = j * 0.28;
        for (let k = 0; k < Math.ceil((d + 0.4) / 0.30); k++) {
          slates.push({
            x: x + side * (u + 0.06) * 0.84,
            y: 2.48 + (w * 0.25 - u * 0.84) * 0.64 + 0.085,
            z: z - d / 2 - 0.12 + k * 0.30 + (j % 2) * 0.08,
            sx: 0.29,
            sy: 0.045,
            sz: 0.27,
            rz: -side * 0.58,
            col: ['#555b5c', '#464d50', '#677075', '#3d4448'][Math.floor(dr() * 4)]
          });
        }
      }
      for (const xx of [-w * 0.46, w * 0.46]) {
        timberBits.push({ x: x + xx, y: 1.35, z: z + side * (d * 0.5 + 0.08), sx: 0.13, sy: 1.7, sz: 0.13, col: '#68533e' });
      }
    }
    obstacles.push({ x, z, r: Math.max(w, d) * 0.51 });
  }

  // Village fence with proper OPEN GATE around x = -12
  const fenceBits = [];
  for (let x = -17.2; x <= -6.2; x += 0.58) {
    if (Math.abs(x + 12.0) < 1.25) continue;
    fenceBits.push({ x, y: 0.58, z: 4.1, sx: 0.12, sy: 1.15, sz: 0.12, col: '#6f5941' });
    if (Math.abs(x + 0.3 + 12.0) >= 1.25 && x < -6.6) {
      fenceBits.push({ x: x + 0.29, y: 0.72, z: 4.1, sx: 0.60, sy: 0.09, sz: 0.08, col: '#7d664c' });
      fenceBits.push({ x: x + 0.29, y: 0.38, z: 4.1, sx: 0.60, sy: 0.09, sz: 0.08, col: '#7d664c' });
    }
  }
  // Gateposts with warm torches & bridgehead torches
  addBrazier(-13.35, 1.55, 4.1, true, true, 0.9, true);
  addBrazier(-10.65, 1.55, 4.1, true, true, 0.9, false);
  addBrazier(-3.8, 1.55, -1.35, true, true, 0.9, true);
  addBrazier(3.8, 1.55, 1.35, true, true, 0.9, true);

  // Eastern Boss Plaza (古石廣場 at 10.5, 0, r = 5.2)
  {
    const { x: px, z: pz, r: pr } = WORLD.plaza;
    const disc = mesh(cyl12, stoneDark, px, 0.015, pz, pr + 0.35, 0.05, pr + 0.35, false);
    disc.rotation.y = Math.PI / 12;
    const inner = mesh(new T.RingGeometry(2.4, 2.75, 32), mat(0x9b947f, { roughness: 0.9 }), px, 0.045, pz, 1, 1, 1, false);
    inner.rotation.x = -Math.PI / 2;
    const outer = mesh(new T.RingGeometry(4.4, 4.75, 32), mat(0x9b947f, { roughness: 0.9 }), px, 0.045, pz, 1, 1, 1, false);
    outer.rotation.x = -Math.PI / 2;

    // 8 weathered broken stone pillars around perimeter (leave West x<6 and South z>4 open)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const cx = px + Math.cos(a) * (pr - 0.15);
      const cz = pz + Math.sin(a) * (pr - 0.15);
      if (Math.abs(cz) < 1.9 && cx < px) continue; // West entrance
      if (Math.abs(cx - px) < 1.9 && cz > pz) continue; // South entrance
      const h = 1.6 + (i % 3) * 0.95;
      box(stoneDark, cx, 0.18, cz, 0.92, 0.36, 0.92);
      mesh(cyl12, stone, cx, 0.36 + h / 2, cz, 0.34, h, 0.34);
      if (i === 1 || i === 3 || i === 5 || i === 7) {
        addBrazier(cx, 0.42 + h, cz, true, false, 0.85, i === 1 || i === 5);
      }
      obstacles.push({ x: cx, z: cz, r: 0.56 });
    }
  }

  // Watchtower (守望烽火塔) with ACCURATELY GRADED STAIRCASE & OPEN NORTH ENTRANCE
  const { x: tx, z: tz, topY } = WORLD.tower;
  const { zStart, zEnd } = WORLD.stairs;
  box(stone, tx, topY / 2 - 0.05, tz, 3.2, topY - 0.1, 3.2);
  box(stone, tx, topY - 0.12, tz, 3.6, 0.24, 3.6); // flush top deck at y = topY (3.36)
  // Battlements on corners & mid-edges, SKIPPING the north stair opening (ix=0, iz=-1)!
  for (let ix = -1; ix <= 1; ix++) {
    for (let iz = -1; iz <= 1; iz++) {
      if (ix === 0 && iz === 0) continue;
      if (ix === 0 && iz === -1) continue; // Open entrance for stairs!
      box(stone, tx + ix * 1.44, topY + 0.34, tz + iz * 1.44, 0.62, 0.68, 0.62);
    }
  }
  // 12 solid steps from zStart (7.8) to zEnd (11.4), rising flush from 0 to topY (3.36)
  const stepCount = 12;
  const stepDepth = (zEnd - zStart) / stepCount;
  for (let i = 0; i < stepCount; i++) {
    const h = ((i + 1) / stepCount) * topY;
    const sz = zStart + (i + 0.5) * stepDepth;
    box(stone, tx, h / 2, sz, 1.78, h, stepDepth + 0.04);
    // Low cheek-walls flanking the staircase
    if (i % 2 === 1) {
      for (const side of [-1, 1]) {
        box(stoneDark, tx + side * 0.96, h / 2 + 0.18, sz, 0.18, h + 0.36, stepDepth * 2.02);
      }
    }
  }
  // Unlit Beacon Brazier on top of watchtower
  const beacon = addBrazier(tx, topY + 0.36, tz + 0.1, false, false, 1.55, true);

  // 2 Ruined Ember Relic Shrines
  const relicMeshes = [];
  for (const rel of WORLD.relics) {
    mesh(cyl12, stoneDark, rel.x, 0.1, rel.z, 1.45, 0.2, 1.45, false);
    box(stone, rel.x, 0.52, rel.z, 0.65, 0.72, 0.65);
    // Two flanking arch pillars
    for (const side of [-1, 1]) {
      box(stoneDark, rel.x + side * 1.05, 1.25, rel.z - 0.65, 0.38, 2.3, 0.38);
      obstacles.push({ x: rel.x + side * 1.05, z: rel.z - 0.65, r: 0.36 });
    }
    box(stone, rel.x, 2.48, rel.z - 0.65, 2.6, 0.32, 0.44);
    const crystal = new T.Mesh(
      new T.OctahedronGeometry(0.28, 0),
      new T.MeshBasicMaterial({ color: 0xffd27a })
    );
    crystal.position.set(rel.x, 1.32, rel.z);
    scene.add(crystal);
    const halo = new T.Sprite(new T.SpriteMaterial({
      map: softTex,
      color: 0xffbe55,
      transparent: true,
      opacity: 0.55,
      blending: T.AdditiveBlending,
      depthWrite: false
    }));
    halo.position.set(rel.x, 1.32, rel.z);
    halo.scale.setScalar(2.4);
    scene.add(halo);
    relicMeshes.push({ def: rel, crystal, halo, collected: false });
  }

  // Helper to keep trees/foliage clear of roads, village, plaza, tower, bridge, and shrines
  const isClearZone = (x, z, pad = 0) => {
    if (Math.abs(x) < 3.6 + pad) return true; // river
    if (Math.abs(z) < 2.2 + pad && x > -16 && x < 16) return true; // main E-W road
    if (Math.abs(x + 12) < 1.9 + pad && z > -2 && z < 11) return true; // village N-S lane
    if (x < -5.2 + pad && x > -18.8 - pad && z > 2.8 - pad && z < 17 + pad) return true; // village
    if (Math.hypot(x - WORLD.plaza.x, z - WORLD.plaza.z) < WORLD.plaza.r + 1.5 + pad) return true; // boss plaza
    if (Math.abs(x - tx) < 3.0 + pad && z > 4.2 && z < 16.2 + pad) return true; // tower + stairs road
    for (const rel of WORLD.relics) {
      if (Math.hypot(x - rel.x, z - rel.z) < 3.0 + pad) return true;
    }
    if (Math.hypot(x + 9.5, z + 8.5) < 2.2) return true; // NW stalker
    if (Math.hypot(x - 15.0, z + 8.2) < 2.2) return true; // NE sentinel
    if (Math.hypot(x - 5.2, z - 6.2) < 2.4) return true; // SE stalker
    return false;
  };

  // Batched Pine Trees (trunks + 3 foliage tiers)
  const trunks = [];
  const canopies = [];
  const treeColors = ['#384c35', '#475738', '#293e34', '#3f5137'];
  for (let i = 0; i < 120; i++) {
    const x = (rnd() - 0.5) * 56;
    const z = (rnd() - 0.5) * 62;
    if (isClearZone(x, z, 0.9)) continue;
    const h = 2.8 + rnd() * 4.2;
    trunks.push({ x, y: h * 0.36, z, sx: 0.16, sy: h * 0.72, sz: 0.17, rz: (rnd() - 0.5) * 0.1, col: '#574738' });
    for (let k = 0; k < 3; k++) {
      canopies.push({
        x: x + (rnd() - 0.5) * 0.32,
        y: h * 0.45 + k * h * 0.19,
        z,
        sx: h * (0.31 - k * 0.05),
        sy: h * 0.58,
        sz: h * (0.31 - k * 0.05),
        ry: rnd() * 6.28,
        col: treeColors[Math.floor(rnd() * treeColors.length)]
      });
    }
    obstacles.push({ x, z, r: 0.40 });
  }
  instances(cyl, mat(0xffffff, { map: timberTex, bumpMap: timberTex, bumpScale: 0.18 }), trunks, true);
  instances(cone, mat(0xffffff), canopies, true);

  // Batched cobblestones along E-W road, village lane, and plaza-to-tower path
  const paving = [];
  const paveCols = ['#7c7765', '#96907b', '#6d6e5e', '#a59d84'];
  const addPave = (x, z, sx, sz) => {
    paving.push({ x, y: 0.015, z, sx, sy: 0.032, sz, ry: (dr() - 0.5) * 0.28, col: paveCols[Math.floor(dr() * paveCols.length)] });
  };
  for (let x = -14.2; x <= 6.2; x += 0.62) {
    if (Math.abs(x) < 3.15) continue;
    for (let j = 0; j < 4; j++) addPave(x + (dr() - 0.5) * 0.14, (j - 1.5) * 0.52, 0.54, 0.46);
  }
  // Weathered tapering cobblestones at western & southern road ends
  for (let i = 0; i < 16; i++) {
    const t = i / 16;
    if (dr() < t * 0.55) continue;
    addPave(-14.6 - t * 3.8 + (dr() - 0.5) * 0.4, (dr() - 0.5) * (2.1 - t * 1.1), 0.36 + dr() * 0.2, 0.32 + dr() * 0.18);
  }
  for (let z = 1.1; z <= 8.2; z += 0.58) {
    for (let j = 0; j < 3; j++) addPave(-12 + (j - 1) * 0.52, z, 0.48, 0.48);
  }
  for (let z = 4.6; z <= 7.6; z += 0.56) {
    for (let j = 0; j < 3; j++) addPave(10.5 + (j - 1) * 0.54, z, 0.52, 0.48);
  }
  // Bridge paving slabs
  for (let x = -2.6; x <= 2.6; x += 0.42) {
    for (let z = -1.05; z <= 1.05; z += 0.42) {
      paving.push({ x: x + (dr() - 0.5) * 0.04, y: 0.43, z: z + (dr() - 0.5) * 0.04, sx: 0.36, sy: 0.04, sz: 0.34, ry: (dr() - 0.5) * 0.08, col: paveCols[Math.floor(dr() * paveCols.length)] });
    }
  }
  instances(cube, mat(0xffffff), paving, false);

  // Scattered rocks, debris, shrubs & moss
  const rocks = [];
  const occupied = (x, z) => obstacles.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 0.22);
  for (let i = 0; i < 480; i++) {
    const x = (dr() - 0.5) * 58;
    const z = (dr() - 0.5) * 64;
    if (isClearZone(x, z, 0) || occupied(x, z)) continue;
    const s = 0.06 + dr() * 0.24;
    rocks.push({ x, y: s * 0.28, z, sx: s * (0.9 + dr() * 0.4), sy: s * 0.48, sz: s, rx: dr(), ry: dr() * 6.28, col: ['#8b8879', '#5a5648', '#797866', '#9d9078'][Math.floor(dr() * 4)] });
  }
  // Moss around tower & plaza
  for (let i = 0; i < 160; i++) {
    const a = dr() * 6.28;
    const rr = 1.65 + dr() * 0.55;
    rocks.push({ x: tx + Math.cos(a) * rr, y: 0.03, z: tz + Math.sin(a) * rr, sx: 0.1 + dr() * 0.14, sy: 0.03, sz: 0.14 + dr() * 0.16, ry: a, col: dr() < 0.5 ? '#535e34' : '#6e6c4a' });
  }
  instances(rockgeo, mat(0xffffff), rocks, false);

  const shrubs = [];
  for (let i = 0; i < 130; i++) {
    const x = (dr() - 0.5) * 54;
    const z = (dr() - 0.5) * 58;
    if (isClearZone(x, z, 0.5) || occupied(x, z)) continue;
    for (let j = 0; j < 3; j++) {
      const s = 0.14 + dr() * 0.30;
      shrubs.push({ x: x + (dr() - 0.5) * 0.55, y: s * 0.34, z: z + (dr() - 0.5) * 0.55, sx: s, sy: s * 0.62, sz: s, ry: dr() * 6.28, col: dr() < 0.5 ? '#4c5731' : '#37472f' });
    }
  }
  instances(new T.IcosahedronGeometry(1, 0), mat(0xffffff), shrubs, false);
  instances(cube, mat(0xffffff, { roughness: 0.92 }), slates, false);
  instances(cube, mat(0xffffff), timberBits, true);
  instances(cube, mat(0xffffff), fenceBits, true);

  // Wind-swaying instanced grass blades (custom vertex shader)
  const grassBlades = [];
  const bladeCols = ['#4c552b', '#62613a', '#6b7042', '#3a4126', '#83805a'];
  for (let i = 0; i < 11000; i++) {
    const x = (dr() - 0.5) * 56;
    const z = (dr() - 0.5) * 62;
    if (isClearZone(x, z, -0.3) || occupied(x, z)) continue;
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
      float sway = sin(uTime * 2.2 + instanceMatrix[3][0] * 0.7 + instanceMatrix[3][2] * 0.5) * 0.09 * position.y;
      transformed.x += sway;
      transformed.z += sway * 0.45;
      #endif`
    );
  };
  instances(bladeGeo, bladeMat, grassBlades, false);

  // Batched soft contact shadows under all obstacles (1 draw call instead of ~120!)
  const shadowGeo = new T.PlaneGeometry(1, 1);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new T.MeshBasicMaterial({
    map: softTex,
    color: 0x141a14,
    transparent: true,
    opacity: 0.36,
    depthWrite: false
  });
  instances(shadowGeo, shadowMat, obstacles.map(o => ({ x: o.x, y: 0.018, z: o.z, sx: o.r * 3.0, sy: 1, sz: o.r * 2.5 })), false);

  // Drifting low ground mist sprites
  const fogs = [];
  const fogMat = new T.SpriteMaterial({ map: softTex, color: 0x9eb4c2, transparent: true, opacity: 0.055, depthWrite: false });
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
  const rainMat = new T.LineBasicMaterial({ color: 0x9cb8d1, transparent: true, opacity: 0.0, depthWrite: false });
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
    waterClock
  };
}
