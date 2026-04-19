# OpenClaw Integration

`diminutio` works with OpenClaw as a standalone CLI plus a thin skill layer.

## Why an OpenClaw User Would Want This

OpenClaw is good at acting inside a workspace, but it still needs a strategy for deciding what context to load.

`diminutio` gives it that strategy:

- `route --json` narrows the context to the smallest relevant project-memory files
- `check --json` verifies that those docs still match the repo
- `sync --json` refreshes generated context docs from live repo analysis
- `benchmark --json` shows whether the routed workflow is actually saving prompt size

In practice, that means less blind repo crawling, less stale context, and lower token use when the agent follows the intended flow.

## Install the CLI

```bash
git clone https://github.com/JankyTheDev/diminutio.git
cd diminutio
npm link
```

Published package name:

```bash
npm install -g diminutio-cli
```

## Add the Skill to an OpenClaw Workspace

Copy this repository's `skills/diminutio` folder into one of these OpenClaw skill locations:

- `<workspace>/skills/diminutio`
- `<workspace>/.agents/skills/diminutio`
- `~/.openclaw/skills/diminutio`

OpenClaw loads skills from workspace and managed skill folders and reads `SKILL.md` metadata at session start.

## First-Run Setup

Inside the target repository:

```bash
diminutio setup
diminutio check --json
```

That creates the `.diminutio/` scaffold and verifies it is internally consistent.

## Recommended OpenClaw Flow

When OpenClaw is working on a task:

1. Run `diminutio route --json "<task>"`
2. Use the inline summaries in the JSON result first
3. Read only `AGENTS.md` and the returned files if more detail is needed
4. Run `diminutio check --json` if the context may be stale
5. Run `diminutio sync --json` if the scaffold needs to be refreshed

For task routing:

```bash
diminutio route --json "explain the architecture and component flow"
```

For drift checks:

```bash
diminutio check --json
```

For scaffold refresh:

```bash
diminutio sync --json
```

For prompt-size benchmarks:

```bash
diminutio benchmark --json
```

## Minimum Working Example

If you are a random new user, this is the shortest path to something useful:

```bash
git clone https://github.com/JankyTheDev/diminutio.git
cd diminutio
npm link
cd your-repo
diminutio setup
diminutio route --json "how does this project work?"
```

If the returned file list and summaries look useful, the integration is working.
