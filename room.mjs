// Test helper: a fake room. direct-to-echo ratio (drr, dB), echo length (rt, seconds), noise (snr, dB), clock error (ppm).
let seed = 7; export const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(6.2832 * rnd());
export function room(tx, { drr = 99, rt = .4, snr = 99, ppm = 0, lead = 1.37, tail = 1 } = {}) {
  const R = 48000, step = 1 + ppm / 1e6, L = Math.round(lead * R), n = Math.floor(tx.length / step) + L + tail * R, dry = new Float32Array(n);
  for (let i = L; i < n; i++) { const p = (i - L) * step, a = Math.floor(p); if (a + 1 < tx.length) dry[i] = tx[a] + (tx[a + 1] - tx[a]) * (p - a); }
  const x = dry.slice(), taps = []; let e = 0;
  if (drr < 90) { for (let t = .0008; t < rt; t += .00005 + rnd() * (.0004 + t * .02)) { const g = gauss() * 10 ** (-3 * t / rt); taps.push([Math.round(t * R), g]); e += g * g; } const k = Math.sqrt(10 ** (-drr / 10) / e); for (const [d, g] of taps) for (let i = d; i < n; i++) x[i] += dry[i - d] * g * k; }
  let p = 0; for (const v of tx) p += v * v; const amp = Math.sqrt(p / tx.length) * 10 ** (-snr / 20); if (snr < 99) for (let i = 0; i < n; i++) x[i] += gauss() * amp;
  return x;
}
