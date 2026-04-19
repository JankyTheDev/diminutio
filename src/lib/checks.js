import { promises as fs } from "node:fs";
import path from "node:path";

import { fileExists } from "./fs-utils.js";
import { loadConfig } from "./config.js";
import { analyzeRepository } from "./repo-analysis.js";
import { writeFileIfChanged } from "./fs-utils.js";

export async function runDriftChecks(projectRoot) {
  const scaffoldRoot = path.join(projectRoot, ".diminutio");
  const findings = [];
  const config = await loadConfig(projectRoot);
  const analysis = await analyzeRepository(projectRoot);
  const declaredDependencies = new Set([
    ...analysis.dependencies.runtime,
    ...analysis.dependencies.development
  ]);

  const scaffoldFiles = await collectMarkdownFiles(scaffoldRoot);
  if (scaffoldFiles.length === 0) {
    findings.push({
      level: "error",
      rule: "missing-scaffold",
      message: "No .diminutio markdown files were found."
    });
    return { score: 90, findings };
  }

  for (const filePath of scaffoldFiles) {
    const content = await fs.readFile(filePath, "utf8");
    const relativeFile = path.relative(projectRoot, filePath).replaceAll("\\", "/");
    const linkMatches = [...content.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)];

    for (const match of linkMatches) {
      const target = match[1];
      if (target.startsWith("http://") || target.startsWith("https://") || target.startsWith("#")) {
        continue;
      }

      const resolved = path.resolve(path.dirname(filePath), target);
      if (!(await fileExists(resolved))) {
        findings.push({
          level: "error",
          rule: "missing-link-target",
          message: `${relativeFile} references missing path ${target}`
        });
      }
    }

    const stat = await fs.stat(filePath);
    const ageInDays = (Date.now() - stat.mtimeMs) / (1000 * 60 * 60 * 24);
    if (ageInDays > config.staleDays) {
      findings.push({
        level: "warning",
        rule: "stale-scaffold",
        message: `${relativeFile} has not been updated in more than ${config.staleDays} days`
      });
    }

    const missingScripts = findMissingScripts(analysis.scripts, content);
    for (const scriptName of missingScripts) {
      findings.push({
        level: "warning",
        rule: "missing-script-reference",
        message: `${relativeFile} references npm script "${scriptName}" that does not exist`
      });
    }

    const missingDependencies = findMissingDependencies(declaredDependencies, content);
    for (const dependencyName of missingDependencies) {
      findings.push({
        level: "warning",
        rule: "missing-dependency-reference",
        message: `${relativeFile} references dependency "${dependencyName}" that is not declared in package.json`
      });
    }
  }

  if (analysis.source.typescriptFileCount > 0 && !analysis.typescript.hasTsconfig) {
    findings.push({
      level: "warning",
      rule: "missing-tsconfig",
      message: "TypeScript source files were found, but tsconfig.json is missing."
    });
  }

  const patternIndexPath = path.join(scaffoldRoot, "patterns", "INDEX.md");
  if (await fileExists(patternIndexPath)) {
    const indexContent = await fs.readFile(patternIndexPath, "utf8");
    const indexedPatterns = new Set(
      [...indexContent.matchAll(/\]\(([^)]+\.md)\)/g)].map((match) => path.basename(match[1]))
    );
    const patternDir = path.join(scaffoldRoot, "patterns");
    const patternFiles = (await fs.readdir(patternDir))
      .filter((name) => name.endsWith(".md") && name !== "INDEX.md");

    for (const patternFile of patternFiles) {
      if (!indexedPatterns.has(patternFile)) {
        findings.push({
          level: "warning",
          rule: "pattern-index-drift",
          message: `patterns/INDEX.md does not list ${patternFile}`
        });
      }
    }

    for (const indexedPattern of indexedPatterns) {
      if (!patternFiles.includes(indexedPattern)) {
        findings.push({
          level: "warning",
          rule: "pattern-index-drift",
          message: `patterns/INDEX.md lists missing pattern ${indexedPattern}`
        });
      }
    }
  }

  return {
    score: calculateScore(findings),
    findings
  };
}

export async function applyAutomaticRepairs(projectRoot) {
  const repairs = [];
  const scaffoldRoot = path.join(projectRoot, ".diminutio");
  const patternDir = path.join(scaffoldRoot, "patterns");
  const patternIndexPath = path.join(patternDir, "INDEX.md");
  const analysis = await analyzeRepository(projectRoot);

  if ((await fileExists(patternDir)) && (await fileExists(patternIndexPath))) {
    const patternFiles = (await fs.readdir(patternDir))
      .filter((name) => name.endsWith(".md") && name !== "INDEX.md")
      .sort();
    const lines = [
      "# Pattern Index",
      ""
    ];

    for (const patternFile of patternFiles) {
      const slug = patternFile.replace(/\.md$/, "");
      lines.push(`- [${slug}](${patternFile}): Workflow note for ${slug}`);
    }

    lines.push("");
    await fs.writeFile(patternIndexPath, lines.join("\n"), "utf8");
    repairs.push(".diminutio/patterns/INDEX.md");
  }

  const generatedDocs = [
    [".diminutio/context/setup.md", renderSetupDoc(analysis)],
    [".diminutio/context/state.md", renderStateDoc(analysis)],
    [".diminutio/context/architecture.md", renderArchitectureDoc(analysis)],
    [".diminutio/context/conventions.md", renderConventionsDoc(analysis)],
    [".diminutio/context/decisions.md", renderDecisionsDoc(analysis)]
  ];

  for (const [relativePath, contents] of generatedDocs) {
    const fullPath = path.join(projectRoot, relativePath);
    const changed = await writeFileIfChanged(fullPath, contents);
    if (changed) {
      repairs.push(relativePath);
    }
  }

  return repairs;
}

function calculateScore(findings) {
  return Math.max(
    0,
    100 -
      findings.reduce((total, finding) => {
        if (finding.level === "error") {
          return total + 10;
        }
        if (finding.level === "warning") {
          return total + 3;
        }
        return total;
      }, 0)
  );
}

async function collectMarkdownFiles(rootDir) {
  try {
    const entries = await fs.readdir(rootDir, { withFileTypes: true });
    const results = [];
    for (const entry of entries) {
      const fullPath = path.join(rootDir, entry.name);
      if (entry.isDirectory()) {
        results.push(...(await collectMarkdownFiles(fullPath)));
      } else if (entry.name.endsWith(".md")) {
        results.push(fullPath);
      }
    }
    return results;
  } catch (error) {
    if (error.code === "ENOENT") {
      return [];
    }
    throw error;
  }
}

function findMissingScripts(scriptsObject, markdownContent) {
  const scripts = new Set(Object.keys(scriptsObject ?? {}));
  const referencedScripts = [...markdownContent.matchAll(/npm run ([a-zA-Z0-9:_-]+)/g)].map((match) => match[1]);
  return referencedScripts.filter((name) => !scripts.has(name));
}

function findMissingDependencies(declaredDependencies, markdownContent) {
  const referencedDependencies = new Set();
  const lines = markdownContent.split(/\r?\n/);

  for (const line of lines) {
    const lowered = line.toLowerCase();
    const isDependencyContext =
      lowered.includes("dependency") ||
      lowered.includes("dependencies") ||
      lowered.includes("package") ||
      lowered.includes("npm install") ||
      lowered.includes("pnpm add") ||
      lowered.includes("yarn add") ||
      lowered.includes("use `");

    if (!isDependencyContext) {
      continue;
    }

    for (const match of line.matchAll(/`([@a-zA-Z0-9._-]+\/?[a-zA-Z0-9._-]*)`/g)) {
      if (isDependencyLike(match[1])) {
        referencedDependencies.add(match[1]);
      }
    }
  }

  return [...referencedDependencies].filter((name) => !declaredDependencies.has(name));
}

function isDependencyLike(value) {
  if (value.startsWith(".") || value.startsWith("/") || value.includes(" ")) {
    return false;
  }
  if (value.endsWith(".md") || value.endsWith(".js") || value.endsWith(".ts") || value.endsWith(".json")) {
    return false;
  }
  return /^(?:@[a-zA-Z0-9._-]+\/)?[a-zA-Z0-9._-]+$/.test(value);
}

function renderSetupDoc(analysis) {
  const runCommand = analysis.packageManager === "pnpm"
    ? "pnpm test"
    : analysis.packageManager === "yarn"
      ? "yarn test"
      : "npm test";
  const packageManagerLine = analysis.packageManager ? `- Package manager: ${analysis.packageManager}.` : "- Package manager: not detected.";

  return `# Setup

## Quick Summary

- Use Node.js 22.16 or newer.
- Run \`${runCommand}\` to verify the repo.
- Use \`diminutio setup\` in a target repository.

## Local Development

1. Install Node.js 22.16 or newer
2. Run \`${runCommand}\`
3. Run \`diminutio setup\` inside a target repository

## Project Notes

${packageManagerLine}
- Package type: ${analysis.packageType ?? "not declared"}.
- Main package name: ${analysis.packageName ?? "not declared"}.
`;
}

function renderStateDoc(analysis) {
  const topImports = analysis.imports.externalPackages.slice(0, 3).map((entry) => entry.name);
  const importLine = topImports.length > 0 ? topImports.join(", ") : "none detected";

  return `# Current State

## Quick Summary

- Repo analysis, routing, sync, and benchmarks work.
- Production source files: ${analysis.source.productionFileCount}.
- Current focus should stay on deeper sync and richer checks.

## Working

- Package manager detection: ${analysis.packageManager ?? "not detected"}
- Scripts discovered: ${Object.keys(analysis.scripts).length}
- Workspace packages: ${analysis.workspaces.packageCount}
- Top external imports: ${importLine}

## Next

- expand sync beyond generated context files
- add richer repo-aware checks
- validate routing quality on external repositories
`;
}

function renderArchitectureDoc(analysis) {
  const components = [
    "CLI commands for setup, init, check, route, sync, and benchmark",
    "Repository analyzer for package metadata, TypeScript config, workspaces, and imports",
    "Context router for summary-first file selection",
    "Drift checker and sync pipeline for scaffold maintenance"
  ];

  if (analysis.workspaces.packageCount > 0) {
    components.push(`Workspace-aware package inspection across ${analysis.workspaces.packageCount} package(s)`);
  }

  return `# Architecture

## Quick Summary

- The CLI is the main entrypoint.
- Repo analysis feeds both drift checks and generated context docs.
- Routing is summary-first to minimize loaded context.

## Purpose

Describe the runtime pieces and how they connect.

## Components

${components.map((entry) => `- ${entry}`).join("\n")}
`;
}

function renderConventionsDoc(analysis) {
  const packageManagerCommand = analysis.packageManager === "pnpm"
    ? "pnpm"
    : analysis.packageManager === "yarn"
      ? "yarn"
      : "npm";
  const sourceStyle = analysis.source.typescriptFileCount > 0
    ? "TypeScript-aware checks should be preserved because the repo contains TypeScript source."
    : "JavaScript-focused checks should stay lightweight because the repo is currently JS-only.";

  return `# Conventions

## Quick Summary

- Prefer deterministic checks over model calls.
- Keep docs modular and explicitly linked.
- Regenerate scaffold docs from repo analysis when they drift.

## Code

- Prefer deterministic checks over model calls for validation
- Keep docs modular and link between them explicitly
- Use summary-first context so agents can read less before acting
- Favor stable machine-readable output for CLI commands such as \`route --json\`, \`check --json\`, and \`sync --json\`

## Operations

- Run \`${packageManagerCommand} test\` after meaningful changes
- Update state and patterns when workflows change
- Let \`diminutio sync\` refresh generated docs before hand-editing around stale content

## Repo-Specific Notes

- ${sourceStyle}
- Workspace package count: ${analysis.workspaces.packageCount}.
- External import analysis should ignore tests and fixtures.
`;
}

function renderDecisionsDoc(analysis) {
  const packageManagerNote = analysis.packageManager
    ? `- Prefer ${analysis.packageManager}-aware setup guidance when regenerating docs`
    : "- Keep setup guidance package-manager neutral when no lockfile is present";

  return `# Decisions

## Quick Summary

- The project is a clean-room implementation.
- The workflow is CLI-first, routing-first, and summary-first.
- Generated context docs should come from deterministic repo analysis.

## Current Decisions

- Keep \`diminutio\` as a standalone CLI with OpenClaw integration through a thin skill layer
- Prefer summary-first context loading to reduce agent prompt size
- Use deterministic repo analysis to refresh setup, state, architecture, conventions, and decisions docs
${packageManagerNote}

## 2026-04-18

- Created the initial clean-room \`diminutio\` scaffold and CLI
`;
}
