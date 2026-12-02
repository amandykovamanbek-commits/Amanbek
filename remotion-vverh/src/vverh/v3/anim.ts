// Анимация персонажей: ключевые позы с плавными переходами, дыхание, ходьба/бег, жесты под речь.
export type Pose = Record<string, number>;
export const NEUTRAL: Pose = { lean: 0, bob: 0, shF: -0.08, elF: -0.28, shB: 0.1, elB: -0.24, hipF: -0.06, kneeF: 0.08, hipB: 0.06, kneeB: -0.04, headX: 0, headY: 0 };
export const SIT: Pose = { lean: 0.05, hipF: -1.45, kneeF: 1.45, hipB: -1.35, kneeB: 1.35, shF: -0.5, elF: -0.9, shB: -0.4, elB: -0.9 };
export const smoother = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * t * (t * (t * 6 - 15) + 10); };
export const c01 = (x: number) => Math.max(0, Math.min(1, x));

const mix = (a: Pose, b: Pose, k: number): Pose => { const o: Pose = {}; const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) { const va = a[key] ?? NEUTRAL[key] ?? 0, vb = b[key] ?? NEUTRAL[key] ?? 0; o[key] = va + (vb - va) * k; } return o; };
export const add = (a: Pose, b: Pose): Pose => { const o: Pose = { ...a }; for (const k of Object.keys(b)) o[k] = (o[k] ?? NEUTRAL[k] ?? 0) + b[k]; return o; };

// keys: [время, поза]. Поза держится, переход к следующей длится dur (по умолчанию 0.45 с) и заканчивается в момент ключа.
export function keyPose(t: number, keys: [number, Pose][], dur = 0.45): Pose {
  const full = keys.map(([k, p]) => [k, { ...NEUTRAL, ...p }] as [number, Pose]);
  if (t <= full[0][0]) return full[0][1];
  for (let i = 1; i < full.length; i++) {
    const [k, p] = full[i];
    if (t < k) { const [, prev] = full[i - 1]; const d = Math.min(dur, k - full[i - 1][0]); return mix(prev, p, smoother((t - (k - d)) / d)); }
  }
  return full[full.length - 1][1];
}
export function keyNum(t: number, keys: [number, number][], dur = 0.4): number {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) { const [k, v] = keys[i]; if (t < k) { const d = Math.min(dur, k - keys[i - 1][0]); return keys[i - 1][1] + (v - keys[i - 1][1]) * smoother((t - (k - d)) / d); } }
  return keys[keys.length - 1][1];
}
// дыхание и микродвижения: персонаж никогда не стоит «картинкой»
export const idle = (t: number, seed = 0, k = 1): Pose => ({
  bob: Math.sin(t * 1.7 + seed) * 2.5 * k, lean: Math.sin(t * 0.55 + seed * 2) * 0.012 * k,
  shF: Math.sin(t * 1.1 + seed) * 0.035 * k, shB: -Math.sin(t * 0.9 + seed) * 0.03 * k, elF: Math.sin(t * 0.8 + seed * 3) * 0.04 * k,
  headX: Math.sin(t * 0.7 + seed) * 1.2 * k,
});
// шаг: phase в радианах; amp 0..1
export const walk = (ph: number, amp = 1): Pose => ({
  hipF: Math.sin(ph) * 0.42 * amp, hipB: -Math.sin(ph) * 0.42 * amp, kneeF: Math.max(0, -Math.cos(ph)) * 0.75 * amp + 0.05, kneeB: Math.max(0, Math.cos(ph)) * 0.75 * amp + 0.05,
  shF: -Math.sin(ph) * 0.3 * amp, shB: Math.sin(ph) * 0.3 * amp, elF: -0.35, elB: -0.35, bob: -Math.abs(Math.cos(ph)) * 7 * amp + 4 * amp, lean: 0.04 * amp,
});
export const run = (ph: number, amp = 1): Pose => ({
  hipF: Math.sin(ph) * 0.75 * amp, hipB: -Math.sin(ph) * 0.75 * amp, kneeF: Math.max(0, -Math.cos(ph)) * 1.3 * amp + 0.15, kneeB: Math.max(0, Math.cos(ph)) * 1.3 * amp + 0.15,
  shF: -Math.sin(ph) * 0.8 * amp, shB: Math.sin(ph) * 0.8 * amp, elF: -1.2, elB: -1.2, bob: -Math.abs(Math.cos(ph)) * 14 * amp + 8 * amp, lean: 0.18 * amp,
});
// жест под речь: рука поднимается на ударных слогах
export const talkGesture = (t: number, env: number, seed = 0): Pose => ({ shF: -0.5 * env - Math.sin(t * 3 + seed) * 0.08 * env, elF: -0.35 * env, headX: Math.sin(t * 5 + seed) * 2 * env, headY: -env * 2 });
// дрожь (страх, волнение)
export const tremble = (t: number, k: number): Pose => ({ shF: Math.sin(t * 37) * 0.02 * k, shB: Math.sin(t * 41) * 0.02 * k, headX: Math.sin(t * 33) * 0.8 * k, bob: Math.sin(t * 29) * 1.2 * k });

// Камера: план с плавным переходом из from в to (smootherstep), без рывков на середине
export type CamKey = { pos: [number, number, number]; look: [number, number, number]; fov: number; roll?: number };
export const shotLerp = (t: number, t0: number, t1: number, a: CamKey, b: CamKey) => {
  const k = smoother((t - t0) / (t1 - t0)), L = (x: number, y: number) => x + (y - x) * k;
  return { pos: a.pos.map((v, i) => L(v, b.pos[i])) as [number, number, number], look: a.look.map((v, i) => L(v, b.look[i])) as [number, number, number], fov: L(a.fov, b.fov), roll: L(a.roll ?? 0, b.roll ?? 0) };
};
