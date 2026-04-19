import path from "node:path";

import { analyzeRepository } from "./repo-analysis.js";
import { writeFileIfChanged } from "./fs-utils.js";

const scaffoldFiles = {
  ".diminutio.json": `{
  "staleDays": 30
}
`,
  "AGENTS.md": `# Agent Entry

Use \`diminutio route\` first, then read only the suggested files.
`,
  ".diminutio/AGENTS.md": `# Diminutio Anchor

This repository uses the \`.diminutio/\` scaffold for project memory.

- Route before loading context
- Load only the files needed for the current task
- Update \`context/state.md\` and relevant pattern files after meaningful work
`,
  ".diminutio/ROUTER.md": `# Router

Use this file to decide which project-memory file to read next.

- General project status: [context/state.md](context/state.md)
- Architecture questions: [context/architecture.md](context/architecture.md)
- Conventions and style: [context/conventions.md](context/conventions.md)
- Local setup and run steps: [context/setup.md](context/setup.md)
- Decision history: [context/decisions.md](context/decisions.md)
- Repeatable workflows: [patterns/INDEX.md](patterns/INDEX.md)
`,
  ".diminutio/context/architecture.md": `# Architecture

## Quick Summary

- The CLI is the entrypoint.
- The scaffold writer creates and refreshes project-memory files.
- The drift checker validates those files against the repo.

## Purpose

Describe the major runtime pieces and how they connect.

## Components

- CLI entrypoint
- Scaffold writer
- Drift checker
`,
  ".diminutio/context/conventions.md": `# Conventions

## Quick Summary

- Prefer deterministic checks over model calls.
- Keep docs modular and explicitly linked.
- Update state and patterns when workflows change.

## Code

- Prefer deterministic checks over model calls for validation
- Keep docs modular and link between them explicitly

## Operations

- Update state after shipping a meaningful change
- Add a pattern when a task becomes repeatable
`,
  ".diminutio/context/decisions.md": `# Decisions

## Quick Summary

- The project is a clean-room implementation.
- The workflow is CLI-first and routing-first.

## 2026-04-18

- Created the initial clean-room \`diminutio\` scaffold and CLI
`,
  ".diminutio/context/setup.md": `# Setup

## Quick Summary

- Use Node.js 20 or newer.
- Run \`npm test\` to verify the repo.
- Run \`node src/cli.js setup\` in a target repository.

## Local Development

1. Install Node.js 20 or newer
2. Run \`npm test\`
3. Run \`node src/cli.js setup\` inside a target repository
`,
  ".diminutio/context/state.md": `# Current State

## Quick Summary

- Scaffold generation, repo analysis, routing, sync, and benchmarks work.
- The current focus is reducing loaded context size.
- Next work should improve check depth and sync quality.

## Working

- Initial scaffold generation
- JSON project snapshot generation
- Deterministic drift checks for links, pattern index drift, and stale scaffold files
- Automatic repair for pattern index drift
- Configurable stale file threshold via \`.diminutio.json\`

## Next

- richer repository scanning
- more check rules
- smarter sync flow for broken references
`,
  ".diminutio/patterns/INDEX.md": `# Pattern Index

## Quick Summary

- Start here for repeatable workflows.
- Load the linked pattern file that matches the task.

- [add-a-new-check](add-a-new-check.md): Steps for extending deterministic drift detection
`,
  ".diminutio/patterns/add-a-new-check.md": `# Add A New Check

## Quick Summary

- Add the rule in \`src/lib/checks.js\`.
- Return a stable rule id.
- Cover both pass and fail cases in tests.

## Goal

Add a new deterministic validation rule without coupling it to the CLI.

## Steps

1. Implement the rule in \`src/lib/checks.js\`
2. Return findings with a stable \`rule\` identifier
3. Add tests that cover both pass and fail cases
4. Update this pattern index if the workflow changes
`
};

export async function writeInitialScaffold(projectRoot) {
  const written = [];
  for (const [relativePath, contents] of Object.entries(scaffoldFiles)) {
    const fullPath = path.join(projectRoot, relativePath);
    const changed = await writeFileIfChanged(fullPath, contents);
    if (changed) {
      written.push(relativePath);
    }
  }
  return written;
}

export async function buildProjectSnapshot(projectRoot) {
  return analyzeRepository(projectRoot);
}
