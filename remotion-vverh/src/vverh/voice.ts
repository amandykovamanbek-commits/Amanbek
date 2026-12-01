// Громкость голоса по кадрам (60 к/с) для движения рта.
import { ENV } from "./env";

export const envAt = (t: number) => { const i = Math.round(t * 60); return ENV[Math.max(0, Math.min(ENV.length - 1, i))] ?? 0; };
export const mouthAt = (t: number, line: readonly [number, number]) => (t >= line[0] && t <= line[1] ? Math.min(1, envAt(t) * 1.3) : 0);
