import * as THREE from "three";

/**
 * Three.js BoxGeometry の材質順: +X, -X, +Y, -Y, +Z, -Z
 * 各面の外向き法線（ローカル）をこの順で並べる。
 */
const BOX_FACE_NORMALS = [
  new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(-1, 0, 0),
  new THREE.Vector3(0, 1, 0),
  new THREE.Vector3(0, -1, 0),
  new THREE.Vector3(0, 0, 1),
  new THREE.Vector3(0, 0, -1),
];

/**
 * 面 faceIndex の外向き法線がカメラ方向を向くようクォータニオンを求める
 * @param {number} faceIndex 0..5
 * @param {THREE.Vector3} meshWorldPos
 * @param {THREE.Vector3} cameraPos
 */
function quaternionFaceTowardCamera(faceIndex, meshWorldPos, cameraPos) {
  const n = BOX_FACE_NORMALS[Math.min(5, Math.max(0, faceIndex))];
  const toCam = new THREE.Vector3()
    .subVectors(cameraPos, meshWorldPos)
    .normalize();
  if (toCam.lengthSq() < 1e-6) {
    return new THREE.Quaternion();
  }
  return new THREE.Quaternion().setFromUnitVectors(n, toCam);
}

/**
 * @param {import('./data/dice.js').DiceDef} def
 * @param {number} rolledValue
 * @param {THREE.Vector3} meshWorldPos
 * @param {THREE.Vector3} cameraPos
 */
function quaternionForRolledValue(def, rolledValue, meshWorldPos, cameraPos) {
  let idx = def.faces.indexOf(rolledValue);
  if (idx < 0) idx = 0;
  return quaternionFaceTowardCamera(idx, meshWorldPos, cameraPos);
}

/**
 * @param {number} value
 * @param {string} colorHex
 */
function makeFaceTexture(value, colorHex) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d");
  if (!g) return new THREE.CanvasTexture(c);
  g.fillStyle = colorHex;
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "rgba(0,0,0,0.45)";
  g.lineWidth = 14;
  g.strokeRect(12, 12, 232, 232);
  g.lineJoin = "round";
  g.font = "bold 150px system-ui,Segoe UI,sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  const t = String(value);
  g.strokeStyle = "rgba(255,255,255,0.55)";
  g.lineWidth = 10;
  g.strokeText(t, 128, 138);
  g.fillStyle = "#101010";
  g.fillText(t, 128, 138);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * @param {number} value
 */
function makeResultLabelSprite(value) {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 160;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.Sprite();
  ctx.fillStyle = "rgba(8, 10, 16, 0.88)";
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(8, 8, 304, 144, 20);
  } else {
    ctx.rect(8, 8, 304, 144);
  }
  ctx.fill();
  ctx.strokeStyle = "rgba(232, 184, 74, 0.85)";
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.font = "bold 96px system-ui,Segoe UI,sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const t = String(value);
  ctx.strokeStyle = "rgba(0,0,0,0.65)";
  ctx.lineWidth = 10;
  ctx.strokeText(t, 160, 88);
  ctx.fillStyle = "#fff8e8";
  ctx.fillText(t, 160, 88);
  ctx.font = "600 22px system-ui,Segoe UI,sans-serif";
  ctx.fillStyle = "rgba(200, 210, 230, 0.9)";
  ctx.fillText("出目", 160, 132);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.35, 0.68, 1);
  sprite.renderOrder = 999;
  return sprite;
}

/**
 * @param {import('./data/dice.js').DiceDef} def
 */
function buildDieMesh(def) {
  const mats = def.faces.map((v, i) => {
    const tex = makeFaceTexture(v, i % 2 === 0 ? "#f0e8dc" : "#e2d8cc");
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.42,
      metalness: 0.06,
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
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 100);
    this.camera.position.set(0, 2.85, 7.2);
    this.camera.lookAt(0, -0.15, 0);

    const amb = new THREE.AmbientLight(0xffffff, 0.58);
    this.scene.add(amb);
    const dir = new THREE.DirectionalLight(0xfff2dd, 1.15);
    dir.position.set(4, 10, 7);
    this.scene.add(dir);
    const fill = new THREE.DirectionalLight(0xaaccff, 0.35);
    fill.position.set(-6, 4, 4);
    this.scene.add(fill);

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
    /** @type {THREE.Sprite[]} */
    this._faceLabels = [];
    this._running = false;
  }

  clearFaceLabels() {
    for (const s of this._faceLabels) {
      this.scene.remove(s);
      const m = s.material;
      if (m.map) m.map.dispose();
      m.dispose();
    }
    this._faceLabels = [];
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
    this.clearFaceLabels();
    for (const m of this.diceMeshes) this.scene.remove(m);
    this.diceMeshes = [];

    const n = defs.length;
    const spacing = 1.45;
    const startX = (-(n - 1) * spacing) / 2;
    const landY = -0.35;
    const camPos = this.camera.position.clone();

    for (let i = 0; i < n; i++) {
      const mesh = buildDieMesh(defs[i]);
      const x = startX + i * spacing;
      mesh.position.set(x, 2.85 + i * 0.12, 0);
      mesh.quaternion.random();
      this.scene.add(mesh);
      this.diceMeshes.push(mesh);
    }

    const finalPositions = this.diceMeshes.map((mesh, i) => {
      const x = startX + i * spacing;
      return new THREE.Vector3(x, landY, mesh.position.z);
    });

    const targets = initialRolls.map((v, i) =>
      quaternionForRolledValue(defs[i], v, finalPositions[i], camPos)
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
        const fp = finalPositions[i];
        mesh.position.y = THREE.MathUtils.lerp(2.85 + i * 0.12, fp.y, ease);
        mesh.position.x = fp.x;
        mesh.position.z = fp.z;
        const qSpin = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(now * 0.0022 + i, now * 0.0031 + i * 0.55, now * 0.0016)
        );
        const qEnd = targets[i];
        mesh.quaternion.copy(qSpin).slerp(qEnd, ease);
      }
      this.renderer.render(this.scene, this.camera);
      if (t < 1) {
        requestAnimationFrame(tick);
      } else {
        for (let i = 0; i < this.diceMeshes.length; i++) {
          const mesh = this.diceMeshes[i];
          mesh.quaternion.copy(targets[i]);
          mesh.position.copy(finalPositions[i]);
          const spr = makeResultLabelSprite(initialRolls[i]);
          spr.position.copy(mesh.position).add(new THREE.Vector3(0, 0.92, 0));
          this.scene.add(spr);
          this._faceLabels.push(spr);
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
    this.clearFaceLabels();
    this.renderer.dispose();
  }
}
