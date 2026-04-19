# Architecture

## Quick Summary

- The CLI is the main entrypoint.
- Repo analysis feeds both drift checks and generated context docs.
- Routing is summary-first to minimize loaded context.

## Purpose

Describe the runtime pieces and how they connect.

## Components

- CLI commands for setup, init, check, route, sync, and benchmark
- Repository analyzer for package metadata, TypeScript config, workspaces, and imports
- Context router for summary-first file selection
- Drift checker and sync pipeline for scaffold maintenance
