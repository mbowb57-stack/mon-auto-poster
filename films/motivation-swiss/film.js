// « Recommence » — Swiss Motion Graphics, 1080×1920.
// The grid means days: 10 × 10 modules = 100 days. The red square is you. Every move is a snap (precise ease) on the beat,
// except the red square's fall on day 1: linear, unsnapped, off the grid.
import { clamp, lerp, seg, E, snap, lin, steps, E8, E16, BEAT } from './ease.js';

export const W = 1080, H = 1920;
export const C = { page: '#EAE9E5', paper: '#F4F3EF', ink: '#111111', red: '#E30613', grid: '#CFCEC9', pgrid: '#DCDBD6', mute: '#77766F' };

// ---------- frame grid: 6 columns, margin 72, gutter 24, baseline 24 ----------
const M = 72;
// ---------- day grid: 10 × 10 modules of 93.6 px ----------
const GX = M, GY = 576, GS = 936, CELL = GS / 10;
const cellXY = k => [GX + (k % 10) * CELL, GY + Math.floor(k / 10) * CELL];
const PAGE_DX = 1200;                       // next page on the wall, in world units

let TL = null, CUE = null;
export let DUR = 26;
export function setTimeline(tl) { TL = tl; CUE = tl.cue; DUR = CUE.dur; }

// ---------- key times (from the shared timeline) ----------
const K = () => ({
  gridIn: [0, 2.0], toCell: 2.0, result: 1.32, cut100: 3.0, five: 4.58, stop: 7.0, day1: 8.0, fall: CUE.fall, fallEnd: CUE.fall + .75,
  day2cut: 11.0, day2: 11.32, rise: CUE.rise, riseEnd: 12.5, drop: 14.0, count: [14.0, 16.0], pull: [16.5, 18.0], wall: 18.0,
  next: [20.0, 20.5], endWord: CUE.end,
});

// ---------- type ----------
function font(g, weight, size) {
  g.font = `${weight} ${size}px Archivo`;
  g.letterSpacing = size >= 90 ? `${(-size * 0.022).toFixed(1)}px` : '0px';
}
const tw = (g, s) => g.measureText(s).width;
// clip-reveal: rises from below the baseline (p 0→1), leaves upward (q 0→1)
function reveal(g, s, x, y, size, p, q = 0, below = .28) {
  if (p <= 0 || q >= 1) return;
  const w = tw(g, s) + size * .2;
  g.save(); g.beginPath(); g.rect(x - 4, y - size * 1.0, w + 8, size * (1 + below)); g.clip();
  g.fillText(s, x, y + (1 - p) * size * 1.05 - q * size * 1.3);
  g.restore();
}
// optical flush-left for giant numerals: subtract the glyph's left bearing
function leftBearing(g, s) { const m = g.measureText(s); return -m.actualBoundingBoxLeft; }

// ---------- camera (2D matrix: centre, scale) ----------
function camera(t) {
  const k = K();
  const pOut = E(seg(t, k.pull[0], k.pull[1]));          // pull out to the wall of pages
  const pNext = E(seg(t, k.next[0], k.next[1]));         // push into the next page
  const s = lerp(lerp(1, .30, pOut), 1, pNext);
  const cx = lerp(540, 540 + PAGE_DX, pNext), cy = 960;
  return { s, cx, cy };
}
const apply = (g, cam) => g.setTransform(cam.s, 0, 0, cam.s, W / 2 - cam.cx * cam.s, H / 2 - cam.cy * cam.s);

// ---------- the story state ----------
function filledUntil(t) {                                  // number of days done (cells painted black)
  const k = K();
  if (t < k.riseEnd) return 0;
  if (t < k.drop) return 1;
  // one step per 16th note from the drop to day 100
  const n = Math.floor(clamp((t - k.count[0]) / E16, 0, 16));
  return 1 + Math.round(98 * n / 16) + (t >= k.count[1] ? 1 : 0);
}
function dayNumber(t) {
  const k = K();
  if (t < k.day2) return 1;
  if (t < k.drop) return 2;
  if (t >= k.count[1]) return 100;
  const n = Math.floor(clamp((t - k.count[0]) / E16, 0, 16));
  return Math.max(2, 1 + Math.round(98 * n / 16) + 1);
}
// red square position in world coordinates (top-left of its cell) and its state
function red(t) {
  const k = K();
  // 0 – 2.0: a single dot at the page centre, growing into one module; then snaps to cell 1
  if (t < k.toCell) {
    const p = E(seg(t, 0, .5)), sz = lerp(18, CELL, p);
    return { x: 540 - sz / 2, y: GY + GS / 2 - sz / 2, sz, rot: 0, off: false };
  }
  const c0 = cellXY(0), centre = [540 - CELL / 2, GY + GS / 2 - CELL / 2];
  if (t < k.fall) {
    const p = snap(t, k.toCell + BEAT, BEAT);
    return { x: lerp(centre[0], c0[0], p), y: lerp(centre[1], c0[1], p), sz: CELL, rot: 0, off: false };
  }
  // the exception: linear fall, off the grid, tilting; it rests crooked below the grid
  const restY = H + 160, restX = c0[0] + 60;
  if (t < k.rise) {
    const p = lin(t, k.fall, k.fallEnd);
    return { x: lerp(c0[0], restX, p), y: lerp(c0[1], restY, p), sz: CELL, rot: lerp(0, .35, p), off: p > .04 };
  }
  const c1 = cellXY(1);
  if (t < k.drop) {
    // rises linearly back to the grid, then snaps into day 2
    const p = lin(t, k.rise, k.riseEnd - E8), q = snap(t, k.riseEnd, E8);
    const x = lerp(lerp(c1[0] + 30, c1[0] - 20, p), c1[0], q), y = lerp(lerp(restY, c1[1] + 12, p), c1[1], q);
    return { x, y, sz: CELL, rot: lerp(lerp(.21, .04, p), 0, q), off: q < 1 };
  }
  // the drop: one snap per 16th, day after day, to day 100
  const d = Math.min(99, filledUntil(t)); const n = Math.floor(clamp((t - k.count[0]) / E16, 0, 16));
  const from = cellXY(Math.min(99, 1 + Math.round(98 * Math.max(0, n - 1) / 16))), to = cellXY(Math.min(99, d));
  const q = snap(t, k.count[0] + n * E16 + E16 * .999, E16 * .8);
  let [x, y] = t >= k.count[1] ? cellXY(99) : [lerp(from[0], to[0], q), lerp(from[1], to[1], q)];
  // the next page: the square moves with the push and lands on day 1 of page 2
  const pn = E(seg(t, k.next[0], k.next[1]));
  const n1 = cellXY(0);
  x = lerp(x, n1[0] + PAGE_DX, pn); y = lerp(y, n1[1], pn);
  return { x, y, sz: CELL, rot: 0, off: false };
}

// ---------- drawing: one page of the wall ----------
function drawPage(g, ox, t, filled, gridP, cam) {
  // paper of the page (only visible when the camera pulls out)
  if (cam.s < .999) { g.fillStyle = C.paper; g.fillRect(ox + 24, 24, W - 48, H - 48); }
  // grid lines grow linearly from the centre (the dot), ordered by distance
  g.lineWidth = 1.5 / Math.max(cam.s, .5); g.strokeStyle = C.grid;
  for (let i = 0; i <= 10; i++) {
    const d = Math.abs(i - 5) / 5, p = clamp(gridP * 1.6 - d * .6);
    if (p <= 0) continue;
    const x = GX + i * CELL, y = GY + i * CELL, hl = GS / 2 * p;
    g.beginPath(); g.moveTo(ox + x, GY + GS / 2 - hl); g.lineTo(ox + x, GY + GS / 2 + hl); g.stroke();
    g.beginPath(); g.moveTo(ox + GX + GS / 2 - hl, y); g.lineTo(ox + GX + GS / 2 + hl, y); g.stroke();
  }
  // days done: cells merge into one black mass, overdrawn 1 px at the seams
  g.fillStyle = C.ink;
  for (let k = 0; k < filled; k++) { const [x, y] = cellXY(k); g.fillRect(ox + x - .5, y - .5, CELL + 1, CELL + 1); }
}

// ---------- the giant numeral above the grid ----------
function numeral(t) {
  const k = K();
  if (t < k.result) return null;
  if (t < k.five) return { s: '100', label: 'le résultat', t0: k.result, cut: [k.cut100 - .25, k.cut100] };
  if (t < k.day1) return { s: '05:00', label: 'le réveil', t0: k.five, cut: [k.day1 - .25, k.day1 - .02] };
  if (t < k.day2cut) return { s: '1', label: 'jour', t0: k.day1, cut: [k.day2cut - .25, k.day2cut] };
  if (t < k.drop) return { s: '2', label: 'jour', t0: k.day2, cut: null };
  if (t < k.next[1]) return { s: String(dayNumber(t)), label: 'jour', t0: k.drop, cut: null, leave: k.pull[0], step: true };
  return { s: '1', label: 'jour', t0: k.next[1], cut: null };
}
function drawNumeral(g, t) {
  const N = numeral(t); if (!N) return;
  let size = 400; const base = 520;
  font(g, 800, size); const wN = tw(g, N.s); if (wN > W - 2 * M) { size = Math.floor(size * (W - 2 * M) / wN); font(g, 800, size); }
  // entrance: climbs in eased steps, one module at a time; counter changes rise in a 16th
  let p = N.step ? 1 : steps(t, N.t0 - E8, N.t0 + BEAT * .75, 4);
  if (N.step && t < K().count[1]) {
    const n = Math.floor(clamp((t - K().count[0]) / E16, 0, 16)); p = .55 + .45 * snap(t, K().count[0] + n * E16 + E16 * .5, E16 * .5);
  }
  const q = N.leave ? snap(t, N.leave + E8, E8) : 0;
  // knife cut: a red hairline crosses, then the numeral collapses to its midline
  let squash = 1, line = 0;
  if (N.cut && t >= N.cut[0]) { line = lin(t, N.cut[0], N.cut[0] + (N.cut[1] - N.cut[0]) * .5); squash = 1 - snap(t, N.cut[1], (N.cut[1] - N.cut[0]) * .5); }
  if (squash <= .001) return;
  const x = M - leftBearing(g, N.s) * 0;
  g.fillStyle = C.ink;
  g.save();
  g.translate(0, base - size * .36); g.scale(1, squash); g.translate(0, -(base - size * .36));
  reveal(g, N.s, x, base, size, p, q, .02);   // numerals have no descenders: clip at the baseline, clear of the grid
  g.restore();
  if (line > 0 && squash > .001) {
    g.strokeStyle = C.red; g.lineWidth = 3; const y = base - size * .36;
    g.beginPath(); g.moveTo(M - 10, y); g.lineTo(M - 10 + (W - 2 * M + 20) * line, y); g.stroke();
  }
  // label: small grey note above, rule over it
  font(g, 500, 22); g.fillStyle = C.mute;
  reveal(g, N.label, M, 132, 22, snap(t, N.t0, E8), q);
}

// ---------- notes rows (19–22 px, 1 px rule above) ----------
function notes(g, t, r) {
  const k = K();
  g.fillStyle = C.ink; g.fillRect(M, 96, (W - 2 * M) * E(seg(t, 0, .5)), 1);
  font(g, 500, 22); g.fillStyle = C.ink;
  reveal(g, 'programme · 100 jours', M + 336, 132, 22, snap(t, .5, E8));
  reveal(g, '10 × 10 · module 93,6', M + 672, 132, 22, snap(t, 1.0, E8));
  // under the grid: day counter and the grid readout
  const y = GY + GS + 46;
  g.fillStyle = C.ink; g.fillRect(M, GY + GS + 14, (W - 2 * M) * E(seg(t, .5, 1.5)), 1);
  font(g, 500, 22);
  const d = String(t >= k.next[1] ? 1 : Math.min(100, Math.max(0, t < k.riseEnd ? (t >= k.day1 ? 1 : 0) : dayNumber(t)))).padStart(3, '0');
  g.fillStyle = C.ink; reveal(g, `jour ${d} / 100`, M, y, 22, snap(t, 1.5, E8));
  g.fillStyle = r.off ? C.red : C.mute;
  reveal(g, r.off ? 'hors grille' : 'sur la grille', M + 672, y, 22, snap(t, 1.5, E8));
}

// ---------- subtitles: part of the layout (lead-in grey + statement bold) ----------
function wrapWords(g, words, maxW) {
  const rows = [[]]; let w = 0; const sp = tw(g, ' ');
  for (const wd of words) {
    const ww = tw(g, wd.w);
    if (rows[rows.length - 1].length && w + sp + ww > maxW) { rows.push([]); w = 0; }
    rows[rows.length - 1].push(wd); w += (w ? sp : 0) + ww;
  }
  return rows;
}
function drawSubs(g, t) {
  if (!TL) return;
  const top = GY + GS + 150, maxW = W - 2 * M;
  for (const L of TL.lines) {
    if (t < L.t0 - .2 || t > L.show_until + .3) continue;
    const q = snap(t, L.show_until + E8, E8);
    // lead-in = words up to the first period ("Jour 1."), set small and grey
    const iDot = L.words.findIndex(w => /\.$/.test(w.w));
    const lead = iDot >= 0 && iDot < L.words.length - 1 ? L.words.slice(0, iDot + 1) : [];
    const main = L.words.slice(lead.length);
    let y = top;
    if (lead.length) {
      font(g, 500, 36); g.fillStyle = C.mute; let x = M;
      for (const w of lead) { reveal(g, w.w, x, y, 36, snap(t, w.t0 + E16, E16), q); x += tw(g, w.w + ' '); }
      y += 82;
    } else y += 34;
    font(g, 700, 70); g.fillStyle = C.ink;
    for (const row of wrapWords(g, main, maxW)) {
      let x = M;
      for (const w of row) { reveal(g, w.w, x, y, 70, snap(t, w.t0 + E16, E16), q); x += tw(g, w.w + ' '); }
      y += 78;
    }
  }
}

// ---------- end card ----------
function endCard(g, t) {
  const k = K(); if (t < k.endWord) return;
  font(g, 800, 128); g.fillStyle = C.ink;
  reveal(g, 'Recommence.', M - 6, GY + GS + 250, 128, snap(t, k.endWord + E8, E8));
  font(g, 500, 22); g.fillStyle = C.mute;
  reveal(g, 'jour 001 · page 2', M, GY + GS + 320, 22, snap(t, k.endWord + BEAT, E8));
}

// ======================================================================
export function renderFilm(g, t) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = C.page; g.fillRect(0, 0, W, H);
  const k = K(), cam = camera(t), r = red(t);
  // world: the wall of pages (only drawn while the camera is out)
  apply(g, cam);
  const gridP = lin(t, k.gridIn[0], k.gridIn[1]);
  if (cam.s < .999) {
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 3; i++) {
      if (i === 0 && j === 0) continue;
      g.save(); g.translate(i * PAGE_DX, j * 2040); drawPage(g, 0, t, i === 1 && j === 0 ? 0 : 0, 1, cam); g.restore();
    }
  }
  drawPage(g, 0, t, filledUntil(t), gridP, cam);
  if (t >= k.next[0]) drawPage(g, PAGE_DX, t, 0, 1, cam);
  // the red square (signal colour: the only inexact thing)
  g.save(); g.translate(r.x + r.sz / 2, r.y + r.sz / 2); g.rotate(r.rot);
  g.fillStyle = C.red; g.fillRect(-r.sz / 2, -r.sz / 2, r.sz, r.sz); g.restore();
  // screen space: numeral, notes, subtitles, end card (the page layout)
  g.setTransform(1, 0, 0, 1, 0, 0);
  const inPage = 1 - E(seg(t, k.pull[0], k.pull[0] + E8)) + E(seg(t, k.next[1] - E8, k.next[1]));
  drawNumeral(g, t);
  if (inPage > .5) notes(g, t, r);
  drawSubs(g, t);
  endCard(g, t);
}

// ---------- sound events for the mixer ----------
export function buildEvents() {
  const k = K(), ev = [];
  const e = (t, type, extra = {}) => ev.push({ t: +t.toFixed(3), type, ...extra });
  e(0, 'paper'); e(0.5, 'rule');
  e(.5, 'clack'); e(1.0, 'clack'); e(1.5, 'clack'); e(k.toCell + BEAT, 'snap');
  for (let i = 0; i < 4; i++) e(k.result - E8 + i * (BEAT * .875 / 4), 'thunk', { g: .7 });
  e(k.cut100 - .25, 'knife'); e(k.five - E8, 'thunk'); e(k.five + .1, 'thunk', { g: .7 });
  e(k.day1 - .25, 'knife'); e(k.day1, 'thunkBig');
  e(k.fall, 'glide', { d: k.fallEnd - k.fall }); e(k.fallEnd, 'thump');
  e(k.day2cut - .25, 'knife'); e(k.day2, 'thunk');
  e(k.rise, 'glideUp', { d: k.riseEnd - k.rise }); e(k.riseEnd, 'snapBig');
  for (let n = 0; n < 16; n++) e(k.count[0] + n * E16 + E16, 'stamp', { g: .5 + .5 * n / 16 });
  e(k.count[1], 'thunkBig');
  e(k.pull[1], 'slide'); e(k.next[1], 'paper'); e(k.next[1], 'snapBig');
  e(k.endWord + E8, 'clackBig');
  if (TL) for (const L of TL.lines) for (const w of L.words) e(w.t0 + E16, 'clack', { g: .35 });
  return ev.sort((a, b) => a.t - b.t);
}

// texts on screen for readcheck
export function texts(t) { return []; }
