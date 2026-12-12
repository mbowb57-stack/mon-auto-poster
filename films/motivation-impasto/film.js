// « Recommence » — Impasto, palette knife. A grey knife-painted mountain; one red climber, the only colour.
// He falls, gets up; at the drop his climb re-lays the whole mountain in dawn colour, stroke by stroke.
// Plate units: 1080 x 3000 (the frame is 1080 x 1920; the camera moves inside the plate).
import { Impasto, Strokes, KNIFE, DAB, hex, shade } from './engine/impasto.js';
import { Ref, paintRef, rnd, seedRng } from './engine/plate.js';

const W = 1080, H = 1920, PW = 1080, PH = 3000, NEVER = 1e6;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const seg = (t, a, b) => clamp((t - a) / (b - a));
const ss = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const eio = x => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const eo = x => 1 - Math.pow(1 - clamp(x), 3);
const hash = n => { n = Math.sin(n * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); };
const P = pts => c => { c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); };
const lin = (x0, y0, x1, y1, stops) => c => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; };

// ---------------------------------------------------------------- timeline
let TL, CUE;
const T_RED = .1, T_LAY = .5, T_WALK = 2.5, T_STAND = 11.3, T_SUMMIT = 19.5;
let T_SLIP, T_DOWN, T_KNEEL, T_UP, T_DROP, T_END;

// ---------------------------------------------------------------- the path (switchbacks to the summit)
const PATH = [[540, 2520], [300, 2300], [720, 2040], [340, 1760], [700, 1480], [420, 1200], [640, 960], [500, 760], [600, 560]];
const SEGL = PATH.slice(1).map((p, i) => Math.hypot(p[0] - PATH[i][0], p[1] - PATH[i][1]));
const LTOT = SEGL.reduce((a, b) => a + b, 0);
function pathAt(s) {
  s = clamp(s, 0, LTOT);
  for (let i = 0; i < SEGL.length; i++) {
    if (s <= SEGL[i] || i === SEGL.length - 1) { const k = clamp(s / SEGL[i]), a = PATH[i], b = PATH[i + 1]; return { x: lerp(a[0], b[0], k), y: lerp(a[1], b[1], k), f: Math.sign(b[0] - a[0]) || 1 }; }
    s -= SEGL[i];
  }
}
const V1 = 42;                                 // walking speed before the fall (units/s)
let S_FALL, S_DOWN;
function climberS(t) {
  if (t < T_WALK) return 0;
  if (t < T_SLIP) return (t - T_WALK) * V1;
  if (t < T_DOWN) return S_FALL - 46 * eo(seg(t, T_SLIP, T_DOWN));
  if (t < T_DROP) return S_DOWN;
  return lerp(S_DOWN, LTOT - 8, eio(seg(t, T_DROP, T_SUMMIT)) * .25 + seg(t, T_DROP, T_SUMMIT) * .75);
}
// walk phase: one footfall per beat before the fall, one per 8th note on the climb
function walkPhase(t) {
  if (t < T_SLIP) return (t - T_WALK) / .5 * Math.PI;
  return (t - T_DROP) / .25 * Math.PI;
}

// ---------------------------------------------------------------- the climber (procedural strokes, fixed seeds)
const J = ['hip', 'sh', 'head', 'kA', 'fA', 'kB', 'fB', 'eA', 'hA', 'eB', 'hB'];
function poseWalk(ph, amp = 1) {
  const s = Math.sin(ph), c = Math.cos(ph), bob = -Math.abs(c) * .02;
  return {
    hip: [0, -.5 + bob], sh: [.1, -.82 + bob], head: [.15, -.95 + bob],
    fA: [.17 * s * amp, -.05 * Math.max(0, -c) * amp], fB: [-.17 * s * amp, -.05 * Math.max(0, c) * amp],
    kA: [.08 * s * amp + .06, -.26], kB: [-.08 * s * amp + .06, -.26],
    eA: [.1 - .07 * s * amp, -.62], hA: [.1 - .16 * s * amp, -.45], eB: [.1 + .07 * s * amp, -.62], hB: [.1 + .16 * s * amp, -.45],
  };
}
const POSE = {
  stand: { hip: [0, -.5], sh: [.03, -.83], head: [.05, -.97], fA: [.06, 0], fB: [-.06, 0], kA: [.05, -.26], kB: [-.04, -.26], eA: [.07, -.64], hA: [.08, -.46], eB: [-.04, -.64], hB: [-.05, -.46] },
  tilt: { hip: [.1, -.36], sh: [.42, -.56], head: [.55, -.62], fA: [-.12, -.02], fB: [.05, -.12], kA: [0, -.22], kB: [.2, -.3], eA: [.58, -.4], hA: [.7, -.3], eB: [.5, -.48], hB: [.66, -.42] },
  prone: { hip: [-.08, -.1], sh: [.26, -.09], head: [.4, -.11], fA: [-.46, -.03], fB: [-.42, -.06], kA: [-.28, -.05], kB: [-.26, -.08], eA: [.3, -.02], hA: [.42, -.02], eB: [.22, -.03], hB: [.36, 0] },
  push: { hip: [-.05, -.2], sh: [.25, -.3], head: [.38, -.33], fA: [-.42, -.03], fB: [-.38, -.05], kA: [-.22, -.04], kB: [-.2, -.06], eA: [.28, -.14], hA: [.3, 0], eB: [.22, -.15], hB: [.24, 0] },
  kneel: { hip: [-.02, -.3], sh: [.1, -.62], head: [.15, -.75], fA: [.22, 0], fB: [-.32, -.02], kA: [.2, -.26], kB: [-.04, -.03], eA: [.16, -.42], hA: [.2, -.3], eB: [.05, -.45], hB: [.12, -.32] },
};
const mixPose = (a, b, k) => { const o = {}; for (const j of J) o[j] = [lerp(a[j][0], b[j][0], k), lerp(a[j][1], b[j][1], k)]; return o; };
function poseAt(t) {
  if (t < T_WALK) return POSE.stand;
  if (t < T_SLIP) return mixPose(POSE.stand, poseWalk(walkPhase(t)), seg(t, T_WALK, T_WALK + .3));
  if (t < T_SLIP + .25) return mixPose(poseWalk(walkPhase(T_SLIP)), POSE.tilt, eo(seg(t, T_SLIP, T_SLIP + .25)));
  if (t < T_DOWN) return mixPose(POSE.tilt, POSE.prone, eio(seg(t, T_SLIP + .25, T_DOWN)));
  if (t < T_KNEEL - .6) return POSE.prone;
  if (t < T_KNEEL) return mixPose(POSE.prone, POSE.push, eio(seg(t, T_KNEEL - .6, T_KNEEL)));
  if (t < T_STAND) return mixPose(POSE.push, POSE.kneel, eio(seg(t, T_KNEEL, T_KNEEL + .5)));
  if (t < T_UP) return mixPose(POSE.kneel, POSE.stand, eio(seg(t, T_STAND, T_UP)));
  if (t < T_DROP) { const b = Math.sin((t - T_UP) * 3) * .006; const p = mixPose(POSE.stand, POSE.stand, 0); p.sh[1] += b; p.head[1] += b; p.head[0] += .03 * ss(seg(t, 12.6, 13.4)); return p; }
  if (t < T_SUMMIT) return mixPose(POSE.stand, poseWalk(walkPhase(t), 1.15), seg(t, T_DROP, T_DROP + .25));
  return mixPose(poseWalk(walkPhase(T_SUMMIT), 1.15), POSE.stand, eo(seg(t, T_SUMMIT, T_SUMMIT + .4)));
}
const RED = hex('#d42e26'), RED2 = hex('#a01e1c'), PANTS = hex('#2b2a36'), BOOT = hex('#18161a'), SKIN = hex('#c99472'), PACK = hex('#3c3644'), CAP = hex('#26242c');
function climber(out, t, x, y, Hh, f) {
  const p = poseAt(t), at = j => [x + p[j][0] * Hh * f, y + p[j][1] * Hh];
  const limb = (a, b, w, c, c2, seed, o = {}) => { const A = at(a), B = at(b); out.push({ x: (A[0] + B[0]) / 2, y: (A[1] + B[1]) / 2, ang: Math.atan2(B[1] - A[1], B[0] - A[0]), len: Math.hypot(B[0] - A[0], B[1] - A[1]) + w * .35, wid: w, c, c2: c2 || c, seed, type: KNIFE, hgt: 1.25, ...o }); };
  const dab = (j, dx, dy, l, w, c, seed) => { const A = at(j); out.push({ x: A[0] + dx * f, y: A[1] + dy, ang: 0, len: l, wid: w, c, seed, type: DAB, hgt: 1.3 }); };
  // back leg, back arm
  limb('hip', 'kB', Hh * .085, shade(PANTS, .75), null, 11); limb('kB', 'fB', Hh * .075, shade(PANTS, .75), null, 12);
  dab('fB', .03 * Hh, -Hh * .01, Hh * .1, Hh * .05, BOOT, 13);
  limb('sh', 'eB', Hh * .07, RED2, null, 14); limb('eB', 'hB', Hh * .06, RED2, null, 15);
  // backpack, then the jacket (the one coloured thing), then the head
  const S0 = at('sh'), H0 = at('hip'), ang = Math.atan2(H0[1] - S0[1], H0[0] - S0[0]), nx = Math.cos(ang + Math.PI / 2), ny = Math.sin(ang + Math.PI / 2);
  out.push({ x: lerp(S0[0], H0[0], .4) + nx * Hh * .1 * f, y: lerp(S0[1], H0[1], .4) + ny * Hh * .1 * f, ang, len: Hh * .26, wid: Hh * .15, c: PACK, c2: shade(PACK, .8), seed: 16, type: KNIFE, hgt: 1.2 });
  limb('sh', 'hip', Hh * .2, RED, RED2, 17, { taper: .25 });
  out.push({ x: lerp(S0[0], H0[0], .45) - nx * Hh * .05 * f, y: lerp(S0[1], H0[1], .45) - ny * Hh * .05 * f, ang, len: Hh * .26, wid: Hh * .05, c: hex('#f05a40'), seed: 18, type: KNIFE, alpha: .9, hgt: 1.3 });
  dab('head', 0, 0, Hh * .11, Hh * .12, SKIN, 19); dab('head', -.01 * Hh, -Hh * .045, Hh * .12, Hh * .065, CAP, 20);
  // front leg, front arm
  limb('hip', 'kA', Hh * .09, PANTS, null, 21); limb('kA', 'fA', Hh * .08, PANTS, null, 22);
  dab('fA', .03 * Hh, -Hh * .01, Hh * .11, Hh * .055, BOOT, 23);
  limb('sh', 'eA', Hh * .075, RED, null, 24); limb('eA', 'hA', Hh * .065, RED, null, 25);
}
const CH = 74;                                 // climber height in plate units
function climberAt(t) { const q = pathAt(climberS(t)); return { x: q.x, y: q.y, f: q.f }; }

// ---------------------------------------------------------------- painted plates
function buildSky() {
  const R = new Ref(PW, 1700, .5);
  R.fill(P([[0, 0], [PW, 0], [PW, 1700], [0, 1700]]), lin(0, 0, 0, 1700, [[0, '#1f2e62'], [.3, '#3d4c86'], [.55, '#8a76a4'], [.75, '#e3977a'], [.9, '#f6c27c'], [1, '#fbe0a4']]), { dir: -4, fallback: -4, group: 'sky', maxR: 40, jit: .07, detail: 2.2, aj: .3 });
  const cloud = (x, y, w, h, col, und) => R.fill(c => { c.ellipse(x, y, w, h, 0, 0, 7); c.ellipse(x - w * .55, y + h * .25, w * .6, h * .7, 0, 0, 7); c.ellipse(x + w * .6, y + h * .3, w * .55, h * .6, 0, 0, 7); }, lin(0, y - h, 0, y + h, [[0, col], [.65, col], [1, und]]), { dir: -3, fallback: -3, group: 'sky', maxR: 26, detail: 1.6, aj: .3 });
  cloud(230, 330, 210, 46, '#47507e', '#b07a8a'); cloud(860, 220, 240, 50, '#3e4878', '#a8708a'); cloud(760, 980, 200, 34, '#a586a2', '#f0a87e'); cloud(180, 1150, 170, 28, '#c08e98', '#f6be82');
  const st = paintRef(R, { R: [26, 13, 6.5, 3.2], T: 12, seed: 3, app: (x, y) => 1.6 + (1700 - y) / 1700 * .8 + hash(x * .3 + y) * .1 });
  return { strokes: st, ref: R, w: PW, h: 1700 };
}
const MTN = [[-100, PH], [-80, 2250], [110, 1800], [250, 1340], [420, 900], [600, 520], [760, 820], [900, 1250], [1070, 1660], [1190, PH]];
function buildLand() {
  const R = new Ref(PW, PH, .5);
  // far ranges, hazy violet
  R.fill(P([[-60, 1700], [-60, 1230], [90, 1110], [190, 1200], [300, 1060], [420, 1700]]), lin(0, 1060, 0, 1700, [[0, '#7c7aa6'], [1, '#9a8aa8']]), { dir: 20, fallback: 20, group: 'far1', maxR: 18, detail: 1.4 });
  R.fill(P([[700, 1700], [820, 1120], [930, 1010], [1010, 1100], [1140, 1000], [1140, 1700]]), lin(0, 1000, 0, 1700, [[0, '#6e6c9c'], [1, '#8c7e9e']]), { dir: -20, fallback: -20, group: 'far2', maxR: 18, detail: 1.4 });
  // the mountain: lit east face (warm ochre) / shadow west face (violet umber), split by the ridge
  const ridge = [[600, 520], [610, 900], [580, 1300], [640, 1800], [600, 2300], [650, PH]];
  R.fill(P([...MTN.slice(0, 6), ...ridge.slice(1)]), lin(0, 520, 0, PH, [[0, '#e7b07a'], [.3, '#c88656'], [.65, '#9c6446'], [1, '#6c4436']]), { dir: { fn: (x, y) => -1.05 }, follow: 6, group: 'lit', maxR: 34, detail: 1.3, jit: .08 });
  R.fill(P([[600, 520], ...MTN.slice(6), ...ridge.slice(1).reverse().slice(0, -1)]), lin(0, 520, 0, PH, [[0, '#8a6a8c'], [.4, '#5e4a6a'], [1, '#3c2e44']]), { dir: { fn: () => 1.1 }, follow: 6, group: 'shd', maxR: 34, detail: 1.3, jit: .08 });
  // strata: a few darker knife ledges across both faces
  for (const x of [R.ctx, R.idc]) { x.save(); x.beginPath(); P(MTN)(x); x.clip(); }
  for (let i = 0; i < 11; i++) {
    const y = 980 + i * 190 + hash(i) * 70, cx = 200 + hash(i + 3) * 680, w = 160 + hash(i + 7) * 220;
    R.line(c => { c.moveTo(cx - w / 2, y); c.lineTo(cx, y - 18 + hash(i + 9) * 36); c.lineTo(cx + w / 2, y + 14); }, i % 2 ? '#5a3a34' : '#7a5040', 8 + hash(i) * 6, { dir: 'edge', maxR: 5, group: 'strata' + i });
  }
  for (const x of [R.ctx, R.idc]) x.restore();
  // snow cap
  R.fill(P([[600, 520], [540, 640], [470, 800], [520, 780], [560, 850], [600, 800], [640, 860], [690, 790], [740, 830], [760, 820], [690, 650]]), lin(400, 0, 800, 0, [[0, '#fbf0dc'], [.5, '#f3dcc0'], [.55, '#b8a8c8'], [1, '#9c90b8']]), { dir: 'edge', fallback: 60, group: 'snow', maxR: 10, detail: .8 });
  // the path (pale, trodden), switchbacks
  R.line(c => { c.moveTo(PATH[0][0], PATH[0][1]); for (const p of PATH.slice(1)) c.lineTo(p[0], p[1]); }, '#d8bf96', 14, { dir: 'edge', maxR: 4, group: 'path', hgt: .8 });
  // foreground boulders
  R.fill(P([[-60, PH], [-60, 2620], [140, 2560], [330, 2700], [380, PH]]), lin(0, 2560, 0, PH, [[0, '#5a4038'], [1, '#2a2026']]), { dir: 30, fallback: 30, group: 'fg1', maxR: 30 });
  R.fill(P([[760, PH], [800, 2700], [980, 2600], [1140, 2650], [1140, PH]]), lin(0, 2600, 0, PH, [[0, '#4a3a44'], [1, '#221a22']]), { dir: -30, fallback: -30, group: 'fg2', maxR: 30 });
  return { ref: R, w: PW, h: PH };
}
function buildEnd() {
  const R = new Ref(PW, 420, 1);
  R.fill(P([[30, 40], [1050, 20], [1060, 390], [20, 400]]), lin(0, 0, 1080, 0, [[0, '#d9c2a0'], [1, '#cdb28c']]), { dir: 0, fallback: 0, group: 'band', maxR: 26, detail: 1.6, aj: .15 });
  R.text('Recommence.', 540, 255, '600 176px "Cormorant Garamond"', lin(0, 120, 0, 270, [[0, '#c42a22'], [1, '#961c1a']]), { dir: 'edge', fallback: 12, maxR: 5, group: 't' });
  const st = paintRef(R, { R: [26, 13, 6, 3, 1.8], T: 10, seed: 23, app: (x, y, lv) => lv < 2 ? x / 1080 * .45 : .5 + x / 1080 * .9 });
  return { strokes: st, ref: R, w: PW, h: 420 };
}

// ---------------------------------------------------------------- camera
const PEAK = [600, 520];
function camAt(t) {
  const c = climberAt(t);
  let x = 540, y, z;
  if (t < 7) { z = lerp(1.5, 1.25, ss(seg(t, T_WALK, 7))); y = c.y - 170; x = lerp(540, c.x, .3); }
  else if (t < 8) { const k = eio(seg(t, 7, 8)); z = lerp(1.25, 1.7, k); y = c.y - lerp(170, 60, k); x = lerp(540, c.x, .3 + .3 * k); }
  else if (t < 13) { z = 2.3 + .08 * seg(t, 8, 13); y = c.y - 60; x = c.x; }
  else if (t < T_DROP) { const k = eio(seg(t, 13, 14)); z = lerp(2.38, 2.9, k); y = c.y - 50; x = c.x; }
  else { const k = eio(seg(t, T_DROP, 17.6)); z = lerp(2.9, 1, k); y = lerp(c.y - 50, 960, k); x = lerp(c.x, 540, k); }
  const hw = W / 2 / z, hh = H / 2 / z;
  return { x: clamp(x, hw, PW - hw), y: clamp(y, hh, PH - hh), zoom: z, rot: 0 };
}

// ---------------------------------------------------------------- sound events (exported for the mix)
function buildEvents() {
  const ev = [{ t: T_RED, type: 'dab' }];
  for (let k = 0; k < 5; k++) ev.push({ t: +(T_LAY + k * .32).toFixed(3), type: 'scrape', g: 1 - k * .12 });
  for (let t = T_WALK; t < T_SLIP - .01; t += .5) ev.push({ t: +t.toFixed(3), type: 'step', g: .7 });
  ev.push({ t: T_SLIP, type: 'slip' }, { t: T_DOWN - .05, type: 'thud' }, { t: T_KNEEL - .6, type: 'gravel' }, { t: T_STAND, type: 'gravel' }, { t: T_UP - .1, type: 'step', g: .6 });
  for (let t = T_DROP; t < T_SUMMIT - .01; t += .25) ev.push({ t: +t.toFixed(3), type: 'step', g: .5 });
  for (let k = 0; k < 12; k++) ev.push({ t: +(T_DROP + k * .25).toFixed(3), type: 'scrape', g: .55 + .03 * k });
  ev.push({ t: T_END - .25, type: 'scrapeBig' }, { t: T_END, type: 'scrape', g: .9 });
  return ev.sort((a, b) => a.t - b.t);
}

// ---------------------------------------------------------------- frame
let E, PL = {}, dyn, octx, revOf;
const POST_GREY = { expo: 1.0, sat: 1, contrast: 1.05, vig: .32, spec: .26, shin: 26, lift: [.02, .02, .03], ground: [.84, .8, .72], weave: .14 };
const POST_WARM = { expo: 1.03, sat: 1.08, contrast: 1.05, vig: .26, spec: .28, shin: 26, ground: [.84, .8, .72], weave: .14 };
export async function setup(canvas, over, tl) {
  TL = tl; CUE = tl.cue;
  T_SLIP = CUE.fall; T_DOWN = CUE.fall + .5; T_KNEEL = 10.8; T_UP = CUE.rise; T_DROP = CUE.drop; T_END = CUE.end;
  S_FALL = (T_SLIP - T_WALK) * V1; S_DOWN = S_FALL - 46;
  E = new Impasto(canvas, { W, H, ss: 1.5 }); dyn = new Strokes(2048);
  octx = over.getContext('2d');
  // the colour wave starts at the climber when the drop lands and runs up to the summit
  const c0 = pathAt(S_DOWN), Z = 950;
  revOf = (x, y) => Math.hypot(x - c0.x, (y - c0.y) * 1.25) / Z;
  const sky = buildSky();
  const land = buildLand();
  const lst = paintRef(land.ref, { R: [30, 15, 7.5, 3.6, 2], T: 12, seed: 5, rev: (x, y) => revOf(x, y) + hash(x * .13 + y) * .1,
    app: (x, y, lv) => clamp((PH - y) / 1100, 0, 3) * 1.4 + lv * .22 + hash(x + y * .7) * .12 });
  // sky strokes reveal with the same wave
  const sa = sky.strokes.a; for (let i = 0; i < sky.strokes.n; i++) { const o = i * 20; sa[o + 13] = revOf(sa[o], sa[o + 1]) + hash(i) * .1; }
  const up = (st, r, w, h) => ({ b: E.batch(st.data()), tex: E.texture(r.ctx.canvas), w, h });
  PL.sky = up(sky.strokes, sky.ref, PW, 1700); PL.land = up(lst, land.ref, PW, PH);
  const end = buildEnd(); PL.end = up(end.strokes, end.ref, PW, 420);
  window.DUR = CUE.dur; window.EV = buildEvents();
  return frame;
}
function plate(pl, o, lay) {
  // underpainting fades in once the knife has passed (no canvas peeking between finished strokes)
  const ua = lay === undefined ? 1 : seg(o.t, lay.a, lay.b);
  if (ua > 0) E.under(pl.tex, pl.w, pl.h, { ...o, alpha: (o.alpha ?? 1) * ua, M: o.M });
  E.draw(pl.b, { ...o, appDur: o.appDur ?? .18 });
}
function frame(t) {
  const cam = camAt(t);
  const post = t < T_DROP ? POST_GREY : POST_WARM;
  E.begin([.84, .8, .72]);
  const o = { t, cam, grey: 1, reveal: t < T_DROP ? NEVER : T_DROP, revDur: .22, revC: [pathAt(S_DOWN).x, pathAt(S_DOWN).y, 950 * 1.6 / 1.25] };   // under() measures (dx, 1.6 dy)
  plate(PL.sky, { ...o, appear: T_LAY }, { a: 2.6, b: 3.2 });
  // the sun rises behind the far range after the colour reaches it
  if (t > 15.4) {
    const k = eo(seg(t, 15.4, 19.5)), sy = lerp(1330, 1080, k), sx = 860;
    for (let i = 0; i < 6; i++) dyn.push({ x: sx + (hash(i) - .5) * 30, y: sy + (hash(i + 4) - .5) * 30, ang: hash(i + 9) * 3, len: 120 - i * 8, wid: 110 - i * 8, c: hex(i % 2 ? '#ffd98a' : '#fff0c0'), c2: hex('#f6b85a'), seed: 70 + i, type: DAB, hgt: 1.2, alpha: .95 });
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; dyn.push({ x: sx + Math.cos(a) * 120, y: sy + Math.sin(a) * 120, ang: a + Math.PI / 2, len: 90, wid: 34, c: hex('#f8c070'), seed: 80 + i, type: KNIFE, alpha: .35 * k, hgt: .6 }); }
    E.drawNow(dyn.data(), { t, cam, grey: 0, run: .2 }); dyn.clear();
  }
  plate(PL.land, { ...o, appear: T_LAY }, { a: 1.6, b: 3.4 });
  // the climber: a single red knife stroke first, then the whole figure, always in colour
  const c = climberAt(t);
  if (t >= T_RED) {
    climber(dyn, t, c.x, c.y, CH, c.f);
    const n = dyn.n; for (let i = 0; i < n; i++) dyn.a[i * 20 + 14] = (dyn.a[i * 20 + 11] === 17 ? 0 : .25 + (i % 5) * .06);
    E.drawNow(dyn.data(), { t, cam, grey: 0, run: 0, appear: T_RED, appDur: .2 }); dyn.clear();
  }
  // end: a band scraped back to the ground, the title laid in with the knife
  if (t > T_END - .25) plate(PL.end, { t, cam, M: [1, 0, 0, 1, 0, 1140], grey: 0, appear: T_END - .25, appDur: .16, run: .6 }, { a: T_END + 1.4, b: T_END + 1.8 });
  // raking light at the summit: the light drops to a grazing angle, then settles
  const rk = ss(seg(t, 16.6, 18)) * (1 - ss(seg(t, 19.2, 21)));
  const pp = { ...post, light: [lerp(-.55, -.95, rk), lerp(-.6, -.2, rk), lerp(.7, .22, rk)], norm: lerp(3.2, 4.6, rk), spec: lerp(post.spec, .4, rk), lightCol: [1, lerp(.97, .88, rk), lerp(.9, .72, rk)] };
  E.finish(pp);
  words(t);
}

// ---------------------------------------------------------------- subtitles (crisp serif on the overlay)
const env = (t, a, b) => clamp((t - a) / (b - a));
function words(t) {
  octx.clearRect(0, 0, W, H);
  octx.textBaseline = 'alphabetic'; octx.textAlign = 'left';
  for (const L of TL.lines) {
    if (t < L.t0 - .1 || t > L.show_until + .25) continue;
    const out = env(t, L.show_until, L.show_until + .25);
    octx.font = '600 66px "Cormorant Garamond"';
    const M = 80, rows = [[]]; let w = 0; const sp = octx.measureText(' ').width;
    for (const wd of L.words) { const ww = octx.measureText(wd.w).width; if (rows[rows.length - 1].length && w + sp + ww > W - 2 * M) { rows.push([]); w = 0; } rows[rows.length - 1].push(wd); w += (w ? sp : 0) + ww; }
    let y = H - 330 - (rows.length - 1) * 74;
    for (const row of rows) {
      const rw = row.reduce((a, wd, i) => a + octx.measureText(wd.w).width + (i ? sp : 0), 0);
      let x = (W - rw) / 2;
      for (const wd of row) {
        const u = env(t, wd.t0, wd.t0 + .16);
        if (u > 0) {
          octx.globalAlpha = (1 - out) * u;
          octx.shadowColor = 'rgba(20,14,18,.85)'; octx.shadowBlur = 18; octx.shadowOffsetY = 2;
          octx.fillStyle = '#fbf1dc'; octx.fillText(wd.w, x, y + (1 - eo(u)) * 10);
          octx.shadowBlur = 0; octx.shadowOffsetY = 0;
        }
        x += octx.measureText(wd.w + ' ').width;
      }
      y += 74;
    }
  }
  octx.globalAlpha = 1;
  if (t > T_END + 1.0) {
    const u = env(t, T_END + 1.0, T_END + 1.5);
    octx.globalAlpha = u; octx.font = '600 50px "Cormorant Garamond"'; octx.textAlign = 'center';
    octx.shadowColor = 'rgba(20,14,18,.8)'; octx.shadowBlur = 14;
    octx.fillStyle = '#fbf1dc'; octx.fillText('Jour 1. Demain.', W / 2, 1720);
    octx.shadowBlur = 0; octx.globalAlpha = 1;
  }
}
