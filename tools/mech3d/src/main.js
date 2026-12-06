import { Stage } from './stage.js';
import engine from './devices/engine.js';
import gears from './devices/gears.js';
import rack from './devices/rack.js';
import overhead from './devices/overhead.js';
import aircon from './devices/aircon.js';

const devices = [engine, gears, rack, overhead, aircon];
const $ = id => document.getElementById(id);

const q = new URLSearchParams(location.search);
if (q.has('record')) document.body.classList.add('record');
const stage = new Stage($('stage'));
const st = { t: 0, playing: true, speed: 1, params: {}, toggles: {} };
let dev = null, live = null;

// --- lesson list ------------------------------------------------------------
const nav = $('lessons');
let lastChapter = '';
for (const d of devices) {
  if (d.chapter !== lastChapter) {
    nav.insertAdjacentHTML('beforeend', `<div class="chapter">${d.chapter}</div>`);
    lastChapter = d.chapter;
  }
  const b = document.createElement('button');
  b.className = 'lesson';
  b.textContent = d.title;
  b.onclick = () => open(d);
  d.btn = b;
  nav.appendChild(b);
}

// --- controls -------------------------------------------------------------
const setPlay = on => { st.playing = on; $('play').textContent = on ? '❚❚' : '▶'; };
$('play').onclick = () => setPlay(!st.playing);
$('speed').oninput = e => { st.speed = +e.target.value; $('speed-out').textContent = `${st.speed.toFixed(1)}x`; };
$('scrub').oninput = e => { setPlay(false); st.t = (+e.target.value / 1000) * dev.period; };
$('cutaway').onchange = e => stage.setCutaway(e.target.checked);
$('labels').onchange = e => stage.setLabels(e.target.checked);
stage.setCutaway(true);
setPlay(true);

stage.onPick = p => {
  $('inspector').hidden = !p;
  if (p) { $('insp-name').textContent = p.name; $('insp-desc').textContent = p.desc; }
};
// A staged lesson may steer the camera (update() returns `cam`). Dragging the view hands control back to the user.
const camOverride = q.get('cam')?.split(',').map(Number);
stage.controls.addEventListener('start', () => {
  if (!st.toggles.tour) return;
  st.toggles.tour = false;
  const box = $('t-tour');
  if (box) box.checked = false;
});

function open(d) {
  dev = d;
  document.querySelectorAll('.lesson').forEach(b => b.classList.toggle('on', b === d.btn));
  $('lesson-title').textContent = d.title;
  $('lesson-intro').textContent = d.intro;
  st.t = 0;
  st.params = Object.fromEntries(d.params.map(p => [p.key, p.value]));
  st.toggles = Object.fromEntries(d.toggles.map(p => [p.key, p.value]));

  const params = $('params');
  params.innerHTML = '';
  for (const p of d.params) {
    const f = document.createElement('div');
    f.className = 'field';
    f.innerHTML = `<label>${p.label} <output></output></label><input type="range" min="${p.min}" max="${p.max}" step="${p.step}" value="${p.value}">`;
    const out = f.querySelector('output'), inp = f.querySelector('input');
    out.textContent = p.fmt(p.value);
    inp.oninput = () => {
      st.params[p.key] = +inp.value;
      out.textContent = p.fmt(+inp.value);
      // a manual slider move takes over from any automatic sweep
      if ('auto' in st.toggles) { st.toggles.auto = false; const c = $('t-auto'); if (c) c.checked = false; }
    };
    params.appendChild(f);
  }
  const extra = $('extra-toggles');
  extra.innerHTML = '';
  for (const tg of d.toggles) {
    const l = document.createElement('label');
    l.className = 'sw';
    l.innerHTML = `<input id="t-${tg.key}" type="checkbox" ${tg.value ? 'checked' : ''}> ${tg.label}`;
    l.querySelector('input').onchange = e => (st.toggles[tg.key] = e.target.checked);
    extra.appendChild(l);
  }

  live = d.build(stage, st);
  stage.load(live.group);
  if (camOverride?.length === 6) stage.frame(camOverride.slice(0, 3), camOverride.slice(3));
  else stage.frame(d.camera.pos, d.camera.target);
  $('inspector').hidden = true;
  if (!q.has('record')) location.hash = d.id;
}

// --- caption --------------------------------------------------------------
let capKey = '';
function caption(c) {
  const key = c.title + c.text + c.tags.map(t => t[1]).join();
  if (key !== capKey) {
    capKey = key;
    $('cap-title').textContent = c.title;
    $('cap-text').textContent = c.text;
    $('cap-tags').innerHTML = c.tags.map(([n, on]) => `<span class="${on ? 'on' : ''}">${n}</span>`).join('');
  }
}

stage.render(dt => {
  if (!dev) return;
  if (st.playing) st.t += dt * st.speed;
  const c = live.update(st.t, st);
  caption(c);
  if (c.cam && st.toggles.tour && !camOverride) stage.frame(c.cam.slice(0, 3), c.cam.slice(3));
  if (st.playing) $('scrub').value = Math.round(((st.t % dev.period) / dev.period) * 1000);
});

open(devices.find(d => d.id === q.get('lesson') || `#${d.id}` === location.hash) ?? devices[0]);
if (q.has('record')) { setPlay(false); stage.setLabels(q.get('labels') !== '0'); }
// Deterministic frame stepping for video export: set the clock, wait for two paints.
async function seek(t) {
  st.playing = false;
  st.t = t;
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
}
window.__mech = { stage, st, open, devices, seek };
