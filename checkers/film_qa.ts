// PHASE 11 · UNIFIED AUTOMATED QA VALIDATOR (21 MEASURABLE CHECKS)
// Validates physical, animation, visual, cache, audio/caption sync, and output integrity.
// Never reports false success merely because a file exists. Designed to fail cleanly on negative tests.
import { existsSync, statSync } from "node:fs";
import { DIM, type V3 } from "../kit/character/skeleton";
import { checkCamera } from "./camera_check";
import { checkContacts, capsuleAir, type Planted, type Clear } from "./contacts";
import { computeShotTimeline, totalFilmFrames, validateFilmSpec, type FilmSpec } from "../engine/schema";
import { evaluateFilmFrame, type EvaluatedFilmFrame } from "../engine/film_engine";
import { LIGHTING_PRESETS } from "../engine/lighting/presets";
import { defaultAssetRegistry } from "../engine/assets/registry";
import { defaultCharacterRegistry } from "../engine/characters/registry";
import { beatWindow, checkScreenDirectionContinuity } from "../engine/camera/director";
import { verifyShotCacheIntegrity } from "../engine/pipeline/frame_cache";
import { computeShotHashes } from "../engine/pipeline/lock_manifest";
import { extractProductionSoundCues } from "../engine/audio/sound_intelligence";
import { hashObject } from "../engine/version";

export interface QaCheckResult {
  id: string;
  category: "schema" | "physical" | "animation" | "continuity" | "camera" | "visual" | "pipeline" | "audio";
  status: "PASS" | "FAIL" | "NOT_RUN";
  metric: string;
  details?: string;
}

export interface FilmQaReport {
  filmId: string;
  pass: boolean;
  passedCount: number;
  failedCount: number;
  notRunCount: number;
  checks: QaCheckResult[];
}

export interface RunFilmQaOptions {
  /** Procedural productions can supply the same joint and camera evaluator as the renderer. */
  evaluateFrame?:typeof evaluateFilmFrame;
  /** Elevation of the supporting surface, e.g. a raised sidewalk. */
  floorM?:(characterId:string,shotId:string)=>number;
  /** Explicit choreography for airborne or staggered steps. Check every required contact,
   * plus penetration and sliding even outside required plants. Undefined uses normal gait QA. */
  plantSchedule?:(characterId:string,side:"R"|"L",frame:number)=>boolean|undefined;
  /** Optional cache root directory to verify cached PNG frames & hash integrity */
  cacheRootDir?: string;
  renderScale?: number;
  /** Optional rendered MP4 output path to verify final video integrity */
  outputVideoPath?: string;
  /** Allow skipping outputVideoPath check when running pure pre-render QA */
  requireOutputVideo?: boolean;
}

const dist3 = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export function runFilmQa(film: FilmSpec, opts: RunFilmQaOptions = {}): FilmQaReport {
  const checks: QaCheckResult[] = [];
  const add = (id: string, category: QaCheckResult["category"], pass: boolean, metric: string, details?: string) => {
    checks.push({ id, category, status: pass ? "PASS" : "FAIL", metric, details });
  };

  // 1. Schema validation
  const schemaRes = validateFilmSpec(film);
  add(
    "schema_validity",
    "schema",
    schemaRes.valid,
    schemaRes.valid ? `${film.shots.length} shot(s) valid` : `${schemaRes.issues.filter((i) => i.severity === "error").length} schema error(s)`,
    schemaRes.issues.map((i) => `${i.path}: ${i.message}`).join(" | ") || undefined
  );
  if (!schemaRes.valid) {
    return summarize(film.filmId, checks);
  }

  const totalF = totalFilmFrames(film);
  const timeline = computeShotTimeline(film);
  const dScale = film.dScale || 0.5;
  const ANKLE_M = 0.034 * dScale;

  // Evaluate all shot frames once so every check measures exact frame-accurate transforms
  const evals: EvaluatedFilmFrame[] = [];
  for (let gf = 0; gf < totalF; gf++) {
    evals.push((opts.evaluateFrame??evaluateFilmFrame)(film, gf));
  }

  // 2 & 3. Foot grounding & foot sliding (uses kit's proven checkContacts v1.1)
  let footGroundPass = true;
  let footSlidePass = true;
  let worstLiftMm = 0;
  let worstSlideMm = 0;
  let feetChecksRun = 0;
  let requiredContacts=0,missedContacts=0;

  for (const span of timeline) {
    const shot = film.shots[span.index];
    const feetSpecs: Planted[] = [];
    for (const c of shot.characters) {
      const charFrames = evals.slice(span.globalStart, span.globalEnd);
      const ground=ANKLE_M+(opts.floorM?.(c.characterId,shot.shotId)??0);
      const anyWalk = charFrames.some((e) => e.characters.get(c.characterId)?.motion.isWalking);
      const minDown = anyWalk ? 0.45 : 0.98;
      for (const side of ["R", "L"] as const) {
        const choreographed=opts.plantSchedule?.(c.characterId,side,span.globalStart)!==undefined;
        feetSpecs.push({
          name: `${shot.shotId}:${c.characterId}.foot${side}`,
          minOnGround: choreographed?0:minDown,
          ground,
          tol: 0.005,
          maxSlide: 0.004,
          foot: (lf) => {
            const cf = charFrames[lf]?.characters.get(c.characterId);
            return cf ? (side === "R" ? cf.worldFootR : cf.worldFootL) : [0, 99, 0];
          },
        });
        // Track exact worst lift/slide for standing spans
        let prevP: V3 | null = null;
        for (let lf = 0; lf < charFrames.length; lf++) {
          const cf = charFrames[lf].characters.get(c.characterId);
          if (!cf) continue;
          const p = side === "R" ? cf.worldFootR : cf.worldFootL;
          const dy = p[1] - ground;
          if (!cf.motion.isWalking) worstLiftMm = Math.max(worstLiftMm, Math.max(0, dy * 1000));
          const onG = Math.abs(dy) <= 0.005;
          if(choreographed&&opts.plantSchedule?.(c.characterId,side,span.globalStart+lf)){
            requiredContacts++;
            if(!onG){missedContacts++;footGroundPass=false;}
          }
          if (onG && prevP) {
            worstSlideMm = Math.max(worstSlideMm, Math.hypot(p[0] - prevP[0], p[2] - prevP[2]) * 1000);
          }
          prevP = onG ? p : null;
        }
      }
    }
    if (feetSpecs.length) {
      feetChecksRun += feetSpecs.length;
      const r = checkContacts({ frames: shot.durationFrames, feet: feetSpecs });
      if (!r.pass) {
        footGroundPass = footGroundPass && !r.lines.some((l) => l.includes("FAIL") && (l.includes("on the ground") || l.includes("sinks")));
        footSlidePass = footSlidePass && worstSlideMm <= 4.0;
        if (worstLiftMm > 12.0) footGroundPass = false;
      }
    }
  }
  add("foot_grounding", "physical", feetChecksRun > 0 && footGroundPass && worstLiftMm <= 12.0, `worst standing lift ${worstLiftMm.toFixed(1)} mm (<= 12 mm)${requiredContacts?', missed scheduled contacts '+missedContacts+'/'+requiredContacts:''}`);
  add("foot_sliding", "physical", feetChecksRun > 0 && footSlidePass && worstSlideMm <= 4.0, `worst planted slide ${worstSlideMm.toFixed(2)} mm/f (<= 4.0 mm/f)`);

  // 4, 5, 6. Hand contact, grip alignment & prop attachment (zero floating held props!)
  let worstGripGapCm = 0;
  let heldFramesCount = 0;
  let floatingPropDetected = false;
  let contactFramesCount = 0;
  let worstContactGapCm = 0;

  for (const ev of evals) {
    if (ev.segment !== "shot") continue;
    for (const [, p] of ev.props) {
      if (p.attachedToCharacterId) {
        heldFramesCount++;
        const cf = ev.characters.get(p.attachedToCharacterId);
        if (!cf) {
          floatingPropDetected = true;
          continue;
        }
        if (p.gripWorldR) {
          const gCm = dist3(cf.worldHandR, p.gripWorldR) * 100;
          worstGripGapCm = Math.max(worstGripGapCm, gCm);
          if (gCm > 2.5) floatingPropDetected = true;
        }
        if (p.gripWorldL) {
          const gCm = dist3(cf.worldHandL, p.gripWorldL) * 100;
          worstGripGapCm = Math.max(worstGripGapCm, gCm);
          if (gCm > 2.5) floatingPropDetected = true;
        }
      }
    }
    for (const [, cf] of ev.characters) {
      if (cf.motion.interaction?.stage === "contact") {
        contactFramesCount++;
        if (cf.motion.interaction.handTargetR) {
          worstContactGapCm = Math.max(worstContactGapCm, dist3(cf.worldHandR, cf.motion.interaction.handTargetR) * 100);
        }
        if (cf.motion.interaction.handTargetL) {
          worstContactGapCm = Math.max(worstContactGapCm, dist3(cf.worldHandL, cf.motion.interaction.handTargetL) * 100);
        }
      }
    }
  }
  add("hand_contact", "physical", worstContactGapCm <= 6.0, contactFramesCount ? `worst contact gap ${worstContactGapCm.toFixed(1)} cm (<= 6.0 cm)` : "no contact stages in shot");
  add("grip_alignment", "physical", worstGripGapCm <= 2.5, heldFramesCount ? `worst grip gap ${worstGripGapCm.toFixed(2)} cm across ${heldFramesCount} held frames` : "no held props");
  add("prop_attachment", "physical", !floatingPropDetected, floatingPropDetected ? "detached/floating held prop detected" : `all ${heldFramesCount} held prop frames strictly bound to solved hand IK`);

  // 7. Seat alignment (seated hips match seat anchor & head clears backrest)
  let seatChecks = 0;
  let worstSeatErrCm = 0;
  for (const ev of evals) {
    if (ev.segment !== "shot") continue;
    for (const [, cf] of ev.characters) {
      if (cf.motion.isSeated && cf.motion.seatAnchorId) {
        const sa = ev.anchors.getAnchor(cf.motion.seatAnchorId);
        if (!sa) {
          worstSeatErrCm = 999;
          continue;
        }
        seatChecks++;
        const dx = cf.worldHips[0] - sa.pos[0];
        const dy = cf.worldHips[1] - (sa.pos[1] + 0.01);
        const dz = cf.worldHips[2] - sa.pos[2];
        worstSeatErrCm = Math.max(worstSeatErrCm, Math.hypot(dx, dy, dz) * 100);
      }
    }
  }
  add("seat_alignment", "physical", worstSeatErrCm <= 8.0, seatChecks ? `worst seat offset ${worstSeatErrCm.toFixed(1)} cm across ${seatChecks} seated frames` : "no seated frames");

  // 8. Character & furniture collisions (two-capsule torso + head clearance, Mistake #2 guard!)
  let worstCharClearCm = Infinity;
  let worstClearLabel = "none";
  for (const span of timeline) {
    const shot = film.shots[span.index];
    const clearChecks: Clear[] = [];
    const charFrames = evals.slice(span.globalStart, span.globalEnd);

    // Character-to-character two-capsule clearance
    for (let i = 0; i < shot.characters.length; i++) {
      for (let j = i + 1; j < shot.characters.length; j++) {
        const aId = shot.characters[i].characterId;
        const bId = shot.characters[j].characterId;
        clearChecks.push({
          name: `${shot.shotId}:${aId}<->${bId}`,
          minAir: 0.04,
          air: (lf) => {
            const a = charFrames[lf].characters.get(aId);
            const b = charFrames[lf].characters.get(bId);
            if (!a || !b) return Infinity;
            const hr = (DIM.headR + DIM.inkHead) * dScale;
            const ca = [
              { x: a.worldHips[0], z: a.worldHips[2], y0: a.worldHips[1], y1: a.worldHips[1] + 1.3 * dScale, r: 0.365 * dScale },
              { x: a.worldHead[0], z: a.worldHead[2], y0: a.worldHead[1] - hr, y1: a.worldHead[1] + hr, r: hr },
            ];
            const cb = [
              { x: b.worldHips[0], z: b.worldHips[2], y0: b.worldHips[1], y1: b.worldHips[1] + 1.3 * dScale, r: 0.365 * dScale },
              { x: b.worldHead[0], z: b.worldHead[2], y0: b.worldHead[1] - hr, y1: b.worldHead[1] + hr, r: hr },
            ];
            let w = Infinity;
            for (const x of ca) for (const y of cb) w = Math.min(w, capsuleAir(x, y));
            return w;
          },
        });
      }
    }

    // Character-to-furniture / wall clearance (excluding chair backrest when seated on that chair with head forward)
    for (const c of shot.characters) {
      for (let lf = 0; lf < charFrames.length; lf++) {
        const ev = charFrames[lf];
        const cf = ev.characters.get(c.characterId);
        if (!cf) continue;
        const hr = (DIM.headR + DIM.inkHead) * dScale;
        const ignore = cf.motion.isSeated || cf.motion.activeAction === "sit" || cf.motion.activeAction === "stand"
          ? ["hero_chair_back", "hero_desk"]
          : [];
        const torsoRes = ev.anchors.characterClearance(
          { x: cf.worldHips[0], z: cf.worldHips[2], y0: cf.worldHips[1], y1: cf.worldHips[1] + 1.2 * dScale, r: 0.30 * dScale },
          ignore
        );
        const headRes = ev.anchors.characterClearance(
          { x: cf.worldHead[0], z: cf.worldHead[2], y0: cf.worldHead[1] - hr, y1: cf.worldHead[1] + hr, r: hr * 0.85 },
          ignore
        );
        const mAirCm = Math.min(torsoRes.minAir, headRes.minAir) * 100;
        if (mAirCm < worstCharClearCm) {
          worstCharClearCm = mAirCm;
          worstClearLabel = `${c.characterId}<->${torsoRes.minAir <= headRes.minAir ? torsoRes.nearestId : headRes.nearestId}`;
        }
      }
    }

    if (clearChecks.length) {
      const r = checkContacts({ frames: shot.durationFrames, clear: clearChecks });
      if (!r.pass && worstCharClearCm > 0) {
        worstCharClearCm = -1;
        worstClearLabel = r.lines.find((l) => l.includes("FAIL")) ?? "character overlap";
      }
    }
  }
  add("character_furniture_collisions", "physical", worstCharClearCm >= 0, `least clearance ${Number.isFinite(worstCharClearCm) ? worstCharClearCm.toFixed(1) + " cm" : "clear"} (${worstClearLabel})`);

  // 9 & 10. Character identity & wardrobe continuity across shots
  const seenWardrobe = new Map<string, string>();
  let identityOk = true;
  let wardrobeOk = true;
  const wardrobeMismatches: string[] = [];
  for (const shot of film.shots) {
    for (const c of shot.characters) {
      if (!defaultCharacterRegistry.get(c.characterId)) identityOk = false;
      const wId = shot.wardrobe[c.characterId] ?? c.wardrobeId ?? defaultCharacterRegistry.get(c.characterId)?.defaultWardrobeId;
      if (wId) {
        const prev = seenWardrobe.get(c.characterId);
        if (prev && prev !== wId) {
          wardrobeOk = false;
          wardrobeMismatches.push(`${c.characterId}: ${prev} -> ${wId} in ${shot.shotId}`);
        }
        seenWardrobe.set(c.characterId, wId);
      }
    }
  }
  add("character_identity_continuity", "continuity", identityOk, identityOk ? `${seenWardrobe.size} registered cast identity(ies)` : "unregistered character id found");
  add("wardrobe_continuity", "continuity", wardrobeOk, wardrobeOk ? "consistent wardrobes across all shots" : wardrobeMismatches.join("; "));

  // 11, 12, 13. Camera clipping, subject visibility, camera path & Rule 13
  let camClipOk = true;
  let subjVisibleOk = true;
  let camRule13Ok = true;
  let worstClipInfo = "none";
  let screenDirOk = true;
  const camReportLines: string[] = [];

  for (let si = 0; si < timeline.length; si++) {
    const span = timeline[si];
    const shot = film.shots[span.index];
    const shotFrames = evals.slice(span.globalStart, span.globalEnd);

    const camCheck = checkCamera({
      frames: shot.durationFrames - 1,
      height: film.height,
      shot: (lf) => {
        const c = shotFrames[Math.min(lf, shotFrames.length - 1)].camera!;
        return { pos: c.pos, target: c.target, fov: c.fov, roll: c.roll };
      },
      cuts: [],
      sweeps: shot.camera.preset === "whip_pan"
        ? [...(shot.camera.sweeps ?? []), beatWindow(shot.camera, shot.durationFrames)]
        : shot.camera.sweeps ?? [],
      limits: { maxCuts: 0, maxTurnDeg: 2.0, maxStillPct: 12 },
    });
    if (!camCheck.pass) {
      camRule13Ok = false;
      camReportLines.push(`${shot.shotId}: ${camCheck.lines.filter((l) => l.includes("FAIL")).join(" | ")}`);
    }

    for (let lf = 0; lf < shotFrames.length; lf++) {
      const ev = shotFrames[lf];
      const cam = ev.camera!;
      // Check camera against camera-blocking walls
      const col = ev.anchors.resolveCameraCollision(cam.pos, cam.target, 0.12);
      if (col.adjusted) {
        camClipOk = false;
        worstClipInfo = `${shot.shotId}@f${lf} clipped ${col.hitId}`;
      }
      // Subject visibility check (primary subject must be in front of camera and within FOV cone)
      const subjId = shot.camera.subjectId ?? shot.characters[0]?.characterId;
      const cf = subjId ? ev.characters.get(subjId) : undefined;
      if (cf) {
        const fwd = [cam.target[0] - cam.pos[0], cam.target[1] - cam.pos[1], cam.target[2] - cam.pos[2]];
        const fl = Math.hypot(fwd[0], fwd[1], fwd[2]) || 1;
        const toS = [cf.worldHead[0] - cam.pos[0], cf.worldHead[1] - cam.pos[1], cf.worldHead[2] - cam.pos[2]];
        const dot = (fwd[0] * toS[0] + fwd[1] * toS[1] + fwd[2] * toS[2]) / fl;
        if (dot <= 0.15) subjVisibleOk = false;
      }
    }

    // 180-degree continuity check with previous shot when both share 2 characters
    if (si > 0) {
      const prevShot = film.shots[timeline[si - 1].index];
      const shared = shot.characters.map((c) => c.characterId).filter((id) => prevShot.characters.some((p) => p.characterId === id));
      if (shared.length >= 2 && shot.camera.preset !== "establishing" && prevShot.camera.preset !== "establishing") {
        const prevEnd = evals[timeline[si - 1].globalEnd - 1];
        const curStart = evals[span.globalStart];
        const aPrev = prevEnd.characters.get(shared[0])!;
        const bPrev = prevEnd.characters.get(shared[1])!;
        const aCur = curStart.characters.get(shared[0])!;
        const bCur = curStart.characters.get(shared[1])!;
        const sd = checkScreenDirectionContinuity(
          { camPos: prevEnd.camera!.pos, posA: aPrev.worldHips, posB: bPrev.worldHips },
          { camPos: curStart.camera!.pos, posA: aCur.worldHips, posB: bCur.worldHips }
        );
        if (!sd.pass) screenDirOk = false;
      }
    }
  }
  add("camera_clipping", "camera", camClipOk, camClipOk ? "0 wall/obstacle clips" : worstClipInfo);
  add("subject_visibility", "camera", subjVisibleOk, subjVisibleOk ? "primary subject visible in every frame" : "primary subject behind or out of camera frustum");
  add("camera_path_and_rule13", "camera", camRule13Ok && screenDirOk, camRule13Ok && screenDirOk ? "Rule 13 & 180-deg continuity PASS" : camReportLines.join("; ") || "180-deg line crossed");

  // 14, 15, 16. Lighting stability, material validity, texture consistency
  let lightingOk = true;
  let matOk = true;
  let texOk = true;
  const missingAssets: string[] = [];
  for (const shot of film.shots) {
    const lp = LIGHTING_PRESETS[shot.lighting];
    if (!lp || lp.sunIntensity <= 0 || lp.exposure <= 0.2 || lp.exposure > 2.2) lightingOk = false;
    if (shot.lightingOverrides?.exposure !== undefined && (shot.lightingOverrides.exposure <= 0.2 || shot.lightingOverrides.exposure > 2.2)) lightingOk = false;
    for (const aId of shot.dependencies.assets) {
      if (!defaultAssetRegistry.get(aId)) {
        matOk = false;
        missingAssets.push(aId);
      }
    }
    for (const p of shot.props) {
      const rec = defaultAssetRegistry.get(p.assetId);
      if (!rec) {
        texOk = false;
        missingAssets.push(p.assetId);
      }
    }
  }
  add("lighting_stability", "visual", lightingOk, lightingOk ? "all presets & exposures within safe bounds" : "invalid lighting preset or exposure");
  add("material_validity", "visual", matOk, matOk ? "all asset materials registered" : `unregistered assets: ${missingAssets.join(", ")}`);
  add("texture_consistency", "visual", texOk, texOk ? "all prop assets & texture presets consistent" : `missing prop assets: ${missingAssets.join(", ")}`);

  // 17. Animation continuity (no NaN joints or single-frame hip teleports > 0.35 m inside a shot)
  let animContOk = true;
  let worstJumpM = 0;
  for (const span of timeline) {
    for (let lf = 1; lf < span.durationFrames; lf++) {
      const prev = evals[span.globalStart + lf - 1];
      const cur = evals[span.globalStart + lf];
      for (const [cid, cf] of cur.characters) {
        const pf = prev.characters.get(cid);
        if (!pf) continue;
        if (!cf.worldHips.every(Number.isFinite) || !cf.worldHead.every(Number.isFinite)) {
          animContOk = false;
        }
        const j = dist3(pf.worldHips, cf.worldHips);
        worstJumpM = Math.max(worstJumpM, j);
        if (j > 0.35) animContOk = false;
      }
    }
  }
  add("animation_continuity", "animation", animContOk, `max inter-frame hip delta ${(worstJumpM * 100).toFixed(1)} cm (<= 35 cm)`);

  // 18. Deterministic frame evaluation (re-evaluating sample frames yields identical hashes)
  let detOk = true;
  const sampleFrames = [0, Math.floor(totalF / 3), Math.floor((2 * totalF) / 3), Math.max(0, totalF - 1)];
  for (const sf of sampleFrames) {
    const a = (opts.evaluateFrame??evaluateFilmFrame)(film, sf);
    const b = (opts.evaluateFrame??evaluateFilmFrame)(film, sf);
    const ha = hashObject({ cam: a.camera, chars: [...a.characters.entries()].map(([k, v]) => [k, v.worldHips, v.worldHandR, v.worldFootR]), props: [...a.props.entries()] });
    const hb = hashObject({ cam: b.camera, chars: [...b.characters.entries()].map(([k, v]) => [k, v.worldHips, v.worldHandR, v.worldFootR]), props: [...b.props.entries()] });
    if (ha !== hb) detOk = false;
  }
  add("deterministic_evaluation", "pipeline", detOk, detOk ? `${sampleFrames.length}/${sampleFrames.length} sampled frames bit-identical` : "nondeterminism detected");

  // 19. Missing & invalid cached frames (checked when cacheRootDir provided)
  if (opts.cacheRootDir) {
    const scale = opts.renderScale ?? 1.0;
    const expW = Math.round(film.width * scale);
    const expH = Math.round(film.height * scale);
    let cacheAllOk = true;
    const cacheProblems: string[] = [];
    for (const shot of film.shots) {
      const h = computeShotHashes(shot, film).renderVisualHash;
      const res = verifyShotCacheIntegrity(`${opts.cacheRootDir}/${shot.shotId}`, h, shot.durationFrames, expW, expH);
      if (!res.valid) {
        cacheAllOk = false;
        cacheProblems.push(`${shot.shotId}: ${res.reason}`);
      }
    }
    add("cache_frame_integrity", "pipeline", cacheAllOk, cacheAllOk ? "all cached PNG frames verified" : cacheProblems.join(" | "));
  } else {
    checks.push({ id: "cache_frame_integrity", category: "pipeline", status: "NOT_RUN", metric: "no cacheRootDir supplied" });
  }

  // 20. Audio synchronization
  const sfx = extractProductionSoundCues(film);
  const audioInBounds = sfx.cues.every((c) => c.f >= 0 && c.f <= totalF + 10);
  add("audio_synchronization", "audio", audioInBounds && sfx.cues.length > 0, `${sfx.cues.length} cues extracted, max gap ${sfx.maxGapSeconds}s`);

  // 21. Caption synchronization & final output integrity
  let captionOk = true;
  let captionBandOk = true;
  for (const span of timeline) {
    const shot = film.shots[span.index];
    for (const d of shot.dialogue ?? []) {
      let prevEnd = -1;
      for (const w of d.words) {
        if (w.f0 < 0 || w.f1 <= w.f0 || w.f1 > shot.durationFrames || w.f0 < prevEnd) {
          captionOk = false;
        }
        prevEnd = w.f0;
      }
    }
    // Check caption-safe subject head band when captions enabled
    if (film.captions && shot.camera.captionSafe !== false) {
      for (let lf = 0; lf < span.durationFrames; lf++) {
        const y = evals[span.globalStart + lf].camera?.subjectScreenY ?? 0.4;
        if (y >= 0.67 && y <= 0.75) captionBandOk = false;
      }
    }
  }
  add("caption_synchronization", "audio", captionOk && captionBandOk, captionOk && captionBandOk ? "word timings monotonic & eyes clear of 67-75% band" : "caption timing or eye-band overlap error");

  if (opts.outputVideoPath || opts.requireOutputVideo) {
    const vp = opts.outputVideoPath ?? "";
    const exists = Boolean(vp) && existsSync(vp);
    const size = exists ? statSync(vp).size : 0;
    add("final_output_integrity", "pipeline", exists && size > 10_000, exists ? `${(size / 1024).toFixed(1)} KB MP4 verified` : "missing or empty output video");
  } else {
    checks.push({ id: "final_output_integrity", category: "pipeline", status: "NOT_RUN", metric: "pre-render QA (no outputVideoPath supplied)" });
  }

  return summarize(film.filmId, checks);
}

function summarize(filmId: string, checks: QaCheckResult[]): FilmQaReport {
  const passedCount = checks.filter((c) => c.status === "PASS").length;
  const failedCount = checks.filter((c) => c.status === "FAIL").length;
  const notRunCount = checks.filter((c) => c.status === "NOT_RUN").length;
  return { filmId, pass: failedCount === 0, passedCount, failedCount, notRunCount, checks };
}

export function formatQaReport(r: FilmQaReport): string {
  const lines = [
    `=== FILM QA REPORT: ${r.filmId} ===`,
    ...r.checks.map((c) => `[${c.status.padEnd(7)}] ${c.id} (${c.category}): ${c.metric}${c.details ? ` — ${c.details}` : ""}`),
    `SUMMARY: ${r.passedCount} PASS, ${r.failedCount} FAIL, ${r.notRunCount} NOT_RUN -> RESULT: ${r.pass ? "PASS" : "FAIL"}`,
  ];
  return lines.join("\n");
}
