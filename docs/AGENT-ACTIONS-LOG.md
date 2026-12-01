# Agent actions log

Append only. One row per action or step. Never edit or delete a row. If a row was wrong, add a new row that corrects it.

| When (UTC) | Agent | Task | Branch | Action | Files | Result | Next |
|---|---|---|---|---|---|---|---|
| 2026-11-29 | Claude | T-000 | chore/project-setup | Created project setup files | AGENTS.md, CLAUDE.md, docs/*, .github/* | Ready for review | T-001 app scaffold |
| 2026-12-01 | Claude | T-001 | chore/app-scaffold | Wrote spec and plan, installed deps, added tsconfig, feature folders and failing tests (not committed, not pushed) | docs/superpowers/specs/2026-12-01-app-scaffold-design.md, docs/superpowers/plans/2026-12-01-app-scaffold-plan.md, package.json, tsconfig.json, tests/*, src/* | Partial; layer-rule test fails (no eslint.config.js) | Finish plan steps 3-8 in Claude Code |
| 2026-12-01 | Claude | T-001 | chore/app-scaffold | Rewrote requirements and tasks docs; pushed work-in-progress scaffold | docs/REQUIREMENTS.md, docs/TASKS.md, docs/PROGRESS.md | WIP; layer-rule test still fails (no eslint.config.js) | Finish plan steps 3-8 in Claude Code |
| 2026-12-01 | Claude | n/a | chore/app-scaffold | Added prototype v71, design canvas (24 artboards, tokens, master css) and the PRD to the repo | prototype/*, design/*, docs/product/RULES-AND-DECISIONS-PRD.md | Done; copies of published artifacts | Merge UI rules and alias spec into docs next |
| 2026-12-01 | Claude | n/a | chore/app-scaffold | Added UI rules (1-47) and alias spec to docs; fixed stale lines in the PRD; added both to AGENTS.md reading list | docs/UI-RULES.md, docs/ITEM-ALIASES.md, docs/product/RULES-AND-DECISIONS-PRD.md, AGENTS.md | Done | T-001 scaffold in Claude Code |
| 2026-12-01 | Claude | n/a | chore/app-scaffold | Recorded Adam's input-pattern picks from the options page | docs/UI-DECISIONS.md, docs/PROGRESS.md | Done | Apply picks to prototype, canvas, UI rules after approval of rule 19 rewording |
| 2026-12-01 | Claude | n/a | chore/app-scaffold | Applied picks to prototype v72 (Review count stepper, unit label, swipe+✕ with Undo; Log a sale segmented size); published to the prototype artifact | prototype/index.html, prototype/README.md, docs/UI-DECISIONS.md | Tested at 390 px; no errors | Item auto-match row, grouped lines, canvas, UI rules |
| 2026-12-01 | Claude | n/a | chore/app-scaffold | Prototype v73: item auto-match row; research fixes (control outline #6B7B88 3:1, faint text #66727D, 44px tap areas) | prototype/index.html, README.md, docs/UI-DECISIONS.md | Tested at 390 px; no errors | Grouped lines, canvas, UI rules 19 and 40 |
| 2026-12-01 | Claude | n/a | chore/app-scaffold | Wrote data and naming rules (DR-01..41) from aliases doc, PRD and the working app | docs/DATA-RULES.md, AGENTS.md, docs/PROGRESS.md | Done; DR-40 proposed | Adam to review proposed rules |
| 2026-12-01 | Claude | n/a | chore/app-scaffold | Wrote the standard UI structure and added it as canvas board 9; copied the v2 canvas into the repo | docs/UI-STRUCTURE.md, design/ui-v2/*, AGENTS.md, docs/PROGRESS.md | Contrast ratios recomputed; focus ring fixed | Apply DATA-RULES to the app; merge UI-RULES into UI-STRUCTURE |
