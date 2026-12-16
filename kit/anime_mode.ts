// KIT · ANIME MODE — Toggleable Climax Impact Module (Upgrade 5)
// Provides radial anime speed lines, dramatic high-contrast rim-light shift, deterministic micro-camera shake,
// and a 2-3 frame stylized impact flash on the hero hit. Zero heavy post-processing (RTX 2050 4GB VRAM safe).
import React from "react";
import * as THREE from "three";
import { AbsoluteFill } from "remotion";
import { clamp, smooth } from "./character/motion";
import type { V3 } from "./character/skeleton";

/** Static 1080 × 1920 poster layer. Geometry and clipping share the same clear ellipse. */
export const thumbnailOval={cx:564,cy:1100,rx:491,ry:454};
export function thumbnailRays(){
  const {cx,cy,rx,ry}=thumbnailOval;
  const paths:React.ReactNode[]=[];
  for(let i=0;i<146;i++){
    const a=(i+.32*Math.sin(i*71))*2*Math.PI/146,c=Math.cos(a),s=Math.sin(a);
    const outer=Math.min((c>0?1080-cx:-cx)/c,s===0?Infinity:(s>0?1920-cy:-cy)/s)+20;
    const safe=1/Math.hypot(c/rx,s/ry);
    const inner=Math.max(safe+3,outer*(.46+.36*Math.abs(Math.sin(i*11.2))));
    const w=i%7===0?6:1.2+(i%5)*.51;
    paths.push(React.createElement("path",{key:i,
      d:`M${cx+c*inner} ${cy+s*inner} L${cx+c*outer-s*w} ${cy+s*outer+c*w} L${cx+c*outer+s*w} ${cy+s*outer-c*w}Z`,
      fill:i%6===0?"#38172d":i%4===0?"#ffcc69":"#fff8e5",opacity:i%5===0?.76:.38}));
  }
  return paths;
}

export const ThumbnailFocusPass:React.FC=()=>{
  const h=React.createElement;
  const {cx,cy,rx,ry}=thumbnailOval;
  return h("svg",{viewBox:"0 0 1080 1920",style:{position:"absolute",inset:0,width:"100%",height:"100%",pointerEvents:"none"}},
    h("defs",null,h("mask",{id:"poster-clear"},h("rect",{width:1080,height:1920,fill:"white"}),h("ellipse",{cx,cy,rx,ry,fill:"black"}))),
    h("g",{mask:"url(#poster-clear)"},...thumbnailRays()),
    h("g",{style:{filter:"drop-shadow(0 0 9px #ff8e21)"}},
      h("path",{fill:"#ffb529",d:"M -22 1480 Q 325 1970 1104 1350 Q 340 2035 -22 1480Z"}),
      h("path",{fill:"#fffbd6",d:"M -20 1480 Q 335 1980 1104 1350 Q 310 1988 -20 1480Z"}),
      h("path",{fill:"#fff2c6",d:"M 92 1631 Q 352 1880 1020 1465 Q 338 1911 92 1631Z"})));
};

export interface AnimeModeCue {
  continuousMotion?:boolean;
  eyeLock?: {start: number; peak: number; end: number; zoom?: number};
  hitStop?: boolean;
  rumble?: {from: number; to: number};
  flash?: boolean;
  shake?: boolean;
  slash?: boolean;
  enabled: boolean;
  /** First frame Anime Mode turns on (build-up + swing) */
  fromFrame: number;
  /** Last frame Anime Mode stays active */
  toFrame: number;
  /** Exact frame of the hero impact strike (triggers 2-3 frame flash + peak shake!) */
  impactFrame: number;
  /** Duration of stylized impact flash in frames (default 3 frames: impactFrame .. impactFrame+2) */
  flashFrames?: number;
  /** Speed-line & shake intensity 0..1 (default 1.0) */
  intensity?: number;
  /** Accent tint for rim shift & flash (default #FFE066 golden anime energy) */
  accentColor?: string;
  /** Secondary contrast rim tint (default #FF5436 fiery crimson) */
  rimColor?: string;
}

export interface AnimeModeState {
  actionFrame: number;
  eyeZoom: number;
  eyeFocus: number;
  held: boolean;
  active: boolean;
  /** Overall envelope 0..1 */
  envelope: number;
  /** 0..1 opacity of the 2-3 frame impact flash (peaks on impactFrame, fades by +flashFrames) */
  flashOpacity: number;
  /** Deterministic micro-camera shake offset in metres [dx, dy, dz] */
  shakeOffsetM: V3;
  /** Roll kick in degrees (clamped safe within Rule 13) */
  shakeRollDeg: number;
  /** Multiplier for dramatic key/rim light intensity */
  rimIntensityBoost: number;
  /** Suggested key/rim color hex during anime climax */
  rimColorHex: string;
  /** Speed-line rotation phase (radians) */
  speedLinePhase: number;
  /** Whether this exact frame is inside the 2-3 frame impact hit window */
  isImpactFlash: boolean;
}

const hash1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
};

/** Pure deterministic evaluator for Anime Mode at frame F (works identically in Three.js, Remotion, and QA). */
export function evaluateAnimeMode(F: number, cue: AnimeModeCue): AnimeModeState {
  // Two extra display frames. Keep the offset on subsequent frames to avoid a catch-up jump.
  const df = F - cue.impactFrame;
  const delay = cue.enabled && cue.hitStop ? clamp(df, 0, 2) : 0;
  const actionFrame = F - delay;
  if (!cue.enabled || F < cue.fromFrame || F > cue.toFrame) {
    return {
      actionFrame, eyeZoom: 1, eyeFocus: 0, held: false,
      active: false,
      envelope: 0,
      flashOpacity: 0,
      shakeOffsetM: [0, 0, 0],
      shakeRollDeg: 0,
      rimIntensityBoost: 1.0,
      rimColorHex: cue.accentColor ?? "#FFE066",
      speedLinePhase: 0,
      isImpactFlash: false,
    };
  }

  const intensity = cue.intensity ?? 1.0;
  const flashLen = Math.max(2, Math.min(3, cue.flashFrames ?? 3));
  const rampIn = smooth(clamp((F - cue.fromFrame) / 5));
  const rampOut = 1 - smooth(clamp((F - (cue.toFrame - 6)) / 6));
  const envelope = rampIn * rampOut * intensity;

  // 2-3 frame stylized impact flash starting at impactFrame
  const eye = cue.eyeLock;
  const lock = eye ? smooth((F-eye.start)/Math.max(1,eye.peak-eye.start)) *
    smooth((eye.end-F)/Math.max(1,eye.end-eye.peak)) : 0;
  const isImpactFlash = cue.flash !== false && df >= 0 && df < flashLen;
  const flashOpacity = isImpactFlash ? (df === 0 ? 0.92 : df === 1 ? 0.68 : 0.34) * intensity : 0;

  // Deterministic micro-camera shake (strongest right on impact, decays exponentially over ~14 frames)
  const r = cue.rumble;
  const rumble = r ? smooth((F-r.from)/3)*smooth((r.to-F)/3)*intensity : 0;
  let shakeAmp = 0.012 * envelope * (1-lock) + 0.028 * rumble;
  if (df >= 0 && df <= 16) {
    shakeAmp += 0.075 * Math.exp(-df * 0.24) * intensity;
  }
  // Two band-limited oscillations, driven by the presentation clock. No random frame jumps.
  const wave=(p:number)=>.64*Math.sin(F*.53+p)+.36*Math.sin(F*.92+2*p);
  if(cue.continuousMotion)shakeAmp*=.68;
  const osc=(i:number)=>cue.continuousMotion?wave(i):hash1(F*3+i);
  const shakeOffsetM: V3 = cue.shake === false ? [0,0,0] : [
    osc(1) * shakeAmp,
    osc(2) * shakeAmp * 0.85,
    osc(3) * shakeAmp * 0.35,
  ];
  const shakeRollDeg = cue.continuousMotion?wave(4)*.79*envelope:clamp(hash1(F * 7 + 5) * (isImpactFlash ? 3.2 : 1.1) * envelope, -6, 6);

  return {
    active: true,
    envelope,
    flashOpacity,
    shakeOffsetM,
    actionFrame, held: delay > 0 && df <= 2,
    eyeZoom: cue.continuousMotion ? Math.pow(eye?.zoom ?? 2.4,lock) : 1 + lock * ((eye?.zoom ?? 2.4) - 1), eyeFocus: lock,
    shakeRollDeg: cue.shake === false ? 0 : shakeRollDeg * (1-lock),
    rimIntensityBoost: 1.0 + 0.65 * envelope + (isImpactFlash ? 0.8 : 0) + lock * 1.4,
    rimColorHex: isImpactFlash ? (cue.accentColor ?? "#FFE066") : (cue.rimColor ?? "#FF7844"),
    speedLinePhase: cue.continuousMotion?.008*Math.sin(F*.085):(F % 6) * 0.14,
    isImpactFlash,
  };
}

/** Apply after evaluating the unshaken shot. All inputs are absolute, not cumulative. */
export function applyActionCamera(camera: THREE.PerspectiveCamera, state: AnimeModeState,
  shot: {position:THREE.Vector3; target:THREE.Vector3; eyes:THREE.Vector3; zoom?:number; rollDeg?:number}) {
  camera.position.copy(shot.position).add(new THREE.Vector3(...state.shakeOffsetM));
  camera.zoom = (shot.zoom ?? 1)*state.eyeZoom;
  camera.lookAt(shot.target.clone().lerp(shot.eyes,state.eyeFocus));
  camera.rotateZ(THREE.MathUtils.degToRad((shot.rollDeg ?? 0)+state.shakeRollDeg));
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

/** Shifts a Three.js scene's directional light & contrast rim dramatically while Anime Mode is active. */
export function applyAnimeRimShift(
  sun: THREE.DirectionalLight,
  baseColorHex: string,
  baseIntensity: number,
  state: AnimeModeState
): void {
  const baseCol = new THREE.Color(baseColorHex);
  if (!state.active) {
    sun.color.copy(baseCol);
    sun.intensity = baseIntensity;
    return;
  }
  const shiftCol = new THREE.Color(state.rimColorHex);
  sun.color.copy(baseCol).lerp(shiftCol, Math.min(0.65, state.envelope * 0.6));
  sun.intensity = baseIntensity * state.rimIntensityBoost;
}

/**
 * Pure geometry generator for tapered edge-framed manga speed wedges (Upgrade 5).
 * Enforces a guaranteed oval center dead-zone (radius ~40% around hero face) so NO speed line
 * EVER crosses the character's eyes or facial expression!
 */
export interface AnimeSpeedWedge {
  points: string;
  innerNormDist: number;
  fill: string;
  opacity: number;
}

export const ANIME_DEAD_ZONE = {
  /** Oval X radius fraction of frame width (38% = 410 px on 1080w -> eyes/head 100% clear!) */
  rxFrac: 0.38,
  /** Oval Y radius fraction of frame height. */
  ryFrac: 0.35,
};

export function buildEdgeFramedSpeedWedges(
  frame: number,
  envelope: number,
  accentColor: string,
  centerXFrac = 0.5,
  centerYFrac = 0.44,
  width = 1080,
  height = 1920,
  continuous = false
): AnimeSpeedWedge[] {
  const cx = width * centerXFrac;
  const cy = height * centerYFrac;
  const rx = width * ANIME_DEAD_ZONE.rxFrac;
  const ry = height * ANIME_DEAD_ZONE.ryFrac;
  const phase = continuous?.008*Math.sin(frame*.085):(frame % 6) * 0.14;
  const lineCount = 44;

  return Array.from({ length: lineCount }, (_, i) => {
    const a = (i / lineCount) * Math.PI * 2 + phase + (i % 3) * 0.022;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    // Exact ray distance to oval dead-zone perimeter + jitter STRICTLY >= 1.02 (never enters dead-zone!)
    const ovalR = (rx * ry) / Math.hypot(ry * ca, rx * sa);
    const innerMult = continuous?1.16+.115*Math.sin(i*7.48-frame*.23):1.03 + (((i * 53 + frame * 17) % 100) / 100) * 0.34;
    const innerR = ovalR * innerMult;
    const outerR = Math.hypot(width, height) * 0.85;

    // Tapered manga wedge: sharp 0-px tip pointing inward, wide dramatic base (16–38 px) at frame edge!
    const halfBaseW = i % 4 === 0 ? 22 : i % 2 === 0 ? 14 : 8;
    const px = -sa;
    const py = ca;

    const tipX = cx + ca * innerR;
    const tipY = cy + sa * innerR;
    const base1X = cx + ca * outerR + px * halfBaseW;
    const base1Y = cy + sa * outerR + py * halfBaseW;
    const base2X = cx + ca * outerR - px * halfBaseW;
    const base2Y = cy + sa * outerR - py * halfBaseW;

    const fill = i % 5 === 0 ? accentColor : "#FFFDF8";
    const opacity = continuous?(.45+.21*(i%2))*envelope:(0.48 + 0.36 * (i % 2)) * envelope;

    return {
      points: `${tipX.toFixed(1)},${tipY.toFixed(1)} ${base1X.toFixed(1)},${base1Y.toFixed(1)} ${base2X.toFixed(1)},${base2Y.toFixed(1)}`,
      innerNormDist: innerMult,
      fill,
      opacity,
    };
  });
}

/**
 * Remotion Overlay for Anime Mode (Upgrade 5):
 * Tapered manga speed wedges masked with a guaranteed clear oval center dead-zone around the hero's face
 * so eyes & expressions stay 100% unobstructed while edges explode with anime energy!
 */
export const AnimeModeOverlay: React.FC<{
  frame: number;
  cue: AnimeModeCue;
  centerXFrac?: number;
  centerYFrac?: number;
}> = ({ frame, cue, centerXFrac = 0.5, centerYFrac = 0.44 }) => {
  const st = evaluateAnimeMode(frame, cue);
  if (!st.active) return null;

  const cx = Math.round(1080 * centerXFrac);
  const cy = Math.round(1920 * centerYFrac);
  const rx = Math.round(1080 * ANIME_DEAD_ZONE.rxFrac);
  const ry = Math.round(1920 * ANIME_DEAD_ZONE.ryFrac);
  const maskId = `animeDeadZone_${cue.fromFrame}`;
  const wedges = buildEdgeFramedSpeedWedges(
    frame,
    st.envelope,
    cue.accentColor ?? "#FFE066",
    centerXFrac,
    centerYFrac,1080,1920,cue.continuousMotion
  );

  const polygons = wedges.map((w, i) =>
    React.createElement("polygon", {
      key: i,
      points: w.points,
      fill: w.fill,
      opacity: w.opacity,
    })
  );

  const children: React.ReactNode[] = [
    // Dramatic high-contrast anime rim vignette (strictly outside hero face dead-zone)
    React.createElement(AbsoluteFill, {
      key: "vignette",
      style: {
        background: `radial-gradient(ellipse 68% 58% at ${Math.round(centerXFrac * 100)}% ${Math.round(centerYFrac * 100)}%, rgba(0,0,0,0) 48%, rgba(22,8,18,${(0.56 * st.envelope).toFixed(2)}) 100%)`,
      },
    }),
    // Tapered manga speed wedges with feathered oval dead-zone SVG mask over the hero's face
    React.createElement(
      "svg",
      {
        key: "speedlines",
        viewBox: "0 0 1080 1920",
        style: { position: "absolute", inset: 0, width: "100%", height: "100%" },
      },
      [
        React.createElement(
          "defs",
          { key: "defs" },
          React.createElement(
            "mask",
            { id: maskId },
            [
              React.createElement("rect", { key: "bg", x: 0, y: 0, width: 1080, height: 1920, fill: "white" }),
              React.createElement("ellipse", { key: "hole", cx, cy, rx, ry, fill: "black" }),
            ]
          )
        ),
        React.createElement("g", { key: "wedges", mask: `url(#${maskId})` }, polygons),
      ]
    ),
  ];

  // Bright tapered curved Anime Slash Arc sweeping from the axe blade through the sliced board on impact!
  const df = frame - cue.impactFrame;
  if ((cue.slash ?? !(cue.eyeLock || cue.hitStop || cue.rumble)) && df >= 0 && df <= 14) {
    const slashFade = Math.max(0, 1 - df / 14);
    const slashOpacity = Math.min(1, slashFade * 1.15) * (cue.intensity ?? 1.0);
    const slashGradId = `animeSlashGrad_${cue.fromFrame}`;
    children.push(
      React.createElement(
        "svg",
        {
          key: "slash_arc",
          viewBox: "0 0 1080 1920",
          style: { position: "absolute", inset: 0, width: "100%", height: "100%" },
        },
        [
          React.createElement(
            "defs",
            { key: "sdefs" },
            [
              React.createElement(
                "linearGradient",
                { key: "grad", id: slashGradId, x1: "8%", y1: "40%", x2: "92%", y2: "56%" },
                [
                  React.createElement("stop", { key: "s0", offset: "0%", stopColor: "#FFFFFF", stopOpacity: "0.98" }),
                  React.createElement("stop", { key: "s1", offset: "48%", stopColor: cue.accentColor ?? "#FFE066", stopOpacity: "0.92" }),
                  React.createElement("stop", { key: "s2", offset: "86%", stopColor: "#FF8A38", stopOpacity: "0.52" }),
                  React.createElement("stop", { key: "s3", offset: "100%", stopColor: "#FF6A2A", stopOpacity: "0.0" }),
                ]
              ),
              React.createElement(
                "filter",
                { key: "glow", id: `${slashGradId}_blur`, x: "-20%", y: "-20%", width: "140%", height: "140%" },
                React.createElement("feGaussianBlur", { stdDeviation: "10" })
              ),
            ]
          ),
          // Soft outer golden energy glow (strictly below hero's chin/eyes: sweeps from axe blade left-mid to split sign right-mid!)
          React.createElement("path", {
            key: "arc_glow",
            d: "M 92,768 Q 520,1045 968,850 Q 535,1122 108,828 Z",
            fill: cue.accentColor ?? "#FFE066",
            opacity: (slashOpacity * 0.68).toFixed(3),
            filter: `url(#${slashGradId}_blur)`,
          }),
          // Crisp razor-tapered incandescent slash crescent sweeping from axe edge through sliced KIT v1.0 board!
          React.createElement("path", {
            key: "arc_core",
            d: "M 98,776 Q 524,1040 962,852 Q 534,1096 112,812 Z",
            fill: `url(#${slashGradId})`,
            opacity: slashOpacity.toFixed(3),
          }),
          // White-hot inner leading-edge highlight streak
          React.createElement("path", {
            key: "arc_hot",
            d: "M 118,786 Q 526,1048 905,876 Q 530,1072 126,800 Z",
            fill: "#FFFDF5",
            opacity: (slashOpacity * 0.92).toFixed(3),
          }),
        ]
      )
    );
  }

  // 2-3 frame stylized impact flash on the hero hit (high-contrast white/gold burst)
  if (st.flashOpacity > 0.01) {
    children.push(
      React.createElement(AbsoluteFill, {
        key: "impact_flash",
        style: {
          background: `radial-gradient(circle at ${Math.round(centerXFrac * 100)}% ${Math.round(centerYFrac * 100)}%, rgba(255,255,248,${st.flashOpacity.toFixed(2)}) 0%, rgba(255,224,102,${(st.flashOpacity * 0.72).toFixed(2)}) 58%, rgba(255,110,50,${(st.flashOpacity * 0.35).toFixed(2)}) 100%)`,
        },
      })
    );
  }

  return React.createElement(AbsoluteFill, { style: { pointerEvents: "none" } }, children);
};
