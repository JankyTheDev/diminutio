#!/usr/bin/env node

import { runCheckCommand } from "./commands/check.js";
import { runInitCommand } from "./commands/init.js";
import { runRouteCommand } from "./commands/route.js";
import { runSetupCommand } from "./commands/setup.js";
import { runSyncCommand } from "./commands/sync.js";
import { runBenchmarkCommand } from "./commands/benchmark.js";

const [, , command = "help", ...args] = process.argv;

async function main() {
  switch (command) {
    case "setup":
      await runSetupCommand(process.cwd());
      return;
    case "init":
      await runInitCommand(process.cwd());
      return;
    case "check":
      await runCheckCommand(process.cwd(), args);
      return;
    case "sync":
      await runSyncCommand(process.cwd(), args);
      return;
    case "route":
      await runRouteCommand(process.cwd(), args);
      return;
    case "benchmark":
      await runBenchmarkCommand(process.cwd(), args);
      return;
    case "help":
    case "--help":
    case "-h":
    default:
      printHelp();
      process.exitCode = command === "help" || command === "--help" || command === "-h" ? 0 : 1;
  }
}

function printHelp() {
  console.log(`diminutio

Usage:
  diminutio setup
  diminutio init
  diminutio check [--json] [--fail-under=90]
  diminutio sync [--json]
  diminutio route [--json] <task...>
  diminutio benchmark [--json]
`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
