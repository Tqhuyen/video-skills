import * as THREE from 'three';
import { mat, mesh, cut, part, tag, shaftZ, smooth, mixCam, dotTexture } from '../kit.js';

const STAGE_T = 6;
const Z0 = -0.8;          // mid depth of the internals; the cutaway removes everything in front of z = 0
const COIL = [-0.9, 3.9]; // indoor coil centre (x, y)
const STAGES = [
  ['Cold pipe', 'One cold pipe in a box cools only the air that touches it. Most of the air drifts past and the room stays hot.'],
  ['Coil and fins', 'The pipe is bent back and forth and hundreds of thin aluminium fins are pressed onto it, so far more air touches cold metal.'],
  ['Fan', 'A long drum fan pulls room air through the fins and throws it back out, cooled.'],
  ['Moving the heat outside', 'Refrigerant boils in the indoor coil and soaks up heat. The compressor squeezes it hot, the outdoor coil dumps the heat, and a narrow valve makes it cold again.'],
  ['Water', 'Cold fins pull moisture out of humid air. A tray catches the drops and a hose drains them outside.'],
];

const hash = (i, k = 1) => {
  const v = Math.sin(i * 127.1 * k + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const frac = v => v - Math.floor(v);
/** Integral of smooth(a, a + w, t) dt from 0 to t: how far something has run after ramping up at a. */
const ramp = (a, w, t) => {
  if (t <= a) return 0;
  if (t >= a + w) return t - a - w / 2;
  const x = (t - a) / w;
  return w * (x ** 3 - x ** 4 / 2);
};
const WARM = new THREE.Color(1, 0.55, 0.25), COOL = new THREE.Color(0.4, 0.78, 1), HOT = new THREE.Color(1, 0.3, 0.2);

function points(n, size) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const p = new THREE.Points(geo, new THREE.PointsMaterial({ size, vertexColors: true, transparent: true, depthWrite: false, map: dotTexture(), toneMapped: false }));
  p.frustumCulled = false;
  return p;
}

export default {
  id: 'air-conditioner',
  title: 'Split air conditioner',
  chapter: 'Home',
  intro: 'Start with one cold pipe in a box and add what is missing until it is a real air conditioner.',
  camera: { pos: [1.5, 3.6, 11.5], target: [0.2, 2.6, -0.6] },
  params: [],
  toggles: [{ key: 'tour', label: 'Guided camera', value: true }],
  period: STAGES.length * STAGE_T,

  build(stage) {
    const g = new THREE.Group();
    const flat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, metalness: 0, ...extra });
    const alu = () => new THREE.MeshStandardMaterial({ color: 0xcfd8e3, metalness: 0.8, roughness: 0.35 });
    const copper = () => new THREE.MeshStandardMaterial({ color: 0xe08a3c, metalness: 0.85, roughness: 0.35 });
    const shell = (w, h, d, x, y, z) => cut(mesh(new THREE.BoxGeometry(w, h, d), mat.shell(), x, y, z), stage);

    // --- building ---------------------------------------------------------
    g.add(cut(part(mesh(new THREE.BoxGeometry(0.3, 5.2, 6.4), flat(0x5d6b80), 0, 2.6, 0), 'Wall', 'The room is on the left, the outdoors on the right. Two pipes and a drain hose pass through.'), stage));
    g.add(mesh(new THREE.BoxGeometry(4.5, 0.1, 3.2), flat(0x3a3f4a), -2.4, -0.05, -1.6));
    g.add(mesh(new THREE.BoxGeometry(5, 0.1, 3.2), flat(0x1f3b2a), 2.65, -0.05, -1.6));

    // --- indoor unit ------------------------------------------------------
    const front = mesh(new THREE.BoxGeometry(0.05, 1.02, 3.2), mat.glass(), -1.6, 3.79, 0);
    part(front, 'Indoor unit', 'Hangs high on the wall because cool air sinks. Room air enters at the top and leaves at the bottom.', [-0.3, 0.75, -0.8]);
    cut(front, stage);
    g.add(front, shell(0.05, 1.32, 3.2, -0.19, 3.64, 0), shell(1.0, 0.05, 3.2, -0.68, 2.98, 0), shell(1.45, 1.32, 0.05, -0.875, 3.64, -1.6));
    for (let k = 0; k < 6; k++) g.add(shell(0.09, 0.03, 3.2, -1.5 + 0.24 * k, 4.3, 0));

    const tubeMat = copper();
    tubeMat.color.set(0x8fc8ff);
    tubeMat.emissive.setRGB(0.05, 0.2, 0.45);
    const tube0 = tag(shaftZ(0.045, 1.45, tubeMat, COIL[0], COIL[1], Z0), 'Cold pipe', 'Copper pipe with cold refrigerant inside. Heat flows from the warm air into it.');
    const tubes = [];
    for (const x of [-1.12, -0.68]) for (const y of [3.76, 3.9, 4.04]) tubes.push(tag(shaftZ(0.045, 1.45, tubeMat, x, y, Z0), 'Evaporator coil', 'The same pipe, folded so it passes through the air many times.'));
    const NF = 24;
    const fins = tag(new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 0.5, 0.012), alu(), NF), 'Fins', 'Thin aluminium plates pressed onto the pipe. They give the air a huge cold surface to touch.');
    const M4 = new THREE.Matrix4();
    for (let k = 0; k < NF; k++) fins.setMatrixAt(k, M4.makeTranslation(0, 0, -1.5 + k * 0.06));
    fins.position.set(COIL[0], COIL[1], 0);
    g.add(tube0, ...tubes, fins);

    const fan = new THREE.Group();
    fan.position.set(-0.95, 3.27, Z0);
    const bladeM = mat.blue();
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      const blade = tag(mesh(new THREE.BoxGeometry(0.012, 0.09, 1.4), bladeM, Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0), 'Drum fan', 'A long cross-flow fan. It moves a wide, quiet sheet of air across the whole coil.');
      blade.rotation.z = a + 0.5;
      fan.add(blade);
    }
    for (const z of [-0.7, 0.7]) fan.add(shaftZ(0.19, 0.02, bladeM, 0, 0, z));
    const louver = tag(mesh(new THREE.BoxGeometry(0.42, 0.02, 1.45), mat.dark(), -1.4, 3.06, Z0), 'Louver', 'Aims the cooled air into the room.');
    louver.rotation.z = 0.5;
    g.add(fan, louver);

    // --- room air and thermometer ----------------------------------------
    const NA = 90;
    const air = points(NA, 0.12);
    const path = new THREE.CatmullRomCurve3([[-2.4, 4.9], [-1.0, 4.5], [-0.9, 3.9], [-0.95, 3.27], [-1.5, 3.0], [-2.7, 2.2]].map(p => new THREE.Vector3(p[0], p[1], 0)));
    const mercury = new THREE.MeshBasicMaterial({ color: 0xff5533, toneMapped: false });
    const thermo = new THREE.Group();
    thermo.position.set(-1.95, 3.3, -0.3);
    const column = mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 10), mercury);
    thermo.add(tag(mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 14), mat.glass(), 0, 0.5, 0), 'Room thermometer', 'Shows the room cooling as each part is added.'), column, mesh(new THREE.SphereGeometry(0.09, 16, 12), mercury, 0, -0.05, 0));
    g.add(air, thermo);

    // --- refrigerant loop and outdoor unit --------------------------------
    const loop = new THREE.CatmullRomCurve3(
      [[-0.15, 3.76], [-1.3, 3.76], [-1.3, 4.04], [-0.15, 4.04], [0.45, 4.04], [0.95, 3.4], [1.0, 1.6], [1.0, 0.95], [1.45, 0.72], [1.95, 0.85], [1.95, 2.1], [1.6, 2.38], [0.75, 2.75], [0.4, 3.3], [0.15, 3.76]]
        .map(p => new THREE.Vector3(p[0], p[1], Z0)), true, 'catmullrom', 0.2);
    const pipeMat = copper();
    pipeMat.transparent = true;
    const pipe = tag(mesh(new THREE.TubeGeometry(loop, 320, 0.03, 8, true), pipeMat), 'Refrigerant pipes', 'A closed loop. The same refrigerant goes round for years, carrying heat from inside to outside.');
    const nearest = (x, y) => {
      let best = 0, bd = 1e9;
      for (let k = 0; k < 400; k++) {
        const p = loop.getPointAt(k / 400), d = (p.x - x) ** 2 + (p.y - y) ** 2;
        if (d < bd) { bd = d; best = k / 400; }
      }
      return best;
    };
    const uComp = nearest(1.0, 1.25), uValve = nearest(0.4, 3.3);
    const NR = 70;
    const gas = points(NR, 0.12);

    const out = new THREE.Group();
    const PIVOT = new THREE.Vector3(1.45, 1.5, Z0);
    const top = shell(1.8, 0.05, 3.2, 1.45, 2.5, 0);
    part(top, 'Outdoor unit', 'Holds the noisy, hot parts: the compressor and the coil that gets rid of the heat.', [0, 0.3, -0.8]);
    cut(top, stage);
    out.add(top, shell(1.8, 0.05, 3.2, 1.45, 0.5, 0), shell(0.05, 2.0, 3.2, 0.55, 1.5, 0), shell(1.8, 2.0, 0.05, 1.45, 1.5, -1.6));
    out.add(part(mesh(new THREE.CapsuleGeometry(0.27, 0.5, 8, 20), mat.dark(), 1.0, 1.25, Z0), 'Compressor', 'A pump that squeezes the refrigerant gas. Squeezing a gas heats it, so it becomes hotter than the outdoor air.', [-0.1, -0.55, 0.4]));
    const cond = tag(new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 1.7, 0.012), alu(), NF), 'Condenser coil', 'The outdoor coil. Hot refrigerant gives its heat to the outdoor air and turns back into liquid.');
    for (let k = 0; k < NF; k++) cond.setMatrixAt(k, M4.makeTranslation(2.0, 1.5, -1.5 + k * 0.06));
    const ofan = new THREE.Group();
    ofan.position.set(1.6, 1.5, Z0);
    const hub = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 16), mat.dark());
    hub.rotation.z = Math.PI / 2;
    ofan.add(hub);
    for (let k = 0; k < 3; k++) {
      const arm = new THREE.Group();
      arm.rotation.x = (k / 3) * Math.PI * 2;
      const blade = tag(mesh(new THREE.BoxGeometry(0.03, 0.46, 0.18), mat.accent(), 0, 0.3, 0), 'Outdoor fan', 'Blows outdoor air through the hot coil to carry the heat away.');
      blade.rotation.y = 0.45;
      arm.add(blade);
      ofan.add(arm);
    }
    for (const z of [-1.2, -0.4]) out.add(mesh(new THREE.BoxGeometry(2.0, 0.06, 0.08), mat.dark(), 1.3, 0.45, z));
    out.add(cond, ofan);
    const valve = part(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.24, 14), mat.brass(), 0.4, 3.3, Z0), 'Expansion valve', 'A narrow opening. The pressure drops across it and the refrigerant becomes very cold.', [0.55, 0.05, 0.3]);
    valve.rotation.z = 0.57;
    const NH = 40;
    const exhaust = points(NH, 0.14);
    g.add(pipe, gas, out, valve, exhaust);

    // --- condensate --------------------------------------------------------
    const waterM = new THREE.MeshStandardMaterial({ color: 0x6fc3ff, metalness: 0.1, roughness: 0.15, transparent: true, opacity: 0.85 });
    const tray = part(mesh(new THREE.BoxGeometry(0.9, 0.05, 1.5), mat.dark(), -0.9, 3.5, Z0), 'Drain tray', 'Catches the water that drips off the fins.', [-0.2, -0.2, 0.75]);
    const pool = mesh(new THREE.BoxGeometry(0.86, 0.03, 1.46), waterM, -0.9, 3.54, Z0);
    const hose = tag(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.5, 3.5], [-0.1, 3.44], [0.26, 3.28], [0.32, 2.85]].map(p => new THREE.Vector3(p[0], p[1], -1.3))), 30, 0.035, 8), waterM), 'Drain hose', 'Carries the water outside. It must slope downhill all the way.');
    const ND = 22, NX = 4;
    const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 10, 8), waterM, ND + NX);
    drops.frustumCulled = false;
    g.add(tray, pool, hose, drops);

    const cams = [
      [-3.6, 4.3, 5.2, -0.95, 3.6, -0.7],   // from inside the room
      [-3.0, 4.3, 4.6, -0.95, 3.75, -0.7],
      [-3.4, 3.9, 5.0, -1.05, 3.45, -0.7],
      [0.4, 2.2, 13, 0.35, 1.7, -0.6],      // straight-on section: room left, outdoors right; aimed low so captions clear the outdoor unit
      [-0.3, 3.5, 7.5, -0.3, 3.2, -0.8],
    ];

    const p = new THREE.Vector3(), c = new THREE.Color(), s3 = new THREE.Vector3(), q0 = new THREE.Quaternion();
    const update = tRaw => {
      const T = STAGES.length * STAGE_T;
      const t = ((tRaw % T) + T) % T;
      const si = Math.min(STAGES.length - 1, Math.floor(t / STAGE_T));
      const b1 = smooth(6, 7.5, t), b2 = smooth(12, 13.5, t), b3 = smooth(18, 19.5, t), b4 = smooth(24, 25, t);

      // coil, fins, fan
      for (const m of tubes) { m.visible = b1 > 0.02; m.scale.set(b1, 1, b1); }
      fins.visible = b1 > 0.02;
      fins.scale.set(1, Math.max(b1, 0.001), 1);
      fan.visible = louver.visible = b2 > 0.02;
      fan.scale.setScalar(Math.max(b2, 0.001));
      fan.rotation.z = -12 * ramp(12, 1.5, t);

      // room air: orange is warm, blue has given up its heat to the coil
      const run = 0.06 * t + 0.22 * ramp(12, 1.5, t);
      const pa = air.geometry.attributes.position, ca = air.geometry.attributes.color;
      for (let i = 0; i < NA; i++) {
        const u = frac(i / NA + run);
        path.getPoint(u, p);
        const spread = 0.12 + 0.5 * Math.abs(u - 0.5);
        pa.setXYZ(i, p.x + (hash(i) - 0.5) * spread, p.y + (hash(i, 2) - 0.5) * spread * 0.6, -0.15 - 1.3 * hash(i, 3));
        const cooled = hash(i, 4) < 0.12 + 0.88 * b1;
        c.copy(WARM);
        if (cooled) c.lerp(COOL, smooth(0.38, 0.5, u));
        ca.setXYZ(i, c.r, c.g, c.b);
      }
      pa.needsUpdate = ca.needsUpdate = true;
      const room = 32 - 0.3 * smooth(0, 6, t) - 2.5 * smooth(7, 12, t) - 5.2 * smooth(13, 22, t);
      const lvl = 0.15 + 0.8 * (room - 22) / 10;
      column.scale.y = lvl;
      column.position.y = lvl / 2;
      mercury.color.copy(COOL).lerp(HOT, (room - 24) / 8);

      // refrigerant loop and outdoor unit
      for (const o of [pipe, gas, out, valve, exhaust]) o.visible = b3 > 0.02;
      pipeMat.opacity = b3;
      out.scale.setScalar(Math.max(b3, 0.001));
      out.position.copy(PIVOT).multiplyScalar(1 - b3);
      valve.scale.setScalar(Math.max(b3, 0.001));
      ofan.rotation.x = 10 * t;
      gas.material.opacity = exhaust.material.opacity = b3;
      const pg = gas.geometry.attributes.position, cg = gas.geometry.attributes.color;
      for (let i = 0; i < NR; i++) {
        const u = frac(i / NR + t * 0.085);
        loop.getPointAt(u, p);
        pg.setXYZ(i, p.x, p.y, p.z + 0.06);
        if (u > uComp && u < uValve) c.copy(HOT).lerp(WARM, (u - uComp) / (uValve - uComp));
        else c.copy(COOL);
        cg.setXYZ(i, c.r, c.g, c.b);
      }
      pg.needsUpdate = cg.needsUpdate = true;
      const pe = exhaust.geometry.attributes.position, ce = exhaust.geometry.attributes.color;
      for (let i = 0; i < NH; i++) {
        const u = frac(i / NH + t * 0.45);
        pe.setXYZ(i, 2.2 + 1.9 * u, 1.5 + (hash(i) - 0.5) * (1.1 + 0.9 * u), -0.2 - 1.2 * hash(i, 2));
        c.copy(HOT).lerp(WARM, u).multiplyScalar(1 - 0.6 * u);
        ce.setXYZ(i, c.r, c.g, c.b);
      }
      pe.needsUpdate = ce.needsUpdate = true;

      // condensate
      for (const o of [tray, pool, hose, drops]) o.visible = b4 > 0.02;
      tray.scale.setScalar(Math.max(b4, 0.001));
      pool.scale.y = 0.2 + 0.8 * smooth(25, 28, t);
      for (let i = 0; i < ND + NX; i++) {
        let size = 1;
        if (i < ND) {
          const u = frac(t * 0.7 + i * 0.618);
          const fall = Math.max(0, (u - 0.6) / 0.4);
          size = Math.min(1, u / 0.6);
          p.set(-1.22 + 0.64 * hash(i, 5), 3.635 - fall * fall * 0.09, -0.2 - 1.2 * hash(i, 6));
        } else {
          const u = frac(t * 0.9 + (i - ND) / NX);
          p.set(0.32, 2.82 - u * u * 2.7, -1.3);
        }
        M4.compose(p, q0, s3.setScalar(Math.max(size * b4, 0.001)));
        drops.setMatrixAt(i, M4);
      }
      drops.instanceMatrix.needsUpdate = true;

      const cam = si === 0 ? cams[0] : mixCam(cams[si - 1], cams[si], smooth(si * STAGE_T, si * STAGE_T + 1.2, t));
      return {
        title: `${si + 1}/${STAGES.length}  ${STAGES[si][0]}  ·  Room ${room.toFixed(0)}°C`,
        text: STAGES[si][1],
        tags: STAGES.map((s, i) => [s[0], i === si]),
        cam,
      };
    };
    return { group: g, update };
  },
};
