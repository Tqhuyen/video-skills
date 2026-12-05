import * as THREE from 'three';
import { mat, part, mesh, shaftZ, gearGeometry } from '../kit.js';

const M = 0.12;      // gear module
const N1 = 16;       // driver teeth
const W1 = 2;        // driver speed at 1x, rad/s

const rp = n => (M * n) / 2;

export default {
  id: 'gear-train',
  title: 'Gear ratio',
  chapter: 'Transmission',
  intro: 'Two meshing spur gears trade speed for torque. Change the number of teeth on the driven gear.',
  camera: { pos: [0, 1.5, 9.5], target: [0, 0, 0] },
  params: [{ key: 'n2', label: 'Driven gear teeth', min: 8, max: 40, step: 1, value: 28, fmt: v => `${v} teeth` }],
  toggles: [{ key: 'pitch', label: 'Pitch circles', value: false }],
  period: (Math.PI * 2) / W1,

  build(stage, st) {
    const g = new THREE.Group();
    let live = null;

    const rebuild = () => {
      if (live) {
        g.remove(live.group);
        live.group.traverse(o => { if (o.isCSS2DObject) o.element.remove(); o.geometry?.dispose(); });
      }
      const N2 = st.params.n2;
      const r1 = rp(N1), r2 = rp(N2), cd = r1 + r2;
      const grp = new THREE.Group();
      grp.position.x = -cd / 2 - (r1 - r2) / 2 * 0; // keep both gears centred in view

      const gear1 = part(mesh(gearGeometry(N1, M, 0.45), mat.accent()), 'Driver gear', `${N1} teeth. Turned by the engine side. The smaller gear spins faster.`, [0, r1 + 0.35, 0.3]);
      const gear2 = part(mesh(gearGeometry(N2, M, 0.45), mat.blue(), cd, 0, 0), 'Driven gear', `${N2} teeth. Turns slower but with more torque if it is the bigger gear.`, [cd, r2 + 0.35, 0.3]);
      const s1 = part(shaftZ(0.13, 1.4, mat.dark()), 'Input shaft', 'Carries power into the gear pair.');
      const s2 = part(shaftZ(0.13, 1.4, mat.dark(), cd, 0, 0), 'Output shaft', 'Carries power out of the gear pair.');
      const plate = mesh(new THREE.BoxGeometry(cd + Math.max(r1, r2) + r1 + 0.8, Math.max(r1, r2) * 2 + 0.8, 0.12), mat.glass(), cd / 2 + (r1 - r2) / 2 * 0 + (r1 - r2) / 2 * 0, 0, -0.4);
      plate.position.x = cd / 2 + (r2 - r1) / 2 * 0;
      const ring1 = mesh(new THREE.TorusGeometry(r1, 0.012, 8, 96), new THREE.MeshBasicMaterial({ color: 0xffa860 }));
      const ring2 = mesh(new THREE.TorusGeometry(r2, 0.012, 8, 96), new THREE.MeshBasicMaterial({ color: 0x8fb8ff }), cd, 0, 0);
      ring1.position.z = ring2.position.z = 0.26;
      ring1.name = ring2.name = 'pitch';
      grp.add(gear1, gear2, s1, s2, plate, ring1, ring2);
      grp.position.x = -cd / 2;
      g.add(grp);
      live = { group: grp, gear1, gear2, ring1, ring2, N2 };
    };
    rebuild();

    const update = (t) => {
      if (live.N2 !== st.params.n2) rebuild();
      const { gear1, gear2, ring1, ring2, N2 } = live;
      const th = W1 * t;
      const p2 = (Math.PI * 2) / N2;
      gear1.rotation.z = th;
      // A tooth of gear 1 points at gear 2 at th = 0, so gear 2 must show a gap at angle PI.
      gear2.rotation.z = Math.PI - p2 / 2 - (th * N1) / N2;
      ring1.visible = ring2.visible = !!st.toggles.pitch;
      const ratio = N2 / N1;
      return {
        title: `Ratio ${ratio.toFixed(2)} : 1`,
        text: `Output turns at ${(100 / ratio).toFixed(0)}% of input speed and delivers ${ratio.toFixed(2)}x the torque (minus friction). ` +
          (ratio > 1 ? 'Speed reduction: used in first gear.' : ratio < 1 ? 'Speed increase: used in overdrive.' : 'One to one: same speed and torque.'),
        meter: ((th % (Math.PI * 2)) / (Math.PI * 2)),
        tags: [[`${N1} teeth in`, true], [`${N2} teeth out`, true]],
      };
    };
    return { group: g, update };
  },
};
