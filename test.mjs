// node test.mjs: the game's sound -> phone-style compression -> a fake room -> the same bytes?
import fs from 'node:fs'; import os from 'node:os'; import { execFileSync as run } from 'node:child_process';
import { packed, sound, wav } from './sound.mjs'; import { CleanDecoder } from './clean.js'; import { room } from './room.mjs';
const dir = fs.mkdtempSync(os.tmpdir() + '/game-'), ff = (...a) => run('ffmpeg', ['-v', 'error', '-y', ...a], { maxBuffer: 1e9 });
fs.writeFileSync(dir + '/a.wav', wav(sound));
const LOOPS = 3, loop = x => { const y = new Float32Array(x.length * LOOPS); for (let i = 0; i < LOOPS; i++) y.set(x, i * x.length); return y; };   // the sound is played three times
// Known limits are printed as "weak" and do not fail the test: noisy echo, 32k mono, and two compressions plus a room.
const must = /no comp|128k$|64k|48k/, hard = /noisy|then 64k *room/;
const squeeze = (codec, rate, ...extra) => { ff('-i', dir + '/a.wav', '-ar', rate, ...extra, '-c:a', ...codec, dir + '/a.m4a'); const b = ff('-i', dir + '/a.m4a', '-ar', '48000', '-ac', '1', '-f', 'f32le', '-'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const lc = k => ['aac', '-b:a', k], he = k => ['aac_at', '-profile:a', '4', '-b:a', k];
const links = { 'no compression': () => sound, 'AAC 128k': () => squeeze(lc('128k'), 44100, '-ac', '2'), 'AAC 64k': () => squeeze(lc('64k'), 44100, '-ac', '2'), 'AAC 48k': () => squeeze(lc('48k'), 44100, '-ac', '2'), 'AAC 32k mono': () => squeeze(lc('32k'), 44100), 'HE-AAC 48k': () => squeeze(he('48k'), 44100, '-ac', '2'), 'AAC 128k then 64k': () => { const x = squeeze(lc('128k'), 44100); fs.writeFileSync(dir + '/a.wav', wav(x)); const y = squeeze(lc('64k'), 44100); fs.writeFileSync(dir + '/a.wav', wav(sound)); return y; } };
const rooms = { direct: {}, room: { drr: 3, snr: 20, ppm: 120 }, 'echoey, noisy': { drr: 0, rt: .6, snr: 12, ppm: -150 } };
let bad = 0, good = 0, weak = 0;
for (const [ln, link] of Object.entries(links)) { let x; try { x = link(); } catch (e) { console.log('skip', ln, String(e.message).split('\n')[1]); continue; }
  for (const [rn, r] of Object.entries(rooms)) { let ok = false, at = 0; const y = room(loop(x), r), d = new CleanDecoder({ onPiece: j => { if (!ok && j.done) { ok = j.c.bytes(0, j.len).every((v, i) => v === packed[i]); } } });
    for (let i = 0; i < y.length && !ok; i += 2048) { d.feed(y.subarray(i, i + 2048)); at = i; }
    const need = must.test(ln) && !hard.test(`${ln} ${rn}`); if (ok) good++; else if (need) bad++; else weak++; console.log(ok ? 'ok  ' : need ? 'FAIL' : 'weak', ln.padEnd(18), rn.padEnd(14), ok ? `whole game after ${(at / 48000 - 1.37).toFixed(1)} s` : '', JSON.stringify(d.stats)); } }
fs.rmSync(dir, { recursive: true }); console.log(`${good} arrived, ${weak} known limits, ${bad} failed`); process.exit(bad ? 1 : 0);
