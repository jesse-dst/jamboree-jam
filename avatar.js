// Player photo characters: crop a face from a (family) picture, and build a little person with that face.
// Photos never leave the device: they are stored as data URLs in localStorage.

const SIZE = 256;

export function loadImage(src) {
  return new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error('Could not read that picture')); i.src = src; });
}

// Square crop around a circle (cx, cy, r in image pixels), lightly toned.
export function cropFace(img, cx, cy, r) {
  const c = document.createElement('canvas'); c.width = c.height = SIZE;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c9a58a'; ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.filter = 'saturate(1.08) contrast(1.04)';
  ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2, 0, 0, SIZE, SIZE);
  return c.toDataURL('image/jpeg', 0.88);
}

// Average colour of a box in a small copy of the face (fractions of the size).
function sample(img, x0, y0, x1, y1) {
  const n = 32, c = document.createElement('canvas'); c.width = c.height = n;
  const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0, n, n);
  const d = ctx.getImageData(Math.round(x0 * n), Math.round(y0 * n), Math.round((x1 - x0) * n), Math.round((y1 - y0) * n)).data;
  let r = 0, g = 0, b = 0; const k = d.length / 4;
  for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
  return `rgb(${Math.round(r / k)},${Math.round(g / k)},${Math.round(b / k)})`;
}

// The photo with soft edges, so it melts into the skin-coloured head.
function faceTexture(THREE, img) {
  const c = document.createElement('canvas'); c.width = c.height = SIZE;
  const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, SIZE, SIZE);
  const g = ctx.createRadialGradient(SIZE / 2, SIZE / 2, SIZE * 0.36, SIZE / 2, SIZE / 2, SIZE * 0.48);
  g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalCompositeOperation = 'destination-in'; ctx.fillStyle = g; ctx.fillRect(0, 0, SIZE, SIZE);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// A little person about as tall as the old pawn, facing +z. Returns { fig, shirt }.
// outfit (optional): { top, pants, shoes, hair, short, hood, zip, logo, h } — colours, flags and a height scale.
export function buildCharacter(THREE, photo, color, outfit = {}) {
  const mat = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.65, ...o });
  const skin = mat('#e8b896'), hair = mat(outfit.hair || '#4a3426', { roughness: 0.85 }), shirt = mat(outfit.top || color, { roughness: 0.6 });
  const pants = mat(outfit.pants || '#34446a'), shoe = mat(outfit.shoes || '#2b2233');
  // the height scale goes on an inner group: the boards animate the outer group's scale
  const fig = new THREE.Group(), body = new THREE.Group(); body.scale.setScalar(outfit.h || 1); fig.add(body);
  const add = (geo, m, x, y, z, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.z = rz; o.castShadow = true; body.add(o); return o; };
  const limb = new THREE.CapsuleGeometry(0.1, 0.36, 4, 12), arm = new THREE.CapsuleGeometry(0.075, 0.36, 4, 12), ball = new THREE.SphereGeometry(1, 20, 14);
  for (const s of [-1, 1]) {
    add(ball, shoe, s * 0.12, 0.07, 0.05).scale.set(0.11, 0.08, 0.17);
    add(limb, pants, s * 0.12, 0.34, 0);
    add(arm, outfit.short ? skin : shirt, s * 0.34, 0.83, 0, s * 0.16);
    if (outfit.short) add(ball, shirt, s * 0.315, 0.97, 0).scale.set(0.09, 0.11, 0.09);
    add(ball, skin, s * 0.38, 0.56, 0).scale.setScalar(0.08);
  }
  add(new THREE.CapsuleGeometry(0.25, 0.32, 4, 16), shirt, 0, 0.84, 0).scale.z = 0.78;
  add(new THREE.CylinderGeometry(0.08, 0.09, 0.14, 12), skin, 0, 1.12, 0);
  if (outfit.hood) add(new THREE.TorusGeometry(0.17, 0.07, 10, 24), shirt, 0, 1.12, -0.06).rotation.x = Math.PI / 2 - 0.35;
  if (outfit.zip) add(new THREE.BoxGeometry(0.02, 0.3, 0.02), mat('#5d6270'), 0, 0.98, 0.2);
  if (outfit.logo) add(new THREE.BoxGeometry(0.2, 0.08, 0.02), mat(outfit.logo, { emissive: outfit.logo, emissiveIntensity: 0.15 }), 0, 0.92, 0.2);
  // a big head so faces read on the TV
  const R = 0.47, HY = 1.58;
  add(new THREE.SphereGeometry(R, 32, 24), skin, 0, HY, 0);
  // hair: the top and the back of the head (the front is the photo)
  const FW = 2.1; // how far round the face wraps, radians
  add(new THREE.SphereGeometry(R * 1.035, 32, 12, 0, Math.PI * 2, 0, 0.5), hair, 0, HY, 0);
  add(new THREE.SphereGeometry(R * 1.03, 32, 20, Math.PI / 2 + FW / 2 - 0.2, Math.PI * 2 - FW + 0.4, 0, 1.75), hair, 0, HY, 0);
  // face: the photo on the front of the head
  const faceMat = mat('#ffffff', { transparent: true, roughness: 0.8 });
  add(new THREE.SphereGeometry(R * 1.012, 32, 24, Math.PI / 2 - FW / 2, FW, 0.32, 2.2), faceMat, 0, HY, 0).castShadow = false;
  const img = new Image();
  img.onload = () => {
    faceMat.map = faceTexture(THREE, img); faceMat.needsUpdate = true;
    skin.color.setStyle(sample(img, 0.3, 0.55, 0.7, 0.72), THREE.SRGBColorSpace);
    if (!outfit.hair) hair.color.setStyle(sample(img, 0.38, 0.1, 0.62, 0.2), THREE.SRGBColorSpace);
  };
  img.src = photo;
  return { fig, shirt };
}
