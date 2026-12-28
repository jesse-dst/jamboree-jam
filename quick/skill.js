// The five skill games. Everything a player gets to see comes from m.s.seed[seat] and m.s.go; everything timed counts from the moment it was really on the screen.
import { QUICK, TOO_SOON, OFF } from './rules.js';

const seeded = a => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
const int = (rng, n) => Math.floor(rng() * n), mix = (a, rng) => { for (let i = a.length - 1; i > 0; i--) { const j = int(rng, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- drawing ---------- */
const FILL = { rust: ['#ee7a35', '#a92f1b'], gold: ['#ffdd66', '#f08c22'], red: ['#ee4a3a', '#b81f1c'], teal: ['#3fae86', '#14514c'], blue: ['#4a86c9', '#1d3a6e'], black: ['#474350', '#18161b'], coal: ['#2c2931', '#131216'], muzzle: ['#7d7582', '#4c4652'], pink: ['#ffc4c6', '#ee8a95'], rose: ['#f59aa3', '#d9667a'], wool: ['#ffffff', '#e2d5bd'], white: ['#ffffff', '#ead9bd'], wood: ['#b87f4a', '#7c4a22'], wood2: ['#9a6334', '#5d3414'], green: ['#4fae3d', '#1f6b26'], sun: ['#ffe27a', '#f0a81c'], barn: ['#d4453a', '#a02620'], hay: ['#ffe08a', '#dca237'], glass: ['#e9f7fd', '#bfe0ee'], milk: ['#ffffff', '#f1ead9'], tin: ['#eef2f4', '#9aa7af'], hill: ['#b5df78', '#86c250'], dirt: ['#d9ac72', '#b98246'] };
const PLAIN = 'glass milk tin wood wood2 hill dirt'.split(' '); // these are land and light: no ink round them
const DEFS = `<svg class="qs-defs" aria-hidden="true"><defs><clipPath id="qs-cut"><path d="M-49-86L-36.5-5q36.5 9 73 0L49-86z"/></clipPath>${Object.entries(FILL).map(([k, [a, b]]) => `<linearGradient id="qs-${k}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`).join('')}</defs></svg>`;
const INK = 'stroke="#3b1f0e" stroke-width="2.2" stroke-linejoin="round"', f = k => `fill="url(#qs-${k})" ${PLAIN.includes(k) ? '' : INK}`, svg = (box, body) => `<svg viewBox="${box}" aria-hidden="true">${body}</svg>`;
const oval = (x, y, rx, ry, more) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" ${more}/>`;
const line = (d, w, c = '#3b1f0e') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const eye = (x, y, r) => oval(x, y, r, r * 1.12, 'fill="#fff"') + oval(x + r * 0.16, y + r * 0.14, r * 0.62, r * 0.7, 'fill="#1b1720"') + oval(x - r * 0.12, y - r * 0.24, r * 0.24, r * 0.26, 'fill="#fff"');
const tag = (x, y, turn, k = 1) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k})"><rect x="-6.5" y="-2" width="13" height="15" rx="3.6" fill="#ffd21f" stroke="#b87608" stroke-width="1.2"/><circle cy="2" r="1.7" fill="#b87608"/></g>`;
// The picture is wider than its box on purpose: whatever shape the card has, there is farm to fill it.
const field = y => `<g transform="translate(330 -88)"><circle r="40" fill="#fff3b0" opacity=".5"/><circle r="28" fill="#ffd84f"/></g>${cloud(90, -84, 1)}${cloud(230, -140, 0.8)}<path d="M-900 ${y - 14}C-700 ${y - 44}-560 ${y - 40}-380 ${y - 20}S-60 ${y - 46} 90 ${y - 26} 330 ${y - 48} 470 ${y - 24} 760 ${y - 44} 1300 ${y - 18}V${y + 40}H-900z" ${f('hill')}/><path d="M-900 ${y}Q200 ${y - 12} 1300 ${y}V900H-900z" fill="#7dbf47"/>${[[-70, 246, '#fff'], [44, 262, '#ff9ab0'], [150, 252, '#ffd84f'], [262, 268, '#fff'], [352, 244, '#ff9ab0'], [452, 258, '#ffd84f'], [90, 312, '#fff'], [310, 318, '#ffd84f']].map(a => bloom(...a)).join('')}${tuft(210, 306, 1.4)}${tuft(110, 246)}${tuft(306, 254, 1.2)}`;
const tuft = (x, y, k = 1) => `<path transform="translate(${x} ${y}) scale(${k})" d="M-9 0C-9-6-11-9-14-12-7-11-4-7-3-4-3-10-1-14 2-17 3-11 3-7 3-4 6-8 9-10 14-11 10-7 9-4 9 0z" fill="#5a9e35"/>`;
const bloom = (x, y, c) => `<g transform="translate(${x} ${y})">${line('M0 0v12M0 8q5-1 7-5', 2.6, '#4f8f2d')}<g fill="${c}">${[0, 72, 144, 216, 288].map(a => `<circle r="4" cy="-5" transform="rotate(${a})"/>`).join('')}</g><circle r="3" fill="#f0a81c"/></g>`;
const cloud = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})" fill="#fff" opacity=".85">${oval(0, 0, 34, 14, '')}${oval(-14, -9, 15, 13, '')}${oval(8, -13, 19, 17, '')}</g>`;

/* the rooster, on his post. data-mood says how he stands: "" (sleepy), puff, crow or cross */
const ROOSTER = `<g class="qs-roo">
  <g class="qs-tail"><path d="M112 136C70 142 34 122 24 88c24 20 58 26 98 30z" ${f('red')}/><path d="M112 130C66 118 34 86 40 42c18 24 44 44 84 62z" ${f('teal')}/><path d="M114 122C82 102 62 64 76 22c14 30 28 52 54 74z" ${f('blue')}/><path d="M120 116C104 88 98 54 118 20c4 30 10 52 24 74z" ${f('gold')}/></g>
  ${['M142 164v20M168 164v20', 'M128 189q7-7 14-6 7 1 11 6M142 184v7M156 189q6-7 12-6 7 1 13 6M168 184v7'].map(d => line(d, 10) + line(d, 6, '#f7a823')).join('')}
  <path class="qs-body" d="M102 128C96 94 128 82 160 90c34-8 50 18 46 44-4 28-32 38-60 37-26-1-42-18-44-43z" ${f('rust')}/><path d="M158 162c20-1 34-9 41-24-2 18-15 28-41 30z" fill="#7c1f12" opacity=".4"/>
  <g class="qs-wing"><path d="M110 118c10-16 38-20 56-8 6 16-4 30-16 32 0-4-1-6-3-8 0 6-4 10-10 12 0-5-1-8-4-10-1 5-4 8-9 9-10-5-15-16-14-27z" ${f('blue')}/><path d="M116 117c12-11 32-12 44-4-16 0-30 3-42 14z" fill="#8fbdf0" opacity=".55"/></g>
  <g class="qs-hd">
    <path d="M164 42c-14-8-10-24 2-20-2-16 16-20 20-6 6-12 24-6 20 10 8 0 8 12-2 16z" ${f('red')}/>
    <path d="M164 52c-12 20-22 42-24 66l11-6 5 12 11-9 8 13 10-11 11 9 4-13c4-22 4-42-2-60z" ${f('gold')}/>
    <circle cx="184" cy="52" r="24" ${f('gold')}/>
    <path class="qs-mouth" d="M200 42l22-6-4 34-20-4z" fill="#7d1b1b"/>
    <path class="qs-bk2" d="M198 58c10 1 18 3 22 7-6 8-16 8-24 4z" fill="#ee9a1c" ${INK}/>
    <path class="qs-bk1" d="M200 40c14-1 26 8 30 19-12 3-22 3-32 2z" ${f('sun')}/>
    <path d="M194 70c10 4 12 20 3 25-11 3-14-12-9-23z" ${f('red')}/>
    <g class="qs-open">${eye(188, 48, 10.5)}</g><path class="qs-lid" d="M176 48c0-16 24-16 24 0-6-4-18-4-24 0z" fill="#f2a535"/>${line('M176 48c6-4 18-4 24 0', 2.2, '#b5651a').replace('<path', '<path class="qs-lid"')}
    <g class="qs-shut">${line('M177 48q10-9 20 0', 4.2)}</g><g class="qs-brow">${line('M176 32l24 11', 6)}</g>
  </g></g>`;
const POST = `<path d="M-900 196H1300v24H-900z" ${f('wood')}/><path d="M-900 201H1300" stroke="#dba46a" stroke-width="2.5" opacity=".7"/>${line('M-60 208h46M20 211h60M240 208h70M340 212h40', 1.8, '#6b3d1a')}
  <path d="M112 196q0-10 10-10h66q10 0 10 10V340h-86z" ${f('wood2')}/>${oval(155, 191, 43, 8.5, 'fill="#e0ad72"')}${oval(155, 191, 27, 5, 'fill="none" stroke="#a86c38" stroke-width="1.8"')}${oval(155, 191, 12, 2.4, 'fill="none" stroke="#a86c38" stroke-width="1.8"')}${line('M128 208v60M176 212v60', 2.2, '#4a2810')}`;

/* animals that run by: feet at 0, 0, nose to the right */
const leg = (x, y, h, w, c, hoof, k) => `<g class="qs-leg k${k}" style="transform-origin:${x}px ${y}px"><rect x="${x - w / 2}" y="${y}" width="${w}" height="${h}" rx="${w / 2.4}" fill="${c}"/><rect x="${x - w / 2 - 1}" y="${y + h - 6}" width="${w + 3}" height="7" rx="2.6" fill="${hoof}"/></g>`;
const legs = (a, b, y, h, w, c, dark, hoof) => [leg(a + w, y, h - 2, w, dark, hoof, 1) + leg(b + w, y, h - 2, w, dark, hoof, 3), leg(a, y, h, w, c, hoof, 2) + leg(b, y, h, w, c, hoof, 0)];
const RUN = {
  cow() { const [far, near] = legs(-38, 22, -30, 29, 12, '#232027', '#121014', '#8a8088');
    return `<g class="qs-tl" style="transform-origin:-50px -56px">${line('M-48-56C-62-64-70-58-76-68', 5, '#1b191f')}${oval(-78, -71, 7, 5, 'fill="#3a3640" transform="rotate(40-78-71)"')}</g>${far}<path d="M-54-44C-57-70-32-73-8-70 14-74 42-72 46-50 48-30 34-20 8-20-16-18-52-20-54-44z" ${f('black')}/>${near}<path d="M-40-60C-24-68 4-66 24-65" fill="none" stroke="#75707f" stroke-width="5" stroke-linecap="round" opacity=".6"/>
      <path d="M30-72C34-92 62-94 68-76 82-74 88-56 74-48 58-42 38-44 32-56z" ${f('black')}/>${oval(74, -59, 12.5, 11, f('muzzle'))}<ellipse cx="80" cy="-63" rx="2" ry="2.8" fill="#1b1720"/>${line('M66-51q7 4 13-1', 2, '#1b1720')}<path d="M44-89q4-9 10-6 5-5 8 3-4 5-10 5z" fill="#5a5563"/>${eye(57, -74, 7)}<path d="M38-80C24-90 14-84 15-76c8 7 18 5 25 0z" fill="#2c2931"/>${tag(20, -78, 14, 1.15)}`; },
  pig() { const [far, near] = legs(-24, 14, -17, 17, 10, '#f3a0a8', '#d97c89', '#8d4b57');
    return `<g class="qs-tl" style="transform-origin:-34px -34px">${line('M-34-34c-8 2-12-6-6-9s9 6 2 8', 3.6, '#e07f8d')}</g>${far}<path d="M-38-30C-40-50-18-54 2-52 26-54 36-40 34-28 32-14 14-10-4-10-24-10-37-14-38-30z" ${f('pink')}/>${near}<path d="M14-50C22-62 48-60 50-42 52-26 36-20 24-24 12-28 10-40 14-50z" ${f('pink')}/>${oval(50, -36, 7.5, 9.5, f('rose'))}<g fill="#a8455a">${oval(50, -39, 1.6, 2.4, '')}${oval(51, -32, 1.6, 2.4, '')}</g><path d="M16-54c-6-12 2-18 8-16 8 4 8 12 4 18z" ${f('rose')}/>${eye(35, -44, 5.6)}${line('M36-27q6 3 10-1', 2, '#a8455a')}`; },
  sheep() { const [far, near] = legs(-24, 12, -22, 22, 8, '#5c4a42', '#43352f', '#2b211d');
    return `${far}<g ${f('wool')}><path d="M-42-40c-6-14 6-22 14-18 2-12 18-14 24-6 8-8 22-4 22 6 12-2 18 10 10 18 6 10-4 20-14 16-6 8-18 8-24 2-8 6-20 4-22-4-12 2-18-8-10-14z"/></g>${line('M-26-44q6-6 12 0M-6-52q6-6 12 0M-10-32q6-6 12 0M10-38q6-5 11 0', 2.4, '#d8c6a4')}${near}<path d="M22-56c10-8 26-2 28 10 2 10-4 18-14 18-10 0-18-14-14-28z" fill="#7a6458" ${INK}/><path d="M16-60c4-12 18-14 24-6 6 0 8 8 2 12-8 2-20 4-26-6z" ${f('wool')}/><path d="M22-48c-12-4-16 2-14 8 6 4 12 2 16-4z" fill="#43352f"/>${eye(37, -46, 5.4)}${line('M40-34q5 2 8-2', 1.8, '#2b211d')}`; },
  hen() { return `${line('M-4-13v12h5M7-13v12h5', 3.4, '#f7a823')}<path d="M-26-24c-14-8-14-18-10-24 8 2 14 8 20 12z" ${f('white')}/><path d="M-28-24C-28-40-8-40 2-38 6-52 24-54 26-40 26-20 16-8-2-8-18-8-28-14-28-24z" ${f('white')}/><path d="M-18-26c6-6 18-6 22 0-2 8-16 12-22 0z" fill="#e3cfa8"/><path d="M10-50c-4-8 4-10 6-6 2-7 10-5 8 2 6 0 5 7 0 8z" ${f('red')}/><path d="M25-42l12 5-12 5z" ${f('sun')}/><path d="M24-32q6 6 1 10-6-1-4-9z" ${f('red')}/>${eye(17, -40, 4.6)}`; },
};
const beast = (kind, x, y, k, i = 0) => `<g transform="translate(${x} ${y}) scale(${k})">${oval(0, 1, kind === 'cow' ? 58 : 36, 6, 'fill="#2f5a17" opacity=".3"')}<g class="qs-hop" style="animation-delay:-${(i * 97) % 380}ms">${RUN[kind]()}</g></g>`;

/* faces, 100 by 100. odd = what makes this one different: a wink, the tongue out, or teeth */
const MOUTH = { cow: [50, 82], pig: [50, 81], hen: [50, 69], sheep: [50, 77] };
const HEAD = {
  cow: `<path d="M30 38C14 22 0 30 2 42c8 11 21 11 30 5z" ${f('coal')}/><path d="M70 38c16-16 30-8 28 4-8 11-21 11-30 5z" ${f('coal')}/>${tag(9, 42, 14, 1.12)}<path d="M50 10c24 0 31 17 29 36-2 20-10 34-29 34S23 66 21 46C19 27 26 10 50 10z" ${f('black')}/><path d="M38 17C36 3 47 1 50 8c5-8 16-4 12 8-6 6-18 6-24 1z" fill="#5f5a69"/>${oval(50, 72, 27, 19.5, f('muzzle'))}<g fill="#1b1720">${oval(40, 66, 3.4, 4.4, '')}${oval(60, 66, 3.4, 4.4, '')}</g>`,
  pig: `<path d="M26 34C12 26 8 10 20 6c12 2 20 12 22 20z" ${f('rose')}/><path d="M74 34c14-8 18-24 6-28-12 2-20 12-22 20z" ${f('rose')}/><path d="M50 16c26 0 38 18 38 38S72 92 50 92 12 74 12 54s12-38 38-38z" ${f('pink')}/>${oval(50, 63, 18.5, 13.5, f('rose'))}<g fill="#a8455a">${oval(43, 63, 3.3, 5, '')}${oval(57, 63, 3.3, 5, '')}</g>`,
  hen: `<path d="M36 22c-10-8-2-18 6-13 0-12 16-12 17-1 8-6 17 4 7 14z" ${f('red')}/><path d="M50 16c24 0 32 20 34 44 2 22-14 36-34 36S14 82 16 60c2-24 10-44 34-44z" ${f('white')}/>${line('M20 74q6 6 12 1M22 85q6 5 12 0M68 75q6 5 12-1M66 85q6 5 12 0', 2.4, '#d3bd93')}<path d="M42 70c-3 14 0 20 5 20 4 0 4-8 3-14 0 6 0 14 4 14 5 0 7-8 4-20z" ${f('red')}/><path d="M50 46c10 0 16 8 17 14-5 9-11 12-17 12s-12-3-17-12c1-6 7-14 17-14z" ${f('sun')}/>${line('M34 60q16 5 32 0', 2.2, '#b5651a')}`,
  sheep: `<path d="M30 46C14 38 2 46 4 58c10 7 20 4 28-3zM70 46c16-8 28 0 26 12-10 7-20 4-28-3z" fill="#5c4a42" ${INK}/><path d="M50 26c20 0 27 14 25 32-2 20-10 34-25 34S27 78 25 58c-2-18 5-32 25-32z" fill="#7a6458" ${INK}/><path d="M22 40C10 34 14 18 26 20 28 6 44 4 50 12 58 3 74 7 75 20c12-1 15 14 4 20-8 5-12-3-14-6-6 6-12 5-15 0-4 6-12 5-15 0-3 4-7 9-13 6z" ${f('wool')}/>${line('M34 24q6-6 12 0M56 22q6-6 12 0', 2.4, '#d8c6a4')}<path d="M43 66q7 7 14 0l-7 8z" fill="#2b211d"/>`,
};
const EYES = { cow: [37, 63, 41, 9.5], pig: [34, 66, 42, 8.5], hen: [36, 64, 40, 9], sheep: [38, 62, 52, 8.5] };
const face = (kind, odd) => { const [a, b, y, r] = EYES[kind], [x, m] = MOUTH[kind], side = kind === 'hen' ? 3 : -2, dark = kind === 'cow' || kind === 'sheep' ? '#1b1720' : '#a8455a';
  return svg('-1 1 102 98', `${HEAD[kind]}${eye(a, y, r)}${odd === 'wink' ? line(`M${b - r} ${y + 2}q${r} ${-r} ${r * 2} 0`, 4, kind === 'cow' || kind === 'sheep' ? '#fff6df' : '#3b1f0e') : eye(b, y, r)}${kind === 'hen' ? '' : line(`M${x - 9} ${m}q9 7 18 0`, 2.6, dark)}${odd === 'tongue' ? `<path d="M${x + side} ${m + 1}h14c3 13-2 18-7.5 18s-8.5-6-6.5-18z" fill="#ff8fa0" ${INK}/>${line(`M${x + side + 7} ${m + 5}v7`, 1.8, '#c94a62')}` : ''}${odd === 'teeth' ? `<path d="M${x - 10} ${m}h10v11.5q-5 2.5-10 0zM${x} ${m}h10v11.5q-5 2.5-10 0z" fill="#fff" ${INK}/>` : ''}`); };

/* the bucket: a glass one, so you see it fill. full = 0 to 1 */
const pail = full => `<g class="qs-pail"><path d="M-50-86L-37-4q37 9 74 0L50-86z" ${f('glass')}/><g clip-path="url(#qs-cut)"><g class="qs-fill" style="--full:${full}"><path d="M-60 10H60V-84q-10-6-20 0t-20 0-20 0-20 0-20 0-20 0z" ${f('milk')} stroke="#cfe0e6" stroke-width="2"/></g></g>
  <path d="M-34-74L-25-16" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".8"/><path d="M-50-86L-37-4q37 9 74 0L50-86" fill="none" stroke="#5f7f8d" stroke-width="3.4" stroke-linejoin="round"/><path d="M-39.5-20q39.5 9 79 0l-2.5 16q-37 9-74 0z" ${f('tin')} stroke="#5f7f8d" stroke-width="2.4"/>${line('M-50-80C-46-34 46-34 50-80', 4, '#8b979e')}${oval(0, -86, 51, 7.5, 'fill="#dfeef4" fill-opacity=".55" stroke="#8b979e" stroke-width="5.5"')}</g>`;

const wheel = (x, r, cls) => `<g transform="translate(${x} ${-r})"><g class="${cls}"><circle r="${r}" fill="#2b2826"/><circle r="${r - 1.5}" fill="none" stroke="#45403c" stroke-width="4" stroke-dasharray="${(r * 0.32).toFixed(1)} ${(r * 0.21).toFixed(1)}"/><circle r="${r * 0.62}" ${f('sun')}/>${[0, 72, 144, 216, 288].map(a => `<circle r="${r * 0.11}" cy="${-r * 0.38}" transform="rotate(${a})" fill="#a8690c"/>`).join('')}<circle r="${r * 0.17}" fill="#fff1b8"/></g></g>`;
/* the tractor with a pig at the wheel: the front of the bumper is at 0, the ground too */
const TRACTOR = `<g class="qs-smoke" fill="#fff" opacity=".8">${oval(-38, -102, 6, 5, '').repeat(3)}</g><g class="qs-nod"><path d="M-46-62v-30" stroke="#4a4540" stroke-width="7" stroke-linecap="round"/><path d="M-46-92q0-5 6-6" fill="none" stroke="#4a4540" stroke-width="7" stroke-linecap="round"/>
  <g transform="translate(-92-58)"><path d="M-14 6C-18-18 14-20 14 4L12 22h-24z" fill="#3a6fb0"/><g transform="translate(2-24)"><path d="M-12-8C-20-14-20-22-13-23-7-22-3-17-2-13z" ${f('rose')}/><circle r="16" ${f('pink')}/>${oval(13, 2, 6, 7.5, f('rose'))}<g fill="#a8455a">${oval(13, 0, 1.2, 1.8, '')}${oval(14, 5, 1.2, 1.8, '')}</g><g class="qs-open">${eye(4, -4, 4.8)}</g>${line('M3 10q5 3 9 0', 1.8, '#a8455a')}<path d="M-24-10q24-9 46 0-4-5-10-6-1-12-13-12T-13-16q-8 1-11 6z" ${f('hay')}/><path d="M-13-16q12-5 25 0" fill="none" stroke="#c2362b" stroke-width="3.5"/></g>${line('M6 2q12 6 20 0', 7, '#ee8a95')}</g>
  ${line('M-58-54l-12-14', 4, '#3b3733')}<path d="M-122-42c0-14 14-22 30-20 4 8 16 8 24 6l58-1c8 0 10 6 10 12v18h-50l-20 6h-50z" ${f('green')}/><path d="M-62-54l52-1c5 0 6 3 6 6h-58z" fill="#8fdc72" opacity=".7"/><path d="M-60-44h44M-60-37h44" stroke="#17531c" stroke-width="3" stroke-linecap="round"/><rect x="-10" y="-52" width="10" height="24" rx="3" fill="#3b3733"/><circle cx="-6" cy="-47" r="4.5" fill="#fff3b0"/><path d="M-128-44c6-26 58-28 66 2-10 0-14 4-18 10z" ${f('green')}/><path d="M-120-50c10-14 38-14 48-2" fill="none" stroke="#8fdc72" stroke-width="4" stroke-linecap="round" opacity=".7"/></g>${wheel(-96, 31, 'qs-w1')}${wheel(-22, 19, 'qs-w2')}`;
const BARN = `<path d="M92-4V-92L112-122 160-142 208-122 228-92V-4z" ${f('barn')}/><path d="M112-60v56M132-128v40M188-128v40M210-60v56" stroke="#7f1c14" stroke-width="2" opacity=".5"/>${line('M84-88L108-125 160-148 212-125 236-88', 12)}${line('M84-88L108-125 160-148 212-125 236-88', 7.6, '#fff6df')}<path d="M118-4v-74h84v74z" fill="#3d150d"/><path d="M118-4v-74h84v74" fill="none" stroke="#fff6df" stroke-width="6"/>
  <rect x="146" y="-118" width="28" height="24" rx="3" fill="#3d150d" stroke="#fff6df" stroke-width="5"/><g class="qs-hay"><path d="M104 0c-2-18 10-22 14-32 6-14 22-10 28-20 10-8 24-2 28 8 12 2 20 14 22 26 4 6 6 12 4 18z" ${f('hay')}/>${line('M116-14l14-8M130-30l12-6M150-16l16-6M164-34l10 6M176-12l12-6M140-4l12-4', 3, '#b87d1e')}</g>`;

/* ---------- one go ---------- */
// Everything a go sets in motion is written down here, so one stop() ends it all.
const running = () => {
  const stops = [], add = stop => { stops.push(stop); };
  return {
    add, stop() { stops.splice(0).forEach(stop => stop()); },
    later(ms, then) { const id = setTimeout(then, ms); add(() => clearTimeout(id)); },
    frames(draw) { let id = requestAnimationFrame(function step(t) { id = requestAnimationFrame(step); draw(t); }); add(() => cancelAnimationFrame(id)); },
    on(node, type, hear) { node.addEventListener(type, hear); add(() => node.removeEventListener(type, hear)); },
    // Gives the moment that what was just drawn is on the screen: the start of the next frame but one. A hidden page draws nothing, so then the clock has to do.
    shown(then) {
      let id = requestAnimationFrame(() => { id = requestAnimationFrame(ready); });
      const slow = setTimeout(() => ready(performance.now()), 1000), stop = () => { cancelAnimationFrame(id); clearTimeout(slow); };
      function ready(t) { stop(); then(t); } add(stop);
    },
  };
};
const when = e => { const now = performance.now(), late = now - e.timeStamp; return late >= 0 && late < 1000 ? e.timeStamp : now; }; // some phones let the two clocks drift apart after a sleep

const COUNT = 620, HOLD = 1300, BLINK = 200; // nobody sees and taps within BLINK ms: that finger was already on its way
const view = (hint, scene) => o => {
  const { m, who, el, sfx, reduced, fast } = o, q = QUICK[m.key], run = running(), box = el('div', `qs qs-${m.key}`), pic = el('div', 'qs-pic'), word = el('p', 'qs-word'), num = el('b', 'qs-321'), card = el('div', 'qs-card'), duo = el('div', 'qs-duo');
  const kick = (node, frames, ms, more) => { if (!reduced && node.animate) { const a = node.animate(frames, { duration: ms, easing: 'ease-out', ...more }); run.add(() => a.cancel()); } };
  const tell = (text, mood = '', low = false) => { word.textContent = text; word.dataset.mood = mood; word.classList.toggle('low', low); if (text) kick(word, [{ transform: 'scale(.6)' }, { transform: 'scale(1.12)' }, { transform: 'none' }], 240); };
  const pad = el('button', 'qs-pad qm'); pad.type = 'button'; pad.tabIndex = -1; pad.setAttribute('aria-label', 'Tap');
  // Buttons answer when they are touched, not when they are let go: next to a thumb that rests on the glass a second finger never gives a click. A key or a script gives a click without a pointer.
  const press = (b, hear) => { run.on(b, 'pointerdown', e => { e.preventDefault(); if (!b.disabled) hear(when(e), false); }); run.on(b, 'click', e => { if (!e.detail) hear(when(e), true); }); };
  // Fast games listen to the whole screen, so a thumb next to the picture counts too. Only somebody else's buttons do not.
  const taps = hear => {
    const mine = e => box.contains(e.target) || !e.target.closest?.('button,a,input,select,dialog'), root = document.documentElement;
    run.on(window, 'pointerdown', e => { if (mine(e)) { e.preventDefault(); hear(when(e), e); } });
    run.on(window, 'keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && mine(e)) { e.preventDefault(); if (!e.repeat) hear(when(e), e); } });
    run.on(pad, 'click', e => { if (!e.detail) hear(when(e), e); }); // pressed by a script or a screen reader: no pointer, no key
    box.append(pad); root.classList.add('qs-on'); run.add(() => { pad.remove(); root.classList.remove('qs-on'); });
  };
  box.innerHTML = DEFS; box.append(pic, word, num, card, duo);
  const at = now => { box.dataset.at = now; if (now !== 'go') num.textContent = ''; };
  const g = scene({ ...o, box, pic, run, tell, kick, taps, press }), dice = seat => seeded(m.s.seed[seat] * 4 + m.s.go);
  const dot = p => { const d = el('i', 'dot qs-dot', p.icon ? '' : p.name[0]); d.style.setProperty('--c', p.color); if (p.icon) d.style.backgroundImage = `url("${p.icon}")`; return d; };
  g.rest(dice(0)); at('rest');
  // The arrows of a keyboard or a TV remote walk over a block of buttons.
  box.addEventListener('keydown', e => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2 }[e.key], all = [...box.querySelectorAll('.qs-cell,.qs-num')], i = all.indexOf(document.activeElement); if (!step || i < 0) return;
    const wide = all.filter(b => b.offsetTop === all[0].offsetTop).length, next = all[i + (Math.abs(step) === 2 ? (step / 2) * wide : step)]; e.preventDefault(); next?.focus();
  });
  return {
    el: box,
    ask(seat, done) {
      let over = false, keys = false; run.stop(); tell(''); g.rest(dice(seat)); at('ask');
      const start = el('button', 'btn primary qm', 'Start'); start.type = 'button'; card.textContent = ''; card.style.setProperty('--c', who[seat].color);
      const top = el('div', 'qs-who'); top.append(dot(who[seat]), el('b', '', `${who[seat].name}'s go`)); card.append(top, el('p', '', hint), start);
      const finish = v => { over = true; done(v); };
      const end = (v, good, low) => { run.stop(); at('end'); tell(q.say(v), good ? 'good' : '', low); run.later(HOLD, () => finish(v)); };
      const play = () => run.shown(t => g.play(t, end, keys));
      const count = n => { if (!n) { num.textContent = ''; at('play'); play(); return; } num.textContent = n; sfx.tick(); kick(num, [{ transform: 'scale(1.7)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: 0.35 }, { transform: 'scale(.86)', opacity: 1 }], COUNT); run.later(COUNT, () => count(n - 1)); };
      press(start, (t, key) => { keys = key; start.disabled = true; start.blur(); sfx.pop(); if (fast) { at('play'); run.later(60, () => finish(q.auto(m.s, seat, dice(seat)))); return; } at('go'); count(3); });
      // The last player may still be tapping away when this button comes up under the same finger.
      const wake = () => { start.disabled = false; start.focus({ preventScroll: true }); }; start.disabled = !fast; if (!fast) run.later(500, wake);
      return () => { if (over) return; over = true; run.stop(); start.disabled = true; tell(''); g.rest(dice(seat)); at('rest'); };
    },
    async moved() {
      const { was, win, flip } = m.s, best = flip ? null : win, hair = best != null && q.say(was[0]) === q.say(was[1]); run.stop(); tell(''); duo.textContent = ''; // hair: a difference too small for the words
      duo.append(el('b', 'qs-vs', hair ? `${who[best].name} was ${m.key === 'stop' ? 'closer' : 'quicker'}!` : best != null ? '' : flip ? 'Same again!' : 'Same! Go again'));
      was.forEach((v, i) => { const p = el('div', 'qs-res' + (best === i ? ' won' : best != null ? ' lost' : '')), top = el('div', 'qs-who'), art = el('div', 'qs-art'); p.style.setProperty('--c', who[i].color); top.append(dot(who[i]), el('b', '', who[i].name)); art.innerHTML = g.prize(v, best === i); p.append(top, art, el('b', 'qs-val', q.say(v))); duo.append(p); });
      at('both'); sfx.land(); await o.wait(2000); if (m.s.win == null) { g.rest(dice(0)); at('rest'); } // whoever only watches sees that it goes on
    },
  };
};

/* ---------- the games ---------- */
const draw = view('Wait for the rooster. Then tap!', ({ pic, run, tell, kick, taps, tone, sfx }) => {
  let wait = 0;
  pic.innerHTML = svg('0 -34 320 290', `<g class="qs-rays">${Array.from({ length: 12 }, (_, i) => `<path d="M160 90L120-520 200-520z" transform="rotate(${i * 30} 160 90)"/>`).join('')}</g>${field(186)}${cloud(20, 30, 0.8)}${cloud(306, 60, 0.7)}${POST}${ROOSTER}<g class="qs-caw">${line('M244 22l20-10M250 42h24M244 62l20 9', 7, '#c2362b')}</g><g class="qs-fea">${[0, 1, 2, 3, 4, 5].map(i => `<path d="M0-13C9-5 7 8 0 14-7 8-9-5 0-13z" fill="${['#ee7a35', '#ffdd66', '#4a86c9'][i % 3]}"/>`).join('')}</g>`);
  const mood = now => { pic.dataset.mood = now; }, fly = () => pic.querySelectorAll('.qs-fea path').forEach((n, i) => { const a = i * 1.05 + 0.4, x = 155 + Math.cos(a) * 120, y = 110 - Math.sin(a) * 90; kick(n, [{ transform: 'translate(155px,115px) rotate(0)', opacity: 1 }, { transform: `translate(${x}px,${y}px) rotate(${200 + i * 60}deg)`, opacity: 1, offset: 0.5 }, { transform: `translate(${x + 14}px,${y + 70}px) rotate(${300 + i * 80}deg)`, opacity: 0 }], 1200); });
  return {
    rest(rng) { mood(''); wait = 1400 + rng() * 2800; },
    play(t0, end) {
      let crow = null; tell('Wait...', 'calm', true);
      const stop = v => { end(v, v < TOO_SOON - 1, true); if (v === TOO_SOON) { mood('cross'); sfx.undo(); } else sfx.pop(); fly(); };
      if (wait > 2600) run.later(wait * 0.45, () => { mood('puff'); run.later(520, () => mood('')); }); // he takes a deep breath... and lets it go
      run.later(wait, () => { mood('crow'); tell('Tap!', 'now', true); run.shown(t => { crow = t; run.later(TOO_SOON - 1, () => stop(TOO_SOON - 1)); }); [[620, 0, 0.1, 830], [830, 0.12, 0.09, 800], [740, 0.23, 0.12, 940], [980, 0.38, 0.5, 560]].forEach(([a, s, d, b]) => tone(a, s, d, 'sawtooth', 0.09, b)); });
      taps(t => { if (t < t0 + BLINK) return; stop(crow === null || t < crow ? TOO_SOON : Math.min(TOO_SOON - 1, Math.round(t - crow))); });
    },
    prize: v => svg('10 -12 230 214', `<g data-mood="${v === TOO_SOON ? 'cross' : 'crow'}">${ROOSTER}</g>`),
  };
});

const MILK = 5000, BRIM = 42;
const taps = view('Tap, tap, tap! Fill the bucket.', ({ pic, el, box, run, tell, kick, taps: tap, tone, sfx }) => {
  const DROPS = 14; let n = 0;
  const [far, near] = [`<rect x="104" y="96" width="21" height="106" rx="9" fill="#131216"/><rect x="262" y="96" width="21" height="106" rx="9" fill="#131216"/>`, `<rect x="84" y="90" width="24" height="118" rx="10" ${f('coal')}/><rect x="284" y="90" width="24" height="118" rx="10" ${f('coal')}/><g fill="#8a8088"><rect x="82" y="196" width="28" height="13" rx="4"/><rect x="282" y="196" width="28" height="13" rx="4"/></g>`];
  pic.innerHTML = svg('-16 -52 366 300', `${field(176)}${tuft(40, 212)}${tuft(-60, 208, 1.1)}${tuft(420, 210, 1.1)}${far}<g class="qs-moo"><g class="qs-tl" style="transform-origin:308px 40px">${line('M306 38c22 2 20 40 16 62', 8, '#1b191f')}${oval(321, 108, 8, 14, 'fill="#4a4553"')}</g>
    <path d="M66 62C62 14 100 8 160 12 220 6 312 8 316 58c4 46-32 56-116 56S70 110 66 62z" ${f('black')}/><path d="M110 28c40-10 120-10 160-2" fill="none" stroke="#8a8595" stroke-width="7" stroke-linecap="round" opacity=".5"/><path d="M158 104c2 20 14 28 38 28s36-8 38-28c-20 8-56 8-76 0z" ${f('pink')}/>
    <g class="qs-teat"><path d="M174 124h13l-2 17q-4.5 4-9 0z" ${f('rose')}/></g><g class="qs-teat"><path d="M205 124h13l-2 17q-4.5 4-9 0z" ${f('rose')}/></g></g>${near}
    <g class="qs-face"><g transform="translate(-6 6) scale(1.120)">${face('cow').replace('<svg', '<svg width="100" height="96"')}</g></g><g class="qs-jet">${line('M180 144v66', 6, '#fff')}</g><g class="qs-jet">${line('M212 144v66', 6, '#fff')}</g><g transform="translate(196 214) scale(.860)">${pail(0)}</g>
    <g class="qs-over" fill="#fff"><path d="M150 144c-8 20-6 44-12 66 6 6 18 5 22 0 2-20-2-44 2-62z"/><path d="M240 144c8 18 8 42 14 64-6 7-18 7-22 1 0-20 4-42-2-61z"/>${oval(196, 141, 48, 11, '')}</g><g class="qs-drop" fill="#fff" stroke="#bcd9e4" stroke-width=".8">${oval(0, 0, 3.4, 4.4, '').repeat(DROPS)}</g>`);
  const [bucket, fill, cow, head, over] = ['.qs-pail', '.qs-fill', '.qs-moo', '.qs-face', '.qs-over'].map(c => pic.querySelector(c)), jets = pic.querySelectorAll('.qs-jet'), teats = pic.querySelectorAll('.qs-teat'), drops = pic.querySelectorAll('.qs-drop ellipse');
  const tally = el('b', 'qs-tally'), time = el('i', 'qs-time'); time.append(el('i')); box.append(tally, time);
  const show = () => { fill.style.setProperty('--full', Math.min(1, n / BRIM)); over.style.opacity = n > BRIM ? 1 : 0; tally.textContent = n; };
  return {
    rest() { n = 0; show(); time.firstChild.style.transform = 'none'; },
    play(t0, end) {
      tell('Go!', 'now', true); run.later(600, () => tell(''));
      run.frames(t => { time.firstChild.style.transform = `scaleX(${Math.max(0, 1 - (t - t0) / MILK)})`; });
      run.later(t0 + MILK + 50 - performance.now(), () => { end(Math.min(200, n), true); sfx.win(); }); // a tap in the last moment may still be on its way
      tap(t => {
        if (t < t0 || t >= t0 + MILK) return;
        const side = n++ % 2, high = 144 - 60 * Math.min(1, n / BRIM); show(); tone(760 + side * 120 + n * 6, 0, 0.07, 'triangle', 0.1, 240);
        kick(jets[side], [{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], 130); kick(teats[side], [{ transform: 'scaleY(1.45)' }, { transform: 'none' }], 130);
        kick(bucket, [{ transform: `rotate(${side ? 5 : -5}deg) scale(1.05,.93)` }, { transform: `rotate(${side ? -3 : 3}deg)` }, { transform: 'none' }], 170); kick(cow, [{ transform: 'scale(1.015,.965)' }, { transform: 'none' }], 140); kick(tally, [{ transform: `scale(1.4) rotate(${side ? 6 : -6}deg)` }, { transform: 'none' }], 150); if (n % 5 === 1) kick(head, [{ transform: 'rotate(-7deg)' }, { transform: 'rotate(5deg)' }, { transform: 'none' }], 420);
        for (let i = 0; i < 3; i++) { const x = 180 + side * 32, dx = (i - 1) * 26 + ((n * 7) % 11) - 5; kick(drops[(n * 3 + i) % DROPS], [{ transform: `translate(${x}px,${high + 60}px)`, opacity: 1 }, { transform: `translate(${x + dx}px,${high + 14 - i * 5}px)`, opacity: 1, offset: 0.45 }, { transform: `translate(${x + dx * 1.7}px,${high + 74}px)`, opacity: 0 }], 380, { easing: 'linear' }); }
      });
    },
    prize: v => svg('-60 -100 120 112', pail(Math.min(1, v / BRIM))),
  };
});

const stop = view('Tap to stop on the white line.', ({ m, pic, run, tell, kick, taps: tap, tone, sfx }) => {
  let goal = 0, arrive = 0, speed = 0; // one unit of the picture is one inch, the speed is in inches per millisecond
  pic.innerHTML = svg('10 -56 380 300', `${field(142)}${cloud(80, 36, 0.8)}${cloud(330, 12, 0.6)}${tuft(40, 146)}${tuft(210, 148, 0.8)}<path d="M-900 150Q200 144 1300 150V196Q200 190-900 196z" ${f('dirt')}/>${line('M-60 164h50M30 180h70M120 162h36M250 184h60M420 170h60', 2.4, '#a06c38')}<g class="qs-yard"><g transform="translate(-30 156)">${BARN}</g><path d="M-4 147h9l10 47h-13z" fill="#fff"/><path d="M4 152v-46" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path class="qs-flag" d="M6 106l30 9-30 11z" ${f('red')}/></g><g class="qs-tape" fill="none"><path stroke="#3b1f0e" stroke-width="11"/><path stroke="#ffd21f" stroke-width="8"/><path stroke="#3b1f0e" stroke-width="5" stroke-dasharray="1.2 3.8"/></g>
    <g class="qs-trac"><g transform="translate(0 182)">${oval(-60, 1, 70, 6, 'fill="#5a3410" opacity=".35"')}${TRACTOR}</g></g><g class="qs-dust" fill="#ecd2a4">${oval(0, 0, 9, 8, '').repeat(8)}</g>${tuft(20, 200)}${tuft(330, 202, 1.1)}`);
  const [yard, trac, w1, w2, nod, tape, hay] = ['.qs-yard', '.qs-trac', '.qs-w1', '.qs-w2', '.qs-nod', '.qs-tape', '.qs-hay'].map(c => pic.querySelector(c)), dust = pic.querySelectorAll('.qs-dust ellipse');
  const nose = t => goal + speed * (t - arrive), off = x => Math.min(1000, Math.round(Math.abs(x - goal) * 10));
  const park = x => { trac.style.transform = `translateX(${x}px)`; w1.style.transform = `rotate(${x / 31}rad)`; w2.style.transform = `rotate(${x / 19}rad)`; };
  const puff = (x, y) => dust.forEach((d, i) => kick(d, [{ transform: `translate(${x - (i % 2) * 74 - 22}px,${y}px) scale(.4)`, opacity: 0.95 }, { transform: `translate(${x - (i % 2) * 74 - 22 + (i - 4) * 11}px,${y - 14 - (i % 3) * 12}px) scale(2.2)`, opacity: 0 }], 700 + i * 40));
  return {
    // The line and the moment of arrival differ, the speed does not: a miss of a tenth of a second has to cost both players the same.
    rest(rng) { goal = 212 + rng() * 44; arrive = 1700 + rng() * 1500; speed = 0.15 + 0.04 * m.s.go; yard.style.transform = `translateX(${goal}px)`; tape.style.opacity = 0; park(nose(0)); },
    play(t0, end) {
      let drawn = 0, putt = 0; tell('');
      const halt = t => {
        const x = Math.min(goal + 100, nose(t)), v = off(x); end(v, v < 60); park(x);
        tape.style.opacity = v < 10 ? 0 : 1; for (const p of tape.children) p.setAttribute('d', `M${x} 190H${goal}`); // a mark every five inches
        if (x < goal + 100) { kick(nod, [{ transform: 'rotate(0)' }, { transform: 'rotate(7deg)', offset: 0.25 }, { transform: 'rotate(-2deg)', offset: 0.6 }, { transform: 'none' }], 520); tone(1300, 0, 0.2, 'sawtooth', 0.05, 420); if (v < 10) sfx.win(); }
        else { kick(hay, [{ transform: 'translateX(0)' }, { transform: 'translateX(16px) rotate(5deg) scale(1.1)' }, { transform: 'none' }], 460); sfx.land(); }
        puff(x, 180);
      };
      run.frames(t => { drawn = t - t0; if (nose(drawn) >= goal + 100) { halt(drawn); return; } park(nose(drawn)); nod.style.transform = `translateY(${Math.sin(t / 34) * 0.9}px)`; if (t > putt) { putt = t + 150; tone(84, 0, 0.07, 'square', 0.045, 56); } });
      run.later(arrive + 100 / speed + 400, () => halt(1e6)); // nobody drew it: the page is hidden
      // A phone that hangs for a moment never moves the tractor farther than one frame past what the player saw. A tap while it is too far away to score does nothing.
      tap(t => { const x = Math.min(t - t0, drawn + 17); if (nose(x) > goal - 100) halt(x); });
    },
    prize: v => svg('0 -124 262 136', `<path d="M-900-18H1300v400H-900z" ${f('dirt')}/><path d="M239-20h9l8 30h-13z" fill="#fff"/><g transform="translate(${240 - v / 10})">${TRACTOR}</g>`),
  };
});

const HERD = 3300, LANES = [[106, 0.96], [162, 1.12], [224, 1.3]], LATE = 9999;
const count = view('Count the black cows.', ({ m, pic, box, el, run, tell, press, tone, sfx }) => {
  let cows = 0, from = 1, span = 0; const pick = el('div', 'qs-pick'); box.append(pick);
  pic.innerHTML = svg('10 -46 380 290', `${field(92)}${cloud(50, 18, 0.8)}${cloud(320, 6, 0.7)}${tuft(30, 116, 0.7)}${tuft(300, 110, 0.7)}<g class="qs-early">${beast('cow', 130, 178, 1.3)}${beast('pig', 290, 190, 1.2, 2)}</g><g class="qs-herd"></g>`);
  const herd = pic.querySelector('.qs-herd'), page = pic.firstChild;
  return {
    rest(rng) {
      const size = 9 + 2 * m.s.go; cows = size - 3 - int(rng, 4); from = Math.max(1, cows - int(rng, 6)); pick.textContent = ''; // both herds are the same size, so they run by just as fast
      const all = mix(Array.from({ length: size }, (_, i) => (i < cows ? 'cow' : ['pig', 'sheep', 'hen'][i % 3])), rng);
      let lane = int(rng, 3); const rows = [[], [], []]; // next to each other means another lane, so every head stays in sight
      all.forEach((kind, i) => { lane = (lane + 1 + int(rng, 2)) % 3; const [y, k] = LANES[lane]; rows[lane].push(beast(kind, -i * 80 - 100 - int(rng, 12), y, k, i)); });
      span = all.length * 80 + 170; herd.innerHTML = rows.flat().join(''); herd.style.display = 'none';
    },
    play(t0, end, keys) {
      const wide = pic.clientWidth / (page.getScreenCTM()?.a || 1) || 380, left = 200 - wide / 2; let hoof = 0; tell(''); herd.style.display = '';
      const move = t => { herd.style.transform = `translateX(${left + (wide + span) * Math.min(1, (t - t0) / HERD)}px)`; };
      move(t0); run.frames(t => { move(t); if (t > hoof) { hoof = t + 95; tone(90 + ((t | 0) % 3) * 14, 0, 0.05, 'sine', 0.12, 50); } });
      run.later(t0 + HERD - performance.now(), () => {
        run.stop(); herd.style.display = 'none'; tell('How many cows?');
        let since = null; const answer = (n, t) => { if (since === null || t < since + BLINK) return; const v = Math.abs(n - cows) * OFF + Math.min(LATE, Math.round(t - since)); [...pick.children].forEach((b, i) => { b.disabled = true; if (from + i === cows) b.classList.add('yes'); else if (from + i === n) b.classList.add('no'); }); end(v, n === cows); (n === cows ? sfx.win : sfx.undo)(); tone(150, 0.1, 0.55, 'sawtooth', 0.05, 105); };
        for (let i = 0; i < 6; i++) { const b = el('button', 'btn qs-num qm', String(from + i)); b.type = 'button'; press(b, t => answer(from + i, t)); pick.append(b); }
        if (keys) pick.children[2].focus({ preventScroll: true }); sfx.pop(); run.shown(t => { since = t; run.later(LATE, () => answer(0, t + LATE)); }); // no answer is the same as "none"
      });
    },
    prize: v => face('cow', v < OFF ? 'tongue' : 'wink'),
  };
});

const BOARDS = [6, 12, 20], WRONG = 2000, HINT = 5000, LOOK = 10000, LONG = 60000;
const odd = view('Find the odd one. 3 times!', ({ pic, el, box, run, tell, kick, press, sfx }) => {
  let boards = []; const grid = el('div', 'qs-grid'); box.append(grid);
  pic.innerHTML = svg('10 -46 380 290', `${field(120)}<g class="qs-early">${['', 'tongue', ''].map((o, i) => `<g transform="translate(${40 + i * 108} ${i === 1 ? 84 : 100})">${face('cow', o).replace('<svg', '<svg width="104" height="100"')}</g>`).join('')}</g>`);
  return {
    // One wink, one tongue and one row of teeth for each of them, so nobody gets the harder ones.
    rest(rng) { const kinds = mix(Object.keys(HEAD), rng), what = mix(['wink', 'tongue', 'teeth'], rng); boards = BOARDS.map((n, i) => ({ n, kind: kinds[i], what: what[i], odd: int(rng, n) })); grid.textContent = ''; },
    play(t0, end, keys) {
      let time = 0; tell('');
      const board = nr => {
        const { n, kind, what, odd } = boards[nr], left = BOARDS.length - 1 - nr; let since = null; tell('');
        const cells = Array.from({ length: n }, (_, i) => { const b = el('button', 'qs-cell qm'); b.type = 'button'; b.setAttribute('aria-label', `Animal ${i + 1}`); b.innerHTML = face(kind, i === odd ? what : ''); return b; });
        const over = (t, good) => { // the clock stands still until the next board is on the screen
          run.stop(); time += Math.min(LOOK, Math.round(t - since)); cells.forEach(b => { b.disabled = true; }); cells[odd].classList.add('yes'); sfx[good ? (left ? 'coin' : 'win') : 'undo']();
          if (!left) { end(Math.min(LONG, time), good, odd < n / 2); return; }
          tell(good ? `Yes! ${left} more` : 'Here it is!', good ? 'good' : '', odd < n / 2); run.later(good ? 650 : 1100, () => board(nr + 1));
        };
        cells.forEach((b, i) => press(b, t => {
          if (since === null || t < since + BLINK) return;
          if (i === odd) { over(t, true); return; }
          time += WRONG; b.disabled = true; b.append(el('b', 'qs-plus', '+2')); sfx.undo(); kick(b, [0, -7, 6, -4, 0].map(x => ({ transform: `translateX(${x}px)` })), 260);
        }));
        grid.dataset.nr = nr; grid.replaceChildren(...cells); if (keys) cells[n >> 1].focus({ preventScroll: true });
        run.shown(t => { since = t; run.later(HINT, () => cells[odd].classList.add('qs-hint')); run.later(LOOK, () => over(t + LOOK, false)); }); // nobody stays stuck: first it hops, then it is shown
      };
      board(0);
    },
    prize: (v, won) => face('pig', won ? 'teeth' : 'wink'),
  };
});

export const SKILL = { draw, taps, stop, count, odd };
