import * as THREE from 'three';
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';

/** Shared look: brushed steel, one orange accent, blue glass. */
export const mat = {
  steel: () => new THREE.MeshStandardMaterial({ color: 0xaab4c2, metalness: 0.9, roughness: 0.32 }),
  dark: () => new THREE.MeshStandardMaterial({ color: 0x4a5566, metalness: 0.85, roughness: 0.45 }),
  accent: () => new THREE.MeshStandardMaterial({ color: 0xff7a1a, metalness: 0.5, roughness: 0.38 }),
  brass: () => new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.9, roughness: 0.3 }),
  blue: () => new THREE.MeshStandardMaterial({ color: 0x3f7bff, metalness: 0.55, roughness: 0.35 }),
  rubber: () => new THREE.MeshStandardMaterial({ color: 0x1d2128, metalness: 0.1, roughness: 0.85 }),
  glass: () =>
    new THREE.MeshPhysicalMaterial({
      color: 0x6f94c8, metalness: 0, roughness: 0.2, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false,
    }),
  shell: () => new THREE.MeshStandardMaterial({ color: 0x7c889a, metalness: 0.7, roughness: 0.5, side: THREE.DoubleSide }),
};

/**
 * Register a mesh as an inspectable part. The material is cloned so highlighting one
 * part does not light up others that share a look. Optional label floats beside it.
 */
export function part(mesh, name, desc, labelAt) {
  mesh.material = mesh.material.clone();
  mesh.userData.part = { name, desc };
  if (labelAt) {
    const div = document.createElement('div');
    div.className = 'tag';
    div.textContent = name;
    const tag = new CSS2DObject(div);
    tag.position.set(...labelAt);
    mesh.add(tag);
  }
  return mesh;
}

/** Make a part take part in the cutaway. Call after part() because cloning copies the plane array. */
export function cut(mesh, stage) {
  mesh.material.clippingPlanes = stage.clipPlanes;
  mesh.material.side = THREE.DoubleSide;
  return mesh;
}

export function mesh(geo, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  return o;
}

/** Cylinder along z (shafts, pins, axles). */
export function shaftZ(r, len, m, x = 0, y = 0, z = 0) {
  const o = mesh(new THREE.CylinderGeometry(r, r, len, 32), m, x, y, z);
  o.rotation.x = Math.PI / 2;
  return o;
}

/** Orient a unit-y cylinder so it joins point a to point b. */
export function link(o, a, b) {
  const d = new THREE.Vector3().subVectors(b, a);
  o.position.copy(a).addScaledVector(d, 0.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  o.scale.set(1, d.length(), 1);
}

/**
 * Spur gear outline: trapezoid teeth, tooth 0 centred on +x, holes for bore and lightening.
 * Module m, N teeth, pitch radius = m N / 2.
 */
export function gearGeometry(N, m, thick, boreR = 0.13) {
  const rp = (m * N) / 2, ro = rp + m, rr = rp - 1.25 * m, p = (Math.PI * 2) / N;
  const s = new THREE.Shape();
  const pt = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
  for (let k = 0; k < N; k++) {
    const a = k * p;
    const pts = [pt(rr, a - 0.27 * p), pt(ro, a - 0.13 * p), pt(ro, a + 0.13 * p), pt(rr, a + 0.27 * p)];
    pts.forEach((q, i) => (k === 0 && i === 0 ? s.moveTo(...q) : s.lineTo(...q)));
  }
  s.closePath();
  const hole = (x, y, r) => {
    const h = new THREE.Path();
    h.absarc(x, y, r, 0, Math.PI * 2, true);
    s.holes.push(h);
  };
  hole(0, 0, boreR);
  if (rp > 1.1) {
    const n = 6, rad = rp * 0.55, size = rp * 0.17;
    for (let i = 0; i < n; i++) hole(rad * Math.cos((i / n) * Math.PI * 2), rad * Math.sin((i / n) * Math.PI * 2), size);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 6 });
  g.translate(0, 0, -thick / 2);
  return g;
}

/** Wrap an angle to (-PI, PI]. */
export const wrap = a => {
  a = (a + Math.PI) % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return a - Math.PI;
};

export const lerpColor = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), THREE.MathUtils.clamp(t, 0, 1));
export const smooth = (a, b, x) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/**
 * A wire drawn as n straight segments in one InstancedMesh, cheap enough to reshape every frame.
 * Call set(i, a, b) for each segment, then commit().
 */
export function wire(n, radius, material) {
  const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(radius, radius, 1, 8), material, n);
  m.frustumCulled = false;
  const d = new THREE.Vector3(), mid = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  const M = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0);
  m.set = (i, a, b) => {
    d.subVectors(b, a);
    const len = d.length();
    mid.copy(a).addScaledVector(d, 0.5);
    q.setFromUnitVectors(up, d.multiplyScalar(1 / len));
    M.compose(mid, q, s.set(1, len, 1));
    m.setMatrixAt(i, M);
  };
  m.commit = () => {
    m.instanceMatrix.needsUpdate = true;
    m.boundingSphere = null; // picking recomputes it
  };
  return m;
}

/** Mark a mesh as an inspectable part without cloning its material (for parts that share one animated material). */
export function tag(mesh, name, desc) {
  mesh.userData.part = { name, desc };
  return mesh;
}

/** Blend two [x,y,z,tx,ty,tz] camera poses. */
export const mixCam = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

let dot;
/** Soft round sprite for THREE.Points, so particles are discs instead of squares. */
export function dotTexture() {
  if (dot) return dot;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d'), grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.6, 'rgba(255,255,255,1)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return (dot = new THREE.CanvasTexture(c));
}
