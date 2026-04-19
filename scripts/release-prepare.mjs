import { promises as fs } from "node:fs";
import path from "node:path";

const [, , version, ...notes] = process.argv;

if (!version) {
  console.error("Usage: node scripts/release-prepare.mjs <version> \"<note 1>\" \"<note 2>\"");
  process.exit(1);
}

if (!/^\d+\.\d+\.\d+$/.test(version)) {
  console.error(`Invalid version "${version}". Expected semver like 0.1.1`);
  process.exit(1);
}

const root = process.cwd();
const packageJsonPath = path.join(root, "package.json");
const changelogPath = path.join(root, "CHANGELOG.md");

const packageJson = JSON.parse(await fs.readFile(packageJsonPath, "utf8"));
packageJson.version = version;
await fs.writeFile(packageJsonPath, `${JSON.stringify(packageJson, null, 2)}\n`, "utf8");

const changelog = await fs.readFile(changelogPath, "utf8");
const today = "2026-04-18";
const noteLines = notes.length > 0
  ? notes.map((note) => `- ${note}`)
  : ["- describe the release changes here"];
const nextEntry = `## ${version} - ${today}\n\n${noteLines.join("\n")}\n\n`;

const updated = changelog.replace(
  "# Changelog\n\nAll notable changes to `diminutio` will be documented in this file.\n\n",
  `# Changelog\n\nAll notable changes to \`diminutio\` will be documented in this file.\n\n${nextEntry}`
);

await fs.writeFile(changelogPath, updated, "utf8");

console.log(`Prepared release ${version}`);
console.log(`Updated ${path.basename(packageJsonPath)} and ${path.basename(changelogPath)}`);
