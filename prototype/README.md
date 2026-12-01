# Prototype (version 2 reference)

Single-file clickable prototype of Voice Stock Count. It is the reference for how screens behave. Rebuild it in the real app; do not copy its code.

- `index.html`: the prototype (v73: input patterns, auto-match row, research contrast and tap-area fixes; from docs/UI-DECISIONS.md on Review count and Log a sale). Open it in a browser. Voice, invoice reading and AI lookup are simulated.
- `design-source/master.css`: the one master style file. `build.py` injects it into `index.html` between `/*MASTER-START*/` and `/*MASTER-END*/`. `utilities.css` holds the shared utility classes.
- Published copy: https://claude.ai/artifact/CCT9HaRrrnroMRE4sh2sFH (private to the owner).

Behaviour rules it follows are in `docs/product/RULES-AND-DECISIONS-PRD.md`. The design canvas it matches is in `design/canvas/`.
