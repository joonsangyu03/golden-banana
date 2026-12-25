import * as THREE from 'three';
import { Monkey, IDLE_POSE, type PoseInput } from '../src/render/monkey';
const W = 1500, H = 760, r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; document.body.append(r.domElement);
const sc = new THREE.Scene(); sc.background = new THREE.Color('#dfe4ea'); const cam = new THREE.PerspectiveCamera(28, W / H, 0.1, 50);
sc.add(new THREE.HemisphereLight('#ffffff', '#d8cfc8', 2.2)); const sun = new THREE.DirectionalLight('#fff3e0', 2.4); sun.position.set(-2, 4, 3); sun.castShadow = true; sc.add(sun);
const fl = new THREE.Mesh(new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#e8e4ea' })); fl.receiveShadow = true; sc.add(fl);
(window as any).shot = (pose: Partial<PoseInput>, yaw: number, ids = ['PINK', 'MINT', 'AQUA'], d = 4.6) => {
  const ms = ids.map((id, i) => { const m = new Monkey(id as any, 20); m.root.position.x = (i - (ids.length - 1) / 2) * 1.35; m.root.rotation.y = yaw; for (let k = 0; k < 60; k++) m.update(1 / 60, { ...IDLE_POSE, ...pose }); sc.add(m.root); return m; });
  cam.position.set(0, 1.15, d); cam.lookAt(0, 0.72, 0); r.render(sc, cam); ms.forEach((m) => sc.remove(m.root)); return r.info.render.triangles;
};
(window as any).ready = true;
