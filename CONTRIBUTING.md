# Contributing

Thanks for contributing to `diminutio`.

## Development

Requirements:

- Node.js 22.16 or newer

Setup:

```bash
npm test
```

Useful local commands:

```bash
node src/cli.js setup
node src/cli.js route --json "explain the architecture"
node src/cli.js check --json
node src/cli.js sync --json
node src/cli.js benchmark --json
```

## Contribution Guidelines

- keep changes deterministic and inspectable
- avoid adding model-dependent behavior where a rule-based approach is enough
- prefer machine-readable output for new CLI features
- keep scaffold docs concise and summary-first
- add or update tests for behavior changes

## Pull Requests

Before opening a PR:

1. Run `npm test`
2. If the change affects context loading, run `npm run benchmark`
3. Update `README.md`, `CHANGELOG.md`, or `RELEASE.md` when needed

## Scope

Good contributions:

- better routing quality
- better repo-aware checks
- better sync-generated docs
- stronger OpenClaw integration ergonomics
- benchmark accuracy improvements

Please avoid unrelated large refactors in the same PR.
