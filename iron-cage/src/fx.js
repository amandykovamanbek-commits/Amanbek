// Sweat and blood droplets (GPU points) that fly off on impacts and stain the canvas.
import * as THREE from 'three';

export class Particles {
  constructor(scene, max = 600) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 4);
    this.size = new Float32Array(max);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.kind = new Uint8Array(max);
    this.next = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo = g;
    this.mat = new THREE.ShaderMaterial({
      uniforms: {uScale: {value: 800}},
      vertexShader: `attribute vec4 color; attribute float size; uniform float uScale; varying vec4 vC;
        void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec4 vC; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5 || vC.a < 0.01) discard;
        float a = smoothstep(0.5, 0.2, r) * vC.a; float hl = smoothstep(0.25, 0.0, length(d - vec2(-0.12, -0.12)));
        gl_FragColor = vec4(vC.rgb + hl * 0.35, a); }`,
      transparent: true, depthWrite: false,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.onLand = null;
  }

  spawn(p, dir, n, blood, power) {
    for (let i = 0; i < n; i++) {
      const k = this.next; this.next = (this.next + 1) % this.max;
      const sp = (1.2 + Math.random() * 2.8) * (0.6 + power);
      this.pos[k * 3] = p.x + (Math.random() - 0.5) * 0.06;
      this.pos[k * 3 + 1] = p.y + (Math.random() - 0.5) * 0.06;
      this.pos[k * 3 + 2] = p.z + (Math.random() - 0.5) * 0.06;
      this.vel[k * 3] = dir.x * sp + (Math.random() - 0.5) * 1.6;
      this.vel[k * 3 + 1] = 0.4 + Math.random() * 1.8;
      this.vel[k * 3 + 2] = dir.z * sp + (Math.random() - 0.5) * 1.6;
      this.life[k] = 0.5 + Math.random() * 0.7;
      const isBlood = blood && Math.random() < 0.7;
      this.kind[k] = isBlood ? 1 : 0;
      if (isBlood) { this.col.set([0.35 + Math.random() * 0.1, 0.01, 0.02, 0.95], k * 4); this.size[k] = 0.012 + Math.random() * 0.02; }
      else { this.col.set([0.85, 0.88, 0.92, 0.55], k * 4); this.size[k] = 0.008 + Math.random() * 0.016; }
    }
  }

  update(dt) {
    const P = this.pos, V = this.vel;
    for (let k = 0; k < this.max; k++) {
      if (this.life[k] <= 0) continue;
      this.life[k] -= dt;
      V[k * 3 + 1] -= 9.8 * dt;
      V[k * 3] *= 0.985; V[k * 3 + 2] *= 0.985;
      P[k * 3] += V[k * 3] * dt; P[k * 3 + 1] += V[k * 3 + 1] * dt; P[k * 3 + 2] += V[k * 3 + 2] * dt;
      if (P[k * 3 + 1] < 0.005) {
        if (this.kind[k] === 1 && this.onLand) this.onLand(P[k * 3], P[k * 3 + 2]);
        this.life[k] = 0;
      }
      if (this.life[k] <= 0) this.col[k * 4 + 3] = 0;
      else if (this.life[k] < 0.2) this.col[k * 4 + 3] *= 0.9;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
    this.geo.attributes.size.needsUpdate = true;
  }
}
