// node sound.mjs: packs racer.wasm and writes it as sound (game.wav)
import fs from 'node:fs'; import z from 'node:zlib'; import { encodeClean, RATE } from './clean.js';
export const packed = z.deflateRawSync(fs.readFileSync(new URL('racer.wasm', import.meta.url)), { level: 9 });
export const sound = encodeClean(new Uint8Array(packed), new TextEncoder().encode('game'), 1976);
export function wav(x) { const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40); x.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32000), 44 + i * 2)); return b; }
if (import.meta.url === 'file://' + process.argv[1]) { fs.writeFileSync(new URL('game.wav', import.meta.url), wav(sound)); console.log(packed.length, 'bytes ->', (sound.length / RATE).toFixed(1), 's'); }
