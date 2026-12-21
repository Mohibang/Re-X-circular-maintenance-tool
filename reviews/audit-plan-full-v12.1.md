# Full Spectrum Audit: RE-X circular maintenance tool v12

**Date**: 2026-12-19
**Mode**: Repo Health (the whole v12 codebase; it is not a git repository, so there was no diff to review)
**Source**: working tree `rex-tool/`, version 12.0.0: 19 scripts, 2 style sheets, `index.html`, 2,663 lines
**Lenses Run**: 9/10
**Lenses Skipped**: Backend Engineer (there is no server or backend: the tool is a static page that runs entirely in the browser)

How this was checked:
- I read the code of all the files.
- A probe script ran the real page in jsdom. It timed the work, toggled the modes and scenarios, triggered errors, and inspected the ARIA attributes and live regions.
- I computed the contrast ratios from the colours in the CSS.
- The 38 existing tests still pass.

The lenses were written for a React/TypeScript/Tauri project. This project is plain JavaScript in the browser, so each lens was applied to the equivalent concern: render path, globals and hooks instead of components, stores and IPC.

---

## Master Verdict: APPROVE WITH CHANGES

v12 is in good shape for its purpose:
- the numbers are stable (v11 regression values unchanged)
- the operator flow is clear
- nothing grows without limit, and there are no external dependencies or network calls

Three things should be fixed before others rely on it:
- **Wrong headline after a scenario change.** In "Unknown" mode, switching the Low/Central/High scenario leaves the old break-even figure in the headline.
- **Panels that silently assume zero extra fuel.** In "Unknown" mode the rest of the page is calculated at zero extra fuel and calls every option "Dominated", without saying so.
- **Faint chart lines in the dark theme.** The main chart line fails the WCAG 3:1 contrast minimum.

The deeper, longer-term risk is structural: the v12 layer controls the older code by matching on displayed text and by replacing its handlers. That works today but breaks silently when someone edits the wording.

## Verdict by Lens

| # | Lens | Verdict | Critical | Recommendations |
|---|------|---------|----------|-----------------|
| 1 | Design Engineer | APPROVE WITH CHANGES | 1 | 4 |
| 2 | UX Engineer | APPROVE WITH CHANGES | 1 | 5 |
| 3 | Frontend Engineer | APPROVE WITH CHANGES | 1 | 4 |
| 4 | Backend Engineer | Skipped | – | – |
| 5 | Structural Engineer | APPROVE WITH CHANGES | 0 | 5 |
| 6 | Repo Maintainer | APPROVE WITH CHANGES | 0 | 6 |
| 7 | Production Readiness | APPROVE WITH CHANGES | 0 | 5 |
| 8 | DX Engineer | APPROVE WITH CHANGES | 0 | 4 |
| 9 | Performance Engineer | APPROVE | 0 | 3 |
| 10 | Accessibility Engineer | APPROVE WITH CHANGES | 1 | 5 |

## All Critical Issues (Must Fix)

| # | Issue | Lens(es) | File(s) | Impact | Fix |
|---|-------|----------|---------|--------|-----|
| C1 | **Break-even cache ignores the scenario.** `scheduleBreakEven()` builds its cache key from mode, component, `shared[0..3]` and `actions[*][0..9]`. The Low/Central/High scenario and the trajectory are left out. The probe showed it: after switching Central → High, the true lowest pay-back point drops from 0.72 to 0.58 L/h and the cheapest option changes, but the headline keeps "Off-machine cleaning … 0.72 L/h". | Frontend, UX, Prod | `v12.js` `scheduleBreakEven` (~l.194) | The headline shows a wrong number and the wrong option. | Add `$('scenario').selectedIndex`, `!!lastShared[4]` and the full action rows to the key. Or drop the cache: all thresholds together take about 20 ms. |
| C2 | **"Unknown" mode silently calculates everything else at zero extra fuel.** `applyMode('unknown')` sets `p1 = 0`. The results table, bars, sensitivity, uncertainty, planner and LCA then show "Continue operation: Efficient alternative" and every intervention "Dominated" (probe output), with no label explaining why. | UX, Prod | `v12.js` `applyMode`; the panels in `app.js`, `analysis.js`, `planUI.js`, `life.js` | A user who scrolls past the headline reads "every option is dominated" as a finding. | In Unknown mode, show a one-line banner on each result panel ("Shown at zero extra fuel. See the pay-back table above"). Better still, hide the panels that need a fuel value and show the break-even table in the bars area. |
| C3 | **Main chart line is too faint in the dark theme.** `curveChart` hard-codes `#167364` (main series) and `#ad582e` (comparison series). On the dark surface `#152428` the main line is 2.79:1, below the WCAG 1.4.11 minimum of 3:1. | Design, A11y | `analysis.js` l.6–7, `v12.css` | Users in dark mode can barely see the main forecast and savings lines. | Use `var(--teal)` and a warm token instead (`stroke="var(--teal)"` works in inline SVG). Add `--series-2` to both `:root` and `html.dark`. |

## Cross-Cutting Concerns

| Concern | Flagged By | Root Cause | Unified Fix |
|---------|-----------|------------|-------------|
| **Text used as state** | Structural, Frontend, Repo, DX | `validate()` tests `$('winner').textContent==='Review inputs'`. The break-even text is appended only if the headline reads exactly `'Keep running for now'`. The v11.3 button is found by its label `'Estimate from condition'`. | Keep the state in variables (`heroState = 'review' / 'keep' / 'choose' / 'unknown'`) or `data-state` attributes, and render the text from that state. Then a wording change cannot disable any logic. |
| **Handlers replaced in a chain, order set by script tags** | Structural, Prod, DX | `condition.js` and `v12.js` both replace `el('component').onchange` and `el('reset').onclick`. `v12.js` wraps `window.drawChoices`. All of this relies on the script order in `index.html`. | Add a small event hub in `data.js` (`rex.on('afterUpdate'|'reset'|'componentChange', fn)`) that the older files call. Each feature then registers a listener instead of replacing a handler. |
| **Two save systems** | UX, Prod, Repo | Save case / Open case (v12 JSON) sits beside "Save dated prediction" / "Export JSON snapshot" / "Import JSON snapshot" (v11 cases and twin). Each has its own format and storage. | Explain the difference in one line near each set of buttons ("Case: your inputs. Snapshot: data exchange with a digital twin"). Over time, make a v12 case include the prediction log. |
| **Colours outside the token system** | Design, A11y, Repo | Seven hex colours in `analysis.js`/`audit.js`, and dark overrides written with raw hex (`#0f1d21`, `#36515a`). | Move every colour into custom properties in `:root` and `html.dark`. The chart contrast fix (C3) then follows. |
| **Generic errors with no pointer to the field** | UX, DX, A11y | When the faulty field is on another step, `mark()` skips it (`closest('[hidden]')`). The headline then says "Review inputs: Use finite positive hours, price and emissions factor…" with no hint which step or field. Errors are also not linked to their fields. | Have `validate()` return a list of the failing fields. The headline then names them as links that open the right step and focus the field ("Diesel price (Setup)"), and each field gets `aria-describedby` pointing to its error. |

## All Recommendations

| # | Recommendation | Lens | File(s) | Fix |
|---|---------------|------|---------|-----|
| R1 | Name the failing field and step when the headline says "Review inputs" | UX, DX | `v12.js` `validate`, `hero` | See the cross-cutting fix above |
| R2 | Store the headline state in a variable instead of reading it back from the text | Structural, Frontend | `v12.js`, `review.js` | `heroState` variable |
| R3 | Replace the chained handler overrides with an event hub | Structural | `condition.js`, `v12.js`, `app.js`, `workspace.js` | `rex.on/emit` in `data.js` |
| R4 | Use `aria-pressed` toggle buttons for the mode and unit selectors (as `workspace.js` does), or add arrow-key support to the radio pattern | A11y, Design | `v12.js` `segment` | `aria-pressed` + `aria-describedby` group label |
| R5 | Link each error to its field with `aria-describedby`; give each error an id | A11y | `v12.js` `mark` | `e.id = id + 'Err'; n.setAttribute('aria-describedby', e.id)` |
| R6 | Reduce screen-reader noise: 12 live regions, and the headline is announced twice (again when the break-even sentence is added 140 ms later) | A11y, Perf | `index.html`, `v12.js` | Keep `aria-live` on the headline only. Set the full description in one write, after the break-even calculation. |
| R7 | Give the trade-off map a text alternative (a visually hidden table of the points) and an `aria-label` | A11y | `v12.js` `mapSVG` | `aria-labelledby` → the map heading; a hidden `<table>` of option, cost and CO₂ |
| R8 | Add a LICENSE (MIT or Apache-2.0) and initialise git before publishing | Repo, Prod | repo root | `git init`, LICENSE, first commit |
| R9 | Save every component's inputs in a case, not only the active one | Prod, UX | `v12.js` `snapshot/restore` | Save each component's state from the `condition.js` Map and the in-memory rows under `components:{}` |
| R10 | Show a notice when a recalculation step fails, instead of only `console.error` | Prod, DX | `v12.js` drawChoices wrapper, `scheduleBreakEven` | `notice('Part of the result could not be updated: ' + e.message)` |
| R11 | Make JSON open errors readable ("Not valid JSON" instead of the raw parser message) and say which version a file is | DX | `v12.js` `file.onchange`, `restore` | Wrap `JSON.parse`; show `s.schema` when it doesn't match |
| R12 | Remove the developer-machine path from the tests | Repo, Prod | `tests/condition.test.js` l.3 | Delete the `/tmp/jsdomtest` fallback; tell the reader to run `npm install` |
| R13 | Remove duplicated helpers: `$`, `make`, `num` and `round` exist in 2–3 files | Repo | `v12.js`, `condition.js`, `workspace.js`, `life.js` | Export one set from `data.js` |
| R14 | Add a short "architecture and adding a component" section to the README | DX, Repo | `README.md` | Script order, globals, how `components` rows are structured, test command |
| R15 | Debounce the full recalculation while typing (≈45 ms per keystroke in jsdom) | Perf | `app.js` input listener | 120 ms debounce on `input`; recalculate immediately on `change` |
| R16 | Explain the selected segment with more than colour and border; check the `--good` on `--good-bg` text pair (4.18:1) if it is ever used for text | Design | `v12.css` | Add a check mark or bold weight to the selected segment |
| R17 | Add a light-mode focus style that matches the design (today only the browser default ring) | Design, A11y | `v12.css`, `workspace.css` | `:focus-visible{outline:2px solid var(--teal);outline-offset:2px}` |
| R18 | Handle the autosave being shared by two tabs (the last one to save wins) | Prod | `v12.js` `persist` | Listen to the `storage` event and offer "Another tab changed this case" |
| R19 | Version the DOM ids (`circular9`, `life10`, `planner11`) out of the code over time | Repo | `index.html`, several | Rename when those parts are next touched |

---

# Lens Reports

---

## 1. Design Engineer

**Verdict**: APPROVE WITH CHANGES

### Plan Summary
v12 adds a visual layer on top of v11:
- segmented mode/unit selectors and the plain-language headline
- the trade-off map and A–F evidence chips
- inline errors, "?" help, a dark theme and a phone sticky bar

### Files Reviewed
| File | Visual Role | Risk |
|------|-------------|------|
| `v12.css` | Tokens, segments, chips, map, errors, sticky bar, dark theme | Medium |
| `workspace.css` | v11 layout, cards, steps, light palette | Low |
| `v12.js` | Builds the segments, map SVG, chips, notices, sticky bar | Medium |
| `analysis.js` | `curveChart` SVG with hard-coded colours | **High** (C3) |
| `index.html` | Structure, inline spacing CSS | Low |

### Critical Issues (Must Fix)
| # | Issue | File(s) | Impact | Fix |
|---|-------|---------|--------|-----|
| 1 | The main chart series `#167364` is 2.79:1 on the dark surface `#152428` (needs 3:1). The comparison line `#ad582e` is 3.2:1, just above. | `analysis.js` l.6 | The forecast and savings charts are hard to read in dark mode | Use `stroke="var(--teal)"` and a new `--series-2` token, both defined for light and dark |

### Recommendations
| # | Issue | File(s) | Why | Fix |
|---|-------|---------|-----|-----|
| 1 | 7 raw hex colours in JS and raw hex in the dark overrides (`#0f1d21`, `#36515a`, `#1d3236`) | `analysis.js`, `audit.js`, `v12.css` | Colours outside the tokens don't follow the theme | Move them into custom properties in `:root` and `html.dark` |
| 2 | The selected segment is shown only by its border and background | `v12.css` l.11 | Weak in grayscale or high-contrast modes | Bold label or a ✓ glyph on `[aria-checked=true]` |
| 3 | No designed focus style; only the browser default ring, which disappears on teal buttons in some browsers | `v12.css`, `workspace.css` | Keyboard users lose their place | `:focus-visible{outline:2px solid var(--teal);outline-offset:2px}` |
| 4 | The "?" help appears in 22 places and the definition opens inline inside the label, so labels jump in height | `v12.js` `help` | The grid shifts when a definition opens | Put the definition under the field (full grid row) or in a popover |

### Nice-to-Haves
| # | Suggestion | Rationale |
|---|------------|-----------|
| 1 | `font-variant-numeric: tabular-nums` on the results table, bars and map labels | Numbers line up |
| 2 | Shared radius and spacing tokens (`--r`, `--s1..s4`); v12.css uses 6/8/10/12 px freely | Visual consistency |
| 3 | A shape mark (diamond) for the model's choice on the map besides the ring | Easier to see in print and in grayscale |

### Design System Compliance
v12 introduced a token set (`--surface --panel --good --good-bg --warn --warn-bg --bad --chip`) and defined it in both `:root` and `html.dark`, which is correct. The gaps:
- the v11 charts never moved onto these tokens
- the dark overrides for inputs, buttons and headings use raw hex

The light theme has two greens (`--teal #007461` and `--good #07846e`) that are almost the same colour. This was noted in the earlier audit and is still open.

### Visual State Coverage
| Component/Element | Hover | Focus | Active | Disabled | Loading | Empty | Error | Dark Mode |
|-------------------|-------|-------|--------|----------|---------|-------|-------|-----------|
| Mode/unit segments | ✓ | default ring | ✓ selected | n/a | n/a | n/a | n/a | ✓ |
| Headline (hero) | n/a | n/a | n/a | n/a | "Working out…" ✓ | n/a | "Review inputs" ✓ | ✓ |
| Trade-off map | ✗ no point hover | ✗ | n/a | n/a | n/a | ✓ (only Continue) | n/a | ✓ |
| Evidence chips | title tooltip | n/a | n/a | n/a | n/a | n/a | n/a | ✓ |
| Inline errors | n/a | n/a | n/a | n/a | n/a | n/a | ✓ red text + border | ✓ |
| Notice banner | ✓ buttons | default | ✓ | n/a | n/a | n/a | ✓ | ✓ |
| Curve charts (v11) | ✗ | n/a | n/a | n/a | n/a | ✓ | n/a | **✗ contrast** |
| Sticky bar (phone) | ✓ | default | ✓ | n/a | n/a | n/a | n/a | ✓ |

### Verdict Details
- Design Token Fidelity: CONCERNS (v11 charts and dark overrides)
- Visual State Coverage: PASS
- Dark Mode Parity: CONCERNS (C3)
- Animation Quality: PASS (only the sticky bar moves; it respects reduced motion)
- Visual Consistency: PASS

---

## 2. UX Engineer

**Verdict**: APPROVE WITH CHANGES

### Plan Summary
An operator can now:
- say how they know the extra fuel
- work in hours or kilometres
- read a headline that explains itself
- try examples, save and reopen cases, and undo a reset

### User Journey Map
1. **Open the tool:** a restore banner if a session was saved, otherwise the defaults. **OK**
2. **Pick a component and try an example:** one click, with a notice that the values are illustrative. **OK**
3. **Choose "How do you know the extra fuel?":** the three options are clear. **OK**
4. **Choose units:** the values convert automatically. **OK**
5. **Enter values:** errors appear at the field once it has been touched. **OK** But if the bad field is on another step, the headline says "Review inputs" with a generic sentence. **WARN**
6. **Read the headline:** "Keep running for now… pays back once the extra fuel reaches about …". **OK** In Unknown mode the break-even goes stale after a scenario switch. **FAIL** (C1)
7. **Scroll to the results table, bars and analyses in Unknown mode:** everything is calculated at zero extra fuel without a label. **FAIL** (C2)
8. **Circularity (step 4):** 3 common fields plus a small table. **OK**
9. **Save, reopen, reset, undo:** works, but only the active component is saved. **WARN**
10. **Leave and come back:** offered "Continue where you left off". **OK**

### Critical Issues (Must Fix)
| # | Issue | Step in Journey | Impact on User | Fix |
|---|-------|----------------|----------------|-----|
| 1 | In Unknown mode, every panel except the headline is calculated at zero extra fuel and labels interventions "Dominated" | 7 | A user who scrolls reads that no option is ever worth it | Banner on each panel, or hide the panels that need a fuel value (C2) |

(C1, the stale break-even, is also a UX failure. It is listed under Frontend, where its cause lies.)

### Recommendations
| # | Issue | Impact | Fix |
|---|-------|--------|-----|
| 1 | "Review inputs" doesn't say which field or step | The user hunts through five steps | List the failing fields as links that open the step and focus the field |
| 2 | A case file only contains the active component | Someone who assessed DPF and EGR reopens it and finds EGR back at its defaults | Save all components |
| 3 | Two save systems with similar names (Save case / Save dated prediction / Export JSON snapshot) | It is unclear which one to use | One line of explanation beside each, see the cross-cutting fix |
| 4 | Examples replace the user's work without asking | A user can lose entered data (Undo is offered only for Reset) | Offer Undo after an example too (snapshot before applying) |
| 5 | The restore banner stays until a button is pressed; there is no "Dismiss" | Small clutter | Make "Start fresh" read "Dismiss and start fresh", or add a close button |

### Nice-to-Haves
| # | Suggestion | Rationale |
|---|------------|-----------|
| 1 | In the "Keep running" case, a button "Show me the pay-back point for each option" that switches to the Unknown view | Uses the pay-back analysis that already exists |
| 2 | Remember the last chosen unit per user (km for truck users) | Fewer clicks on each visit |
| 3 | A short line under the evidence chips explaining A–F, shown once | The chips are self-explaining only through the tooltip |

### Interaction Consistency Check
- The mode and unit segments use `role=radio`, while the workspace tabs use `aria-pressed` toggle buttons. To a mouse user both feel the same, but keyboard and screen-reader users get two different patterns.
- Notices are consistent: one banner, auto-hidden after 7 s unless it has actions.
- Errors appear at the field only after a field has been touched, which is the right pattern. The headline breaks the pattern by reporting errors in general terms.

### Verdict Details
- Discoverability: PASS
- Flow Completeness: CONCERNS (C2, multi-component save)
- Error Recovery: CONCERNS (the "Review inputs" pointer)
- Feedback & Status: CONCERNS (C1)
- Consistency: PASS

---

## 3. Frontend Engineer

**Verdict**: APPROVE WITH CHANGES

### Plan Summary
There is no React, TypeScript or bundler: the tool is 19 classic scripts sharing globals, with direct DOM building. v12.js is wrapped in a function scope (IIFE) and hooks into the older code through `window.drawChoices`, `window.afterDraw` and handler replacement.

### Files Reviewed
| File | Frontend Role | Risk |
|------|--------------|------|
| `v12.js` | Hero, modes, units, map, chips, validation, saving | **High** (C1) |
| `app.js` | `update()` → `evaluate()` → `drawChoices` | Medium |
| `condition.js` | Condition estimate, capture-phase listeners | Medium |
| `workspace.js` | Pages, steps, aside chart, `draw()` hook | Low |
| `review.js` | Review guard after circularity edits | Medium |

### Critical Issues (Must Fix)
| # | Issue | File(s) | Why It Breaks | Code Fix |
|---|-------|---------|---------------|----------|
| 1 | `beCache` key misses the scenario index, the trajectory and action columns past index 9 | `v12.js` `scheduleBreakEven` | `rowAt()` evaluates with `$('scenario').selectedIndex`, so the cached thresholds belong to the old scenario. Probe: High gives 0.578 / 0.614 / 0.831 / 1.065 L/h, but the text keeps Central's 0.72 | `const key=JSON.stringify([mode,active,$('scenario').selectedIndex,lastShared.slice(0,5),lastActions]);` |

### Recommendations
| # | Issue | File(s) | Why | Fix |
|---|-------|---------|-----|-----|
| 1 | The headline state is read back from `textContent` (`'Review inputs'`, `'Keep running for now'`) | `v12.js` `validate`, `scheduleBreakEven` | A wording change silently disables validation display and the break-even sentence | `let heroState` set in `hero()` |
| 2 | `validate()` and `help()` scan the whole document after every recalculation (`querySelectorAll('label,th')` over about 2,900 nodes) | `v12.js` | Repeated work on every keystroke. Cheap now, but it grows with each feature | Run `help()` once at start and after `quickCirc()`; limit `validate()` to the fields it checks |
| 3 | The description is written twice: by `hero()`, then appended 140 ms later | `v12.js` | A flash of shorter text, and a double announcement in the live region | Compute the threshold first and write once, or put the break-even line in its own element |
| 4 | `innerHTML` string building with option names (`app.js` l.39/71, `workspace.js` l.149) | v11 files | Safe today because the names come from built-in data, but unsafe once custom components or imported names arrive | Use `textContent` for names, or an escape helper in `data.js` |

### Nice-to-Haves
| # | Suggestion | Rationale |
|---|------------|-----------|
| 1 | JSDoc types on `evaluate`, `shared` and row objects, with `// @ts-check` | Type checking without a build step |
| 2 | Native ES modules (`type="module"`) for new files | Stops new globals leaking |

### Render Path Analysis
Every edit runs the same full chain:

1. An input event goes to the capture listeners: `v12.js` (km conversion, touched) and `condition.js` (estimate).
2. `app.js` handles it in the bubble phase and calls `update()`.
3. `update()` runs `evaluate()` for all options, then `drawChoices()`.
4. `drawChoices()` renders the results table and the bars (`workspace.js draw`). Then it runs, in order: `hero()`, `tradeMap()`, `afterDraw()` (the chips), `validate()`, `help()` and `stickyText()`.
5. 140 ms after typing stops, `scheduleBreakEven()` runs the break-even work: 28 to 35 `evaluate()` calls per option, plus 2 thresholds per option in Unknown mode.

Measured in jsdom: one `update()` takes 41–53 ms, one threshold 4 ms, and all Unknown-mode thresholds together about 20 ms. After 30 edits the DOM node count grew by 0, so nothing leaks. The cost is the full recalculation and re-render on every keystroke; there is no partial redraw.

### Type Safety Assessment
There are no types. The data contracts are the positional arrays (`shared[0..5]`, action rows `[name, …]`), and they are only implicit. `num()` returns `NaN` for empty fields, and the checks use `>0` and `>=0`, which correctly reject `NaN`. The weak point is the positional indices (`shared[4]` = trajectory, `row[0]` = name), which nothing documents. Named fields or JSDoc would remove most of that risk.

### Verdict Details
- Component Architecture: PASS (for vanilla JS)
- State Management: CONCERNS (text as state, C1 cache key)
- Type Safety: CONCERNS (positional arrays)
- Rendering Performance: PASS
- Bundle Impact: PASS (about 300 KB in total, no dependencies)

---

## 4. Backend Engineer

**Skipped.** The tool has no server, Rust, Tauri or backend code; all computation runs in the browser.

---

## 5. Structural Engineer

**Verdict**: APPROVE WITH CHANGES

### Plan Summary
v12 is a layer on top of v11.3 that does not change v11's files much. It reaches into v11 through globals, a post-render hook and handler replacement. That kept the v11 numbers intact, which was the right call for a release. The cost is that the coupling is now spread across the files and nothing declares it.

### Files Reviewed
| File | Structural Role | Layer | Risk |
|------|----------------|-------|------|
| `data.js`, `model.js` | Component data and the calculation core | Core | Low |
| `app.js` | Inputs → `evaluate` → render | Controller | Medium |
| `workspace.js` | Pages, navigation, the `draw` hook | Shell | Medium |
| `condition.js` | Feature: condition estimate | Feature | Medium |
| `v12.js` | Feature layer: modes, units, hero, map, saving | Feature/shell | **High** |
| `review.js`, `cases.js`, `extensions.js`, `planUI.js`, `life.js`, … | v9–v11 features | Feature | Medium |

### Critical Issues (Must Fix)
None that breaks today.

### Recommendations
| # | Issue | Why | Fix |
|---|-------|-----|-----|
| 1 | **Text as state**: logic depends on displayed wording (`'Review inputs'`, `'Keep running for now'`, the button labelled `'Estimate from condition'`) | Copy edits break behaviour without any error | State variables or `data-state`; find elements by id |
| 2 | **Handler replacement in a chain**: `component.onchange` and `reset.onclick` are replaced by `condition.js`, then wrapped by `v12.js`; `drawChoices` is wrapped | A new feature that also assigns `onclick` silently drops the earlier ones; the behaviour depends on the script order | A small event hub (`rex.on/emit`) in `data.js` |
| 3 | **Global namespace**: about 300 top-level names across 19 files (`v12.js` keeps its 70 inside an IIFE; `workspace.js` has 40 and `condition.js` 29 as globals) | Names can collide (`round`, `num`, `$` exist several times; they are safe only because of scoping) | Put each v11 file in an IIFE and export a small `window.rex.<feature>` object |
| 4 | `v12.js` mixes eight concerns in 381 lines: modes/units, break-even, hero, map, chips, circularity, validation/help, saving, phone bar | Hard to change one without reading the rest | Split into `v12-modes.js`, `v12-hero.js`, `v12-map.js`, `v12-save.js` (no build needed) |
| 5 | Two persistence systems (`cases.js` localStorage `casePrefix*` and `v12.js` `rex-v12-session`) | Data about one case lives in two places | One case model that includes the predictions |

### Nice-to-Haves
| # | Suggestion | Rationale |
|---|------------|-----------|
| 1 | Document the script order and why in `index.html` comments | Makes the implicit dependency visible |
| 2 | Pure functions for break-even (`threshold(evaluate, shared, actions, scenario)`) with no DOM reads | Testable without jsdom |

### Dependency Map
```
index.html script order
 data.js ─► model.js ─► app.js (update, evaluate, drawChoices) ◄──────────────┐
                │          │                                                  │ wraps drawChoices
                │          ├─► workspace.js (draw → window.afterDraw?) ◄──────┤ sets afterDraw
                │          ├─► review.js (guard: "Review inputs")  ◄─ text ───┤ reads winner text
                ▼          ▼                                                  │
           condition.js ── replaces component.onchange / reset.onclick ◄──────┤ wraps both again
           cases.js / extensions.js / planUI.js / life.js / portfolio.js      │
                                                                         v12.js
           (all read and write the same DOM inputs by id: p0..p3, healthy, path{i}…)
```
Worrying arrows: v12 → v11 through **displayed text**, and through **re-assigning a handler that another file already replaced**.

### Boundary Crossing Analysis
| Crossing | From -> To | Clean? | Notes |
|----------|-----------|--------|-------|
| Post-render hook | app.js → v12.js (`window.drawChoices`) | Partly | It works, but only one wrapper can be outermost |
| Unit conversion | v12.js → app.js inputs (`p0`, `p1`, `healthy`) | Yes | Capture phase runs before the recalculation; documented in the code |
| Validation state | v12.js ← review.js / app.js (`winner.textContent`) | **No** | Depends on wording |
| Reset / component change | v12.js → condition.js → app.js handlers | **No** | Replacement chain |
| Saving | v12.js → every input by id | Yes | Generic, but only for the active component |

### Verdict Details
- Dependency Direction: PASS (features depend on the core, never the reverse)
- Module Coupling: CONCERNS
- Cohesion: CONCERNS (`v12.js`)
- Layer Boundaries: CONCERNS (text as state)
- Change Propagation: CONCERNS (a wording change ripples into the logic)

---

## 6. Repo Maintainer

**Verdict**: APPROVE WITH CHANGES

### Plan Summary
The repo is clean and small, and its tests pass. It is not yet a repository: there is no git, no LICENSE and no lint. Some conventions drifted between versions: versioned ids and duplicated helpers.

### Files Reviewed
| File | Convention Status | Risk |
|------|------------------|------|
| `README.md` | Good features section; no architecture section | Low |
| `package.json` | 12.0.0, `npm test` | Low |
| `tests/condition.test.js` | 38 checks; contains a developer-machine path | Medium |
| `v12.js`, `v12.css` | Consistent within themselves | Low |
| v9–v11 files | Versioned ids and functions (`setup9`, `draft10`, `guard111`) | Medium |

### Critical Issues (Must Fix)
None.

### Recommendations
| # | Issue | Why | Fix |
|---|-------|-----|-----|
| 1 | No LICENSE | Others can't legally reuse or cite the code; publishing it as open source needs one | MIT or Apache-2.0 |
| 2 | Not under git | No history, no blame, no rollback | `git init`, commit v12 as the baseline |
| 3 | The test falls back to `/tmp/jsdomtest/node_modules/jsdom` | It only works on this one machine | Remove it; `npm install` covers it |
| 4 | `$`, `make`, `num` and `round` are defined in 2–3 files with slightly different behaviour (`round` uses 8 digits in v12 and 10 in condition.js) | Subtle differences and more to maintain | One set in `data.js` |
| 5 | Version numbers baked into ids and names (`circular9`, `life10`, `planner11`, `condition113`, `rex12`) | The names say when something was added, not what it is | Rename when touched (`circularity`, `lca`, `planner`) |
| 6 | No linter or formatter; the code is written minified-style (many statements per line) | Hard to read diffs and review | Prettier + ESLint (`eslint:recommended`, `no-undef` with a globals list) |

### Nice-to-Haves
| # | Suggestion | Rationale |
|---|------------|-----------|
| 1 | Rename `tests/condition.test.js` to `tests/app.test.js` | It now tests far more than the condition mode |
| 2 | CHANGELOG.md with v9 → v12 | Reviewers and PhD committees can see the progression |
| 3 | `.editorconfig` | Consistent whitespace |
| 4 | GitHub Actions running `npm test` | Keeps the regression numbers honest |

### Convention Compliance Checklist
| Convention | Status | Notes |
|-----------|--------|-------|
| File placement | ✓ | Flat; fine for this size |
| Naming conventions | ~ | Versioned names (R5) |
| Barrel exports | n/a | No modules |
| Import ordering | n/a | Script order in `index.html` |
| Type imports separated | n/a | No TypeScript |
| Path aliases used | n/a | |
| No dead code left | ~ | The v11.3 "Estimate from condition" button is hidden, not removed; `condOn` checkbox is hidden |
| Structured logging | ~ | Only 2 `console.error`; no logger (acceptable here) |
| No lint suppressions | ✓ | No linter at all |
| CLAUDE.md / contributor notes | ✗ | No architecture note |

### Reuse Opportunities
- `downloadJSON` in `extensions.js` and the download in `pilot.js` do the same thing as the Save case code in `v12.js`. Use one helper.
- `curveChart` (analysis.js) and `mapSVG` (v12.js) both build SVG strings with axis code. A shared axis helper would make the chart colours consistent too (C3).

### Verdict Details
- File Organization: PASS
- Naming Consistency: CONCERNS
- Import Hygiene: PASS (n/a)
- Code Reuse: CONCERNS
- Lint Compliance: CONCERNS (no lint)

---

## 7. Production Readiness

**Verdict**: APPROVE WITH CHANGES

### Plan Summary
The tool is a static page with no network calls, so very little can break at the server. The risks are:
- a wrong or missing result shown without any warning (C1, C2)
- work saved only partly: only the active component
- errors that only reach the console

### Files Reviewed
| File | Production Role | Risk |
|------|----------------|------|
| `index.html` + 19 scripts | The whole app, served as static files | Low |
| `v12.js` save/restore/autosave | User data persistence | Medium |
| `cases.js` | v11 prediction storage | Low |
| `extensions.js` | Twin snapshot import (2 MB limit, identity checks) | Low |

### Critical Issues (Must Fix)
None beyond C1/C2 (listed in the master table).

### Recommendations
| # | Issue | Why | Fix |
|---|-------|-----|-----|
| 1 | Errors inside the post-render steps are caught and only logged (`console.error`) | If `hero()` fails, the user sees an old headline and no warning | Show a notice; keep the console log |
| 2 | Save/restore covers only the active component | Partial data loss on reopening | Save every component's state |
| 3 | Restore accepts only `schema === 'rex-case-v12'` | A future v13 file can't open in v12, and v13 needs a migration plan | Add `version` and a `migrate(s)` step now, while there is only one version |
| 4 | Autosave uses one key for every tab | With two tabs open, the last one to save overwrites the other | `storage` event listener, or a key per tab with a "recent cases" list |
| 5 | "Save case" can't download inside the claude.ai preview (the sandbox blocks downloads) | Users of the preview think saving is broken | Detect the failure and show "Saving files isn't available in this preview; your work is autosaved" |

### Nice-to-Haves
| # | Suggestion | Rationale |
|---|------------|-----------|
| 1 | `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; style-src 'self' 'unsafe-inline'">` | Hardens the page once it is hosted |
| 2 | Show a version and build date in the footer | Users can say which version gave a result |
| 3 | An "Export all my saved data" button | The browser's storage can be cleared without warning |

### Failure Mode Analysis
| Scenario | What Fails | User Impact | Recovery | Handled? |
|----------|-----------|-------------|----------|----------|
| Scenario switch in Unknown mode | Cached thresholds | Wrong break-even in the headline | Edit any input | **No** (C1) |
| Unknown mode, user reads the tables | p1 = 0 everywhere | Misleading "Dominated" | None | **No** (C2) |
| Browser blocks localStorage (private mode, iframe) | Autosave, v11 cases | No "continue" offer | Save case file | Yes (try/catch) |
| Storage quota full | Autosave write | Silent: the latest edits aren't saved | Save case file | Partly (silent) |
| User opens a non-JSON file | `JSON.parse` | Raw parser message | Pick another file | Partly |
| v13 case opened in v12 | Schema check | "Not a RE-X 12 case" | None | Partly |
| Exception in hero/map/validate | Post-render steps | Old headline, no warning | Reload | **No** |
| Opened from `file://` | Nothing; classic scripts work | – | – | Yes |
| Two tabs | Autosave | One tab's work overwritten | Save case file | No |
| Download blocked (preview sandbox) | Save case | Nothing downloads, notice says "saved" | Autosave | **No** |

### Environment Checklist
| Concern | Dev | Prod | Gap? |
|---------|-----|------|------|
| File paths | Relative script and style paths | Same on GitHub Pages | No |
| Network | None (only DOI links) | None | No |
| Permissions | localStorage, downloads | Sandboxed iframes block downloads | **Yes** (rec. 5) |
| Config | None | None | No |
| Build output | No build | Copy the folder | No; but the tests carry a dev-only path |

### Verdict Details
- E2E Flow: PASS
- Error Recovery: CONCERNS (silent failures)
- Data Integrity: CONCERNS (one component per case, shared autosave key)
- Environment Parity: PASS
- Observability: CONCERNS (console only)

---

## 8. DX Engineer

**Verdict**: APPROVE WITH CHANGES

### Plan Summary
"Developer" here means two groups:
- the engineer or researcher using the tool, who wants fast, precise feedback
- whoever extends the code: Mohib, a co-author, or a future student

### Files Reviewed
| File | DX Role | Risk |
|------|---------|------|
| `v12.js` | Error, notice and help text | Medium |
| `review.js`, `app.js` | The "Review inputs" message | Medium |
| `README.md`, `package.json`, `tests/` | Onboarding for contributors | Medium |

### Critical Issues (Must Fix)
None.

### Recommendations
| # | Issue | Why | Fix |
|---|-------|-----|-----|
| 1 | "Review inputs: Use finite positive hours, price and emissions factor, and nonnegative excess fuel." doesn't say which field is wrong when that field isn't on screen | You have to check four fields across steps | Name the field and step; link to it |
| 2 | The open-file error shows the raw parser message ("Unexpected token … in JSON at position 0") | Not actionable | "This file isn't a case file (not valid JSON)." |
| 3 | Adding a component or indicator isn't documented: you have to read `data.js` positional rows and `condition.js` `indicators` | This is the main thing someone extending the tool will do | README section: "Add a component in 4 steps" with the row layout |
| 4 | No keyboard route for the frequent actions (switch step, recalculate, save) | Analysts who run many scenarios use the mouse for everything | `Alt+1..5` for steps, `Ctrl+S` for Save case (shown in a tooltip) |

### Nice-to-Haves
| # | Suggestion | Rationale |
|---|------------|-----------|
| 1 | A URL hash with the main inputs (`#c=DPF&u=km&d=80000…`) | Shareable scenarios without a file |
| 2 | `npm run serve` (e.g. `npx serve .`) | One command to open it locally |
| 3 | Copy-results-as-CSV next to the results table | Pasting results into thesis or paper tables |

### Error Message Audit
| Error Scenario | Current Message | What Developer Needs | Suggested Message |
|---------------|----------------|---------------------|-------------------|
| Invalid price, edited from Decision | "Review inputs" + "Use finite positive hours, price and emissions factor, and nonnegative excess fuel." | Which field, where | "Diesel price is missing or negative (Setup). [Go to field]" |
| Hours ≤ 0 (field visible) | "Enter the hours to assess (more than 0)." | ✓ | Keep |
| Limit ≤ as-new | "The limit must be above the as-new value." | The values | "The service limit (2.0 kPa) must be above the as-new value (3.5 kPa)." |
| Wrong file type opened | "Could not open "x": Unexpected token …" | What kind of file is expected | "x isn't a RE-X case file. Open a .json file saved with Save case." |
| Case from another version | "This file is not a RE-X 12 case." | Which version it is | "This case was saved by RE-X 11.3. This version opens RE-X 12 cases." |
| Twin component mismatch | "Select the matching component type in Operator before importing." | ✓ which one | "This snapshot is for EGR. Switch to EGR, then import again." |
| Save case blocked by the sandbox | "Case file saved to your downloads" (wrong) | The truth | "Saving files isn't available here. Your work is autosaved in this browser." |

### Developer Journey
- **First use:** an example gives an answer at once; the modes are explained in place. Good.
- **Daily use:** autosave and restore work. Friction comes from "Review inputs" with no pointer, from mouse-only step switching, and from being able to keep only one component per case.
- **Power use / extending:** you have to learn the positional arrays, the script order and the handler chain from the code. Nothing documents them. This is the biggest DX gap for co-authors.

### Verdict Details
- Error Quality: CONCERNS
- Defaults & Config: PASS (sensible defaults; km speed default 80 km/h)
- Keyboard Experience: CONCERNS
- Discoverability: PASS
- Workflow Integration: CONCERNS (no CSV copy, no shareable link)

---

## 9. Performance Engineer

**Verdict**: APPROVE

### Plan Summary
v12 adds post-render work, a debounced break-even search and debounced autosave. Nothing accumulates over a long session.

### Files Reviewed
| File | Performance Role | Risk |
|------|-----------------|------|
| `app.js` | Full recalculation on each input | Medium |
| `v12.js` | Post-render steps, break-even bisection, autosave | Low |
| `extensions.js`/`planner.js` | Monte Carlo and planner (pre-existing, main thread) | Medium |

### Critical Issues (Must Fix)
None.

### Recommendations
| # | Issue | File(s) | Why | Fix |
|---|-------|---------|-----|-----|
| 1 | Full recalculation and re-render on every keystroke (41–53 ms in jsdom, probably 10–25 ms in Chrome) | `app.js` | Typing can feel sticky on slow laptops and phones | Debounce `input` by about 120 ms; recalculate at once on `change` |
| 2 | `help()` scans every label and table header after each update | `v12.js` | Repeated full-document query (about 2,900 nodes) | Run it after structural changes only |
| 3 | Monte Carlo and planner run on the main thread | `extensions.js`, `planner.js` | Large draws freeze the page (pre-existing) | Web Worker; the model is pure arithmetic and easy to move |

### Nice-to-Haves
| # | Suggestion | Rationale |
|---|------------|-----------|
| 1 | Compare the saved snapshot with the last write before writing | Skips about 10 KB of identical writes |
| 2 | `content-visibility:auto` on the Engineering/Research pages | Faster first paint; 706 inputs are in the DOM at start |

### Resource Budget
| Resource | Current | After Plan | Concern? |
|----------|---------|-----------|----------|
| Recalculations per keystroke | 1 full `evaluate` + render | Same, plus post-render steps | Low |
| Event listeners added | v11: 4 document-level | v12: +3 document-level (2 input, 1 change), +1 IntersectionObserver | No (added once) |
| Memory growth per hour | ≈0 (30 edits → 0 new DOM nodes) | ≈0 | No |
| Startup time impact | v11 baseline | +1 `update()`, `quickCirc`, `help` (~50–80 ms) | No |
| Bundle size impact | ≈270 KB | +≈30 KB (`v12.js` + `v12.css`), no dependencies | No |
| Storage | v11 cases | +1 key, ≈10 KB per save, debounced 700 ms | No |
| Break-even search | – | ≈4 ms per threshold; ≈20 ms for all in Unknown mode, debounced 140 ms | No |

### Hot Path Analysis
The hot path is `input → update() → evaluate() → drawChoices() → post-render`. `evaluate()` is linear in the number of options (6) and the trajectory points. The DOM writes rebuild the table and bars through `innerHTML`, which is the larger cost. The break-even bisection (28 iterations after a bracketing loop) runs only after typing settles. Its cache is the source of C1, but the search is cheap enough to run without a cache. Nothing in the hot path does I/O. `localStorage` writes are debounced and run outside the render path.

### Verdict Details
- Memory Management: PASS
- I/O Patterns: PASS
- Startup Impact: PASS
- Long-Session Stability: PASS
- Main-thread blocking: CONCERNS (pre-existing Monte Carlo)

---

## 10. Accessibility Engineer

**Verdict**: APPROVE WITH CHANGES

### Plan Summary
v12 adds custom selectors, a live headline, inline errors, help buttons, an SVG map, chips and a sticky bar. The basics are present: there are labels, `main` and `nav` landmarks, `aria-invalid`, `aria-expanded` on help, and `role=img` charts. Problems remain with the radio pattern, error association, chart contrast and screen-reader noise.

### Files Reviewed
| File | A11y Role | Risk |
|------|----------|------|
| `v12.js` | Segments, errors, help, map, notices, sticky bar | Medium |
| `index.html` | Landmarks, labels, 12 live regions | Medium |
| `analysis.js` | Chart colours and labels | High (C3) |
| `v12.css` | Focus, contrast, reduced motion | Medium |

### Critical Issues (Must Fix)
| # | Issue | WCAG Criterion | File(s) | Impact | Fix |
|---|-------|---------------|---------|--------|-----|
| 1 | Main chart line 2.79:1 against the dark surface | 1.4.11 Non-text Contrast (AA) | `analysis.js` | Low-vision users in dark mode can't follow the series | Themed stroke tokens (≥3:1 on both surfaces) |

### Recommendations
| # | Issue | WCAG Criterion | Fix |
|---|-------|---------------|-----|
| 1 | `role=radio` buttons have no arrow-key handling and no roving `tabindex` (probe: all `tabindex` null, so every option is a Tab stop) | 4.1.2 Name, Role, Value; ARIA radio pattern | Switch to `aria-pressed` toggle buttons, or add arrow keys plus `tabindex` 0 on the checked option and −1 on the others |
| 2 | Error text isn't linked to its field (`aria-describedby` is null; only `aria-invalid`) | 3.3.1 Error Identification, 1.3.1 | Give each error an id and link it with `aria-describedby` |
| 3 | 12 live regions; the hero is announced on each recalculation and again when the break-even sentence is added | 4.1.3 Status Messages (noise) | One polite region for the hero; write the description once; leave the panels silent |
| 4 | The map SVG has a `<title>` but no data alternative | 1.1.1 Non-text Content | A hidden table of option, cost and CO₂ and whether each is efficient |
| 5 | The "?" button sits inside `<label>`, so the field's accessible name becomes "Hours to assess ?" | 2.5.3 Label in Name / clarity | Move the button outside the label, or `aria-labelledby` pointing to a span with only the label text |

### Nice-to-Haves
| # | Suggestion | Rationale |
|---|------------|-----------|
| 1 | A themed `:focus-visible` ring | The browser default is weak on teal buttons |
| 2 | Move focus into the notice when it offers Undo or Restore | The keyboard user otherwise doesn't know the option exists |
| 3 | A skip link to the headline | 706 controls on the page |
| 4 | Text "efficient" / "dominated" next to the map point labels, not only fill and grey | Colour isn't the only cue |

### Keyboard Navigation Walkthrough
| Step | Action | Expected Focus | Expected Announcement | Handled? |
|------|--------|---------------|----------------------|---------------|
| 1 | Tab from the top | Workspace buttons Operator/Engineering/Research | "Operator, toggle button, pressed" | ✓ |
| 2 | Tab to the step bar | "1 Setup" | "Setup, current step" | ✓ (`aria-current`) |
| 3 | Tab into the mode selector | "Measured" | "Measured, radio, checked, 1 of 3" | ✓ announcement |
| 4 | Press → (expected for a radio) | "From condition", selected | "From condition, checked, 2 of 3" | **✗** nothing happens; Tab moves on instead |
| 5 | Enter a negative hours value, Tab away | Next field | "Invalid entry", then the reason | **~** "invalid", no reason |
| 6 | Press "?" on a label | Same button | "expanded" + definition | ✓ (`aria-expanded`; definition after the button) |
| 7 | Click Reset → notice with Undo | Focus stays on Reset | "Reset to example defaults" (status) | ~ announced, but Undo needs a long Tab search |
| 8 | Phone sticky bar | Button | Headline text | ✓ |
| 9 | Trade-off map | Not focusable | Map title only | ~ no data alternative |

### ARIA Checklist
| Element | Role | Label | States | Keyboard | Notes |
|---------|------|-------|--------|----------|-------|
| Mode/unit selectors | radiogroup / radio | ✓ group label | `aria-checked` ✓ | ✗ no arrows | Use `aria-pressed` |
| Workspace switch | button | ✓ | `aria-pressed` ✓ | ✓ | |
| Step bar | button | ✓ | `aria-current` ✓ | ✓ | |
| Help "?" | button | "What is …?" ✓ | `aria-expanded` ✓ | ✓ | Inside the label (rec. 5) |
| Inline error | small text | n/a | `aria-invalid` on the input ✓ | n/a | Needs `aria-describedby` |
| Hero | section, live polite | heading ✓ | n/a | n/a | Double announcement |
| Notice | role=status | n/a | n/a | buttons ✓ | No focus move for actions |
| Trade-off map | img | `<title>` ✓ | n/a | n/a | No data alternative |
| Curve charts | img | `aria-label` = title ✓ | n/a | n/a | Contrast in dark mode (C3) |
| Evidence chip | span | `aria-label` ✓ | n/a | n/a | Tooltip only on hover |
| Quick circularity cells | input | `aria-label` "Option · massPct" | n/a | ✓ | The key name `massPct` is read aloud; use words |

### Verdict Details
- Screen Reader Compatibility: CONCERNS (noise, map alternative, error association)
- Keyboard Navigation: CONCERNS (radio arrows)
- Focus Management: CONCERNS (notice actions)
- Color Contrast: CONCERNS (C3; all text pairs pass AA: light text 4.6–6.5:1, dark text 6.5–12.7:1)
- Motion Sensitivity: PASS (`prefers-reduced-motion` handled; nothing else animates)
