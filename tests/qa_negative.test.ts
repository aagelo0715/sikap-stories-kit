// PHASE 11 · AUTOMATED QA NEGATIVE TESTS
// Intentionally introduces known defects to prove our validators actually DETECT and FAIL them (never false PASS).
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runFilmQa } from "../checkers/film_qa";
import { BENCHMARK_A_CLASSROOM } from "../benchmarks/benchmark_a_classroom";
import { BENCHMARK_D_ACTING } from "../benchmarks/benchmark_d_acting";
import type { FilmSpec } from "../engine/schema";
import { approveShot, syncLockManifest } from "../engine/pipeline/lock_manifest";
import { planSelectiveRender } from "../engine/pipeline/frame_cache";

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

interface NegCase {
  name: string;
  expectedFailedCheckId: string;
  run: () => boolean;
}

const cases: NegCase[] = [
  {
    name: "1_detects_schema_invalid_duration",
    expectedFailedCheckId: "schema_validity",
    run: () => {
      const f = clone(BENCHMARK_A_CLASSROOM);
      f.shots[0].durationFrames = 0;
      const r = runFilmQa(f);
      return !r.pass && r.checks.some((c) => c.id === "schema_validity" && c.status === "FAIL");
    },
  },
  {
    name: "2_detects_wardrobe_discontinuity_across_shots",
    expectedFailedCheckId: "wardrobe_continuity",
    run: () => {
      const f = clone(BENCHMARK_D_ACTING);
      f.shots[1].wardrobe["teacher_elena"] = "filipiniana_day";
      const r = runFilmQa(f);
      return !r.pass && r.checks.some((c) => c.id === "wardrobe_continuity" && c.status === "FAIL");
    },
  },
  {
    name: "3_detects_character_furniture_collision",
    expectedFailedCheckId: "character_furniture_collisions",
    run: () => {
      const f = clone(BENCHMARK_A_CLASSROOM);
      // Place teacher directly inside hero student desk collider!
      f.shots[0].characters[0].startPos = [0.35, 0, -0.55];
      const r = runFilmQa(f);
      return !r.pass && r.checks.some((c) => c.id === "character_furniture_collisions" && c.status === "FAIL");
    },
  },
  {
    name: "4_detects_camera_wall_clipping_when_avoidance_disabled",
    expectedFailedCheckId: "camera_clipping",
    run: () => {
      const f = clone(BENCHMARK_A_CLASSROOM);
      f.shots[0].camera.avoidCollisions = false;
      // Put camera right inside the left window wall (x = -3.8)
      f.shots[0].camera.fromPos = [-3.82, 1.5, 0.0];
      f.shots[0].camera.toPos = [-3.82, 1.5, 0.2];
      const r = runFilmQa(f);
      return !r.pass && r.checks.some((c) => c.id === "camera_clipping" && c.status === "FAIL");
    },
  },
  {
    name: "5_detects_subject_behind_camera",
    expectedFailedCheckId: "subject_visibility",
    run: () => {
      const f = clone(BENCHMARK_A_CLASSROOM);
      // Look away from teacher_elena (toward +z back wall while teacher is at -z)
      f.shots[0].camera.fromPos = [0, 1.4, 0.5];
      f.shots[0].camera.toPos = [0.2, 1.4, 0.6];
      f.shots[0].camera.fromTarget = [0, 1.4, 3.8];
      f.shots[0].camera.toTarget = [0.2, 1.4, 3.8];
      const r = runFilmQa(f);
      return !r.pass && r.checks.some((c) => c.id === "subject_visibility" && c.status === "FAIL");
    },
  },
  {
    name: "6_detects_rule13_excessive_camera_turn_and_still",
    expectedFailedCheckId: "camera_path_and_rule13",
    run: () => {
      const f = clone(BENCHMARK_A_CLASSROOM);
      // Frozen camera (no pos, target, or fov change) -> fails STILL <= 12%
      f.shots[0].camera.fromPos = [1.0, 1.4, 1.5];
      f.shots[0].camera.toPos = [1.0, 1.4, 1.5];
      f.shots[0].camera.fromTarget = [-0.5, 1.2, -1.5];
      f.shots[0].camera.toTarget = [-0.5, 1.2, -1.5];
      f.shots[0].camera.fov = 52;
      f.shots[0].camera.fovEnd = 52;
      f.shots[0].camera.drift = 0;
      const r = runFilmQa(f);
      return !r.pass && r.checks.some((c) => c.id === "camera_path_and_rule13" && c.status === "FAIL");
    },
  },
  {
    name: "7_detects_unregistered_material_or_asset",
    expectedFailedCheckId: "material_validity",
    run: () => {
      const f = clone(BENCHMARK_A_CLASSROOM);
      f.shots[0].dependencies.assets.push("nonexistent_corrupted_asset_999");
      const r = runFilmQa(f);
      return !r.pass && r.checks.some((c) => c.id === "material_validity" && c.status === "FAIL");
    },
  },
  {
    name: "8_detects_invalid_lighting_exposure",
    expectedFailedCheckId: "lighting_stability",
    run: () => {
      const f = clone(BENCHMARK_A_CLASSROOM);
      f.shots[0].lightingOverrides = { exposure: 4.5 };
      const r = runFilmQa(f);
      return !r.pass && r.checks.some((c) => c.id === "lighting_stability" && c.status === "FAIL");
    },
  },
  {
    name: "9_detects_non_monotonic_caption_timings",
    expectedFailedCheckId: "caption_synchronization",
    run: () => {
      const f = clone(BENCHMARK_D_ACTING);
      f.shots[0].dialogue![0].words[1].f0 = 5; // overlaps backwards before word 0!
      const r = runFilmQa(f);
      return !r.pass && r.checks.some((c) => c.id === "caption_synchronization" && c.status === "FAIL");
    },
  },
  {
    name: "10_detects_corrupt_or_missing_cached_frames",
    expectedFailedCheckId: "cache_frame_integrity",
    run: () => {
      const tmp = join(tmpdir(), "qa_neg_cache_test");
      rmSync(tmp, { recursive: true, force: true });
      mkdirSync(join(tmp, BENCHMARK_A_CLASSROOM.shots[0].shotId), { recursive: true });
      writeFileSync(join(tmp, BENCHMARK_A_CLASSROOM.shots[0].shotId, "frame_000000.png"), "not-a-valid-png");
      const r = runFilmQa(BENCHMARK_A_CLASSROOM, { cacheRootDir: tmp, renderScale: 0.5 });
      rmSync(tmp, { recursive: true, force: true });
      return !r.pass && r.checks.some((c) => c.id === "cache_frame_integrity" && c.status === "FAIL");
    },
  },
  {
    name: "11_detects_missing_or_empty_output_video",
    expectedFailedCheckId: "final_output_integrity",
    run: () => {
      const r = runFilmQa(BENCHMARK_A_CLASSROOM, { outputVideoPath: join(tmpdir(), "definitely_missing_video.mp4"), requireOutputVideo: true });
      return !r.pass && r.checks.some((c) => c.id === "final_output_integrity" && c.status === "FAIL");
    },
  },
  {
    name: "12_blocks_silent_overwrite_of_locked_approved_shot",
    expectedFailedCheckId: "blocked_locked_shot",
    run: () => {
      const f1: FilmSpec = clone(BENCHMARK_A_CLASSROOM);
      const manifest = syncLockManifest(f1, null, "out/cache");
      approveShot(manifest, f1.shots[0].shotId, "qa_reviewer", "out/preview.png");
      const f2: FilmSpec = clone(f1);
      f2.shots[0].lighting = "classroom_dusk";
      const synced = syncLockManifest(f2, manifest, "out/cache");
      const plan = planSelectiveRender({ film: f2, cacheRootDir: "out/cache", manifest: synced, renderScale: 0.5 });
      return plan.shots[0].action === "blocked_locked_shot";
    },
  },
];

let passed = 0;
console.log("=== AUTOMATED QA NEGATIVE TESTS (MUST DETECT EVERY INJECTED DEFECT) ===");
for (const tc of cases) {
  const ok = tc.run();
  if (ok) passed++;
  console.log(`[${ok ? "DETECTED" : "MISSED  "}] ${tc.name} (expected: ${tc.expectedFailedCheckId})`);
}
console.log(`NEGATIVE TESTS SUMMARY: ${passed}/${cases.length} defects detected -> RESULT: ${passed === cases.length ? "PASS" : "FAIL"}`);
process.exit(passed === cases.length ? 0 : 1);
