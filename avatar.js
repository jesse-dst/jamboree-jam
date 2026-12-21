// Player photo avatars: turn a photo into a cartoon face, and draw it as a round pawn head.
// Photos never leave the device: they are stored as data URLs in localStorage.

const SIZE = 256;

// Load an image file, crop a square around where a face usually is, and make it look drawn.
export async function cartoonize(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error('Could not read that picture')); i.src = url; });
    const w = img.naturalWidth, h = img.naturalHeight, s = Math.min(w, h);
    // shortcut: face is assumed near the top-centre of a portrait photo; add a crop step if kids' faces get cut off
    const sx = (w - s) / 2, sy = (h - s) * 0.25;
    const c = document.createElement('canvas'); c.width = c.height = SIZE;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.filter = 'saturate(1.4) contrast(1.12) brightness(1.04)';
    ctx.drawImage(img, sx, sy, s, s, 0, 0, SIZE, SIZE);
    ctx.filter = 'none';
    const d = ctx.getImageData(0, 0, SIZE, SIZE);
    toon(d.data, SIZE);
    ctx.putImageData(d, 0, 0);
    return c.toDataURL('image/jpeg', 0.86);
  } finally { URL.revokeObjectURL(url); }
}

// Smooth, flatten the colours into bands, then ink the edges.
export function toon(px, n) {
  const blur = src => {
    const out = new Float32Array(src.length);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let k = 0; k < 3; k++) {
      let sum = 0, cnt = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const yy = y + dy, xx = x + dx;
        if (yy >= 0 && yy < n && xx >= 0 && xx < n) { sum += src[(yy * n + xx) * 4 + k]; cnt++; }
      }
      out[(y * n + x) * 4 + k] = sum / cnt;
    }
    return out;
  };
  const sm = blur(px);
  const lum = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) lum[i] = 0.299 * sm[i * 4] + 0.587 * sm[i * 4 + 1] + 0.114 * sm[i * 4 + 2];
  const STEP = 40;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x;
    let edge = 0;
    if (x > 0 && y > 0 && x < n - 1 && y < n - 1) {
      const L = (dx, dy) => lum[(y + dy) * n + x + dx];
      const gx = -L(-1, -1) - 2 * L(-1, 0) - L(-1, 1) + L(1, -1) + 2 * L(1, 0) + L(1, 1);
      const gy = -L(-1, -1) - 2 * L(0, -1) - L(1, -1) + L(-1, 1) + 2 * L(0, 1) + L(1, 1);
      edge = Math.hypot(gx, gy);
    }
    const ink = edge > 70 ? 0.3 : edge > 45 ? 0.65 : 1;
    for (let k = 0; k < 3; k++) px[i * 4 + k] = Math.min(255, Math.round(sm[i * 4 + k] / STEP) * STEP + 12) * ink;
    px[i * 4 + 3] = 255;
  }
}

// A round face with a coloured rim, as a canvas (for three.js textures).
export function faceCanvas(photo, color, onReady) {
  const c = document.createElement('canvas'); c.width = c.height = SIZE;
  const img = new Image();
  img.onload = () => {
    const ctx = c.getContext('2d'), r = SIZE / 2, rim = SIZE * 0.06;
    ctx.beginPath(); ctx.arc(r, r, r, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(r, r, r - rim, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(img, 0, 0, SIZE, SIZE); ctx.restore();
    onReady();
  };
  img.src = photo;
  return c;
}

// The round photo head both 3D boards put on a pawn instead of the drawn face.
export function faceSprite(THREE, photo, color) {
  const tex = new THREE.CanvasTexture(faceCanvas(photo, color, () => { tex.needsUpdate = true; }));
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, alphaTest: 0.5 }));
  s.position.set(0, 1.55, 0); s.scale.setScalar(1.15);
  return s;
}
