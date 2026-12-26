// Faces from a family picture: crop the player's icon and read their skin and hair colors for their 3D character.
// Photos never leave the device: they are stored as data URLs in localStorage.
const SIZE = 256;

export function loadImage(src) {
  return new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error('Could not read that picture')); i.src = src; });
}

// Square crop around a circle (cx, cy, r in image pixels), lightly toned. Returns { photo, tone: { skin, hair } }.
export function cropFace(img, cx, cy, r) {
  const c = document.createElement('canvas'); c.width = c.height = SIZE;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#c9a58a'; ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.filter = 'saturate(1.08) contrast(1.04)';
  ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2, 0, 0, SIZE, SIZE);
  return { photo: c.toDataURL('image/jpeg', 0.88), tone: { skin: sample(ctx, 0.3, 0.55, 0.7, 0.72), hair: sample(ctx, 0.38, 0.1, 0.62, 0.2) } };
}

// Average color of a box (fractions of the size) as #rrggbb.
function sample(ctx, x0, y0, x1, y1) {
  const d = ctx.getImageData(x0 * SIZE, y0 * SIZE, (x1 - x0) * SIZE, (y1 - y0) * SIZE).data, s = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += d[i + k];
  return '#' + s.map(v => Math.round((v * 4) / d.length).toString(16).padStart(2, '0')).join('');
}
