# Requirements

Source: Voice Stock Count System Analysis, plus findings from the manager talks, competitor research and the prototype. Keep IDs stable. Never reuse an ID. Status: `todo`, `doing`, `done`, `dropped`. Update status in the same commit as the work.

Priority: **Must** (the product does not work without it), **Should** (important, can follow), **Could** (nice to have), **Later** (research, not committed).

## 1. Purpose and scope

### 1.1 Problem
A cafe owner or manager counts stock by hand, orders by feel, and finds out about shortages when something runs out. Counting is slow, invoices are typed in by hand, and catering orders change how much is needed, but nothing links them.

### 1.2 Product
Voice Stock Count (first customer: Kopi & Co, Sydney). A web app that works on a phone. A person speaks a count or adds an invoice, checks a draft, and confirms. The app keeps an add-only ledger, works out stock on hand and days left, and writes one order message for each supplier.

### 1.3 Users
| Role | What they do | Main needs |
|---|---|---|
| Owner | Sets up items, suppliers and menu; reads reports | Trust the numbers; see savings |
| Manager | Counts stock, checks invoices, places orders | Fast counts, few mistakes, less guessing |
| Staff | Counts and logs sales on shift | One hand, noisy room, no training |

### 1.4 In scope (this build)
Counting by voice and text, invoice lines, stock on hand, menu and sales usage, days left, order messages, history, reports, settings.

### 1.5 Out of scope for now
Replacing the accounting system, staff rosters, payments, and automatic ordering with suppliers. Items in Section 5 marked `Later` are research only.

### 1.6 Assumptions to confirm with the manager
- A1: The manager's accounting software (MYOB) creates draft bills from invoices. This app does not replace it.
- A2: Catering orders are known ahead and can be entered as a number of extra covers.
- A3: One location at first. Many locations is not planned.
- A4: Supplier orders are sent by the person, by message or email, not by the app.

## 2. Functional requirements

### 2.1 Counting (Phase 1)
| ID | Requirement | Acceptance criteria | Priority | Phase | Status |
|---|---|---|---|---|---|
| FR-01 | Count stock by voice; speech becomes text | Press one button and speak; the text shows as it is heard; the person can also type it | Must | 1 | doing (T-012: `SpeechInput` built; no screen or press-to-speak button wires it in yet) |
| FR-02 | Parse text into item lines with quantities and units (AI, regex fallback) | "two cartons of oat milk and half a bag of beans" gives two lines with item, quantity, unit; if the AI fails, the regex parser still returns lines | Must | 1 | doing (T-012: regex parser and the fallback composition are tested; `aiTextParser` has never been exercised against the live Anthropic API, no key this session) |
| FR-03 | Match spoken names to items through aliases | A known alias resolves to one item; an unknown name stays `pending` and is never guessed | Must | 1 | doing (T-013: exact/case/plural/alias matching built and tested; no near-miss "Check" tier (DR-08) yet, no screen to see `pending` lines on until T-014) |
| FR-04 | Show a draft for review; the person can fix any line | Every line can be edited, removed or added; nothing is written to the ledger yet | Must | 1 | doing (T-014: `/count` screen edits a line's quantity or removes it, verified in a real browser; "added" is only via re-parsing edited text, no manual add-one-row form) |
| FR-05 | Confirm a draft only when `lineProblems()` is empty; confirmed lines become ledger rows | Confirm is disabled, with reasons shown, while any line has a problem; confirm writes rows in one step | Must | 1 | done (T-014: Confirm is disabled client-side while any line is `pending`, and `confirmDraft` refuses server-side too; a clean draft writes one correcting movement per line (DR-31) in one step) |
| FR-06 | Show stock on hand as the sum of the ledger | Every number on hand equals the sum of its `movements`; there is no stored or editable total | Must | 1 | doing (T-011: `stock_on_hand` view and `MovementRepository.onHand()` built; no screen shows it yet) |
| FR-07 | Add delivery lines from an invoice, typed or photographed | Lines go through the same draft, review and confirm path as counts | Must | 1 | done (T-015: `src/routes/invoice.tsx` — "Enter manually" (date + add-row grid) and "Upload a photo" both call `recordInvoice`/`readInvoicePhoto` and land on the same line list and `confirmDraft` that counts use; driven end to end in a real browser, both entry paths) |
| FR-08 | Skip invoice lines dated before the latest count | Skipped lines are listed with the reason; the person can override | Must | 1 | done (T-015: a skipped line shows "Already counted — skipped, not added to stock." with an "Add anyway" button that flips `skipped` and re-saves; verified in a real browser against a real back-dated `count` movement, including the override writing its delivery movement on confirm) |
| FR-18 | Items not in the stock list can be added as new, or linked to an existing item, from the review screen | A new item needs name, unit and pack size before confirm; linking adds an alias | Should | 1 | todo |
| FR-19 | Fix a mistake by a new correcting row, never by editing history | A correction shows as its own row with a reason | Must | 1 | todo |

### 2.2 Menu and usage (Phase 2)
| ID | Requirement | Acceptance criteria | Priority | Phase | Status |
|---|---|---|---|---|---|
| FR-09 | Manage the menu: items, recipes, cup sizes | A drink has a recipe (item and amount) for each size | Must | 2 | todo |
| FR-10 | Log a sale; it writes usage rows from the recipe | One sale writes one usage row per recipe item; usage is traceable to the sale | Must | 2 | todo |
| FR-20 | Import a menu from a photo or file | A menu photo produces a draft menu to review before saving | Could | 2 | todo |

### 2.3 Orders (Phase 3)
| ID | Requirement | Acceptance criteria | Priority | Phase | Status |
|---|---|---|---|---|---|
| FR-11 | Show days left for each item from stock and daily use | Days left = stock on hand / average daily use; shown as unknown when there is no use history | Must | 3 | todo |
| FR-12 | Store supplier delivery day, lead days and message template | Each supplier has these fields; each item has one supplier | Must | 3 | todo |
| FR-13 | Build one order message for each supplier from low items | Items under their threshold are grouped by supplier, filled up to target, and the message includes the date and a copy button | Must | 3 | todo |
| FR-21 | Items already on order are marked and not shown as running low | After "Mark ordered", the item shows "on order" until the delivery is added | Must | 3 | todo |
| FR-22 | Add expected catering to the forecast | A catering entry (date, extra covers) raises expected use for that date; the order suggestion shows the reason | Should | 3 | todo |

### 2.4 Reports, history and settings (Phase 4)
| ID | Requirement | Acceptance criteria | Priority | Phase | Status |
|---|---|---|---|---|---|
| FR-14 | Show history of counts and movements | Filter by item and date; each row links to its draft | Must | 4 | todo |
| FR-15 | Show reports from the ledger | Count error, stock-outs per month and over-orders per month, from ledger rows only | Must | 4 | todo |
| FR-16 | Settings for units, items and suppliers | The owner changes these without a developer | Must | 4 | todo |
| FR-23 | Before and after view for the manager | One page compares the same measures before and after the app, with the method stated | Should | 4 | todo |
| FR-24 | Forecast back-test | Compare the forecast with what was actually used for past weeks; show the error per week | Should | 4 | todo |

### 2.5 Client handover cards (separate project, Later)
| ID | Requirement | Acceptance criteria | Priority | Phase | Status |
|---|---|---|---|---|---|
| FR-25 | Keep a profile per catering client: drop-off place, lift or stairs, cutlery, labels | The person opens the client and sees instructions before delivery | Later | 5 | todo |
| FR-26 | Read items and instructions from a client's order PDF | Items needing printed labels are flagged; the person confirms before saving | Later | 5 | todo |
| FR-27 | WhatsApp assistant (read only) | A person asks about a client or stock and gets an answer; no changes are made from chat | Later | 5 | todo |

### 2.5b Catering lids (Phase 3)
| ID | Requirement | Acceptance criteria | Priority | Phase | Status |
|---|---|---|---|---|---|
| FR-29 | Forecast the lids that catering orders will use | For each delivery day, the app shows small and big lids needed (from the dishes ordered) and a suggested order against lid stock; unknown dishes are listed, not guessed | Should | 3 | review |
| FR-30 | Get catering orders from a client PDF | A person uploads the PDF; the dishes read appear as a draft to confirm. Reading a WhatsApp group is a later way in (Q-07) | Should | 3 | review |
| FR-31 | Weekly catering forecast by food type, containers and lids | For a chosen week the app shows servings by food type (rice, noodles, other), containers and lids needed per type, and how many of each to order after stock and spare | Should | 3 | review |

### 2.6 Research (Phase 5, Later)
| ID | Requirement | Acceptance criteria | Priority | Phase | Status |
|---|---|---|---|---|---|
| FR-17 | Research video recording, an own AI model and a POS link | A written finding for each: build, wait or drop, with reasons | Later | 5 | todo |
| FR-28 | Accounting software link (MYOB, read only) | A finding on the options: manual upload, forwarded email or PDF, API | Later | 5 | todo |

## 3. Non-functional requirements
| ID | Requirement | How we check it | Priority | Status |
|---|---|---|---|---|
| NFR-01 | Works on a phone, one hand, in a busy kitchen | Main actions reachable in the lower half of a 390 x 844 screen; touch targets at least 44 px; no hover-only controls | Must | doing (T-014, T-015: `/count` and `/invoice` both meet this for themselves — 44px+ targets, no hover-only control, Confirm sits at the bottom of the flow; not yet checked against every other screen, there are only these two) |
| NFR-02 | Counting still works when the AI is down | With the AI blocked, a count still parses by regex and confirms | Must | doing (T-012: `parseText` falls back to regex on any AI rejection, tested with a fake; "and confirms" needs T-014) |
| NFR-03 | Every stock number can be traced to ledger rows | Any number on screen can open the rows that make it | Must | doing (T-011: on-hand is a live sum over `movements`, nothing stored; no screen to open the rows from yet) |
| NFR-04 | No secrets in the repo; keys only in environment variables | Secret scan on every PR; `.env.example` lists every variable | Must | doing (T-002: db keyed only by `DATABASE_URL`, no secret scan step yet) |
| NFR-05 | UI follows the master design system | Colours, type and spacing come from the shared tokens; no one-off styles | Must | todo |
| NFR-06 | Lint, typecheck and all tests pass before merge | CI runs the same commands and blocks the merge | Must | done |
| NFR-07 | Speed: a count of 20 lines parses and shows a draft in under 3 seconds on a normal mobile connection | Timed in an integration test with the AI fake | Should | todo |
| NFR-08 | Data safety: add-only ledger; daily database backups; restore tested once | Update and delete on `movements` are refused by the database; a restore is recorded in the log | Must | doing (T-011: trigger refuses UPDATE/DELETE on `movements`, tested; no backup/restore schedule yet) |
| NFR-09 | Privacy: store only text, not audio; photos are deleted after reading unless the person keeps them | No audio is saved; photo retention is set in settings | Must | todo |
| NFR-10 | Accuracy: voice and invoice lines are never written without a person confirming | No code path writes `movements` from a draft that is not confirmed | Must | todo |
| NFR-11 | Browser support: current Safari on iPhone and current Chrome on Android; voice falls back to typing where the Web Speech API is missing | Manual check on both; automated check that the typing path works | Must | todo |
| NFR-12 | Accessibility: text contrast at least 4.5:1; every control has a label | Automated check in CI plus a manual pass per release | Should | todo |
| NFR-13 | Observability: errors from server functions are logged with a request id and no personal data | Logs searchable by id; no names or keys in logs | Should | todo |
| NFR-14 | Cost: AI cost per count is logged; a monthly cap is set | A cost row per AI call; the cap stops AI calls and uses the regex fallback | Should | todo |
| NFR-15 | Maintainability: each feature lives in its own folder; a layer rule blocks wrong-way imports | The lint rule fails the build on a bad import | Must | todo |

## 4. Architectural decisions
Each decision: choice, why, and what it costs. Full list with dates is also in `docs/ARCHITECTURE.md`.

| ID | Decision | Why | Cost or risk | Status |
|---|---|---|---|---|
| AD-01 | Language and runtime: TypeScript on Bun. Python only for a later video model. | One language for screens and server; Python only where the machine-learning tools live. | Two languages if video is built | accepted |
| AD-02 | App framework: TanStack Start, React 19, Tailwind v4, shadcn/radix | Server functions next to screens; small, current stack; accessible parts | Newer framework, fewer examples | accepted |
| AD-03 | Database: Supabase PostgreSQL 16, no ORM | Real SQL for the ledger and views; hosted; row-level rules available | Hand-written SQL needs tests | accepted |
| AD-04 | Stock is a sum over an add-only `movements` ledger; `stock_on_hand` is a view | Every number is traceable; no lost updates; fixes are new rows | Reading is heavier than a stored total; add an index or summary later if slow | accepted |
| AD-05 | Voice is turned into text in the browser (Web Speech API); only text goes to the server | No audio stored or sent; cheap; works offline for the speech step | Quality varies by browser; typing fallback needed | accepted |
| AD-06 | Text is parsed by the Anthropic API (claude-haiku-4-5) through a server function, with a regex parser as fallback | Understands real speech; the fallback keeps counting working (NFR-02) | AI cost and delay; fallback is less smart | accepted |
| AD-07 | Only the server talks to the AI service | Keeps the API key off the phone (NFR-04) | One more hop | accepted |
| AD-08 | Everything goes draft -> review -> confirm -> ledger | Stops bad speech or OCR from changing stock (NFR-10) | One extra tap per count | accepted |
| AD-09 | One validation function, `lineProblems()`, decides whether a line can be confirmed | One place for the rules; easy to test | Must be kept complete | accepted |
| AD-10 | Layers: ui -> application -> domain <- infrastructure, in feature folders, enforced by lint | The parser, database and speech can change without touching the rules | A little more folder structure | accepted |
| AD-11 | Test-first; unit tests for every unit, one integration test per feature through the use case | Catches stock-number bugs early | Slower first build | accepted |
| AD-12 | Work method: spec -> plan -> branch -> test-first -> records update, one feature per branch; no push to `main` | Clear history that other agents and people can follow | More paperwork | accepted |
| AD-13 | Integrate beside the accounting system (MYOB); do not replace it | The manager already uses it for draft bills | Depends on how invoices can be read | proposed |
| AD-14 | Orders are written as messages for the person to send; the app does not send to suppliers | Avoids wrong orders going out; no supplier integrations needed | Manual send | proposed |
| AD-15 | Forecast starts simple: same-weekday average plus catering covers; accept only if the back-test error is within a set limit (target about 15%) | Cheap to build and explain; tells us if a smarter model is worth it | May be too rough for some items | proposed |
| AD-16 | Hosting: Vercel for the app, Supabase for data | Easy deploys and previews | Two vendors | proposed |
| AD-17 | Catering client profiles are a separate project that shares the database and design system | Different users and rules; avoids growing this app too soon | Needs a shared base later | proposed |

## 5. Constraints
- Budget: small team; prefer hosted services with free or low tiers.
- Data stays in one region chosen at setup (Australia where the host allows).
- All dates and times are stored in UTC and shown in the cafe's time zone (Australia/Sydney).
- Money is stored in cents as integers; currency is AUD.
- Units are the unit the supplier sells in; the app keeps pack and carton sizes to convert to base units.

## 6. Open questions
| ID | Question | Who decides | Blocks |
|---|---|---|---|
| Q-01 | Can we read the manager's MYOB invoices by email, PDF or API? | Manager | FR-07, FR-28 |
| Q-02 | Which suppliers and items go first? | Manager | T-002 seed data |
| Q-03 | How are catering orders recorded today, and when are they known? | Manager | FR-22 |
| Q-04 | How long are photos and counts kept? | Owner | NFR-09 |
| Q-05 | Which measures count as success, and what is the pass mark? | Owner and manager | FR-15, FR-23 |
| Q-06 | Does Wat Tan Hor take a big lid? Which container (E7, E16, 650, 1050) takes which lid? | Manager | FR-29 |
| Q-07 | Can the WhatsApp group be read, and do PDFs arrive as documents? | Manager and developer | FR-30 |

## 7. Traceability
Each requirement is built by one or more tasks in `docs/TASKS.md`. A task lists its requirement IDs; a requirement is `done` only when every task that lists it is `done`.

| Requirement group | Tasks |
|---|---|
| FR-01 to FR-08, FR-18, FR-19 | T-010 to T-015 |
| FR-09, FR-10, FR-20 | T-020, T-021 |
| FR-11 to FR-13, FR-21, FR-22 | T-030, T-031 |
| FR-29 to FR-31 | T-022 |
| FR-14 to FR-16, FR-23, FR-24 | T-040 to T-042 |
| FR-17, FR-25 to FR-28 | T-050 and later projects |
| NFR-01 to NFR-15 | T-001, T-002 and checked in every feature |

## Change log (append only)
| Date | Change | Agent |
|---|---|---|
| 2026-11-29 | First list from the System Analysis | Claude |
| 2026-12-01 | Added priorities, acceptance criteria, FR-18 to FR-28, NFR-07 to NFR-15, architectural decisions AD-01 to AD-17, constraints, open questions and traceability | Claude |
| 2026-12-02 | Added FR-29, FR-30 (catering lid forecast), Q-06, Q-07 | Claude |
| 2026-12-03 | Added FR-31 (weekly forecast by food type, containers and lids) after a real order PDF | Claude |
