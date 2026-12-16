// PHASE 9 · OPTIONAL CINEMATIC EFFECTS & 3D MOTION-GRAPHICS TITLE/OUTRO
// All effects are 100% deterministic (pure function of frame + seed) and DISABLED BY DEFAULT unless enabled in ShotSpec.vfx.
// Built with lightweight Three.js instanced/sprite geometry + zero-cost Remotion SVG/CSS overlays (RTX 2050 friendly).
import React from "react";
import * as THREE from "three";
import { AbsoluteFill } from "remotion";
import { clamp, smooth } from "../../kit/character/motion";
import { createRng } from "../version";
import type { TitleSequenceSpec, VfxCueSpec } from "../schema";
import type { V3 } from "../../kit/character/skeleton";

export interface Vfx3dSystem {
  group: THREE.Group;
  update: (frame: number, cues: VfxCueSpec[], charHeads: Map<string, V3>) => void;
  dispose: () => void;
}

/** Lightweight Three.js 3D VFX pool: dust motes, atmospheric particles, anime power-up aura, emotional glow, impact burst, motion trail. */
export function createVfx3dSystem(maxParticles = 48): Vfx3dSystem {
  const group = new THREE.Group();
  group.name = "vfx_3d_layer";
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  // Instanced dust motes / atmospheric particles (1 draw call total!)
  const moteGeo = new THREE.SphereGeometry(0.014, 6, 4);
  const moteMat = new THREE.MeshBasicMaterial({ color: "#FFF2C8", transparent: true, opacity: 0.42, depthWrite: false });
  const motes = new THREE.InstancedMesh(moteGeo, moteMat, maxParticles);
  motes.visible = false;
  motes.userData.noInk = true;
  geos.push(moteGeo); mats.push(moteMat);
  group.add(motes);

  // Aura / glow ring (reused for anime_power_up / emotional_glow)
  const auraGeo = new THREE.TorusGeometry(0.42, 0.045, 8, 24);
  const auraMat = new THREE.MeshBasicMaterial({ color: "#FFD24A", transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false });
  const aura = new THREE.Mesh(auraGeo, auraMat);
  aura.rotation.x = Math.PI / 2;
  aura.visible = false;
  aura.userData.noInk = true;
  geos.push(auraGeo); mats.push(auraMat);
  group.add(aura);

  // Impact burst spokes (8 instanced cones -> 1 draw call)
  const spokeGeo = new THREE.ConeGeometry(0.03, 0.28, 5);
  const spokeMat = new THREE.MeshBasicMaterial({ color: "#FFE875", transparent: true, opacity: 0.0, depthWrite: false });
  const spokes = new THREE.InstancedMesh(spokeGeo, spokeMat, 8);
  spokes.visible = false;
  spokes.userData.noInk = true;
  geos.push(spokeGeo); mats.push(spokeMat);
  group.add(spokes);

  const dummy = new THREE.Object3D();

  const update = (frame: number, cues: VfxCueSpec[], charHeads: Map<string, V3>) => {
    motes.visible = false;
    aura.visible = false;
    spokes.visible = false;

    for (const cue of cues) {
      if (!cue.enabled || frame < cue.fromFrame || frame > cue.toFrame) continue;
      const u = clamp((frame - cue.fromFrame) / Math.max(1, cue.toFrame - cue.fromFrame));
      const intensity = cue.intensity ?? 1.0;

      if (cue.type === "dust_motes" || cue.type === "atmospheric_particles") {
        motes.visible = true;
        moteMat.color.set(cue.color ?? (cue.type === "dust_motes" ? "#FFF2C8" : "#D6EBFF"));
        moteMat.opacity = 0.36 * intensity * Math.sin(Math.min(1, u * 4) * Math.PI * 0.5);
        const rng = createRng(cue.seed ?? 901);
        const center = cue.worldPos ?? [-1.2, 1.5, -0.5];
        for (let i = 0; i < maxParticles; i++) {
          const bx = center[0] + (rng() - 0.5) * 3.8;
          const by = center[1] + (rng() - 0.5) * 2.0;
          const bz = center[2] + (rng() - 0.5) * 3.6;
          const ph = rng() * Math.PI * 2;
          const t = frame / 30;
          dummy.position.set(
            bx + Math.sin(t * 0.7 + ph) * 0.14,
            by + Math.cos(t * 0.45 + ph) * 0.10,
            bz + Math.sin(t * 0.55 + ph * 1.3) * 0.12
          );
          dummy.scale.setScalar(0.65 + 0.5 * Math.sin(t * 2.0 + ph));
          dummy.updateMatrix();
          motes.setMatrixAt(i, dummy.matrix);
        }
        motes.instanceMatrix.needsUpdate = true;
      } else if (cue.type === "anime_power_up" || cue.type === "emotional_glow") {
        const anchor = (cue.targetCharacterId && charHeads.get(cue.targetCharacterId)) || cue.worldPos || [0, 1.0, 0];
        aura.visible = true;
        aura.position.set(anchor[0], anchor[1] - (cue.type === "anime_power_up" ? 0.9 : 0.1), anchor[2]);
        const pulse = 1 + 0.15 * Math.sin(frame * 0.55);
        aura.scale.setScalar((cue.type === "anime_power_up" ? 1.25 : 0.75) * pulse);
        auraMat.color.set(cue.color ?? (cue.type === "anime_power_up" ? "#FFCC33" : "#7AE2FF"));
        auraMat.opacity = 0.55 * intensity * Math.sin(Math.PI * u);
      } else if (cue.type === "impact_burst" || cue.type === "motion_trail") {
        const anchor = (cue.targetCharacterId && charHeads.get(cue.targetCharacterId)) || cue.worldPos || [0, 1.1, 0];
        spokes.visible = true;
        spokeMat.color.set(cue.color ?? "#FFE868");
        spokeMat.opacity = 0.85 * intensity * (1 - smooth(u));
        const r = 0.12 + 0.42 * smooth(u);
        for (let i = 0; i < 8; i++) {
          const ang = (i * Math.PI * 2) / 8 + (cue.seed ?? 0);
          dummy.position.set(anchor[0] + Math.cos(ang) * r, anchor[1] + Math.sin(ang) * r, anchor[2] + 0.15);
          dummy.rotation.set(0, 0, ang - Math.PI / 2);
          dummy.scale.setScalar(1 - 0.5 * u);
          dummy.updateMatrix();
          spokes.setMatrixAt(i, dummy.matrix);
        }
        spokes.instanceMatrix.needsUpdate = true;
      }
    }
  };

  const dispose = () => {
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
  };

  return { group, update, dispose };
}

type ScreenPoint = {x:number; y:number};
const emotions = new Set(["sweat_drop","anger_vein","shock_spikes","gloom_lines","sparkle_pop"]);

function EmotionOverlay({cue,u,hero}: {cue:VfxCueSpec; u:number; hero?:ScreenPoint}) {
  const burst = cue.type==="shock_spikes", drop = cue.type==="sweat_drop";
  const bounce = 1 - Math.exp(-13*u)*Math.cos(u*21);
  const scale = clamp(cue.anchor?.scale ?? 1,.25,1.75);
  const size = (burst ? .76 : .18) * scale;
  const x = clamp(cue.anchor?.x ?? (hero ? hero.x+(burst ? 0 : .215) : burst ? .5 : .74), .06, .94);
  const y = clamp((cue.anchor?.y ?? (hero ? hero.y-(burst ? 0 : .088) : burst ? .32 : .23)) +
    (drop ? .068*smooth(u) : 0), .055, .61);
  const fade = (1-smooth(clamp((u-.78)/.22))) * clamp(cue.intensity ?? 1);
  const pulse = cue.type==="anger_vein" ? 1+.108*Math.sin(u*Math.PI*6) : 1;
  const ink = "#40202a";
  return <div style={{position:"absolute",inset:"0 0 34% 0",overflow:"hidden"}}>
    <svg viewBox="-60 -60 120 120" style={{position:"absolute",left:x*100+"%",top:y/.66*100+"%",
      width:size*100+"%",height:"auto",opacity:fade,transform:"translate(-50%,-50%) scale("+(bounce*pulse)+")"}}
      strokeLinejoin="round" strokeLinecap="round">
      {drop && <g transform="rotate(-17)">
        <path d="M0 -49 C-7 -24 -34 0 -32 19 C-29 59 32 58 32 18 Q32 2 0 -49Z" fill="#35baff" stroke="#163d64" strokeWidth="5"/>
        <path d="M-22 23 Q-4 42 23 14 Q21 50 -12 38Z" fill="#087ecd"/>
        <path d="M-4 -20 Q-22 1 -20 13" fill="none" stroke="white" strokeWidth="8"/>
        <circle cx="-12" cy="25" r="4" fill="white"/>
      </g>}
      {cue.type==="anger_vein" && [0,90,180,270].map(a=><path key={a} transform={"rotate("+a+")"}
        d="M-45 -14 Q-14 -12 -14 -45 L-4 -46 Q-2 -2 -46 -4Z" fill="#fa4239" stroke="#751e2a" strokeWidth="3"/>)}
      {burst && [-121,-69,-45,-20,7,32,54,73,122,148,210].map((a,i)=><path key={i} transform={"rotate("+a+")"}
        d={"M-2.5 -38 L0 -"+(i%2 ? 50 : 58)+" L2.5 -38 L0 -34Z"} fill="#ffe89b" stroke={ink} strokeWidth="1.35"/>)}
      {cue.type==="gloom_lines" && Array.from({length:7},(_,i)=><path key={i}
        d={"M"+(i*12-36)+" -36 q-3 19 0 "+(57+17*Math.sin(i*4+u*4))+" q6 -24 3 -55Z"} fill="#302d68"/>)}
      {cue.type==="sparkle_pop" && [[-18,-10,1],[29,16,.54],[16,-34,.36]].map(([sx,sy,k],i)=>
        <path key={i} transform={"translate("+sx+","+sy+") scale("+k*(.88+.12*Math.sin(u*15+i))+")"}
          d="M0 -43 Q4 -6 34 0 Q4 6 0 43 Q-4 6 -34 0 Q-4 -6 0 -43Z" fill="#fffdec" stroke="#ffb21b" strokeWidth="6"/>)}
    </svg>
  </div>;
}

/** Deterministic Remotion 2D screen-space VFX overlays (speed_lines, dramatic_face_shadow, comedic_reaction, dramatic_reveal). */
export const VfxOverlay2D: React.FC<{ frame: number; cues: VfxCueSpec[]; heads?: Map<string,ScreenPoint>; heroId?: string }> = ({ frame, cues, heads, heroId }) => {
  const active = cues.filter((c) => c.enabled && frame >= c.fromFrame && frame <= c.toFrame);
  if (!active.length) return null;

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {active.map((cue) => {
        const u = clamp((frame - cue.fromFrame) / Math.max(1, cue.toFrame - cue.fromFrame));
        const env = Math.sin(Math.PI * clamp(u));
        const intensity = cue.intensity ?? 1;

        if (emotions.has(cue.type)) {
          const hero = heads?.get(cue.targetCharacterId ?? heroId ?? "") ?? heads?.values().next().value;
          const phase = (frame-cue.fromFrame+1)/Math.max(2,cue.toFrame-cue.fromFrame+2);
          return <EmotionOverlay key={cue.id} cue={cue} u={phase} hero={hero}/>;
        }
        if (cue.type === "speed_lines") {
          const lines = Array.from({ length: 24 }, (_, i) => {
            const ang = (i / 24) * Math.PI * 2 + (frame % 3) * 0.04;
            const x1 = 540 + Math.cos(ang) * 320;
            const y1 = 960 + Math.sin(ang) * 440;
            const x2 = 540 + Math.cos(ang) * 980;
            const y2 = 960 + Math.sin(ang) * 1240;
            return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={cue.color ?? "#FFFFFF"} strokeWidth={i % 2 ? 4 : 7} opacity={0.48 * env * intensity} />;
          });
          return (
            <svg key={cue.id} viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
              {lines}
            </svg>
          );
        }

        if (cue.type === "dramatic_face_shadow") {
          return (
            <AbsoluteFill
              key={cue.id}
              style={{
                background: `linear-gradient(180deg, rgba(16,12,28,${0.55 * env * intensity}) 0%, rgba(16,12,28,0) 44%)`,
              }}
            />
          );
        }

        if (cue.type === "comedic_reaction") {
          return (
            <div
              key={cue.id}
              style={{
                position: "absolute",
                top: 420 - 30 * smooth(u),
                right: 220,
                fontFamily: "Arial Black, sans-serif",
                fontSize: 112,
                color: cue.color ?? "#FFD53A",
                WebkitTextStroke: "8px #261614",
                paintOrder: "stroke",
                opacity: env * intensity,
                transform: `scale(${0.75 + 0.35 * Math.sin(Math.min(1, u * 2.5) * Math.PI * 0.5)})`,
              }}
            >
              !?
            </div>
          );
        }

        if (cue.type === "dramatic_reveal") {
          const band = 140 * env * intensity;
          return (
            <AbsoluteFill key={cue.id}>
              <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: band, background: "#120E14" }} />
              <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: band, background: "#120E14" }} />
            </AbsoluteFill>
          );
        }

        return null;
      })}
    </AbsoluteFill>
  );
};

/** Optional deterministic branded 3D-feel motion-graphics Title / Outro card. */
export const BrandedTitleCard: React.FC<{ spec: TitleSequenceSpec; localFrame: number }> = ({ spec, localFrame }) => {
  const u = clamp(localFrame / Math.max(1, spec.durationFrames - 1));
  const enter = smooth(clamp(u / 0.28));
  const exit = 1 - smooth(clamp((u - 0.78) / 0.22));
  const op = enter * exit;
  const accent = spec.accentColor ?? "#F2B632";

  return (
    <AbsoluteFill
      style={{
        background: "radial-gradient(circle at 50% 42%, #24406E 0%, #111D36 100%)",
        justifyContent: "center",
        alignItems: "center",
        opacity: op,
      }}
    >
      <div
        style={{
          transform: `perspective(900px) rotateX(${(1 - enter) * 14}deg) scale(${0.92 + 0.08 * enter})`,
          textAlign: "center",
          padding: "48px 64px",
          border: `6px solid ${accent}`,
          borderRadius: 28,
          background: "rgba(12, 20, 38, 0.78)",
          boxShadow: "0 24px 60px rgba(0,0,0,0.45)",
          maxWidth: 860,
        }}
      >
        <div style={{ fontFamily: "Arial Black, sans-serif", fontSize: 68, color: "#FFFDF6", letterSpacing: 2, textTransform: "uppercase" }}>
          {spec.title}
        </div>
        {spec.subtitle && (
          <div style={{ fontFamily: "Georgia, serif", fontSize: 34, color: accent, marginTop: 18 }}>
            {spec.subtitle}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
