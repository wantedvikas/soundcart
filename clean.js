// The game as sound. 512 quiet tones at once (1 to 7 kHz), each held 107 ms, so room echo dies out before it matters.
// Every 2.7 s starts with a rising "whoop" the receiver locks on to, so it can join late or lose a part and carry on.
export const RATE = 48000, PIECE = 119;
const N = 4096, CP = 1024, SYM = N + CP, K0 = 88, C = 512, CH = 2048, PRE = CH * 2, PACKS = 12, BURST = PRE + SYM * (1 + PACKS * 2), MIX = 32768, INFO = 65535;
export const BURST_SECONDS = BURST / RATE;

const crc32 = b => { let c = -1; for (const x of b) { c ^= x; for (let i = 0; i < 8; i++) c = c >>> 1 ^ (c & 1 ? 0xEDB88320 : 0); } return ~c >>> 0; };
const random = s => () => { s = s + 0x6D2B79F5 >>> 0; let t = Math.imul(s ^ s >>> 15, s | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return (t ^ t >>> 14) >>> 0; };
function fft(re, im) {                                                      // in place, length a power of two
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let s = 2; s <= n; s *= 2) { const h = s / 2;
    for (let k = 0; k < h; k++) { const a = -2 * Math.PI * k / s, c = Math.cos(a), d = Math.sin(a);
      for (let i = k; i < n; i += s) { const j = i + h, x = re[j] * c - im[j] * d, y = re[j] * d + im[j] * c; re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y; } } }
}
const chirp = Float32Array.from({ length: CH }, (_, i) => { const t = i / RATE, T = CH / RATE; return Math.sin(2 * Math.PI * (1000 * t + 6000 * t * t / 2 / T)) * Math.sin(Math.PI * (i + .5) / CH) ** .5; });
const order = (() => { const r = random(5), a = Array.from({ length: C * 4 }, (_, i) => i); for (let i = a.length - 1; i; i--) { const j = r() % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; })();   // spreads each byte over many tones
const mask = (() => { const r = random(9); return Uint8Array.from({ length: 127 }, () => r()); })(), first = (() => { const r = random(3); return Array.from({ length: C }, () => r() & 3); })();
const odd = x => { x ^= x >> 4; x ^= x >> 2; return (x ^ x >> 1) & 1; }, OUT = Uint8Array.from({ length: 128 }, (_, r) => odd(r & 0o171) | odd(r & 0o133) << 1);

// ---- 128-byte packet <-> 2048 protected bits (convolutional code, rate 1/2, Viterbi with soft values) ----
function protect(body) {
  const p = new Uint8Array(128); p.set(body); new DataView(p.buffer).setUint32(123, crc32(body)); for (let i = 0; i < 127; i++) p[i] ^= mask[i];
  const bits = new Uint8Array(2048); let r = 0;
  for (let i = 0; i < 1024; i++) { r = (r << 1 | p[i >> 3] >> (7 - (i & 7)) & 1) & 127; const o = OUT[r]; bits[order[2 * i]] = o & 1; bits[order[2 * i + 1]] = o >> 1; }
  return bits;
}
function recover(soft) {                                                    // soft > 0 means bit 0. Returns the 123 bytes, or null if damaged
  let m = new Float32Array(64).fill(-1e9), q = new Float32Array(64); m[0] = 0; const from = new Uint8Array(1024 * 64);
  for (let i = 0; i < 1024; i++) {
    const a = soft[order[2 * i]], b = soft[order[2 * i + 1]], g = [a + b, b - a, a - b, -a - b];
    for (let s = 0; s < 64; s++) { const p = s >> 1, x = m[p] + g[OUT[s]], y = m[p | 32] + g[OUT[s | 64]]; if (y > x) { q[s] = y; from[i * 64 + s] = 1; } else q[s] = x; }
    [m, q] = [q, m];
  }
  const p = new Uint8Array(128); let s = 0;
  for (let i = 1023; i >= 0; i--) { p[i >> 3] |= (s & 1) << (7 - (i & 7)); s = s >> 1 | (from[i * 64 + s] ? 32 : 0); }
  for (let i = 0; i < 127; i++) p[i] ^= mask[i];
  const body = p.slice(0, 123); return new DataView(p.buffer).getUint32(123) === crc32(body) ? body : null;
}

// ---- pieces: any lost piece can be rebuilt from extra mixed pieces ----
const xor = (a, b, at = 0) => { const e = Math.min(a.length, b.length - at); for (let i = 0; i < e; i++) a[i] ^= b[at + i]; };
const has = (m, i) => m[i >> 5] >>> (i & 31) & 1;
function pick(seq, k) { const m = new Uint32Array(Math.ceil(k / 32)); if (seq < MIX) { m[seq >> 5] = 1 << (seq & 31); return m; } const r = random(seq); for (let i = 0; i < m.length; i++) m[i] = r(); if (k & 31) m[m.length - 1] &= (1 << (k & 31)) - 1; return m; }
class Collector {
  constructor(k) { this.k = k; this.row = Array(k); this.rank = 0; }
  add(seq, data) {
    const m = pick(seq, this.k), d = data.slice(), { row, k } = this;
    for (let p = 0; p < k; p++) if (row[p] && has(m, p)) { xor(m, row[p].m); xor(d, row[p].d); }
    let p = 0; while (p < k && !has(m, p)) p++; if (p === k) return;        // nothing new in it
    for (const r of row) if (r && has(r.m, p)) { xor(r.m, m); xor(r.d, d); }
    row[p] = { m, d }; this.rank++;
  }
  bytes(a, b) {                                                             // null until every piece under [a,b) is known
    const out = new Uint8Array(b - a);
    for (let i = Math.floor(a / PIECE); i * PIECE < b; i++) { const r = this.row[i]; if (!r || !r.m.every((x, w) => x === (w === i >> 5 ? 1 << (i & 31) >>> 0 : 0))) return null; const at = i * PIECE - a; out.set(r.d.subarray(Math.max(0, -at), Math.min(PIECE, b - a - at)), Math.max(0, at)); }
    return out;
  }
}

// ---- send: info (up to 110 bytes, first one = play number) rides in every burst, data is cut into pieces ----
export function encodeClean(data, info, id, play = 0) {
  const k = Math.ceil(data.length / PIECE), bursts = Math.ceil(k * 1.25 / (PACKS - 1)), out = new Float32Array(bursts * BURST + 2400);
  const head = new Uint8Array(PIECE), hv = new DataView(head.buffer); hv.setUint32(0, data.length); hv.setUint32(4, crc32(data)); head[8] = info.length; head.set(info, 9);
  let n = 0, peak = 0;
  for (let b = 0; b < bursts; b++) {
    const at = b * BURST; let ph = first.slice();
    const symbol = s => {
      const re = new Float64Array(N), im = new Float64Array(N); ph.forEach((p, i) => { const a = -(p * Math.PI / 2 + Math.PI / 4); re[K0 + i] = Math.cos(a); im[K0 + i] = Math.sin(a); });   // conjugate in, real part out = inverse FFT
      fft(re, im); const o = at + PRE + s * SYM; for (let i = 0; i < SYM; i++) out[o + i] = Math.max(-1, Math.min(1, re[(i + N - CP) % N] / 45));      // clips the rare tall peaks: louder overall
    };
    out.set(chirp, at); symbol(0);
    for (let p = 0; p < PACKS; p++) {
      const body = new Uint8Array(123), v = new DataView(body.buffer), seq = p === 0 ? INFO : n < k ? n++ : MIX + (n++ + play * 997) % 32000; v.setUint16(0, id); v.setUint16(2, seq);
      if (p === 0) body.set(head, 4); else { const m = pick(seq, k), d = body.subarray(4); for (let i = 0; i < k; i++) if (has(m, i)) xor(d, data, i * PIECE); }
      const bits = protect(body);
      for (let h = 0; h < 2; h++) { ph = ph.map((q, i) => { const a = bits[h * C * 2 + i * 2], c = bits[h * C * 2 + i * 2 + 1]; return q + (a ? c ? 2 : 1 : c ? 3 : 0) & 3; }); symbol(1 + p * 2 + h); }
    }
  }
  for (const v of out) peak = Math.max(peak, Math.abs(v)); return out.map(v => v / peak * .9);
}

// ---- receive: feed() it 48 kHz microphone samples ----
export class CleanDecoder {
  constructor(on = {}) {
    this.on = on; this.x = new Float32Array(RATE * 8); this.n = 0; this.scan = 0; this.burst = null; this.job = null; this.stats = { bursts: 0, good: 0, bad: 0 };
    this.cr = new Float64Array(8192); this.ci = new Float64Array(8192); this.cr.set(chirp); fft(this.cr, this.ci); this.ce = chirp.reduce((s, v) => s + v * v, 0);
  }
  feed(s) {
    if (this.n + s.length > this.x.length) { const c = this.n - RATE * 4; this.x.copyWithin(0, c, this.n); this.n -= c; this.scan -= c; if (this.burst) this.burst.at -= c; }
    this.x.set(s, this.n); this.n += s.length;
    while (this.scan + 8192 <= this.n) { this.find(); this.scan += 8192 - CH; }
    this.read();
  }
  find() {                                                                  // looks for the whoop
    const re = new Float64Array(8192), im = new Float64Array(8192), { x, scan, cr, ci } = this; for (let i = 0; i < 8192; i++) re[i] = x[scan + i];
    fft(re, im); for (let i = 0; i < 8192; i++) { const a = re[i] * cr[i] + im[i] * ci[i]; im[i] = -(im[i] * cr[i] - re[i] * ci[i]); re[i] = a; }
    fft(re, im); let e = 0, best = 0, at = 0; for (let i = 0; i < CH; i++) e += x[scan + i] ** 2;
    for (let i = 0; i < 8192 - CH; i++) { const r = Math.abs(re[i]) / 8192 / Math.sqrt(e * this.ce + 1e-9); if (r > best) { best = r; at = scan + i; } e += x[scan + i + CH] ** 2 - x[scan + i] ** 2; }
    this.stats.near = best; this.stats.best = Math.max(best, this.stats.best || 0); const b = this.burst; if (best < .28 || b && Math.abs(at - b.at) < 3000 && best <= b.score) return;
    this.read(); this.burst = { at, score: best, s: 0, soft: new Float32Array(2048) }; this.stats.bursts++;
  }
  read() {
    const b = this.burst; if (!b) return;
    while (b.s <= PACKS * 2 && b.at + PRE + (b.s + 1) * SYM <= this.n) {
      const o = b.at + PRE + b.s * SYM + CP - 300, re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = this.x[o + i];
      fft(re, im); const X = re.slice(K0, K0 + C), Y = im.slice(K0, K0 + C);
      if (b.s) {
        const dr = new Float64Array(C), di = new Float64Array(C), fr = new Float64Array(C), fi = new Float64Array(C); let sum = 0;
        for (let i = 0; i < C; i++) { const r = X[i] * b.X[i] + Y[i] * b.Y[i], q = Y[i] * b.X[i] - X[i] * b.Y[i], a = Math.hypot(r, q) + 1e-12; dr[i] = r; di[i] = q; sum += a; const u = (r * r - q * q) / a / a, v = 2 * r * q / a / a; fr[i] = u * u - v * v; fi[i] = 2 * u * v; }
        let best = -1, shift = 0;                                           // clocks differ and hands move: find the tiny time shift since the last symbol
        for (let t = -2; t <= 2; t += .04) { let r = 0; const w = -8 * Math.PI * t / N, c1 = Math.cos(w), s1 = Math.sin(w); let c = Math.cos(w * K0), s = Math.sin(w * K0); for (let i = 0; i < C; i++) { r += fr[i] * c - fi[i] * s; const z = c * c1 - s * s1; s = c * s1 + s * c1; c = z; } if (r - Math.abs(t) > best) { best = r - Math.abs(t); shift = t; } }
        const h = (b.s - 1) % 2 * C * 2;
        for (let i = 0; i < C; i++) { const a = -2 * Math.PI * (K0 + i) * shift / N + Math.PI / 4, c = Math.cos(a), s = Math.sin(a); b.soft[h + i * 2] = (dr[i] * c - di[i] * s) / sum * C; b.soft[h + i * 2 + 1] = (dr[i] * s + di[i] * c) / sum * C; }
        if (b.s % 2 === 0) { const p = recover(b.soft); p ? this.stats.good++ : this.stats.bad++; if (p) this.take(p); }
      }
      b.X = X; b.Y = Y; b.s++;
    }
  }
  take(body) {
    const v = new DataView(body.buffer), id = v.getUint16(0), seq = v.getUint16(2), d = body.slice(4);
    if (seq === INFO) { if (this.job?.id === id && !(this.job.done && d[9] !== this.job.info[0])) return;      // same photo played again: carry on, or redraw if it was complete
      const h = new DataView(d.buffer), len = h.getUint32(0); if (!len || len > 1e5 || d[8] > 110) return; this.job = { id, len, crc: h.getUint32(4), info: d.slice(9, 9 + d[8]), c: new Collector(Math.ceil(len / PIECE)) }; this.on.onStart?.(this.job); return; }
    const j = this.job; if (!j || j.id !== id || j.done || seq < MIX && seq >= j.c.k) return;
    j.c.add(seq, d); if (j.c.rank === j.c.k) { const all = j.c.bytes(0, j.len); if (crc32(all) !== j.crc) { this.job = null; return; } j.done = true; }
    this.on.onPiece?.(j);
  }
}
