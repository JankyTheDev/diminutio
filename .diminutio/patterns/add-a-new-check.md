# Add A New Check

## Quick Summary

- Add the rule in `src/lib/checks.js`.
- Return a stable rule id.
- Cover both pass and fail cases in tests.

## Goal

Add a new deterministic validation rule without coupling it to the CLI.

## Steps

1. Implement the rule in `src/lib/checks.js`
2. Return findings with a stable `rule` identifier
3. Add tests that cover both pass and fail cases
4. Update this pattern index if the workflow changes
