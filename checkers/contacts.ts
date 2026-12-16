// CHECKER · CONTACTS, without rendering: every support is MEASURED, frame by frame, and gets PASS / FAIL with its worst number.
//  · TOUCH   : a hand (a ball of radius r) resting on a surface: gap ≤ maxGap (1 cm) and it never sinks in more than maxBite (3 mm).
//  · PLANTED : a foot declared planted sits on the ground (± tol) for the whole span (or at least minOnGround of it) and does not slide (≤ maxSlide per frame).
//              A foot that never reaches the ground FAILS (it floats); so does a span with no frames.
//  · CLEAR   : two things that must not touch (bodies, props, the mast…) keep at least minAir between them.
// Measure the surface on the REAL shape (the same function or mesh the scene draws), never by eye: an anchor placed by hand is usually
// off by several cm, and that is exactly the hand that floats or the barrel that sinks into the rail in the final video.
// An empty spec FAILS: "nothing checked" is never a PASS.
// It only WARNS: it never moves anything. Units: metres.
import * as THREE from "three";

export type P3 = [number, number, number];
/** signed distance from a point to a surface (m): + outside, − inside */
export type Surface = (p: P3) => number;

// ---------- shapes (signed distance) ----------
/** horizontal plane at height y0 (a floor or a deck) */
export const plane = (y0 = 0): Surface => (p) => p[1] - y0;
export const sphere = (c: P3, r: number): Surface => (p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r;
/** upright solid of revolution standing at `base` (barrel, post, column): radius r(h) at height h above the base, flat top at `top` */
export const lathe = (base: P3, top: number, radiusAt: (h: number) => number): Surface => (p) => {
  const h = p[1] - base[1], rho = Math.hypot(p[0] - base[0], p[2] - base[2]);
  if (h >= 0 && h <= top) { const side = rho - radiusAt(h), cap = Math.max(-h, h - top); return side > 0 ? side : Math.max(side, cap); }
  const y = h < 0 ? 0 : top, edge = radiusAt(y), off = Math.max(0, rho - edge); return Math.hypot(off, h < 0 ? h : h - top);
};
/** upright capsule (a character's body seen from above, a mast…): axis at (x, z) from y0 to y1, radius r */
export const capsuleY = (x: number, z: number, y0: number, y1: number, r: number): Surface => (p) => {
  const y = Math.min(y1, Math.max(y0, p[1])); return Math.hypot(p[0] - x, p[1] - y, p[2] - z) - r; };
/** air (m) from a ball (a head, a hand) to any surface: use it for a head near a seat back, a beam or a door frame */
export const airTo = (surface: Surface, center: P3, r: number) => surface(center) - r;
/** air (m) between two upright capsules: horizontal distance minus both radii (if their heights overlap) */
export const capsuleAir = (a: { x: number; z: number; y0: number; y1: number; r: number }, b: { x: number; z: number; y0: number; y1: number; r: number }) =>
  a.y1 < b.y0 || b.y1 < a.y0 ? Infinity : Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r;

/** highest point of a set of meshes under (x, z), measured with a ray from above (for rails, roofs, uneven decks).
 *  `frame` = matrix of the local space you work in (e.g. the deck), so x/z/y are local; the meshes must have their world matrices updated. */
export function topByRay(meshes: THREE.Object3D[], x: number, z: number, frame = new THREE.Matrix4(), from = 50) {
  const inv = frame.clone().invert(), down = new THREE.Vector3(0, -1, 0).transformDirection(frame), rc = new THREE.Raycaster();
  rc.set(new THREE.Vector3(x, from, z).applyMatrix4(frame), down); const h = rc.intersectObjects(meshes, true)[0];
  return h ? h.point.clone().applyMatrix4(inv).y : null;
}

// ---------- what to check ----------
type Span = { from?: number; to?: number };
export type Touch = Span & { name: string; point: (F: number) => P3; radius?: number; surface: Surface; maxGap?: number; maxBite?: number };
export type Planted = Span & { name: string; foot: (F: number) => P3; ground?: number; tol?: number; maxSlide?: number; minOnGround?: number };
export type Clear = Span & { name: string; air: (F: number) => number; minAir?: number };
/** Seated clearance check (sikap-storiesv2 Upgrade 1): verifies torso cards, head + ink ring, knees & shins never clip chair/desk. */
export type SeatedCheck = Span & { name: string; clearance: (F: number) => { minClearanceM: number; worstPart: string }; minAir?: number };
/** Hand-to-prop grip socket check (sikap-storiesv2 Upgrade 1): verifies held prop grip stays locked to hand socket (zero floating). */
export type GripCheck = Span & { name: string; handPos: (F: number) => P3; propGripPos: (F: number) => P3; maxGap?: number };
export type ContactSpec = { frames: number; touches?: Touch[]; feet?: Planted[]; clear?: Clear[]; seated?: SeatedCheck[]; grips?: GripCheck[] };

const ok = (b: boolean) => (b ? "PASS" : "FAIL"), cm = (m: number) => `${(m * 100).toFixed(1)} cm`, mm = (m: number) => `${(m * 1000).toFixed(1)} mm`;
const span = (s: Span, N: number) => [s.from ?? 0, Math.min(N - 1, s.to ?? N - 1)];
const noFrames = (kind: string, name: string, a: number, b: number) => `${kind} ${name} (f${a}-${b}): the span has no frames → FAIL`;

export function checkContacts(spec: ContactSpec): { lines: string[]; pass: boolean } {
  const out: string[] = [], verdicts: boolean[] = [], N = spec.frames;
  for (const t of spec.touches ?? []) {
    const [a, b] = span(t, N);
    if (b < a) { verdicts.push(false); out.push(noFrames("TOUCH", t.name, a, b)); continue; }
    const r = t.radius ?? 0, gapMax = t.maxGap ?? 0.01, biteMax = t.maxBite ?? 0.003;
    let worstGap = -Infinity, gapF = a, worstBite = 0, biteF = a;
    for (let F = a; F <= b; F++) { const d = t.surface(t.point(F)) - r; if (d > worstGap) { worstGap = d; gapF = F; } if (-d > worstBite) { worstBite = -d; biteF = F; } }
    const pass = worstGap <= gapMax && worstBite <= biteMax; verdicts.push(pass);
    out.push(`TOUCH ${t.name} (f${a}-${b}): widest gap ${cm(worstGap)} at f${gapF} (≤ ${cm(gapMax)}) · deepest bite ${mm(worstBite)} at f${biteF} (≤ ${mm(biteMax)}) → ${ok(pass)}`);
  }
  for (const p of spec.feet ?? []) {
    const [a, b] = span(p, N);
    if (b < a) { verdicts.push(false); out.push(noFrames("PLANTED", p.name, a, b)); continue; }
    const g = p.ground ?? 0, tol = p.tol ?? 0.005, slideMax = p.maxSlide ?? 0.002, need = Math.ceil((p.minOnGround ?? 1) * (b - a + 1));
    let sink = 0, sinkF = a, slide = 0, slideF = a, planted = 0, lift = 0, liftF = a, prev: P3 | null = null;
    for (let F = a; F <= b; F++) { const q = p.foot(F), dy = q[1] - g; if (-dy > sink) { sink = -dy; sinkF = F; } if (dy > lift) { lift = dy; liftF = F; }
      const on = Math.abs(dy) <= tol; if (on) planted++;
      if (on && prev) { const s = Math.hypot(q[0] - prev[0], q[2] - prev[2]); if (s > slide) { slide = s; slideF = F; } }
      prev = on ? q : null; }
    const pass = planted >= need && sink <= tol && slide <= slideMax; verdicts.push(pass);
    out.push(`PLANTED ${p.name} (f${a}-${b}): on the ground ${planted}/${b - a + 1} f (≥ ${need}) · highest lift ${mm(Math.max(0, lift))} at f${liftF} · fastest slide ${mm(slide)}/f at f${slideF} (≤ ${mm(slideMax)}) · sinks ${mm(sink)} at f${sinkF} (≤ ${mm(tol)}) → ${ok(pass)}`);
  }
  for (const c of spec.clear ?? []) {
    const [a, b] = span(c, N);
    if (b < a) { verdicts.push(false); out.push(noFrames("CLEAR", c.name, a, b)); continue; }
    const min = c.minAir ?? 0.03; let worst = Infinity, wf = a;
    for (let F = a; F <= b; F++) { const d = c.air(F); if (d < worst) { worst = d; wf = F; } }
    const pass = worst >= min; verdicts.push(pass);
    out.push(`CLEAR ${c.name} (f${a}-${b}): least air ${Number.isFinite(worst) ? cm(worst) : "∞"} at f${wf} (≥ ${cm(min)}) → ${ok(pass)}`);
  }
  for (const s of spec.seated ?? []) {
    const [a, b] = span(s, N);
    if (b < a) { verdicts.push(false); out.push(noFrames("SEATED", s.name, a, b)); continue; }
    const min = s.minAir ?? 0.005; let worst = Infinity, wf = a, wPart = "none";
    for (let F = a; F <= b; F++) { const r = s.clearance(F); if (r.minClearanceM < worst) { worst = r.minClearanceM; wf = F; wPart = r.worstPart; } }
    const pass = worst >= min; verdicts.push(pass);
    out.push(`SEATED ${s.name} (f${a}-${b}): least clearance ${Number.isFinite(worst) ? cm(worst) : "∞"} (${wPart}) at f${wf} (≥ ${cm(min)}) → ${ok(pass)}`);
  }
  for (const g of spec.grips ?? []) {
    const [a, b] = span(g, N);
    if (b < a) { verdicts.push(false); out.push(noFrames("GRIP", g.name, a, b)); continue; }
    const maxGap = g.maxGap ?? 0.015; let worst = 0, wf = a;
    for (let F = a; F <= b; F++) {
      const h = g.handPos(F), p = g.propGripPos(F);
      const d = Math.hypot(h[0] - p[0], h[1] - p[1], h[2] - p[2]);
      if (d > worst) { worst = d; wf = F; }
    }
    const pass = worst <= maxGap; verdicts.push(pass);
    out.push(`GRIP ${g.name} (f${a}-${b}): widest socket drift ${mm(worst)} at f${wf} (≤ ${mm(maxGap)}) → ${ok(pass)}`);
  }
  if (!verdicts.length) { out.push("NOTHING CHECKED: the spec has no touches, feet, clearances, seated or grip checks → FAIL"); verdicts.push(false); }
  return { lines: out, pass: verdicts.every(Boolean) };
}

// ---------- Upgrade 4: Character Staging, ±55° Yaw Cap & No Mid-Shot Prop Pop-In/Out ----------
export interface FrontTargetCheck extends Span {
  name: string;
  heroPos: (F: number) => P3;
  heroTurn: (F: number) => number;
  targetPos: (F: number) => P3;
  /** Maximum angle (deg) off hero forward vector so target stays in front/beside reach arc (default 85° -> strictly forward!) */
  maxAngleDeg?: number;
}

export interface PropPopCheck {
  name: string;
  visible: (F: number) => boolean;
  /** Optional explicit approved pickup/concealment transition frames (e.g. pulling lantern out of an open chest) */
  allowedFrames?: number[];
}

export interface StagingSpec {
  frames: number;
  /** Camera cut frames (prop visibility toggles are permitted ON cuts, banned mid-shot!) */
  cuts: number[];
  /** Character yaw-vs-camera checks (Upgrade 4: cap at ±55° so 2D card backing never exposes!) */
  yawChecks?: Array<
    Span & {
      name: string;
      heroPos: (F: number) => P3;
      heroTurn: (F: number) => number;
      camPos: (F: number) => P3;
      maxYawDeg?: number;
    }
  >;
  frontTargets?: FrontTargetCheck[];
  propPopIns?: PropPopCheck[];
  /** Sole contacts in metres, after applying the ankle/sole offset. */
  seatedFeet?: Planted[];
}

function wrapRad(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

export function checkCharacterStaging(spec: StagingSpec): { lines: string[]; pass: boolean } {
  const out: string[] = [];
  const verdicts: boolean[] = [];
  const N = spec.frames;
  const cutSet = new Set(spec.cuts);
  if(spec.seatedFeet?.length){
    const r=checkContacts({frames:N,feet:spec.seatedFeet});
    out.push(...r.lines);verdicts.push(r.pass);
  }

  for (const y of spec.yawChecks ?? []) {
    const [a, b] = span(y, N);
    if (b < a) {
      verdicts.push(false);
      out.push(noFrames("YAW_CAP", y.name, a, b));
      continue;
    }
    const lim = y.maxYawDeg ?? 55;
    let worstDeg = 0;
    let wf = a;
    for (let F = a; F <= b; F++) {
      const hp = y.heroPos(F);
      const cp = y.camPos(F);
      const camAz = Math.atan2(cp[0] - hp[0], cp[2] - hp[2]);
      const relDeg = Math.abs(wrapRad(y.heroTurn(F) - camAz)) * (180 / Math.PI);
      if (relDeg > worstDeg) {
        worstDeg = relDeg;
        wf = F;
      }
    }
    const pass = worstDeg <= lim;
    verdicts.push(pass);
    out.push(`YAW_CAP ${y.name} (f${a}-${b}): max |yaw-cam| ${worstDeg.toFixed(1)}° at f${wf} (≤ ${lim}°) → ${ok(pass)}`);
  }

  for (const ft of spec.frontTargets ?? []) {
    const [a, b] = span(ft, N);
    if (b < a) {
      verdicts.push(false);
      out.push(noFrames("FRONT_TARGET", ft.name, a, b));
      continue;
    }
    const maxDeg = ft.maxAngleDeg ?? 85;
    let worstDeg = 0;
    let wf = a;
    for (let F = a; F <= b; F++) {
      const hp = ft.heroPos(F);
      const tp = ft.targetPos(F);
      const turn = ft.heroTurn(F);
      const fx = Math.sin(turn);
      const fz = Math.cos(turn);
      const dx = tp[0] - hp[0];
      const dz = tp[2] - hp[2];
      const len = Math.hypot(dx, dz) || 1;
      const dot = Math.max(-1, Math.min(1, (fx * dx + fz * dz) / len));
      const angDeg = Math.acos(dot) * (180 / Math.PI);
      if (angDeg > worstDeg) {
        worstDeg = angDeg;
        wf = F;
      }
    }
    const pass = worstDeg <= maxDeg;
    verdicts.push(pass);
    out.push(`FRONT_TARGET ${ft.name} (f${a}-${b}): max off-forward angle ${worstDeg.toFixed(1)}° at f${wf} (≤ ${maxDeg}°, strictly in front of hero) → ${ok(pass)}`);
  }

  for (const pp of spec.propPopIns ?? []) {
    const allowed = new Set(pp.allowedFrames ?? []);
    const badFrames: number[] = [];
    let prev = pp.visible(0);
    for (let F = 1; F < N; F++) {
      const cur = pp.visible(F);
      if (cur !== prev && !cutSet.has(F) && !allowed.has(F)) {
        badFrames.push(F);
      }
      prev = cur;
    }
    const pass = badFrames.length === 0;
    verdicts.push(pass);
    out.push(
      `NO_PROP_POPIN ${pp.name}: ${
        pass ? "0 mid-shot visibility pops (all transitions on camera cuts)" : `mid-shot pops at frames ${badFrames.slice(0, 6).join(", ")}`
      } → ${ok(pass)}`
    );
  }

  if (!verdicts.length) {
    out.push("NOTHING CHECKED: staging spec is empty → FAIL");
    verdicts.push(false);
  }
  return { lines: out, pass: verdicts.every(Boolean) };
}
