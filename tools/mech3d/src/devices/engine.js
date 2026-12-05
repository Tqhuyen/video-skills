import * as THREE from 'three';
import { mat, part, cut, mesh, shaftZ, link, wrap, lerpColor, smooth } from '../kit.js';

// Geometry (model units)
const R = 0.55;          // bore radius
const CR = 0.5;          // crank radius
const L = 1.7;           // rod length
const HEAD_Y = 2.62;     // underside of the cylinder head
const VX = 0.32;         // valve x offset
const LIFT = 0.2;        // max valve lift
const OMEGA = 1.6;       // crank rad/s at speed 1x

const STROKES = [
  ['Intake', 'The piston moves down and the intake valve opens. Air and fuel flow into the cylinder.'],
  ['Compression', 'Both valves are closed. The piston rises and squeezes the mixture, so it heats up.'],
  ['Power', 'The spark ignites the mixture. Hot gas expands and pushes the piston down. This is the only stroke that produces work.'],
  ['Exhaust', 'The exhaust valve opens and the rising piston pushes the burnt gas out.'],
];

const camLift = a => (Math.cos(a) > 0 ? LIFT * Math.max(0, Math.cos(2 * a)) ** 2 : 0);

export default {
  id: 'four-stroke',
  title: 'Four-stroke engine',
  chapter: 'Engine',
  intro: 'Follow one cylinder through two turns of the crankshaft.',
  camera: { pos: [3.8, 3.2, 9.6], target: [0, 1.6, 0] },
  params: [],
  toggles: [{ key: 'flow', label: 'Gas flow', value: true }],
  period: (Math.PI * 4) / OMEGA,

  build(stage) {
    const g = new THREE.Group();

    // --- fixed structure --------------------------------------------------
    const liner = cut(
      part(mesh(new THREE.CylinderGeometry(R + 0.04, R + 0.04, HEAD_Y - 0.7, 48, 1, true), mat.shell(), 0, (HEAD_Y + 0.7) / 2, 0),
        'Cylinder', 'A polished bore the piston slides in. The cutaway removes the front half so you can see inside.', [-0.85, -0.2, 0]),
      stage);
    const head = cut(
      part(mesh(new THREE.BoxGeometry(1.6, 0.85, 1.4), mat.shell(), 0, HEAD_Y + 0.425, 0),
        'Cylinder head', 'Closes the top of the cylinder. Holds the valves, the spark plug and the ports.', [1.1, -0.25, 0]),
      stage);
    const crankcase = cut(
      part(mesh(new THREE.CylinderGeometry(1.15, 1.15, 1.0, 48, 1, true, -Math.PI / 2, Math.PI), mat.shell()),
        'Crankcase', 'Holds the crankshaft and the oil.', [1.3, 0.3, 0.9]),
      stage);
    crankcase.rotation.x = Math.PI / 2;
    g.add(liner, head, crankcase);

    // --- crankshaft ------------------------------------------------------
    const crank = new THREE.Group();
    const main = part(shaftZ(0.17, 1.5, mat.steel()), 'Crankshaft', 'Turns the up and down motion of the piston into rotation.', [-0.9, -0.25, 0.7]);
    const web = mesh(new THREE.BoxGeometry(0.34, CR + 0.25, 0.1), mat.steel(), 0, CR / 2 - 0.05, 0.28);
    const web2 = web.clone(); web2.position.z = -0.28;
    const pin = shaftZ(0.14, 0.6, mat.steel(), 0, CR, 0);
    const cw = part(mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.12, 40, 1, false, 0, Math.PI), mat.dark(), 0, -0.1, 0.28),
      'Counterweight', 'Balances the weight of the piston and rod so the engine runs smoothly.', [0, -0.95, 0.5]);
    cw.rotation.x = Math.PI / 2; cw.rotation.z = Math.PI;
    const cw2 = cw.clone(); cw2.clear(); cw2.position.z = -0.28; cw2.material = cw.material;
    crank.add(main, web, web2, pin, cw, cw2);
    g.add(crank);
    const fly = part(shaftZ(0.78, 0.14, mat.dark(), 0, 0, -0.78), 'Flywheel', 'Stores energy from the power stroke and carries the engine through the other three.', [-0.9, 0.7, -0.8]);
    const flyMarker = mesh(new THREE.BoxGeometry(0.12, 0.2, 0.17), mat.accent(), 0.6, 0, -0.78);
    const flyG = new THREE.Group(); flyG.add(fly, flyMarker);
    g.add(flyG);

    // --- piston and rod --------------------------------------------------
    const piston = new THREE.Group();
    const body = part(mesh(new THREE.CylinderGeometry(R - 0.03, R - 0.03, 0.56, 40), mat.steel()),
      'Piston', 'Slides up and down. The hot gas pushes on its crown.', [0.9, 0.1, 0]);
    for (const y of [0.16, 0.07]) {
      const ring = mesh(new THREE.TorusGeometry(R - 0.03, 0.018, 8, 40), mat.dark(), 0, y, 0);
      ring.rotation.x = Math.PI / 2;
      piston.add(ring);
    }
    const wristpin = shaftZ(0.07, 0.8, mat.dark());
    piston.add(body, wristpin);
    g.add(piston);

    const rod = part(mesh(new THREE.CylinderGeometry(0.075, 0.1, 1, 16), mat.steel()),
      'Connecting rod', 'Joins the piston to the crank pin. It swings from side to side as the crank turns.', [0.4, 0, 0.2]);
    g.add(rod);

    // --- valves ----------------------------------------------------------
    const valve = (x, name, desc) => {
      const v = new THREE.Group();
      const stem = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 12), mat.steel(), 0, 0.55, 0);
      const disc = mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.05, 28), mat.steel(), 0, 0, 0);
      const seat = mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.035, 28), mat.steel(), 0, 0.06, 0);
      v.add(stem, disc, seat);
      v.children.forEach(c => { c.material = c.material.clone(); c.userData.part = { name, desc }; });
      v.position.set(x, HEAD_Y, 0);
      g.add(v);
      return v;
    };
    const vIn = valve(-VX, 'Intake valve', 'Opens to let air and fuel in. Closed by a spring the rest of the time.');
    const vEx = valve(VX, 'Exhaust valve', 'Opens to let burnt gas out.');

    // --- camshafts -------------------------------------------------------
    const camGeo = () => {
      const s = new THREE.Shape();
      const base = 0.17;
      for (let i = 0; i <= 90; i++) {
        const a = (i / 90) * Math.PI * 2;
        const w = wrap(a);
        const r = base + camLift(w);
        i ? s.lineTo(r * Math.cos(a), r * Math.sin(a)) : s.moveTo(r * Math.cos(a), r * Math.sin(a));
      }
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false });
      geo.translate(0, 0, -0.15);
      return geo;
    };
    const camY = HEAD_Y + 1.1 + 0.17;
    const camIn = part(mesh(camGeo(), mat.accent(), -VX, camY, 0), 'Intake cam', 'The lobe pushes the valve open. It turns at half the crankshaft speed.', [-0.75, 0.55, 0]);
    const camEx = part(mesh(camGeo(), mat.accent(), VX, camY, 0), 'Exhaust cam', 'Same job for the exhaust valve, a half turn later in the cycle.', [0.75, 0.55, 0]);
    const camShaftIn = shaftZ(0.05, 1.1, mat.dark(), -VX, camY, 0);
    const camShaftEx = shaftZ(0.05, 1.1, mat.dark(), VX, camY, 0);
    g.add(camIn, camEx, camShaftIn, camShaftEx);

    // --- spark plug and flash -------------------------------------------
    const plug = part(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.7, 16), mat.brass(), 0, HEAD_Y + 0.4, 0),
      'Spark plug', 'Makes a spark at the top of the compression stroke.', [0.5, 0.2, 0]);
    g.add(plug);
    const flash = new THREE.PointLight(0xffb060, 0, 3);
    flash.position.set(0, HEAD_Y - 0.1, 0);
    const spark = mesh(new THREE.SphereGeometry(0.12, 16, 16), new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0 }), 0, HEAD_Y - 0.1, 0);
    g.add(flash, spark);

    // --- gas in the cylinder --------------------------------------------
    const gasMat = new THREE.MeshBasicMaterial({ color: 0x66aaff, transparent: true, opacity: 0.4, depthWrite: false });
    const gas = mesh(new THREE.CylinderGeometry(R - 0.02, R - 0.02, 1, 40), gasMat);
    g.add(gas);

    // --- ports and gas flow particles -----------------------------------
    const curve = sx => new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 2.6, HEAD_Y + 0.82, 0),
      new THREE.Vector3(sx * 1.6, HEAD_Y + 0.7, 0),
      new THREE.Vector3(sx * 0.7, HEAD_Y + 0.45, 0),
      new THREE.Vector3(sx * VX, HEAD_Y + 0.1, 0),
      new THREE.Vector3(sx * VX, HEAD_Y - 0.25, 0),
    ]);
    const cIn = curve(-1), cEx = curve(1);
    for (const [c, n, d] of [[cIn, 'Intake port', 'The passage that brings fresh air and fuel to the intake valve.'], [cEx, 'Exhaust port', 'The passage that carries burnt gas away.']]) {
      const pipe = cut(part(mesh(new THREE.TubeGeometry(c, 40, 0.17, 20, false), mat.shell()), n, d), stage);
      pipe.material.opacity = 0.9;
      g.add(pipe);
    }
    const N = 16;
    const mkPts = color => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      const p = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: 0.1, transparent: true, opacity: 0, depthWrite: false }));
      p.frustumCulled = false;
      g.add(p);
      return p;
    };
    const ptsIn = mkPts(0x7fc4ff), ptsEx = mkPts(0xb9b9b9);
    const tmp = new THREE.Vector3();
    const flow = (pts, c, reverse, k, t) => {
      pts.material.opacity = k * 0.9;
      const a = pts.geometry.attributes.position;
      for (let i = 0; i < N; i++) {
        let u = (i / N + t * 0.35) % 1;
        c.getPoint(reverse ? 1 - u : u, tmp);
        a.setXYZ(i, tmp.x, tmp.y, tmp.z + Math.sin(i * 12.9898) * 0.07);
      }
      a.needsUpdate = true;
    };

    // --- animation ------------------------------------------------------
    const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
    const update = (t, st) => {
      const th = OMEGA * t;
      const phase = ((th % (4 * Math.PI)) + 4 * Math.PI) % (4 * Math.PI);
      const stroke = Math.min(3, Math.floor(phase / Math.PI));

      crank.rotation.z = -th;
      flyG.rotation.z = -th;
      const py = CR * Math.cos(th) + Math.sqrt(L * L - (CR * Math.sin(th)) ** 2);
      piston.position.set(0, py, 0);
      tmpA.set(CR * Math.sin(th), CR * Math.cos(th), 0);
      tmpB.set(0, py, 0);
      link(rod, tmpA, tmpB);

      // cam angle measured from "nose pointing down"
      const aIn = (phase - Math.PI / 2) / 2;
      const aEx = (phase - 3.5 * Math.PI) / 2;
      camIn.rotation.z = -Math.PI / 2 + aIn;
      camEx.rotation.z = -Math.PI / 2 + aEx;
      camShaftIn.rotation.y = camShaftEx.rotation.y = 0;
      const liftIn = camLift(wrap(aIn)), liftEx = camLift(wrap(aEx));
      vIn.position.y = HEAD_Y - liftIn;
      vEx.position.y = HEAD_Y - liftEx;

      // chamber gas
      const crown = py + 0.28;
      const h = Math.max(0.02, HEAD_Y - crown + liftIn * 0 );
      gas.scale.y = h;
      gas.position.y = crown + h / 2;
      const f = (phase % Math.PI) / Math.PI;
      let col, op;
      if (stroke === 0) { col = lerpColor(0x66ccff, 0x66aaff, f); op = 0.35; }
      else if (stroke === 1) { col = lerpColor(0x66aaff, 0xffd060, f * f); op = 0.45; }
      else if (stroke === 2) { col = lerpColor(0xffa030, 0x9a8a80, smooth(0.1, 1, f)); op = 0.6 - 0.2 * f; }
      else { col = new THREE.Color(0x9a9a9a); op = 0.4 * (1 - f * 0.4); }
      gasMat.color.copy(col);
      gasMat.opacity = op;

      // spark: just before and after TDC at the end of compression
      const s = THREE.MathUtils.clamp(1 - Math.abs(phase - 2 * Math.PI - 0.08) / 0.3, 0, 1);
      flash.intensity = s * 6;
      spark.material.opacity = s;

      flow(ptsIn, cIn, false, st.toggles.flow ? smooth(0.01, 0.08, liftIn) : 0, t);
      flow(ptsEx, cEx, false, st.toggles.flow ? smooth(0.01, 0.08, liftEx) : 0, t);

      return {
        title: `${stroke + 1}/4  ${STROKES[stroke][0]}`,
        text: STROKES[stroke][1],
        meter: phase / (4 * Math.PI),
        tags: STROKES.map((s, i) => [s[0], i === stroke]),
      };
    };

    return { group: g, update };
  },
};
