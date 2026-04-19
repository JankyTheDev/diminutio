# Security Policy

## Supported Versions

Security fixes are currently applied to the latest unreleased source in this repository.

## Reporting a Vulnerability

Please do not open a public GitHub issue for security-sensitive reports.

Instead:

1. send a private report to the maintainer through the repository contact method you publish later
2. include reproduction steps, impact, and affected files if possible
3. allow time for a fix before public disclosure

## Scope

Reports are especially useful for:

- command execution risks
- unsafe file writes
- path traversal in scaffold handling
- prompt injection risks in generated docs or skill instructions
- packaging and publish-chain issues

## Notes

`diminutio` is designed to be deterministic and local-first. Changes that introduce remote execution, network trust, or hidden side effects should be treated as higher risk.
