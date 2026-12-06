# Architecture

## Picture
Browser (screens, StoreProvider, Web Speech) -> Server function (text to lines, Anthropic with regex fallback) and Supabase PostgreSQL 16 (ledger, drafts, menu).
Only the server talks to the AI service. The full diagram is in the System Analysis doc.

## Layers
| Layer | Holds | May import |
|---|---|---|
| domain | Types, unit maths, `lineProblems()`, stock rules | nothing |
| application | Use cases: record count, confirm draft, log sale, build order | domain, ports |
| infrastructure | Supabase repos, Anthropic parser, regex parser, speech adapter | domain, application ports |
| ui | Routes, screens, `StoreProvider` | application, domain types |

## Folder layout
```
src/
  features/
    count/        stock/        menu/        orders/        reports/
      domain/ application/ infrastructure/ ui/
  shared/         # only code used by two or more features
  routes/         # TanStack Start routes, thin
tests/
  unit/           # mirrors src
  integration/    # one per feature, through the use case
supabase/migrations/
```

## Data rules
- Stock on hand is the view `stock_on_hand`, a sum over `movements`. Never stored, never edited.
- `movements` is add-only. A fix is a new row.
- Units added = quantity x carton size x pack size.
- Invoice lines dated before the latest count are skipped.
- One validation function, `lineProblems()`, decides if a draft line can be confirmed.
- Flow: Voice or invoice -> parse and match -> Draft -> Review -> Confirm -> ledger -> stock levels -> Orders.
- Confirm is retry-safe, not lock-based: the draft id is the idempotency key. A retry with the same draft id returns the first result instead of writing again; the save and the idempotency record go in one transaction, so a crash mid-save leaves nothing partial for the retry to duplicate. A unique `(draft_id, line_number)` constraint on `movements` is a second guard against the same line landing twice. Confirm disables itself the instant it is tapped, not only while a request seems to be in flight. If stock changed since a draft was opened, confirming it warns with the new on-hand figure first instead of silently applying stale numbers — no item locking, since one phone edits one draft at a time. Duplicate-file checks for uploaded invoices and catering POs are separate and unchanged.

## Agentic capture pipeline (proposed, 2026-12-06)
A second way in, alongside typed/spoken counts and invoice photos: a phone sends a **video** (shelf scan, or a packing walkthrough) cut into **chunks**, each processed independently through a queue, then merged. Full transcription of the design, its data stores, its six line types, its blocking-flag rules and its six worked example workflows is in `docs/superpowers/specs/2026-12-06-agentic-pipeline-design.md` (source: Adam's "Voice Stock Count" Excalidraw board and a chat-UI prototype). Summary of the shape:
- **Phone**: local draft copy, offline queue, resume prompt. Chunks carry a chunk id as an idempotency key. The person taps an explicit "Done filming" control to mark the last chunk (Q-10, answered 2026-12-06); a server-side timeout is a fallback only, for a phone that lost connection before they could tap it.
- **Queue** (Postgres, pg-boss), 3 worker lanes, one lane per chunk.
- **Stage 1 Scan lane** (plain code): speech reader + visual reader run per chunk -> match item -> size lookup (web, proposal only) -> save a draft line keyed by chunk id + line number.
- **Stage 2 Reconcile** (an AI **agent**, not plain code): on the last chunk, merges duplicate lines across chunks and raises questions for anything unclear.
- **Stage 3** parallel readers for invoice photos, menu photos and packing-walkthrough video, one AI call each.
- **Stage 4 Facts staging**: everything read or heard is saved as a plain fact first, then sorted into exactly one of three drafts — a count line, a relationship line (dish/items/rule/channel, for menu and packing rules), or a needs-list entry.
- **Stage 5 Gaps/research/ask**: a research agent tries invoices, then the web (proposal + source only, never acted on alone), then a ranked, batched (max 3 at a time) question to the manager.
- **Stage 6 Phone**: the manager fixes lines, answers questions, checks video estimates.
- **Stage 7 Confirm**: unchanged in spirit from T-016 — one transaction, a retry key, lock the draft, write only `count`-type lines, write the ledger, the only step that writes stock — generalised to six line types (`count` · `relationship` · `rule_upgrade` · `pack_size` · `invoice_line` · `need`) and a named blocking/non-blocking flag split (blocking: `type_unclear`, `close_match`, `estimate_unchecked`, `dish_unresolved`, `threshold_unconfirmed`; not blocking: `pack_missing`, `unit_missing`, `photo_unclear`).

This sits inside the existing layered folders, not beside them: the "agent" boxes (Reconcile, Research) are new `application`/`infrastructure` pieces that call an AI port the same way `aiTextParser` already does, with a plain-code fallback/escalation path (research falls through invoice -> web -> human, not AI -> failure); the "plain code" boxes (match item, save draft line, confirm) generalise code that already exists (T-013's `matchLines`, T-014's `DraftRepository`, T-016's `confirmDraft`). Nothing here is planned or branched yet — see T-060 to T-069 in `docs/TASKS.md`. Q-08 to Q-10 in `docs/REQUIREMENTS.md` are all now answered; each task still needs its own design spec and plan before branching. A chat-prototype UI (one conversational thread in place of per-feature screens) was shared alongside this diagram but is **not** part of the architecture board itself; Q-08 — whether it replaces or sits beside the planned screens (T-017) — is answered: it sits beside them, as a new "Capture" flow (T-068). A first design-level pass at that flow is in `design/ui-v2/Capture.dc.html` and `CaptureVoice.dc.html` (`Connectors.dc.html` stays a placeholder — Q-09 answered: that connectivity is deferred to Phase 5, not built now). The "last chunk" signal to Reconcile (Q-10) is an explicit "Done filming" action from the phone, not a timeout.

## Decisions
Record each big decision as a short note here: date, choice, why.
- 2026-11-29: Layered feature folders with inward-only dependencies. Reason: parser, database and speech can change without touching business rules.
- 2026-12-03: Confirm's safety story is retry-safety by idempotency key, not locking. One phone edits one draft, which drops the item-lock and two-people-at-once case a multi-device design would need; what is left is the phone's own network being unreliable (a lost reply, a lost request, the server stopping mid-save, or going offline and queuing) — covered by replaying the same draft id safely rather than by restricting who can touch a draft.
- 2026-12-06: Reviewed Adam's "Voice Stock Count" architecture diagram and a chat-UI prototype; recorded as a proposed agentic capture pipeline (above) that extends, not replaces, the existing draft/review/confirm backbone. Not yet planned into branchable work — three open questions (Q-08 to Q-10) need Adam's answer first, since they change several tasks' scope (notably whether this replaces T-017's screen rebuild).
- 2026-12-06: Adam answered Q-08: the chat-thread UI supplements the existing per-feature screens rather than replacing them. T-017 proceeds unaffected; the chat thread becomes a new "Capture" entry point (T-068), reached from a new secondary button on Home. A first design-level pass (not yet a real spec) was added to `design/ui-v2/` to make the shape concrete before T-068 is planned. Q-09 and Q-10 remain open.
- 2026-12-06: Adam answered Q-09 and Q-10, closing all three open questions from this review. Q-09: Gmail/Calendar/Sheets connectivity is deferred to Phase 5 as a research item (T-050), not built as part of T-068 — `design/ui-v2/Connectors.dc.html` stays a design placeholder. Q-10: the "last chunk" signal to Reconcile is an explicit "Done filming" action the person taps on the phone, not a timeout; a timeout stays only as a connection-loss fallback. Nothing is planned into branchable work yet — T-060 to T-069 each still need their own design spec and plan first.
