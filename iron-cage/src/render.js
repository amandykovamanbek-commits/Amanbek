// Renderer, post-processing and the broadcast-style camera director.
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';

export const QUALITY = [
  {name: 'Низкое', pr: 0.75, bloom: false, samples: 0, shadow: false},
  {name: 'Среднее', pr: 1, bloom: true, samples: 2, shadow: true},
  {name: 'Высокое', pr: 1.5, bloom: true, samples: 4, shadow: true},
  {name: 'Ультра', pr: 2, bloom: true, samples: 4, shadow: true},
];

const VignetteShader = {
  uniforms: {tDiffuse: {value: null}, uAmount: {value: 0.35}, uFlash: {value: 0}, uTint: {value: new THREE.Color(1, 1, 1)}, uSat: {value: 1}},
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uAmount; uniform float uFlash; uniform vec3 uTint; uniform float uSat; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 d = vUv - 0.5; float v = 1.0 - dot(d, d) * uAmount * 2.2;
      vec3 col = c.rgb * v; float l = dot(col, vec3(0.299, 0.587, 0.114)); col = mix(vec3(l), col, uSat) * uTint;
      col = mix(col, vec3(1.0), uFlash); gl_FragColor = vec4(col, c.a); }`,
};

export class Renderer {
  constructor(container, qualityIdx = 2) {
    this.renderer = new THREE.WebGLRenderer({antialias: false, powerPreference: 'high-performance', stencil: false});
    const r = this.renderer;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(r.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 200);
    this.qualityIdx = qualityIdx;
    this.setup();
    window.addEventListener('resize', () => this.resize());
  }

  setup() {
    const q = QUALITY[this.qualityIdx];
    const r = this.renderer;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pr));
    r.shadowMap.enabled = q.shadow;
    if (this.composer) this.composer.dispose();
    const size = r.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType, samples: q.samples});
    this.composer = new EffectComposer(r, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.42, 0.5, 1.6);
    this.bloom.enabled = q.bloom;
    this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(VignetteShader);
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());
    this.resize();
  }

  setQuality(i) { this.qualityIdx = i; this.setup(); }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  render() { this.composer.render(); }
}

// ------------------------------------------------------------------ camera director
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Vector3(), _f = new THREE.Vector3();
export class CameraDirector {
  constructor(camera) {
    this.cam = camera;
    this.pos = new THREE.Vector3(0, 3, 8);
    this.look = new THREE.Vector3(0, 1.1, 0);
    this.fwd = new THREE.Vector3(0, 0, -1);
    this.trauma = 0;
    this.mode = 'fight';
    this.t = 0;
    this.fov = 38;
    this.shakeSeed = Math.random() * 100;
  }

  addTrauma(x) { this.trauma = Math.min(1, this.trauma + x); }

  // a: local fighter (left of screen), b: opponent
  update(dt, a, b, opts = {}) {
    this.t += dt;
    const cam = this.cam;
    _a.set(a.x, 0, a.z); _b.set(b.x, 0, b.z);
    const d = _a.distanceTo(_b);
    _m.addVectors(_a, _b).multiplyScalar(0.5);
    let axis = _b.clone().sub(_a); axis.y = 0;
    if (axis.lengthSq() < 1e-6) axis.set(1, 0, 0);
    axis.normalize();
    // forward = (az, 0, -ax) keeps the local fighter on the left
    _f.set(axis.z, 0, -axis.x);
    let tgtPos, tgtLook, fov = 36, k = 3.2;
    if (this.mode === 'intro') {
      const ang = this.t * 0.25 + 0.6;
      const rad = 7.2 - Math.min(1, this.t / 6) * 1.2;
      tgtPos = new THREE.Vector3(Math.sin(ang) * rad, 3.6 - Math.min(1, this.t / 6) * 1.0, Math.cos(ang) * rad);
      tgtLook = new THREE.Vector3(0, 1.0, 0);
      fov = 40; k = 2;
    } else if (this.mode === 'ko' && opts.focus) {
      const ang = this.t * 0.3 + 0.8;
      const f = opts.focus;
      tgtPos = new THREE.Vector3(f.x + Math.sin(ang) * 3.0, 1.7, f.z + Math.cos(ang) * 3.0);
      const rr = Math.hypot(tgtPos.x, tgtPos.z);
      if (rr > 6.6) { tgtPos.x *= 6.6 / rr; tgtPos.z *= 6.6 / rr; }
      tgtLook = new THREE.Vector3(f.x, Math.min(0.9, f.y ?? 0.5), f.z);
      fov = 36; k = 2.5;
    } else if (this.mode === 'replay' && opts.focus) {
      const f = opts.focus;
      const side = _f.clone().multiplyScalar(-1);
      tgtPos = new THREE.Vector3(_m.x + side.x * 2.7 + axis.x * 0.6, 1.25, _m.z + side.z * 2.7 + axis.z * 0.6);
      tgtLook = new THREE.Vector3(f.x, Math.max(0.6, Math.min(1.3, f.y ?? 1.2)), f.z);
      fov = 34; k = 6;
    } else if (this.mode === 'corner') {
      tgtPos = new THREE.Vector3(0, 5.5, 8.5);
      tgtLook = new THREE.Vector3(0, 0.6, 0);
      fov = 42; k = 1.5;
    } else {
      this.fwd.lerp(_f, Math.min(1, dt * 2.2)).normalize();
      const D = THREE.MathUtils.clamp(3.3 + d * 1.25, 4.0, 7.2);
      const h = 1.85 + D * 0.12;
      tgtPos = new THREE.Vector3(_m.x - this.fwd.x * D, h, _m.z - this.fwd.z * D);
      // keep the camera out of the crowd
      const rr = Math.hypot(tgtPos.x, tgtPos.z);
      if (rr > 6.6) { tgtPos.x *= 6.6 / rr; tgtPos.z *= 6.6 / rr; tgtPos.y += (rr - 6.6) * 0.35; }
      tgtLook = new THREE.Vector3(_m.x, 1.05, _m.z);
      fov = 36 + Math.max(0, d - 1.5) * 2;
    }
    const kk = Math.min(1, dt * k);
    this.pos.lerp(tgtPos, kk);
    this.look.lerp(tgtLook, kk);
    this.fov += (fov - this.fov) * kk;
    // trauma shake
    this.trauma = Math.max(0, this.trauma - dt * 1.6);
    const sh = this.trauma * this.trauma;
    const s = this.t * 25 + this.shakeSeed;
    cam.position.copy(this.pos);
    cam.position.x += (Math.sin(s * 1.3) + Math.sin(s * 2.7) * 0.5) * 0.06 * sh;
    cam.position.y += (Math.sin(s * 1.9 + 1) + Math.sin(s * 3.1) * 0.5) * 0.05 * sh;
    cam.lookAt(this.look);
    cam.rotateZ((Math.sin(s * 1.1 + 2) * 0.02) * sh);
    if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
  }
}
