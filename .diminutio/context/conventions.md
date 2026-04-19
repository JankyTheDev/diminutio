# Conventions

## Quick Summary

- Prefer deterministic checks over model calls.
- Keep docs modular and explicitly linked.
- Regenerate scaffold docs from repo analysis when they drift.

## Code

- Prefer deterministic checks over model calls for validation
- Keep docs modular and link between them explicitly
- Use summary-first context so agents can read less before acting
- Favor stable machine-readable output for CLI commands such as `route --json`, `check --json`, and `sync --json`

## Operations

- Run `npm test` after meaningful changes
- Update state and patterns when workflows change
- Let `diminutio sync` refresh generated docs before hand-editing around stale content

## Repo-Specific Notes

- JavaScript-focused checks should stay lightweight because the repo is currently JS-only.
- Workspace package count: 0.
- External import analysis should ignore tests and fixtures.
