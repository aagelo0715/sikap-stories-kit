// KIT · LIGHTWEIGHT DEPTH OF FIELD & WARM FILMIC BOKEH OVERLAY
// Designed specifically for NVIDIA RTX 2050 (4 GB VRAM) with --gl=angle --concurrency=1:
// avoids multi-pass WebGL BokehPass FBO memory overhead while delivering warm sunlit edge bokeh & rack-focus feel.
import React from "react";
import { AbsoluteFill } from "remotion";

export interface DofBokehProps {
  /** Frame number for deterministic subtle bokeh drift */
  frame: number;
  /** Depth-of-field strength 0..1 (0 = off, 0.35 = subtle sunlit cabin bokeh, 0.7 = tight closeup) */
  strength?: number;
  /** Focus band center Y fraction 0..1 (default 0.46 = hero face/chest) */
  focusY?: number;
  /** Warm bokeh orb tint hex (default #FFE6B0 golden-hour sun) */
  tint?: string;
  /** Optional warm filmic vignette intensity 0..1 (default 0.22) */
  vignette?: number;
}

const ORBS = [
  { x: 11, y: 14, r: 68, ph: 0.4, op: 0.16 },
  { x: 86, y: 18, r: 84, ph: 1.7, op: 0.14 },
  { x: 18, y: 27, r: 44, ph: 2.8, op: 0.12 },
  { x: 78, y: 84, r: 92, ph: 3.9, op: 0.13 },
  { x: 14, y: 88, r: 76, ph: 5.1, op: 0.12 },
  { x: 90, y: 74, r: 52, ph: 0.9, op: 0.11 },
];

export const LightweightBokehOverlay: React.FC<DofBokehProps> = ({
  frame,
  strength = 0.35,
  focusY = 0.46,
  tint = "#FFE6B0",
  vignette = 0.22,
}) => {
  if (strength <= 0.01 && vignette <= 0.01) return null;
  const t = frame / 30;
  const blurPx = Math.min(4.5, strength * 4.0);
  const fyPct = Math.round(focusY * 100);

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* Soft top/bottom peripheral optical falloff (keeps hero subject crystal-sharp in center band) */}
      {strength > 0.02 && (
        <AbsoluteFill
          style={{
            backdropFilter: `blur(${blurPx.toFixed(2)}px)`,
            WebkitBackdropFilter: `blur(${blurPx.toFixed(2)}px)`,
            maskImage: `radial-gradient(ellipse 78% 58% at 50% ${fyPct}%, rgba(0,0,0,0) 56%, rgba(0,0,0,${Math.min(0.85, strength).toFixed(2)}) 100%)`,
            WebkitMaskImage: `radial-gradient(ellipse 78% 58% at 50% ${fyPct}%, rgba(0,0,0,0) 56%, rgba(0,0,0,${Math.min(0.85, strength).toFixed(2)}) 100%)`,
          }}
        />
      )}

      {/* Warm golden-hour out-of-focus bokeh circles in frame corners */}
      {strength > 0.08 && (
        <svg viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
          <defs>
            <radialGradient id="sikapBokehOrb">
              <stop offset="0%" stopColor={tint} stopOpacity="0.45" />
              <stop offset="72%" stopColor={tint} stopOpacity="0.22" />
              <stop offset="92%" stopColor={tint} stopOpacity="0.34" />
              <stop offset="100%" stopColor={tint} stopOpacity="0" />
            </radialGradient>
          </defs>
          {ORBS.map((o, i) => {
            const cx = (o.x / 100) * 1080 + Math.sin(t * 0.45 + o.ph) * 16;
            const cy = (o.y / 100) * 1920 + Math.cos(t * 0.35 + o.ph) * 12;
            const r = o.r * (0.92 + 0.08 * Math.sin(t * 1.1 + o.ph));
            return <circle key={i} cx={cx} cy={cy} r={r} fill="url(#sikapBokehOrb)" opacity={o.op * strength} />;
          })}
        </svg>
      )}

      {/* Subtle warm filmic vignette */}
      {vignette > 0.01 && (
        <AbsoluteFill
          style={{
            background: `radial-gradient(ellipse 84% 76% at 50% ${fyPct}%, rgba(255,244,224,0.03) 56%, rgba(36,22,12,${vignette.toFixed(2)}) 100%)`,
          }}
        />
      )}
    </AbsoluteFill>
  );
};
