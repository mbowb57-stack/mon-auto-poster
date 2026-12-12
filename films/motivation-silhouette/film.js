// « Recommence » — Silhouette Rhythm, 1080×1920, 30 fps. One runner at sunrise.
// Silhouettes are drawn into three 2D layers (F silhouettes, R reflections, X water light), composited by sky.js.
// Everything is a function of t. Subject time freezes on the key beats; the sky and the sun keep rising.
(async function () {
const TL = await (await fetch('timeline.json')).json();
const CUE = TL.cue;
const W = innerWidth, H = innerHeight;
const DUR = CUE.dur, B = CUE.beat, PI = Math.PI;
window.DUR = DUR;
const G = document.getElementById('g'); G.width = W; G.height = H;
const O = document.getElementById('o'); O.width = W; O.height = H;
const octx = O.getContext('2d');
function layer() { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }
const LF = layer(), LR = layer(), LX = layer();
const fctx = LF.getContext('2d'), rctx = LR.getContext('2d'), xctx = LX.getContext('2d');
const draw = SKY.make(G);

// ------------------------------------------------------------------ easing
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, u) => a + (b - a) * u;
const eio = x => { x = cl(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const eout = x => 1 - Math.pow(1 - cl(x), 3);
const eback = x => { x = cl(x); const c1 = 2.0, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const env = (t, a, b) => cl((t - a) / (b - a));
function rng(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }

// ------------------------------------------------------------------ key times
const T_FALL = CUE.fall, T_IMPACT = CUE.fall + .25, FREEZE1 = [T_IMPACT + .2, T_IMPACT + 1.7];   // freeze once the drops are in the air
const T_KNEEL = 11.0, T_STAND = CUE.rise, T_SET = 13.0, T_DROP = CUE.drop;
const T_TAKEOFF = 17.0, T_APEX = 17.5, FREEZE2 = [17.5, 18.5], T_LAND = 19.0, T_CALM = CUE.calm, T_END = CUE.end;
// subject time: stops inside the freezes
function subj(t) {
  if (t > FREEZE2[1]) t -= FREEZE2[1] - FREEZE2[0]; else if (t > FREEZE2[0]) t = FREEZE2[0];
  if (t > FREEZE1[1]) t -= FREEZE1[1] - FREEZE1[0]; else if (t > FREEZE1[0]) t = FREEZE1[0];
  return t;
}
const S = t => subj(t);                                     // shorthand
const sFreeze2 = S(FREEZE2[0]);

// ------------------------------------------------------------------ gait: jog (2 steps/s, on the beat) and sprint (4 steps/s)
const STANCE = .38;
const JOG = { P: 1.0, A: .45, lift: .34, lean: .17, bob: .035, arm: .55 };
const SPRINT = { P: .5, A: .72, lift: .55, lean: .30, bob: .045, arm: 1.0 };
const vOf = g => 2 * g.A / (STANCE * g.P);
// segments in subject time: [s0, s1, kind, gait]; position and phase are integrated over them
const sTO = S(T_TAKEOFF), sLand = S(T_LAND);
const SEGS = [
  [0, S(T_FALL), 'run', JOG],
  [S(T_FALL), S(T_IMPACT), 'fall', null],
  [S(T_IMPACT), S(T_DROP), 'still', null],
  [S(T_DROP), sTO, 'run', SPRINT],
  [sTO, sLand, 'jump', null],
  [sLand, S(T_CALM), 'run', SPRINT],
  [S(T_CALM), S(DUR) + 1, 'run', JOG],
];
// runner world x (hip) at subject time s, integrated in small steps
const XS = [], DT = 1 / 240;
(function () {
  let x = 0;
  for (let s = 0; s <= S(DUR) + 1; s += DT) {
    XS.push(x);
    const sg = SEGS.find(g => s >= g[0] && s < g[1]);
    let v = 0;
    if (sg[2] === 'run') v = vOf(sg[3]);
    else if (sg[2] === 'fall') v = 3.2 * (1 - (s - sg[0]) / (sg[1] - sg[0]));
    else if (sg[2] === 'jump') v = vOf(SPRINT) * .55;
    x += v * DT;
  }
})();
const rx = s => XS[Math.min(XS.length - 1, Math.max(0, Math.round(s / DT)))];
function segAt(s) { return SEGS.find(g => s >= g[0] && s < g[1]) || SEGS[SEGS.length - 1]; }
// run phase: 0 at the start of each run segment, so footfalls land on the beat
function phase(s) { const g = segAt(s); return (s - g[0]) / g[3].P; }

// ------------------------------------------------------------------ the human, in local metres (y up, facing +x)
const LEN = { thigh: .46, shin: .46, ankle: .07 };
function ik(hip, ankle, kneeFwd = 1) {
  const dx = ankle[0] - hip[0], dy = ankle[1] - hip[1];
  let d = Math.hypot(dx, dy); const a = LEN.thigh, b = LEN.shin;
  d = Math.min(d, a + b - 1e-3);
  const ang = Math.atan2(dy, dx), cA = cl((a * a + d * d - b * b) / (2 * a * d), -1, 1);
  const th = ang + kneeFwd * Math.acos(cA);
  return [hip[0] + Math.cos(th) * a, hip[1] + Math.sin(th) * a];
}
function runPose(g, ph) {
  const J = { feet: [], knees: [], elbows: [], hands: [] };
  const bob = g.bob * Math.cos(4 * PI * ph);
  J.hip = [0, .93 - bob];
  for (let i = 0; i < 2; i++) {
    const u = ((ph + i * .5) % 1 + 1) % 1;
    let fx, fy;
    if (u < STANCE) { fx = g.A - 2 * g.A * (u / STANCE); fy = 0; }
    else { const w = (u - STANCE) / (1 - STANCE); fx = lerp(-g.A, g.A, eio(w)) - .35 * g.A * Math.sin(PI * w); fy = g.lift * Math.pow(Math.sin(PI * w), 1.3); }
    const ankle = [fx, fy + LEN.ankle];
    J.feet.push(ankle); J.knees.push(ik(J.hip, ankle, 1));
  }
  const L = g.lean;
  J.shoulder = [J.hip[0] + Math.sin(L) * .52, J.hip[1] + Math.cos(L) * .52];
  J.head = [J.shoulder[0] + Math.sin(L + .12) * .25, J.shoulder[1] + Math.cos(L + .12) * .25];
  for (let i = 0; i < 2; i++) {
    const sw = -g.arm * (J.feet[i][0] / g.A);                 // arm opposite to the leg
    const ua = -PI / 2 + L + sw * .9, fa = ua + 1.75;
    const el = [J.shoulder[0] + Math.cos(ua) * .29, J.shoulder[1] + Math.sin(ua) * .29];
    J.elbows.push(el); J.hands.push([el[0] + Math.cos(fa) * .27, el[1] + Math.sin(fa) * .27]);
  }
  return J;
}
// hand-keyed poses (body origin = hip x at the start of the move)
const P = {
  trip:  { hip: [.35, .78], shoulder: [.80, 1.02], head: [1.03, 1.14], knees: [[.62, .45], [.0, .62]], feet: [[.45, .07], [-.42, .52]], elbows: [[1.0, .86], [.95, .78]], hands: [[1.22, .78], [1.15, .66]] },
  prone: { hip: [.75, .16], shoulder: [1.27, .24], head: [1.52, .30], knees: [[.3, .10], [.32, .14]], feet: [[-.14, .12], [-.12, .2]], elbows: [[1.38, .10], [1.30, .08]], hands: [[1.62, .05], [1.56, .04]] },
  kneel: { hip: [.72, .56], shoulder: [.88, 1.08], head: [.97, 1.32], knees: [[.68, .06], [1.08, .50]], feet: [[.26, .07], [1.10, .07]], elbows: [[1.02, .84], [.98, .86]], hands: [[1.10, .60], [1.06, .62]] },
  stand: { hip: [.78, .95], shoulder: [.82, 1.47], head: [.85, 1.72], knees: [[.78, .51], [.86, .50]], feet: [[.72, .07], [.92, .07]], elbows: [[.74, 1.18], [.90, 1.17]], hands: [[.76, .92], [.95, .92]] },
  set:   { hip: [.70, .80], shoulder: [.98, 1.26], head: [1.12, 1.47], knees: [[1.02, .50], [.42, .40]], feet: [[1.0, .07], [.12, .12]], elbows: [[1.18, 1.06], [.74, 1.06]], hands: [[1.34, 1.18], [.62, .84]] },
  apex:  { hip: [0, 1.95], shoulder: [.16, 2.47], head: [.24, 2.71], knees: [[.46, 1.88], [-.32, 1.62]], feet: [[.90, 1.80], [-.62, 1.86]], elbows: [[.38, 2.62], [-.10, 2.66]], hands: [[.52, 2.86], [-.16, 2.92]] },
};
function mixJ(a, b, u) {
  const m = (p, q) => [lerp(p[0], q[0], u), lerp(p[1], q[1], u)];
  return { hip: m(a.hip, b.hip), shoulder: m(a.shoulder, b.shoulder), head: m(a.head, b.head),
    knees: a.knees.map((k, i) => m(k, b.knees[i])), feet: a.feet.map((k, i) => m(k, b.feet[i])),
    elbows: a.elbows.map((k, i) => m(k, b.elbows[i])), hands: a.hands.map((k, i) => m(k, b.hands[i])) };
}
const shiftJ = (J, dx, dy = 0) => mixJ(J, J, 0) && (() => { const o = mixJ(J, J, 0); for (const k of ['hip', 'shoulder', 'head']) o[k] = [o[k][0] + dx, o[k][1] + dy]; for (const k of ['knees', 'feet', 'elbows', 'hands']) o[k] = o[k].map(p => [p[0] + dx, p[1] + dy]); return o; })();

// pose and world x of the runner at film time t
function runner(t) {
  const s = S(t), g = segAt(s), x = rx(s);
  if (g[2] === 'run') {
    let J = runPose(g[3], phase(s));
    // ease out of the set pose into the sprint, and out of the landing
    if (g[3] === SPRINT && s - g[0] < .22 && g[0] === S(T_DROP)) J = mixJ(shiftJ(P.set, -.7), J, eout((s - g[0]) / .22));
    if (g[0] === sLand && s - g[0] < .2) J = mixJ(shiftJ(P.apex, 0, -.9), J, eout((s - g[0]) / .2));
    return { x, J };
  }
  if (g[2] === 'fall') {
    const x0 = rx(g[0]), u = (s - g[0]) / (g[1] - g[0]);
    const J0 = runPose(JOG, phase(g[0] - 1e-6));
    const J = u < .45 ? mixJ(J0, P.trip, eio(u / .45)) : mixJ(P.trip, P.prone, eio((u - .45) / .55));
    return { x: x0, J };
  }
  if (g[2] === 'still') {
    const x0 = rx(S(T_FALL));
    let J = P.prone;
    if (t >= T_KNEEL) J = mixJ(P.prone, P.kneel, eback(env(t, T_KNEEL, T_KNEEL + .45)));
    if (t >= T_STAND) J = mixJ(P.kneel, P.stand, eback(env(t, T_STAND, T_STAND + .4)));
    if (t >= T_SET) J = mixJ(P.stand, P.set, eback(env(t, T_SET, T_SET + .3)));
    return { x: x0, J };
  }
  // jump: takeoff → apex (frozen) → landing, hip on a parabola
  const u = (s - g[0]) / (g[1] - g[0]), ua = (sFreeze2 - g[0]) / (g[1] - g[0]);
  const Jto = runPose(SPRINT, phase(g[0] - 1e-6));
  const J = u < ua ? mixJ(Jto, shiftJ(P.apex, 0, -1.0), eout(u / ua)) : mixJ(shiftJ(P.apex, 0, -1.0), shiftJ(runPose(SPRINT, 0), 0, 0), eio((u - ua) / (1 - ua)));
  const hy = 1.0 * Math.sin(PI * cl(u));
  return { x, J: shiftJ(J, 0, hy) };
}

// ------------------------------------------------------------------ drawing the figure (one black shape)
function capsule(ctx, a, b, r1, r2) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1e-6, nx = -dy / d, ny = dx / d;
  ctx.beginPath();
  ctx.moveTo(a[0] + nx * r1, a[1] + ny * r1); ctx.lineTo(b[0] + nx * r2, b[1] + ny * r2);
  ctx.lineTo(b[0] - nx * r2, b[1] - ny * r2); ctx.lineTo(a[0] - nx * r1, a[1] - ny * r1); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(a[0], a[1], r1, 0, 2 * PI); ctx.fill();
  ctx.beginPath(); ctx.arc(b[0], b[1], r2, 0, 2 * PI); ctx.fill();
}
function human(ctx, J) {
  ctx.fillStyle = '#000';
  for (let i = 0; i < 2; i++) {
    capsule(ctx, J.hip, J.knees[i], .085, .062);
    capsule(ctx, J.knees[i], J.feet[i], .058, .04);
    // foot: a short wedge forward of the ankle
    const f = J.feet[i]; capsule(ctx, [f[0] - .04, f[1] - .04], [f[0] + .17, f[1] - .055], .04, .028);
    capsule(ctx, J.shoulder, J.elbows[i], .05, .042);
    capsule(ctx, J.elbows[i], J.hands[i], .04, .032);
    ctx.beginPath(); ctx.arc(J.hands[i][0], J.hands[i][1], .045, 0, 2 * PI); ctx.fill();
  }
  capsule(ctx, J.hip, J.shoulder, .14, .165);                 // torso
  capsule(ctx, J.shoulder, J.head, .055, .05);               // neck
  ctx.save(); ctx.translate(J.head[0], J.head[1] + .03); ctx.rotate(-.15);
  ctx.beginPath(); ctx.ellipse(0, 0, .115, .128, 0, 0, 2 * PI); ctx.fill(); ctx.restore();
}

// ------------------------------------------------------------------ camera (level pinhole over flat water)
const Z = 16;
function project(cam, x, y, z) {
  const zz = Math.max(.05, z), fpx = cam.f * H;
  return [W / 2 + ((x - cam.cx) / zz - cam.yaw) * fpx, cam.hor * H + ((cam.ch - y) / zz) * fpx, fpx / zz];
}
function both(cam, x, z, fn) {
  const p = project(cam, x, 0, z), sc = p[2], wl = p[1];
  for (const [ctx, refl] of [[fctx, false], [rctx, true]]) {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.beginPath();
    if (refl) ctx.rect(-10, wl, W + 20, H - wl + 20); else ctx.rect(-10, -10, W + 20, wl + 10);
    ctx.clip();
    ctx.setTransform(sc, 0, 0, refl ? sc : -sc, p[0], p[1]);
    fn(ctx); ctx.restore();
  }
}
// shots
function camAt(t) {
  const s = S(t);
  if (t < 3.0) return { f: 2.6, hor: .60, ch: 1.1, cx: rx(s), yaw: 0 };
  if (t < 8.0) return { f: 1.5, hor: .56, ch: 1.2, cx: rx(s) - 2.0 - .35 * (t - 3), yaw: .11 };
  if (t < 13.0) {
    const xc = rx(S(T_IMPACT)) + .9, f = lerp(2.0, 2.35, eio(env(t, 11.0, 13.0)));
    return { f, hor: .58, ch: 1.0, cx: xc + Z * .02, yaw: .02 };
  }
  if (t < 14.0) { const xc = rx(S(T_IMPACT)) + .9; return { f: 3.3, hor: .56, ch: .9, cx: xc + .2, yaw: 0 }; }
  if (t < T_CALM) {
    const orbit = eio(env(t, FREEZE2[0], FREEZE2[1])) - eio(env(t, FREEZE2[1], FREEZE2[1] + .5));
    return { f: 2.8 + .35 * orbit, hor: .63, ch: 1.1, cx: rx(s) + .4, yaw: -.005 };
  }
  return { f: 1.25, hor: .54, ch: 1.3, cx: rx(S(T_CALM)) + 4.0, yaw: 0 };
}

// ------------------------------------------------------------------ water light: ripples at footfalls, droplets
const FOOT = [];       // [subject time, world x]
(function () {
  for (const g of SEGS) {
    if (g[2] !== 'run') continue;
    for (let k = 0; ; k++) {
      const s = g[0] + k * g[3].P / 2; if (s >= g[1]) break;
      const J = runPose(g[3], k / 2), i = k % 2;
      FOOT.push([s, rx(s) + J.feet[i][0]]);
    }
  }
})();
function ring(cam, x, z, r, a) {
  const p = project(cam, x, 0, z), rxp = r * p[2], ryp = rxp * Math.max(.06, cam.ch / z * 1.4);
  if (a <= .01 || rxp < 1) return;
  xctx.strokeStyle = `rgba(255,255,255,${a})`; xctx.lineWidth = Math.max(1.5, rxp * .05);
  xctx.beginPath(); xctx.ellipse(p[0], p[1], rxp, ryp, 0, 0, 2 * PI); xctx.stroke();
  rctx.strokeStyle = `rgba(0,0,0,${a * .7})`; rctx.lineWidth = Math.max(1.5, rxp * .04);
  rctx.beginPath(); rctx.ellipse(p[0], p[1] + ryp * .25, rxp * .96, ryp * .9, 0, 0, 2 * PI); rctx.stroke();
}
// splashes: deterministic drops (world metres), frozen with subject time
function splash(cam, s, s0, x0, n, power, seed) {
  const age = s - s0; if (age < 0 || age > 1.4) return;
  const r = rng(seed);
  xctx.fillStyle = '#fff';
  for (let i = 0; i < n; i++) {
    const vx = (r() - .4) * 3.4 * power, vy = (1.0 + r() * 3.0) * power, sz = .02 + r() * .035;
    const x = x0 + vx * age, y = vy * age - 4.9 * age * age;
    if (y < 0) continue;
    const p = project(cam, x, y, Z - .2 + r() * .4), rad = Math.max(1.2, sz * p[2]);
    xctx.globalAlpha = .9 * (1 - age / 1.4);
    xctx.beginPath(); xctx.arc(p[0], p[1], rad, 0, 2 * PI); xctx.fill();
  }
  xctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ type (overlay): cream on the dark lower water
const CREAM = '#FFF6DC', M = 72;
function words(t) {
  octx.clearRect(0, 0, W, H);
  octx.fillStyle = CREAM; octx.textBaseline = 'alphabetic';
  for (const L of TL.lines) {
    if (t < L.t0 - .1 || t > L.show_until + .2) continue;
    const out = env(t, L.show_until, L.show_until + .2);
    octx.font = '600 60px "Barlow Condensed"';
    // wrap into rows that fit the frame
    const rows = [[]]; let w = 0; const sp = octx.measureText(' ').width;
    for (const wd of L.words) { const ww = octx.measureText(wd.w).width; if (rows[rows.length - 1].length && w + sp + ww > W - 2 * M) { rows.push([]); w = 0; } rows[rows.length - 1].push(wd); w += (w ? sp : 0) + ww; }
    let y = H - 250 - (rows.length - 1) * 66;
    for (const row of rows) {
      let x = M;
      for (const wd of row) {
        const u = env(t, wd.t0, wd.t0 + .13);                 // each word lands on its time
        if (u > 0) { octx.globalAlpha = (1 - out); octx.fillText(wd.w, x, y + (1 - eback(u)) * 22); }
        x += octx.measureText(wd.w + ' ').width;
      }
      y += 66;
    }
    octx.globalAlpha = 1;
  }
  if (t >= T_END) {
    const u = env(t, T_END, T_END + .13);
    octx.font = '150px Anton'; octx.fillStyle = CREAM;
    octx.fillText('RECOMMENCE.', M - 4, H - 300 + (1 - eback(u)) * 30);
    const u2 = env(t, T_END + B, T_END + B + .13);
    if (u2 > 0) { octx.font = '600 46px "Barlow Condensed"'; octx.fillText('Jour 1. Demain.', M, H - 220 + (1 - eback(u2)) * 16); }
  }
}

// ------------------------------------------------------------------ frame
window.render = function (t) {
  for (const c of [fctx, rctx, xctx]) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); }
  const s = S(t), cam = camAt(t), R = runner(t);
  // ripples from recent footfalls (subject time)
  for (const [s0, fx] of FOOT) {
    const age = s - s0; if (age < 0 || age > 1.6) continue;
    ring(cam, fx, Z, .12 + .9 * age, .55 * (1 - age / 1.6));
  }
  // impact ring, takeoff and landing rings
  for (const [s0, x0, big] of [[S(T_IMPACT), rx(S(T_FALL)) + 1.1, 1.6], [sTO, rx(sTO), 1.0], [sLand, rx(sLand) + .4, 1.3]]) {
    const age = s - s0; if (age < 0 || age > 2.5) continue;
    ring(cam, x0, Z, .2 + big * age, .7 * (1 - age / 2.5)); ring(cam, x0, Z, .1 + big * .6 * age, .5 * (1 - age / 2.5));
  }
  splash(cam, s, S(T_IMPACT) - .02, rx(S(T_FALL)) + 1.1, 90, 1.25, 11);
  splash(cam, s, sTO, rx(sTO) - .1, 30, .7, 23);
  splash(cam, s, sLand, rx(sLand) + .4, 45, .85, 37);
  // the water darkens towards the camera, so the cream type reads on it
  { rctx.setTransform(1, 0, 0, 1, 0, 0); const gr = rctx.createLinearGradient(0, H - 620, 0, H);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.55, 'rgba(0,0,0,.42)'); gr.addColorStop(1, 'rgba(0,0,0,.7)');
    rctx.fillStyle = gr; rctx.fillRect(0, H - 620, W, 620); }
  // the runner (outside the frame after he leaves it: nothing to draw)
  both(cam, R.x, Z, ctx => human(ctx, R.J));
  // sky: the colour rises from violet to gold, the sun climbs; both keep going in the freezes
  const k = t / DUR;
  const pulse = Math.max(0, 1 - ((t % B) / .18)) * (t >= T_DROP && t < T_CALM ? .6 : 0);
  draw({ T: s, hor: cam.hor * H, fpx: cam.f * H, yaw: cam.yaw, cx: cam.cx, ch: cam.ch,
    sun: [0, .012 + .05 * k], sunR: .062, ph: 1 - .95 * k, pulse, flash: Math.max(0, 1 - Math.abs(t - FREEZE2[0]) / .12) * .8,
    rays: 1, vs: 1.5 }, [LF, LR, LX]);
  words(t);
};

// ------------------------------------------------------------------ sound events for the mixer
const EV = [];
for (const [s0, fx] of FOOT) {
  // film time of the footfall
  let t = s0; if (t >= S(FREEZE1[0])) t += FREEZE1[1] - FREEZE1[0]; if (t >= sFreeze2) t += FREEZE2[1] - FREEZE2[0];
  if (t < DUR) EV.push({ t: +t.toFixed(3), type: 'step', g: segAt(s0)[3] === SPRINT ? .8 : .6 });
}
EV.push({ t: T_FALL, type: 'trip' }, { t: T_IMPACT, type: 'splash', g: 1 }, { t: T_KNEEL, type: 'wade' }, { t: T_STAND, type: 'wade' },
  { t: T_TAKEOFF, type: 'splash', g: .6 }, { t: FREEZE2[0], type: 'freeze' }, { t: T_LAND, type: 'splash', g: .8 }, { t: T_END, type: 'plop' });
EV.sort((a, b) => a.t - b.t);
window.EV = EV;
await Promise.all([document.fonts.load('150px Anton'), document.fonts.load('600 60px "Barlow Condensed"')]);
window.READY = true;
})();
