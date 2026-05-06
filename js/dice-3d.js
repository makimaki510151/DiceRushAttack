import * as THREE from "three";

/**
 * BoxGeometry の面順 (+x,-x,+y,-y,+z,-z) に faces[0..5] を対応させ、
 * カメラが +Z から見るとき「前面 -Z 面」に出目が来るよう回転を組む。
 * Three.js Box: 右+左- 上+下- 前+後- → 前面は通常 +Z 面… 要確認
 * 実際は material index: right, left, top, bottom, front, back
 * front = +z in default box mapping... I'll use trial: rotate mesh so face index for desired value faces camera.
 */

/**
 * @param {import('./data/dice.js').DiceDef} def
 * @param {number} rolledValue 表示する面の値（faces のいずれか）
 */
function quaternionForValueShowingOnFront(def, rolledValue) {
  const idx = def.faces.indexOf(rolledValue);
  const faceIndex = idx >= 0 ? idx : 0;
  // 面インデックス → カメラ(+Z)方向を向けるための回転（経験則で調整）
  const e = new THREE.Euler(0, 0, 0);
  switch (faceIndex) {
    case 0: // +X → front
      e.set(0, Math.PI / 2, 0);
      break;
    case 1: // -X
      e.set(0, -Math.PI / 2, 0);
      break;
    case 2: // +Y → top; bring to front
      e.set(-Math.PI / 2, 0, 0);
      break;
    case 3: // -Y
      e.set(Math.PI / 2, 0, 0);
      break;
    case 4: // +Z (front in three default material order is index 4)
      e.set(0, 0, 0);
      break;
    case 5: // -Z (back)
      e.set(0, Math.PI, 0);
      break;
    default:
      break;
  }
  return new THREE.Quaternion().setFromEuler(e);
}

/**
 * @param {number} value
 * @param {string} colorHex
 */
function makeFaceTexture(value, colorHex) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d");
  if (!g) return new THREE.CanvasTexture(c);
  g.fillStyle = colorHex;
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = "rgba(0,0,0,0.35)";
  g.lineWidth = 8;
  g.strokeRect(8, 8, 112, 112);
  g.fillStyle = "#1a1a1a";
  g.font = "bold 72px sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(String(value), 64, 70);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * @param {import('./data/dice.js').DiceDef} def
 */
function buildDieMesh(def) {
  const mats = def.faces.map((v, i) => {
    const tex = makeFaceTexture(v, i % 2 === 0 ? "#e8dfd2" : "#d8cfc2");
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.45,
      metalness: 0.05,
    });
  });
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mesh = new THREE.Mesh(geo, mats);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export class DiceStage3D {
  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
    });
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0e14);
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
    this.camera.position.set(0, 3.2, 8);
    this.camera.lookAt(0, 0, 0);

    const amb = new THREE.AmbientLight(0xffffff, 0.55);
    this.scene.add(amb);
    const dir = new THREE.DirectionalLight(0xfff2dd, 1.1);
    dir.position.set(4, 10, 6);
    this.scene.add(dir);

    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 24),
      new THREE.MeshStandardMaterial({ color: 0x151a22, roughness: 0.9 })
    );
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = -1.2;
    plane.receiveShadow = true;
    this.scene.add(plane);

    /** @type {THREE.Mesh[]} */
    this.diceMeshes = [];
    this._running = false;
  }

  resize() {
    const parent = this.canvas.parentElement;
    const w =
      parent?.clientWidth ||
      this.canvas.clientWidth ||
      window.innerWidth;
    const h =
      parent?.clientHeight ||
      this.canvas.clientHeight ||
      window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /**
   * @param {import('./data/dice.js').DiceDef[]} defs
   * @param {number[]} initialRolls
   * @param {() => void} onDone
   */
  roll(defs, initialRolls, onDone) {
    this.resize();
    for (const m of this.diceMeshes) this.scene.remove(m);
    this.diceMeshes = [];

    const n = defs.length;
    const spacing = 1.35;
    const startX = (-(n - 1) * spacing) / 2;

    for (let i = 0; i < n; i++) {
      const mesh = buildDieMesh(defs[i]);
      const x = startX + i * spacing;
      mesh.position.set(x, 2.8 + i * 0.15, 0);
      mesh.quaternion.random();
      this.scene.add(mesh);
      this.diceMeshes.push(mesh);
    }

    const targets = initialRolls.map((v, i) =>
      quaternionForValueShowingOnFront(defs[i], v)
    );

    const start = performance.now();
    const duration = 2200;
    this._running = true;

    const tick = (now) => {
      if (!this._running) return;
      const t = Math.min(1, (now - start) / duration);
      const ease = 1 - (1 - t) ** 3;
      for (let i = 0; i < this.diceMeshes.length; i++) {
        const mesh = this.diceMeshes[i];
        const landY = -0.35;
        mesh.position.y = THREE.MathUtils.lerp(2.8 + i * 0.15, landY, ease);
        mesh.position.x = THREE.MathUtils.lerp(startX + i * spacing, startX + i * spacing, 1);
        const spin = (1 - ease) * 12;
        const qSpin = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(now * 0.002 + i, now * 0.003 + i * 0.5, now * 0.0017)
        );
        const qEnd = targets[i];
        mesh.quaternion.copy(qSpin).slerp(qEnd, ease);
      }
      this.renderer.render(this.scene, this.camera);
      if (t < 1) {
        requestAnimationFrame(tick);
      } else {
        for (let i = 0; i < this.diceMeshes.length; i++) {
          this.diceMeshes[i].quaternion.copy(targets[i]);
          this.diceMeshes[i].position.y = -0.35;
        }
        this.renderer.render(this.scene, this.camera);
        this._running = false;
        onDone();
      }
    };
    requestAnimationFrame(tick);
  }

  dispose() {
    this._running = false;
    this.renderer.dispose();
  }
}
