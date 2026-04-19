import { runDriftChecks } from "../lib/checks.js";

export async function runCheckCommand(projectRoot, args) {
  const report = await runDriftChecks(projectRoot);
  const failUnderArg = args.find((arg) => arg.startsWith("--fail-under="));
  const failUnder = failUnderArg ? Number(failUnderArg.split("=", 2)[1]) : null;

  if (args.includes("--json")) {
    console.log(JSON.stringify(report, null, 2));
    if (Number.isFinite(failUnder) && report.score < failUnder) {
      process.exitCode = 1;
    }
    return;
  }

  console.log(`diminutio: score ${report.score}/100`);
  for (const finding of report.findings) {
    console.log(`${finding.level}: ${finding.rule} - ${finding.message}`);
  }

  if (Number.isFinite(failUnder) && report.score < failUnder) {
    console.error(`diminutio: score ${report.score} is below fail-under threshold ${failUnder}`);
    process.exitCode = 1;
  }
}
