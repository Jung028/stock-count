# Prototype (version 2 reference)

Single-file clickable prototype of Voice Stock Count. It is the reference for how screens behave. Rebuild it in the real app; do not copy its code.

- `index.html`: the prototype (v76: Review count rows use the standard line; v75: Home is now the "Today" screen and New order uses the standard line rows; v74: restyled to the UI v2 standard in docs/UI-STRUCTURE.md, with Inter, new tokens, 44 px targets and the blue focus ring; v73 input patterns and auto-match row kept). Open it in a browser. Voice, invoice reading and AI lookup are simulated.
- `design-source/master.css`: the one master style file. `build.py` injects it into `index.html` between `/*MASTER-START*/` and `/*MASTER-END*/`. `utilities.css` holds the shared utility classes. `ui-v2.css` is the v74 override layer (already injected at the end of the master block in `index.html`; add it to `master.css` when rebuilding).
- Published copy: https://claude.ai/artifact/CCT9HaRrrnroMRE4sh2sFH (private to the owner).

Behaviour rules it follows are in `docs/product/RULES-AND-DECISIONS-PRD.md`. The design canvas it matches is in `design/canvas/`.
- v77: More → Catering lids. Sample PDF read (not real PDF reading), review lines, lids per day, order amount against lid stock, editable dish and lid rules. Logic mirrors `src/features/catering/domain/`. WhatsApp group reading is not connected.
- v78: Catering lids reads a real order PDF in the browser (pdf.js 3.11.174 from cdnjs, loaded only when a PDF is chosen). Totals by food type (rice, noodles, other), lids and containers, with This week, Next week and All upcoming. Dish rules, container lid types and added dishes are editable. Defaults for the new dishes are guesses marked Check.
- v79: Catering lids redesigned as a generic packing engine (prototype only, no domain code yet). Packing items, rules per order type (platters, individual boxes, buffet by headcount) with four rule kinds (per unit, per N people, size band, option adds items), sample orders for each type, and totals for containers, lids, cups and labels. The combine rule is not set up; it waits for Adam's answers. Real PDF reading still covers the platter format only.
