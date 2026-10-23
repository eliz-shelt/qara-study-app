# 001 — Naming convention

## Context

Elizabeth's Cursor user rule listed PascalCase for functions. The repo already uses camelCase for functions (`isTeen`, `readRequiredParam`, `sessionGateRedirect`), and `code-quality.mdc` examples match that style. Agents received conflicting guidance (fixes.md step 3, Oct 22, 2026).

## Options

1. **Recommended:** camelCase for functions and variables; PascalCase for React components, classes, types, and interfaces; `UPPER_CASE` for module-level constants and environment variables; kebab-case for files and directories.
2. PascalCase for every function (align with the user rule as written). Rename existing functions and update tests.

## Decision

Option 1. The codebase and TypeScript/React norms stay the source of truth for functions and variables.

| Kind                       | Convention | Example                                       |
| -------------------------- | ---------- | --------------------------------------------- |
| Function, method, variable | camelCase  | `isTeen`, `sessionGateRedirect`               |
| React component, class     | PascalCase | `Button`, `SessionGate`                       |
| Type, interface            | PascalCase | `SessionGateState`                            |
| Module constant, env var   | UPPER_CASE | `MAX_VERSE_COUNT`, `EXPO_PUBLIC_SUPABASE_URL` |
| File, directory            | kebab-case | `session-gate.ts`, `use-auth-session.ts`      |

Elizabeth updates her Cursor user rule to match; agents cannot edit user rules.

## Consequences

- `.cursor/rules/code-quality.mdc` includes a **Naming** section that states this table in prose with examples.
- New code and renames follow option 1. Do not introduce PascalCase function names to satisfy an outdated user rule.
- Step 4 lint rules (`@typescript-eslint/naming-convention`, `check-file/*`) will enforce this decision where configured.
