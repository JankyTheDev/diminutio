# Decisions

## Quick Summary

- The project is a clean-room implementation.
- The workflow is CLI-first, routing-first, and summary-first.
- Generated context docs should come from deterministic repo analysis.

## Current Decisions

- Keep `diminutio` as a standalone CLI with OpenClaw integration through a thin skill layer
- Prefer summary-first context loading to reduce agent prompt size
- Use deterministic repo analysis to refresh setup, state, architecture, conventions, and decisions docs
- Keep setup guidance package-manager neutral when no lockfile is present

## 2026-04-18

- Created the initial clean-room `diminutio` scaffold and CLI
