// The arena: octagon cage, canvas mat, apron LED boards, lighting rig, tiered crowd, jumbotron, haze.
// Everything is procedural (canvas textures + simple geometry), so the game stays one self-contained file.
import * as THREE from 'three';

export const CAGE_A = 4.0;                       // fence apothem (m)
const COS8 = Math.cos(Math.PI / 8);
const CAGE_R = CAGE_A / COS8;                     // fence vertex radius
const APRON_A = 4.75;                            // platform apothem
const APRON_R = APRON_A / COS8;
const PLAT_H = 1.0;
const FENCE_H = 1.85;
export const SPONSORS = ['VOLTRIX', 'WOLFBANE GEAR', 'STEPPE AIR', 'TITANEX', 'BLACKFORGE', 'AURUM WATCH', 'NORDLINE', 'KHAN TEA'];

function octPts(apothem, y = 0) {
  const r = apothem / COS8, pts = [];
  for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + k * Math.PI / 4; pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); }
  return pts;
}

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function noiseFill(g, w, h, base, amp, seed = 1) {
  const img = g.getImageData(0, 0, w, h);
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rnd() - 0.5) * amp;
    img.data[i] = Math.max(0, Math.min(255, img.data[i] + n));
    img.data[i + 1] = Math.max(0, Math.min(255, img.data[i + 1] + n));
    img.data[i + 2] = Math.max(0, Math.min(255, img.data[i + 2] + n));
  }
  g.putImageData(img, 0, 0);
}

function drawOct(g, cx, cy, apothem, k) {
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 8 + i * Math.PI / 4, r = apothem / COS8 * k;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.closePath();
}

export function drawEmblem(g, cx, cy, size, opts = {}) {
  // original "IRON CAGE" emblem: double octagon ring, crossed bolts, wordmark
  const col = opts.color || '#a3121a', dark = opts.dark || '#0d0d10';
  g.save();
  g.translate(cx, cy);
  g.lineJoin = 'round';
  g.fillStyle = dark; drawOct(g, 0, 0, size * 0.5, 1); g.fill();
  g.lineWidth = size * 0.035; g.strokeStyle = col; drawOct(g, 0, 0, size * 0.47, 1); g.stroke();
  g.lineWidth = size * 0.012; g.strokeStyle = '#d8d8d8'; drawOct(g, 0, 0, size * 0.42, 1); g.stroke();
  // bolt
  g.fillStyle = col;
  g.beginPath();
  const b = size * 0.2;
  g.moveTo(-b * 0.25, -b * 1.05); g.lineTo(b * 0.55, -b * 1.05); g.lineTo(b * 0.1, -b * 0.25); g.lineTo(b * 0.6, -b * 0.25);
  g.lineTo(-b * 0.45, b * 1.0); g.lineTo(-b * 0.05, b * 0.05); g.lineTo(-b * 0.55, b * 0.05); g.closePath(); g.fill();
  g.fillStyle = '#f2f2f2';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `900 ${Math.round(size * 0.13)}px "Arial Black", Impact, sans-serif`;
  g.fillText('IRON CAGE', 0, size * 0.3);
  g.font = `700 ${Math.round(size * 0.055)}px Arial, sans-serif`;
  g.fillStyle = '#bdbdbd';
  g.fillText('MMA  CHAMPIONSHIP', 0, -size * 0.34);
  g.restore();
}

function matTexture(renderer) {
  const S = 2048, c = canvas(S, S), g = c.getContext('2d');
  const span = 2 * APRON_R, k = S / span;
  const W = (x, z) => [S / 2 + x * k, S / 2 + z * k];
  // apron (outside fence): black canvas with red edge
  g.fillStyle = '#0c0d10'; g.fillRect(0, 0, S, S);
  g.fillStyle = '#7d0d14'; drawOct(g, S / 2, S / 2, APRON_A * k, 1); g.fill();
  g.fillStyle = '#121318'; drawOct(g, S / 2, S / 2, (APRON_A - 0.06) * k, 1); g.fill();
  // fence band
  g.fillStyle = '#16181e'; drawOct(g, S / 2, S / 2, (CAGE_A + 0.05) * k, 1); g.fill();
  // fighting surface
  const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, 3.6 * k);
  grd.addColorStop(0, '#d9d7d1'); grd.addColorStop(0.8, '#cfccc5'); grd.addColorStop(1, '#bfbcb4');
  g.fillStyle = grd; drawOct(g, S / 2, S / 2, 3.52 * k, 1); g.fill();
  // fine canvas weave
  noiseFill(g, S, S, 0, 10, 3);
  // sponsor text along the fence band (readable from outside)
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let s = 0; s < 8; s++) {
    const a = s * Math.PI / 4, nx = Math.cos(a), nz = Math.sin(a);
    const [x, y] = W(nx * 3.78, nz * 3.78);
    g.save(); g.translate(x, y); g.rotate(Math.atan2(-nx, nz));
    g.font = `900 ${Math.round(0.26 * k)}px "Arial Black", Impact, sans-serif`;
    g.fillStyle = s % 2 ? '#e8e8e8' : '#d1a43a';
    g.fillText(SPONSORS[s], 0, 0);
    g.restore();
    // apron sponsor text
    const [x2, y2] = W(nx * 4.38, nz * 4.38);
    g.save(); g.translate(x2, y2); g.rotate(Math.atan2(-nx, nz));
    g.font = `800 ${Math.round(0.2 * k)}px Arial, sans-serif`;
    g.fillStyle = '#5c5f68';
    g.fillText(SPONSORS[(s + 3) % 8], 0, 0);
    g.restore();
  }
  // corner logos on the canvas
  const corners = [[2.35, 2.35], [-2.35, -2.35], [2.35, -2.35], [-2.35, 2.35]];
  corners.forEach(([cx, cz], i) => {
    const [x, y] = W(cx, cz);
    g.save(); g.translate(x, y); g.rotate(i < 2 ? 0 : 0);
    g.globalAlpha = 0.9;
    g.font = `900 ${Math.round(0.34 * k)}px "Arial Black", Impact, sans-serif`;
    g.fillStyle = ['#1d4fbf', '#c8102e', '#202020', '#c08a1a'][i];
    g.fillText(SPONSORS[[0, 3, 4, 5][i]], 0, 0);
    g.restore();
  });
  // center emblem, painted onto the canvas
  g.globalAlpha = 0.92;
  const [ex, ey] = W(0, 0);
  drawEmblem(g, ex, ey, 2.7 * k);
  g.globalAlpha = 1;
  // scuffs and sweat marks
  let sd = 9;
  const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let i = 0; i < 260; i++) {
    const r = Math.sqrt(rnd()) * 3.3, a = rnd() * Math.PI * 2;
    const [x, y] = W(Math.cos(a) * r, Math.sin(a) * r);
    g.fillStyle = rnd() < 0.5 ? 'rgba(120,110,100,0.06)' : 'rgba(255,255,255,0.05)';
    g.beginPath(); g.ellipse(x, y, (0.05 + rnd() * 0.25) * k, (0.03 + rnd() * 0.12) * k, rnd() * 3, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  t.userData.canvas = c;
  t.userData.toCanvas = W;
  return t;
}

function chainTexture(renderer) {
  const S = 128, c = canvas(S, S), g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  g.strokeStyle = '#ffffff'; g.lineWidth = 9; g.lineCap = 'round';
  g.beginPath();
  g.moveTo(0, S / 2); g.lineTo(S / 2, 0); g.lineTo(S, S / 2); g.lineTo(S / 2, S); g.closePath();
  g.stroke();
  // wrap corners so the diamond tiles seamlessly
  g.beginPath(); g.moveTo(-S / 2, 0); g.lineTo(0, -S / 2); g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

function ledTexture(seed) {
  const W = 2048, H = 128, c = canvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#050507'; g.fillRect(0, 0, W, H);
  const n = 4;
  for (let i = 0; i < n; i++) {
    const name = SPONSORS[(i + seed) % SPONSORS.length];
    const cx = (i + 0.5) * W / n;
    const hue = [210, 0, 45, 190, 280, 130][(i + seed) % 6];
    const gr = g.createLinearGradient(cx - 200, 0, cx + 200, 0);
    gr.addColorStop(0, `hsla(${hue},90%,45%,0)`); gr.addColorStop(0.5, `hsla(${hue},90%,45%,0.45)`); gr.addColorStop(1, `hsla(${hue},90%,45%,0)`);
    g.fillStyle = gr; g.fillRect(cx - 250, 8, 500, H - 16);
    g.font = '900 64px "Arial Black", Impact, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = `hsl(${hue},95%,72%)`;
    g.fillText(name, cx, H / 2 + 2);
  }
  // LED pixel grid
  g.fillStyle = 'rgba(0,0,0,0.35)';
  for (let x = 0; x < W; x += 4) g.fillRect(x, 0, 1, H);
  for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
  return t;
}

function postTexture() {
  const c = canvas(128, 512), g = c.getContext('2d');
  g.fillStyle = '#0d0e12'; g.fillRect(0, 0, 128, 512);
  g.save(); g.translate(64, 256); g.rotate(-Math.PI / 2);
  g.fillStyle = '#b8141c'; g.font = '900 54px "Arial Black", Impact, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('IRON CAGE', 0, 0);
  g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
  return t;
}

// ------------------------------------------------------------------ crowd
function personGeometry() {
  const parts = [];
  const add = (geo, arm, tx, ty, tz) => {
    if (geo.index) geo = geo.toNonIndexed();
    geo.translate(tx, ty, tz);
    const n = geo.attributes.position.count;
    geo.setAttribute('part', new THREE.Float32BufferAttribute(new Float32Array(n).fill(arm), 1));
    parts.push(geo);
  };
  add(new THREE.CylinderGeometry(0.17, 0.2, 0.62, 7, 1), 0, 0, 0.78, 0);           // torso
  add(new THREE.IcosahedronGeometry(0.115, 1), 2, 0, 1.22, 0.01);                   // head
  const arm = new THREE.BoxGeometry(0.09, 0.5, 0.09);
  add(arm.clone(), 1, 0.25, 0.82, 0.02); add(arm.clone(), -1, -0.25, 0.82, 0.02);  // arms
  add(new THREE.BoxGeometry(0.36, 0.14, 0.42), 3, 0, 0.42, 0.14);                   // thighs (seated)
  // merge
  let total = 0; parts.forEach(p => { total += p.attributes.position.count; });
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), part = new Float32Array(total);
  let o = 0;
  for (const p of parts) {
    pos.set(p.attributes.position.array, o * 3); nor.set(p.attributes.normal.array, o * 3); part.set(p.attributes.part.array, o);
    o += p.attributes.position.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('part', new THREE.BufferAttribute(part, 1));
  return g;
}

function buildCrowd(quality) {
  const rows = quality >= 2 ? 22 : quality === 1 ? 16 : 10;
  const seats = [];
  let sd = 5;
  const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let r = 0; r < rows; r++) {
    const rad = 7.2 + r * 0.95;
    const y = -PLAT_H + Math.max(0, r - 2) * 0.48 + (r > 2 ? 0.3 : 0);
    const n = Math.floor(2 * Math.PI * rad / 0.6);
    for (let i = 0; i < n; i++) {
      const a = (i + (r % 2) * 0.5) / n * Math.PI * 2;
      const sector = ((a / (Math.PI * 2)) * 12) % 1;
      if (sector < 0.035 && r > 2) continue; // aisles
      if (rnd() < 0.05) continue; // empty seats
      seats.push({a, rad: rad + (rnd() - 0.5) * 0.12, y});
    }
  }
  const geo = personGeometry();
  const N = seats.length;
  const shirt = new Float32Array(N * 3), skin = new Float32Array(N * 3), phase = new Float32Array(N * 2);
  const pal = ['#20232b', '#2b2f3a', '#3a3f4c', '#6b6f78', '#a8acb3', '#e6e6e6', '#9b1c1c', '#1c3f8f', '#1e5e3a', '#c27b14', '#111111', '#4b2b6b', '#7a1f45', '#0f5f74'];
  const skins = ['#e0b598', '#c99272', '#a26d4f', '#6e4630', '#4a2f22', '#d8a983'];
  const mesh = new THREE.InstancedMesh(geo, null, N);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const col = new THREE.Color();
  seats.forEach((s, i) => {
    p.set(Math.cos(s.a) * s.rad, s.y, Math.sin(s.a) * s.rad);
    q.setFromAxisAngle(up, -s.a - Math.PI / 2 + (rnd() - 0.5) * 0.3);
    const h = 0.92 + rnd() * 0.16;
    sc.set(h * (0.9 + rnd() * 0.25), h, h);
    m4.compose(p, q, sc);
    mesh.setMatrixAt(i, m4);
    col.set(pal[Math.floor(rnd() * pal.length)]).toArray(shirt, i * 3);
    col.set(skins[Math.floor(rnd() * skins.length)]).toArray(skin, i * 3);
    phase[i * 2] = rnd() * 100; phase[i * 2 + 1] = rnd();
  });
  geo.setAttribute('iShirt', new THREE.InstancedBufferAttribute(shirt, 3));
  geo.setAttribute('iSkin', new THREE.InstancedBufferAttribute(skin, 3));
  geo.setAttribute('iPhase', new THREE.InstancedBufferAttribute(phase, 2));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: {value: 0}, uExcite: {value: 0.2},
      fogColor: {value: new THREE.Color(0x07080c)}, fogDensity: {value: 0.028},
    },
    vertexShader: `
      attribute float part; attribute vec3 iShirt; attribute vec3 iSkin; attribute vec2 iPhase;
      uniform float uTime; uniform float uExcite;
      varying vec3 vCol; varying float vLight; varying float vFogDepth;
      void main() {
        vec3 p = position;
        float ex = uExcite;
        float stand = step(0.55 - ex * 0.5, iPhase.y) * smoothstep(0.25, 0.6, ex);
        float bob = sin(uTime * (5.0 + iPhase.y * 3.0) + iPhase.x) * (0.015 + 0.05 * ex);
        float jump = max(0.0, sin(uTime * 7.0 + iPhase.x * 1.7)) * 0.12 * stand * smoothstep(0.6, 0.95, ex);
        if (abs(part) == 1.0) {
          // raise arms (rotate around the shoulder) when excited
          float raise = clamp(stand * (0.6 + 0.4 * sin(uTime * 6.0 + iPhase.x)), 0.0, 1.0) * step(0.3, fract(iPhase.x * 0.37));
          float ang = raise * 2.6 * sign(part);
          vec3 sh = vec3(0.25 * sign(part), 1.05, 0.02);
          vec3 d = p - sh;
          float c = cos(ang), s = sin(ang);
          d.xy = vec2(c * d.x + s * d.y * -1.0, s * d.x + c * d.y);
          p = sh + d;
        }
        if (part != 3.0) p.y += stand * 0.35;
        p.y += bob + jump;
        vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
        vec3 n = normalize(mat3(modelMatrix * instanceMatrix) * normal);
        vec3 toC = normalize(vec3(0.0, 6.0, 0.0) - wp.xyz);
        float dist = length(wp.xz);
        float key = max(dot(n, toC), 0.0);
        vLight = (0.012 + key * (0.13 * exp(-(dist - 7.0) * 0.15)) + max(n.y, 0.0) * 0.012) * (0.75 + 0.5 * fract(iPhase.x * 3.7));
        vCol = part == 2.0 ? iSkin : (abs(part) == 1.0 ? mix(iSkin, iShirt, step(0.5, iPhase.y)) : iShirt);
        if (part == 3.0) vCol = vec3(0.08);
        vec4 mv = viewMatrix * wp;
        vFogDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 fogColor; uniform float fogDensity;
      varying vec3 vCol; varying float vLight; varying float vFogDepth;
      void main() {
        vec3 c = vCol * vLight;
        float f = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
        gl_FragColor = vec4(mix(c, fogColor, f), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  mesh.material = mat;
  mesh.frustumCulled = false;
  // camera flashes
  const FN = quality >= 1 ? 420 : 160;
  const fp = new Float32Array(FN * 3), fph = new Float32Array(FN);
  for (let i = 0; i < FN; i++) {
    const s = seats[Math.floor(rnd() * seats.length)];
    fp[i * 3] = Math.cos(s.a) * s.rad; fp[i * 3 + 1] = s.y + 1.3; fp[i * 3 + 2] = Math.sin(s.a) * s.rad;
    fph[i] = rnd();
  }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  fg.setAttribute('ph', new THREE.BufferAttribute(fph, 1));
  const fmat = new THREE.ShaderMaterial({
    uniforms: {uTime: {value: 0}, uRate: {value: 0.3}, uScale: {value: 600}},
    vertexShader: `attribute float ph; uniform float uTime; uniform float uRate; uniform float uScale; varying float vI;
      void main(){ float t = fract(uTime * (0.08 + uRate * 0.5) * (0.6 + ph) + ph * 13.0);
        vI = smoothstep(0.03, 0.0, t) * step(0.6 - uRate * 0.5, fract(ph * 7.31 + floor(uTime * (0.08 + uRate * 0.5) * (0.6 + ph) + ph * 13.0) * 0.618));
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = vI * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vI; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d);
      float a = smoothstep(0.5, 0.0, r); a = a * a; if (vI < 0.01) discard; gl_FragColor = vec4(vec3(1.0, 0.97, 0.92) * a * vI * 4.0, 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const flashes = new THREE.Points(fg, fmat);
  flashes.frustumCulled = false;
  return {mesh, flashes, count: N};
}

// ------------------------------------------------------------------ jumbotron
function makeJumbo() {
  const c = canvas(1024, 512), g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const group = new THREE.Group();
  const scrMat = new THREE.MeshBasicMaterial({map: tex, color: new THREE.Color(1, 1, 1).multiplyScalar(1.4)});
  const frameMat = new THREE.MeshStandardMaterial({color: 0x15161a, roughness: 0.6, metalness: 0.5});
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    const box = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.45, 0.25), frameMat);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 2.25), scrMat);
    scr.position.z = 0.13;
    const holder = new THREE.Group();
    holder.add(box, scr);
    holder.position.set(Math.sin(a) * 2.25, 0, Math.cos(a) * 2.25);
    holder.rotation.y = a;
    holder.rotation.x = 0.12;
    group.add(holder);
  }
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 0.35, 8, 1, true), new THREE.MeshBasicMaterial({color: new THREE.Color(0xb8141c).multiplyScalar(2.5)}));
  ring.position.y = -1.35;
  group.add(ring);
  group.position.y = 10.5;
  return {group, canvas: c, ctx: g, tex};
}

export function drawJumbo(j, info) {
  const g = j.ctx, W = 1024, H = 512;
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0b0e18'); bg.addColorStop(1, '#16050a');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#b8141c'; g.fillRect(0, 0, W, 70);
  g.fillStyle = '#fff'; g.font = '900 44px "Arial Black", Impact, sans-serif';
  g.fillText(info.title || 'IRON CAGE', W / 2, 37);
  g.font = '900 56px "Arial Black", Impact, sans-serif';
  g.fillStyle = '#e6e6e6';
  g.fillText(info.a || '', W * 0.25, 170);
  g.fillText(info.b || '', W * 0.75, 170);
  g.fillStyle = '#d1a43a'; g.font = '900 40px Arial, sans-serif'; g.fillText('VS', W / 2, 170);
  g.fillStyle = '#fff'; g.font = '900 120px "Arial Black", Impact, sans-serif';
  g.fillText(info.time || '', W / 2, 330);
  g.font = '700 42px Arial, sans-serif'; g.fillStyle = '#9aa0ad';
  g.fillText(info.sub || '', W / 2, 440);
  j.tex.needsUpdate = true;
}

// ------------------------------------------------------------------ haze cone
function coneMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {uInt: {value: 0.0045}},
    vertexShader: `varying float vY; varying vec3 vN; varying vec3 vV;
      void main(){ vY = uv.y; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uInt; varying float vY; varying vec3 vN; varying vec3 vV;
      void main(){ float e = pow(abs(dot(vN, vV)), 2.0); float a = e * uInt * (0.25 + 0.75 * vY);
        gl_FragColor = vec4(vec3(1.0, 0.96, 0.9) * a, 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}

// ------------------------------------------------------------------ arena
export class Arena {
  constructor(renderer, scene, quality = 2) {
    this.renderer = renderer;
    this.scene = scene;
    this.quality = quality;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.time = 0;
    this.excite = 0.3;
    this.fenceUniforms = {uCam: {value: new THREE.Vector3()}, uTgt: {value: new THREE.Vector3()}, uFadeR: {value: 1.7}};
    this.build();
  }

  build() {
    const G = this.group, r = this.renderer, Q = this.quality;
    // ---------------- platform + mat
    this.matTex = matTexture(r);
    const matGeo = new THREE.CircleGeometry(APRON_R, 8, Math.PI / 8);
    matGeo.rotateX(-Math.PI / 2);
    const uv = matGeo.attributes.uv, pos = matGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / (2 * APRON_R) + 0.5, 0.5 - pos.getZ(i) / (2 * APRON_R));
    const mat = new THREE.Mesh(matGeo, new THREE.MeshStandardMaterial({map: this.matTex, roughness: 0.82, metalness: 0}));
    mat.receiveShadow = true;
    G.add(mat);
    this.matMesh = mat;
    // platform sides with LED boards
    const sideMat = new THREE.MeshStandardMaterial({color: 0x08090c, roughness: 0.7});
    this.leds = [];
    const ap = octPts(APRON_A);
    for (let k = 0; k < 8; k++) {
      const a = ap[k], b = ap[(k + 1) % 8];
      const w = a.distanceTo(b), mid = a.clone().add(b).multiplyScalar(0.5);
      const ang = Math.atan2(mid.x, mid.z);
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(w, PLAT_H), sideMat);
      wall.position.set(mid.x, -PLAT_H / 2, mid.z); wall.rotation.y = ang;
      G.add(wall);
      const ledTex = ledTexture(k);
      ledTex.repeat.set(0.5, 1);
      const led = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.96, 0.42), new THREE.MeshBasicMaterial({map: ledTex, color: new THREE.Color(1, 1, 1).multiplyScalar(2.2)}));
      led.position.set(mid.x * 1.002, -0.42, mid.z * 1.002); led.rotation.y = ang;
      G.add(led);
      this.leds.push(ledTex);
    }
    // arena floor
    const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 48), new THREE.MeshStandardMaterial({color: 0x0a0b0e, roughness: 0.55, metalness: 0.2}));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -PLAT_H - 0.001;
    floor.receiveShadow = true;
    G.add(floor);
    // steps to the gate
    const stepMat = new THREE.MeshStandardMaterial({color: 0x111216, roughness: 0.6, metalness: 0.3});
    for (let i = 0; i < 4; i++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.25, 0.4), stepMat);
      st.position.set(-(APRON_A + 0.2 + i * 0.4), -0.125 - i * 0.25, 0.0);
      st.rotation.y = Math.PI / 2;
      G.add(st);
    }

    // ---------------- fence
    const chain = chainTexture(r);
    const fenceMat = new THREE.MeshStandardMaterial({
      color: 0x18191c, roughness: 0.45, metalness: 0.6, alphaMap: chain, alphaTest: 0.5, side: THREE.DoubleSide,
    });
    fenceMat.alphaToCoverage = true;
    const fu = this.fenceUniforms;
    fenceMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, fu);
      sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = 'varying vec3 vWP; uniform vec3 uCam; uniform vec3 uTgt; uniform float uFadeR;\n' + sh.fragmentShader
        .replace('#include <alphatest_fragment>', `
          {
            float a = diffuseColor.a;
            a = (a - 0.5) / max(fwidth(a), 0.0001) + 0.5;
            vec3 ab = uTgt - uCam; float t = clamp(dot(vWP - uCam, ab) / dot(ab, ab), 0.0, 1.0);
            float d = length(vWP - (uCam + ab * t));
            float fade = smoothstep(uFadeR * 0.55, uFadeR, d);
            fade = max(fade, 0.12);
            a *= fade;
            diffuseColor.a = clamp(a, 0.0, 1.0);
            if (diffuseColor.a < 0.02) discard;
          }`);
    };
    fenceMat.customProgramCacheKey = () => 'cg-fence';
    // posts and pads are opaque: they dissolve with a dither pattern when they block the view of the fighters
    const ditherFade = (mat, key) => {
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, fu);
        sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = 'varying vec3 vWP; uniform vec3 uCam; uniform vec3 uTgt; uniform float uFadeR;\n' + sh.fragmentShader
          .replace('void main() {', `void main() {
            {
              vec3 ab = uTgt - uCam; float t = clamp(dot(vWP - uCam, ab) / dot(ab, ab), 0.0, 1.0);
              float d = length(vWP - (uCam + ab * t));
              float fade = max(0.22, smoothstep(uFadeR * 0.26, uFadeR * 0.55, d));
              float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
              if (fade < 0.999 && ign > fade) discard;
            }`);
      };
      mat.customProgramCacheKey = () => key;
      return mat;
    };
    const fp = octPts(CAGE_A);
    const padMat = ditherFade(new THREE.MeshPhysicalMaterial({color: 0x0c0c0f, roughness: 0.42, metalness: 0, clearcoat: 0.3}), 'cg-pad');
    const postTex = postTexture();
    const postMat = ditherFade(new THREE.MeshStandardMaterial({map: postTex, roughness: 0.45}), 'cg-post');
    for (let k = 0; k < 8; k++) {
      const a = fp[k], b = fp[(k + 1) % 8];
      const w = a.distanceTo(b), mid = a.clone().add(b).multiplyScalar(0.5);
      const ang = Math.atan2(mid.x, mid.z);
      const panelGeo = new THREE.PlaneGeometry(w, FENCE_H - 0.12);
      const uvp = panelGeo.attributes.uv;
      for (let i = 0; i < uvp.count; i++) uvp.setXY(i, uvp.getX(i) * w / 0.075, uvp.getY(i) * (FENCE_H - 0.12) / 0.075);
      const panel = new THREE.Mesh(panelGeo, fenceMat);
      panel.position.set(mid.x, (FENCE_H - 0.12) / 2 + 0.1, mid.z); panel.rotation.y = ang;
      panel.castShadow = true;
      G.add(panel);
      // top rail pad
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, w, 12, 1), padMat);
      rail.rotation.z = Math.PI / 2; rail.rotation.y = ang;
      const railG = new THREE.Group(); railG.add(rail);
      rail.rotation.set(0, 0, Math.PI / 2);
      railG.position.set(mid.x, FENCE_H, mid.z); railG.rotation.y = ang;
      G.add(railG);
      // bottom pad (inside)
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(w, 0.2, 0.12), padMat);
      skirt.position.set(mid.x * 0.985, 0.1, mid.z * 0.985); skirt.rotation.y = ang;
      skirt.castShadow = true; skirt.receiveShadow = true;
      G.add(skirt);
      // corner post
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, FENCE_H + 0.12, 16, 1), postMat);
      post.position.set(a.x, (FENCE_H + 0.12) / 2, a.z);
      post.rotation.y = -Math.atan2(a.z, a.x) - Math.PI / 2;
      post.castShadow = true;
      G.add(post);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), padMat);
      cap.position.set(a.x, FENCE_H + 0.12, a.z);
      G.add(cap);
    }
    this.fenceMat = fenceMat;

    // ---------------- lighting rig
    const trussMat = new THREE.MeshStandardMaterial({color: 0x2a2c31, roughness: 0.5, metalness: 0.8});
    const tr = octPts(6.0, 8.8);
    for (let k = 0; k < 8; k++) {
      const a = tr[k], b = tr[(k + 1) % 8];
      const w = a.distanceTo(b), mid = a.clone().add(b).multiplyScalar(0.5);
      for (const dy of [0, 0.45]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.08), trussMat);
        beam.position.copy(mid); beam.position.y += dy; beam.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
        G.add(beam);
      }
    }
    const lensMat = new THREE.MeshBasicMaterial({color: new THREE.Color(0xfff6e8).multiplyScalar(8)});
    const bodyMat = new THREE.MeshStandardMaterial({color: 0x111114, roughness: 0.4, metalness: 0.7});
    this.cones = [];
    const coneMat = coneMaterial();
    this.coneMat = coneMat;
    for (let k = 0; k < 16; k++) {
      const a = (k + 0.5) / 16 * Math.PI * 2;
      const p = new THREE.Vector3(Math.cos(a) * 5.75, 8.6, Math.sin(a) * 5.75);
      const fixture = new THREE.Group();
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.42, 12), bodyMat);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.15, 16), lensMat);
      lens.position.y = -0.215; lens.rotation.x = Math.PI / 2;
      fixture.add(can, lens);
      fixture.position.copy(p);
      const aim = new THREE.Vector3(Math.cos(a) * 0.8, 0, Math.sin(a) * 0.8);
      fixture.lookAt(aim);
      fixture.rotateX(Math.PI / 2);
      G.add(fixture);
      if (Q >= 1) {
        const len = p.distanceTo(aim);
        const coneGeo = new THREE.CylinderGeometry(0.15, 1.1, len, 24, 1, true);
        coneGeo.translate(0, -len / 2, 0);
        const cone = new THREE.Mesh(coneGeo, coneMat);
        cone.position.copy(p);
        cone.lookAt(aim); cone.rotateX(-Math.PI / 2);
        G.add(cone);
      }
    }
    // key light (shadows) + cross rim lights
    const key = new THREE.SpotLight(0xfff4e6, 3.2, 0, 0.46, 0.45, 0);
    key.position.set(0.6, 12, 1.4);
    key.target.position.set(0, 0, 0);
    key.castShadow = Q >= 1;
    key.shadow.mapSize.set(Q >= 2 ? 2048 : 1024, Q >= 2 ? 2048 : 1024);
    key.shadow.camera.near = 6; key.shadow.camera.far = 16;
    key.shadow.bias = -0.0002; key.shadow.normalBias = 0.02; key.shadow.radius = 3;
    G.add(key, key.target);
    this.key = key;
    this.rims = [];
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + k * Math.PI / 2;
      const s = new THREE.SpotLight(k % 2 ? 0xd8e4ff : 0xfff0dc, 1.1, 0, 0.42, 0.6, 0);
      s.position.set(Math.cos(a) * 6.5, 8.4, Math.sin(a) * 6.5);
      s.target.position.set(0, 0.8, 0);
      G.add(s, s.target);
      this.rims.push(s);
    }
    const hemi = new THREE.HemisphereLight(0x3a4258, 0x1a120c, 0.35);
    G.add(hemi);
    // gentle lift for the crowd and arena surroundings
    const ambientSpot = new THREE.PointLight(0x6070a0, 8, 40, 1.6);
    ambientSpot.position.set(0, 14, 0);
    G.add(ambientSpot);

    // ---------------- crowd
    const crowd = buildCrowd(Q);
    G.add(crowd.mesh, crowd.flashes);
    this.crowd = crowd;

    // ringside tables
    const tableMat = new THREE.MeshStandardMaterial({color: 0x101114, roughness: 0.5, metalness: 0.2});
    const clothMat = new THREE.MeshStandardMaterial({color: 0x5a0b10, roughness: 0.9});
    for (const [ang, w] of [[Math.PI / 2, 4.5], [-Math.PI / 2, 4.5], [Math.PI, 3.0]]) {
      const t = new THREE.Mesh(new THREE.BoxGeometry(w, 0.75, 0.7), clothMat);
      t.position.set(Math.cos(ang) * 6.0, -PLAT_H + 0.375, Math.sin(ang) * 6.0);
      t.rotation.y = -ang + Math.PI / 2;
      G.add(t);
      for (let i = 0; i < 3; i++) {
        const lap = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.02, 0.25), tableMat);
        lap.position.copy(t.position); lap.position.y += 0.39;
        lap.position.x += Math.sin(ang) * (i - 1) * 1.2; lap.position.z += -Math.cos(ang) * (i - 1) * 1.2;
        G.add(lap);
      }
    }

    // ---------------- jumbotron
    this.jumbo = makeJumbo();
    G.add(this.jumbo.group);
    drawJumbo(this.jumbo, {a: '', b: '', time: '', sub: ''});

    // ---------------- environment map (for reflections on skin, gloves, padding)
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x07080b);
    const lightPanel = new THREE.MeshBasicMaterial({color: 0xffffff});
    for (let k = 0; k < 16; k++) {
      const a = (k + 0.5) / 16 * Math.PI * 2;
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), lightPanel);
      m.position.set(Math.cos(a) * 5.75, 8.6, Math.sin(a) * 5.75);
      envScene.add(m);
    }
    const big = new THREE.Mesh(new THREE.CircleGeometry(2.2, 24), new THREE.MeshBasicMaterial({color: 0x9a9080}));
    big.position.y = 11; big.rotation.x = Math.PI / 2;
    envScene.add(big);
    const floorEnv = new THREE.Mesh(new THREE.CircleGeometry(4.5, 8), new THREE.MeshBasicMaterial({color: 0x2c2b29}));
    floorEnv.rotation.x = -Math.PI / 2; floorEnv.position.y = -0.2;
    envScene.add(floorEnv);
    const crowdEnv = new THREE.Mesh(new THREE.CylinderGeometry(16, 10, 8, 32, 1, true), new THREE.MeshBasicMaterial({color: 0x101218, side: THREE.BackSide}));
    crowdEnv.position.y = 2;
    envScene.add(crowdEnv);
    const pm = new THREE.PMREMGenerator(r);
    this.envTex = pm.fromScene(envScene, 0.02, 0.1, 100).texture;
    pm.dispose();
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.55;
    this.scene.background = new THREE.Color(0x050608);
    this.scene.fog = new THREE.FogExp2(0x07080c, 0.028);
  }

  update(dt, cam, target) {
    this.time += dt;
    const t = this.time;
    this.crowd.mesh.material.uniforms.uTime.value = t;
    this.crowd.mesh.material.uniforms.uExcite.value = this.excite;
    this.crowd.flashes.material.uniforms.uTime.value = t;
    this.crowd.flashes.material.uniforms.uRate.value = Math.min(1, 0.15 + this.excite * 0.85);
    this.crowd.flashes.material.uniforms.uScale.value = 900 * this.renderer.getPixelRatio() * (this.renderer.domElement.height / 1000);
    for (let i = 0; i < this.leds.length; i++) this.leds[i].offset.x = (t * 0.04 + i * 0.13) % 1;
    if (cam) { this.fenceUniforms.uCam.value.copy(cam); this.fenceUniforms.uTgt.value.copy(target); }
    this.coneMat.uniforms.uInt.value = 0.0045;
  }

  // blood drop on the canvas at a world position
  stain(x, z, size = 0.05, alpha = 0.55) {
    const c = this.matTex.userData.canvas, g = c.getContext('2d');
    const [px, py] = this.matTex.userData.toCanvas(x, z);
    const k = c.width / (2 * APRON_R);
    g.fillStyle = `rgba(110,6,10,${alpha})`;
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.ellipse(px + (Math.random() - 0.5) * size * k * 2, py + (Math.random() - 0.5) * size * k * 2, size * k * (0.3 + Math.random() * 0.6), size * k * (0.2 + Math.random() * 0.5), Math.random() * 3, 0, Math.PI * 2);
      g.fill();
    }
    this.matTex.needsUpdate = true;
  }
}
