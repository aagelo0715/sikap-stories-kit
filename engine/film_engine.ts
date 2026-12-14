// PHASE 1 · UNIFIED PURE FILM EVALUATOR
// Evaluates any frame F of a FilmSpec deterministically with ZERO browser/DOM dependencies
// so Three.js rendering, automated QA checkers, and semantic sound intelligence read the exact same numbers.
import * as THREE from "three";
import { solvePose, type Joints, type Pose3, type V3 } from "../kit/character/skeleton";
import type { Word } from "../kit/character/motion";
import { computeShotTimeline, type FilmSpec, type ShotSpec, type SemanticActionSpec } from "./schema";
import { InteractionAnchorRegistry } from "./interaction/anchors";
import { registerFilipinoClassroomAnchors } from "./environment/filipino_classroom";
import { defaultAssetRegistry } from "./assets/registry";
import { evaluateCharacterMotion, type CharacterMotionResult } from "./motion/library";
import type { InteractionSequenceSpec } from "./interaction/state_machine";
import { solveAttachedPropTransform, type EvaluatedPropTransform } from "./interaction/prop_runtime";
import { evaluateCameraDirection, type CameraSubjectState, type EvaluatedCameraFrame } from "./camera/director";

export interface EvaluatedCharacterFrame {
  characterId: string;
  wardrobeId?: string;
  pose: Pose3;
  joints: Joints;
  /** World positions (metres) of key joints for QA & prop attachment */
  worldHips: V3;
  worldHead: V3;
  worldHandR: V3;
  worldHandL: V3;
  worldFootR: V3;
  worldFootL: V3;
  motion: CharacterMotionResult;
}

export interface EvaluatedFilmFrame {
  globalFrame: number;
  segment: "intro" | "shot" | "outro";
  localFrame: number;
  shot: ShotSpec | null;
  shotIndex: number;
  anchors: InteractionAnchorRegistry;
  characters: Map<string, EvaluatedCharacterFrame>;
  props: Map<string, EvaluatedPropTransform>;
  camera: EvaluatedCameraFrame | null;
  activeDialogueWords: Word[];
}

/** Builds the InteractionAnchorRegistry for a shot's environment + any shot-level custom overrides. */
export function buildShotAnchorRegistry(shot: ShotSpec): InteractionAnchorRegistry {
  const reg = new InteractionAnchorRegistry();
  if (shot.environment === "filipino_classroom" || shot.environment === "filipino_courtyard") {
    registerFilipinoClassroomAnchors(reg);
  }
  if (shot.interactionAnchors) {
    for (const [id, ov] of Object.entries(shot.interactionAnchors)) {
      reg.registerAnchor({
        id,
        kind: "surface",
        pos: [...ov.pos],
        normal: ov.normal ? [...ov.normal] : [0, 1, 0],
        heading: ov.heading,
      });
    }
  }
  return reg;
}

/**
 * Derives deterministic 7-stage InteractionSequenceSpecs from a shot's semantic actions (grab/lift/open_book/place_prop).
 */
export function deriveInteractionSpecs(shot: ShotSpec, anchors: InteractionAnchorRegistry): Map<string, InteractionSequenceSpec> {
  const byChar = new Map<string, InteractionSequenceSpec>();
  const propById = new Map(shot.props.map((p) => [p.id, p]));

  const interactTypes = new Set(["reach", "grab", "lift", "open_book", "close_book", "place_prop"]);
  const grouped = new Map<string, SemanticActionSpec[]>();
  for (const a of shot.actions) {
    if (!interactTypes.has(a.type) || !a.propId) continue;
    const key = `${a.characterId}::${a.propId}`;
    const arr = grouped.get(key) ?? [];
    arr.push(a);
    grouped.set(key, arr);
  }

  for (const [, list] of grouped) {
    list.sort((a, b) => a.fromFrame - b.fromFrame);
    const first = list[0];
    const last = list[list.length - 1];
    const prop = propById.get(first.propId!);
    if (!prop) continue;
    const asset = defaultAssetRegistry.get(prop.assetId);
    const hand = first.hand ?? (asset?.semanticTags.includes("two_handed") ? "both" : "R");
    const gripRAnchor = asset?.anchors.find((a) => a.kind === "grip_right" || a.kind === "grip_primary");
    const gripLAnchor = asset?.anchors.find((a) => a.kind === "grip_left" || a.kind === "grip_secondary");
    const gripOffsetR: V3 = gripRAnchor ? [...gripRAnchor.localPos] : [0.08, 0.02, 0.02];
    const gripOffsetL: V3 | undefined = hand === "both" || hand === "L"
      ? (gripLAnchor ? [...gripLAnchor.localPos] : [-0.08, 0.02, 0.02])
      : undefined;

    const restPos: V3 = prop.restAnchorId && anchors.getAnchor(prop.restAnchorId)
      ? [...anchors.requireAnchor(prop.restAnchorId).pos]
      : [...prop.pos];

    // Check if there is a carry action for this character/prop so placePos follows the carry destination
    const carryAct = shot.actions.find(
      (a) => a.characterId === first.characterId && a.type === "carry" && (!a.propId || a.propId === prop.id)
    );
    const placeAct = list.find((a) => a.type === "place_prop");
    let placePos: V3 = [...restPos];
    if (placeAct?.targetPos) placePos = [...placeAct.targetPos];
    else if (placeAct?.anchorId && anchors.getAnchor(placeAct.anchorId)) placePos = [...anchors.requireAnchor(placeAct.anchorId).pos];
    else if (carryAct?.targetPos) placePos = [carryAct.targetPos[0], restPos[1], carryAct.targetPos[2]];

    // Manipulated hold position (e.g. chest height in front of character, or raised slightly over desk for notebook)
    const isHeavy = (first.weight ?? 0) >= 0.5 || Boolean(asset?.semanticTags.includes("heavy"));
    const liftH = isHeavy ? 0.42 : 0.24;
    const manipulatedPos: V3 = first.targetPos
      ? [...first.targetPos]
      : [restPos[0], restPos[1] + liftH, restPos[2] + (isHeavy ? 0.04 : 0.14)];

    const spanStart = first.fromFrame;
    const spanEnd = Math.max(last.toFrame, spanStart + 36);
    const reachStart = spanStart;
    const contactFrame = Math.min(spanEnd - 24, reachStart + 8);
    const gripFrame = Math.min(spanEnd - 20, contactFrame + 4);
    const manipulateStart = Math.min(spanEnd - 14, gripFrame + 8);
    const releaseFrame = Math.max(manipulateStart + 6, spanEnd - 10);

    // If carrying, update manipulatedPos smoothly along character's walk trajectory inside caller (handled dynamically below)
    byChar.set(first.characterId, {
      id: `${first.characterId}_${prop.id}`,
      characterId: first.characterId,
      propId: prop.id,
      hand,
      frames: {
        approachStart: Math.max(0, spanStart - 10),
        reachStart,
        contactFrame,
        gripFrame,
        manipulateStart,
        releaseFrame,
        recoverEnd: spanEnd,
      },
      restPos,
      manipulatedPos,
      placePos,
      gripOffsetR,
      gripOffsetL,
      weight: first.weight ?? (isHeavy ? 0.85 : 0.15),
    });
  }
  return byChar;
}

/** Pure deterministic evaluation of a single global frame of any FilmSpec. */
export function evaluateFilmFrame(film: FilmSpec, globalFrame: number): EvaluatedFilmFrame {
  const introLen = film.intro?.enabled ? film.intro.durationFrames : 0;
  const timeline = computeShotTimeline(film);
  const shotsEnd = timeline.length ? timeline[timeline.length - 1].globalEnd : introLen;

  if (globalFrame < introLen) {
    return {
      globalFrame,
      segment: "intro",
      localFrame: globalFrame,
      shot: null,
      shotIndex: -1,
      anchors: new InteractionAnchorRegistry(),
      characters: new Map(),
      props: new Map(),
      camera: null,
      activeDialogueWords: [],
    };
  }

  if (globalFrame >= shotsEnd) {
    return {
      globalFrame,
      segment: "outro",
      localFrame: globalFrame - shotsEnd,
      shot: null,
      shotIndex: -1,
      anchors: new InteractionAnchorRegistry(),
      characters: new Map(),
      props: new Map(),
      camera: null,
      activeDialogueWords: [],
    };
  }

  const span = timeline.find((s) => globalFrame >= s.globalStart && globalFrame < s.globalEnd) ?? timeline[timeline.length - 1];
  const shot = film.shots[span.index];
  const localFrame = globalFrame - span.globalStart;
  const anchors = buildShotAnchorRegistry(shot);
  const interactionsByChar = deriveInteractionSpecs(shot, anchors);
  const dScale = film.dScale || 0.5;

  // Pass 1: Evaluate base character motions (and if a character carries a prop while walking, compute dynamic carry hold target!)
  const charResults = new Map<string, CharacterMotionResult>();
  const dynamicSpecs = new Map<string, InteractionSequenceSpec>();

  for (const placement of shot.characters) {
    const words = (shot.dialogue ?? [])
      .filter((d) => d.characterId === placement.characterId)
      .flatMap((d) => d.words);
    const exprs = shot.expressions.filter((e) => e.characterId === placement.characterId);
    let iSpec = interactionsByChar.get(placement.characterId);

    // If this character is carrying during a walk, keep manipulatedPos in front of their moving hips!
    if (iSpec) {
      const carryAct = shot.actions.find(
        (a) => a.characterId === placement.characterId && a.type === "carry"
      );
      if (carryAct && localFrame >= iSpec.frames.gripFrame && localFrame <= iSpec.frames.releaseFrame) {
        // Pre-sample hip position without interaction hand override
        const baseMove = evaluateCharacterMotion({
          placement,
          actions: shot.actions,
          expressions: exprs,
          words,
          anchors,
          dScale,
          frame: localFrame,
          durationFrames: shot.durationFrames,
          seed: shot.seed,
        });
        const hx = baseMove.pose.hips[0] * dScale;
        const hy = baseMove.pose.hips[1] * dScale;
        const hz = baseMove.pose.hips[2] * dScale;
        const g = baseMove.pose.turn;
        const carryHold: V3 = [
          hx + Math.sin(g) * 0.24,
          Math.max(0.32, hy - 0.08),
          hz + Math.cos(g) * 0.24,
        ];
        iSpec = { ...iSpec, manipulatedPos: carryHold };
      }
      dynamicSpecs.set(placement.characterId, iSpec);
    }

    const res = evaluateCharacterMotion({
      placement,
      actions: shot.actions,
      expressions: exprs,
      words,
      anchors,
      interactionSpec: iSpec,
      dScale,
      frame: localFrame,
      durationFrames: shot.durationFrames,
      seed: shot.seed,
    });
    charResults.set(placement.characterId, res);
  }

  // Pass 2: Build subject map for camera evaluation
  const subjects = new Map<string, CameraSubjectState>();
  for (const placement of shot.characters) {
    const r = charResults.get(placement.characterId)!;
    const hx = r.pose.hips[0] * dScale;
    const hy = r.pose.hips[1] * dScale;
    const hz = r.pose.hips[2] * dScale;
    subjects.set(placement.characterId, {
      id: placement.characterId,
      pos: [hx, anchors.getFloorY(hx, hz), hz],
      headPos: [hx, hy + 1.54 * dScale, hz],
      yaw: r.pose.turn,
    });
  }
  for (const p of shot.props) {
    subjects.set(p.id, {
      id: p.id,
      pos: [...p.pos],
      headPos: [p.pos[0], p.pos[1] + 0.12, p.pos[2]],
      yaw: p.rot?.[1] ?? 0,
    });
  }

  // Evaluate camera direction
  const camera = evaluateCameraDirection({
    spec: shot.camera,
    localFrame,
    durationFrames: shot.durationFrames,
    subjects,
    anchors,
  });

  // Pass 3: Solve exact Three.js skeletons using the real camera view vector
  const characters = new Map<string, EvaluatedCharacterFrame>();
  const toM = (v: THREE.Vector3): V3 => [v.x * dScale, v.y * dScale, v.z * dScale];

  for (const placement of shot.characters) {
    const motion = charResults.get(placement.characterId)!;
    const camD = new THREE.Vector3(camera.pos[0] / dScale, camera.pos[1] / dScale, camera.pos[2] / dScale);
    const toCam = camD
      .clone()
      .sub(new THREE.Vector3(motion.pose.hips[0], motion.pose.hips[1] + 1.5, motion.pose.hips[2]))
      .normalize();
    const joints = solvePose(motion.pose, toCam);
    characters.set(placement.characterId, {
      characterId: placement.characterId,
      wardrobeId: shot.wardrobe[placement.characterId] ?? placement.wardrobeId,
      pose: motion.pose,
      joints,
      worldHips: [motion.pose.hips[0] * dScale, motion.pose.hips[1] * dScale, motion.pose.hips[2] * dScale],
      worldHead: toM(joints.head),
      worldHandR: toM(joints.handR),
      worldHandL: toM(joints.handL),
      worldFootR: toM(joints.ankleR),
      worldFootL: toM(joints.ankleL),
      motion,
    });
  }

  // Pass 4: Solve prop transforms (strictly attached to solved IK hand grip transforms when held — ZERO floating!)
  const props = new Map<string, EvaluatedPropTransform>();
  for (const p of shot.props) {
    const restPos: V3 = p.restAnchorId && anchors.getAnchor(p.restAnchorId)
      ? [...anchors.requireAnchor(p.restAnchorId).pos]
      : [...p.pos];

    let evaluated: EvaluatedPropTransform = {
      id: p.id,
      assetId: p.assetId,
      pos: restPos,
      rot: p.rot ? [...p.rot] : [0, 0, 0],
      scale: p.scale ?? 1,
      attachedToCharacterId: null,
      attachedHand: null,
      openAmount: p.initialOpen ?? 0,
    };

    // Check if any character's interaction targets this prop
    for (const [charId, iSpec] of dynamicSpecs) {
      if (iSpec.propId !== p.id) continue;
      const cf = characters.get(charId);
      if (!cf?.motion.interaction) continue;
      const inter = cf.motion.interaction;
      if (inter.propAttached) {
        const attached = solveAttachedPropTransform({
          handWorldR: cf.worldHandR,
          handWorldL: cf.worldHandL,
          gripOffsetR: iSpec.gripOffsetR,
          gripOffsetL: iSpec.gripOffsetL,
          hand: iSpec.hand,
          baseYaw: cf.pose.turn,
        });
        evaluated = {
          ...evaluated,
          pos: attached.pos,
          rot: attached.rot,
          attachedToCharacterId: charId,
          attachedHand: iSpec.hand,
          gripWorldR: attached.gripWorldR,
          gripWorldL: attached.gripWorldL,
          openAmount: inter.openAmount,
        };
      } else {
        evaluated = {
          ...evaluated,
          pos: [...inter.propWorldPos],
          openAmount: inter.openAmount,
        };
      }
    }

    props.set(p.id, evaluated);
  }

  // Active dialogue words for caption overlay
  const activeDialogueWords = (shot.dialogue ?? [])
    .map((d) => d.words)
    .find((ws) => ws.length > 0 && localFrame >= ws[0].f0 - 2 && localFrame < ws[ws.length - 1].f1 + 10) ?? [];

  return {
    globalFrame,
    segment: "shot",
    localFrame,
    shot,
    shotIndex: span.index,
    anchors,
    characters,
    props,
    camera,
    activeDialogueWords,
  };
}
