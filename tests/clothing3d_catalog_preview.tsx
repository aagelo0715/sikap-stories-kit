import React, { useEffect, useRef } from "react";
import { Composition, continueRender, delayRender, registerRoot, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { buildCharacter, type Style3 } from "../kit/character/build";
import { applySiteLight, type SiteLight } from "../kit/character/paint";
import type { Pose3, V3 } from "../kit/character/skeleton";

interface OutfitCard {
  id: string;
  title: string;
  subtitle: string;
  style: Style3;
  pose: Pose3;
}

const turnRad = (25 * Math.PI) / 180;
const basePose = (opts: { smile?: boolean; idSway?: [number, number] } = {}): Pose3 => ({
  hips: [0, 1.24, 0],
  turn: turnRad * 0.85,
  lean: [0, 0.02],
  head: {
    turn: turnRad,
    tilt: 0.02,
    swing: 0.12,
    hairMotion: { frame: 36, vel: [0.16, 0, 0.24], bob: 0.14, wind: [0.35, 0, -0.15] },
  },
  idSway: opts.idSway ?? [0.10, 0.04],
  footR: { p: [-0.22, 0.06, 0], heading: turnRad * 0.6 },
  footL: { p: [0.22, 0.06, 0], heading: turnRad * 0.6 },
  handR: [-0.56, 1.24, 0.22],
  handL: [0.56, 1.24, 0.22],
  face: opts.smile
    ? { eyes: "O", mouth: "smile", brows: { ang: 0.06, height: 0.03 }, eyesY: 0.025 }
    : { eyes: "moon", lid: 0.30, mouth: "smirk", mouthTilt: 0.06, brows: { ang: -0.06, height: 0.02 }, eyesY: 0.025 },
});

const OUTFITS: OutfitCard[] = [
  // 1. DepEd White Polo (polo_collar + tucked 3D belt + chest pocket + swinging 3D ID + navy 3D shorts)
  {
    id: "01_deped_white_polo",
    title: "1. DepEd White Polo",
    subtitle: "polo_collar · tucked · 3D ID · shorts",
    pose: basePose({ smile: true, idSway: [0.14, 0.05] }),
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
  // 2. Everyday Crew-Neck Tee (crew_neck + untucked 3D flared hem + armpit/waist wrinkles + denim 3D shorts)
  {
    id: "02_everyday_crew_tee",
    title: "2. Everyday Crew Tee",
    subtitle: "crew_neck · untucked hem · denim shorts",
    pose: basePose({ smile: true }),
    style: {
      stripeA: "#587EA3", stripeB: "#FFFFFF", bandana: "#587EA3", dots: "#FFFFFF",
      skin: "#F9DFC8", skinShade: [0.88, 0.78, 0.84], width: 1.02, size: 1.0, seed: 202, hat: null,
      hair: { preset: "anime3d_french_crop", color: "#332420", rimColor: "#FFC66E", rimStrength: 0.46 },
      sleeves: { lengthFrac: 0.54 },
      shorts: { lengthFrac: 0.70, color: "#364E6E", hemColor: "#2C415C", hemFrac: 0.15 },
      clothes: [
        { t: "plain", color: "#587EA3" },
        { t: "band", s0: 0, s1: 0.32, color: "#364E6E" },
        { t: "wrinkles", mode: "untucked", intensity: 0.54 },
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
  // 3. Plaid Flannel Button-Up (polo_collar + 3D buttons + suspenders + wrinkles + tucked belt)
  {
    id: "03_plaid_flannel",
    title: "3. Plaid Flannel",
    subtitle: "polo_collar · 3D buttons · suspenders",
    pose: basePose(),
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
        { t: "wrinkles", mode: "tucked", intensity: 0.52 },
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
  // 4. Pahenante Work Tee (crew_neck + sweat/wrinkle detail + draped bimpo towel + untucked hem)
  {
    id: "04_pahenante_work_tee",
    title: "4. Pahenante Work Tee",
    subtitle: "crew_neck · sweat folds · bimpo towel",
    pose: basePose(),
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
        { t: "wrinkles", mode: "sweat", intensity: 0.58 },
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
  // 5. Street Hoodie (hoodie_collar + dangling drawstrings + wrinkles + untucked hem)
  {
    id: "05_street_hoodie",
    title: "5. Street Hoodie",
    subtitle: "hoodie_collar · drawstrings · wrinkles",
    pose: basePose(),
    style: {
      stripeA: "#455B54", stripeB: "#EAE6DC", bandana: "#455B54", dots: "#FFFFFF",
      skin: "#F9DFC8", skinShade: [0.88, 0.78, 0.84], width: 1.06, size: 1.0, seed: 505, hat: null,
      hair: { preset: "anime3d_curtain_wolf", color: "#2F221E", rimColor: "#FFC66E", rimStrength: 0.46 },
      sleeves: { lengthFrac: 0.80, cuffColor: "#344640", cuffFrac: 0.18 },
      shorts: { lengthFrac: 0.72, color: "#2D323E", hemColor: "#232732", hemFrac: 0.14 },
      clothes: [
        { t: "plain", color: "#455B54" },
        { t: "band", s0: 0, s1: 0.30, color: "#2D323E" },
        { t: "wrinkles", mode: "untucked", intensity: 0.52 },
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
  // 6. Graduation Toga (toga_collar + honor sash + hanging gold medals + graduation cap)
  {
    id: "06_graduation_toga",
    title: "6. Graduation Toga",
    subtitle: "toga_collar · honor sash · gold medals",
    pose: basePose({ smile: true }),
    style: {
      stripeA: "#2E3548", stripeB: "#F2C037", bandana: "#2E3548", dots: "#FFFFFF",
      skin: "#F9DFC8", skinShade: [0.88, 0.78, 0.84], width: 1.04, size: 1.0, seed: 606, hat: null,
      hair: { preset: "anime3d_female_long_straight", color: "#2C201F", rimColor: "#FFC66E", rimStrength: 0.46 },
      headprop: { type: "graduation_cap", color: "#2B3245", accentColor: "#F2C037" },
      sleeves: { lengthFrac: 0.82, cuffColor: "#F2C037", cuffFrac: 0.15 },
      shorts: { lengthFrac: 0.74, color: "#282E40" },
      clothes: [
        { t: "plain", color: "#2E3548" },
        { t: "wrinkles", mode: "untucked", intensity: 0.46 },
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

const SUN_DIR: V3 = [0.46, 0.78, 0.42];
const SUNSET_SITE: SiteLight = {
  color: "#FFE2B8",
  ambient: "#A4ACC8",
  lamps: [{ pos: [-1.4, 1.4, -1.0], color: "#FF9B42", strength: 0.48, reach: 3.8 }],
};

function makeNeutralStudioTex(): THREE.CanvasTexture {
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

const Clothing3DCatalogFrame: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const card = OUTFITS[Math.max(0, Math.min(OUTFITS.length - 1, frame))];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const handle = delayRender(`Render clothing frame ${frame}: ${card.id}`);

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const skyTex = makeNeutralStudioTex();
    const scene = new THREE.Scene();
    scene.background = skyTex;

    const sun = new THREE.DirectionalLight("#FFE0B0", 2.45);
    sun.position.set(SUN_DIR[0] * 4.5, SUN_DIR[1] * 4.5 + 1.2, SUN_DIR[2] * 4.5);
    sun.target.position.set(0, 0.98, 0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 10;
    sun.shadow.camera.left = -1.4;
    sun.shadow.camera.right = 1.4;
    sun.shadow.camera.top = 1.8;
    sun.shadow.camera.bottom = -0.8;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.012;
    sun.shadow.radius = 2.6;
    scene.add(sun, sun.target);

    scene.add(new THREE.HemisphereLight("#B8C2DE", "#825B48", 0.92));

    const camPos: V3 = card.id === "06_graduation_toga" ? [0, 1.12, 2.26] : [0, 1.04, 2.08];
    const charGrp = buildCharacter(card.pose, card.style, {
      cam: [camPos[0] * 2, camPos[1] * 2, camPos[2] * 2],
      light: SUN_DIR,
      ground: 0,
      site: SUNSET_SITE,
    });
    charGrp.scale.setScalar(0.5);
    applySiteLight(charGrp, SUNSET_SITE);
    scene.add(charGrp);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 30);
    camera.position.set(...camPos);
    camera.lookAt(0, card.id === "06_graduation_toga" ? 1.02 : 0.94, 0);

    renderer.render(scene, camera);

    if (typeof charGrp.userData?.dispose === "function") charGrp.userData.dispose();
    skyTex.dispose();
    renderer.dispose();
    continueRender(handle);
  }, [frame, width, height, card]);

  return (
    <div style={{ width, height, position: "relative", overflow: "hidden", background: "#2A2C34" }}>
      <canvas ref={canvasRef} width={width} height={height} style={{ width, height, display: "block" }} />
      <div
        style={{
          position: "absolute",
          left: 14,
          right: 14,
          top: 14,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "9px 12px",
          borderRadius: 10,
          background: "rgba(20, 14, 12, 0.84)",
          border: "1px solid rgba(255, 204, 120, 0.42)",
          fontFamily: "Arial, sans-serif",
        }}
      >
        <div style={{ color: "#FFE6C2", fontWeight: 800, fontSize: 17 }}>{card.title}</div>
        <div style={{ color: "#FFC66E", fontWeight: 700, fontSize: 12 }}>{card.subtitle}</div>
      </div>
    </div>
  );
};

export const ClothingCatalogRoot: React.FC = () => (
  <Composition
    id="Clothing3DCatalog"
    component={Clothing3DCatalogFrame}
    durationInFrames={OUTFITS.length}
    fps={30}
    width={540}
    height={960}
  />
);

registerRoot(ClothingCatalogRoot);
