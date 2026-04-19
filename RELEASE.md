# Release Process

Use this checklist before publishing a new npm release of `diminutio`.

## Prepare

1. Run `npm test`
2. Run `npm run benchmark`
3. Review generated `.diminutio` docs for obvious regressions
4. Decide the new version number

## Update version and changelog

Run:

```bash
node scripts/release-prepare.mjs <version> "<release note 1>" "<release note 2>"
```

Example:

```bash
node scripts/release-prepare.mjs 0.1.1 "improved sync-generated docs" "added sharper route summaries"
```

This updates:

- `package.json`
- `CHANGELOG.md`

## Verify package contents

```bash
npm pack --dry-run
```

Check that the tarball includes:

- `src/`
- `skills/`
- `docs/openclaw.md`
- `README.md`
- `LICENSE`
- `CHANGELOG.md`

## Publish

```bash
npm publish
```

## After publish

1. Tag the release in git
2. Copy the changelog notes into the GitHub release body
3. Re-run `npm view diminutio version` later to confirm the registry version
