import * as THREE from "three";
import type { MoveInfo, Muscle, Prop } from "./moves";
import { add, build, cross, dot, poseAt, sub, unit, type Body, type Move, type V3 } from "./rig";

export type Joint = "shoulder" | "elbow" | "wrist" | "hip" | "knee" | "ankle";
const SKIN = 0x76706a, METAL = 0x4b4641, PAD = 0x3a3632, GOLD = 0xe2bd84, WARM = 0xb3946a;
const v = (a: V3) => new THREE.Vector3(...a);

/** Places a group at a point with its y axis along the bone and x towards the front of the body. */
const orient = (g: THREE.Object3D, at: V3, along: V3, front: V3) => {
  const y = unit(along), f = add(front, y, -dot(front, y)), x = Math.hypot(...f) < 1e-3 ? unit(cross(y, [0, 0, 1])) : unit(f);
  g.matrix.makeBasis(v(x), v(y), v(cross(x, y))).setPosition(...at);
};

/** An anatomical mannequin: each muscle is its own shape, so the ones being trained can light up. */
export class Figure {
  root = new THREE.Group();
  private groups: Record<string, THREE.Group> = {};
  private live: ((b: Body) => void)[] = [];
  private bones: { mesh: THREE.Mesh; ends: (b: Body) => [V3, V3] }[] = [];
  private dots: { mesh: THREE.Mesh; joint: Joint; at: (b: Body) => V3 }[] = [];
  private skin = new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.52, metalness: 0.18 });
  private main = new THREE.MeshStandardMaterial({ color: GOLD, roughness: 0.42, metalness: 0.25, emissive: 0x6b4a1e, emissiveIntensity: 0.55 });
  private side = new THREE.MeshStandardMaterial({ color: WARM, roughness: 0.5, metalness: 0.2 });
  private metal = new THREE.MeshStandardMaterial({ color: 0x8c867d, roughness: 0.3, metalness: 0.75 });
  private dark = new THREE.MeshStandardMaterial({ color: METAL, roughness: 0.5, metalness: 0.4 });
  private pad = new THREE.MeshStandardMaterial({ color: PAD, roughness: 0.8 });
  private good = new THREE.MeshBasicMaterial({ color: 0x8fd6a8, depthTest: false, toneMapped: false, transparent: true });
  private bad = new THREE.MeshBasicMaterial({ color: 0xf0705c, depthTest: false, toneMapped: false, transparent: true });

  constructor(info: Pick<MoveInfo, "muscles" | "also" | "props">, marks = false) {
    const mat = (m?: Muscle) => (m && info.muscles.includes(m) ? this.main : m && info.also?.includes(m) ? this.side : this.skin);
    const mesh = (parent: THREE.Object3D, geo: THREE.BufferGeometry, material: THREE.Material) => {
      const m = new THREE.Mesh(geo, material); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
    };
    const ball = new THREE.SphereGeometry(1, 36, 24);
    const blob = (g: THREE.Object3D, at: V3, size: V3, m?: Muscle, tilt = 0) => { const b = mesh(g, ball, mat(m)); b.position.set(...at); b.scale.set(...size); b.rotation.z = tilt; return b; };
    const bone = (g: THREE.Object3D, length: number, r0: number, r1: number) => {
      const c = mesh(g, new THREE.CylinderGeometry(r1, r0, length, 28, 1), this.skin); c.position.y = length / 2;
      blob(g, [0, 0, 0], [r0, r0, r0]); blob(g, [0, length, 0], [r1, r1, r1]);
    };
    const group = (name: string) => { const g = new THREE.Group(); g.matrixAutoUpdate = false; this.root.add(g); return (this.groups[name] = g); };

    const torso = group("torso");
    blob(torso, [0, 0.02, 0], [0.105, 0.1, 0.145]);
    blob(torso, [0, 0.17, 0], [0.092, 0.17, 0.122]);
    blob(torso, [-0.005, 0.345, 0], [0.112, 0.175, 0.158]);
    for (const s of [1, -1]) {
      blob(torso, [0.066, 0.385, s * 0.073], [0.058, 0.068, 0.085], "chest", 0.15);
      blob(torso, [-0.045, 0.29, s * 0.102], [0.07, 0.145, 0.066], "lats", -0.1);
      blob(torso, [-0.07, 0.41, s * 0.065], [0.052, 0.1, 0.08], "upper back");
      blob(torso, [-0.062, 0.13, s * 0.04], [0.042, 0.12, 0.038], "lower back");
      blob(torso, [0.01, 0.15, s * 0.092], [0.062, 0.1, 0.04], "obliques");
      blob(torso, [-0.055, -0.025, s * 0.07], [0.088, 0.095, 0.082], "glutes");
      for (let i = 0; i < 3; i++) blob(torso, [0.076 - i * 0.002, 0.255 - i * 0.066, s * 0.031], [0.024, 0.031, 0.031], "abs");
    }
    const neck = mesh(this.root, new THREE.CylinderGeometry(0.044, 0.056, 1, 24), this.skin);
    this.live.push((b) => { const from = add(b.chest, b.up, -0.02), d = sub(add(b.head, b.headUp, -0.03), from); neck.position.copy(v(add(from, d, 0.5))); neck.scale.y = Math.hypot(...d); neck.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v(unit(d))); });
    const head = group("head");
    blob(head, [0.004, 0.02, 0], [0.09, 0.112, 0.076]); blob(head, [0.022, -0.045, 0], [0.068, 0.07, 0.056]);

    for (const s of ["R", "L"] as const) {
      const ua = group(`upper${s}`);
      bone(ua, 0.29, 0.044, 0.035);
      blob(ua, [0, 0.02, 0], [0.063, 0.078, 0.063], "shoulders");
      blob(ua, [0.02, 0.155, 0], [0.034, 0.085, 0.036], "biceps");
      blob(ua, [-0.02, 0.15, 0], [0.034, 0.1, 0.038], "triceps");
      const fa = group(`fore${s}`);
      bone(fa, 0.27, 0.035, 0.024); blob(fa, [0, 0.07, 0], [0.041, 0.085, 0.041]); blob(fa, [0, 0.325, 0], [0.024, 0.055, 0.038]);
      const th = group(`thigh${s}`);
      bone(th, 0.43, 0.076, 0.05);
      blob(th, [0.024, 0.19, 0], [0.062, 0.185, 0.068], "quads"); blob(th, [-0.03, 0.2, 0], [0.052, 0.165, 0.06], "hamstrings"); blob(th, [0.02, 0.43, 0], [0.04, 0.045, 0.042]);
      const sh = group(`shin${s}`);
      bone(sh, 0.43, 0.047, 0.031); blob(sh, [-0.022, 0.12, 0], [0.047, 0.11, 0.05], "calves");
      const ft = group(`foot${s}`);
      blob(ft, [0.012, 0.11, 0], [0.036, 0.125, 0.043]); blob(ft, [0.026, 0.035, 0], [0.048, 0.045, 0.038]);
    }
    this.addProps(info.props ?? [], mesh);
    if (marks) {
      const rod = new THREE.CylinderGeometry(0.006, 0.006, 1, 8), dot3 = new THREE.SphereGeometry(0.02, 16, 12);
      const link = (ends: (b: Body) => [V3, V3]) => { const m = new THREE.Mesh(rod, this.good); m.renderOrder = 5; this.root.add(m); this.bones.push({ mesh: m, ends }); };
      const joint = (name: Joint, at: (b: Body) => V3) => { const m = new THREE.Mesh(dot3, this.good); m.renderOrder = 6; this.root.add(m); this.dots.push({ mesh: m, joint: name, at }); };
      link((b) => [b.R.shoulder, b.R.elbow]); link((b) => [b.R.elbow, b.R.wrist]); link((b) => [b.R.shoulder, b.R.hip]); link((b) => [b.R.hip, b.R.knee]); link((b) => [b.R.knee, b.R.ankle]);
      for (const n of ["shoulder", "elbow", "wrist", "hip", "knee", "ankle"] as const) joint(n, (b) => b.R[n]);
    }
  }

  private addProps(props: Prop[], mesh: (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material) => THREE.Mesh) {
    const rod = (from: V3, to: V3, r: number, m = this.dark) => {
      const d = sub(to, from), c = mesh(this.root, new THREE.CylinderGeometry(r, r, Math.hypot(...d), r > 0.1 ? 48 : 16), m);
      c.position.copy(v(add(from, d, 0.5))); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v(unit(d))); return c;
    };
    const bell = () => {
      const g = new THREE.Group(); this.root.add(g);
      mesh(g, new THREE.CylinderGeometry(0.014, 0.014, 0.2, 12), this.metal);
      for (const s of [1, -1]) { const p = mesh(g, new THREE.CylinderGeometry(0.058, 0.058, 0.075, 24), this.dark); p.position.y = s * 0.1; }
      return g;
    };
    const hold = (g: THREE.Object3D, side: "R" | "L") => this.live.push((b) => {
      g.position.copy(v(b[side].hand));
      const arm = unit(sub(b[side].hand, b[side].elbow)), across: V3 = Math.abs(arm[2]) > 0.75 ? [1, 0, 0] : [0, 0, 1];
      g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v(across));
    });
    const mid = (b: Body): V3 => add(b.L.hand, sub(b.R.hand, b.L.hand), 0.5);
    for (const p of props) {
      if (p.k === "box") {
        const m = mesh(this.root, new THREE.BoxGeometry(...p.size), this.pad); m.position.set(...p.at); m.rotation.z = ((p.tilt ?? 0) * Math.PI) / 180;
      } else if (p.k === "rod") rod(p.from, p.to, p.r);
      else if (p.k === "dumbbells") { hold(bell(), "R"); hold(bell(), "L"); }
      else if (p.k === "dumbbell") hold(bell(), "R");
      else if (p.k === "goblet") { const g = bell(); this.live.push((b) => g.position.copy(v(add(mid(b), [0.03, -0.02, 0])))); }
      else if (p.k === "barbell") {
        const g = new THREE.Group(); this.root.add(g);
        mesh(g, new THREE.CylinderGeometry(0.014, 0.014, 1.75, 16), this.metal).rotation.x = Math.PI / 2;
        for (const s of [1, -1]) for (const [z, r] of [[0.62, 0.21], [0.67, 0.21], [0.715, 0.15]]) { const d = mesh(g, new THREE.CylinderGeometry(r, r, 0.038, 48), this.dark); d.rotation.x = Math.PI / 2; d.position.z = s * z; }
        this.live.push((b) => g.position.copy(v(mid(b))));
      } else if (p.k === "handle") {
        const g = new THREE.Group(); this.root.add(g);
        const c = mesh(g, new THREE.CylinderGeometry(0.013, 0.013, 1, 12), this.metal); c.rotation.x = Math.PI / 2;
        this.live.push((b) => { g.position.copy(v(mid(b))); g.scale.z = Math.abs(b.R.hand[2] - b.L.hand[2]) + 0.14; });
      } else if (p.k === "cable") {
        const c = mesh(this.root, new THREE.CylinderGeometry(0.005, 0.005, 1, 8), this.metal);
        this.live.push((b) => { const d = sub(mid(b), p.from); c.position.copy(v(add(p.from, d, 0.5))); c.scale.y = Math.hypot(...d); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v(unit(d))); });
      } else if (p.k === "feet-plate") {
        const c = mesh(this.root, new THREE.BoxGeometry(0.05, 0.62, 0.6), this.dark); c.rotation.z = Math.PI / 4;
        this.live.push((b) => c.position.copy(v(add(b.R.heel, [0.1, 0.1 + 0.08, -b.R.heel[2]]))));
      } else if (p.k === "seat") { const c = mesh(this.root, new THREE.BoxGeometry(0.26, 0.05, 0.26), this.pad); this.live.push((b) => c.position.set(b.hips[0], 0.27, 0)); }
    }
  }

  pose(b: Body, wrong: Joint[] = []) {
    orient(this.groups.torso, b.hips, b.up, b.front);
    orient(this.groups.head, b.head, b.headUp, b.front);
    for (const s of ["R", "L"] as const) {
      const d = b[s], bend = (a: V3, j: V3, c: V3, k: number): V3 => { const f = sub(j, add(a, sub(c, a), 0.5)); return Math.hypot(...f) > 0.02 ? [f[0] * k, f[1] * k, f[2] * k] : b.front; };
      // Knees bend forwards and elbows backwards, which tells us where each limb's front is.
      const arm = bend(d.shoulder, d.elbow, d.wrist, -1), leg = bend(d.hip, d.knee, d.ankle, 1);
      orient(this.groups[`upper${s}`], d.shoulder, sub(d.elbow, d.shoulder), arm); orient(this.groups[`fore${s}`], d.elbow, sub(d.wrist, d.elbow), arm);
      orient(this.groups[`thigh${s}`], d.hip, sub(d.knee, d.hip), leg); orient(this.groups[`shin${s}`], d.knee, sub(d.ankle, d.knee), leg);
      orient(this.groups[`foot${s}`], d.heel, sub(d.toe, d.heel), sub(d.ankle, d.heel));
    }
    this.live.forEach((f) => f(b));
    this.bones.forEach(({ mesh, ends }) => { const [a, c] = ends(b), d = sub(c, a); mesh.position.copy(v(add(a, d, 0.5))); mesh.scale.y = Math.hypot(...d); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v(unit(d))); });
    this.dots.forEach(({ mesh, joint, at }) => { mesh.position.copy(v(at(b))); const w = wrong.includes(joint); mesh.material = w ? this.bad : this.good; mesh.scale.setScalar(w ? 1.7 : 1); });
  }
}

export interface Stage { draw: (seconds: number, wrong?: Joint[]) => void; turn: (degrees: number) => void; resize: () => void; setMove: (m: Move) => void; dispose: () => void }
export const createStage = (canvas: HTMLCanvasElement, info: MoveInfo, marks = false): Stage => {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
  scene.add(new THREE.HemisphereLight(0xfff3e2, 0x1a1714, 1.1));
  const key = new THREE.DirectionalLight(0xffeed8, 3.4); key.position.set(2.4, 4.2, 3.2); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 6; key.shadow.normalBias = 0.05; Object.assign(key.shadow.camera, { left: -2.2, right: 2.2, top: 2.6, bottom: -1.2 }); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffe2ba, 3.2); rim.position.set(-3, 2.6, -3.4); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3, 48), new THREE.ShadowMaterial({ opacity: 0.45 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const figure = new Figure(info, marks); scene.add(figure.root);
  let move: Move = info, yaw = info.view, radius = 1;
  const center = new THREE.Vector3();
  const box = new THREE.Box3();
  for (let i = 0; i < 24; i++) { const b = build(poseAt(info, (i / 24) * info.time)); [b.head, ...[b.R, b.L].flatMap((s) => Object.values(s))].forEach((p) => box.expandByPoint(v(p as V3))); }
  // Benches, bars and machines have to be in the picture too.
  info.props?.forEach((p) => {
    if (p.k === "box") { const half = new THREE.Vector3(...p.size).multiplyScalar(0.5), at = new THREE.Vector3(...p.at); box.expandByPoint(at.clone().sub(half)); box.expandByPoint(at.add(half)); }
    if (p.k === "rod") { box.expandByPoint(new THREE.Vector3(...p.from)); box.expandByPoint(new THREE.Vector3(...p.to)); }
  });
  if (info.props?.some((p) => p.k === "barbell")) box.expandByVector(new THREE.Vector3(0, 0, 0.15));
  box.expandByScalar(0.13); box.min.y = Math.min(0, box.min.y); box.getCenter(center);
  const size = box.getSize(new THREE.Vector3());
  const place = () => {
    const a = (yaw * Math.PI) / 180, wide = Math.abs(Math.cos(a)) * size.x + Math.abs(Math.sin(a)) * size.z, half = Math.tan((13 * Math.PI) / 180);
    radius = Math.max(size.y / 2 / half, wide / 2 / half / camera.aspect) + 0.3;
    camera.position.set(center.x + Math.sin(a) * radius, center.y + radius * 0.13, center.z + Math.cos(a) * radius); camera.lookAt(center);
  };
  const resize = () => { const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); place(); };
  resize();
  return {
    draw: (s, wrong) => { figure.pose(build(poseAt(move, s)), wrong); renderer.render(scene, camera); },
    turn: (d) => { yaw += d; place(); }, resize, setMove: (m) => { move = m; },
    dispose: () => { scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); renderer.dispose(); renderer.forceContextLoss(); },
  };
};
