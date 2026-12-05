import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';

/**
 * Stage: renderer, camera, orbit controls, lighting, cutaway clipping plane,
 * labels and part picking. Devices only add a THREE.Group to it.
 */
export class Stage {
  constructor(host) {
    this.host = host;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.localClippingEnabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    host.appendChild(this.renderer.domElement);

    this.labelRenderer = new CSS2DRenderer();
    Object.assign(this.labelRenderer.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
    host.appendChild(this.labelRenderer.domElement);

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 3;
    this.controls.maxDistance = 30;

    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(5, 8, 6);
    const rim = new THREE.DirectionalLight(0x7fb2ff, 1.1);
    rim.position.set(-6, 3, -5);
    this.scene.add(key, rim, new THREE.HemisphereLight(0xbcd4ff, 0x1a2230, 0.5));

    // Everything in front of z = 0 is removed while the cutaway is on.
    this.clipPlanes = [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0)];

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.raycaster = new THREE.Raycaster();
    this.selected = null;
    this.onPick = () => {};
    this._bindPick();

    new ResizeObserver(() => this.resize()).observe(host);
    this.resize();
  }

  resize() {
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.labelRenderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setCutaway(on) {
    this.clipPlanes[0].constant = on ? 0 : 1e4;
  }

  setLabels(on) {
    this.labelRenderer.domElement.style.display = on ? '' : 'none';
  }

  frame(pos, target) {
    this.camera.position.set(...pos);
    this.controls.target.set(...target);
    this.controls.update();
  }

  load(group) {
    this.select(null);
    this.unload();
    this.current = group;
    this.root.add(group);
  }

  unload() {
    if (!this.current) return;
    this.root.remove(this.current);
    this.current.traverse(o => {
      if (o.isCSS2DObject) o.element.remove();
      o.geometry?.dispose();
      if (o.material) [].concat(o.material).forEach(m => m.dispose());
    });
    this.current = null;
  }

  select(mesh) {
    if (this.selected?.material?.emissive) this.selected.material.emissive.setHex(this.selected.userData.baseEmissive ?? 0x000000);
    this.selected = mesh;
    if (mesh?.material?.emissive) {
      mesh.userData.baseEmissive = mesh.material.emissive.getHex();
      mesh.material.emissive.setHex(0x2a6cff);
    }
    this.onPick(mesh?.userData.part ?? null);
  }

  _bindPick() {
    const el = this.renderer.domElement;
    let down = null;
    el.addEventListener('pointerdown', e => (down = [e.clientX, e.clientY]));
    el.addEventListener('pointerup', e => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
      const r = el.getBoundingClientRect();
      const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      this.raycaster.setFromCamera(ndc, this.camera);
      const hits = this.raycaster
        .intersectObjects(this.root.children, true)
        .filter(h => h.object.userData.part && h.object.visible && !this._clipped(h.point));
      this.select(hits[0]?.object ?? null);
    });
  }

  _clipped(p) {
    return this.clipPlanes[0].distanceToPoint(p) < 0;
  }

  render(update) {
    let last = performance.now();
    const loop = now => {
      const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
      last = now;
      update(dt);
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      this.labelRenderer.render(this.scene, this.camera);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}
