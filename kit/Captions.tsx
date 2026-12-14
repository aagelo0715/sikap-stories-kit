// KIT · STRICTLY CENTERED CAPTIONS AT Y = 70% (Upgrade 6)
// Eliminates single-word left-drift (no trailing marginRight!) and locks vertical center strictly at y = 70%.
import React from "react";
import { AbsoluteFill } from "remotion";
import type { Word } from "./character/motion";

export interface CenteredCaptionsProps {
  frame: number;
  /** Either a list of active words for the current line, or multiple lines to auto-select from */
  lines: Word[][];
  /** Vertical center fraction (default 0.70 = 70% down from top of frame) */
  yFrac?: number;
  /** Font size at 1080x1920 (default 78 px) */
  fontSize?: number;
  /** Highlight active spoken word in gold (default true) */
  highlightActive?: boolean;
}

export const CenteredCaptions: React.FC<CenteredCaptionsProps> = ({
  frame,
  lines,
  yFrac = 0.70,
  fontSize = 78,
  highlightActive = true,
}) => {
  const line = lines.find((l) => l.length > 0 && frame >= l[0].f0 - 2 && frame < l[l.length - 1].f1 + 8);
  if (!line) return null;

  // Render only words that have started (so single-word / progressive lines center EXACTLY around X = 50%!)
  const visible = line.filter((w) => frame >= w.f0);
  if (!visible.length) return null;

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          top: `${(yFrac * 100).toFixed(1)}%`,
          left: 0,
          right: 0,
          transform: "translateY(-50%)",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          width: "100%",
          padding: "0 72px",
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            display: "inline-flex",
            flexWrap: "wrap",
            justifyContent: "center",
            alignItems: "center",
            columnGap: 34,
            rowGap: 8,
            maxWidth: 940,
            textAlign: "center",
            fontFamily: "'Montserrat ExtraBold', 'Arial Black', Arial, sans-serif",
            fontSize,
            lineHeight: 1.12,
            fontWeight: 900,
            textTransform: "uppercase",
          }}
        >
          {visible.map((w, i) => {
            const on = highlightActive && frame >= w.f0 && frame < w.f1 + 2;
            return (
              <span
                key={`${w.f0}_${i}`}
                style={{
                  color: on ? "#FFD23A" : "#FFFFFF",
                  WebkitTextStroke: "9px #2B1B12",
                  paintOrder: "stroke",
                  display: "inline-block",
                  transform: `scale(${on ? 1.07 : 1})`,
                  textShadow: "0 4px 10px rgba(20,10,6,0.45)",
                }}
              >
                {w.t}
              </span>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
