import { suggestContextFiles } from "../lib/router.js";

export async function runRouteCommand(projectRoot, args) {
  const jsonMode = args.includes("--json");
  const taskArgs = args.filter((arg) => arg !== "--json");
  const task = taskArgs.join(" ").trim();
  if (!task) {
    throw new Error("route requires a task description. Example: diminutio route explain the architecture");
  }

  const result = await suggestContextFiles(projectRoot, task);
  if (jsonMode) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }
  console.log(`diminutio route: ${result.task}`);
  for (const match of result.matches) {
    console.log(`- ${match.path} (${match.score})`);
    if (match.reason) {
      console.log(`  reason: ${match.reason}`);
    }
    if (match.summary) {
      console.log(`  summary: ${match.summary.replace(/\r?\n/g, " | ")}`);
    }
  }
}
