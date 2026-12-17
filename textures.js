// Procedural PBR textures, bump/roughness maps, emissive maps & metallic envMap for Ashen Hollow.
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';

export function makeRand(seed) {
  let k = seed >>> 0;
  return () => {
    k = (Math.imul(k, 1664525) + 1013904223) >>> 0;
    return k / 4294967296;
  };
}

function hash2(x, y) {
  const v = Math.sin(x * 127.1 + y * 311.7 + 41.3) * 43758.5453;
  return v - Math.floor(v);
}

function vnoise(x, y, s) {
  const a = Math.floor(x / s);
  const b = Math.floor(y / s);
  let u = x / s - a;
  let v = y / s - b;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  return (hash2(a, b) * (1 - u) + hash2(a + 1, b) * u) * (1 - v) +
    (hash2(a, b + 1) * (1 - u) + hash2(a + 1, b + 1) * u) * v;
}

function finishTex(canvas, maxAniso, repeat = true, srgb = true) {
  const t = new T.CanvasTexture(canvas);
  if (srgb) t.colorSpace = T.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = Math.min(8, maxAniso || 1);
  return t;
}

export function createSoftTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.24, 'rgba(255,255,255,0.52)');
  r.addColorStop(0.58, 'rgba(255,255,255,0.14)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}

export function createSurfaceTexture(kind, maxAniso) {
  const n = kind === 'plaster' ? 256 : 384;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const q = c.getContext('2d');
  const im = q.createImageData(n, n);

  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const a = vnoise(x, y, 76) * 0.44 + vnoise(x, y, 26) * 0.27 + vnoise(x, y, 8) * 0.19 + vnoise(x, y, 2.5) * 0.10;
      const g = hash2(x, y) * 18 - 9;
      let rgb;
      if (kind === 'earth') {
        rgb = [66 + a * 62, 65 + a * 58, 41 + a * 38];
        if (vnoise(x + 310, y + 80, 58) > 0.56) { rgb[0] -= 14; rgb[1] += 8; rgb[2] -= 5; } // mossy patches
        if (vnoise(x + 90, y + 510, 44) < 0.30) { rgb[0] += 12; rgb[1] += 4; rgb[2] -= 6; } // bare loam
      } else if (kind === 'plaster') {
        rgb = [138 + a * 56, 128 + a * 52, 108 + a * 46];
        // Subtle damp weathering near bottom edge (y -> n)
        const damp = Math.pow(y / n, 2.4) * 0.32;
        rgb[0] *= 1 - damp;
        rgb[1] *= 1 - damp * 0.92;
        rgb[2] *= 1 - damp * 1.05;
      } else if (kind === 'slate') {
        rgb = [38 + a * 48, 46 + a * 52, 54 + a * 56];
      } else if (kind === 'timber') {
        rgb = [58 + a * 76, 42 + a * 54, 28 + a * 36];
      } else {
        // weathered ashlar stone
        rgb = [88 + a * 78, 86 + a * 74, 78 + a * 66];
        if (vnoise(x + 220, y + 140, 46) > 0.64) { rgb[0] -= 12; rgb[1] += 7; rgb[2] -= 8; } // lichen/moss
      }
      const k = (y * n + x) * 4;
      im.data[k] = Math.max(0, Math.min(255, rgb[0] + g));
      im.data[k + 1] = Math.max(0, Math.min(255, rgb[1] + g));
      im.data[k + 2] = Math.max(0, Math.min(255, rgb[2] + g));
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
        const d = hash2(col * 3.1, row * 5.7);
        q.fillStyle = `rgba(${d > 0.5 ? '218,210,188' : '16,19,20'},${0.06 + Math.abs(d - 0.5) * 0.22})`;
        q.fillRect(x + 2, y + 2, sx - 4, sy - 4);
        line(x, y, x + sx, y, '#1d2122', 3.4);
        line(x, y, x, y + sy, '#202221', 2.8);
        line(x + 2, y + 2.5, x + sx - 2, y + 2.5, 'rgba(210,206,192,0.34)', 1.6);
        line(x + 2, y + sy - 2, x + sx - 2, y + sy - 2, 'rgba(12,14,15,0.28)', 1.2);
        // Subtle stone cracks
        if (d > 0.72) {
          const cx = x + hash2(col, row + 9) * (sx - 16) + 8;
          const cy = y + 4;
          line(cx, cy, cx + (d - 0.8) * 32, cy + sy * 0.45, 'rgba(18,20,21,0.42)', 1);
          line(cx + (d - 0.8) * 32, cy + sy * 0.45, cx + (d - 0.75) * 20, cy + sy * 0.8, 'rgba(18,20,21,0.30)', 0.8);
        }
      }
    }
  } else if (kind === 'timber') {
    for (let j = 0; j < 130; j++) {
      const y = hash2(j, 10) * n;
      q.strokeStyle = j % 3 ? 'rgba(26,18,13,0.32)' : 'rgba(184,152,108,0.24)';
      q.lineWidth = 0.5 + hash2(j, 11) * 1.8;
      q.beginPath();
      q.moveTo(0, y);
      q.bezierCurveTo(110, y + (hash2(j, 20) - 0.5) * 16, 250, y + (hash2(j, 30) - 0.5) * 18, n, y + 1);
      q.stroke();
    }
    for (let y = 0; y < n; y += 48) {
      line(0, y, n, y, '#1d1510', 3.5);
      line(0, y + 2.5, n, y + 2.5, 'rgba(186,154,112,0.34)', 1.6);
      // Wood knot
      const kx = hash2(y, 7) * (n - 40) + 20;
      q.strokeStyle = 'rgba(24,16,11,0.38)';
      q.lineWidth = 1.2;
      q.beginPath();
      q.ellipse(kx, y + 24, 9, 4.5, 0.1, 0, Math.PI * 2);
      q.stroke();
    }
  } else if (kind === 'plaster') {
    for (let j = 0; j < 45; j++) {
      const x = hash2(j, 3) * n;
      const y = hash2(j, 8) * n;
      const r = 10 + hash2(j, 14) * 28;
      q.fillStyle = j % 2 ? 'rgba(42,36,28,0.06)' : 'rgba(220,210,188,0.07)';
      q.beginPath();
      q.arc(x, y, r, 0, Math.PI * 2);
      q.fill();
    }
    for (let j = 0; j < 10; j++) {
      const x = hash2(j, 21) * n;
      const y = hash2(j, 29) * n;
      line(x, y, x + (hash2(j, 31) - 0.5) * 34, y + 10 + hash2(j, 37) * 26, 'rgba(54,46,38,0.22)', 0.9);
    }
  } else if (kind === 'earth') {
    for (let j = 0; j < 3400; j++) {
      const x = hash2(j, 71) * n;
      const y = hash2(j, 73) * n;
      const l = 1.2 + hash2(j, 79) * 4.2;
      q.strokeStyle = j % 4 === 0 ? 'rgba(164,152,102,0.34)' : j % 3 ? 'rgba(34,42,26,0.40)' : 'rgba(116,130,82,0.42)';
      q.lineWidth = 1;
      q.beginPath();
      q.moveTo(x, y);
      q.lineTo(x + l, y - l * 0.55);
      q.stroke();
    }
  }

  return finishTex(c, maxAniso, true, true);
}

export function createPlazaTexture(maxAniso) {
  const n = 512;
  const cx = n / 2;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const q = c.getContext('2d');
  const rand = makeRand(4049);

  q.fillStyle = '#5e5d56';
  q.fillRect(0, 0, n, n);

  // Concentric radial flagstone rings
  const rings = [0, 48, 108, 168, 218, 252];
  for (let r = 0; r < rings.length - 1; r++) {
    const r0 = rings[r];
    const r1 = rings[r + 1];
    const segs = r === 0 ? 1 : 8 + r * 8;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2 + r * 0.19;
      const a1 = ((i + 1) / segs) * Math.PI * 2 + r * 0.19;
      const v = 104 + Math.floor((rand() - 0.5) * 32);
      q.fillStyle = `rgb(${v + 4},${v + 2},${v - 6})`;
      q.beginPath();
      if (segs === 1) {
        q.arc(cx, cx, r1, 0, Math.PI * 2);
      } else {
        q.arc(cx, cx, r1, a0, a1);
        q.arc(cx, cx, r0, a1, a0, true);
        q.closePath();
      }
      q.fill();
      q.strokeStyle = '#252623';
      q.lineWidth = 3;
      q.stroke();
    }
  }

  // Engraved pale-gold 8-point compass rose & rune circles
  q.strokeStyle = 'rgba(208, 190, 144, 0.55)';
  q.lineWidth = 3.5;
  for (const rr of [46, 108, 168, 216]) {
    q.beginPath();
    q.arc(cx, cx, rr, 0, Math.PI * 2);
    q.stroke();
  }
  q.lineWidth = 2.5;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const outer = i % 2 === 0 ? 214 : 164;
    q.beginPath();
    q.moveTo(cx + Math.cos(a) * 18, cx + Math.sin(a) * 18);
    q.lineTo(cx + Math.cos(a) * outer, cx + Math.sin(a) * outer);
    q.stroke();
    // Diamond star point
    q.fillStyle = 'rgba(196, 178, 134, 0.24)';
    q.beginPath();
    q.moveTo(cx + Math.cos(a) * outer, cx + Math.sin(a) * outer);
    q.lineTo(cx + Math.cos(a + 0.14) * 52, cx + Math.sin(a + 0.14) * 52);
    q.lineTo(cx + Math.cos(a - 0.14) * 52, cx + Math.sin(a - 0.14) * 52);
    q.closePath();
    q.fill();
  }
  // Moss flecks around outer rim
  for (let i = 0; i < 240; i++) {
    const a = rand() * Math.PI * 2;
    const rr = 185 + rand() * 68;
    q.fillStyle = rand() < 0.5 ? 'rgba(66,78,44,0.34)' : 'rgba(30,32,28,0.28)';
    q.beginPath();
    q.arc(cx + Math.cos(a) * rr, cx + Math.sin(a) * rr, 2 + rand() * 6, 0, Math.PI * 2);
    q.fill();
  }

  return finishTex(c, maxAniso, false, true);
}

export function createWindowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 160;
  const q = c.getContext('2d');
  const g = q.createRadialGradient(64, 92, 10, 64, 80, 92);
  g.addColorStop(0, '#fff2bf');
  g.addColorStop(0.38, '#ffbe59');
  g.addColorStop(0.76, '#b85c22');
  g.addColorStop(1, '#4c2312');
  q.fillStyle = g;
  q.fillRect(0, 0, 128, 160);

  // Subtle leaded diamond glass pattern
  q.strokeStyle = 'rgba(38, 24, 18, 0.58)';
  q.lineWidth = 2.4;
  for (let i = -160; i < 280; i += 24) {
    q.beginPath(); q.moveTo(i, 0); q.lineTo(i + 128, 160); q.stroke();
    q.beginPath(); q.moveTo(i + 128, 0); q.lineTo(i, 160); q.stroke();
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

export function createEmberBedTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const q = c.getContext('2d');
  const rand = makeRand(777);
  q.fillStyle = '#1c1513';
  q.fillRect(0, 0, 128, 128);
  const g = q.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, '#ffae3d');
  g.addColorStop(0.45, '#d13d14');
  g.addColorStop(0.8, '#4a180d');
  g.addColorStop(1, '#1a1412');
  q.fillStyle = g;
  q.beginPath();
  q.arc(64, 64, 60, 0, Math.PI * 2);
  q.fill();
  // Charred dark coal chunks sitting over the glowing cracks
  for (let i = 0; i < 48; i++) {
    const a = rand() * Math.PI * 2;
    const r = rand() * 48;
    q.fillStyle = rand() < 0.72 ? '#1e1917' : '#30221c';
    q.beginPath();
    q.ellipse(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 4 + rand() * 7, 3 + rand() * 5, rand() * 3, 0, Math.PI * 2);
    q.fill();
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function makeCharMap(kind, maxAniso) {
  const c = document.createElement('canvas');
  c.width = c.height = 192;
  const q = c.getContext('2d');
  const rand = makeRand(kind.charCodeAt(0) * 131 + 177);
  q.fillStyle = kind === 'steel' ? '#b8bcc0' : kind === 'wool' ? '#ada7a6' : kind === 'fur' ? '#a59b8f' : '#aba49a';
  q.fillRect(0, 0, 192, 192);
  for (let j = 0; j < 7200; j++) {
    const x = rand() * 192;
    const y = rand() * 192;
    const l = 1 + rand() * 4;
    q.strokeStyle = rand() < 0.5 ? 'rgba(20,20,22,0.16)' : 'rgba(255,255,255,0.18)';
    q.lineWidth = kind === 'fur' ? 0.9 : 0.5;
    q.beginPath();
    q.moveTo(x, y);
    q.lineTo(x + (kind === 'fur' ? l * 0.28 : l), y + (kind === 'fur' ? l * 2.1 : rand() * 1.2));
    q.stroke();
  }
  if (kind === 'wool') {
    for (let j = 0; j < 192; j += 3) {
      q.fillStyle = 'rgba(20,20,24,0.11)';
      q.fillRect(j, 0, 1, 192);
      q.fillRect(0, j, 192, 1);
    }
  } else if (kind === 'steel') {
    for (let j = 0; j < 110; j++) {
      const x = rand() * 192;
      const y = rand() * 192;
      q.strokeStyle = 'rgba(255,255,255,0.24)';
      q.beginPath();
      q.moveTo(x, y);
      q.lineTo(x + rand() * 22, y + (rand() - 0.5) * 4);
      q.stroke();
    }
  }
  return finishTex(c, Math.min(4, maxAniso), true, true);
}

export function createFlameTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const q = c.getContext('2d');
  // LatheGeometry UV v=0 at bottom, v=1 at top (canvas y=128 is bottom, y=0 is top)
  const g = q.createLinearGradient(0, 128, 0, 0);
  g.addColorStop(0.0, 'rgba(255, 244, 196, 0.95)');
  g.addColorStop(0.28, 'rgba(255, 196, 72, 0.92)');
  g.addColorStop(0.62, 'rgba(255, 102, 28, 0.72)');
  g.addColorStop(0.88, 'rgba(186, 36, 12, 0.25)');
  g.addColorStop(1.0, 'rgba(120, 16, 6, 0.0)');
  q.fillStyle = g;
  q.fillRect(0, 0, 64, 128);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

export function createPalette(renderer) {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const mat = (color, extra = {}) => new T.MeshStandardMaterial({ color, roughness: 0.92, ...extra });
  const metal = (color, r = 0.34, m = 0.78) => new T.MeshStandardMaterial({ color, metalness: m, roughness: r });

  const steelMap = makeCharMap('steel', maxAniso);
  const woolMap = makeCharMap('wool', maxAniso);
  const leatherMap = makeCharMap('leather', maxAniso);
  const furMap = makeCharMap('fur', maxAniso);

  const C = {
    steel: metal(0x74808c, 0.30, 0.82),
    edge: metal(0xc8d2d6, 0.22, 0.88),
    darksteel: metal(0x36404a, 0.40, 0.76),
    iron: metal(0x282c32, 0.48, 0.72),
    rust: metal(0x4f433d, 0.54, 0.62),
    rustEdge: metal(0x887464, 0.42, 0.68),
    brass: metal(0xb69550, 0.32, 0.84),
    trim: metal(0x96804e, 0.36, 0.80),
    rivet: metal(0xc8b68c, 0.26, 0.88),
    blade: metal(0xd4e0e6, 0.18, 0.92),
    cloth: mat(0x3a485c),
    clothMid: mat(0x52657d),
    cape: mat(0x2d2c3c, { side: T.DoubleSide }),
    redCloth: mat(0x6c2f34, { side: T.DoubleSide }),
    leather: mat(0x523f32),
    leatherDark: mat(0x32251d),
    black: mat(0x1b2026),
    skin: mat(0xc0a388),
    skinshadow: mat(0x7c6150),
    fur: mat(0x504640),
    furLight: mat(0x8f8175),
    furSilver: mat(0xb8afa3),
    furDark: mat(0x2b2a2f),
    stalkerFur: mat(0x3a383e),
    fang: mat(0xe6d9be),
    scar: mat(0x7a2a28),
    eyeAmber: new T.MeshBasicMaterial({ color: 0xf7b94c }),
    eyeCrimson: new T.MeshBasicMaterial({ color: 0xff4636 }),
    eyePale: new T.MeshBasicMaterial({ color: 0xf0df8e }),
    eyeDark: mat(0x1c1a1e),
    emberGlow: new T.MeshBasicMaterial({ color: 0xffbe52 }),
    lanternGlass: new T.MeshBasicMaterial({ color: 0xffe49e })
  };

  for (const m of [C.steel, C.darksteel, C.iron, C.rust, C.rustEdge, C.edge, C.blade, C.brass, C.trim, C.rivet]) {
    m.bumpMap = steelMap;
    m.bumpScale = 0.014;
  }
  for (const m of [C.cloth, C.clothMid, C.cape, C.redCloth]) {
    m.map = woolMap;
    m.bumpMap = woolMap;
    m.bumpScale = 0.016;
  }
  for (const m of [C.leather, C.leatherDark]) {
    m.map = leatherMap;
    m.bumpMap = leatherMap;
    m.bumpScale = 0.018;
  }
  for (const m of [C.fur, C.furLight, C.furSilver, C.furDark, C.stalkerFur]) {
    m.map = furMap;
    m.bumpMap = furMap;
    m.bumpScale = 0.032;
  }

  // Rich procedural reflection studio (cool zenith sky, warm bonfire rim, crisp side key)
  try {
    const envScene = new T.Scene();
    envScene.background = new T.Color(0x4a5766);
    const lightGeo = new T.PlaneGeometry(16, 12);
    for (const [x, y, z, col, power] of [
      [-9, 9, 7, 0xdff0ff, 3.6],
      [9, 4, -8, 0xffc88a, 3.0],
      [0, 14, 0, 0xbcd0e6, 2.8],
      [-5, -4, 6, 0x8e6b46, 1.4]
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
    const env = pm.fromScene(envScene, 0.06, 0.1, 60);
    for (const m of [C.steel, C.darksteel, C.iron, C.rust, C.rustEdge, C.edge, C.blade, C.brass, C.trim, C.rivet]) {
      m.envMap = env.texture;
      m.envMapIntensity = 0.85;
    }
    pm.dispose();
    envScene.traverse(o => { if (o.material) o.material.dispose(); });
    lightGeo.dispose();
  } catch (e) {
    console.warn('Character reflections unavailable', e);
  }

  return { C, maxAniso, mat, metal };
}
