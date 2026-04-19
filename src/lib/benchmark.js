import { promises as fs } from "node:fs";
import path from "node:path";

import { readContextPayload } from "./context-summary.js";
import { fileExists } from "./fs-utils.js";
import { suggestContextFiles } from "./router.js";

const scenarios = [
  {
    name: "Architecture Question",
    task: "Explain how the CLI and drift checker work.",
    files: [".diminutio/context/architecture.md", ".diminutio/context/state.md"]
  },
  {
    name: "Setup Question",
    task: "How do I run this project locally and what command should I start with?",
    files: [".diminutio/context/setup.md", ".diminutio/context/state.md"]
  },
  {
    name: "Workflow Extension",
    task: "Add a new deterministic check and update the workflow guidance.",
    files: [".diminutio/context/conventions.md", ".diminutio/patterns/INDEX.md", ".diminutio/patterns/add-a-new-check.md"]
  }
];

export async function runTokenBenchmark(projectRoot) {
  const tokenizer = await loadTokenizer();
  const rootAgents = await readTextIfExists(path.join(projectRoot, "AGENTS.md"));
  const monolithParts = await buildMonolith(projectRoot);
  const monolithText = [rootAgents, ...monolithParts.map((part) => part.content)].filter(Boolean).join("\n\n");
  const monolithMetrics = measureText(monolithText, tokenizer);

  const scenarioResults = [];
  for (const scenario of scenarios) {
    const suggested = await suggestContextFiles(projectRoot, scenario.task, 3);
    const routedParts = [];
    routedParts.push({ path: "AGENTS.md", content: rootAgents });

    const routedFiles = suggested.matches.length > 0 ? suggested.matches.map((match) => match.path) : scenario.files;
    for (const relativePath of routedFiles) {
      routedParts.push({
        path: relativePath,
        content: await readContextPayload(path.join(projectRoot, relativePath), "summary")
      });
    }

    const routedText = routedParts.map((part) => part.content).filter(Boolean).join("\n\n");
    const routedMetrics = measureText(routedText, tokenizer);
    const savingsPercent = monolithMetrics.tokens === 0
      ? 0
      : roundPercent(((monolithMetrics.tokens - routedMetrics.tokens) / monolithMetrics.tokens) * 100);

    scenarioResults.push({
      name: scenario.name,
      task: scenario.task,
      router: {
        mode: suggested.matches.length > 0 ? "automatic" : "fallback",
        matches: suggested.matches
      },
      files: routedParts.filter((part) => part.content).map((part) => part.path),
      monolith: monolithMetrics,
      routed: routedMetrics,
      savingsPercent
    });
  }

  const report = {
    methodology: {
      estimator: tokenizer.available
        ? `tokenizer-backed via ${tokenizer.name}`
        : "estimated_tokens = ceil(character_count / 4)",
      monolithIncludes: ["AGENTS.md", "all markdown files under .diminutio/"],
      routedIncludes: ["AGENTS.md", "quick-summary payloads from task-specific files selected by diminutio route"],
      routedSelection: "automatic task routing with fallback scenario defaults; ROUTER.md is skipped after routing"
    },
    scenarios: scenarioResults,
    summary: {
      monolithTokens: monolithMetrics.tokens,
      tokenizer: {
        available: tokenizer.available,
        name: tokenizer.name
      },
      averageSavingsPercent: roundPercent(
        scenarioResults.reduce((total, scenario) => total + scenario.savingsPercent, 0) / scenarioResults.length
      )
    }
  };

  const reportPath = path.join(projectRoot, "docs");
  await fs.mkdir(reportPath, { recursive: true });
  await fs.writeFile(
    path.join(reportPath, "benchmark.json"),
    JSON.stringify(report, null, 2),
    "utf8"
  );
  await fs.writeFile(path.join(reportPath, "benchmark.md"), formatMarkdownReport(report), "utf8");

  return report;
}

async function buildMonolith(projectRoot) {
  const scaffoldRoot = path.join(projectRoot, ".diminutio");
  const relativePaths = await collectMarkdownFiles(scaffoldRoot, projectRoot);
  const parts = [];
  for (const relativePath of relativePaths) {
    parts.push({
      path: relativePath,
      content: await readTextIfExists(path.join(projectRoot, relativePath))
    });
  }
  return parts;
}

async function collectMarkdownFiles(rootDir, projectRoot) {
  if (!(await fileExists(rootDir))) {
    return [];
  }

  const entries = await fs.readdir(rootDir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(rootDir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectMarkdownFiles(fullPath, projectRoot)));
      continue;
    }
    if (entry.name.endsWith(".md")) {
      files.push(path.relative(projectRoot, fullPath).replaceAll("\\", "/"));
    }
  }
  return files.sort();
}

async function readTextIfExists(filePath) {
  try {
    return await fs.readFile(filePath, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") {
      return "";
    }
    throw error;
  }
}

function measureText(text, tokenizer) {
  const characters = text.length;
  const lines = text === "" ? 0 : text.split(/\r?\n/).length;
  const tokens = tokenizer.available ? tokenizer.count(text) : Math.ceil(characters / 4);
  return { characters, lines, tokens };
}

function roundPercent(value) {
  return Math.round(value * 10) / 10;
}

function formatMarkdownReport(report) {
  const lines = [
    "# Benchmark",
    "",
    "This benchmark compares a monolithic context load against routed `.diminutio` context.",
    "",
    `Estimator: \`${report.methodology.estimator}\``,
    "",
    `Monolith baseline: ${report.summary.monolithTokens} estimated tokens`,
    `Average savings across scenarios: ${report.summary.averageSavingsPercent}%`,
    "",
    "## Scenarios",
    ""
  ];

  for (const scenario of report.scenarios) {
    lines.push(`### ${scenario.name}`);
    lines.push("");
    lines.push(`Task: ${scenario.task}`);
    lines.push("");
    lines.push(`- Router mode: ${scenario.router.mode}`);
    lines.push(`- Routed files: ${scenario.files.join(", ")}`);
    lines.push(`- Monolith: ${scenario.monolith.tokens} estimated tokens`);
    lines.push(`- Routed: ${scenario.routed.tokens} estimated tokens`);
    lines.push(`- Savings: ${scenario.savingsPercent}%`);
    lines.push("");
  }

  return lines.join("\n");
}

async function loadTokenizer() {
  try {
    const module = await import("js-tiktoken");
    const encoder = module.getEncoding("cl100k_base");
    return {
      available: true,
      name: "js-tiktoken/cl100k_base",
      count(text) {
        return encoder.encode(text).length;
      }
    };
  } catch {
    return {
      available: false,
      name: "heuristic-char-estimate",
      count(text) {
        return Math.ceil(text.length / 4);
      }
    };
  }
}
