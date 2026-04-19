import { runTokenBenchmark } from "../lib/benchmark.js";

export async function runBenchmarkCommand(projectRoot, args) {
  const report = await runTokenBenchmark(projectRoot);
  if (args.includes("--json")) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }
  const tokenLabel = report.summary.tokenizer.available
    ? `${report.summary.tokenizer.name} token savings`
    : "estimated token savings";
  console.log(`diminutio benchmark: average ${tokenLabel} ${report.summary.averageSavingsPercent}%`);
  for (const scenario of report.scenarios) {
    console.log(
      `- ${scenario.name}: monolith ${scenario.monolith.tokens} -> routed ${scenario.routed.tokens} (${scenario.savingsPercent}% saved)`
    );
  }
}
