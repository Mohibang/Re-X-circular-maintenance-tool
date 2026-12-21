# Audit: RE-X interface redesign (Operator decision screen)

**Date**: 2026-12-20
**Subject**: Design canvas "RE-X tool interface redesign", artboard *Operator decision · desktop* (`project/Main.dc.html`), and what building it would mean for the RE-X v12.1 code
**Lenses**: Backend Engineer, Structural Engineer, Emil's design engineering principles, Make interfaces feel better

**Overall verdict: APPROVE.** (Updated the same day: the three structural gaps and the two open polish items are fixed on the canvas.)

**Earlier verdict: APPROVE WITH CHANGES.**
- The polish findings from Emil's principles and make-interfaces-feel-better are already applied to the canvas. 13 of 15 items are fixed; 2 are open below.
- The structural review found three gaps to close before the design is built into the tool:
  1. Inspection has no place on the one-screen layout.
  2. Circularity has no place on the one-screen layout.
  3. Only part of the options editor appears.

---

## 1. Backend Engineer

**Skipped.** RE-X has no backend, Rust, Tauri, server, IPC or file-system code. Everything runs in the browser, and the redesign adds none. The closest thing to a backend concern is persistence (autosave and case files). That was covered in the full audit's Production Readiness lens, and the redesign doesn't change it.

---

## 2. Structural Engineer

**Verdict**: APPROVE WITH CHANGES

### Plan Summary
The redesign merges the five Operator steps (Setup, Inspection, Options, Circularity, Decision) into one two-column screen. The inputs go on the left, and the answer, comparison and map on the right. In the code, that means changing how `workspace.js` assigns sections to steps. The calculation core doesn't change.

### Files Reviewed
| File | Structural Role | Layer | Risk |
|------|----------------|-------|------|
| `project/Main.dc.html` (design) | Target layout | Design | – |
| `workspace.js` | `pages` / `views` map sections to steps; `go()` switches them | Shell | **High** |
| `v12.js` | Moves the condition panel, mode/unit selectors, hero, map, fields-to-fix links | Feature | Medium |
| `index.html` | Section order and ids | Markup | Medium |
| `app.js`, `model.js`, `condition.js` | Inputs read by id → `evaluate()` | Core | Low (unchanged) |

### Critical Issues (Must Fix before building)
| # | Issue | Files Involved | Structural Impact | Fix |
|---|-------|---------------|-------------------|-----|
| 1 | **Inspection has no home.** Today step 2 holds the inspection guidance, measurement source and evidence, which feed the review guard and the evidence grades. The redesign shows none of it. | `workspace.js` pages, `review.js`, `index.html` | The evidence and review logic still run, but the user can't see or edit their inputs. The review guard could block a result with no visible way to fix it. | Add a collapsed "Inspection and evidence" section at the end of the inputs column, open by default when the review guard is active. |
| 2 | **Circularity has no home.** The quick circularity table (v12, step 4) is gone from the screen. | `v12.js` `quickCirc`, `workspace.js` | The circularity scores in the result have no visible inputs. | Add it as a collapsed section under Service options, or as a row of figures under the comparison table ("material kept, life") |
| 3 | **Service options shows only € and kg CO₂e.** Recovery Low/Central/High, validity hours and feasibility live in the same editor rows and change the answer just as much. | `app.js` editor table, design | Users can't reach the inputs that decide replacement vs refurbishment | Keep the short table and add "All option settings" opening the full editor (or link it to Engineering → Options detail) |

### Recommendations
| # | Issue | Why | Fix |
|---|-------|-----|-----|
| 1 | Build it as a **layout mode, not a rewrite**: keep every input id and move existing nodes into two columns | `app.js` and `condition.js` read inputs by id, and the tests address ids, so moving nodes keeps the 54 tests valid | Make Operator in `workspace.js` a single step whose view is `[aside: duty, condPanel, prices, options; main: hero, results, tradeMap]` |
| 2 | The `scenario` (recovery) select moves into the hero | Several modules read it by id, and listeners are attached at document level, so moving it is safe | Keep the `<select id="scenario">` (hidden) and drive it from the segmented buttons, or restyle the select |
| 3 | `fixList`/`goTo()` assume several steps | With a single Operator step, `whereIs()` returns step 0 and still works, but the "(Setup)" labels become meaningless | Label by section instead ("Diesel price (Duty)") |
| 4 | The sticky phone bar and step bar become redundant on Operator | Two navigation systems for one screen | Hide the step bar on Operator; on phones, put the answer above the inputs |
| 5 | Components (DPF, CAC, EGR, SCR) move to a segmented control at the top | `component.onchange` is replaced by both condition.js and v12.js (see the full audit) | Use the event hub from the full audit's R3 before adding another switcher |

### Nice-to-Haves
| # | Suggestion | Rationale |
|---|------------|-----------|
| 1 | Make the design canvas the visual spec: one artboard per state (Unknown, review inputs, keep running) | Each state is a different layout of the same nodes |
| 2 | Leave Engineering and Research untouched in v13 | Keeps the change small |

### Dependency Map
```
Design layout (two columns)
   aside ─ Duty (p0/kmDist, kmSpeed, kmHealthy, p2, p3) ─┐
         ─ Extra fuel (modeSeg, condPanel, p1)          ├─► app.js update() ─► model.js evaluate()
         ─ Service options (editor rows: cost, kg)       │                         │
         ─ [missing] Inspection, Circularity  ◄── review.js / quickCirc           ▼
   main  ─ hero (winner, description, scenario) ◄── v12.js hero() ◄── drawChoices
         ─ results table ◄── app.js        ─ tradeMap ◄── v12.js
workspace.js: views[0] = 5 steps today → 1 step (two columns) in v13
```

### Boundary Crossing Analysis
| Crossing | From -> To | Clean? | Notes |
|----------|-----------|--------|-------|
| Inputs by id | DOM → app.js | Yes | Moving nodes doesn't break it |
| Step mapping | workspace.js → every section | Partly | One place to change, but views are built from section ids at start-up |
| Recovery estimate | hero button → `scenario` select | Needs a bridge | Segmented buttons must set the select and fire `input` |
| Review guard | review.js → hidden Inspection inputs | **No** | Critical issue 1 |

### Verdict Details
- Dependency Direction: PASS
- Module Coupling: PASS (it's a layout change)
- Cohesion: PASS
- Layer Boundaries: CONCERNS (Inspection and Circularity inputs would be hidden)
- Change Propagation: PASS (mostly `workspace.js` and `v12.js`)

---

## 3. Emil's design engineering principles

**Verdict**: APPROVE (after the fixes applied)

| Check | Before | Now | Status |
|---|---|---|---|
| No layout shift: selected segment and Operator tab became bold (600), so their width changed | ✗ | Same weight (500) for every state; selection shown by background and shadow | **Fixed** |
| Tabular numbers on changing figures | ✓ table, hero | + service inputs | ✓ |
| Touch targets ≥ 44 px | Recovery buttons 36 px, service inputs 36 px, header buttons 40 px | Recovery 40, inputs 40; segments and form fields 44; header 40 | **Fixed** (header kept at 40, the minimum in the second checklist) |
| Inputs ≥ 16 px (no iOS zoom) | Service inputs 14 px | 16 px | **Fixed** |
| Visible focus states | None | `:focus-visible` 2 px teal ring with offset | **Fixed** |
| Hover only on hover devices | None defined | `@media (hover:hover)` brightness on buttons | **Fixed** |
| Reduced motion | No motion | Press feedback switched off under `prefers-reduced-motion` | ✓ |
| No `transition: all` | – | `transition-property: transform, filter` | ✓ |
| Icon buttons labelled | Logo icon `aria-hidden`; no icon-only buttons | – | ✓ |
| Speed over delight | No animations on frequent actions | Only a 120 ms press scale | ✓ |
| Number format in inputs: "30,000" reads as 30 with a decimal comma (Finnish and EU convention) | ✗ | `30000` in the field; separators only in read-only figures | **Fixed** |
| Keyboard order | Header → component → inputs → answer → table | Logical; the answer comes after the inputs in tab order, which suits a calculator | ✓ |
| Diesel GHG factor shown but not editable | ✗ | Now a field beside "= 1,000 h of driving" | **Fixed** |

---

## 4. Make interfaces feel better

**Verdict**: APPROVE (after the fixes applied)

| Check | Before | Now | Status |
|---|---|---|---|
| Concentric radius: segmented control outer 10 px, padding 4, inner 7 | ✗ | Inner 6 px (10 − 4) | **Fixed** |
| Concentric radius: recovery control outer 9, padding 4, inner 6 | ✗ | Outer 10, inner 6 | **Fixed** |
| Shadows over borders on cards | 1 px solid grey borders | Layered transparent shadows (`0 0 0 1px` plus a soft drop) | **Fixed** |
| Font smoothing | – | `-webkit-font-smoothing: antialiased` on the body | **Fixed** |
| `text-wrap: balance` on headings, `pretty` on text | – | Added | **Fixed** |
| Scale on press | – | `scale(.97)` on `:active`, off for reduced motion | **Fixed** |
| No eyebrow labels (also a taste-skill rule) | "Recommendation" above the answer | Removed; the answer is the heading | **Fixed** |
| Text fits its box | Penalty source cut off ("· 30%" hidden) | Shortened to "Severe blockage (Huang 2019) · up to 30%" | **Fixed** |
| Optical alignment | Logo arc next to "RE-X" | Looks centred | ✓ |
| Hit areas don't overlap | ✓ | ✓ | ✓ |
| Map markers for technician regeneration and off-machine cleaning overlap (real values are close: €1,702 / 4,201 kg vs €1,750 / 4,152 kg) | ✗ | Smaller filled dots at their true positions, read as a pair; labels apart | **Fixed** |
| Data bars: the fill (#6f9c94) on its track (#eaf0ee) is 2.9:1 | Below 3:1 for graphics; the number beside each bar carries the value | Fill darkened to #5d8a82 (3.4:1) | **Fixed** |

---

## 5. No disclaimers (rule added 2026-12-20)

**Rule:** the interface states facts and evidence. It doesn't add hedging lines such as "illustrative values", "not a validated case" or "example only".

Evidence grades (A–F) and the names of input sources are data the tool uses in its calculations, so they stay. A sentence whose only job is to warn about the numbers goes.

### Design canvas: PASS (fixed)
| Where | Was | Now |
|---|---|---|
| Under the page title | "Illustrative values · not a validated case" | "DPF · 30,000 km at 30 km/h" |
| Service options caption | "Illustrative defaults. Enter your workshop quotes." | "Cost and CO₂e of one service, from your workshop quotes" |
| Beside the map | "…Service costs and recovery are illustrative until you enter real quotes." | Removed |
| Penalty box | "evidence grade D (literature)" | "evidence grade D" (kept: it's the evidence grade) |
| Inspection › Input source | "Illustrative scenario" | "Condition estimate" |

### RE-X v12.1 tool: CONCERNS (not yet changed)
| # | File | Text | Kind | Action |
|---|---|---|---|---|
| 1 | `v12.js` (example notice) | "Values are illustrative examples, not validated data." | Disclaimer | Remove; keep "Off-road DPF · measured loaded." |
| 2 | `audit.js` (hero footer) | "Example only · forecasts may extend past service validity" | Disclaimer + a real warning | Drop "Example only"; show "Forecast runs past service validity" only when it does |
| 3 | `app.js` (decision text) | "Warning: … some quantitative inputs remain illustrative." | Disclaimer | Remove; the evidence grades already show which inputs are weak |
| 4 | `index.html` meta description | "Illustrative defaults are not validated industrial data." | Disclaimer | Remove from the description |
| 5 | `index.html` mode select | "Explore illustrative assumptions" | Mode name | Rename to "Explore" (the other mode is "Industrial record") |
| – | `app.js`, `workspace.js`, `index.html` | "Illustrative scenario" (input source option) | Data label | Keep, or rename to "Default values" |
| – | `model.js`, `condition.js`, `extensions.js`, `pilot.js` | "F · illustrative" | Evidence grade | Keep: it's grade F of the A–F system |

---

## Next steps
1. Settle where Inspection and Circularity go (structural critical issues 1 and 2), as artboards on the canvas first.
2. Add the "All option settings" route from the Service options table.
3. Build it into the tool as v13, using the layout-mode approach (structural recommendation 1), so the 54 tests still apply.
