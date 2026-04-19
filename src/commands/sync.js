import { applyAutomaticRepairs, runDriftChecks } from "../lib/checks.js";
import { writeInitialScaffold } from "../lib/scaffold.js";

export async function runSyncCommand(projectRoot, args = []) {
  const written = await writeInitialScaffold(projectRoot);
  const repairs = await applyAutomaticRepairs(projectRoot);
  const report = await runDriftChecks(projectRoot);
  const result = {
    written,
    repairs,
    score: report.score,
    findings: report.findings
  };

  if (args.includes("--json")) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  console.log(`diminutio: sync complete (${written.length} scaffold writes, ${repairs.length} repairs)`);
  for (const file of written) {
    console.log(`wrote: ${file}`);
  }
  for (const repair of repairs) {
    console.log(`fixed: ${repair}`);
  }
  console.log(`diminutio: score ${report.score}/100`);
}
