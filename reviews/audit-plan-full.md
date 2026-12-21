# Full Spectrum Audit: RE-X 13 · DPF Life policy

**Date**: 21 December 2026
**Mode**: Repo changes (no git history; scope = files added or edited for v13)
**Source**: `v13model.js` (364 lines, new), `v13.js` (155, new), `v13.css` (55, new), `tests/v13.test.js` (107, new); edits to `workspace.js` (page list, views, refresh hook, brand, extras button), `app.js` and `index.html` (wording, section, includes), `README.md`, `package.json`
**Lenses Run**: 9/10
**Lenses Skipped**: Backend Engineer (no server, Rust or Tauri code; the tool is static browser files)

The v12.1 audit is kept as `reviews/audit-plan-full-v12.1.md`.

Every critical issue below was confirmed by running the code or reading the exact line, not inferred. Quick probes: 2,000 parameter draws through `sample()`; `run({maxCleans:5})`; `run({refurbRho:150})`; a grep of `aria-live`, `fromSetup` and the save snapshot in `v12.js`.

---

## Master Verdict: APPROVE WITH CHANGES

The model is sound where it matters most: the backward induction is provably no worse than every rule on 15 random inputs, probability is conserved, and limits hold for the default ranges. The page reads well in light and dark themes. Five issues need fixing before the numbers are shown to anyone:

- the uncertainty test biases its own draws;
- out-of-range inputs silently break the cleaning cap;
- one sentence states a finding that was never computed;
- a stale uncertainty run can overwrite fresh results;
- the whole output area is a live region that floods screen readers.

All five are small, local fixes.

## Verdict by Lens

| # | Lens | Verdict | Critical | Recommendations |
|---|------|---------|----------|-----------------|
| 1 | Design Engineer | APPROVE WITH CHANGES | 0 | 3 |
| 2 | UX Engineer | APPROVE WITH CHANGES | 1 | 5 |
| 3 | Frontend Engineer | APPROVE WITH CHANGES | 1 | 3 |
| 4 | Backend Engineer | Skipped | — | — |
| 5 | Structural Engineer | APPROVE WITH CHANGES | 0 | 4 |
| 6 | Repo Maintainer | APPROVE WITH CHANGES | 0 | 4 |
| 7 | Production Readiness | APPROVE WITH CHANGES | 2 | 4 |
| 8 | DX Engineer | APPROVE WITH CHANGES | 0 | 3 |
| 9 | Performance Engineer | APPROVE | 0 | 2 |
| 10 | Accessibility Engineer | APPROVE WITH CHANGES | 1 | 3 |

## All Critical Issues (Must Fix)

| # | Issue | Lens(es) | File(s) | Impact | Fix |
|---|-------|----------|---------|--------|-----|
| C1 | **Uncertainty draws pile up at range edges.** `sample()` draws A/B values as ±10%/±30% around the default and C values as ×/÷1.6, then clamps to the evidence range. Several defaults sit on a range edge. Measured over 2,000 draws: the CO₂e factor is exactly 3.24 in 50.5% of draws and below it in the rest; thermal-clean recovery is clamped to 70% in 8.7% and to 96% in 17.4%; cleanings-before-retirement is 3 in 63%. | Production, Structural | `v13model.js` `sample()` | P10/P90 and "best in % of draws" are biased and have false spikes. Values with one-sided ranges (CO₂e factor, blocked-filter penalty, regeneration multiplier) can only move one way. | When a range is given, draw a triangular (lo, default, hi) for A/B, and a truncated lognormal by resampling for C, never clamping. Leave a value fixed when the default is the whole range (e.g. CO₂e factor if only 3.24 is defensible) or treat 2.68 as a separate switch. |
| C2 | **Input limits not enforced, so results break silently.** `validate()` only checks ≥ 0. With cleanings-before-retirement = 5, the state counter stops at 3 (`NM=4`) while feasibility still allows cleaning: 342 states clean again at "3 cleanings" with the effect frozen, i.e. unlimited cleaning. Recovery of 150% is accepted and lowers the total. Percent fields (recoveries, metal share, power levels, baked-in ash) have no upper bound. | Production, DX, UX | `v13.js` `validate()`; `v13model.js` `post()`, `feasible()` | Wrong plans with no warning: the main promise "at most three cleanings" is broken by one typed digit. | Add per-field max: percentages ≤ 100, `maxCleans` integer 0–3 (state-space limit; say so in the hint), `level1` < `level2` ≤ 160, `cleanableR` ≤ 80. Use the existing `.invalid` + message path. Clamp defensively in `run()` too. |
| C3 | **A sentence states a finding that was never computed.** The uncertainty note ends "Where another strategy wins, it wins on values far from the central case." Nothing in the code checks that. | UX, Production | `v13.js` `uncertainty()` | An unsupported claim in a research tool, shown next to real numbers. | Delete the sentence, or compute it: for draws where the best plan loses, report the parameters furthest from their defaults (rank by normalised distance) and state those. |
| C4 | **A stale uncertainty run can overwrite newer results.** `uncertainty()` captures `res=last` and keeps stepping with `setTimeout`. If inputs change mid-run, `compute()` clears the table, but the old loop finishes and writes results for the old inputs. | Frontend, Production | `v13.js` `uncertainty()`, `compute()` | The table shows uncertainty for inputs that are no longer on screen, with "Done" status. | Keep a run token: `const token=++runId`; stop stepping when `token!==runId`; increment `runId` in `compute()`; re-enable the button. |
| C5 | **The whole output area is a live region.** `.v13out` has `aria-live="polite"`, and it holds five tables, the chart text and the map. Every recompute (each pause in typing) replaces them. | Accessibility | `v13.js` (output wrapper) | Screen-reader users hear the full tables after every edit, so the page is close to unusable for them. | Remove `aria-live` from `.v13out`. Add one `role="status"` line inside the answer ("Now: Thermal clean. Best plan €6,160.") and update only that. |

## Cross-Cutting Concerns

| Concern | Flagged By | Root Cause | Unified Fix |
|---------|-----------|------------|-------------|
| Input domain not defined in one place | Production, DX, UX, Structural | `PARAMS` holds an evidence range but no hard min/max; `validate()` re-lists positive-only keys by hand | Add `min`/`max` (hard limits) to each `PARAMS` tuple next to the evidence `range`; `validate()`, `sample()` and the `<input min max>` attributes all read from it |
| Uncertainty logic exists twice | Structural, Repo, Frontend | The UI re-implements draws, quantiles, "best in" and "beat" counts instead of using `M.uncertainty()`; only the model version is tested | Make the model expose a step-wise runner (`uncertaintyStart(res,draws,seed)` returning `{step(n), result()}`); the UI calls `step(10)` per tick and renders `result()` |
| Headline gaps rely on one assumed value | UX, Design | "€58,055 less than running to the derate limit" is mostly lost output at the assumed €100 per machine hour (2,398 derate hours) | Split strategy totals into fuel, services, lost output and externalities (a stacked bar or columns). Word the headline as "…mostly lost output at €100/h" when output loss is over half the gap |
| Setup prices overwrite Life-policy prices | UX, Production | `refresh()` runs `fromSetup()` on every visit, so a price typed on the Life policy page is replaced next time | Mirror Setup explicitly: show diesel price and CO₂e factor as "from Setup" with an edit link, or sync only while the field is untouched (`dataset.dirty`) |

## All Recommendations

| # | Recommendation | Lens | File(s) | Fix |
|---|---------------|------|---------|-----|
| R1 | Chart text becomes unreadable on phones: fixed `viewBox` 1000 wide, 13 px text, scaled to ~330 px shows ~4–5 px labels (by arithmetic, not yet seen on a phone) | Design, A11y | `v13.js` `chart()` | Size `W` from the container's `clientWidth` at render, or put axis labels in HTML |
| R2 | Split strategy totals into parts (fuel, services, lost output, carbon, NOx) | UX, Design | `v13.js` `render()` | Columns or a stacked bar; the headline names the dominant part |
| R3 | "Soot fault chance per interval" is scaled by `L/1500` in the code, so it is really per 1,500 h | Production, DX | `v13model.js` `kernel()`, `PARAMS` | Rename to "per 1,500 h" or scale by `P.epochH` |
| R4 | The "Thesis rule" omits the thesis feasibility thresholds (gap ≥ 1,500/3,000 h, penalty ≥ 0.35–0.75 p_max) | UX, Structural | `v13model.js` `rulePolicy('myopic')` | Rename "One-interval CO₂e rule (thesis-style)" or add the thesis thresholds as an option |
| R5 | When ash-left-after-clean > ash-now, the code silently raises ash-now | UX | `v13.js` `compute()` | Show "Ash now raised to the baked-in level" or flag the field |
| R6 | Column heads say "0 h, 1,500 h…" but these are engine hours when "Engine hours now" > 0 | UX | `v13.js` `map()`, `chart()` | Head the map "Engine hours at inspection"; axis "Engine hours" |
| R7 | "Restore research defaults" resets diesel price to €1.20 even when Setup has another price | UX | `v13.js` reset handler | Call `fromSetup()` after resetting |
| R8 | Grade badges are inside the `<label>`, so the accessible name becomes "Engine fuel use, healthy A"; the meaning is only in a hover `title` | A11y | `v13.js` `field()` | `aria-hidden="true"` on the badge, plus an `aria-describedby` text "Evidence grade A: measured on matching engines…" |
| R9 | Invalid fields get `.invalid` but no `aria-invalid` and no link to the message | A11y, DX | `v13.js` `validate()` | Set `aria-invalid="true"` and add `aria-describedby` to the error line, mirroring v12's `mark()` |
| R10 | Column headers lack `scope="col"`; tables have no caption | A11y | `v13.js` | Add `scope="col"`, and `aria-labelledby` pointing at each h3 |
| R11 | Life plan is missing from the decision report and the JSON twin export | Production, Structural | `audit.js`, `extensions.js` | Add "Life policy" to the report (now action, plan, strategies) and an `rexLifePolicy` block to the export |
| R12 | Page index 8 is hard-coded in three places (`views`, layout `wide`, refresh hook) and in `go(1,8)` | Structural, Repo | `workspace.js` | Look up by name: `pages[1][1].indexOf('Life policy')` |
| R13 | v13.js reads v12 globals (`active`, `#p2`, `#p3`) implicitly | Structural | `v13.js` | Read through one adapter (`window.rexWorkspace` already exists) with a fallback |
| R14 | Dead variable `r` in `uncertainty()` (v13.js); `SINTER` is the only upper-case arrow function | Repo | `v13.js`, `v13model.js` | Remove `r`; rename `sinterSteps` |
| R15 | Model compute runs at page load for every visitor (~90 ms), even if Life policy is never opened | Performance | `v13.js` init | Compute on first `refresh()` |
| R16 | Answer panel hard-codes `#113b43` instead of the hero token | Design | `v13.css` | Reuse the `.hero` background variable |
| R17 | The research report's PM2.5 price is not used; a cracked filter (PM) is only a feasibility flag | Production | `v13model.js` | State "PM not counted" in How it works, or add a cracked-filter fault with PM damage |
| R18 | The specification items not yet built (EVPI, cost–CO₂e Pareto scan, US/EU jurisdiction switch, component interactions) are not listed anywhere | Structural, DX | `README.md` | Add a "Not yet in v13" list |
| R19 | Tests cover the model and page, but not the input-limit, sampling and stale-run cases above | Repo | `tests/v13.test.js` | Add tests for C1–C5 |

---

# Lens Reports

---

## 1. Design Engineer

**Verdict**: APPROVE WITH CHANGES

### Plan Summary
A new full-width Engineering page: dark answer panel, two input fieldsets, a fold with every model value beside its grade and source, two tables, a step-line chart, a colour-coded plan map and an uncertainty table.

### Files Reviewed
| File | Visual Role | Risk |
|------|-------------|------|
| `v13.css` | All page styles, map colours, dark rules | Medium |
| `v13.js` | Markup and SVG chart | Medium |
| `v12.css` | Tokens reused: `--series-*`, `--chart-*`, `.grade`, `.gA–gF` | Low |

### Critical Issues
None.

### Recommendations
| # | Issue | File(s) | Why | Fix |
|---|-------|---------|-----|-----|
| D1 | Chart labels shrink to ~4–5 px on phones (fixed 1000-wide viewBox) | `v13.js` | Unreadable axis on mobile | Width-aware SVG or HTML labels (R1) |
| D2 | Strategy totals are single numbers; the biggest driver (lost output) is invisible | `v13.js` | The visual hierarchy hides the reason | Stacked parts (R2) |
| D3 | Answer panel colour hard-coded | `v13.css` | Two sources for the same dark teal | Reuse the hero token (R16) |

### Nice-to-Haves
| # | Suggestion | Rationale |
|---|------------|-----------|
| D4 | Mark the current state's row and column on the plan map | Lets the user find "you are here" at a glance |
| D5 | A small sparkline of expected ash per inspection in the answer panel | Shows the plan's rhythm without reading the table |

### Design System Compliance
Grades reuse `.grade gA–gE` and chart series reuse `--series-1/2` and `--chart-axis`. Dark-theme paths needed a higher-specificity rule because v12 forces `svg.chart path` to grey; that is fixed, and a test guards it. The map palette (five greens and oranges) is new but follows the light/dark pairs of the grade chips; contrast checked: Keep 5.9:1, Thermal ≥ 7:1, Reman ≥ 6:1, New ≥ 6:1 (light); dark pairs ≥ 6:1. Spacing follows the box/fieldset rhythm of v12.

### Visual State Coverage
| Component/Element | Hover | Focus | Active | Disabled | Loading | Empty | Error | Dark Mode |
|-------------------|-------|-------|--------|----------|---------|-------|-------|-----------|
| Inputs | ✓ (v12) | ✓ (v12 ring) | — | — | — | ✓ defaults | ✓ `.invalid` + message | ✓ |
| Answer panel | — | — | — | — | ✗ none (compute is fast) | — | ✓ "Check the inputs" | ✓ |
| Strategy / now tables | — | — | — | — | — | — | — | ✓ |
| Chart | — | — | — | — | — | — | — | ✓ (fixed) |
| Plan map | ✓ title | — | — | — | — | ✓ "·" below baked-in ash | — | ✓ |
| Uncertainty button | ✓ | ✓ | — | ✓ while running | ✓ "n of 200" | ✓ empty table | — | ✓ |
| Other component | — | — | — | — | — | ✓ coverage note | — | ✓ |

### Verdict Details
- Design Token Fidelity: PASS (one hard-coded panel colour)
- Visual State Coverage: PASS
- Dark Mode Parity: PASS
- Animation Quality: PASS (none)
- Visual Consistency: CONCERNS (mobile chart)

---

## 2. UX Engineer

**Verdict**: APPROVE WITH CHANGES

### Plan Summary
An engineer opens Engineering → Life policy (or "Plan the filter over its life" from Decision), sets the filter's current state, and reads what to do now, the likely plan, how it compares with simpler strategies, and how robust that is.

### User Journey Map
| Step | What happens | Status |
|------|--------------|--------|
| 1 Find the page | Tab "Life policy" + button on Decision results | OK |
| 2 Enter state | Engine hours, ash %, cleanings, baked-in ash, cracked flag | OK, but baked-in > ash is silently corrected (WARN) |
| 3 Choose objective | Three modes in one select | OK |
| 4 Read the answer | "Now: Keep running" + likely plan + € gaps | WARN: the gap to run-to-limit is mostly an assumed €/h, not stated |
| 5 Check alternatives | "Choice now" table and strategy table | OK |
| 6 Explore | Plan map with history selectors | OK; columns are engine hours, but the header doesn't say so (WARN) |
| 7 Test robustness | 200 draws | FAIL: one sentence is not computed (C3); a stale run can overwrite (C4) |
| 8 Adjust assumptions | Fold with every value, grade and source | WARN: no hard limits (C2); prices re-sync from Setup on each visit |
| 9 Leave and return | Inputs restored by v12 session save | WARN: diesel price and CO₂e factor overwritten from Setup |

### Critical Issues
| # | Issue | Step | Impact on User | Fix |
|---|-------|------|----------------|-----|
| U1 | Uncomputed sentence in the uncertainty note | 7 | User reads a conclusion with no basis | Delete or compute (C3) |

### Recommendations
| # | Issue | Impact | Fix |
|---|-------|--------|-----|
| U2 | Headline gap to "run to the derate limit" is dominated by lost output at €100/h | Overstates the case for planning when output is worth less | Split parts; name the driver (R2) |
| U3 | Setup prices overwrite Life-policy edits | Edits vanish | Mirror explicitly or dirty-flag |
| U4 | Silent baked-in > ash correction | User doesn't know the input changed | Show a line |
| U5 | "Thesis rule" label over-claims | Suggests a faithful thesis replica | Rename or add thresholds (R4) |
| U6 | Engine-hour columns not labelled as such | Confusion when engine hours now > 0 | Label (R6) |

### Nice-to-Haves
| # | Suggestion | Rationale |
|---|------------|-----------|
| U7 | "Use this filter's reading" button from v12 condition mode (DPF ΔP/ash) | Saves retyping the state |
| U8 | Show the next inspection's trigger ("clean if ash ≥ 60%") under the answer | Turns the map into an instruction |

### Interaction Consistency Check
Consistent with v12: same box/fieldset style, the same `.invalid` styling, folds for detail, and recompute on input with no Run button (v12 also recomputes live). It deviates in error handling: v12 lists fields to fix with links (`fixList`), v13 lists names only.

### Verdict Details
- Discoverability: PASS
- Flow Completeness: PASS
- Error Recovery: CONCERNS (no hard limits, no field links)
- Feedback & Status: CONCERNS (stale uncertainty)
- Consistency: PASS

---

## 3. Frontend Engineer

**Verdict**: APPROVE WITH CHANGES

(Plain JS, no React, Zustand or TypeScript. The lens was applied to DOM rendering, state, events and async.)

### Plan Summary
`v13.js` is a self-contained IIFE: it builds the page as HTML strings, keeps `last` (the latest run), recomputes with a 150 ms debounce, and runs uncertainty in `setTimeout` slices.

### Files Reviewed
| File | Frontend Role | Risk |
|------|--------------|------|
| `v13.js` | Page build, events, render, async uncertainty | Medium |
| `workspace.js` | Page registration and refresh hook | Low |

### Critical Issues
| # | Issue | File(s) | Why It Breaks | Code Fix |
|---|-------|---------|---------------|----------|
| F1 | Stale async uncertainty overwrites | `v13.js` | Closure keeps the old `res`; no cancellation | `let runId=0;` in `compute()` `runId++`; in `step()` `if(token!==runId){btn.disabled=false;return}` (C4) |

### Recommendations
| # | Issue | File(s) | Why | Fix |
|---|-------|---------|-----|-----|
| F2 | Duplicate uncertainty logic (draw loop, quantile, best/beat counts) | `v13.js` | Two code paths; only the model one is tested | Step-wise runner in the model |
| F3 | All values are escaped with `esc()`; numbers are generated. OK. But `innerHTML` rebuilds whole tables per keystroke | `v13.js` | Loses focus/scroll inside tables (none are focusable now; fine), and drives the live-region flood | Keep, but drop `aria-live` (C5) |
| F4 | `compute()` runs at load while the page is hidden | `v13.js` | ~90 ms on every page load | Lazy init (R15) |

### Nice-to-Haves
| # | Suggestion | Rationale |
|---|------------|-----------|
| F5 | Move the DP into a Web Worker if horizons grow (40 epochs ≈ 0.5 s) | Keeps typing smooth |

### Render Path Analysis
input → `schedule()` (150 ms debounce) → `compute()` → `M.run()` (~90 ms: kernels, DP over 2,244 states × 7 epochs, 5 forward evaluations) → `render()` rebuilds answer, two tables, chart and map via `innerHTML`. The map selects re-render only the map. Uncertainty is user-triggered, 10 draws per tick, ~12 ms per draw.

### Type Safety Assessment
No types. Inputs go through `parseFloat`; `validate()` catches NaN and negatives but not upper bounds (C2). `PARAMS` positional tuples are easy to misalign; named objects would be safer.

### Verdict Details
- Component Architecture: PASS
- State Management: CONCERNS (stale async)
- Type Safety: CONCERNS (bounds)
- Rendering Performance: PASS
- Bundle Impact: PASS (+24 KB unminified, no dependencies)

---

## 4. Backend Engineer

**Skipped**: no Rust, Tauri, server or IPC code. The tool is static files.

---

## 5. Structural Engineer

**Verdict**: APPROVE WITH CHANGES

### Plan Summary
A new pure model module (`v13model.js`, UMD: `window.rex13` / `module.exports`), a page module depending on it, and three small hooks into the v12 workspace.

### Files Reviewed
| File | Structural Role | Layer | Risk |
|------|----------------|-------|------|
| `v13model.js` | Domain model, no DOM | Model | Low |
| `v13.js` | View/controller | Page | Medium |
| `workspace.js` | Navigation shell | Shell | Low |
| `index.html` | Composition, script order | Shell | Low |

### Critical Issues
None.

### Recommendations
| # | Issue | Why | Fix |
|---|-------|-----|-----|
| S1 | Hard limits not in the parameter table | Three places decide validity | `min/max` in `PARAMS` |
| S2 | Uncertainty duplicated in the page | Logic in the view layer | Step-wise runner in the model |
| S3 | Magic page index 8 | Inserting a page earlier breaks four call sites | Look up by name (R12) |
| S4 | Implicit reads of v12 globals | Hidden coupling | One adapter (R13) |

### Nice-to-Haves
| # | Suggestion | Rationale |
|---|------------|-----------|
| S5 | Split `PARAMS` per component (`DPF_PARAMS`) and the solver from the component spec | CAC/EGR/SCR can plug in without touching the solver |
| S6 | List the spec items not yet built (EVPI, Pareto, jurisdiction switch, interactions) | Keeps the roadmap explicit (R18) |

### Dependency Map
```
index.html
 ├─ v12 scripts (data, model, …, app, condition, audit)
 ├─ v13model.js  ──► (no dependencies)          exports window.rex13
 ├─ v13.js       ──► rex13, DOM #v13Section, [implicit] active, #p2, #p3
 ├─ workspace.js ──► #v13Section (views), rex13.refresh (hook)
 └─ v12.js
tests/v13.test.js ──► require('../v13model.js')  +  jsdom(index.html)
```
The dependency direction is correct: the model knows nothing of the page, and the page knows nothing of v12 internals except two inputs and `active`.

### Boundary Crossing Analysis
| Crossing | From → To | Clean? | Notes |
|----------|-----------|--------|-------|
| Page → model | `v13.js` → `rex13.run/uncertainty/policyMap` | Yes | Pure calls |
| Page → v12 inputs | `v13.js` → `#p2`, `#p3`, `active` | Partly | Implicit; overwrites user edits |
| Shell → page | `workspace.js` → `rex13.refresh` | Yes | Guarded with `?.` |
| Save/restore | `v12.js snapshot()` → all `input[id]` | Yes, by accident | v13 inputs are saved because they have ids; it should be by design |

### Verdict Details
- Dependency Direction: PASS
- Module Coupling: CONCERNS (globals, page index)
- Cohesion: PASS
- Layer Boundaries: CONCERNS (uncertainty in the page)
- Change Propagation: PASS

---

## 6. Repo Maintainer

**Verdict**: APPROVE WITH CHANGES

### Plan Summary
Four new files follow the repo's naming (`v12.js`/`v12.css` → `v13*.`), README and package updated, and tests chained in `npm test`.

### Files Reviewed
| File | Convention Status | Risk |
|------|------------------|------|
| `v13model.js` | New pattern (UMD, pure); good, and it is the only file testable without jsdom | Low |
| `v13.js`, `v13.css` | Match v12 pattern | Low |
| `tests/v13.test.js` | Same harness style as `condition.test.js` | Low |
| `README.md`, `package.json` | Updated (13.0.0, test script, file table) | Low |

### Critical Issues
None.

### Recommendations
| # | Issue | Why | Fix |
|---|-------|-----|-----|
| M1 | Dead variable `r` in `v13.js` `uncertainty()` | Noise | Remove |
| M2 | `SINTER` naming | Inconsistent with camelCase | Rename |
| M3 | Tests miss C1–C5 | Regressions would pass | Add five tests |
| M4 | README has no "not yet in v13" list | Readers assume EVPI/Pareto exist from the report | Add the list |

### Nice-to-Haves
| # | Suggestion | Rationale |
|---|------------|-----------|
| M5 | A `CHANGELOG.md` instead of growing "What's new" sections in the README | The README is getting long |

### Convention Compliance Checklist
| Convention | Status | Notes |
|-----------|--------|-------|
| File placement | ✓ | Root, like v12 |
| Naming conventions | ✓ | `v13*`; ids prefixed `v13_` |
| Barrel exports | n/a | No modules |
| Import ordering | ✓ | Script order: model before page, both before `workspace.js` |
| Type imports separated | n/a | |
| Path aliases used | n/a | |
| No dead code left | ✗ | `r` |
| Structured logging | n/a | No console use |
| No lint suppressions | ✓ | |
| CLAUDE.md present | n/a | |

### Reuse Opportunities
`v12.js` already has `mark()` (aria-describedby errors) and `fixList` (field links). Reuse them for v13 validation instead of the plain list. Chart axes duplicate the logic of `analysis.js`'s chart; a shared `chartAxes()` helper would serve both.

### Verdict Details
- File Organization: PASS
- Naming Consistency: PASS
- Import Hygiene: PASS
- Code Reuse: CONCERNS (errors, uncertainty)
- Lint Compliance: PASS

---

## 7. Production Readiness

**Verdict**: APPROVE WITH CHANGES

### Plan Summary
Static files; no network, no storage of its own. The risks are wrong numbers (bounds, sampling), stale results, and the model's own validity limits.

### Files Reviewed
| File | Production Role | Risk |
|------|----------------|------|
| `v13model.js` | All numbers | High (decisions rest on it) |
| `v13.js` | Validation, async | Medium |

### Critical Issues
| # | Issue | File(s) | Production Failure Mode | Fix |
|---|-------|---------|------------------------|-----|
| P1 | Biased, clamped uncertainty draws | `v13model.js` `sample()` | Published P10/P90 and "best in %" are wrong in a systematic way | Triangular within range / resample (C1) |
| P2 | Out-of-range inputs accepted | `v13.js`, `v13model.js` | `maxCleans=5` → unlimited cleaning; `rho=150%` → nonsense, silently | Hard limits (C2) |

### Recommendations
| # | Issue | Why | Fix |
|---|-------|-----|-----|
| P3 | Fault chance scaled per 1,500 h but labelled per interval | Wrong when the interval changes | Rename or scale by `epochH` (R3) |
| P4 | Uncomputed claim in the note | Credibility | C3 |
| P5 | Life plan missing from report and twin export | Results can't leave the page except by screenshot | R11 |
| P6 | PM not counted | The report has a PM price; a cracked filter matters for PM | State it or model it (R17) |

### Nice-to-Haves
| # | Suggestion | Rationale |
|---|------------|-----------|
| P7 | A model self-check line in How it works (calibration: mean ash = 100% at 4,500 h; penalty 1.67% at the limit) | Lets a reviewer trust the defaults quickly |

### Failure Mode Analysis
| Scenario | What Fails | User Impact | Recovery | Plan Handles It? |
|----------|-----------|-------------|----------|-------------------|
| `v13model.js` fails to load | `v13.js` returns early | Empty Life policy page | Reload | Partly: page tab still shown, no message |
| Invalid number typed | `validate()` | "Check the inputs" + names | Fix the field | Yes (lower bounds only) |
| Value above a physical limit | none | Silent wrong plan | none | **No** (C2) |
| Inputs change during uncertainty | stale writer | Old results shown as Done | Re-run | **No** (C4) |
| Very long horizon (40 inspections) | slower compute (~0.5 s) | Lag while typing | — | Capped at 40 |
| Restore a saved case | v12 snapshot restores v13 ids | Inputs back; prices overwritten from Setup on visit | — | Partly |
| Non-DPF component | Coverage note | Clear | Choose DPF | Yes |

### Environment Checklist
| Concern | Dev | Prod | Gap? |
|---------|-----|------|------|
| File paths | Relative script tags | Same on GitHub Pages and the preview | No |
| Network | None | None | No |
| Permissions | None | None | No |
| Config | Defaults in `PARAMS` | Same | No |
| Build output | No build | No build | No |

### Verdict Details
- E2E Flow: PASS
- Error Recovery: CONCERNS
- Data Integrity: CONCERNS (bounds, sampling)
- Environment Parity: PASS
- Observability: PASS (`window.rex13.last` exposes the run for inspection)

---

## 8. DX Engineer

**Verdict**: APPROVE WITH CHANGES

(The "developer" here is the researcher calibrating the model: entering field data, changing assumptions, running tests.)

### Plan Summary
All model values are editable with grade and source, the model runs in Node (`require('./v13model.js')`), and `npm test` covers it.

### Critical Issues
None (input bounds are counted under Production, C2).

### Recommendations
| # | Issue | Why | Fix |
|---|-------|-----|-----|
| X1 | Error message gives names only, no reason or limit | "Check the inputs: Thermal clean: ash removed" doesn't say why | Message per field: "must be between 70 and 96% (evidence range) and ≤ 100%" |
| X2 | No documented way to plug field data (fitted rate, ρ) into the model | The report's ML route needs an entry point | Document `run(P,state,mode)` in the README with an example; accept a JSON of parameters |
| X3 | Model API undocumented | Researchers will script it | JSDoc on `run`, `uncertainty`, `policyMap` |

### Nice-to-Haves
| # | Suggestion | Rationale |
|---|------------|-----------|
| X4 | "Copy parameters as JSON" button | Reproducible runs in papers |

### Error Message Audit
| Error Scenario | Current Message | What Developer Needs | Suggested Message |
|---------------|----------------|---------------------|-------------------|
| Negative or blank value | "Check the inputs · [label]" | Which field, which limit | "Diesel price: enter a number of 0 or more" |
| Level 2 ≤ Level 1 | "Severe derate must be above the warning level" | Good | Keep |
| > 40 inspections | "Use 40 inspections or fewer" | Good | Add "(hours to plan ÷ interval)" |
| Recovery > 100% | none | A limit | "Thermal clean: ash removed must be 0–100%" |
| maxCleans > 3 | none | A limit and why | "Up to 3 cleanings in this version" |

### Developer Journey
First use works with defaults; daily use (tweak a value, see the plan) is immediate; power use (scripted runs, field-data fits) works in Node but is undocumented.

### Verdict Details
- Error Quality: CONCERNS
- Defaults & Config: PASS
- Keyboard Experience: PASS
- Discoverability: PASS
- Workflow Integration: CONCERNS (no export)

---

## 9. Performance Engineer

**Verdict**: APPROVE

### Plan Summary
CPU-bound model in the main thread; no listeners beyond two delegated handlers on the section; no storage or network of its own.

### Critical Issues
None.

### Recommendations
| # | Issue | File(s) | Why | Fix |
|---|-------|---------|-----|-----|
| PF1 | Compute at page load for all users | `v13.js` | ~90 ms that most visitors never need | Lazy (R15) |
| PF2 | Uncertainty rebuilds kernels per draw (~12 ms each) | `v13model.js` | 200 draws ≈ 2.5 s | Fine now; a Worker if draws grow |

### Nice-to-Haves
| # | Suggestion | Rationale |
|---|------------|-----------|
| PF3 | Cache kernels by a parameter hash | Mode switches re-use them |

### Resource Budget
| Resource | Current | After Plan | Concern? |
|----------|---------|-----------|----------|
| Network calls per action | 0 | 0 | No |
| Event listeners added | — | 2 delegated + 2 buttons | No |
| Memory | — | ~1 MB per run (V, PD, kernels), replaced each run | No |
| Startup time impact | — | ~90 ms model run at load | Minor (PF1) |
| Bundle size impact | — | +24 KB unminified | No |

### Hot Path Analysis
Typing → 150 ms debounce → `run()` ≈ 90 ms (kernel gamma quantiles 7×40 bisections; DP 2,244 states × 5 actions × ≤ 2 post states; transition sums 2,244 × 33 per epoch) → `innerHTML` of ~250 cells. Responsive at default size; at the 40-inspection cap ≈ 0.5 s.

### Verdict Details
- Memory Management: PASS
- I/O Patterns: PASS
- Startup Impact: CONCERNS (minor)
- Long-Session Stability: PASS
- Main-thread budget: PASS

---

## 10. Accessibility Engineer

**Verdict**: APPROVE WITH CHANGES

### Plan Summary
Many labelled inputs, three selects, two checkboxes, a details fold, tables, an SVG chart and a colour-coded map.

### Files Reviewed
| File | A11y Role | Risk |
|------|----------|------|
| `v13.js` | All markup and live updates | High |
| `v13.css` | Colours, contrast | Low |

### Critical Issues
| # | Issue | WCAG Criterion | File(s) | Impact | Fix |
|---|-------|---------------|---------|--------|-----|
| A1 | Whole output is `aria-live="polite"` | 4.1.3 Status Messages (misuse); 2.2.2-style interruption | `v13.js` | Full tables read after each edit | One short `role="status"` line (C5) |

### Recommendations
| # | Issue | WCAG Criterion | Fix |
|---|-------|---------------|-----|
| A2 | Grade badge inside the label pollutes the accessible name; meaning only in `title` | 2.5.3 Label in Name; 1.3.1 | `aria-hidden` badge + `aria-describedby` text (R8) |
| A3 | Errors not programmatically linked | 3.3.1 Error Identification | `aria-invalid` + `aria-describedby` (R9) |
| A4 | Column headers lack `scope`; no captions | 1.3.1 | `scope="col"`, `aria-labelledby` (R10) |

### Nice-to-Haves
| # | Suggestion | Rationale |
|---|------------|-----------|
| A5 | A text version of the plan map ("At 3,000 h: clean if ash ≥ 60%…") | Faster than reading a 16×7 grid cell by cell |

### Keyboard Navigation Walkthrough
| Step | Action | Expected Focus | Expected Announcement | Plan Handles It? |
|------|--------|---------------|----------------------|---------------|
| 1 | Tab from step nav | Engine hours now | "Engine hours now, edit text, 0" | Yes |
| 2 | Tab | Ash load now | "Ash load now … % of the ash limit…" | Yes (unit via describedby) |
| 3 | Tab | Cleanings so far (select) | "Cleanings so far, 0" | Yes |
| 4 | Tab to Cracked | checkbox | "Cracked, melted…, not checked" | Yes |
| 5 | Tab to Decide on | select | "Decide on, Total cost…" | Yes |
| 6 | Tab to quick values | "Diesel price you, 1.2" | Badge text in the name | Partly (A2) |
| 7 | Enter on "All model values" | details opens | "expanded" | Yes |
| 8 | Type a value | — | Whole output re-read | **No** (A1) |
| 9 | Tab to map selects | select | "Cleanings so far" (second one, same name) | Partly: two controls share a name; rename the map ones "Map: cleanings so far" |
| 10 | Tab to Test uncertainty | button | "Test uncertainty · 200 draws, button" | Yes; progress via `role="status"` |

### ARIA Checklist
| Element | Role | Label | States | Keyboard | Notes |
|---------|------|-------|--------|----------|-------|
| Number inputs | textbox (spin) | label text (+ badge) | invalid: class only | ✓ | A2, A3 |
| Decide on | combobox | aria-label + legend | — | ✓ | OK |
| Map selects | combobox | Same names as the state selects | — | ✓ | Disambiguate |
| Chart | img | aria-labelledby description with all values | — | — | Good |
| Plan map | table | h3 above | — | — | Text + colour (not colour alone) ✓ |
| Uncertainty status | status | — | live | — | Good |
| Output wrapper | region (live) | — | polite | — | **Remove live** (A1) |

### Verdict Details
- Screen Reader Compatibility: CONCERNS (A1, A2)
- Keyboard Navigation: PASS
- Focus Management: PASS
- Color Contrast: PASS (light and dark map pairs ≥ 5.9:1)
- Motion Sensitivity: PASS (no motion)
