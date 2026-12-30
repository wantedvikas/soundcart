// Empties functions the game never runs (Blood's memory manager and error texts) out of ../racer.wasm.
// Each cut is kept only if 40,000 steps of play, with crashes and restarts, end exactly the same.
// A cut function stops the game if it is ever called, so this is safe only while the play below reaches every rule.
import fs from 'node:fs'; import z from 'node:zlib'; import { createHash } from 'node:crypto';
const file = new URL('../racer.wasm', import.meta.url), old = fs.readFileSync(file);
const leb = n => { const o = []; do { o.push((n & 127) | (n > 127 ? 128 : 0)); n >>>= 7; } while (n); return Buffer.from(o); };
let i = 8; const read = () => { let r = 0, s = 0, x; do { x = old[i++]; r |= (x & 127) << s; s += 7; } while (x & 128); return r; };
const parts = [old.subarray(0, 8)]; let at, bodies;
while (i < old.length) { const from = i, id = old[i++], n = read(), end = i + n; if (id === 10) { at = parts.length; bodies = Array.from({ length: read() }, () => { const l = read(), b = old.subarray(i, i + l); i += l; return b; }); } parts.push(old.subarray(from, end)); i = end; }
const build = b => { const c = Buffer.concat([leb(b.length), ...b.flatMap(x => [leb(x.length), x])]), p = [...parts]; p[at] = Buffer.concat([Buffer.from([10]), leb(c.length), c]); return Buffer.concat(p); };
function play(w) {
  const g = new WebAssembly.Instance(new WebAssembly.Module(w)).exports, p = g.memory.grow(2) * 65536, m = p + 65536, M = new Float32Array(g.memory.buffer, m, 19), h = createHash('sha1');
  const n = g.g_code(p, 65536); h.update(new Uint8Array(g.memory.buffer, p, n)); let crashes = 0, best = 0, s = 0;
  for (let k = 0; k < 40000; k++) { if (k % 23 === 0) { let near = 9e9, lane = 0; for (let c = 0; c < 5; c++) if (M[6 + c * 2] > -1 && M[6 + c * 2] < near) { near = M[6 + c * 2]; lane = M[7 + c * 2]; } s = M[3] > 60 ? k % 2 : k % 7 === 0 ? 0 : Math.sign((lane > 0 ? -.5 : .5) - M[1]); } if (M[3] === 1) crashes++; best = Math.max(best, M[2]); if (g.g_step(m, 19, s, .5 + (k % 5) * .4) !== 1) throw 0; if (k % 50 === 0) h.update(new Uint8Array(g.memory.buffer, m, 76)); }
  return { key: h.digest('hex'), crashes, best };
}
const want = play(old); if (want.crashes < 3 || want.best < 10) throw Error('the test play is too short: ' + JSON.stringify(want));
const stub = Buffer.from([0, 0, 11]); let cut = 0;
bodies.forEach((b, k) => { bodies[k] = stub; try { if (play(build(bodies)).key === want.key) { cut++; return; } } catch {} bodies[k] = b; });
const out = build(bodies); if (play(out).key !== want.key) throw Error('trim changed the game'); fs.writeFileSync(file, out);
const size = b => z.deflateRawSync(b, { level: 9 }).length; console.log(`trimmed ${cut} of ${bodies.length} functions, packed ${size(old)} -> ${size(out)} bytes; test play: ${want.crashes} crashes, best score ${want.best}`);
