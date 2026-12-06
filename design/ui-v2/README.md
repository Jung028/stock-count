# UI v2 canvas (built from the research only)

Phone screens and a working app, built from `docs/research/` with no old design system. The standard they follow is `docs/UI-STRUCTURE.md`.

- Boards 1 to 7: static screens. Board 8 `App.dc.html`: working app (every button works). Board 9 `Standard.dc.html`: the standard structure.
- Boards 10 to 12 (added 2026-12-06, proposed, not built): `Capture.dc.html` (a chat-thread flow for video/photo/voice capture, with inline draft cards and quick-reply chips), `CaptureVoice.dc.html` (a live voice-call mode with captions), `Connectors.dc.html` (a new More settings page for Gmail/Calendar/Sheets/Supabase). Reached from a new secondary button on `Main.dc.html`, "Capture a shelf scan".
- Published at https://claude.ai/artifact/C3Dc6iRD267ALUcToD4abP (the viewer needs `support.js`, which the canvas type supplies). Boards 10-12 are local only so far; not yet synced to the published copy.
- `design/canvas/` is the older v1 design and is not the reference for v2.

**2026-12-06:** a proposed agentic capture pipeline (video/photo/voice chunks reconciled by an agent, a single conversational phone thread) was reviewed and recorded in `docs/ARCHITECTURE.md` and `docs/superpowers/specs/2026-12-06-agentic-pipeline-design.md` — see that spec's "What's prototype-only" section for the chat-UI details. **Q-08, Q-09 and Q-10 are all answered** (Adam, same day): the chat thread *supplements* boards 1-7 (Q-08), Connectors (board 12) is deferred to later research and stays a design placeholder only, not built (Q-09), and the phone signals "last chunk" with an explicit "Done filming" tap, not a timeout (Q-10, reflected in `Capture.dc.html`'s composer). Boards 10-12 are a first pass; not yet reviewed against the original chat-UI prototype's exact visuals, and not yet wired into `App.dc.html`'s working build.
