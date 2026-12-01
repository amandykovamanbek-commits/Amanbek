// Своя постобработка (готовый EffectComposer в программном WebGL этой среды даёт пустой кадр).
// Порядок: сцена -> цель с глубиной -> яркие места в 1/4 -> размытие (свечение) -> итог:
// размытие по глубине (DOF) + свечение + цветокоррекция + виньетка + зерно.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";

export type PostParams = {
  focus: number;     // дистанция фокуса, м
  coc: number;       // сила размытия (пикселей при бесконечности на 1080 по ширине)
  bloom: number;     // сила свечения
  bloomThr: number;  // порог яркости
  sat: number;       // насыщенность
  lift: [number, number, number];   // подъём теней (цвет)
  gain: [number, number, number];   // усиление светов
  vignette: number;
  grain: number;
  seed: number;
  fade: number;      // 0..1 затемнение в чёрный
};

const quadVS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const brightFS = `
uniform sampler2D tColor; uniform float thr; varying vec2 vUv;
void main(){ vec3 c = texture2D(tColor, vUv).rgb; float l = max(c.r, max(c.g, c.b));
  float k = smoothstep(thr, thr + 0.25, l); gl_FragColor = vec4(c * k, 1.0); }`;

const blurFS = `
uniform sampler2D tSrc; uniform vec2 dir; varying vec2 vUv;
void main(){ vec3 s = vec3(0.0); float w[7]; w[0]=0.1964825501511404; w[1]=0.2969069646728344; w[2]=0.09447039785044732; w[3]=0.010381362401148057;
  s += texture2D(tSrc, vUv).rgb * w[0];
  for (int i = 1; i < 4; i++) { vec2 o = dir * (float(i) * 1.5 - 0.5); s += texture2D(tSrc, vUv + o).rgb * w[i]; s += texture2D(tSrc, vUv - o).rgb * w[i]; }
  gl_FragColor = vec4(s, 1.0); }`;

const finalFS = `
uniform sampler2D tColor; uniform sampler2D tDepth; uniform sampler2D tBloom; uniform sampler2D tBloom2;
uniform vec2 res; uniform float near; uniform float far; uniform float focus; uniform float coc;
uniform float bloom; uniform float sat; uniform vec3 lift; uniform vec3 gain; uniform float vignette;
uniform float grain; uniform float seed; uniform float fade; varying vec2 vUv;
float linDepth(vec2 uv){ float z = texture2D(tDepth, uv).x * 2.0 - 1.0; return (2.0 * near * far) / (far + near - z * (far - near)); }
float cocAt(float d){ return clamp(abs(d - focus) / max(d, 0.001) * coc, 0.0, 22.0); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + seed * 0.618) * 43758.5453); }
void main(){
  float d0 = linDepth(vUv); float c0 = cocAt(d0);
  vec3 col = texture2D(tColor, vUv).rgb; float wsum = 1.0;
  if (c0 > 0.6) {
    const float GA = 2.39996323;
    for (int i = 1; i < 28; i++) {
      float r = sqrt(float(i) / 28.0) * c0; float a = float(i) * GA;
      vec2 o = vec2(cos(a), sin(a)) * r / res;
      vec2 uv = vUv + o; float ds = linDepth(uv); float cs = cocAt(ds);
      float w = (ds < d0) ? clamp(cs / max(c0, 0.001), 0.0, 1.0) : 1.0; // меньше протекания резкого фона в размытый передний план
      col += texture2D(tColor, uv).rgb * w; wsum += w;
    }
    col /= wsum;
  }
  col += (texture2D(tBloom, vUv).rgb * 0.6 + texture2D(tBloom2, vUv).rgb * 0.8) * bloom;
  // тонмаппинг (мягкий плечевой)
  col = col / (1.0 + max(col - 1.0, 0.0) * 0.6);
  // цветокоррекция: подъём теней, усиление светов, насыщенность
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = col * gain + lift * (1.0 - l);
  float l2 = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(l2), col, sat);
  // виньетка
  vec2 q = vUv - 0.5; q.x *= res.x / res.y * 1.0;
  col *= 1.0 - vignette * smoothstep(0.25, 0.85, length(q * vec2(1.4, 1.0)));
  // зерно
  col += (hash(vUv * res) - 0.5) * grain;
  col *= (1.0 - fade);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

export const Post: React.FC<{ p: PostParams }> = ({ p }) => {
  const { gl, scene, camera, size } = useThree();
  const W = Math.round(size.width * gl.getPixelRatio()), H = Math.round(size.height * gl.getPixelRatio());
  const r = useMemo(() => {
    const depthTexture = new THREE.DepthTexture(W, H);
    depthTexture.type = THREE.UnsignedIntType;
    const main = new THREE.WebGLRenderTarget(W, H, { depthTexture, samples: 4, type: THREE.UnsignedByteType });
    const q = (w: number, h: number) => new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType });
    const b1 = q(W >> 2, H >> 2), b2 = q(W >> 2, H >> 2), c1 = q(W >> 3, H >> 3), c2 = q(W >> 3, H >> 3);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const geo = new THREE.PlaneGeometry(2, 2);
    const mk = (fs: string, u: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader: quadVS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
    const bright = mk(brightFS, { tColor: { value: main.texture }, thr: { value: 0.8 } });
    const blur = mk(blurFS, { tSrc: { value: null }, dir: { value: new THREE.Vector2() } });
    const fin = mk(finalFS, {
      tColor: { value: main.texture }, tDepth: { value: depthTexture }, tBloom: { value: b1.texture }, tBloom2: { value: c1.texture },
      res: { value: new THREE.Vector2(W, H) }, near: { value: 0.1 }, far: { value: 300 }, focus: { value: 5 }, coc: { value: 0 },
      bloom: { value: 0.6 }, sat: { value: 1 }, lift: { value: new THREE.Vector3() }, gain: { value: new THREE.Vector3(1, 1, 1) },
      vignette: { value: 0.3 }, grain: { value: 0.02 }, seed: { value: 0 }, fade: { value: 0 },
    });
    const quad = new THREE.Mesh(geo, fin); const qs = new THREE.Scene(); qs.add(quad);
    return { main, b1, b2, c1, c2, cam, quad, qs, bright, blur, fin };
  }, [W, H]);

  useFrame(() => {
    const pc = camera as THREE.PerspectiveCamera;
    gl.setRenderTarget(r.main); gl.clear(); gl.render(scene, pc);
    const pass = (mat: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) => { r.quad.material = mat; gl.setRenderTarget(target); gl.render(r.qs, r.cam); };
    r.bright.uniforms.thr.value = p.bloomThr;
    pass(r.bright, r.b1);
    const bl = (src: THREE.WebGLRenderTarget, dst: THREE.WebGLRenderTarget, dx: number, dy: number) => {
      r.blur.uniforms.tSrc.value = src.texture; (r.blur.uniforms.dir.value as THREE.Vector2).set(dx / src.width, dy / src.height); pass(r.blur, dst);
    };
    bl(r.b1, r.b2, 1, 0); bl(r.b2, r.b1, 0, 1); bl(r.b1, r.b2, 2, 0); bl(r.b2, r.b1, 0, 2);
    bl(r.b1, r.c1, 1, 0); bl(r.c1, r.c2, 1, 0); bl(r.c2, r.c1, 0, 1); bl(r.c1, r.c2, 2, 0); bl(r.c2, r.c1, 0, 2);
    const u = r.fin.uniforms;
    u.near.value = pc.near; u.far.value = pc.far; u.focus.value = p.focus; u.coc.value = p.coc * (W / 1080);
    u.bloom.value = p.bloom; u.sat.value = p.sat; (u.lift.value as THREE.Vector3).set(...p.lift); (u.gain.value as THREE.Vector3).set(...p.gain);
    u.vignette.value = p.vignette; u.grain.value = p.grain; u.seed.value = p.seed; u.fade.value = p.fade;
    pass(r.fin, null);
  }, 1);
  return null;
};
