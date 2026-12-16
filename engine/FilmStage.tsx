// PHASE 1 · REUSABLE REMOTION + THREE.JS FILM STAGE RENDERER
// Renders ANY validated FilmSpec using one shared real-time Three.js + Remotion engine.
// Handles environment mounting, cinematic lighting, character rigs (2D-card/3D-skeleton + dynamic face shade),
// held props attached to solved IK hands, optional VFX, GPU adapter verification, and captions.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AbsoluteFill, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { buildCharacter, disposeCharacter, type Env } from "../kit/character/build";
import { applySiteLight } from "../kit/character/paint";
import { buildCharacter as buildCinemaCharacter } from "../kit/cinema/build";
import { loadHairGlb } from "../kit/character/hair_deck";
import {preloadHairGlb} from "../kit/character/hair";
import { addSkeletonOverlay, skeletonDebugDefault } from "../kit/character/debug";
import type { FilmSpec, ShotSpec } from "./schema";
import { evaluateFilmFrame } from "./film_engine";
import { buildFilipinoClassroom, type ClassroomRig } from "./environment/filipino_classroom";
import { buildInteractivePropMesh, type PropMeshHandle } from "./interaction/prop_runtime";
import { LIGHTING_PRESETS, mountCinematicLighting, type CinematicLightRig } from "./lighting/presets";
import { defaultCharacterRegistry } from "./characters/registry";
import { BrandedTitleCard, createVfx3dSystem, VfxOverlay2D, type Vfx3dSystem } from "./vfx/effects";
import { GPU_PROFILES, inspectWebGlAdapter } from "./gpu/profile";
import { CenteredCaptions } from "../kit/Captions";
import { createCinemaPostFx, type CinemaPostFx } from "../kit/postfx";
import type { V3 } from "../kit/character/skeleton";

export type FilmStageProps = {
  film: FilmSpec;
  setReview?: SetBuilder;
  motionSet?: SetBuilder;
  captions?: boolean;
  skeleton?: boolean;
  /** If true, throws if ANGLE silently fell back to software rendering (SwiftShader). */
  requireHardwareGpu?: boolean;
};

interface MountedShotRig {
  postfx: CinemaPostFx;
  classroom: ClassroomRig | null;
  lighting: CinematicLightRig;
  charsGroup: THREE.Group;
  propsGroup: THREE.Group;
  propMeshes: Map<string, PropMeshHandle>;
  vfx3d: Vfx3dSystem;
  dispose: () => void;
}

const ShotCanvasInner: React.FC<{
  film: FilmSpec;
  shot: ShotSpec;
  globalFrame: number;
  skeleton: boolean;
  requireHardwareGpu: boolean;
}> = ({ film, shot, globalFrame, skeleton, requireHardwareGpu }) => {
  const { camera, scene, gl, advance, invalidate } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const profile = GPU_PROFILES[shot.qualityProfile ?? film.qualityProfile];
  const evalFrame = useMemo(() => evaluateFilmFrame(film, globalFrame), [film, globalFrame]);

  // Build shot rig SYNCHRONOUSLY inside useMemo (matching PirateShip.tsx) so camera, props,
  // environment, lighting, and characters are ready BEFORE the very first advance() frame!
  const rig = useMemo<MountedShotRig>(() => {
    const adapter = inspectWebGlAdapter(gl);
    if (typeof window !== "undefined") {
      (window as unknown as { __FILM_ENGINE_GPU__?: unknown }).__FILM_ENGINE_GPU__ = adapter;
    }
    if (requireHardwareGpu && adapter.isSoftwareFallback) {
      throw new Error(`GPU hardware verification failed: detected software renderer (${adapter.unmaskedRenderer})`);
    }

    const classroom =
      shot.environment === "filipino_classroom" || shot.environment === "filipino_courtyard"
        ? buildFilipinoClassroom({ textureSize: profile.maxTextureSize, ink: true })
        : null;
    if (classroom) scene.add(classroom.root);

    const lighting = mountCinematicLighting(scene, gl, shot.lighting, { shadowMapSize: profile.shadowMapSize });

    const charsGroup = new THREE.Group();
    charsGroup.name = "film_characters";
    charsGroup.scale.setScalar(film.dScale || 0.5);
    scene.add(charsGroup);

    const propsGroup = new THREE.Group();
    propsGroup.name = "film_props";
    const propMeshes = new Map<string, PropMeshHandle>();
    for (const p of shot.props) {
      const handle = buildInteractivePropMesh(p);
      propsGroup.add(handle.group);
      propMeshes.set(p.id, handle);
    }
    scene.add(propsGroup);

    const vfx3d = createVfx3dSystem(profile.maxVfxParticles);
    scene.add(vfx3d.group);

    // Keep the stage to one composer. The full set builders own their own pipelines.
    const postfx = createCinemaPostFx(gl, scene, cam, {
      enableDof: false, enableBloom: false, vignette: .13,
    });
    return {
      postfx,
      classroom,
      lighting,
      charsGroup,
      propsGroup,
      propMeshes,
      vfx3d,
      dispose: () => {
        if (classroom) {
          scene.remove(classroom.root);
          classroom.dispose();
        }
        postfx.dispose();
        lighting.dispose();
        scene.remove(charsGroup, propsGroup, vfx3d.group);
        for (const pm of propMeshes.values()) pm.dispose();
        vfx3d.dispose();
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, gl, shot.shotId, shot.environment, shot.lighting, profile.id]);

  // Positive priority replaces R3F's default draw, including explicit Remotion seeks.
  useFrame(() => {
    const c = evalFrame.camera;
    if (!c) return;
    const hero = evalFrame.characters.get(shot.camera.subjectId ?? "")?.worldHead ?? c.target;
    rig.postfx.update({camera: cam, heroWorldPos: new THREE.Vector3(...hero),
      whipBlurVec: c.whipBlurVec, whipBlurStrength: c.whipBlurStrength});
    rig.postfx.render();
  }, 1);

  // Hold render until HDRI environment map has loaded, then advance WebGL frame
  const [readyHandle] = useState(() => delayRender(`film-engine:${shot.shotId}`));
  const clearedRef = useRef(false);
  const decks=useMemo(()=>shot.characters.map(c=>defaultCharacterRegistry.resolveStyle(c.characterId,c.wardrobeId))
    .filter(style => style.hairGlb),[shot]);
  const [hairReady,setHairReady]=useState(!decks.length);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if(decks.length){
        try {
          await Promise.all(decks.map(async (style) => {
            if (style.renderer === "cinema") return loadHairGlb(style.hairGlb!);
            const {hairGlb, hairScale, hairOffset, hairInkWidth} = style;
            const hair = await preloadHairGlb(hairGlb!, {hairScale, hairOffset, hairInkWidth});
            if (!hair) throw new Error("Cannot load hair model " + hairGlb);
          }));
        }
        catch(error){if(!cancelled)cancelRender(error);return;}
        if(!cancelled)setHairReady(true);
      }
      try {
        await rig.lighting.loadHdri(staticFile);
      } catch {
        // Offline / missing HDRI fallback already active
      }
      if (!cancelled) {
        advance(performance.now());
        requestAnimationFrame(() => {
          advance(performance.now());
          if (!clearedRef.current) {
            clearedRef.current = true;
            continueRender(readyHandle);
          }
        });
      }
    })();
    return () => {
      cancelled = true;
      rig.dispose();
    };
  }, [rig, readyHandle, advance,decks]);

  // Apply deterministic per-frame camera, environment, lighting, and prop transforms synchronously
  if (evalFrame.camera) {
    rig.classroom?.update(evalFrame.localFrame, film.fps);

    const c = evalFrame.camera;
    const cp = new THREE.Vector3(...c.pos);
    const tp = new THREE.Vector3(...c.target);
    const fwd = tp.clone().sub(cp).normalize();
    const up = new THREE.Vector3(0, 1, 0).applyAxisAngle(fwd, THREE.MathUtils.degToRad(c.roll));
    cam.position.copy(cp);
    cam.up.copy(up);
    cam.lookAt(tp);
    cam.fov = c.fov;
    cam.near = 0.05;
    cam.far = 250;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();

    rig.lighting.update(cam, evalFrame.localFrame, shot.lightingOverrides);

    for (const [propId, pState] of evalFrame.props) {
      const handle = rig.propMeshes.get(propId);
      if (!handle) continue;
      handle.group.position.set(...pState.pos);
      handle.group.rotation.set(...pState.rot);
      handle.group.scale.setScalar(pState.scale);
      handle.setOpenAmount(pState.openAmount);
    }
  }

  // Rebuild 2D-card/3D-skeleton characters & VFX cleanly each frame with explicit GPU disposal
  useLayoutEffect(() => {
    if (!evalFrame.camera||!hairReady) return;
    const preset = LIGHTING_PRESETS[shot.lighting];
    const camD = rig.charsGroup.worldToLocal(cam.position.clone());
    const keyDir = rig.lighting.kitLight.sunDir;
    const env: Env = {
      cam: [camD.x, camD.y, camD.z],
      light: [keyDir.x, keyDir.y, keyDir.z],
      ground: 0,
      shadow: preset.characterSite.shadowColor,
      shadowStrength: preset.characterSite.shadowStrength,
      shadowLength: preset.characterSite.shadowLength,
      site: { linearOutput: true, color: preset.characterSite.color, ambient: preset.characterSite.ambient },
    };

    const built: THREE.Group[] = [];
    const charHeads = new Map<string, V3>();
    for (const [charId, cf] of evalFrame.characters) {
      const style = defaultCharacterRegistry.resolveStyle(charId, cf.wardrobeId);
      const g = style.renderer === "cinema"
        ? buildCinemaCharacter(cf.pose, style, {...env, frame: evalFrame.globalFrame})
        : buildCharacter(cf.pose, style, env);
      if (skeleton) addSkeletonOverlay(g);
      applySiteLight(g, env.site);
      rig.charsGroup.add(g);
      built.push(g);
      charHeads.set(charId, cf.worldHead);
    }

    rig.vfx3d.update(evalFrame.localFrame, shot.vfx ?? [], charHeads);
    invalidate();
    return () => {
      for (const g of built) {
        rig.charsGroup.remove(g);
        disposeCharacter(g);
      }
    };
  });

  return null;
};

const WordCaptions: React.FC<{ localFrame: number; words: { t: string; f0: number; f1: number }[] }> = ({ localFrame, words }) => {
  if (!words.length) return null;
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 490, pointerEvents: "none" }}>
      <div
        style={{
          maxWidth: 920,
          textAlign: "center",
          fontFamily: "Arial Black, Arial, sans-serif",
          fontSize: 70,
          lineHeight: 1.15,
          fontWeight: 900,
          textTransform: "uppercase",
        }}
      >
        {words.map((w, i) => {
          const active = localFrame >= w.f0 && localFrame < w.f1 + 2;
          const shown = localFrame >= w.f0;
          return (
            <span
              key={i}
              style={{
                color: active ? "#FFD23A" : "#FFFFFF",
                opacity: shown ? 1 : 0,
                WebkitTextStroke: "9px #1A1212",
                paintOrder: "stroke",
                marginRight: 20,
                display: "inline-block",
                transform: `scale(${active ? 1.07 : 1})`,
              }}
            >
              {w.t}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

export type SetBuilder = (scene: THREE.Scene, gl: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera,
  shot: ShotSpec) => {ready: Promise<void>; render: (frame:number) => void; dispose: () => void};

/** One independent, fully loaded scene for each approved-for-review camera setup. */
const SetReview: React.FC<{build:SetBuilder; frame:ReturnType<typeof evaluateFilmFrame>; persistent?:boolean}> = ({build,frame,persistent}) => {
  const {scene, gl, camera, advance} = useThree();
  const rig = useRef<ReturnType<SetBuilder> | null>(null);
  useFrame(() => rig.current?.render(frame.globalFrame),1);
  useLayoutEffect(() => {
    const handle = delayRender("Loading set review assets");
    const cam = camera as THREE.PerspectiveCamera;
    const c = frame.camera!;
    cam.position.set(...c.pos);
    cam.lookAt(...c.target);
    cam.rotateZ(THREE.MathUtils.degToRad(c.roll));
    cam.fov = c.fov;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    const gpu=inspectWebGlAdapter(gl);
    console.log("SET GPU",gpu.unmaskedRenderer);
    const set=build(scene,gl,cam,frame.shot!);
    let alive=true;
    set.ready.then(()=>{
      if (!alive) return;
      rig.current=set;
      advance(performance.now());
      continueRender(handle);
    }).catch(cancelRender);
    return ()=>{alive=false; rig.current=null; set.dispose(); continueRender(handle);};
  },[build,persistent?null:frame.shot,scene,gl,camera,advance]);
  return null;
};

export const FilmStage: React.FC<FilmStageProps> = ({ film, captions, skeleton, setReview, motionSet, requireHardwareGpu = false }) => {
  const globalFrame = useCurrentFrame();
  const evalFrame = useMemo(() => evaluateFilmFrame(film, globalFrame), [film, globalFrame]);

  if (evalFrame.segment === "intro" && film.intro?.enabled) {
    return <BrandedTitleCard spec={film.intro} localFrame={evalFrame.localFrame} />;
  }
  if (evalFrame.segment === "outro" && film.outro?.enabled) {
    return <BrandedTitleCard spec={film.outro} localFrame={evalFrame.localFrame} />;
  }
  if (!evalFrame.shot) {
    return <AbsoluteFill style={{ backgroundColor: "#141820" }} />;
  }

  const shot = evalFrame.shot;
  const lightPreset = LIGHTING_PRESETS[shot.lighting];
  const heads = new Map<string, {x:number; y:number}>();
  if (evalFrame.camera && shot.vfx.some(c => c.enabled)) {
    const c = evalFrame.camera;
    const lens = new THREE.PerspectiveCamera(c.fov,film.width/film.height,.05,250);
    lens.position.set(...c.pos);
    lens.lookAt(...c.target);
    lens.rotateZ(-THREE.MathUtils.degToRad(c.roll));
    lens.updateMatrixWorld();
    for (const [id, actor] of evalFrame.characters) {
      const p = new THREE.Vector3(...actor.worldHead).project(lens);
      if (Math.abs(p.z)<=1) heads.set(id,{x:(p.x+1)/2,y:(1-p.y)/2});
    }
  }
  const showCaptions = captions ?? film.captions ?? false;

  return (
    <AbsoluteFill style={{ backgroundColor: lightPreset.bgColor }}>
      <ThreeCanvas
        key={motionSet ? film.filmId : shot.shotId}
        dpr={motionSet && film.qualityProfile==="preview_540p" ? .5 : undefined}
        width={film.width}
        height={film.height}
        shadows
        gl={{ antialias: true, stencil: false, powerPreference: "high-performance" }}
        camera={{ fov: 50, near: 0.05, far: 250 }}
      >
        {motionSet ? <SetReview persistent build={motionSet} frame={evalFrame}/> : setReview ? <SetReview build={setReview} frame={evalFrame}/> : <ShotCanvasInner
          film={film}
          shot={shot}
          globalFrame={globalFrame}
          skeleton={skeleton ?? skeletonDebugDefault()}
          requireHardwareGpu={requireHardwareGpu}
        />}
      </ThreeCanvas>
      <VfxOverlay2D heads={heads} heroId={shot.camera.subjectId} frame={evalFrame.localFrame} cues={shot.vfx ?? []} />
      {showCaptions && <CenteredCaptions frame={evalFrame.localFrame} lines={[evalFrame.activeDialogueWords]} yFrac={0.70} fontSize={74} />}
    </AbsoluteFill>
  );
};
