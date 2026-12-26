// Turntable stage for dev pages: puts things on grass under the real lights and takes one still frame (or runs with ?run=1).
// ?a=0.6 turns the camera round (radians), ?e=0.25 raises it, ?d=9 distance, ?y=1 look-at height, ?x=0 look-at x, ?t=0.4 seconds of animation before the picture.
import { T, lights, skyDome, quality, PAL, mat } from '../toon.js';
export const P = new URLSearchParams(location.search), num = (k, d) => (P.has(k) ? +P.get(k) : d);
export function view({ d = 9, y = 1, fov = 28, ground = true } = {}) {
  document.body.style.margin = 0; const cv = document.createElement('canvas'); cv.style.cssText = 'display:block;width:100vw;height:100vh'; document.body.append(cv);
  const r = new T.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }), scene = new T.Scene(), cam = new T.PerspectiveCamera(fov, innerWidth / innerHeight, 0.05, 900), rig = lights(r, scene, { q: quality() }), live = [];
  r.setPixelRatio(devicePixelRatio); r.setSize(innerWidth, innerHeight, false); scene.add(skyDome());
  if (ground) { const g = new T.Mesh(new T.CircleGeometry(200, 48).rotateX(-Math.PI / 2), mat(PAL.grass, { rough: 1, rim: 0 })); g.receiveShadow = true; scene.add(g); }
  const a = num('a', 0.45), e = num('e', 0.22), D = num('d', d), ty = num('y', y), tx = num('x', 0); rig.aim(tx, 0, Math.max(4, D * 0.6));
  cam.position.set(tx + Math.sin(a) * Math.cos(e) * D, ty + Math.sin(e) * D, Math.cos(a) * Math.cos(e) * D); cam.lookAt(tx, ty, 0);
  return { scene, cam, renderer: r, rig, onFrame: f => live.push(f), done() {
    const step = 1 / 30; for (let t = 0; t < num('t', 0.4); t += step) live.forEach(f => f(step, t)); r.render(scene, cam);
    window.info = { ...window.info, calls: r.info.render.calls, tris: r.info.render.triangles }; window.ready = true;
    if (P.has('run')) { let l = performance.now(); r.setAnimationLoop(n => { const dt = Math.min(0.05, (n - l) / 1000); l = n; live.forEach(f => f(dt, n / 1000)); r.render(scene, cam); }); }
  } };
}
