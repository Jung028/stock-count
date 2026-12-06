# Design: Agentic capture pipeline (voice/video/photo -> staged facts -> confirm)

Date: 2026-12-06
Source: two artifacts Adam shared in chat —
1. An Excalidraw board, "Voice Stock Count: architecture and workflows" (a full system diagram: top-level gates/queue, a 7-stage agentic pipeline, a data-store map, a legend, and 6 worked-through example workflows).
2. A Claude artifact, "Stock Count Chat Prototype" (a throwaway HTML prototype of a conversational phone UI: one chat thread, a + button to attach a shelf video / invoice photo / menu photo, a mic button and a live voice-call mode, plus Stock/Menu/Orders/More tabs and a Connectors page for Gmail/Calendar/Sheets/Supabase).

This doc transcribes both faithfully, says how they relate to what is already built (T-010 to T-016), and lists what still needs Adam's decision before any of it is planned into branchable tasks. **No code changes in this doc or its commit** — this is step 1 of AGENTS.md's loop (design before plan, plan before branch).

## Goal
Capture Adam's new design/architecture direction in the project's records (ARCHITECTURE.md, REQUIREMENTS.md, TASKS.md, CONTRACTS.md) so the next planning round starts from it, without inventing details the two source artifacts didn't actually specify.

## What changes, in plain words
1. Today, counting means: open a screen, speak or type a count, review a flat list, confirm. The new design adds a second way in — point a phone at the shelf, record a video while talking, and send it. The same applies to learning the menu and packing rules: film yourself packing an order while describing it.
2. Because a video can be long, it is cut into pieces ("chunks") on the phone and sent one at a time to a queue, so nothing is lost if the connection drops — each chunk resumes or retries on its own.
3. Reading a chunk is split into two independent readers running at once: one listens to the speech, one looks at the pictures. Each turns its chunk into plain structured facts (not stock changes yet).
4. Once every chunk from one video is back, a coordinating step ("Reconcile") merges them: the same tin seen in two chunks becomes one line, not two; anything left unclear becomes a question instead of a guess.
5. Three more input types join the same pipeline: an invoice photo, a menu photo, and plain speech ("the big tub is for more than two extras"). Each has its own reader, but all of them land in the same place next.
6. Everything read or heard is saved first as a plain "fact," before the system decides what it means. A fact sorts into exactly one of three drafts: a stock count line, a relationship line (which rule or recipe links to which dish/item), or a "needs list" entry (something still unknown). This staging step is new — today a count line is matched and saved in one pass.
7. For anything left on the needs list, a research step tries, in order: look in existing invoices, then look it up on the web (kept as an unconfirmed proposal with its source, never acted on alone), then, if still unknown, ask the manager — batched, ranked by how much it blocks, at most 3 questions at a time.
8. The manager reviews on the phone: fixes any line, answers up to 3 questions, checks anything the system only estimated from video. Nothing is finished on the system's own authority.
9. Confirm is unchanged in spirit from T-016 (one transaction, a retry key, lock the draft, write every ready line, write the ledger) but is now generalised to six kinds of line, only one of which ("count") is allowed to touch stock. A short list of "blocking" problems stop Confirm outright (the item's kind is unclear, an item looks like a near-duplicate of an existing one, an estimate from video hasn't been checked, a dish can't be matched, a "how many counts as a lot" threshold hasn't been confirmed); other gaps (no pack size yet, no unit yet, a blurry photo) don't block — they just show as a flag the manager can see and move past.
10. The chat prototype shows one possible shape for "the manager reviews on the phone": a single conversational thread (not separate screens per feature) where the system asks at most one batch of questions at a time, the manager answers by chip/type/voice, and a draft list sits inline in the chat with an inline edit sheet per line. It also prototypes a live voice-call mode and a Connectors settings page (Gmail, Calendar, Sheets, Supabase) that isn't in the architecture diagram at all — flagged below as prototype-only, not yet in the architecture.

## Full transcription of the architecture diagram

### Top level
- **Phone**: local draft copy · offline queue · resume prompt
- **API gates**: login (JWT) · roles + audit log | idempotency (chunk id + retry key) | PII redaction · budget guard
- **Queue** (Postgres, pg-boss): 3 worker lanes, one lane per chunk

### Agentic workflow — 7 stages
- **Stage 1 · Scan lane, one per chunk (workflow)**
  - Speech reader: speech to JSON
  - Visual reader (cache first): photos to JSON
  - both run at the same time
  - Match item, check lines (plain code): matched · proposed · unmatched · new
  - Size lookup (online, only if size is unclear): web result = proposal, source kept
  - Save draft line (plain code): key = chunk id + line number
- **Stage 2 · Reconcile (AGENT)** — the coordinator: on the last chunk, merge, find gaps, make questions; same tin in 2 chunks merges by item + shelf spot
- **Stage 3 · Read other inputs (workflow, one AI call each)** — unknowns + rules talk:
  - Invoice upload (photo or PDF) -> Invoice reader: classify each line stock | expense | unsure
  - Menu image or PDF -> Menu reader: dishes, add-ons, ingredients
  - Packing video -> Walkthrough reader: watches the packing, orders it, finds gaps
- **Stage 4 · Stage as facts, then sort into 3 drafts (workflow)**
  - Facts staging (raw JSON): everything heard or read is saved as a fact first; links can be empty and are matched later
  - -> Count draft lines (kept in Draft lines)
  - -> Relationship draft: dish, items, rule, channel
  - -> Needs list: what is still unknown
- **Stage 5 · Gaps, research, ask**
  - Menu gap checker (code): dishes with no packing rule
  - Research job (AGENT): invoice, then web, then ask; max 3 steps
  - Question inbox (code): rank by impact, batch, cap at 3; answers saved as memory
- **Stage 6 · Phone** — Manager: fixes lines, answers questions, checks estimates, removes wrong lines. Phone shows drafts + questions: flags, estimates to check, 3 questions at a time
- **Stage 7 · Confirm (one transaction)** — Review and confirm -> Confirm (plain code, one transaction): lock draft · insert all ready count lines · mark confirmed · write confirmation · commit — **the only step that writes stock**

### Data stores (Postgres)
Photo storage · Cache · Items + aliases · Draft lines · Past decisions · Invoice lines · Menu + dishes · Rules + pack sizes · Facts · Relationship drafts · Needs list · Questions · Ledger · Confirmations

### Platform notes (margin boxes)
- **Observability**: logs, traces, errors
- **Cost tracker**: tokens, frames, minutes, daily cap
- **Web lookup**: untrusted text, source kept, result = proposal; used by Size lookup + Research
- **Evaluation suite**: real shelf videos, tested before every change
- **Processes (md in Git)**: e.g. `notify_supplier v3` — check delivery dates, late = escalate to human, **never notify a supplier without human consent**

### Legend / definitions column
- **DRAFT LINE** (one row in `draft_lines`): `draft_id` · `line_no` · `type` · `status` · `heard`/source `{chunk_id, from_ms, to_ms}` · `flags` · `waits_on` · `resolves` · `proposed` (what the AI said) · `confirmed_as` (what you fixed)
- **Six line types**: `count` · `relationship` · `rule_upgrade` · `pack_size` · `invoice_line` · `need` — **only a `count` line can write stock**
- **Blocking flags** (stop Confirm): `type_unclear` · `close_match` · `estimate_unchecked` · `dish_unresolved` · `threshold_unconfirmed`. **Not blocking**: `pack_missing` · `unit_missing` · `photo_unclear`
- **Key rules**: agents only write proposals; only Confirm writes the ledger · DR-10: never auto-link a close match · US-20: nothing changes until Confirm · unique `(draft_id, line_no)` on `movements`: a repeat adds nothing
- **How it runs**: Postgres queue, 3 worker lanes, one lane per chunk · same photo = saved answer (cache) · budget guard + cost tracker cap daily spend · phone keeps a local draft + offline queue · counts from video are estimates and must be checked
- **How to read the diagram**: thick purple border = AGENT, purple = one AI call · green = plain code · teal oval = data store · blue = phone or input · yellow = gate or flag · orange = manager · red dashed = web · solid line = writes · grey dashed line = reads

### The 6 worked-through core workflows
1. **Count by scanning**: scan shelf (video+voice) -> phone cuts chunks, keeps local draft -> API gates (login, role, retry key, budget) -> queue -> speech+visual readers to JSON facts -> Reconcile agent -> match item + pack size (code) -> save count lines to `draft_lines` -> phone shows lines + flags -> blocking flag? manager fixes or removes -> Confirm (one transaction) -> ledger (`movements`)
2. **Teach rules by talking**: manager says a rule -> speech reader to JSON -> facts -> sort into relationship/upgrade/pack-size -> match dish (code), close match is flagged -> flag "more than N extras?" -> save rule lines (draft) -> phone shows rule lines -> manager fixes flags -> confirm rules, apart from counts -> rules + pack sizes. Unresolved rules stay as draft.
3. **Fill in unknowns**: needs list -> question inbox (rank, batch, cap at 3) -> research job agent, max 3 steps: (1) look in invoices, (2) web lookup (untrusted text), (3) ask the manager -> inbox shows question, 3 at a time -> manager answers -> past-decisions memory -> need closes, waiting lines unblock. Steps 1-2 found it: propose with source. **Web results never act alone.**
4. **Read an invoice**: photo of invoice -> same photo seen? return saved answer (cache) -> PII redaction + budget guard -> invoice reader: rows to JSON -> classify stock/expense/unsure -> match item (code) -> save invoice lines -> pack size found? close the need -> phone shows lines -> manager confirms -> invoice lines + pack sizes. **An invoice never writes stock.**
5. **Read the menu, find gaps**: upload menu photo/PDF -> menu reader: dishes to JSON -> menu + dishes -> gap checker (code): dishes with no rule -> add a need per gap -> inbox asks which dish first -> manager says "show me the packing" -> walkthrough reader: video + voice -> relationship lines per dish + channel -> phone shows lines -> manager confirms rules -> rules + pack sizes
6. **Confirm**: tap Review and confirm -> `readyToConfirm`: show what will be written -> send with a retry key -> API gates: login, role, key seen? -> BEGIN + lock the draft -> insert all ready count lines, one statement -> mark lines confirmed, save `confirmed_as` -> write the confirmation row -> COMMIT -> ledger (`movements`). Any step fails: ROLLBACK, no stock change. Key already seen: return the saved result.

## How this relates to what's already built
Nothing here throws away T-010 to T-016. The green ("plain code") boxes are largely generalisations of code that already exists:
- "Match item, check lines" generalises T-013's `findMatchingItem`/`matchLines`.
- "Save draft line" / "Save count lines to draft_lines" generalises T-014's `DraftRepository`/`recordCount`.
- "Confirm (plain code, one transaction)" **is** T-016's `confirmDraft`/`addMovementsAndConfirm` — same shape (lock, retry key as idempotency key, one transaction, only step that writes `movements`), generalised from one `source` ("count"/"invoice") to six `type`s, and from one blocking gate (`lineProblems()`) to a named blocking/non-blocking flag split.
- "An invoice never writes stock" / invoice classify-then-match is T-015's `recordInvoice`/`readInvoicePhoto`, generalised to also classify expense-vs-stock lines.

What's genuinely new, and not yet built in any form:
- Video capture, phone-side chunking, an offline queue and a worker-lane queue (pg-boss) on the server.
- Two readers running per chunk (speech + visual) instead of one text parser.
- A "Reconcile" **agent** (AI-driven coordination step, not plain code) that merges chunks and writes questions.
- A facts-staging layer between "read/heard" and "matched" — today matching happens in the same pass as parsing.
- The "relationship draft" concept (dish/items/rule/channel) and "needs list" / "question inbox" / research-agent concept — none of this exists; T-020 (menu/recipes) is still `todo` and assumed a plain editor screen, not an agent-driven teaching flow.
- Cost tracking, a daily budget guard, an evaluation suite of real shelf videos, and an explicit audit log / PII redaction step.
- A cache keyed by photo content ("same photo seen? return saved answer").

## What's prototype-only, not in the architecture diagram
The chat artifact adds several things the architecture board does not mention at all. These need a decision, not an assumption:
- A single conversational chat thread as the **entire** phone UI (replacing the current and T-017's planned draft/review/confirm *screens* with one thread that shows cards inline), including a live voice-call mode with captions.
- A Connectors settings page (Gmail, Calendar, Sheets, Supabase) — Sheets export and Gmail invoice reading aren't in REQUIREMENTS.md at all yet (closest is Q-01, about MYOB).
- Tabs for Stock / Menu / Orders / More alongside the chat thread.

## Open questions this raises (added to REQUIREMENTS.md as Q-08 to Q-10)
- Q-08: Does the chat-thread UI replace the per-feature screens (count/invoice today, and T-017's planned rebuild), or does it sit alongside them as another way in? This changes T-017's scope materially.
- Q-09: Is Gmail/Calendar/Sheets connectivity actually in scope, or is that prototype flourish? None of REQUIREMENTS.md's FRs mention it.
- Q-10: What triggers "last chunk" for Reconcile — an explicit end-of-recording signal from the phone, a timeout, or something else? The diagram says "on the last chunk" but not how that's detected.

## Tests
None — this commit changes only docs (ARCHITECTURE.md, REQUIREMENTS.md, TASKS.md, CONTRACTS.md, PROGRESS.md, AGENT-ACTIONS-LOG.md) and adds this spec. No code, so no new tests. The new tasks this creates (T-060 to T-069) each get their own design+plan and tests when picked up, per AGENTS.md's loop — none should be branched until Adam answers Q-08 to Q-10, since the answers change several tasks' scope.
