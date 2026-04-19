import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { promises as fs } from "node:fs";

import { runDriftChecks } from "../src/lib/checks.js";
import { runTokenBenchmark } from "../src/lib/benchmark.js";
import { extractQuickSummary, readContextPayload } from "../src/lib/context-summary.js";
import { analyzeRepository } from "../src/lib/repo-analysis.js";
import { suggestContextFiles } from "../src/lib/router.js";
import { writeInitialScaffold } from "../src/lib/scaffold.js";

async function main() {
  await testSetupCreatesEntryFiles();
  await testCheckReportsCleanScaffold();
  await testCheckFlagsMissingLinkedFiles();
  await testCheckFlagsMissingScriptReferences();
  await testAnalyzeRepositoryForTypescriptProject();
  await testAnalyzeRepositoryIgnoresFixtureAndTestImports();
  await testCheckFlagsMissingDependencyReferences();
  await testCheckFlagsMissingTsconfig();
  await testSyncRepairsPatternIndex();
  await testSyncRefreshesGeneratedDocs();
  await testRouterSuggestsArchitectureContext();
  await testContextSummaryExtraction();
  await testBenchmarkProducesSavingsReport();
  await testOpenClawSkillExists();
  console.log("tests passed");
}

async function testSetupCreatesEntryFiles() {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "diminutio-setup-"));
  await writeInitialScaffold(tempRoot);

  const router = await fs.readFile(path.join(tempRoot, ".diminutio", "ROUTER.md"), "utf8");
  const agents = await fs.readFile(path.join(tempRoot, "AGENTS.md"), "utf8");

  assert.match(router, /context\/architecture\.md/);
  assert.match(agents, /diminutio route/);
}

async function testCheckReportsCleanScaffold() {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "diminutio-check-"));
  await writeInitialScaffold(tempRoot);

  const report = await runDriftChecks(tempRoot);

  assert.equal(report.score, 100);
  assert.equal(report.findings.length, 0);
}

async function testCheckFlagsMissingLinkedFiles() {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "diminutio-missing-"));
  await writeInitialScaffold(tempRoot);

  await fs.writeFile(
    path.join(tempRoot, ".diminutio", "context", "architecture.md"),
    "# Architecture\n\nSee [missing](../context/not-real.md)\n",
    "utf8"
  );

  const report = await runDriftChecks(tempRoot);

  assert.equal(report.score, 90);
  assert.equal(report.findings[0].rule, "missing-link-target");
}

async function testCheckFlagsMissingScriptReferences() {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "diminutio-script-"));
  await writeInitialScaffold(tempRoot);
  await fs.writeFile(
    path.join(tempRoot, "package.json"),
    JSON.stringify({ name: "demo", scripts: { test: "node test/run.js" } }, null, 2),
    "utf8"
  );
  await fs.writeFile(
    path.join(tempRoot, ".diminutio", "context", "setup.md"),
    "# Setup\n\nRun `npm run build`\n",
    "utf8"
  );

  const report = await runDriftChecks(tempRoot);

  assert.equal(report.score, 97);
  assert.equal(report.findings[0].rule, "missing-script-reference");
}

async function testAnalyzeRepositoryForTypescriptProject() {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "diminutio-analysis-"));
  await fs.writeFile(
    path.join(tempRoot, "package.json"),
    JSON.stringify(
      {
        name: "demo-app",
        type: "module",
        scripts: { build: "tsc -p tsconfig.json", dev: "node src/index.ts" },
        dependencies: { react: "^19.0.0" },
        devDependencies: { typescript: "^5.8.0" },
        workspaces: ["packages/*"]
      },
      null,
      2
    ),
    "utf8"
  );
  await fs.writeFile(path.join(tempRoot, "tsconfig.json"), JSON.stringify({ compilerOptions: { strict: true } }, null, 2), "utf8");
  await fs.writeFile(path.join(tempRoot, "package-lock.json"), "", "utf8");
  await fs.mkdir(path.join(tempRoot, "src"), { recursive: true });
  await fs.mkdir(path.join(tempRoot, "packages", "core"), { recursive: true });
  await fs.mkdir(path.join(tempRoot, "packages", "web", "src"), { recursive: true });
  await fs.writeFile(path.join(tempRoot, "src", "index.ts"), 'import react from "react";\nimport "./local.js";\n', "utf8");
  await fs.writeFile(path.join(tempRoot, "packages", "core", "package.json"), JSON.stringify({ name: "@demo/core" }, null, 2), "utf8");
  await fs.writeFile(
    path.join(tempRoot, "packages", "web", "package.json"),
    JSON.stringify(
      {
        name: "@demo/web",
        private: true,
        scripts: { dev: "vite" },
        dependencies: { "@demo/core": "workspace:*", react: "^19.0.0" }
      },
      null,
      2
    ),
    "utf8"
  );
  await fs.writeFile(path.join(tempRoot, "packages", "web", "src", "app.tsx"), 'import React from "react";\n', "utf8");

  const analysis = await analyzeRepository(tempRoot);

  assert.equal(analysis.packageName, "demo-app");
  assert.equal(analysis.packageManager, "npm");
  assert.equal(analysis.typescript.hasTsconfig, true);
  assert.equal(analysis.source.typescriptFileCount, 2);
  assert.equal(analysis.source.productionFileCount, 2);
  assert.equal(analysis.imports.externalPackages[0].name, "react");
  assert.equal(analysis.workspaces.packageCount, 2);
  assert.deepEqual(
    analysis.workspaces.packages.map((entry) => entry.path),
    ["packages/core/package.json", "packages/web/package.json"]
  );
  assert.deepEqual(analysis.workspaces.packages[1].dependencies.workspace, ["@demo/core"]);
}

async function testAnalyzeRepositoryIgnoresFixtureAndTestImports() {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "diminutio-noise-"));
  await fs.writeFile(
    path.join(tempRoot, "package.json"),
    JSON.stringify({ name: "noise-demo", dependencies: { react: "^19.0.0" } }, null, 2),
    "utf8"
  );
  await fs.mkdir(path.join(tempRoot, "src"), { recursive: true });
  await fs.mkdir(path.join(tempRoot, "tests", "fixtures"), { recursive: true });
  await fs.writeFile(path.join(tempRoot, "src", "index.ts"), 'import react from "react";\n', "utf8");
  await fs.writeFile(path.join(tempRoot, "tests", "index.test.ts"), 'import { describe } from "vitest";\n', "utf8");
  await fs.writeFile(path.join(tempRoot, "tests", "fixtures", "demo.ts"), 'import express from "express";\n', "utf8");

  const analysis = await analyzeRepository(tempRoot);

  assert.equal(analysis.source.fileCount, 3);
  assert.equal(analysis.source.productionFileCount, 1);
  assert.equal(analysis.source.nonProductionFileCount, 2);
  assert.equal(analysis.imports.analyzedFileCount, 1);
  assert.deepEqual(
    analysis.imports.externalPackages.map((entry) => entry.name),
    ["react"]
  );
}

async function testCheckFlagsMissingDependencyReferences() {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "diminutio-dep-"));
  await writeInitialScaffold(tempRoot);
  await fs.writeFile(
    path.join(tempRoot, "package.json"),
    JSON.stringify({ name: "demo", dependencies: { react: "^19.0.0" } }, null, 2),
    "utf8"
  );
  await fs.writeFile(
    path.join(tempRoot, ".diminutio", "context", "conventions.md"),
    "# Conventions\n\nUse `vite` for local development.\n",
    "utf8"
  );

  const report = await runDriftChecks(tempRoot);
  const finding = report.findings.find((entry) => entry.rule === "missing-dependency-reference");

  assert.ok(finding);
  assert.match(finding.message, /vite/);
}

async function testCheckFlagsMissingTsconfig() {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "diminutio-tsconfig-"));
  await writeInitialScaffold(tempRoot);
  await fs.writeFile(
    path.join(tempRoot, "package.json"),
    JSON.stringify({ name: "demo", devDependencies: { typescript: "^5.8.0" } }, null, 2),
    "utf8"
  );
  await fs.mkdir(path.join(tempRoot, "src"), { recursive: true });
  await fs.writeFile(path.join(tempRoot, "src", "index.ts"), "export const demo = 1;\n", "utf8");

  const report = await runDriftChecks(tempRoot);
  const finding = report.findings.find((entry) => entry.rule === "missing-tsconfig");

  assert.ok(finding);
}

async function testSyncRepairsPatternIndex() {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "diminutio-sync-"));
  await writeInitialScaffold(tempRoot);
  await fs.writeFile(
    path.join(tempRoot, ".diminutio", "patterns", "extra-pattern.md"),
    "# Extra\n",
    "utf8"
  );

  const { applyAutomaticRepairs } = await import("../src/lib/checks.js");
  await applyAutomaticRepairs(tempRoot);
  const repairedIndex = await fs.readFile(
    path.join(tempRoot, ".diminutio", "patterns", "INDEX.md"),
    "utf8"
  );

  assert.match(repairedIndex, /extra-pattern\.md/);
}

async function testSyncRefreshesGeneratedDocs() {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "diminutio-sync-docs-"));
  await writeInitialScaffold(tempRoot);
  await fs.writeFile(
    path.join(tempRoot, "package.json"),
    JSON.stringify(
      {
        name: "demo-sync",
        type: "module",
        scripts: { test: "node test/run.js" }
      },
      null,
      2
    ),
    "utf8"
  );
  await fs.writeFile(
    path.join(tempRoot, ".diminutio", "context", "setup.md"),
    "# Setup\n\nold stale setup text\n",
    "utf8"
  );

  const { applyAutomaticRepairs } = await import("../src/lib/checks.js");
  const repairs = await applyAutomaticRepairs(tempRoot);
  const refreshedSetup = await fs.readFile(path.join(tempRoot, ".diminutio", "context", "setup.md"), "utf8");
  const refreshedConventions = await fs.readFile(path.join(tempRoot, ".diminutio", "context", "conventions.md"), "utf8");
  const refreshedDecisions = await fs.readFile(path.join(tempRoot, ".diminutio", "context", "decisions.md"), "utf8");

  assert.ok(repairs.includes(".diminutio/context/setup.md"));
  assert.ok(repairs.includes(".diminutio/context/conventions.md"));
  assert.ok(repairs.includes(".diminutio/context/decisions.md"));
  assert.match(refreshedSetup, /demo-sync/);
  assert.match(refreshedSetup, /npm test/);
  assert.match(refreshedConventions, /route --json/);
  assert.match(refreshedDecisions, /summary-first/);
}

async function testRouterSuggestsArchitectureContext() {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "diminutio-route-"));
  await writeInitialScaffold(tempRoot);

  const result = await suggestContextFiles(tempRoot, "Explain the architecture and component flow");

  assert.ok(result.matches.length > 0);
  assert.equal(result.matches[0].path, ".diminutio/context/architecture.md");
  assert.match(result.matches[0].summary, /CLI is the entrypoint/);
  assert.match(result.matches[0].reason, /architecture/i);
  assert.ok(!result.matches.some((match) => match.path === ".diminutio/context/state.md"));
}

async function testContextSummaryExtraction() {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "diminutio-summary-"));
  await writeInitialScaffold(tempRoot);
  const filePath = path.join(tempRoot, ".diminutio", "context", "architecture.md");
  const content = await fs.readFile(filePath, "utf8");

  const summary = extractQuickSummary(content);
  const payload = await readContextPayload(filePath, "summary");

  assert.match(summary, /CLI is the entrypoint/);
  assert.equal(payload, summary);
}

async function testBenchmarkProducesSavingsReport() {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "diminutio-benchmark-"));
  await writeInitialScaffold(tempRoot);

  const report = await runTokenBenchmark(tempRoot);

  assert.ok(report.summary.monolithTokens > 0);
  assert.ok(report.summary.averageSavingsPercent > 0);
  assert.equal(report.scenarios.length, 3);
  assert.equal(report.scenarios[0].router.mode, "automatic");
  assert.ok(!report.scenarios[0].files.includes(".diminutio/ROUTER.md"));
  assert.ok(await fs.stat(path.join(tempRoot, "docs", "benchmark.json")));
  assert.ok(await fs.stat(path.join(tempRoot, "docs", "benchmark.md")));
}

async function testOpenClawSkillExists() {
  const skillPath = path.join(process.cwd(), "skills", "diminutio", "SKILL.md");
  const content = await fs.readFile(skillPath, "utf8");

  assert.match(content, /^---/);
  assert.match(content, /name: diminutio/);
  assert.match(content, /diminutio route --json/);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
