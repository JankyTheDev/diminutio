# diminutio

Reduce token usage and make AI coding agents more efficient.

**Current benchmark:** `85.9%` average estimated context reduction on this repo.

`diminutio` is a clean-room CLI for routing agents to the smallest useful project context, keeping that context fresh, and cutting wasted prompt load.

It is built for teams who want OpenClaw and other coding agents to use fewer tokens, trust fresher docs, and make faster decisions from smaller prompts.

Current benchmark on this repo: `85.9%` average estimated context reduction with routed, summary-first loading versus a monolithic context load.

## About

`diminutio` is a local-first developer tool for AI coding workflows.

It helps teams:

- route an agent to the smallest relevant project context
- keep agent-facing docs aligned with the real codebase
- reduce wasted prompt load before an agent starts exploring a repo
- give OpenClaw and similar agents a repeatable low-token workflow

It is inspired by the general problem space of project-memory tools for AI agents, but this implementation is original and intentionally simple:

- create a `.diminutio/` knowledge scaffold
- add a lightweight root `AGENTS.md` entry point
- check scaffold drift against the real repository
- analyze JavaScript and TypeScript repositories for scripts, dependencies, source layout, imports, and TypeScript setup
- ignore test and fixture import noise in the main import summary
- inspect workspace packages in monorepos

## Why Use It

- reduce prompt size by routing an agent to only the most relevant project-memory files
- keep agent-facing docs fresh with deterministic checks and sync
- give OpenClaw or other coding agents a repeatable context-loading workflow instead of a giant generic prompt
- make project memory modular, inspectable, and versionable inside the repo

## Quick Start

Install from GitHub:

```bash
git clone https://github.com/JankyTheDev/diminutio.git
cd diminutio
npm link
```

Published package name:

```bash
npm install -g diminutio-cli
```

Inside a repository:

```bash
diminutio setup
diminutio route --json "explain the architecture"
diminutio check --json
```

Low-token workflow:

1. Run `diminutio route --json "<task>"`
2. Read `AGENTS.md`
3. Read only the returned file summaries
4. Expand to full files only if needed

## Before vs After

Without `diminutio`:

- the agent often reads broad repo docs or crawls the tree
- context loading is ad hoc
- stale agent docs are easy to miss
- prompt size grows fast because the agent keeps loading more files

With `diminutio`:

- the agent asks `route --json` what to load first
- context is narrowed to a small set of purpose-built files
- `check --json` catches broken or stale scaffold docs
- `sync --json` refreshes generated context docs from the live repo

## Demo

Example:

```bash
diminutio route --json "explain the architecture and component flow"
```

Output:

```json
{
  "task": "explain the architecture and component flow",
  "matches": [
    {
      "path": ".diminutio/context/architecture.md",
      "score": 9,
      "summary": "## Quick Summary\n\n- The CLI is the main entrypoint.\n- Repo analysis feeds both drift checks and generated context docs.\n- Routing is summary-first to minimize loaded context.",
      "reason": "Best match for architecture and component-flow questions."
    }
  ]
}
```

That means an agent can often answer the task by loading:

1. `AGENTS.md`
2. the inline summary above
3. the full `architecture.md` only if more detail is needed

## Commands

```bash
diminutio setup
diminutio init
diminutio check
diminutio check --json
diminutio check --fail-under=90
diminutio sync
diminutio route --json "explain the architecture"
diminutio benchmark --json
diminutio route "explain the architecture"
diminutio benchmark
```

## What `setup` creates

```text
.diminutio/
  ROUTER.md
  AGENTS.md
  context/
    architecture.md
    conventions.md
    decisions.md
    setup.md
    state.md
  patterns/
    INDEX.md
AGENTS.md
```

## Current checks

- missing linked markdown targets inside `.diminutio/`
- pattern index drift between `patterns/INDEX.md` and actual pattern files
- scaffold docs referencing missing `npm run ...` scripts
- scaffold docs referencing dependencies not declared in `package.json`
- TypeScript source without a `tsconfig.json`
- stale scaffold files older than 30 days

## Config

Create `.diminutio.json` in the target repo:

```json
{
  "staleDays": 30
}
```

## Sync

`diminutio sync` currently repairs the pattern index and restores missing scaffold files by rerunning setup.

## Benchmark

Run a local benchmark to estimate prompt-size savings from routed context:

```bash
diminutio benchmark
```

This writes:

- `docs/benchmark.json`
- `docs/benchmark.md`

These files are generated locally and can be regenerated at any time with `diminutio benchmark`.

The benchmark currently compares:

- monolithic context loading: `AGENTS.md` plus every markdown file in `.diminutio/`
- routed context loading: `AGENTS.md` and automatically selected task-specific files

By default the benchmark uses `ceil(character_count / 4)`. If `js-tiktoken` is installed locally, it uses `cl100k_base` tokenization instead.

## Routing

Use the local router to suggest which `.diminutio` files an agent should load for a task:

```bash
diminutio route "how does the CLI architecture work?"
diminutio route --json "how does the CLI architecture work?"
```

After routing, the intended low-token workflow is to read `AGENTS.md` plus only the returned files, not `ROUTER.md`.
Each scaffold file is designed to start with a `## Quick Summary` section so the agent can read that first and only expand to the full file when needed.
`route --json` includes inline summaries and reasons so an agent can often decide what to read next without extra file lookups.

## OpenClaw

`diminutio` can be used from OpenClaw through a workspace skill. This repo includes `skills/diminutio/SKILL.md` plus setup notes in `docs/openclaw.md`.

Why an OpenClaw user would install it:

- OpenClaw can use `diminutio route --json` to decide what context to load instead of reading broad repo docs
- `diminutio check --json` surfaces stale or broken project-memory docs before the agent trusts them
- `diminutio sync --json` refreshes key scaffold docs from live repo analysis
- `diminutio benchmark --json` gives a concrete token-savings argument for the workflow

Recommended OpenClaw calls:

```bash
diminutio route --json "explain the architecture and component flow"
diminutio check --json
diminutio sync --json
diminutio benchmark --json
```

If you are evaluating whether this is worth it, start with `docs/openclaw.md`. That file now includes the actual install path and first-run flow.

## Development

```bash
npm test
```

## Project Docs

- `docs/openclaw.md` for OpenClaw setup
- `CONTRIBUTING.md` for contribution workflow
- `SECURITY.md` for vulnerability reporting
- `RELEASE.md` for npm release steps

## Release

```bash
npm run release:prepare -- 0.1.1 "improved sync-generated docs" "added sharper route summaries"
npm pack --dry-run
npm publish
```

The fuller checklist lives in `RELEASE.md`.

## Status

Current MVP includes:

- `setup` to generate the scaffold
- `init` to emit a JS/TS-aware repository snapshot
- `check` to score drift without using an LLM
- repository analysis for `package.json`, lockfiles, `tsconfig.json`, source files, import usage, and per-workspace package metadata
