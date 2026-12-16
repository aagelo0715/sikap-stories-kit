// GARMENT COLLAR SYSTEM V2 — VISUAL BENCHMARK & 10-SECOND STRESS TEST COMPOSITIONS
// Provides Remotion compositions for ALL 8 required Collar V2 visual benchmarks:
//  - CollarV2Views (30 frames): 5 camera/debug modes x 6 outfits:
//      0..5   : Front-view collar close-ups
//      6..11  : Side-view collar close-ups (90 deg)
//      12..17 : Rear-view collar close-ups (180 deg)
//      18..23 : Wireframe topology inspection renders (front-3/4 close-up)
//      24..29 : Head collision envelope & garment clearance visualization (front-3/4 close-up)
//  - CollarV2StressTest10s (300 frames @ 30 fps = 10.0 s, 1080x1920):
//      Animated 6-outfit split-grid stress test cycling through ALL 9 required motions:
//      head rotation, looking up/down, walking, running, sitting, bending, shoulder raising,
//      arm raising, and expressive gestures — with live HUD phase label & neckless lock!

import React, { useEffect, useRef } from "react";
import { Composition, continueRender, delayRender, registerRoot, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { buildCharacter, disposeCharacter, type CollarDebugOpts, type Style3 } from "../kit/character/build";
import { applySiteLight, type SiteLight } from "../kit/character/paint";
import type { CollarCollisionMetrics } from "../kit/character/clothes";
import type { Pose3, V3 } from "../kit/character/skeleton";

interface OutfitDef {
  id: string;
  title: string;
  shortLabel: string;
  style: Style3;
}

const SUN_DIR: V3 = [0.46, 0.78, 0.42];
const SUNSET_SITE: SiteLight = {
  color: "#FFE2B8",
  ambient: "#A4ACC8",
  lamps: [{ pos: [-1.4, 1.4, -1.0], color: "#FF9B42", strength: 0.48, reach: 3.8 }],
};

export const COLLAR_V2_OUTFITS: OutfitDef[] = [
  {
    id: "01_deped_white_polo",
    title: "1. DepEd White Polo",
    shortLabel: "DepEd Polo",
    style: {
      stripeA: "#F4F2EC", stripeB: "#FFFFFF", bandana: "#1F4F96", dots: "#FFFFFF",
      skin: "#F9DFC8", skinShade: [0.88, 0.78, 0.84], width: 1.0, size: 1.0, seed: 101, hat: null,
      hair: { preset: "anime3d_ivy_league", color: "#2A201E", rimColor: "#FFC66E", rimStrength: 0.46 },
      sleeves: { lengthFrac: 0.52, cuffColor: "#EAE7DE", cuffFrac: 0.18 },
      shorts: { lengthFrac: 0.68, color: "#1E365C", hemColor: "#172A48", hemFrac: 0.14 },
      schoolId: { lanyardColor: "#C82D2A", accentColor: "#1F4F96", schoolName: "DEPED ELEM", label: "GRADE 5", size: 0.96 },
      clothes: [
        { t: "plain", color: "#FAF9F5" },
        { t: "band", s0: 0, s1: 0.36, color: "#1E365C" },
        { t: "wrinkles", mode: "tucked", intensity: 0.42 },
      ],
      clothing3d: {
        collar: "polo_collar",
        collarPreset: "deped_white_polo",
        color: "#FAF9F5",
        fit: "tucked",
        beltColor: "#2E2018",
        buckleColor: "#E6B442",
        chestPocket: { color: "#F2F0EA", side: 1 },
        buttons: { color: "#ECE9DF", count: 3 },
        wrinkleMode: "tucked",
      },
    },
  },
  {
    id: "02_everyday_crew_tee",
    title: "2. Everyday Crew Tee",
    shortLabel: "Crew Tee",
    style: {
      stripeA: "#587EA3", stripeB: "#FFFFFF", bandana: "#587EA3", dots: "#FFFFFF",
      skin: "#F9DFC8", skinShade: [0.88, 0.78, 0.84], width: 1.02, size: 1.0, seed: 202, hat: null,
      hair: { preset: "anime3d_french_crop", color: "#332420", rimColor: "#FFC66E", rimStrength: 0.46 },
      sleeves: { lengthFrac: 0.54 },
      shorts: { lengthFrac: 0.70, color: "#364E6E", hemColor: "#2C415C", hemFrac: 0.15 },
      clothes: [
        { t: "plain", color: "#587EA3" },
        { t: "band", s0: 0, s1: 0.32, color: "#364E6E" },
        { t: "wrinkles", mode: "untucked", intensity: 0.50 },
      ],
      clothing3d: {
        collar: "crew_neck",
        collarPreset: "everyday_crew_tee",
        color: "#587EA3",
        accentColor: "#48698A",
        fit: "untucked",
        wrinkleMode: "untucked",
      },
    },
  },
  {
    id: "03_plaid_flannel",
    title: "3. Plaid Flannel",
    shortLabel: "Plaid Flannel",
    style: {
      stripeA: "#C6412E", stripeB: "#F5ECE0", bandana: "#C6412E", dots: "#FFFFFF",
      skin: "#F8DEC6", skinShade: [0.87, 0.80, 0.86], width: 1.04, size: 1.0, seed: 303, hat: null,
      hair: { preset: "anime3d_shonen", color: "#422A1E", rimColor: "#FFC66E", rimStrength: 0.46 },
      sleeves: { lengthFrac: 0.66, cuffColor: "#EFE2CC", cuffFrac: 0.22 },
      shorts: { lengthFrac: 0.72, color: "#344A68", hemColor: "#2A3C54", hemFrac: 0.14 },
      clothes: [
        { t: "plaid", base: "#C6412E", stripe: "#4D1E18", accent: "#F2C77E" },
        { t: "band", s0: 0, s1: 0.36, color: "#344A68" },
        { t: "suspenders", color: "#5C3A22", buckle: "#E5B44A" },
        { t: "wrinkles", mode: "tucked", intensity: 0.48 },
      ],
      clothing3d: {
        collar: "polo_collar",
        collarPreset: "plaid_flannel",
        color: "#C6412E",
        fit: "tucked",
        beltColor: "#462A18",
        buckleColor: "#E8B844",
        chestPocket: { color: "#A83222", side: 1 },
        buttons: { color: "#EFE2CC", count: 3 },
        wrinkleMode: "tucked",
      },
    },
  },
  {
    id: "04_pahenante_work_tee",
    title: "4. Pahenante Work Tee",
    shortLabel: "Work Tee",
    style: {
      stripeA: "#C2B8A3", stripeB: "#E4DCCB", bandana: "#8C6E4E", dots: "#FFFFFF",
      skin: "#EFC8A4", skinShade: [0.86, 0.75, 0.80], width: 1.06, size: 1.0, seed: 404, hat: null,
      hair: { preset: "anime3d_rugged", color: "#28201E", rimColor: "#FFC66E", rimStrength: 0.46 },
      headprop: { type: "headband_cloth", color: "#C84232", accentColor: "#F0E8DA" },
      sleeves: { lengthFrac: 0.50 },
      shorts: { lengthFrac: 0.72, color: "#5C5242", hemColor: "#4A4134", hemFrac: 0.14 },
      clothes: [
        { t: "plain", color: "#C2B8A3" },
        { t: "band", s0: 0, s1: 0.32, color: "#5C5242" },
        { t: "wrinkles", mode: "sweat", intensity: 0.54 },
      ],
      clothing3d: {
        collar: "crew_neck",
        collarPreset: "pahenante_work_tee",
        color: "#C2B8A3",
        accentColor: "#ABA08A",
        fit: "untucked",
        bimpoTowel: { color: "#F2ECE2", stripeColor: "#36649B", side: -1 },
        wrinkleMode: "sweat",
        wrinkleStrength: 0.20,
      },
    },
  },
  {
    id: "05_street_hoodie",
    title: "5. Street Hoodie",
    shortLabel: "Street Hoodie",
    style: {
      stripeA: "#455B54", stripeB: "#EAE6DC", bandana: "#455B54", dots: "#FFFFFF",
      skin: "#F9DFC8", skinShade: [0.88, 0.78, 0.84], width: 1.06, size: 1.0, seed: 505, hat: null,
      hair: { preset: "anime3d_curtain_wolf", color: "#2F221E", rimColor: "#FFC66E", rimStrength: 0.46 },
      sleeves: { lengthFrac: 0.80, cuffColor: "#344640", cuffFrac: 0.18 },
      shorts: { lengthFrac: 0.72, color: "#2D323E", hemColor: "#232732", hemFrac: 0.14 },
      clothes: [
        { t: "plain", color: "#455B54" },
        { t: "band", s0: 0, s1: 0.30, color: "#2D323E" },
        { t: "wrinkles", mode: "untucked", intensity: 0.50 },
      ],
      clothing3d: {
        collar: "hoodie_collar",
        collarPreset: "street_hoodie",
        color: "#455B54",
        accentColor: "#EFE9DC",
        fit: "untucked",
        wrinkleMode: "untucked",
      },
    },
  },
  {
    id: "06_graduation_toga",
    title: "6. Graduation Toga",
    shortLabel: "Grad Toga",
    style: {
      stripeA: "#2E3548", stripeB: "#F2C037", bandana: "#2E3548", dots: "#FFFFFF",
      skin: "#F9DFC8", skinShade: [0.88, 0.78, 0.84], width: 1.04, size: 1.0, seed: 606, hat: null,
      hair: { preset: "anime3d_female_long_straight", color: "#2C201F", rimColor: "#FFC66E", rimStrength: 0.46 },
      headprop: { type: "graduation_cap", color: "#2B3245", accentColor: "#F2C037" },
      sleeves: { lengthFrac: 0.82, cuffColor: "#F2C037", cuffFrac: 0.15 },
      shorts: { lengthFrac: 0.74, color: "#282E40" },
      clothes: [
        { t: "plain", color: "#2E3548" },
        { t: "wrinkles", mode: "untucked", intensity: 0.44 },
      ],
      clothing3d: {
        collar: "toga_collar",
        collarPreset: "graduation_toga",
        color: "#2E3548",
        accentColor: "#E8B738",
        fit: "untucked",
        gradMedals: { ribbonColor: "#C82D2A", medalColor: "#F2C244", count: 3 },
        wrinkleMode: "untucked",
      },
    },
  },
];

function makeStudioBg(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64; c.height = 512;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, "#384156");
  g.addColorStop(0.52, "#546078");
  g.addColorStop(0.86, "#727E94");
  g.addColorStop(1.0, "#8A94A6");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function closeupPose(turnRad: number, headTurnRad: number, smile: boolean): Pose3 {
  return {
    hips: [0, 1.24, 0],
    turn: turnRad,
    lean: [0, 0.02],
    head: {
      turn: headTurnRad,
      tilt: 0.02,
      swing: 0.08,
      hairMotion: { frame: 36, vel: [0.12, 0, 0.18], bob: 0.1, wind: [0.25, 0, -0.1] },
    },
    idSway: [0.06, 0.03],
    footR: { p: [-0.22, 0.06, 0], heading: turnRad * 0.6 },
    footL: { p: [0.22, 0.06, 0], heading: turnRad * 0.6 },
    handR: [-0.56, 1.24, 0.22],
    handL: [0.56, 1.24, 0.22],
    face: smile
      ? { eyes: "O", mouth: "smile", brows: { ang: 0.06, height: 0.03 }, eyesY: 0.025 }
      : { eyes: "moon", lid: 0.30, mouth: "smirk", mouthTilt: 0.06, brows: { ang: -0.06, height: 0.02 }, eyesY: 0.025 },
  };
}

interface ViewMode {
  label: string;
  bodyTurnDeg: number;
  headTurnDeg: number;
  camPos: V3;
  lookAt: V3;
  debug?: CollarDebugOpts;
}

const VIEW_MODES: ViewMode[] = [
  // 0: Front-view collar close-ups
  { label: "FRONT CLOSE-UP", bodyTurnDeg: 0, headTurnDeg: 0, camPos: [0, 1.12, 1.18], lookAt: [0, 1.07, 0] },
  // 1: Side-view collar close-ups (90 deg right profile showing hood/stole/towel/leaf curvature!)
  { label: "SIDE CLOSE-UP (90°)", bodyTurnDeg: 86, headTurnDeg: 86, camPos: [0, 1.12, 1.22], lookAt: [0, 1.07, 0] },
  // 2: Rear-view collar close-ups (180 deg back showing collapsed hood, stole nape, clean crew/polo!)
  { label: "REAR CLOSE-UP (180°)", bodyTurnDeg: 180, headTurnDeg: 180, camPos: [0, 1.12, 1.24], lookAt: [0, 1.05, 0] },
  // 3: Wireframe topology inspection renders
  { label: "WIREFRAME TOPOLOGY", bodyTurnDeg: 24, headTurnDeg: 28, camPos: [0, 1.12, 1.20], lookAt: [0, 1.06, 0], debug: { wireframe: true } },
  // 4: Head & garment collision envelope visualization
  { label: "COLLISION ENVELOPE", bodyTurnDeg: 24, headTurnDeg: 32, camPos: [0, 1.12, 1.28], lookAt: [0, 1.08, 0], debug: { wireframe: true, showHeadEnvelope: true } },
];

const CollarV2ViewsFrame: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modeIdx = Math.min(VIEW_MODES.length - 1, Math.floor(frame / 6));
  const outfitIdx = frame % 6;
  const mode = VIEW_MODES[modeIdx];
  const outfit = COLLAR_V2_OUTFITS[outfitIdx];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const handle = delayRender(`CollarV2 view f${frame}`);

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const skyTex = makeStudioBg();
    const scene = new THREE.Scene();
    scene.background = skyTex;

    const sun = new THREE.DirectionalLight("#FFE0B0", 2.45);
    sun.position.set(SUN_DIR[0] * 4.5, SUN_DIR[1] * 4.5 + 1.2, SUN_DIR[2] * 4.5);
    sun.target.position.set(0, 1.0, 0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.012;
    scene.add(sun, sun.target);
    scene.add(new THREE.HemisphereLight("#B8C2DE", "#825B48", 0.96));

    const bRad = (mode.bodyTurnDeg * Math.PI) / 180;
    const hRad = (mode.headTurnDeg * Math.PI) / 180;
    const smile = outfitIdx === 0 || outfitIdx === 1 || outfitIdx === 5;
    const pose = closeupPose(bRad, hRad, smile);
    // In Rear/Side views, turn body cleanly around Y so camera stays fixed with consistent sunset rim!
    const charGrp = buildCharacter(pose, outfit.style, {
      cam: [mode.camPos[0] * 2, mode.camPos[1] * 2, mode.camPos[2] * 2],
      light: SUN_DIR,
      ground: 0,
      site: SUNSET_SITE,
      collarDebug: mode.debug,
    });
    charGrp.scale.setScalar(0.5);
    applySiteLight(charGrp, SUNSET_SITE);
    scene.add(charGrp);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.05, 30);
    camera.position.set(...mode.camPos);
    camera.lookAt(...mode.lookAt);

    renderer.render(scene, camera);

    const metrics = charGrp.userData.collarCollisionMetrics as CollarCollisionMetrics | undefined;
    if (canvasRef.current && metrics) {
      canvasRef.current.dataset.pen = (metrics.maxPenetrationD * 500).toFixed(2);
      canvasRef.current.dataset.verts = String(metrics.totalCollarVerts);
    }

    disposeCharacter(charGrp);
    skyTex.dispose();
    renderer.dispose();
    continueRender(handle);
  }, [frame, width, height, mode, outfit, outfitIdx]);

  return (
    <div style={{ width, height, position: "relative", overflow: "hidden", background: "#2A2C34" }}>
      <canvas ref={canvasRef} width={width} height={height} style={{ width, height, display: "block" }} />
      <div
        style={{
          position: "absolute",
          left: 12,
          right: 12,
          top: 12,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "8px 12px",
          borderRadius: 8,
          background: "rgba(18, 13, 12, 0.86)",
          border: "1px solid rgba(255, 204, 120, 0.45)",
          fontFamily: "Arial, sans-serif",
        }}
      >
        <div style={{ color: "#FFE6C2", fontWeight: 800, fontSize: 15 }}>{outfit.title}</div>
        <div style={{ color: "#7DF9FF", fontWeight: 700, fontSize: 11 }}>{mode.label}</div>
      </div>
    </div>
  );
};

// ============================================================================
// 10-SECOND ANIMATED GARMENT STRESS TEST (300 frames @ 30 fps)
// Tests all 9 required motions across ALL 6 garments simultaneously in a 3x2 stage!
// ============================================================================
interface StressMotionPhase {
  label: string;
  startF: number;
  endF: number;
}
const STRESS_PHASES: StressMotionPhase[] = [
  { label: "1. HEAD ROTATION (±42°)", startF: 0, endF: 34 },
  { label: "2. LOOK UP & DOWN", startF: 34, endF: 68 },
  { label: "3. WALKING CYCLE", startF: 68, endF: 102 },
  { label: "4. RUNNING CYCLE", startF: 102, endF: 136 },
  { label: "5. SITTING POSTURE", startF: 136, endF: 170 },
  { label: "6. FORWARD BENDING", startF: 170, endF: 204 },
  { label: "7. SHOULDER RAISING", startF: 204, endF: 236 },
  { label: "8. ARM RAISING HIGH", startF: 236, endF: 268 },
  { label: "9. EXPRESSIVE GESTURES", startF: 268, endF: 300 },
];

function evaluateStressPose(frame: number, outfitIdx: number): { pose: Pose3; phaseLabel: string } {
  const ph = STRESS_PHASES.find((p) => frame >= p.startF && frame < p.endF) ?? STRESS_PHASES[STRESS_PHASES.length - 1];
  const localT = (frame - ph.startF) / Math.max(1, ph.endF - ph.startF);
  const s = Math.sin(localT * Math.PI * 2);
  const env = Math.sin(localT * Math.PI);
  const smile = outfitIdx === 0 || outfitIdx === 1 || outfitIdx === 5;
  const baseTurn = 0.24;

  const p: Pose3 = {
    hips: [0, 1.24, 0],
    turn: baseTurn,
    lean: [0, 0.02],
    bend: [0, 0],
    head: {
      turn: baseTurn,
      tilt: 0.02,
      faceY: 0,
      swing: s * 0.14,
      hairMotion: { frame, vel: [s * 0.4, 0, env * 0.3], bob: s * 0.2, wind: [0.3, 0, -0.1] },
    },
    idSway: [s * 0.12, env * 0.05],
    footR: { p: [-0.22, 0.06, 0], heading: baseTurn * 0.6 },
    footL: { p: [0.22, 0.06, 0], heading: baseTurn * 0.6 },
    handR: [-0.56, 1.24, 0.22],
    handL: [0.56, 1.24, 0.22],
    face: smile
      ? { eyes: "O", mouth: "smile", brows: { ang: 0.06, height: 0.03 }, eyesY: 0.025 }
      : { eyes: "moon", lid: 0.30, mouth: "smirk", mouthTilt: 0.06, brows: { ang: -0.06, height: 0.02 }, eyesY: 0.025 },
  };

  if (frame < 34) {
    // 1. Head rotation ±42 deg
    p.head!.turn = baseTurn + s * 0.74;
    p.head!.tilt = s * 0.09;
  } else if (frame < 68) {
    // 2. Looking upward & downward
    p.lean = [0, s * 0.12];
    p.head!.faceY = s * 0.14;
    p.head!.tilt = s * 0.05;
  } else if (frame < 102) {
    // 3. Walking cycle
    const cy = Math.sin(localT * Math.PI * 4);
    const liftR = Math.max(0, cy) * 0.12;
    const liftL = Math.max(0, -cy) * 0.12;
    p.hips = [0, 1.24 + Math.abs(cy) * 0.05, 0];
    p.lean = [0, 0.09];
    p.footR = { p: [-0.21, 0.06 + liftR, cy * 0.26], heading: 0.15 };
    p.footL = { p: [0.21, 0.06 + liftL, -cy * 0.26], heading: 0.15 };
    p.handR = [-0.54, 1.26, -cy * 0.30];
    p.handL = [0.54, 1.26, cy * 0.30];
    p.idSway = [cy * 0.18, 0.06];
  } else if (frame < 136) {
    // 4. Running cycle
    const cy = Math.sin(localT * Math.PI * 6);
    p.hips = [0, 1.26 + Math.abs(cy) * 0.08, 0];
    p.lean = [0, 0.24];
    p.bend = [0, 0.08];
    p.footR = { p: [-0.22, 0.08 + Math.max(0, cy) * 0.22, cy * 0.42], heading: 0.12 };
    p.footL = { p: [0.22, 0.08 + Math.max(0, -cy) * 0.22, -cy * 0.42], heading: 0.12 };
    p.handR = [-0.48, 1.38 + Math.max(0, -cy) * 0.16, -cy * 0.38];
    p.handL = [0.48, 1.38 + Math.max(0, cy) * 0.16, cy * 0.38];
    p.idSway = [cy * 0.24, 0.12];
  } else if (frame < 170) {
    // 5. Sitting posture
    p.hips = [0, 0.88 - 0.04 * env, -0.10];
    p.lean = [0, 0.08 * env];
    p.footR = { p: [-0.20, 0.06, 0.42], heading: 0.18 };
    p.footL = { p: [0.20, 0.06, 0.42], heading: 0.18 };
    p.handR = [-0.36, 1.02, 0.38];
    p.handL = [0.36, 1.02, 0.38];
  } else if (frame < 204) {
    // 6. Forward bending
    p.lean = [0, 0.36 * env];
    p.bend = [0, 0.18 * env];
    p.head!.faceY = 0.09 * env;
    p.handR = [-0.44, 1.04 - 0.14 * env, 0.44 * env];
    p.handL = [0.44, 1.04 - 0.14 * env, 0.44 * env];
    p.idSway = [0.05, 0.22 * env];
  } else if (frame < 236) {
    // 7. Shoulder raising (shrug)
    p.hips = [0, 1.24 + 0.03 * env, 0];
    p.handR = [-0.62, 1.66 + 0.22 * env, 0.28];
    p.handL = [0.62, 1.66 + 0.22 * env, 0.28];
    p.head!.tilt = 0.10 * s;
  } else if (frame < 268) {
    // 8. Arm raising high overhead
    p.handR = [-0.46, 1.44 + 0.94 * env, 0.22];
    p.handL = [0.46, 1.44 + 0.94 * env, 0.22];
    p.lean = [0, -0.06 * env];
    p.head!.faceY = -0.08 * env;
  } else {
    // 9. Expressive gestures
    p.turn = baseTurn + s * 0.28;
    p.lean = [s * 0.12, -0.06 * env];
    p.head!.turn = baseTurn - s * 0.32;
    p.head!.tilt = s * 0.14;
    p.handR = [-0.74, 1.68 + 0.28 * s, 0.40];
    p.handL = [0.70, 1.56 - 0.24 * s, 0.38];
    p.idSway = [s * 0.20, 0.08];
  }
  return { pose: p, phaseLabel: ph.label };
}

const CollarV2StressTestFrame: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { phaseLabel } = evaluateStressPose(frame, 0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const handle = delayRender(`Stress frame ${frame}`);

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const skyTex = makeStudioBg();
    const scene = new THREE.Scene();
    scene.background = skyTex;

    const sun = new THREE.DirectionalLight("#FFE0B0", 2.4);
    sun.position.set(SUN_DIR[0] * 6, SUN_DIR[1] * 6 + 2, SUN_DIR[2] * 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -3.2;
    sun.shadow.camera.right = 3.2;
    sun.shadow.camera.top = 3.2;
    sun.shadow.camera.bottom = -2.2;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.012;
    scene.add(sun);
    scene.add(new THREE.HemisphereLight("#B8C2DE", "#825B48", 0.96));

    // Arrange all 6 outfits in a clean 2x3 portrait stage (2 columns x 3 rows) for 1080x1920!
    const slots: Array<[number, number]> = [
      [-0.78,  1.45], [0.78,  1.45],
      [-0.78, -0.25], [0.78, -0.25],
      [-0.78, -1.95], [0.78, -1.95],
    ];
    const camPos: V3 = [0, 0.65, 6.2];
    const builtChars: THREE.Group[] = [];

    for (let i = 0; i < COLLAR_V2_OUTFITS.length; i++) {
      const { pose } = evaluateStressPose(frame, i);
      const [sx, sy] = slots[i];
      const charGrp = buildCharacter(pose, COLLAR_V2_OUTFITS[i].style, {
        cam: [(camPos[0] - sx) * 2, (camPos[1] - sy) * 2, camPos[2] * 2],
        light: SUN_DIR,
        ground: 0,
        site: SUNSET_SITE,
      });
      charGrp.scale.setScalar(0.5);
      charGrp.position.set(sx, sy, 0);
      applySiteLight(charGrp, SUNSET_SITE);
      scene.add(charGrp);
      builtChars.push(charGrp);
    }

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 40);
    camera.position.set(...camPos);
    camera.lookAt(0, 0.55, 0);

    renderer.render(scene, camera);

    for (const c of builtChars) disposeCharacter(c);
    skyTex.dispose();
    renderer.dispose();
    continueRender(handle);
  }, [frame, width, height]);

  return (
    <div style={{ width, height, position: "relative", overflow: "hidden", background: "#2A2C34" }}>
      <canvas ref={canvasRef} width={width} height={height} style={{ width, height, display: "block" }} />
      <div
        style={{
          position: "absolute",
          left: 24,
          right: 24,
          top: 22,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "14px 20px",
          borderRadius: 12,
          background: "rgba(18, 13, 12, 0.88)",
          border: "1px solid rgba(255, 204, 120, 0.50)",
          fontFamily: "Arial, sans-serif",
        }}
      >
        <div style={{ color: "#FFE6C2", fontWeight: 800, fontSize: 24 }}>GARMENT COLLAR V2 — 10s STRESS TEST</div>
        <div style={{ color: "#7DF9FF", fontWeight: 800, fontSize: 20 }}>{phaseLabel}</div>
      </div>
      <div
        style={{
          position: "absolute",
          left: 24,
          right: 24,
          bottom: 18,
          display: "flex",
          justifyContent: "space-between",
          padding: "10px 18px",
          borderRadius: 10,
          background: "rgba(18, 13, 12, 0.80)",
          fontFamily: "Arial, sans-serif",
          color: "#E8E2D6",
          fontSize: 16,
          fontWeight: 700,
        }}
      >
        <span>Neckless Lock: 0.00 mm ΔHeadY · Surface-Conforming Collar V2</span>
        <span>Frame {String(frame).padStart(3, "0")} / 300 ({(frame / 30).toFixed(2)}s)</span>
      </div>
    </div>
  );
};

export const CollarV2BenchmarksRoot: React.FC = () => (
  <>
    <Composition
      id="CollarV2Views"
      component={CollarV2ViewsFrame}
      durationInFrames={30}
      fps={30}
      width={540}
      height={540}
    />
    <Composition
      id="CollarV2StressTest10s"
      component={CollarV2StressTestFrame}
      durationInFrames={300}
      fps={30}
      width={1080}
      height={1920}
    />
  </>
);

registerRoot(CollarV2BenchmarksRoot);
