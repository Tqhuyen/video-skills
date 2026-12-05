import * as THREE from 'three';
import { mat, part, cut, mesh, shaftZ, link, gearGeometry } from '../kit.js';

const M = 0.12;
const NP = 14;                  // pinion teeth
const RP = (M * NP) / 2;        // pinion pitch radius
const PC = Math.PI * M;         // tooth pitch on the rack
const ARM = 1.4;                // steering arm length, kingpin to tie rod joint
const XW = 3.6;                 // wheel x position
const MAX_DEG = 60;

function rackGeometry(len) {
  const s = new THREE.Shape();
  const yb = -RP - 1.25 * M - 0.38, yt = -RP - 1.25 * M, yTip = -RP + M;
  const x0 = -len / 2, x1 = len / 2;
  s.moveTo(x0, yb);
  s.lineTo(x1, yb);
  s.lineTo(x1, yt);
  const kmax = Math.floor(x1 / PC - 0.5) - 1, kmin = Math.ceil(x0 / PC - 0.5) + 1;
  for (let k = kmax; k >= kmin; k--) {
    const x = (k + 0.5) * PC; // gaps sit at multiples of PC, so one is at x = 0
    s.lineTo(x + 0.27 * PC, yt);
    s.lineTo(x + 0.13 * PC, yTip);
    s.lineTo(x - 0.13 * PC, yTip);
    s.lineTo(x - 0.27 * PC, yt);
  }
  s.lineTo(x0, yt);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.45, bevelEnabled: false });
  geo.translate(0, 0, -0.225);
  return geo;
}

export default {
  id: 'rack-pinion',
  title: 'Rack and pinion steering',
  chapter: 'Steering',
  intro: 'Turn the steering wheel. The pinion drives the rack sideways and the tie rods swing the wheels.',
  camera: { pos: [0.5, 4.8, 9.2], target: [0, -0.6, 0] },
  params: [{ key: 'angle', label: 'Steering wheel angle', min: -MAX_DEG, max: MAX_DEG, step: 1, value: 0, fmt: v => `${v > 0 ? '+' : ''}${v}°` }],
  toggles: [{ key: 'auto', label: 'Auto sweep', value: true }, { key: 'wheels', label: 'Wheels', value: true }],
  period: 8,

  build(stage, st) {
    const g = new THREE.Group();

    const pinion = part(mesh(gearGeometry(NP, M, 0.45, 0.14), mat.accent()), 'Pinion', 'A small gear on the end of the steering shaft. It meshes with the teeth on the rack.', [0.2, RP + 0.25, 0.3]);
    const shaft = part(shaftZ(0.14, 2.4, mat.dark(), 0, 0, 0.9), 'Steering shaft', 'Joins the steering wheel to the pinion.');
    const wheel = new THREE.Group();
    const ring = part(mesh(new THREE.TorusGeometry(0.85, 0.075, 16, 64), mat.rubber()), 'Steering wheel', 'The driver turns this. Real cars need about three turns from lock to lock.', [0, 1.1, 0]);
    wheel.add(ring);
    for (let i = 0; i < 3; i++) {
      const sp = mesh(new THREE.BoxGeometry(0.07, 0.85, 0.07), mat.dark());
      sp.position.set(Math.sin((i * 2 * Math.PI) / 3 + Math.PI) * 0.42, -Math.cos((i * 2 * Math.PI) / 3 + Math.PI) * 0.42, 0);
      sp.rotation.z = (i * 2 * Math.PI) / 3 + Math.PI;
      wheel.add(sp);
    }
    const mark = mesh(new THREE.BoxGeometry(0.1, 0.2, 0.09), mat.accent(), 0, 0.85, 0);
    wheel.add(mark);
    wheel.position.set(0, 0, 2.0);
    g.add(pinion, shaft, wheel);

    const rack = part(mesh(rackGeometry(6.8), mat.steel()), 'Rack', 'A bar with teeth along one side. When the pinion turns, the rack slides left or right.', [-1.2, -1.45, 0.3]);
    g.add(rack);
    const housing = cut(part(mesh(new THREE.BoxGeometry(5, 1.35, 1.2), mat.glass(), 0, -RP - 0.25, 0), 'Rack housing', 'Holds the rack and pinion in line. Cut open here.'), stage);
    g.add(housing);

    // wheels and linkage
    const sides = [-1, 1].map(sx => {
      const king = new THREE.Group();
      king.position.set(sx * XW, -RP - 0.55, -ARM);
      const tire = part(mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.55, 40), mat.rubber()), 'Tire', 'Turns with the wheel about a vertical pivot called the kingpin.', [sx * 0.7, 1.2, 0]);
      tire.rotation.z = Math.PI / 2;
      const rim = mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.58, 24), mat.steel());
      rim.rotation.z = Math.PI / 2;
      const hub = part(mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.7, 16), mat.dark()), 'Hub', 'The axle the wheel spins on.');
      hub.rotation.z = Math.PI / 2;
      const arm = part(mesh(new THREE.BoxGeometry(0.12, 0.12, ARM), mat.accent(), 0, 0.2, ARM / 2), 'Steering arm', 'A lever bolted to the wheel. The tie rod pushes on its tip, turning the wheel about the kingpin.');
      const kp = mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 12), mat.dark(), 0, 0.3, 0);
      king.add(tire, rim, hub, arm, kp);
      g.add(king);
      const rod = part(mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 12), mat.steel()), 'Tie rod', 'Connects the end of the rack to the steering arm. It pushes or pulls the arm.', [0, 0.25, 0]);
      g.add(rod);
      return { sx, king, rod, arm };
    });

    const a = new THREE.Vector3(), b = new THREE.Vector3(), wp = new THREE.Vector3();
    const update = (t) => {
      let deg = st.params.angle;
      if (st.toggles.auto) deg = Math.sin((t / 8) * Math.PI * 2) * MAX_DEG;
      const phi = THREE.MathUtils.degToRad(deg);
      pinion.rotation.z = -Math.PI / 2 + phi + 0; // a tooth points down at zero angle
      wheel.rotation.z = phi;
      const s = RP * phi;                         // rack travel
      rack.position.x = s + 0;
      for (const { sx, king, rod, arm } of sides) {
        king.visible = !!st.toggles.wheels;
        const delta = Math.asin(THREE.MathUtils.clamp(s / ARM, -0.95, 0.95));
        king.rotation.y = delta;
        arm.updateWorldMatrix(true, false);
        b.set(0, 0.2, ARM).applyMatrix4(king.matrixWorld);
        a.set(sx * (XW - 0.6) + s, b.y, 0);
        link(rod, a, b);
        rod.visible = !!st.toggles.wheels;
      }
      const dirText = Math.abs(deg) < 1 ? 'straight ahead' : deg > 0 ? 'to the right' : 'to the left';
      return {
        title: `Rack offset ${s.toFixed(2)}  ·  Wheels ${Math.abs(THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(s / ARM, -0.95, 0.95)))).toFixed(0)}°`,
        text: `Steering ${dirText}. Turning the pinion moves the rack by pitch radius x angle. The tie rods convert that sideways motion into a steering angle at each wheel.`,
        meter: (deg + MAX_DEG) / (2 * MAX_DEG),
        tags: [['Wheel', true], ['Pinion', true], ['Rack', true], ['Tie rods', true]],
      };
    };
    return { group: g, update };
  },
};
