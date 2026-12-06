import * as THREE from 'three';
import { mat, mesh, link, smooth, wire, tag, mixCam } from '../kit.js';

// Layout (model units). The track runs along x, masts stand behind it at z = POLE_Z.
const S = 5;              // span between masts
const HALF = 12;          // masts at i = -HALF .. HALF
const SEG = 12;           // wire segments per span
const DROP = 5;           // hangers per span
const WRAP = 4 * S;       // the train loops every 4 spans, so stagger parity and weight masts line up
const HC = 3.9;           // contact wire height at the supports
const HM = 4.9;           // top (messenger) wire height at the supports
const ROOF = 2.9;
const POLE_Z = -1.7;
const SPEED = 2.5;        // train units per second
const STAGGER = 0.32;     // sideways offset at each mast (exaggerated; real lines use about 0.2 m)
const ARM = 0.78;         // pantograph arm length
const STAGE_T = 6;

const STAGES = [
  ['Sagging wire', 'One wire hung between masts sags in the middle. At speed the collector bounces off the dips, loses contact and sparks.'],
  ['Two wires', 'A second wire above carries the weight. Hangers of different lengths hold the lower wire level, so the collector slides smoothly.'],
  ['Insulators', 'The wire is at about 25,000 volts and the masts are steel. Insulators keep the current out of the masts.'],
  ['Tension weights', 'Copper grows in summer and shrinks in winter. Weights on a pulley rise and fall so the pull on the wire stays the same.'],
  ['Zig-zag', 'Each mast pulls the wire a little left, the next a little right. The wire sweeps across the carbon strip, so it wears evenly.'],
];

const sgn = i => (((i % 2) + 2) % 2 === 0 ? 1 : -1);
const bow = u => 4 * u * (1 - u);
const hanger = u => HM - HC - 0.75 * bow(u);
const COLD = new THREE.Color(0x4aa3ff);

export default {
  id: 'overhead-line',
  title: 'Railway overhead line',
  chapter: 'Railway',
  intro: 'Why the wire above an electric train hangs from a second wire, carries weights and runs in a zig-zag.',
  camera: { pos: [9, 5, 11], target: [0, 3.2, 0] },
  params: [],
  toggles: [{ key: 'tour', label: 'Guided camera', value: true }],
  period: STAGES.length * STAGE_T,

  build() {
    const g = new THREE.Group();
    const LEN = 2 * HALF * S + 20;
    const flat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, metalness: 0, ...extra });

    // --- ground and track --------------------------------------------------
    g.add(mesh(new THREE.BoxGeometry(LEN, 0.1, 44), flat(0x1f3b2a), 0, -0.05, 0));
    g.add(mesh(new THREE.BoxGeometry(LEN, 0.14, 2.9), flat(0x4b5058), 0, 0.07, 0));
    for (const z of [-0.72, 0.72]) {
      g.add(tag(mesh(new THREE.BoxGeometry(LEN, 0.1, 0.07), mat.steel(), 0, 0.24, z), 'Rail', 'Carries the train and also returns the current to the substation.'));
    }
    const sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 0.08, 2.3), flat(0x2c2f35), Math.floor(LEN / 0.6));
    const M4 = new THREE.Matrix4();
    for (let i = 0; i < sleepers.count; i++) sleepers.setMatrixAt(i, M4.makeTranslation(-LEN / 2 + i * 0.6, 0.17, 0));
    sleepers.frustumCulled = false;
    g.add(sleepers);

    // --- wires -------------------------------------------------------------
    const copper = new THREE.MeshStandardMaterial({ color: 0xe08a3c, metalness: 0.85, roughness: 0.35 });
    const contact = tag(wire(2 * HALF * SEG, 0.035, copper), 'Contact wire', 'The copper wire the train touches. It must stay level and tight.');
    const messenger = tag(wire(2 * HALF * SEG, 0.03, mat.steel()), 'Messenger wire', 'The upper wire. It carries the weight and is free to sag.');
    const hangers = tag(wire(2 * HALF * DROP, 0.014, mat.steel()), 'Hangers', 'Vertical wires of different lengths: long near the masts, short in the middle of the span.');
    g.add(contact, messenger, hangers);

    // --- masts -------------------------------------------------------------
    const mastMat = mat.dark(), armMat = mat.steel(), insMat = new THREE.MeshStandardMaterial({ color: 0x7fe0c8, metalness: 0.1, roughness: 0.18 });
    const insGeo = new THREE.LatheGeometry(
      [[0.05, -0.2], [0.14, -0.17], [0.06, -0.12], [0.14, -0.07], [0.06, -0.02], [0.14, 0.03], [0.06, 0.08], [0.14, 0.13], [0.05, 0.2]].map(p => new THREE.Vector2(...p)), 20);
    const armGeo = new THREE.CylinderGeometry(0.04, 0.04, 1, 10);
    const weightGeo = new THREE.LatheGeometry(
      [new THREE.Vector2(0, -0.45)].concat(
        Array.from({ length: 13 }, (_, k) => new THREE.Vector2(k % 2 ? 0.17 : 0.21, -0.45 + (k * 0.9) / 12)), [new THREE.Vector2(0, 0.45)]), 20);
    const concrete = flat(0x9aa0a8), cableMat = mat.dark(), mercury = new THREE.MeshBasicMaterial({ color: 0xff5533, toneMapped: false });
    const masts = [];
    for (let i = -HALF; i <= HALF; i++) {
      const x = i * S, m = { i, x };
      g.add(tag(mesh(new THREE.BoxGeometry(0.22, 5.8, 0.22), mastMat, x, 2.9, POLE_Z), 'Steel mast', 'Holds the wires up. Steel conducts electricity, so the wires must be insulated from it.'));
      m.reg = tag(mesh(armGeo, armMat), 'Registration arm', 'Holds the contact wire at the right height and pushes it sideways for the zig-zag.');
      m.top = tag(mesh(armGeo, armMat), 'Cantilever', 'Carries the messenger wire.');
      m.insReg = tag(mesh(insGeo, insMat), 'Insulator', 'Glass or ceramic discs that block the current. The ribs make the path along the surface longer.');
      m.insTop = tag(mesh(insGeo, insMat), 'Insulator', 'Glass or ceramic discs that block the current. The ribs make the path along the surface longer.');
      g.add(m.reg, m.top, m.insReg, m.insTop);
      if (((i % 4) + 4) % 4 === 0) {
        const wx = x + 0.5;
        m.pulley = tag(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.07, 24), armMat, wx, 4.35, POLE_Z), 'Pulley', 'Lets the weights pull on the wire while it grows and shrinks.');
        m.pulley.rotation.x = Math.PI / 2;
        m.bracket = mesh(new THREE.BoxGeometry(0.5, 0.06, 0.06), mastMat, x + 0.25, 4.35, POLE_Z);
        m.cable = mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 6), cableMat);
        m.weight = tag(mesh(weightGeo, concrete, wx, 1.7, POLE_Z), 'Tension weights', 'A stack of weights. Gravity gives the same pull in every season.');
        m.glass = mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.7, 14), mat.glass(), x - 0.6, 1.95, POLE_Z - 0.1);
        m.column = mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 10), mercury);
        m.bulb = mesh(new THREE.SphereGeometry(0.12, 16, 12), mercury, x - 0.6, 1.05, POLE_Z);
        g.add(m.pulley, m.bracket, m.cable, m.weight, m.glass, m.column, m.bulb);
      }
      masts.push(m);
    }

    // --- train and pantograph ---------------------------------------------
    const train = new THREE.Group();
    const yellow = new THREE.MeshStandardMaterial({ color: 0xf2c230, metalness: 0.25, roughness: 0.5 });
    train.add(tag(mesh(new THREE.BoxGeometry(9, 2.35, 1.9), yellow, -1.5, 0.55 + 2.35 / 2, 0), 'Train', 'An electric train has no fuel on board. Its motors run on current taken from the wire.'));
    train.add(mesh(new THREE.BoxGeometry(9.02, 0.55, 1.92), flat(0x16202e, { roughness: 0.3 }), -1.5, 2.15, 0));
    for (const x of [-4.6, 1.6]) train.add(mesh(new THREE.BoxGeometry(1.8, 0.4, 1.6), mat.rubber(), x, 0.42, 0));
    train.add(mesh(new THREE.BoxGeometry(1.1, 0.08, 0.95), mat.dark(), -0.25, ROOF + 0.04, 0));
    const armM = mat.blue();
    const arms = [0, 1, 2, 3].map(() => tag(mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 10), armM), 'Pantograph', 'A sprung folding arm on the roof. It pushes the collector up against the wire.'));
    const head = new THREE.Group();
    head.add(mesh(new THREE.BoxGeometry(0.14, 0.05, 1.5), mat.dark()));
    head.add(tag(mesh(new THREE.BoxGeometry(0.11, 0.035, 1.3), flat(0x14161a, { roughness: 0.6 }), 0, 0.0425, 0), 'Carbon strip', 'The part that rubs on the wire. Carbon is softer than copper, so the cheap strip wears instead of the wire.'));
    const wearMat = new THREE.MeshBasicMaterial({ color: 0xff3b1f, transparent: true });
    const wear = mesh(new THREE.BoxGeometry(0.115, 0.012, 1), wearMat, 0, 0.065, 0);
    const dot = mesh(new THREE.BoxGeometry(0.13, 0.03, 0.07), new THREE.MeshBasicMaterial({ color: 0xfff0b0 }), 0, 0.075, 0);
    head.add(wear, dot);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true });
    const spark = mesh(new THREE.SphereGeometry(1, 12, 10), sparkMat);
    const flash = new THREE.PointLight(0xffc070, 0, 5);
    train.add(...arms, head, spark, flash);
    g.add(train);

    // --- camera path -------------------------------------------------------
    const cams = [
      x => [x + 8, 4.7, 7.5, x - 0.5, 3.75, 0],
      x => [x + 8.5, 5.3, 8.5, x - 0.8, 3.9, 0],
      // the close-ups use the mast at x = -WRAP: it carries weights and the train never reaches it
      () => [2.5 - WRAP, 5.0, 2.7, -WRAP, 4.4, -1.0],
      () => [4.6 - WRAP, 3.0, 4.8, 0.1 - WRAP, 2.8, -1.6],
      x => [x - 3.4, 8.0, 0, x + 0.2, 3.9, 0],   // from above and behind, collector in the middle of the frame
    ];

    const a = new THREE.Vector3(), b = new THREE.Vector3(), knee = new THREE.Vector3();
    const update = tRaw => {
      const T = STAGES.length * STAGE_T;
      const t = ((tRaw % T) + T) % T;
      const si = Math.min(STAGES.length - 1, Math.floor(t / STAGE_T));

      const two = smooth(6, 7.5, t);            // 0 = one wire, 1 = messenger + hangers
      const ins = smooth(14.2, 15.4, t);        // insulators grown in
      const wts = smooth(20.5, 21.5, t);        // tension weights fitted
      const zig = smooth(25.6, 27, t);          // stagger applied
      const season = smooth(18, 18.4, t) * (1 - smooth(23.6, 24, t));
      const temp = season * Math.sin(((t - 18) * Math.PI * 2) / 3);   // +1 summer, -1 winter
      const slack = 0.3 * Math.max(0, temp) * (1 - wts);
      const sagC = 0.55 * (1 - two) + slack;
      const yC = u => HC - sagC * bow(u);
      const zC = (sp, u) => STAGGER * zig * sgn(sp) * (1 - 2 * u);

      // wires
      messenger.visible = hangers.visible = two > 0.02;
      let k = 0, h = 0;
      for (let sp = -HALF; sp < HALF; sp++) {
        for (let j = 0; j < SEG; j++, k++) {
          const u0 = j / SEG, u1 = (j + 1) / SEG;
          a.set((sp + u0) * S, yC(u0), zC(sp, u0));
          b.set((sp + u1) * S, yC(u1), zC(sp, u1));
          contact.set(k, a, b);
          if (messenger.visible) {
            a.y += two * hanger(u0);
            b.y += two * hanger(u1);
            messenger.set(k, a, b);
          }
        }
        if (hangers.visible) for (let d = 1; d <= DROP; d++, h++) {
          const u = d / (DROP + 1);
          a.set((sp + u) * S, yC(u), zC(sp, u));
          b.copy(a).setY(a.y + two * hanger(u));
          hangers.set(h, a, b);
        }
      }
      contact.commit(); messenger.commit(); hangers.commit();
      copper.emissive.setRGB(1, 0.1, 0.05).multiplyScalar(Math.max(0, -temp) * (1 - wts) * 0.9);

      // masts: arms follow the wire, insulators grow in, a leak glows until they do
      const leak = smooth(12.3, 12.7, t) * (1 - smooth(14.0, 14.5, t)) * (0.55 + 0.45 * Math.sin(t * 83));
      mastMat.emissive.setRGB(0.25, 0.55, 1).multiplyScalar(leak * 1.6);
      armMat.emissive.copy(mastMat.emissive);
      for (const m of masts) {
        const z = STAGGER * zig * sgn(m.i);
        a.set(m.x, HC + 0.3, POLE_Z + 0.11); b.set(m.x, HC + 0.03, z);
        link(m.reg, a, b);
        m.insReg.position.lerpVectors(a, b, 0.24);
        m.insReg.quaternion.copy(m.reg.quaternion);
        m.top.visible = two > 0.02;
        a.set(m.x, HM + 0.15, POLE_Z + 0.11); b.set(m.x, HC + two * (HM - HC) + 0.03, z);
        link(m.top, a, b);
        m.insTop.position.lerpVectors(a, b, 0.24);
        m.insTop.quaternion.copy(m.top.quaternion);
        m.insReg.visible = ins > 0.01;
        m.insTop.visible = ins > 0.01 && m.top.visible;
        m.insReg.scale.setScalar(Math.max(ins, 0.001));
        m.insTop.scale.setScalar(Math.max(ins, 0.001));
        if (m.weight) {
          const yw = 1.7 - 0.5 * temp;
          for (const o of [m.pulley, m.bracket, m.cable, m.weight]) o.visible = wts > 0.02;
          m.weight.position.y = yw;
          m.weight.scale.setScalar(Math.max(wts, 0.001));
          m.pulley.rotation.y = temp * 2.2;
          a.set(m.x + 0.5, 4.35, POLE_Z); b.set(m.x + 0.5, yw + 0.45, POLE_Z);
          link(m.cable, a, b);
          for (const o of [m.glass, m.column, m.bulb]) o.visible = season > 0.02;
          const lvl = 0.25 + 1.2 * (temp + 1) / 2;
          m.column.scale.y = lvl;
          m.column.position.set(m.x - 0.6, 1.1 + lvl / 2, POLE_Z);
        }
      }
      mercury.color.setRGB(1, 0.33, 0.2).lerp(COLD, (1 - temp) / 2);

      // train and pantograph
      const xt = (((t * SPEED) % WRAP) + WRAP) % WRAP - WRAP / 2;
      train.position.x = xt;
      const sp = Math.floor(xt / S), u = xt / S - sp;
      const gap = (1 - two) * 0.2 * Math.max(0, Math.sin(t * 7)) ** 2;
      const zc = zC(sp, u), yWire = yC(u) - 0.035;
      const yh = yWire - 0.06 - gap;
      head.position.set(0, yh, 0);
      dot.position.z = zc;
      dot.visible = wear.visible = t >= 24;
      wear.scale.z = 0.09 + 2 * STAGGER * zig;
      wearMat.opacity = 0.95 - 0.6 * zig;
      const A = [-0.55, ROOF + 0.1], H = [0, yh - 0.03];
      const dx = H[0] - A[0], dy = H[1] - A[1], d = Math.min(Math.hypot(dx, dy), 2 * ARM - 0.01);
      const lift = Math.sqrt(ARM * ARM - (d / 2) ** 2);
      knee.set(A[0] + dx / 2 - (dy / d) * lift, A[1] + dy / 2 + (dx / d) * lift, 0);
      [-0.3, 0.3].forEach((z, n) => {
        link(arms[n * 2], a.set(A[0], A[1], z), b.set(knee.x, knee.y, z));
        link(arms[n * 2 + 1], a.set(knee.x, knee.y, z), b.set(H[0], H[1], z));
      });
      const hit = (1 - two) * smooth(0.01, 0.05, gap) * (0.65 + 0.35 * Math.sin(t * 91.7));
      spark.position.set(0, yWire - gap / 2, zc);
      spark.scale.setScalar(0.05 + 0.2 * hit);
      sparkMat.opacity = Math.min(1, hit * 1.6);
      flash.position.copy(spark.position);
      flash.intensity = hit * 10;

      const cam = si === 0 ? cams[0](xt) : mixCam(cams[si - 1](xt), cams[si](xt), smooth(si * STAGE_T, si * STAGE_T + 1.2, t));
      return {
        title: `${si + 1}/${STAGES.length}  ${STAGES[si][0]}`,
        text: STAGES[si][1],
        tags: STAGES.map((s, i) => [s[0], i === si]),
        cam,
      };
    };
    return { group: g, update };
  },
};
