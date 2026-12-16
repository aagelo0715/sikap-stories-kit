import React, { useEffect, useRef } from "react";
import { Composition, continueRender, delayRender, registerRoot, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { buildCharacter, type Style3 } from "../kit/character/build";
import { applySiteLight, type SiteLight } from "../kit/character/paint";
import type { Pose3, V3 } from "../kit/character/skeleton";
import type { Anime3DHairPreset } from "../kit/character/hair";
import type { HeadpropSpec } from "../kit/character/headprops";

export interface CatalogEntry {
  id: string;
  title: string;
  subtitle: string;
  gender: "male" | "female";
  preset: Anime3DHairPreset;
  hairColor: string;
  shirtColor: string;
  cuffColor: string;
  tieColor?: string;
  headprop?: HeadpropSpec;
}

export const CATALOG: CatalogEntry[] = [
  // 10 Male 3D Anime Presets (frames 0..9)
  { id: "anime3d_buzz_cut", title: "1. Buzz Cut", subtitle: "anime3d_buzz_cut", gender: "male", preset: "anime3d_buzz_cut", hairColor: "#2D2320", shirtColor: "#3A546E", cuffColor: "#D8D2C6" },
  { id: "anime3d_crew_cut", title: "2. Crew Cut", subtitle: "anime3d_crew_cut", gender: "male", preset: "anime3d_crew_cut", hairColor: "#332520", shirtColor: "#48634B", cuffColor: "#E5DEC8" },
  { id: "anime3d_french_crop", title: "3. French Crop", subtitle: "anime3d_french_crop", gender: "male", preset: "anime3d_french_crop", hairColor: "#382720", shirtColor: "#B84735", cuffColor: "#EFE2CC" },
  { id: "anime3d_caesar_cut", title: "4. Caesar Cut", subtitle: "anime3d_caesar_cut", gender: "male", preset: "anime3d_caesar_cut", hairColor: "#2C221E", shirtColor: "#534A6B", cuffColor: "#E4DFEC" },
  { id: "anime3d_ivy_league", title: "5. Ivy League", subtitle: "anime3d_ivy_league", gender: "male", preset: "anime3d_ivy_league", hairColor: "#3D2B22", shirtColor: "#2E4E68", cuffColor: "#F2EADF" },
  { id: "anime3d_high_and_tight", title: "6. High & Tight", subtitle: "anime3d_high_and_tight", gender: "male", preset: "anime3d_high_and_tight", hairColor: "#261E1C", shirtColor: "#4A5942", cuffColor: "#D9D4C0" },
  { id: "anime3d_undercut_slick", title: "7. Undercut Slick", subtitle: "anime3d_undercut_slick", gender: "male", preset: "anime3d_undercut_slick", hairColor: "#29201E", shirtColor: "#2E3548", cuffColor: "#ECE6DA" },
  { id: "anime3d_curtain_wolf", title: "8. Curtain Wolf", subtitle: "anime3d_curtain_wolf", gender: "male", preset: "anime3d_curtain_wolf", hairColor: "#322420", shirtColor: "#9E4638", cuffColor: "#F0E4D2" },
  { id: "anime3d_curly_taper", title: "9. Curly Taper (Kulot)", subtitle: "anime3d_curly_taper", gender: "male", preset: "anime3d_curly_taper", hairColor: "#261D1A", shirtColor: "#3E6B5C", cuffColor: "#EFE8DA" },
  { id: "anime3d_balding_lolo", title: "10. Balding (Lolo)", subtitle: "anime3d_balding_lolo", gender: "male", preset: "anime3d_balding_lolo", hairColor: "#7E7C84", shirtColor: "#6B5A48", cuffColor: "#EAE2D2" },

  // 10 Female 3D Anime Presets (frames 10..19)
  { id: "anime3d_female_bob", title: "11. Anime Bob", subtitle: "anime3d_female_bob", gender: "female", preset: "anime3d_female_bob", hairColor: "#3A2622", shirtColor: "#C85B5E", cuffColor: "#FAF0E6" },
  { id: "anime3d_female_ponytail", title: "12. High Ponytail", subtitle: "anime3d_female_ponytail", gender: "female", preset: "anime3d_female_ponytail", hairColor: "#352420", shirtColor: "#3E6B7A", cuffColor: "#F5EEE4", tieColor: "#E04A52" },
  { id: "anime3d_female_twin_braids", title: "13. Twin Braids", subtitle: "anime3d_female_twin_braids", gender: "female", preset: "anime3d_female_twin_braids", hairColor: "#2C201D", shirtColor: "#E8ECEF", cuffColor: "#2A4A7C", tieColor: "#E04850" },
  { id: "anime3d_female_long_straight", title: "14. Long Straight", subtitle: "anime3d_female_long_straight", gender: "female", preset: "anime3d_female_long_straight", hairColor: "#291F20", shirtColor: "#6B4E71", cuffColor: "#F3EBF5" },
  { id: "anime3d_female_wavy_shoulder", title: "15. Wavy Shoulder", subtitle: "anime3d_female_wavy_shoulder", gender: "female", preset: "anime3d_female_wavy_shoulder", hairColor: "#472E24", shirtColor: "#C97D4E", cuffColor: "#FAF0E2" },
  { id: "anime3d_female_messy_bun", title: "16. Messy Bun (Pusod)", subtitle: "anime3d_female_messy_bun", gender: "female", preset: "anime3d_female_messy_bun", hairColor: "#31231F", shirtColor: "#4F7866", cuffColor: "#F2ECE0", tieColor: "#D96A4E" },
  { id: "anime3d_female_pixie", title: "17. Anime Pixie", subtitle: "anime3d_female_pixie", gender: "female", preset: "anime3d_female_pixie", hairColor: "#3C2824", shirtColor: "#4E6888", cuffColor: "#F2ECE2" },
  { id: "anime3d_female_half_up", title: "18. Half-Up (Ate)", subtitle: "anime3d_female_half_up", gender: "female", preset: "anime3d_female_half_up", hairColor: "#2D211E", shirtColor: "#B85C6E", cuffColor: "#FAF0EC", tieColor: "#E56B80" },
  { id: "anime3d_female_low_bun_lola", title: "19. Low Bun (Lola)", subtitle: "anime3d_female_low_bun_lola", gender: "female", preset: "anime3d_female_low_bun_lola", hairColor: "#8A8892", shirtColor: "#6A5C78", cuffColor: "#F2ECF4", tieColor: "#8C4820" },
  { id: "anime3d_female_curly_voluminous", title: "20. Curly Voluminous", subtitle: "anime3d_female_curly_voluminous", gender: "female", preset: "anime3d_female_curly_voluminous", hairColor: "#2E201C", shirtColor: "#C47A42", cuffColor: "#F8EFE2" },

  // 10 Hair-Aware 3D Headprops Fitted Over Hair (frames 20..29)
  { id: "headprop_baseball_cap_forward", title: "1. Baseball Cap (Fwd)", subtitle: "baseball_cap_forward", gender: "male", preset: "anime3d_curtain_wolf", hairColor: "#322420", shirtColor: "#3A546E", cuffColor: "#ECE4D6", headprop: { type: "baseball_cap_forward" } },
  { id: "headprop_baseball_cap_backward", title: "2. Baseball Cap (Back)", subtitle: "baseball_cap_backward", gender: "male", preset: "anime3d_shonen", hairColor: "#362520", shirtColor: "#B84735", cuffColor: "#F2E8D8", headprop: { type: "baseball_cap_backward" } },
  { id: "headprop_salakot", title: "3. Salakot (Bamboo)", subtitle: "salakot", gender: "male", preset: "anime3d_rugged", hairColor: "#2C201E", shirtColor: "#5E6B48", cuffColor: "#EAE2CE", headprop: { type: "salakot" } },
  { id: "headprop_buri_sunhat", title: "4. Buri Sunhat", subtitle: "buri_sunhat", gender: "female", preset: "anime3d_female_wavy_shoulder", hairColor: "#422B22", shirtColor: "#C8784E", cuffColor: "#FAF0E2", headprop: { type: "buri_sunhat" } },
  { id: "headprop_graduation_cap", title: "5. Graduation Cap", subtitle: "graduation_cap", gender: "female", preset: "anime3d_female_long_straight", hairColor: "#2A2020", shirtColor: "#242A38", cuffColor: "#F2BE3B", headprop: { type: "graduation_cap" } },
  { id: "headprop_beanie_knit", title: "6. Knit Beanie", subtitle: "beanie_knit", gender: "male", preset: "anime3d_curtain_wolf", hairColor: "#302320", shirtColor: "#485468", cuffColor: "#E8E2D8", headprop: { type: "beanie_knit" } },
  { id: "headprop_bicycle_helmet", title: "7. Bicycle Helmet", subtitle: "bicycle_helmet", gender: "male", preset: "anime3d_crew_cut", hairColor: "#2E221E", shirtColor: "#356B8A", cuffColor: "#ECF0F4", headprop: { type: "bicycle_helmet" } },
  { id: "headprop_hard_hat", title: "8. Safety Hard Hat", subtitle: "hard_hat", gender: "male", preset: "anime3d_rugged", hairColor: "#2B201D", shirtColor: "#4A5A6A", cuffColor: "#F0B828", headprop: { type: "hard_hat" } },
  { id: "headprop_headband_cloth", title: "9. Cloth Headband", subtitle: "headband_cloth", gender: "male", preset: "anime3d_shonen", hairColor: "#332420", shirtColor: "#6B3A34", cuffColor: "#F2EAE0", headprop: { type: "headband_cloth" } },
  { id: "headprop_bucket_hat", title: "10. Canvas Bucket Hat", subtitle: "bucket_hat", gender: "female", preset: "anime3d_female_bob", hairColor: "#382622", shirtColor: "#4F6B58", cuffColor: "#F2ECE0", headprop: { type: "bucket_hat" } },
];

const SUN_DIR: V3 = [0.46, 0.78, 0.42];
const SUNSET_SITE: SiteLight = {
  color: "#FFE2B8",
  ambient: "#A0A8C4",
  lamps: [{ pos: [-1.4, 1.5, -1.0], color: "#FF9B42", strength: 0.48, reach: 3.8 }],
};

function makeNeutralStudioTex(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, "#353E52");
  g.addColorStop(0.50, "#4F5A70");
  g.addColorStop(0.84, "#6C778C");
  g.addColorStop(1.0, "#838D9E");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const Anime3DHairCatalogFrame: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const entry = CATALOG[Math.max(0, Math.min(CATALOG.length - 1, frame))];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const handle = delayRender(`Render catalog frame ${frame}: ${entry.id}`);

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const skyTex = makeNeutralStudioTex();
    const scene = new THREE.Scene();
    scene.background = skyTex;

    const sun = new THREE.DirectionalLight("#FFE0B0", 2.4);
    sun.position.set(SUN_DIR[0] * 4.5, SUN_DIR[1] * 4.5 + 1.2, SUN_DIR[2] * 4.5);
    sun.target.position.set(0, 1.28, 0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 10;
    sun.shadow.camera.left = -1.4;
    sun.shadow.camera.right = 1.4;
    sun.shadow.camera.top = 1.6;
    sun.shadow.camera.bottom = -0.8;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.012;
    sun.shadow.radius = 2.8;
    scene.add(sun, sun.target);

    scene.add(new THREE.HemisphereLight("#B0B8D4", "#7C5442", 0.88));

    const turnRad = (25 * Math.PI) / 180;
    const isFemale = entry.gender === "female";
    const pose: Pose3 = {
      hips: [0, 1.24, 0],
      turn: turnRad * 0.65,
      lean: [0, 0.02],
      head: {
        turn: turnRad,
        tilt: isFemale ? 0.03 : -0.02,
        swing: 0.14,
        hairMotion: { frame: 36, vel: [0.16, 0, 0.28], bob: 0.15, wind: [0.42, 0, -0.18] },
      },
      footR: { p: [-0.22, 0.06, 0], heading: turnRad * 0.5 },
      footL: { p: [0.22, 0.06, 0], heading: turnRad * 0.5 },
      handR: [-0.52, 1.38, 0.22],
      handL: [0.52, 1.38, 0.22],
      face: isFemale
        ? { eyes: "O", mouth: "smile", brows: { ang: 0.06, height: 0.04 }, eyesY: 0.028 }
        : { eyes: "moon", lid: 0.32, mouth: "smirk", mouthTilt: 0.06, brows: { ang: -0.08, height: 0.02 }, eyesY: 0.025 },
    };

    const style: Style3 = {
      stripeA: entry.shirtColor,
      stripeB: "#F5ECE0",
      bandana: entry.shirtColor,
      dots: "#FFFFFF",
      skin: "#F9DFC8",
      skinShade: [0.88, 0.78, 0.84],
      width: isFemale ? 0.96 : 1.04,
      size: 1.0,
      seed: 900 + frame * 17,
      hat: null,
      headprop: entry.headprop ?? null,
      hair: {
        preset: entry.preset,
        color: entry.hairColor,
        tieColor: entry.tieColor,
        rimColor: "#FFC66E",
        rimStrength: 0.48,
        angelRingStrength: 1.15,
      },
      sleeves: { lengthFrac: 0.56, cuffColor: entry.cuffColor, cuffFrac: 0.22 },
      clothes: [
        { t: "plain", color: entry.shirtColor },
        { t: "collar", color: entry.cuffColor, trim: "#4A2E1E", s: 1.06 },
        { t: "band", s0: 0, s1: 0.34, color: isFemale ? "#2D3652" : "#2D3B4F" },
      ],
    };

    // Slightly wider framing on wide-brimmed hats (salakot, buri_sunhat, graduation_cap) so full brims stay inside frame!
    const wideProp =
      entry.headprop?.type === "salakot" ||
      entry.headprop?.type === "buri_sunhat" ||
      entry.headprop?.type === "graduation_cap";
    const camPos: V3 = wideProp ? [0, 1.40, 2.04] : [0, 1.36, 1.78];
    const charGrp = buildCharacter(pose, style, {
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
    camera.lookAt(0, wideProp ? 1.28 : 1.24, 0);

    renderer.render(scene, camera);

    if (typeof charGrp.userData?.dispose === "function") charGrp.userData.dispose();
    skyTex.dispose();
    renderer.dispose();
    continueRender(handle);
  }, [frame, width, height, entry]);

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
        <div style={{ color: "#FFE6C2", fontWeight: 800, fontSize: 17 }}>{entry.title}</div>
        <div style={{ color: "#FFC66E", fontWeight: 700, fontSize: 12 }}>{entry.subtitle} · 25°</div>
      </div>
    </div>
  );
};

export const CatalogRoot: React.FC = () => (
  <Composition
    id="Anime3DHairCatalog"
    component={Anime3DHairCatalogFrame}
    durationInFrames={CATALOG.length}
    fps={30}
    width={540}
    height={960}
  />
);

registerRoot(CatalogRoot);
