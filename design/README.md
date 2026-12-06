# Design canvas

Screen designs for Voice Stock Count (24 artboards: design system, core screens, admin pages, dialogs).

- `canvas/project/canvas.json`: index of artboards and their positions.
- `canvas/project/*.dc.html`: one file per artboard.
- `canvas/project/vsc.css`: the master style used by every artboard.
- `canvas/project/ds/vsc/tokens.json`: design tokens (colours, type, spacing, radius).
- Published copy: https://claude.ai/artifact/SqXo2dFyaA67TVQmMGTP54 (private to the owner). Open it there to see all screens on one canvas; the `.dc.html` files need that viewer to render.

Rule: change the design first, then sync the prototype from it (see `docs/product/RULES-AND-DECISIONS-PRD.md` and the UI rules).

## Proposed direction under review (2026-12-06)

A new agentic capture pipeline (video/photo/voice chunks, a chat-style phone flow) was reviewed against this design and recorded as **proposed, not yet planned** in `docs/ARCHITECTURE.md` and `docs/superpowers/specs/2026-12-06-agentic-pipeline-design.md`. It would add a conversational, single-thread phone UI alongside (or instead of) today's per-feature screens (Stock, Menu, Orders, More) — whether it replaces or supplements this canvas and `design/ui-v2/` is open question Q-08 in `docs/REQUIREMENTS.md`, unanswered. No screens here have been changed for it: redrawing artboards before Q-08 to Q-10 are answered would guess at a decision that is Adam's to make.
