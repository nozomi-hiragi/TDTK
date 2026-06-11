# AI Agent Guide

This file gives coding AI agents shared context for working in this repository.

## Project Overview

TDTK is the Trace Dependency Tracking Kit.

Current implementation:

- Runtime: Deno
- Entry point: `main.ts`
- Tests: `main_test.ts`
- Local dev task: `deno task dev`

## Useful Commands

- Run tests: `deno test`
- Run the development server: `deno task dev`
- Check formatting: `deno fmt --check`
- Format files: `deno fmt`
- Type-check without running: `deno check main.ts`

## Recommended Working Rules

- Keep changes small and focused on the requested task.
- Prefer Deno standard tooling and APIs before adding dependencies.
- Add or update tests when behavior changes, unless the task is explicitly limited to implementation work.
- Keep public behavior explicit in tests, especially HTTP response status,
  headers, and body shape.
- Preserve existing module boundaries unless there is a clear reason to change
  them.
- Use TypeScript types directly instead of adding unnecessary abstractions.
- Update `README.md` when setup, commands, or user-visible behavior changes, unless the task is explicitly limited to implementation work.
- Only modify files that are directly related to the current task.
- Do not perform unrelated improvements or refactoring alongside the requested work.

## Code Style

- Use `deno fmt` only when formatting changes are necessary.
- Use clear function names and simple control flow.
- Keep handler logic easy to test without starting a server.
- Return structured JSON with `Response.json()` when building API responses.
- Set content types explicitly for non-JSON responses.

## Things To Be Careful About

- Do not introduce Node.js-specific tooling unless the project intentionally
  moves away from Deno.
- Do not add external dependencies for small utilities that Deno or the standard
  library already cover.
- Do not start long-running dev servers unless the task requires runtime
  verification.
- Do not make destructive git or filesystem changes unless the user explicitly
  asks for them.
- Do not rewrite unrelated files or reformat the whole repository as part of a
  narrow change.
- If the repository has uncommitted user changes, work around them and do not
  revert them.

## Before Finishing

For code changes, run the smallest relevant verification:

- Behavior change: `deno test`
- Type-only or entrypoint change: `deno check main.ts`
- Formatting-sensitive change: `deno fmt --check`

If a verification command cannot be run, report that clearly with the reason.
