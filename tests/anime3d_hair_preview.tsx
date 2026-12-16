import React, { useEffect, useRef } from "react";
import { Composition, continueRender, delayRender, registerRoot, useVideoConfig } from "remotion";
import * as THREE from "three";
import { buildCharacter, type Style3 } from "../kit/character/build";
import { applySiteLight, type SiteLight } from "../kit/character/paint";
import type { Pose3, V3 } from "../kit/character/skeleton";
import type { Anime3DHairPreset } from "../kit/character/hair";

interface PanelSpec {
  label: string;
  preset: Anime3DHairPreset;
  color: string;
  turnDeg: number;
  shirt: string;
  cuff: string;
}

const PANELS: PanelSpec[] = [
  { label: "anime3d_shonen · 0° Front", preset: "anime3d_shonen", color: "#3A2620", turnDeg: 0, shirt: "#C84230", cuff: "#EFE2CC" },
  { label: "anime3d_shonen · 35° 3/4", preset: "anime3d_shonen", color: "#3A2620", turnDeg: 35, shirt: "#C84230", cuff: "#EFE2CC" },
  { label: "anime3d_rugged · 0° Front", preset: "anime3d_rugged", color: "#2A201E", turnDeg: 0, shirt: "#35536E", cuff: "#D8CEBC" },
  { label: "anime3d_rugged · 35° 3/4", preset: "anime3d_rugged", color: "#2A201E", turnDeg: 35, shirt: "#35536E", cuff: "#D8CEBC" },
];

const SUN_DIR: V3 = [0.46, 0.78, 0.42];
const SUNSET_SITE: SiteLight = {
  color: "#FFE2B8",
  ambient: "#9BA3C2",
  lamps: [{ pos: [-1.4, 1.5, -1.0], color: "#FF9B42", strength: 0.45, reach: 3.6 }],
};

function makeHeroStyle(p: PanelSpec): Style3 {
  return {
    stripeA: p.shirt,
    stripeB: "#F5ECE0",
    bandana: p.shirt,
    dots: "#FFFFFF",
    skin: "#F9DFC8",
    skinShade: [0.88, 0.78, 0.84],
    width: 1.02,
    size: 1.0,
    seed: p.preset === "anime3d_shonen" ? 707 : 808,
    hat: null,
    hair: {
      preset: p.preset,
      color: p.color,
      rimColor: "#FFC66E",
      rimStrength: 0.48,
      angelRingStrength: 1.15,
    },
    sleeves: { lengthFrac: 0.56, cuffColor: p.cuff, cuffFrac: 0.22 },
    clothes: [
      { t: "plain", color: p.shirt },
      { t: "collar", color: p.cuff, trim: "#4A2E1E", s: 1.06 },
      { t: "band", s0: 0, s1: 0.34, color: "#2D3B4F" },
    ],
  };
}

function makePortraitPose(turnRad: number, isRugged: boolean): Pose3 {
  return {
    hips: [0, 1.24, 0],
    turn: turnRad * 0.65,
    lean: [0, 0.02],
    head: {
      turn: turnRad,
      tilt: isRugged ? -0.04 : 0.03,
      swing: 0.08,
      hairMotion: { frame: 36, vel: [0.15, 0, 0.25], bob: 0.12, wind: [0.35, 0, -0.15] },
    },
    footR: { p: [-0.22, 0.06, 0], heading: turnRad * 0.5 },
    footL: { p: [0.22, 0.06, 0], heading: turnRad * 0.5 },
    handR: [-0.52, 1.38, 0.22],
    handL: [0.52, 1.38, 0.22],
    face: isRugged
      ? { eyes: "moon", lid: 0.36, mouth: "smirk", mouthTilt: 0.08, brows: { ang: -0.14, height: 0.01 }, eyesY: 0.03 }
      : { eyes: "O", mouth: "smile", brows: { ang: 0.06, height: 0.03 }, eyesY: 0.025 },
  };
}

function makeSunsetSkyTex(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, "#2B3458");
  g.addColorStop(0.38, "#5A4E74");
  g.addColorStop(0.68, "#C26D52");
  g.addColorStop(0.88, "#EBA464");
  g.addColorStop(1.0, "#F6C986");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const Anime3DHairCompare: React.FC = () => {
  const { width, height } = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const handleRef = useRef<number | null>(null);

  if (handleRef.current === null) {
    handleRef.current = delayRender("Render 4-panel Anime3D hair compare");
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setScissorTest(true);

    const skyTex = makeSunsetSkyTex();
    const halfW = Math.floor(width / 2);
    const halfH = Math.floor(height / 2);
    const camPos: V3 = [0, 1.35, 1.62];
    const camTarget = new THREE.Vector3(0, 1.24, 0);

    PANELS.forEach((panel, idx) => {
      const col = idx % 2;
      const rowTop = Math.floor(idx / 2); // 0 = top, 1 = bottom
      const vx = col * halfW;
      const vy = rowTop === 0 ? halfH : 0; // WebGL Y=0 is bottom

      const scene = new THREE.Scene();
      scene.background = skyTex;

      // Real shadow-casting golden-hour directional sun -> casts crisp 3D shadows from bangs onto forehead!
      const sun = new THREE.DirectionalLight("#FFE0B0", 2.4);
      sun.position.set(SUN_DIR[0] * 4.5, SUN_DIR[1] * 4.5 + 1.2, SUN_DIR[2] * 4.5);
      sun.target.position.set(0, 1.28, 0);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.camera.near = 0.5;
      sun.shadow.camera.far = 10;
      sun.shadow.camera.left = -1.2;
      sun.shadow.camera.right = 1.2;
      sun.shadow.camera.top = 1.4;
      sun.shadow.camera.bottom = -0.8;
      sun.shadow.bias = -0.0005;
      sun.shadow.normalBias = 0.012;
      sun.shadow.radius = 2.8;
      scene.add(sun, sun.target);

      const hemi = new THREE.HemisphereLight("#A8B4DC", "#7A4C38", 0.85);
      scene.add(hemi);

      const turnRad = (panel.turnDeg * Math.PI) / 180;
      const pose = makePortraitPose(turnRad, panel.preset === "anime3d_rugged");
      const sty = makeHeroStyle(panel);
      const charGrp = buildCharacter(pose, sty, {
        cam: [camPos[0] * 2, camPos[1] * 2, camPos[2] * 2],
        light: SUN_DIR,
        ground: 0,
        site: SUNSET_SITE,
      });
      charGrp.scale.setScalar(0.5);
      applySiteLight(charGrp, SUNSET_SITE);
      scene.add(charGrp);

      const camera = new THREE.PerspectiveCamera(42, halfW / halfH, 0.1, 30);
      camera.position.set(...camPos);
      camera.lookAt(camTarget);

      renderer.setViewport(vx, vy, halfW, halfH);
      renderer.setScissor(vx, vy, halfW, halfH);
      renderer.render(scene, camera);

      if (typeof charGrp.userData?.dispose === "function") charGrp.userData.dispose();
    });

    skyTex.dispose();
    renderer.dispose();

    if (handleRef.current !== null) {
      continueRender(handleRef.current);
      handleRef.current = null;
    }
  }, [width, height]);

  return (
    <div style={{ width, height, position: "relative", overflow: "hidden", background: "#140E0C" }}>
      <canvas ref={canvasRef} width={width} height={height} style={{ width, height, display: "block" }} />
      {/* Clean divider crosshair */}
      <div style={{ position: "absolute", left: "50%", top: 0, bottom: 0, width: 3, background: "#1A110E", transform: "translateX(-1.5px)" }} />
      <div style={{ position: "absolute", top: "50%", left: 0, right: 0, height: 3, background: "#1A110E", transform: "translateY(-1.5px)" }} />
      {/* Subtle panel labels */}
      {PANELS.map((p, idx) => {
        const isRight = idx % 2 === 1;
        const isBottom = idx >= 2;
        return (
          <div
            key={p.label}
            style={{
              position: "absolute",
              left: isRight ? "52%" : "2%",
              top: isBottom ? "51.5%" : "1.5%",
              padding: "6px 12px",
              borderRadius: 8,
              background: "rgba(20, 14, 12, 0.78)",
              color: "#FFE6C2",
              fontFamily: "Arial, sans-serif",
              fontWeight: 700,
              fontSize: Math.round(width * 0.023),
              letterSpacing: 0.3,
              border: "1px solid rgba(255, 204, 120, 0.38)",
            }}
          >
            {p.label}
          </div>
        );
      })}
    </div>
  );
};

export const PreviewRoot: React.FC = () => (
  <Composition
    id="Anime3DHairCompare"
    component={Anime3DHairCompare}
    durationInFrames={1}
    fps={30}
    width={540}
    height={960}
  />
);

registerRoot(PreviewRoot);
