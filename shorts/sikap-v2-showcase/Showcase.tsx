// sikap-v2-showcase · THE REMOTION COMPOSITION (1080x1920, 30 fps, 64.0 s)
// Cinema-Grade Real-Time Film Engine (RTX 2050 4 GB VRAM Safe):
//  - Real WebGL EffectComposer (`kit/postfx.ts`): auto-focused Shallow DoF (`BokehPass` locked dynamically to Kael's world position!),
//    selective `UnrealBloomPass` (threshold 1.22 — bright flame/sconce/windows only, zero skin blowout!), filmic vignette & ACES OutputPass!
//  - PMREM HDRI IBL reflections + crisp HDRI sky dome + baked room corner AO + grounded IK foot shadows
//  - Botanical foliage cards (zero cones!) + lathe-turned reflective lantern + soft radial-gradient glowing dust sprites
//  - Clean edge-framed tapered manga Anime Mode (`kit/anime_mode.ts`) leaving hero eyes 100% unobstructed + dead-center y = 70% captions!
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AbsoluteFill, Audio, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { buildCharacter, disposeCharacter, type Env } from "../../kit/character/build";
import { solvePose } from "../../kit/character/skeleton";
import { addSkeletonOverlay, skeletonDebugDefault } from "../../kit/character/debug";
import { CenteredCaptions } from "../../kit/Captions";
import { AnimeModeOverlay } from "../../kit/anime_mode";
import { createCinemaPostFx, type CinemaPostFx } from "../../kit/postfx";
import { activeAnimeState, mountShowcaseWorld } from "./world";
import { SHOWCASE_CAST, kaelPose } from "./acting";
import {
  ANIME_CLIMAX_CUE,
  ANIME_MINI_CUE,
  BEATS,
  CAPTION_LINES,
  D_SCALE,
  HEIGHT,
  WIDTH,
  showcaseCam,
} from "./layout";

export type ShowcaseProps = {
  captions?: boolean;
  skeleton?: boolean;
  audio?: boolean;
  forceMode?: "meadow" | "workshop";
};

const InnerStage: React.FC<{ skeleton: boolean; forceMode?: "meadow" | "workshop" }> = ({
  skeleton,
  forceMode,
}) => {
  const F = useCurrentFrame();
  const { camera, scene, gl, advance, invalidate } = useThree();
  const cam = camera as THREE.PerspectiveCamera;

  // Synchronous Three.js world mount + EffectComposer post-processing pipeline
  const W = useMemo(() => mountShowcaseWorld(scene, gl), [scene, gl]);
  const postFxRef = useRef<CinemaPostFx | null>(null);
  const postFx = useMemo(() => {
    const fx = createCinemaPostFx(gl, scene, cam, {
      focusDistance: 2.2,
      aperture: 0.0028,
      maxblur: 0.0155,
      bloomThreshold: 1.22, // strictly above cartoon skin tones (never blows out faces!)
      bloomStrength: 0.24,
      bloomRadius: 0.44,
      vignette: 0.13,
      enableDof: true,
      enableBloom: true,
    });
    postFxRef.current = fx;
    return fx;
  }, [gl, scene, cam]);

  useEffect(() => {
    return () => {
      postFx.dispose();
    };
  }, [postFx]);

  const [handle] = useState(() => delayRender("loading showcase HDRI, IBL, and Poly Haven PBR textures"));
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await W.load();
      } catch (e) {
        console.error(e);
      }
      if (!alive) return;
      advance(performance.now());
      requestAnimationFrame(() => {
        if (!alive) return;
        advance(performance.now());
        continueRender(handle);
      });
    })();
    return () => {
      alive = false;
    };
  }, [W, handle, advance]);

  // 1) Synchronous camera placement (flying camera + deterministic Anime Mode micro-shake)
  const s = showcaseCam(F);
  const anime = activeAnimeState(F);
  const cp = new THREE.Vector3(
    s.pos[0] + anime.shakeOffsetM[0],
    s.pos[1] + anime.shakeOffsetM[1],
    s.pos[2] + anime.shakeOffsetM[2]
  );
  const tp = new THREE.Vector3(...s.target);
  const fwd = tp.clone().sub(cp).normalize();
  const up = new THREE.Vector3(0, 1, 0).applyAxisAngle(
    fwd,
    THREE.MathUtils.degToRad(s.roll + anime.shakeRollDeg)
  );
  cam.position.copy(cp);
  cam.up.copy(up);
  cam.lookAt(tp);
  cam.fov = s.fov;
  cam.near = 0.05;
  cam.far = 250;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();

  // 2) Solve Kael's skeleton in D space so W.update locks props to the EXACT same frame's hand sockets!
  const pose = kaelPose(F);
  const camD = W.chars.worldToLocal(cam.position.clone());
  const viewDir = new THREE.Vector3(
    camD.x - pose.hips[0],
    camD.y - (pose.hips[1] + 1.5),
    camD.z - pose.hips[2]
  ).normalize();
  const joints = solvePose(pose, viewDir);

  // 3) Update sets, lights, sunbeams, glowing dust sprites, split sign, and hand-locked 3D props
  const { lightInfo, mode } = W.update(F, cam, joints, forceMode);

  // 4) Auto-focus Shallow DoF dynamically on Kael + foreground held prop so hero stays razor-sharp while walls/trees blur into creamy bokeh!
  const heroWorldFocus = new THREE.Vector3(
    pose.hips[0] * D_SCALE,
    (pose.hips[1] + 1.38) * D_SCALE,
    pose.hips[2] * D_SCALE + 0.08
  );
  postFx.update({
    camera: cam,
    heroWorldPos: heroWorldFocus,
    aperture: anime.active ? 0.0019 : mode === "meadow" ? 0.0024 : 0.0031,
    bloomStrength: anime.active ? 0.30 : 0.22,
    vignette: anime.active ? 0.10 : 0.13,
  });

  // 5) Build Kael cleanly for frame F (pure function of F) with grounded IK foot contact shadows
  const env: Env = {
    cam: [camD.x, camD.y, camD.z],
    light: lightInfo.keyDir,
    ground: 0,
    shadow: lightInfo.shadowColor,
    shadowStrength: lightInfo.shadowStrength,
    shadowLength: lightInfo.shadowLength,
  };

  useLayoutEffect(() => {
    const built = SHOWCASE_CAST.map((c) => {
      const g = buildCharacter(c.pose(F), c.style, env);
      if (skeleton) addSkeletonOverlay(g);
      return g;
    });
    built.forEach((g) => W.chars.add(g));
    W.siteLight(W.chars, lightInfo.site);
    invalidate();
    return () => {
      built.forEach((g) => {
        W.chars.remove(g);
        disposeCharacter(g);
      });
    };
  });

  // Take over R3F render pass (priority 1) so Remotion frames render cleanly through EffectComposer!
  useFrame(() => {
    postFxRef.current?.render();
  }, 1);

  return null;
};

export const SikapV2Showcase: React.FC<ShowcaseProps> = ({
  captions = true,
  skeleton,
  audio = true,
  forceMode,
}) => {
  const F = useCurrentFrame();
  const isMeadow = forceMode ? forceMode === "meadow" : F < BEATS.cabinSnap;

  return (
    <AbsoluteFill style={{ backgroundColor: isMeadow ? "#BFDDF6" : "#241912" }}>
      <ThreeCanvas
        width={WIDTH}
        height={HEIGHT}
        shadows
        gl={{ antialias: true, stencil: false, powerPreference: "high-performance" }}
        camera={{ fov: 74, near: 0.05, far: 250 }}
      >
        <InnerStage skeleton={skeleton ?? skeletonDebugDefault()} forceMode={forceMode} />
      </ThreeCanvas>

      {/* Edge-Framed Tapered Manga Anime Mode Overlays (zero lines crossing hero eyes!) */}
      <AnimeModeOverlay frame={F} cue={ANIME_CLIMAX_CUE} centerXFrac={0.46} centerYFrac={0.44} />
      <AnimeModeOverlay frame={F} cue={ANIME_MINI_CUE} centerXFrac={0.50} centerYFrac={0.44} />

      {/* Strictly Horizontally Centered Captions at y = 70% */}
      {captions && <CenteredCaptions frame={F} lines={CAPTION_LINES} yFrac={0.70} fontSize={76} />}

      {/* User-provided ElevenLabs Master Voiceover */}
      {audio && <Audio src={staticFile("audio/showcase_voice_en.mp3")} />}
    </AbsoluteFill>
  );
};
