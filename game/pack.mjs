// Shrinks street.glsl (comments, spaces, long names) and puts it into racer.blood
import fs from 'node:fs'; import zlib from 'node:zlib';
let s = fs.readFileSync(new URL('street.glsl', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '').replace('#version 300 es\n', '');
const names = ['glow', 'wheel', 'back', 'fog', 'line', 'wet', 'pane', 'sign', 'shelf', 'open', 'in4', 'cab', 'look', 'bend', 'nor', 'hit', 'sky', 'map', 'car', 'far', 'mt', 'ao', 'id', 'ax', 'cz', 'ch', 'bx', 'sm', 'fb', 'at', 'num'];
const pool = [...'ABCEHIJKPQUVYZ'].flatMap(a => [a + 'a', a + 'b', a + 'c']); let k = 0;
for (const n of names) { let v; do v = pool[k++]; while (new RegExp(`\\b${v}\\b`).test(s)); s = s.replace(new RegExp(`(?<![.\\w])${n}\\b`, 'g'), v); }
s = s.replace(/\s+/g, ' ').replace(/ ?([-+*\/=<>?:,;(){}\[\]|&!]) ?/g, '$1').replace(/;\}/g, ';}').trim();
if (/["\\]/.test(s)) throw Error('needs escaping');
const f = new URL('racer.blood', import.meta.url), b = fs.readFileSync(f, 'utf8');
fs.writeFileSync(f, b.replace(/^pub const CODE: .*$/m, () => `pub const CODE: [u8] = "${s}"`));
console.log('3D world', s.length, 'letters, packed', zlib.deflateRawSync(s, { level: 9 }).length);
