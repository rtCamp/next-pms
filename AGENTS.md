# Agent guide — next-pms

next-pms is a Frappe app (projects, timesheets, allocations, reports) with a Vue 3 + frappe-ui frontend; see
[`frontend/AGENTS.md`](frontend/AGENTS.md) for everything about the frontend.

## Layout

| Path | What |
|---|---|
| `next_pms/` | Frappe app (Python): doctypes, whitelisted APIs in `*/api/`, `hooks.py`, `patches.txt` |
| `next_pms/www/next-pms/` | Page that serves the SPA at `/next-pms` and passes boot data |
| `frontend/` | Vue app — start at [`frontend/AGENTS.md`](frontend/AGENTS.md) |
| `tests/` | Playwright e2e and visual tests |
| `.agents/skills/` | Agent skills, pinned in `skills-lock.json`; link them into `.claude/skills/` locally (see below) |

## Backend commands (from the bench root)

- After changing doctypes, hooks or patches: `bench --site <site> migrate`, then restart the bench.
- Custom Fields and Property Setters on other apps' doctypes live in `next_pms/setup/custom_fields.json` and
  `property_setters.json`, each with a `module`; every migrate applies them. Don't use fixtures for them, and
  don't add a patch only to create a field.
- Python is formatted and linted by the pre-commit hooks (ruff); run them before committing.

## Agent skills

`.claude/skills/` links to `.agents/skills/` are not committed, because the Frappe Cloud marketplace audit fails
on symlinks. Create them locally from the repo root:

```bash
for d in .agents/skills/*/; do ln -sfn "../../${d%/}" ".claude/skills/$(basename "$d")"; done
```

## Conventions

- Conventional Commits (`feat(scope): …`, `fix: …`), checked by commitlint.
- Don't change backend APIs as part of frontend work; it needs its own task.
- Don't commit plan files, scratch notes or `CLAUDE.local.md`.
