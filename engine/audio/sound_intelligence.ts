// PHASE 10 · PRODUCTION SOUND INTELLIGENCE
// Maps physical animation events (footsteps, prop impacts, grip/release handling, chair scrape, door hinge/latch)
// deterministically to cues.json compatible with audio/sound.py + audio/sfxlib.py, plus license attribution records.
import { computeShotTimeline, totalFilmFrames, type FilmSpec } from "../schema";
import { evaluateFilmFrame } from "../film_engine";
import { defaultAssetRegistry } from "../assets/registry";

export interface SoundCueEntry {
  f: number;
  sfx: string;
  db: number;
  pan: number;
  rate: number;
  seed: number;
  event: string;
  shotId: string;
  source: "manual" | "auto";
}

export interface SoundIntelligenceReport {
  filmId: string;
  fps: number;
  totalFrames: number;
  cues: SoundCueEntry[];
  maxGapSeconds: number;
  hasFrameZeroHit: boolean;
  assetAttribution: { total: number; cc0Count: number; attributionLines: string[]; missing: string[] };
}

const SEMANTIC_SFX_MAP: Record<string, { sfx: string; db: number }> = {
  footstep_floor: { sfx: "footstep wood", db: -16 },
  footstep_heavy: { sfx: "footstep heavy", db: -13 },
  prop_contact: { sfx: "impact wood light", db: -12 },
  prop_grip: { sfx: "cloth grab", db: -14 },
  prop_release: { sfx: "object place", db: -11 },
  book_open: { sfx: "paper page flip", db: -13 },
  sack_thud: { sfx: "impact thud heavy", db: -8 },
  chair_sit: { sfx: "chair wood creak", db: -13 },
  chair_stand: { sfx: "chair scrape", db: -13 },
  door_hinge: { sfx: "door creak latch", db: -11 },
  whoosh_gesture: { sfx: "whoosh soft", db: -14 },
  room_tone_start: { sfx: "ambience classroom", db: -24 },
};

/**
 * Inspects evaluated character locomotion, seating, and 7-stage prop interactions across all frames
 * to emit deterministic, stereo-panned SFX cues compatible with audio/sound.py.
 */
export function extractProductionSoundCues(film: FilmSpec): SoundIntelligenceReport {
  const cues: SoundCueEntry[] = [];
  const totalFrames = totalFilmFrames(film);
  const timeline = computeShotTimeline(film);
  const allAssetIds: string[] = [];

  // Track previous-frame contact states per character for rising-edge event detection
  const prevFootR = new Map<string, boolean>();
  const prevFootL = new Map<string, boolean>();
  const prevStage = new Map<string, string>();
  const prevSeated = new Map<string, boolean>();
  let cueCounter = 0;

  const panFromX = (x: number) => Math.max(-0.75, Math.min(0.75, Number((x / 3.0).toFixed(2))));

  for (const span of timeline) {
    const shot = film.shots[span.index];
    allAssetIds.push(...shot.dependencies.assets);

    // 1) Include director-authored manual audio markers
    for (const m of shot.audioMarkers) {
      const mapped = SEMANTIC_SFX_MAP[m.event] ?? { sfx: m.sfxQuery ?? m.event.replace(/_/g, " "), db: -12 };
      cues.push({
        f: span.globalStart + m.frame,
        sfx: m.sfxQuery ?? mapped.sfx,
        db: m.db ?? mapped.db,
        pan: m.pan ?? 0,
        rate: m.rate ?? 1.0,
        seed: m.seed ?? (shot.seed + cueCounter++),
        event: m.event,
        shotId: shot.shotId,
        source: m.source ?? "manual",
      });
    }

    // 2) Auto-detect physical sound events from evaluated frame trajectories
    prevFootR.clear();
    prevFootL.clear();
    prevStage.clear();
    prevSeated.clear();

    for (let lf = 0; lf < shot.durationFrames; lf++) {
      const gf = span.globalStart + lf;
      const ev = evaluateFilmFrame(film, gf);

      for (const [cid, cf] of ev.characters) {
        const pan = panFromX(cf.worldHips[0]);

        // Footstep rising edge while walking
        const downR = cf.motion.footDownR;
        const downL = cf.motion.footDownL;
        if (cf.motion.isWalking) {
          const isHeavy = cf.motion.activeAction === "carry";
          if (downR && prevFootR.get(cid) === false) {
            const def = isHeavy ? SEMANTIC_SFX_MAP.footstep_heavy : SEMANTIC_SFX_MAP.footstep_floor;
            cues.push({ f: gf, sfx: def.sfx, db: def.db, pan, rate: 0.94 + ((cueCounter % 5) * 0.03), seed: shot.seed + cueCounter++, event: isHeavy ? "footstep_heavy" : "footstep_floor", shotId: shot.shotId, source: "auto" });
          }
          if (downL && prevFootL.get(cid) === false) {
            const def = isHeavy ? SEMANTIC_SFX_MAP.footstep_heavy : SEMANTIC_SFX_MAP.footstep_floor;
            cues.push({ f: gf, sfx: def.sfx, db: def.db, pan, rate: 0.96 + ((cueCounter % 5) * 0.03), seed: shot.seed + cueCounter++, event: isHeavy ? "footstep_heavy" : "footstep_floor", shotId: shot.shotId, source: "auto" });
          }
        }
        prevFootR.set(cid, downR);
        prevFootL.set(cid, downL);

        // Chair sit / stand sound
        const seated = cf.motion.isSeated;
        const wasSeated = prevSeated.get(cid);
        if (wasSeated !== undefined && seated !== wasSeated) {
          const def = seated ? SEMANTIC_SFX_MAP.chair_sit : SEMANTIC_SFX_MAP.chair_stand;
          cues.push({ f: gf, sfx: def.sfx, db: def.db, pan, rate: 1.0, seed: shot.seed + cueCounter++, event: seated ? "chair_sit" : "chair_stand", shotId: shot.shotId, source: "auto" });
        }
        prevSeated.set(cid, seated);

        // 7-stage physical interaction transitions -> contact / grip / open / release sounds
        const stg = cf.motion.interaction?.stage ?? "idle";
        const prevStg = prevStage.get(cid) ?? "idle";
        if (stg !== prevStg) {
          const heavyProp = shot.props.some((p) => p.assetId === "rice_sack_25kg");
          if (stg === "contact") {
            const def = SEMANTIC_SFX_MAP.prop_contact;
            cues.push({ f: gf, sfx: def.sfx, db: def.db, pan, rate: 1.0, seed: shot.seed + cueCounter++, event: "prop_contact", shotId: shot.shotId, source: "auto" });
          } else if (stg === "grip") {
            const def = SEMANTIC_SFX_MAP.prop_grip;
            cues.push({ f: gf, sfx: def.sfx, db: def.db, pan, rate: heavyProp ? 0.88 : 1.04, seed: shot.seed + cueCounter++, event: "prop_grip", shotId: shot.shotId, source: "auto" });
          } else if (stg === "manipulate" && (cf.motion.interaction?.openAmount ?? 0) >= 0) {
            const hasBook = shot.props.some((p) => p.assetId === "composition_notebook");
            if (hasBook) {
              const def = SEMANTIC_SFX_MAP.book_open;
              cues.push({ f: gf + 4, sfx: def.sfx, db: def.db, pan, rate: 1.0, seed: shot.seed + cueCounter++, event: "book_open", shotId: shot.shotId, source: "auto" });
            }
          } else if (stg === "release") {
            const def = heavyProp ? SEMANTIC_SFX_MAP.sack_thud : SEMANTIC_SFX_MAP.prop_release;
            cues.push({ f: gf, sfx: def.sfx, db: def.db, pan, rate: 0.96, seed: shot.seed + cueCounter++, event: heavyProp ? "sack_thud" : "prop_release", shotId: shot.shotId, source: "auto" });
          }
        }
        prevStage.set(cid, stg);
      }
    }
  }

  cues.sort((a, b) => a.f - b.f);

  // Measure max SFX gap & frame-0 hit (matching audio/sound.py rules)
  let maxGapF = 0;
  let prevF = 0;
  for (const c of cues) {
    maxGapF = Math.max(maxGapF, c.f - prevF);
    prevF = c.f;
  }
  maxGapF = Math.max(maxGapF, totalFrames - prevF);

  return {
    filmId: film.filmId,
    fps: film.fps,
    totalFrames,
    cues,
    maxGapSeconds: Number((maxGapF / Math.max(1, film.fps)).toFixed(2)),
    hasFrameZeroHit: cues.some((c) => c.f <= 2),
    assetAttribution: defaultAssetRegistry.generateAttributionReport(allAssetIds),
  };
}
