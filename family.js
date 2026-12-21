// The Koebelen family, as the default players: head-and-shoulders cut-outs from the family cartoon
// (family/*-full.webp), with face crops (family/*.jpg) for the round player icons. look = player colour index (COLORS in app.js).
// cut sizes are board units; faces are the same size, stepping down a little from Dad to Charley.
export const FAMILY = [
  { name: 'Dad', look: 5, photo: 'family/dad.jpg', cut: { src: 'family/dad-full.webp', w: 2.028, h: 2.171 } },
  { name: 'Mom', look: 4, photo: 'family/mom.jpg', cut: { src: 'family/mom-full.webp', w: 1.285, h: 1.815 } },
  { name: 'Ky', look: 2, photo: 'family/ky.jpg', cut: { src: 'family/ky-full.webp', w: 1.868, h: 2.065 } },
  { name: 'Kinleigh', look: 3, photo: 'family/kinleigh.jpg', cut: { src: 'family/kinleigh-full.webp', w: 1.818, h: 1.936 } },
  { name: 'Haizley', look: 7, photo: 'family/haizley.jpg', cut: { src: 'family/haizley-full.webp', w: 1.261, h: 1.892 } },
  { name: 'Charley', look: 0, photo: 'family/charley.jpg', cut: { src: 'family/charley-full.webp', w: 1.75, h: 1.814 } },
];
