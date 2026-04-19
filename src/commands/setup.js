import { writeInitialScaffold } from "../lib/scaffold.js";

export async function runSetupCommand(projectRoot) {
  const created = await writeInitialScaffold(projectRoot);
  console.log(`diminutio: scaffold ready (${created.length} files written)`);
}
