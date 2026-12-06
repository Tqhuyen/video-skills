// Quick visual check: render n frames spread over a lesson's simulation time and tile them into one sheet.
// usage: node scripts/poster.mjs <lesson> <simFrom> <simTo> <n> <out.png> [w] [h]
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [lesson, from, to, n, out, w = '360', h = '640'] = process.argv.slice(2);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = mkdtempSync(path.join(tmpdir(), 'poster-'));
const fps = 30, dur = +n / fps;
// frame f is at video time f / fps, so the last frame lands on simTo
writeFileSync(path.join(dir, 't.json'), JSON.stringify({ duration: dur, keys: [[0, +from], [(+n - 1) / fps, +to]] }));
const run = (cmd, args) => { const r = spawnSync(cmd, args, { cwd: root, stdio: 'inherit' }); if (r.status) process.exit(r.status); };
run('node', ['scripts/render-frames.mjs', '--timeline', path.join(dir, 't.json'), '--out', path.join(dir, 'f'), '--lesson', lesson, '--w', w, '--h', h, '--labels', '0']);
run('ffmpeg', ['-y', '-v', 'error', '-i', path.join(dir, 'f', 'f%05d.png'), '-vf', `tile=${n}x1`, '-frames:v', '1', path.resolve(out)]);
console.log(out);
