// PHASE 13 · AUTOMATED REGRESSION BENCHMARKS RUNNER (A, B, C, D, E + Demo + Legacy Adapter)
import { tmpdir } from "node:os";
import { join } from "node:path";
import { formatQaReport, runFilmQa } from "../checkers/film_qa";
import { createPirateShipFilmSpec } from "../engine/adapters/pirate_ship_adapter";
import { BENCHMARK_A_CLASSROOM } from "./benchmark_a_classroom";
import { BENCHMARK_B_DESK_NOTEBOOK } from "./benchmark_b_desk_notebook";
import { BENCHMARK_C_RICE_SACK } from "./benchmark_c_rice_sack";
import { BENCHMARK_D_ACTING } from "./benchmark_d_acting";
import { runBenchmarkEWorkflow } from "./benchmark_e_workflow";
import { DEMO_CLASSROOM_10S } from "../examples/demo_classroom_10s/film";

const films = [
  BENCHMARK_A_CLASSROOM,
  BENCHMARK_B_DESK_NOTEBOOK,
  BENCHMARK_C_RICE_SACK,
  BENCHMARK_D_ACTING,
  DEMO_CLASSROOM_10S,
  createPirateShipFilmSpec(),
];

let allPass = true;
for (const film of films) {
  const r = runFilmQa(film);
  console.log(formatQaReport(r));
  console.log("");
  if (!r.pass) allPass = false;
}

const benchE = runBenchmarkEWorkflow(join(tmpdir(), "rick_style_short_bench_e"));
console.log("=== BENCHMARK E: SHOT LOCKING & SELECTIVE RERENDER WORKFLOW ===");
for (const s of benchE.steps) {
  console.log(`[${s.pass ? "PASS   " : "FAIL   "}] ${s.name}: ${s.details}`);
}
console.log(`BENCHMARK E RESULT: ${benchE.pass ? "PASS" : "FAIL"}`);
if (!benchE.pass) allPass = false;

console.log(`\nALL REGRESSION BENCHMARKS: ${allPass ? "PASS" : "FAIL"}`);
process.exit(allPass ? 0 : 1);
