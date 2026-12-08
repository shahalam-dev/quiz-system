# Skill: Quiz Schema & Parser Logic

Use this skill whenever working on quiz importing, validation, or question-rendering components.

- `multiple_select`:
  - Requires `prompt`, `options: string[]`, `correctAnswers: string[]`, and optional `explanation`.
  - Stored inside SQLite as serialized JSON in the `payload` column.
- `code_gap`:
  - Requires `codeTemplate` containing `{{gap_1}}`, `{{gap_2}}`, etc.
  - Requires `answers: string[]` mapped strictly to gap indices.
  - Never parse gaps with arbitrary regex; use the canonical placeholder parser in `src/lib/utils/gapParser.ts`.