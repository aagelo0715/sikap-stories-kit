// PHASE 1 · UNIFIED FILM ENGINE — VALIDATED SHOT & FILM SCHEMAS
// The AI acts as a director authoring structured ShotSpec instructions instead of writing bespoke renderers.
import type { V3, Face } from "../kit/character/skeleton";
import type { Word } from "../kit/character/motion";
import { SCHEMA_VERSION } from "./version";

export type QualityProfileId = "preview_540p" | "rtx2050_4gb" | "master_1080p";

export type EnvironmentId = "filipino_classroom" | "pirate_sloop_legacy" | "filipino_courtyard" | "philippine_riles";

export type LightingPresetId =
  | "classroom_afternoon"
  | "classroom_morning"
  | "classroom_dusk"
  | "courtyard_golden"
  | "interior_warm_lamp"
  | "nautical_afternoon"
  | "nautical_night"
  | "nautical_dawn";

export type CameraPresetId =
  | "establishing"
  | "medium"
  | "closeup"
  | "extreme_closeup"
  | "ots"
  | "tracking"
  | "dolly"
  | "reveal_pan"
  | "object_insert"
  | "reaction"
  | "whip_pan"
  | "punch_in"
  | "snap_zoom"
  | "low_angle"
  | "rack_focus";

export type SemanticActionType =
  | "idle_calm"
  | "walk"
  | "run"
  | "turn"
  | "sit"
  | "stand"
  | "reach"
  | "grab"
  | "lift"
  | "carry"
  | "push"
  | "pull"
  | "point"
  | "open_book"
  | "close_book"
  | "place_prop"
  | "wave"
  | "nod"
  | "sweep"
  | "salute"
  | "lean_on";

export type ExpressionPresetId =
  | "neutral"
  | "warm_smile"
  | "grin"
  | "focused"
  | "surprised"
  | "worried"
  | "determined"
  | "proud"
  | "amused"
  | "tired";

export type EmotionFx = "sweat_drop" | "anger_vein" | "shock_spikes" | "gloom_lines" | "sparkle_pop";
export type VfxTypeId =
  | EmotionFx
  | "anime_power_up"
  | "speed_lines"
  | "impact_burst"
  | "dust_motes"
  | "dramatic_face_shadow"
  | "emotional_glow"
  | "motion_trail"
  | "comedic_reaction"
  | "dramatic_reveal"
  | "atmospheric_particles";

export interface CharacterPlacement {
  characterId: string;
  wardrobeId?: string;
  /** Starting ground position in metres [x, y, z] */
  startPos: V3;
  /** Starting facing yaw in radians (0 = +z) */
  startTurn: number;
  /** Optional seat anchor id if starting seated */
  startSeatAnchor?: string;
  /** Optional eye-gaze target in world metres or characterId */
  gazeTarget?: V3 | string;
}

export interface SemanticActionSpec {
  id: string;
  characterId: string;
  type: SemanticActionType;
  /** Local shot frames [startFrame, endFrame] */
  fromFrame: number;
  toFrame: number;
  /** Target world point (metres) for walk/run/point/reach/place */
  targetPos?: V3;
  /** Target facing yaw (rad) for turn/walk end */
  targetTurn?: number;
  /** Anchor ID in InteractionAnchorRegistry (seat, prop grip, surface) */
  anchorId?: string;
  /** Prop ID being interacted with */
  propId?: string;
  /** Hand choice for reach/grab/point/manipulate */
  hand?: "R" | "L" | "both";
  /** Object weight factor 0..1 (affects torso lean, stride speed, hip drop for heavy carries like rice sacks) */
  weight?: number;
  /** Extra action parameters */
  params?: Record<string, number | string | boolean>;
}

export interface ExpressionCueSpec {
  characterId: string;
  fromFrame: number;
  toFrame?: number;
  preset: ExpressionPresetId;
  /** Transition frames (defaults to 8 for blink-masked faceChange) */
  transitionFrames?: number;
  /** Optional explicit face override fields */
  faceOverride?: Partial<Face>;
  /** Optional gaze target override */
  gazeTarget?: V3 | string;
}

export interface DialogueCueSpec {
  characterId: string;
  words: Word[];
  voiceId?: string;
}

export interface ShotPropSpec {
  id: string;
  assetId: string;
  /** Initial world position in metres [x, y, z] */
  pos: V3;
  /** Initial Euler rotation [rx, ry, rz] in radians */
  rot?: V3;
  scale?: number;
  /** Optional surface anchor id where this prop rests initially */
  restAnchorId?: string;
  /** Optional custom material tint hex */
  tint?: string;
  /** Interactive state (e.g., book open angle 0..1) */
  initialOpen?: number;
}

export interface CameraDirectionSpec {
  preset: CameraPresetId;
  /** Primary subject characterId or propId */
  subjectId?: string;
  /** Secondary subject (for OTS / reaction / two-shot) */
  secondarySubjectId?: string;
  /** Optional explicit world camera start/end [x, y, z] */
  fromPos?: V3;
  toPos?: V3;
  /** Optional explicit look target start/end [x, y, z] */
  fromTarget?: V3;
  toTarget?: V3;
  /** Vertical FOV start/end (degrees, default 48-87.7 depending on preset) */
  fov?: number;
  fovEnd?: number;
  /** Camera roll start/end in degrees (clamped <= 18) */
  roll?: number;
  rollEnd?: number;
  /** Subtle handheld breathing / drift amplitude (keeps STILL <= 8% without jitter) */
  drift?: number;
  /** Enable automatic wall/furniture collision avoidance */
  avoidCollisions?: boolean;
  /** Keep subject face/eyes clear of the 67-75% vertical caption band */
  captionSafe?: boolean;
  /** Local onset and duration of a whip (6–9 frames) or punch (3–5 frames). */
  moveStart?: number;
  moveFrames?: number;
  /** Declared fast sweep (whip pan) frame spans for Rule 13 */
  sweeps?: { f0: number; f1: number }[];
  /** Optional rack focus distance animation [nearM, farM] */
  rackFocus?: { fromM: number; toM: number; fromFrame: number; toFrame: number };
}

export interface VfxCueSpec {
  /** Normalized top-left screen coordinates. Scale is relative to the shorter screen edge. */
  anchor?: { x?: number; y?: number; scale?: number };
  id: string;
  type: VfxTypeId;
  enabled: boolean;
  fromFrame: number;
  toFrame: number;
  targetCharacterId?: string;
  worldPos?: V3;
  intensity?: number;
  color?: string;
  seed?: number;
}

export interface AudioMarkerSpec {
  /** Local frame in this shot */
  frame: number;
  /** Semantic event tag or library query (e.g., "footstep_wood", "notebook_place", "chair_scrape") */
  event: string;
  sfxQuery?: string;
  db?: number;
  pan?: number;
  rate?: number;
  seed?: number;
  source?: "manual" | "auto";
}

export interface ShotDependencies {
  assets: string[];
  materials: string[];
  animations: string[];
  characters: string[];
  /** Previous shot ID if this shot depends temporally on prior state */
  temporalParentShotId?: string;
}

export interface ShotSpec {
  shotId: string;
  title?: string;
  /** Duration in frames (at film fps, typically 30) */
  durationFrames: number;
  environment: EnvironmentId;
  characters: CharacterPlacement[];
  /** Explicit wardrobe map (characterId -> wardrobeId) for continuity validation */
  wardrobe: Record<string, string>;
  /** Custom interaction anchor overrides for this shot */
  interactionAnchors?: Record<string, { pos: V3; normal?: V3; heading?: number }>;
  actions: SemanticActionSpec[];
  expressions: ExpressionCueSpec[];
  dialogue?: DialogueCueSpec[];
  camera: CameraDirectionSpec;
  lighting: LightingPresetId;
  /** Optional lighting override (e.g. sunlight shafts toggle, exposure tweak) */
  lightingOverrides?: {
    sunShafts?: boolean;
    exposure?: number;
    sunAzimuthOffset?: number;
  };
  props: ShotPropSpec[];
  vfx: VfxCueSpec[];
  audioMarkers: AudioMarkerSpec[];
  seed: number;
  qualityProfile: QualityProfileId;
  dependencies: ShotDependencies;
  /** Optional transition into this shot */
  transitionIn?: { type: "cut" | "dissolve" | "wipe"; durationFrames?: number };
}

export interface TitleSequenceSpec {
  enabled: boolean;
  title: string;
  subtitle?: string;
  durationFrames: number;
  accentColor?: string;
}

export interface FilmSpec {
  schemaVersion: string;
  filmId: string;
  title: string;
  fps: number;
  width: number;
  height: number;
  /** Metres per character head-width D (default 0.5m) */
  dScale: number;
  qualityProfile: QualityProfileId;
  /** Optional 3D motion-graphics intro/outro */
  intro?: TitleSequenceSpec;
  outro?: TitleSequenceSpec;
  /** Show word-by-word captions overlay (keep false for clean master) */
  captions?: boolean;
  /** Optional audio track file path (relative to public/) */
  audioTrack?: string;
  shots: ShotSpec[];
}

export interface ValidationIssue {
  path: string;
  severity: "error" | "warning";
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
}

const VALID_ENVS = new Set<EnvironmentId>(["filipino_classroom", "pirate_sloop_legacy", "filipino_courtyard", "philippine_riles"]);
const VALID_LIGHTS = new Set<LightingPresetId>([
  "classroom_afternoon", "classroom_morning", "classroom_dusk", "courtyard_golden",
  "interior_warm_lamp", "nautical_afternoon", "nautical_night", "nautical_dawn",
]);
const VALID_CAMERAS = new Set<CameraPresetId>([
  "establishing", "medium", "closeup", "extreme_closeup", "ots", "tracking", "dolly",
  "reveal_pan", "object_insert", "reaction", "snap_zoom", "whip_pan", "punch_in", "low_angle", "rack_focus",
]);
const VALID_PROFILES = new Set<QualityProfileId>(["preview_540p", "rtx2050_4gb", "master_1080p"]);

const isV3 = (x: unknown): x is V3 =>
  Array.isArray(x) && x.length === 3 && x.every((n) => typeof n === "number" && Number.isFinite(n));

export function validateShotSpec(shot: ShotSpec, index = 0): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const p = `shots[${index}](${shot.shotId || "unnamed"})`;
  if (!shot.shotId || typeof shot.shotId !== "string") {
    issues.push({ path: `${p}.shotId`, severity: "error", message: "shotId must be a non-empty string" });
  }
  if (!Number.isInteger(shot.durationFrames) || shot.durationFrames <= 0) {
    issues.push({ path: `${p}.durationFrames`, severity: "error", message: "durationFrames must be a positive integer" });
  }
  if (!VALID_ENVS.has(shot.environment)) {
    issues.push({ path: `${p}.environment`, severity: "error", message: `Unknown environment: ${shot.environment}` });
  }
  if (!VALID_LIGHTS.has(shot.lighting)) {
    issues.push({ path: `${p}.lighting`, severity: "error", message: `Unknown lighting preset: ${shot.lighting}` });
  }
  if (!VALID_CAMERAS.has(shot.camera?.preset)) {
    issues.push({ path: `${p}.camera.preset`, severity: "error", message: `Unknown camera preset: ${shot.camera?.preset}` });
  }
  if (!VALID_PROFILES.has(shot.qualityProfile)) {
    issues.push({ path: `${p}.qualityProfile`, severity: "error", message: `Unknown qualityProfile: ${shot.qualityProfile}` });
  }
  if (!Number.isFinite(shot.seed)) {
    issues.push({ path: `${p}.seed`, severity: "error", message: "seed must be a finite number" });
  }
  if (!shot.dependencies || !Array.isArray(shot.dependencies.assets) || !Array.isArray(shot.dependencies.characters)) {
    issues.push({ path: `${p}.dependencies`, severity: "error", message: "dependencies must declare assets, materials, animations, characters arrays" });
  }
  const charIds = new Set<string>();
  for (let i = 0; i < (shot.characters?.length ?? 0); i++) {
    const c = shot.characters[i];
    if (!c.characterId) issues.push({ path: `${p}.characters[${i}]`, severity: "error", message: "Missing characterId" });
    if (charIds.has(c.characterId)) {
      issues.push({ path: `${p}.characters[${i}]`, severity: "error", message: `Duplicate characterId '${c.characterId}' in shot` });
    }
    charIds.add(c.characterId);
    if (!isV3(c.startPos)) issues.push({ path: `${p}.characters[${i}].startPos`, severity: "error", message: "startPos must be finite [x,y,z]" });
    if (!Number.isFinite(c.startTurn)) issues.push({ path: `${p}.characters[${i}].startTurn`, severity: "error", message: "startTurn must be finite" });
  }
  for (let i = 0; i < (shot.actions?.length ?? 0); i++) {
    const a = shot.actions[i];
    if (!charIds.has(a.characterId)) {
      issues.push({ path: `${p}.actions[${i}]`, severity: "error", message: `Action references unknown character '${a.characterId}'` });
    }
    if (a.fromFrame < 0 || a.toFrame < a.fromFrame || a.toFrame > shot.durationFrames) {
      issues.push({ path: `${p}.actions[${i}]`, severity: "warning", message: `Action span [${a.fromFrame}, ${a.toFrame}] exceeds shot duration ${shot.durationFrames}` });
    }
  }
  if (shot.camera?.roll !== undefined && Math.abs(shot.camera.roll) > 18) {
    issues.push({ path: `${p}.camera.roll`, severity: "error", message: `Camera roll ${shot.camera.roll}° exceeds ±18° limit` });
  }
  if (shot.camera?.fov !== undefined && (shot.camera.fov < 18 || shot.camera.fov > 112)) {
    issues.push({ path: `${p}.camera.fov`, severity: "error", message: `Camera fov ${shot.camera.fov}° outside [18, 112]` });
  }
  return issues;
}

export function validateFilmSpec(film: FilmSpec): ValidationResult {
  const issues: ValidationIssue[] = [];
  if (!film.filmId) issues.push({ path: "filmId", severity: "error", message: "filmId is required" });
  if (film.schemaVersion !== SCHEMA_VERSION) {
    issues.push({ path: "schemaVersion", severity: "warning", message: `Schema version ${film.schemaVersion} differs from engine ${SCHEMA_VERSION}` });
  }
  if (!Number.isInteger(film.fps) || film.fps <= 0) issues.push({ path: "fps", severity: "error", message: "fps must be a positive integer" });
  if (!Number.isInteger(film.width) || !Number.isInteger(film.height) || film.width <= 0 || film.height <= 0) {
    issues.push({ path: "dimensions", severity: "error", message: "width and height must be positive integers" });
  }
  if (!film.shots?.length) {
    issues.push({ path: "shots", severity: "error", message: "Film must contain at least one shot" });
  }
  const shotIds = new Set<string>();
  film.shots?.forEach((s, i) => {
    if (shotIds.has(s.shotId)) {
      issues.push({ path: `shots[${i}].shotId`, severity: "error", message: `Duplicate shotId '${s.shotId}'` });
    }
    shotIds.add(s.shotId);
    issues.push(...validateShotSpec(s, i));
  });
  return { valid: issues.every((i) => i.severity !== "error"), issues };
}

export function totalFilmFrames(film: FilmSpec): number {
  const introF = film.intro?.enabled ? film.intro.durationFrames : 0;
  const outroF = film.outro?.enabled ? film.outro.durationFrames : 0;
  return introF + film.shots.reduce((sum, s) => sum + s.durationFrames, 0) + outroF;
}

export interface ShotTimingSpan {
  shotId: string;
  index: number;
  globalStart: number;
  globalEnd: number; // exclusive
  durationFrames: number;
}

export function computeShotTimeline(film: FilmSpec): ShotTimingSpan[] {
  let cursor = film.intro?.enabled ? film.intro.durationFrames : 0;
  return film.shots.map((s, index) => {
    const span: ShotTimingSpan = {
      shotId: s.shotId,
      index,
      globalStart: cursor,
      globalEnd: cursor + s.durationFrames,
      durationFrames: s.durationFrames,
    };
    cursor += s.durationFrames;
    return span;
  });
}
