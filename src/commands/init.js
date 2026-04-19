import { buildProjectSnapshot, writeInitialScaffold } from "../lib/scaffold.js";

export async function runInitCommand(projectRoot) {
  await writeInitialScaffold(projectRoot);
  const snapshot = await buildProjectSnapshot(projectRoot);
  console.log(JSON.stringify(snapshot, null, 2));
}
