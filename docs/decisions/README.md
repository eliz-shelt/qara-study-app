# Decision log

Architecture and process decisions for Qara. Each record is one file so agents and humans can find the chosen option without re-debating it.

## Numbering

Use the next free three-digit prefix and a short kebab-case slug:

```text
docs/decisions/001-naming-convention.md
docs/decisions/002-example-topic.md
```

Do not renumber published records. If a decision is superseded, add a new record and link forward from the old one.

## Record format

Every decision file uses these headings in order:

1. **Context** — What conflict, constraint, or question forced a choice?
2. **Options** — Viable alternatives, briefly described. Mark the recommended option when the step or review named one.
3. **Decision** — The option we chose and any narrow clarifications.
4. **Consequences** — What agents and humans must do differently going forward (rules, renames, follow-up work).

Keep records factual and short. Link to `spec.md`, `plan.md`, or `fixes.md` when the decision came from a specific step.
