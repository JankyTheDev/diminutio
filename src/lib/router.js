import { promises as fs } from "node:fs";
import path from "node:path";

import { extractQuickSummary } from "./context-summary.js";
import { fileExists } from "./fs-utils.js";

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "by", "do", "for", "from", "how", "i", "in", "is", "it",
  "of", "on", "or", "should", "start", "the", "this", "to", "update", "what", "with"
]);
const DEFAULT_LIMIT = 3;
const MIN_SCORE = 3;
const SCORE_WINDOW = 4;

export async function suggestContextFiles(projectRoot, task, limit = DEFAULT_LIMIT) {
  const scaffoldRoot = path.join(projectRoot, ".diminutio");
  if (!(await fileExists(scaffoldRoot))) {
    return { task, matches: [] };
  }

  const relativePaths = await collectMarkdownFiles(scaffoldRoot, projectRoot);
  const taskTokens = tokenize(task);
  const matches = [];

  for (const relativePath of relativePaths) {
    if (relativePath === ".diminutio/ROUTER.md" || relativePath === ".diminutio/AGENTS.md") {
      continue;
    }

    const content = await fs.readFile(path.join(projectRoot, relativePath), "utf8");
    const score = scoreDocument(taskTokens, relativePath, content);
    if (score > 0) {
      matches.push({
        path: relativePath,
        score,
        summary: extractQuickSummary(content),
        reason: buildReason(taskTokens, relativePath)
      });
    }
  }

  matches.sort((left, right) => right.score - left.score || left.path.localeCompare(right.path));
  const bestScore = matches[0]?.score ?? 0;
  const filteredMatches = matches.filter(
    (match) => match.score >= MIN_SCORE && match.score >= bestScore - SCORE_WINDOW
  );

  return {
    task,
    matches: filteredMatches.slice(0, limit)
  };
}

function scoreDocument(taskTokens, relativePath, content) {
  const normalized = `${relativePath}\n${content}`.toLowerCase();
  let score = 0;
  for (const token of taskTokens) {
    if (normalized.includes(token)) {
      score += 2;
    }
  }

  if (relativePath.includes("architecture") && hasAny(taskTokens, ["architecture", "component", "flow", "design"])) {
    score += 5;
  }
  if (relativePath.includes("setup") && hasAny(taskTokens, ["setup", "install", "run", "local", "command"])) {
    score += 5;
  }
  if (relativePath.includes("conventions") && hasAny(taskTokens, ["style", "convention", "guideline", "workflow", "check"])) {
    score += 5;
  }
  if (relativePath.includes("patterns") && hasAny(taskTokens, ["pattern", "workflow", "repeatable", "check"])) {
    score += 4;
  }
  if (relativePath.includes("state") && hasAny(taskTokens, ["current", "status", "working", "next"])) {
    score += 3;
  }

  return score;
}

function tokenize(text) {
  return [...new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9@._/-]+/)
      .filter((token) => token.length > 2 && !STOP_WORDS.has(token))
  )];
}

function hasAny(tokens, candidates) {
  return candidates.some((candidate) => tokens.includes(candidate));
}

function buildReason(taskTokens, relativePath) {
  if (relativePath.includes("architecture") && hasAny(taskTokens, ["architecture", "component", "flow", "design"])) {
    return "Best match for architecture and component-flow questions.";
  }
  if (relativePath.includes("setup") && hasAny(taskTokens, ["setup", "install", "run", "local", "command"])) {
    return "Best match for install, setup, and local run commands.";
  }
  if (relativePath.includes("conventions") && hasAny(taskTokens, ["style", "convention", "guideline", "workflow", "check"])) {
    return "Best match for conventions and workflow guidance.";
  }
  if (relativePath.includes("patterns") && hasAny(taskTokens, ["pattern", "workflow", "repeatable", "check"])) {
    return "Best match for repeatable workflow and pattern guidance.";
  }
  if (relativePath.includes("state")) {
    return "Useful for current project status and next-step context.";
  }
  return "Relevant match based on task keywords.";
}

async function collectMarkdownFiles(rootDir, projectRoot) {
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
