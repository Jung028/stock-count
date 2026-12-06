# Design canvas

Screen designs for Voice Stock Count (24 artboards: design system, core screens, admin pages, dialogs).

- `canvas/project/canvas.json`: index of artboards and their positions.
- `canvas/project/*.dc.html`: one file per artboard.
- `canvas/project/vsc.css`: the master style used by every artboard.
- `canvas/project/ds/vsc/tokens.json`: design tokens (colours, type, spacing, radius).
- Published copy: https://claude.ai/artifact/SqXo2dFyaA67TVQmMGTP54 (private to the owner). Open it there to see all screens on one canvas; the `.dc.html` files need that viewer to render.

Rule: change the design first, then sync the prototype from it (see `docs/product/RULES-AND-DECISIONS-PRD.md` and the UI rules).

## Proposed direction under review (2026-12-06)

A new agentic capture pipeline (video/photo/voice chunks, a chat-style phone flow) was reviewed against this design and recorded as **proposed, not yet planned** in `docs/ARCHITECTURE.md` and `docs/superpowers/specs/2026-12-06-agentic-pipeline-design.md`. **Q-08 is answered:** the new chat-thread UI *supplements* the per-feature screens (this canvas and `design/ui-v2/`), it does not replace them. The first design pass for it lives in `design/ui-v2/` (boards 10-12: `Capture.dc.html`, `CaptureVoice.dc.html`, `Connectors.dc.html`), not here — this v1 canvas is unchanged and stays the older, non-reference design per `design/ui-v2/README.md`.
