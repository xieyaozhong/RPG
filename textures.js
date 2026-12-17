// Commercial-grade procedural PBR texture synthesizer for Ashen Hollow:
// Generates matched { map, normalMap, roughnessMap } triplets via 3x3 Sobel normal
// filtering, plus HDR-ready window/ember/flame textures, heraldic shield crest,
// and an engraved 512x512 compass-rune plaza mosaic.
import * as T from 'three';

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

// Tileable periodic value noise so repeating surfaces never show edge seams
function pnoise(x, y, period) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  let u = x - xi;
  let v = y - yi;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  const x0 = ((xi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y0 = ((yi % period) + period) % period;
  const y1 = (y0 + 1) % period;
  return (hash2(x0, y0) * (1 - u) + hash2(x1, y0) * u) * (1 - v) +
    (hash2(x0, y1) * (1 - u) + hash2(x1, y1) * u) * v;
}

function fbm(u, v, baseFreq = 4) {
  return pnoise(u * baseFreq, v * baseFreq, baseFreq) * 0.48 +
    pnoise(u * baseFreq * 2, v * baseFreq * 2, baseFreq * 2) * 0.27 +
    pnoise(u * baseFreq * 4, v * baseFreq * 4, baseFreq * 4) * 0.16 +
    pnoise(u * baseFreq * 8, v * baseFreq * 8, baseFreq * 8) * 0.09;
}

function wrapTex(tex, maxAniso, repeat = true) {
  if (repeat) tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAniso || 1);
  tex.needsUpdate = true;
  return tex;
}

// Convert a luminance height array (0..1) into a seamless tangent-space NormalMap
function heightToNormal(height, n, strength, maxAniso, repeat = true) {
  const data = new Uint8Array(n * n * 4);
  const at = (x, y) => {
    const xx = repeat ? ((x % n) + n) % n : Math.max(0, Math.min(n - 1, x));
    const yy = repeat ? ((y % n) + n) % n : Math.max(0, Math.min(n - 1, y));
    return height[yy * n + xx];
  };
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const tl = at(x - 1, y - 1), t = at(x, y - 1), tr = at(x + 1, y - 1);
      const l = at(x - 1, y), r = at(x + 1, y);
      const bl = at(x - 1, y + 1), b = at(x, y + 1), br = at(x + 1, y + 1);
      const dx = (tr + 2 * r + br - tl - 2 * l - bl) * strength;
      const dy = (bl + 2 * b + br - tl - 2 * t - tr) * strength;
      const dz = 1.0;
      const inv = 1 / Math.hypot(dx, dy, dz);
      const k = (y * n + x) * 4;
      data[k] = ((-dx * inv) * 0.5 + 0.5) * 255;
      data[k + 1] = ((dy * inv) * 0.5 + 0.5) * 255;
      data[k + 2] = ((dz * inv) * 0.5 + 0.5) * 255;
      data[k + 3] = 255;
    }
  }
  const tex = new T.DataTexture(data, n, n, T.RGBAFormat);
  tex.flipY = true;
  tex.colorSpace = T.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  return wrapTex(tex, maxAniso, repeat);
}

function arrayToRoughness(rough, n, maxAniso, repeat = true) {
  const data = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const v = Math.max(0, Math.min(255, Math.round(rough[i] * 255)));
    const k = i * 4;
    data[k] = data[k + 1] = data[k + 2] = v;
    data[k + 3] = 255;
  }
  const tex = new T.DataTexture(data, n, n, T.RGBAFormat);
  tex.flipY = true;
  tex.colorSpace = T.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  return wrapTex(tex, maxAniso, repeat);
}

function canvasToHeight(canvas) {
  const n = canvas.width;
  const img = canvas.getContext('2d').getImageData(0, 0, n, n).data;
  const h = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) {
    const k = i * 4;
    h[i] = (img[k] * 0.299 + img[k + 1] * 0.587 + img[k + 2] * 0.114) / 255;
  }
  return h;
}

export function createSoftTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.22, 'rgba(255,255,255,0.52)');
  r.addColorStop(0.55, 'rgba(255,255,255,0.14)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}

export function createPBRSurface(kind, maxAniso) {
  const n = 256;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const q = c.getContext('2d');
  const im = q.createImageData(n, n);
  const height = new Float32Array(n * n);
  const rough = new Float32Array(n * n);

  for (let y = 0; y < n; y++) {
    const v = y / n;
    for (let x = 0; x < n; x++) {
      const u = x / n;
      const f = fbm(u, v, 4);
      const micro = hash2(x * 1.3, y * 1.7) * 0.12 - 0.06;
      const idx = y * n + x;
      let rgb;
      let h = f + micro * 0.5;
      let r = 0.86;

      if (kind === 'earth') {
        // Bright-neutral albedo so terrain vertex-color biome splatting never double-darkens
        rgb = [158 + f * 66, 160 + f * 62, 146 + f * 52];
        const moss = fbm(u + 0.37, v + 0.19, 3);
        if (moss > 0.54) {
          const m = Math.min(1, (moss - 0.54) * 3.2);
          rgb[0] -= m * 22; rgb[1] += m * 14; rgb[2] -= m * 14;
          h += m * 0.16; r = 0.94;
        } else {
          r = 0.80 - f * 0.14;
        }
      } else if (kind === 'plaster') {
        rgb = [170 + f * 52, 160 + f * 48, 138 + f * 42];
        const damp = Math.pow(v, 2.5) * 0.28;
        rgb[0] *= 1 - damp; rgb[1] *= 1 - damp * 0.92; rgb[2] *= 1 - damp * 1.04;
        h = f * 0.7 + micro * 0.8;
        r = 0.88 - damp * 0.35;
      } else if (kind === 'slate') {
        rgb = [54 + f * 50, 66 + f * 56, 78 + f * 60];
        r = 0.58 + f * 0.22; // damp slate catches subtle moonlight sheen
      } else if (kind === 'timber') {
        const grain = Math.sin((v * 34 + fbm(u, v, 3) * 5.5) * Math.PI * 2) * 0.5 + 0.5;
        const t = grain * 0.6 + f * 0.4;
        rgb = [84 + t * 88, 62 + t * 66, 42 + t * 44];
        h = t * 0.85 + micro * 0.4;
        r = 0.72 + (1 - grain) * 0.20;
      } else {
        // weathered ashlar stone
        rgb = [108 + f * 78, 106 + f * 74, 96 + f * 66];
        const lichen = fbm(u + 0.61, v + 0.42, 4);
        if (lichen > 0.62) {
          const m = Math.min(1, (lichen - 0.62) * 3.0);
          rgb[0] -= m * 16; rgb[1] += m * 12; rgb[2] -= m * 12;
        }
        r = 0.66 + (1 - f) * 0.24;
      }

      height[idx] = Math.max(0, Math.min(1, h));
      rough[idx] = Math.max(0.15, Math.min(1, r + micro * 0.4));
      const k = idx * 4;
      im.data[k] = Math.max(0, Math.min(255, rgb[0] + micro * 120));
      im.data[k + 1] = Math.max(0, Math.min(255, rgb[1] + micro * 120));
      im.data[k + 2] = Math.max(0, Math.min(255, rgb[2] + micro * 120));
      im.data[k + 3] = 255;
    }
  }
  q.putImageData(im, 0, 0);

  // Stamp structural mortar / plank seams & carve them directly into height + roughness
  const carveRect = (rx, ry, rw, rh, hVal, rVal, fill) => {
    q.fillStyle = fill;
    q.fillRect(rx, ry, rw, rh);
    const x0 = Math.max(0, Math.floor(rx)), x1 = Math.min(n, Math.ceil(rx + rw));
    const y0 = Math.max(0, Math.floor(ry)), y1 = Math.min(n, Math.ceil(ry + rh));
    for (let yy = y0; yy < y1; yy++) {
      for (let xx = x0; xx < x1; xx++) {
        height[yy * n + xx] = hVal;
        rough[yy * n + xx] = rVal;
      }
    }
  };

  if (kind === 'stone' || kind === 'slate') {
    const sy = kind === 'slate' ? 32 : 64;
    const sx = kind === 'slate' ? 64 : 128;
    for (let row = 0; row < n / sy; row++) {
      const y = row * sy;
      for (let col = -1; col < n / sx + 1; col++) {
        const x = col * sx + (row % 2) * sx * 0.5;
        const d = hash2(col * 3.7, row * 7.1);
        q.fillStyle = d > 0.5 ? `rgba(235,228,208,${(d - 0.5) * 0.28})` : `rgba(14,17,19,${(0.5 - d) * 0.34})`;
        q.fillRect(x + 2, y + 2, sx - 4, sy - 4);
        carveRect(x, y, sx, 3, 0.08, 0.98, 'rgba(20,23,25,0.88)');
        carveRect(x, y, 3, sy, 0.10, 0.98, 'rgba(22,25,26,0.85)');
        // Chiseled top highlight bevel
        q.fillStyle = 'rgba(228,224,210,0.28)';
        q.fillRect(x + 3, y + 3, sx - 6, 2);
      }
    }
  } else if (kind === 'timber') {
    for (let y = 0; y < n; y += 64) {
      carveRect(0, y, n, 3, 0.06, 0.98, 'rgba(18,12,8,0.92)');
      q.fillStyle = 'rgba(205,172,126,0.24)';
      q.fillRect(0, y + 3, n, 2);
    }
  } else if (kind === 'earth') {
    for (let j = 0; j < 1800; j++) {
      const x = hash2(j, 71) * n;
      const y = hash2(j, 73) * n;
      const l = 1.5 + hash2(j, 79) * 3.5;
      q.strokeStyle = j % 4 === 0 ? 'rgba(182,168,116,0.28)' : j % 3 ? 'rgba(32,40,24,0.34)' : 'rgba(124,140,86,0.34)';
      q.lineWidth = 1;
      q.beginPath(); q.moveTo(x, y); q.lineTo(x + l, y - l * 0.5); q.stroke();
    }
  }

  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  wrapTex(map, maxAniso, true);
  const strength = kind === 'stone' ? 3.2 : kind === 'slate' ? 2.6 : kind === 'timber' ? 2.8 : kind === 'plaster' ? 1.4 : 2.1;
  const normalMap = heightToNormal(height, n, strength, maxAniso, true);
  const roughnessMap = arrayToRoughness(rough, n, maxAniso, true);
  return { map, normalMap, roughnessMap };
}

export function createPlazaPBR(maxAniso) {
  const n = 512;
  const cx = n / 2;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const q = c.getContext('2d');
  const rand = makeRand(4049);

  q.fillStyle = '#50504a';
  q.fillRect(0, 0, n, n);

  const rings = [0, 50, 110, 170, 218, 252];
  for (let r = 0; r < rings.length - 1; r++) {
    const r0 = rings[r], r1 = rings[r + 1];
    const segs = r === 0 ? 1 : 8 + r * 8;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2 + r * 0.19;
      const a1 = ((i + 1) / segs) * Math.PI * 2 + r * 0.19;
      const v = 108 + Math.floor((rand() - 0.5) * 34);
      q.fillStyle = `rgb(${v + 4},${v + 2},${v - 5})`;
      q.beginPath();
      if (segs === 1) q.arc(cx, cx, r1, 0, Math.PI * 2);
      else { q.arc(cx, cx, r1, a0, a1); q.arc(cx, cx, r0, a1, a0, true); q.closePath(); }
      q.fill();
      q.strokeStyle = '#1b1d1b';
      q.lineWidth = 3.2;
      q.stroke();
    }
  }

  // Engraved pale-gold compass rose & arcane rune band
  q.strokeStyle = 'rgba(222, 200, 148, 0.72)';
  q.lineWidth = 3.5;
  for (const rr of [46, 108, 168, 216]) {
    q.beginPath(); q.arc(cx, cx, rr, 0, Math.PI * 2); q.stroke();
  }
  q.lineWidth = 2.5;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const outer = i % 2 === 0 ? 214 : 164;
    q.fillStyle = 'rgba(214, 192, 138, 0.30)';
    q.beginPath();
    q.moveTo(cx + Math.cos(a) * outer, cx + Math.sin(a) * outer);
    q.lineTo(cx + Math.cos(a + 0.14) * 52, cx + Math.sin(a + 0.14) * 52);
    q.lineTo(cx + Math.cos(a - 0.14) * 52, cx + Math.sin(a - 0.14) * 52);
    q.closePath(); q.fill(); q.stroke();
  }
  // Tiny arcane tick glyphs around outer ring
  q.strokeStyle = 'rgba(228, 204, 150, 0.45)';
  q.lineWidth = 2;
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const len = i % 3 === 0 ? 14 : 7;
    q.beginPath();
    q.moveTo(cx + Math.cos(a) * (174), cx + Math.sin(a) * (174));
    q.lineTo(cx + Math.cos(a) * (174 + len), cx + Math.sin(a) * (174 + len));
    q.stroke();
  }
  // Weathered moss flecks on outer rim
  for (let i = 0; i < 280; i++) {
    const a = rand() * Math.PI * 2;
    const rr = 188 + rand() * 64;
    q.fillStyle = rand() < 0.52 ? 'rgba(62,78,42,0.40)' : 'rgba(24,26,22,0.34)';
    q.beginPath(); q.arc(cx + Math.cos(a) * rr, cx + Math.sin(a) * rr, 2 + rand() * 6, 0, Math.PI * 2); q.fill();
  }

  const h = canvasToHeight(c);
  const r = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) r[i] = 0.48 + (1 - h[i]) * 0.44;
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  wrapTex(map, maxAniso, false);
  return {
    map,
    normalMap: heightToNormal(h, n, 2.8, maxAniso, false),
    roughnessMap: arrayToRoughness(r, n, maxAniso, false)
  };
}

export function createShieldCrestTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const q = c.getContext('2d');
  const g = q.createRadialGradient(128, 108, 18, 128, 128, 150);
  g.addColorStop(0, '#3e526b');
  g.addColorStop(0.65, '#222f42');
  g.addColorStop(1, '#121924');
  q.fillStyle = g;
  q.fillRect(0, 0, 256, 256);

  // Subtle battle scratches
  const rand = makeRand(919);
  q.strokeStyle = 'rgba(210, 224, 238, 0.22)';
  q.lineWidth = 1.4;
  for (let i = 0; i < 28; i++) {
    const x = rand() * 256, y = rand() * 256;
    q.beginPath(); q.moveTo(x, y); q.lineTo(x + (rand() - 0.5) * 44, y + (rand() - 0.5) * 32); q.stroke();
  }
  // Gilded Silent-Bell & crescent heraldry
  q.strokeStyle = '#d8b76e';
  q.lineWidth = 6;
  q.beginPath(); q.arc(128, 126, 68, 0.35, Math.PI - 0.35); q.stroke();
  q.fillStyle = '#d8b76e';
  q.beginPath();
  q.moveTo(128, 56);
  q.quadraticCurveTo(164, 72, 168, 134);
  q.lineTo(182, 150);
  q.lineTo(74, 150);
  q.lineTo(88, 134);
  q.quadraticCurveTo(92, 72, 128, 56);
  q.closePath();
  q.fill();
  q.beginPath(); q.arc(128, 162, 11, 0, Math.PI * 2); q.fill();

  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

export function createWindowTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 160;
  const q = c.getContext('2d');
  const g = q.createRadialGradient(64, 96, 8, 64, 80, 96);
  g.addColorStop(0, '#fff7d4');
  g.addColorStop(0.32, '#ffc662');
  g.addColorStop(0.72, '#c86420');
  g.addColorStop(1, '#542410');
  q.fillStyle = g;
  q.fillRect(0, 0, 128, 160);
  q.strokeStyle = 'rgba(32, 20, 14, 0.65)';
  q.lineWidth = 2.6;
  for (let i = -160; i < 280; i += 22) {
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
  q.fillStyle = '#181210';
  q.fillRect(0, 0, 128, 128);
  const g = q.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, '#ffc454');
  g.addColorStop(0.45, '#e04514');
  g.addColorStop(0.82, '#541a0c');
  g.addColorStop(1, '#181210');
  q.fillStyle = g;
  q.beginPath(); q.arc(64, 64, 60, 0, Math.PI * 2); q.fill();
  for (let i = 0; i < 52; i++) {
    const a = rand() * Math.PI * 2, r = rand() * 48;
    q.fillStyle = rand() < 0.72 ? '#1a1513' : '#2e201a';
    q.beginPath();
    q.ellipse(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 4 + rand() * 7, 3 + rand() * 5, rand() * 3, 0, Math.PI * 2);
    q.fill();
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function makeCharPBR(kind, maxAniso) {
  const n = 128;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const q = c.getContext('2d');
  const rand = makeRand(kind.charCodeAt(0) * 131 + 177);
  q.fillStyle = kind === 'steel' ? '#c2c7cc' : kind === 'wool' ? '#b0aaa8' : kind === 'fur' ? '#a89e92' : '#afa79c';
  q.fillRect(0, 0, n, n);
  for (let j = 0; j < 3400; j++) {
    const x = rand() * n, y = rand() * n, l = 1 + rand() * 3.5;
    q.strokeStyle = rand() < 0.5 ? 'rgba(18,18,22,0.18)' : 'rgba(255,255,255,0.20)';
    q.lineWidth = kind === 'fur' ? 0.9 : 0.5;
    q.beginPath(); q.moveTo(x, y); q.lineTo(x + (kind === 'fur' ? l * 0.25 : l), y + (kind === 'fur' ? l * 2.1 : rand())); q.stroke();
  }
  if (kind === 'wool') {
    for (let j = 0; j < n; j += 3) {
      q.fillStyle = 'rgba(18,18,24,0.12)';
      q.fillRect(j, 0, 1, n); q.fillRect(0, j, n, 1);
    }
  } else if (kind === 'steel') {
    for (let j = 0; j < 85; j++) {
      const x = rand() * n, y = rand() * n;
      q.strokeStyle = 'rgba(255,255,255,0.28)';
      q.beginPath(); q.moveTo(x, y); q.lineTo(x + rand() * 20, y + (rand() - 0.5) * 3); q.stroke();
    }
  }
  const h = canvasToHeight(c);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  wrapTex(map, Math.min(4, maxAniso), true);
  return {
    map,
    normalMap: heightToNormal(h, n, kind === 'fur' ? 2.4 : kind === 'steel' ? 1.2 : 1.8, Math.min(4, maxAniso), true)
  };
}

export function createPalette(renderer, scene) {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const mat = (color, extra = {}) => new T.MeshStandardMaterial({ color, roughness: 0.90, envMapIntensity: 0.30, ...extra });
  const metal = (color, r = 0.28, m = 0.86) => new T.MeshStandardMaterial({ color, metalness: m, roughness: r, envMapIntensity: 1.15 });
  const hdrBasic = (r, g, b) => new T.MeshBasicMaterial({ color: new T.Color(r, g, b), toneMapped: false });

  const steelPBR = makeCharPBR('steel', maxAniso);
  const woolPBR = makeCharPBR('wool', maxAniso);
  const leatherPBR = makeCharPBR('leather', maxAniso);
  const furPBR = makeCharPBR('fur', maxAniso);

  const C = {
    steel: metal(0x8a97a6, 0.24, 0.88),
    edge: metal(0xdce6ec, 0.16, 0.94),
    darksteel: metal(0x3b4652, 0.34, 0.82),
    iron: metal(0x2a2f36, 0.42, 0.78),
    rust: metal(0x5a4a40, 0.50, 0.68),
    rustEdge: metal(0x9a8470, 0.36, 0.74),
    brass: metal(0xc8a458, 0.26, 0.90),
    trim: metal(0xa68c54, 0.30, 0.86),
    rivet: metal(0xdac89c, 0.20, 0.92),
    blade: metal(0xe4eef4, 0.14, 0.95),
    cloth: mat(0x384a62, { roughness: 0.92 }),
    clothMid: mat(0x526987, { roughness: 0.88 }),
    cape: mat(0x2b2f44, { side: T.DoubleSide, roughness: 0.94 }),
    redCloth: mat(0x7c2e34, { side: T.DoubleSide, roughness: 0.88 }),
    leather: mat(0x5c4534, { roughness: 0.78 }),
    leatherDark: mat(0x36281e, { roughness: 0.74 }),
    black: mat(0x161a20, { roughness: 0.96 }),
    fur: mat(0x524842, { roughness: 0.94 }),
    furLight: mat(0x9a8c80, { roughness: 0.92 }),
    furSilver: mat(0xc8bfb4, { roughness: 0.90 }),
    furDark: mat(0x2a2930, { roughness: 0.96 }),
    stalkerFur: mat(0x3a3942, { roughness: 0.94 }),
    fang: mat(0xefe2c6, { roughness: 0.42 }),
    scar: mat(0x882422, { roughness: 0.65 }),
    skinshadow: mat(0x7c6150, { roughness: 0.86 }),
    // HDR toneMapped:false emissives trigger crisp UnrealBloomPass halation!
    eyeAmber: hdrBasic(2.4, 1.5, 0.35),
    eyeCrimson: hdrBasic(2.9, 0.38, 0.22),
    eyePale: hdrBasic(2.1, 1.85, 0.82),
    eyeDark: mat(0x141216, { roughness: 0.9 }),
    emberGlow: hdrBasic(1.85, 0.92, 0.22),
    lanternGlass: hdrBasic(1.70, 1.24, 0.56),
    relicGold: hdrBasic(2.15, 1.55, 0.56),
    mushGlow: hdrBasic(0.78, 1.65, 1.38)
  };

  for (const m of [C.steel, C.darksteel, C.iron, C.rust, C.rustEdge, C.edge, C.blade, C.brass, C.trim, C.rivet]) {
    m.normalMap = steelPBR.normalMap;
    m.normalScale = new T.Vector2(0.45, 0.45);
  }
  for (const m of [C.cloth, C.clothMid, C.cape, C.redCloth]) {
    m.map = woolPBR.map;
    m.normalMap = woolPBR.normalMap;
    m.normalScale = new T.Vector2(0.65, 0.65);
  }
  for (const m of [C.leather, C.leatherDark]) {
    m.map = leatherPBR.map;
    m.normalMap = leatherPBR.normalMap;
    m.normalScale = new T.Vector2(0.55, 0.55);
  }
  for (const m of [C.fur, C.furLight, C.furSilver, C.furDark, C.stalkerFur]) {
    m.map = furPBR.map;
    m.normalMap = furPBR.normalMap;
    m.normalScale = new T.Vector2(0.9, 0.9);
  }

  // Cinematic PMREM studio environment (cool moonlit sky + warm amber campfire horizon)
  try {
    const envScene = new T.Scene();
    envScene.background = new T.Color(0x283648);
    const lightGeo = new T.PlaneGeometry(18, 12);
    for (const [x, y, z, col, power] of [
      [-10, 12, 8, 0xbfe2ff, 4.4],
      [11, 5, -9, 0xffb86c, 3.8],
      [0, 16, 0, 0x9ec0e6, 3.0],
      [-6, -3, 7, 0xb8763e, 2.0],
      [6, 10, 10, 0xd8ecff, 2.2]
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
    const envRT = pm.fromScene(envScene, 0.04, 0.1, 60);
    if (scene) scene.environment = envRT.texture;
    for (const m of [C.steel, C.darksteel, C.iron, C.rust, C.rustEdge, C.edge, C.blade, C.brass, C.trim, C.rivet]) {
      m.envMap = envRT.texture;
      m.envMapIntensity = 1.15;
    }
    pm.dispose();
    envScene.traverse(o => { if (o.material) o.material.dispose(); });
    lightGeo.dispose();
  } catch (e) {
    console.warn('PMREM environment unavailable', e);
  }

  return { C, maxAniso, mat, metal };
}

// Reusable animated GLSL volumetric-style volumetric flame ShaderMaterial
export function createFlameShaderMaterial(timeUniform) {
  return new T.ShaderMaterial({
    uniforms: {
      uTime: timeUniform,
      // Balanced HDR ramp so 4 stacked additive tongues stay crisp golden-orange instead of blowing out white
      uCore: { value: new T.Color(1.65, 1.22, 0.48) },
      uMid: { value: new T.Color(1.28, 0.46, 0.06) },
      uTip: { value: new T.Color(0.72, 0.09, 0.015) }
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying float vPhase;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float h = clamp(uv.y, 0.0, 1.0);
        float w = modelMatrix[3][0] * 1.7 + modelMatrix[3][2] * 2.3;
        pos.x += sin(uTime * 11.5 + h * 6.5 + w) * 0.075 * h * h;
        pos.z += cos(uTime * 9.8 + h * 5.8 - w * 0.7) * 0.065 * h * h;
        vPhase = w;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uCore;
      uniform vec3 uMid;
      uniform vec3 uTip;
      varying vec2 vUv;
      varying float vPhase;
      void main() {
        float h = clamp(vUv.y, 0.0, 1.0);
        float flick = sin(vUv.x * 18.84 + uTime * 8.0 + vPhase) * 0.08
                    + sin(h * 16.0 - uTime * 14.0 + vPhase * 1.3) * 0.07;
        float t = clamp(h + flick * h, 0.0, 1.0);
        vec3 col = mix(uCore, uMid, smoothstep(0.05, 0.42, t));
        col = mix(col, uTip, smoothstep(0.42, 0.88, t));
        float alpha = smoothstep(0.0, 0.09, h) * (1.0 - smoothstep(0.58, 1.0, t));
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col, alpha * 0.68);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    toneMapped: false
  });
}
