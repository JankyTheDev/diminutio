---
name: diminutio
description: Scaffold project memory, route tasks to the smallest relevant context files, and detect drift in agent docs.
metadata: {"openclaw":{"requires":{"bins":["diminutio"]},"install":[{"id":"npm","kind":"node","package":"diminutio","bins":["diminutio"],"label":"Install diminutio"}]}}
---

# Diminutio

Use `diminutio` when the user wants to work with project memory files, context routing, or drift checks.

Use it for:

- creating the `.diminutio/` scaffold in a repository
- checking whether agent-facing docs drifted from the codebase
- suggesting the smallest relevant context files for a task
- benchmarking routed context against a monolithic context load

Prefer JSON output when another tool or agent step needs to consume the result.

Typical commands:

```bash
diminutio route --json "explain the architecture and component flow"
diminutio check --json
diminutio sync --json
diminutio benchmark --json
```

Suggested workflow:

1. Run `diminutio route --json "<task>"` first.
2. Use the inline `summary` fields first.
3. Read only `AGENTS.md` plus the `## Quick Summary` section from returned files when needed.
4. If the context looks stale, run `diminutio check --json`.
5. Read the full file only if the summary is not enough.
6. If needed, run `diminutio sync --json`.
