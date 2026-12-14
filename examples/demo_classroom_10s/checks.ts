// Automated QA (pre-render & post-render cache/video integrity) & semantic sound cue check for the 10-second classroom demo scene.
import { existsSync } from "node:fs";
import { formatQaReport, runFilmQa } from "../../checkers/film_qa";
import { extractProductionSoundCues } from "../../engine/audio/sound_intelligence";
import { DEMO_CLASSROOM_10S } from "./film";

const cacheDir = "out/cache/demo_classroom_10s";
const videoPath = "out/demo_classroom_10s.mp4";
const report = runFilmQa(DEMO_CLASSROOM_10S, {
  cacheRootDir: existsSync(cacheDir) ? cacheDir : undefined,
  renderScale: 1.0,
  outputVideoPath: existsSync(videoPath) ? videoPath : undefined,
});
console.log(formatQaReport(report));
const sfx = extractProductionSoundCues(DEMO_CLASSROOM_10S);
console.log(`\nSOUND INTELLIGENCE: ${sfx.cues.length} cues (${sfx.cues.filter((c) => c.source === "auto").length} auto-detected), maxGap=${sfx.maxGapSeconds}s, frame0Hit=${sfx.hasFrameZeroHit}`);
console.log("Sample auto SFX cues:", sfx.cues.slice(0, 8).map((c) => `f${c.f}:${c.event}(${c.sfx})`).join(", "));
process.exit(report.pass ? 0 : 1);
