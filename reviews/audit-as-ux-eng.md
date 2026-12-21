# UX Audit: RE-X circular maintenance tool v11.3

**Perspective**: UX Engineer
**Date**: 2026-12-19
**Scope**: Live tool (index.html + 17 scripts), checked in the viewer at 1200 px and 390 px

## Summary
A workshop or fleet user picks a degraded component, says how much extra fuel it causes, and gets a recommended Re-X option. The engine is strong; the journey is heavy. The page holds 677 inputs, and the operator's Circularity step alone shows 142.

## User Journey Map
1. Pick component (DPF/CAC/EGR/SCR) — OK, clear cards
2. Say how bad it is (extra fuel L/h, or forecast, or condition) — WARN: three methods hidden behind two text links in a sentence
3. Inspection — WARN: in example mode only Machine ID and Component ID; purpose unclear
4. Options — OK: tick list with recovery %; 129 fields folded inside
5. Circularity — FAIL for operators: 142 fields, 16 open at once, expert terms (virtual age, Weibull shape)
6. Decision — WARN: headline says "Continue operation, 0 kg saved" while the chart beside it shows five options saving 41–237 kg; the reason (none covers its cost) is three screens down
7. Leave and come back — FAIL: a reload resets every unsaved input

## Verdict: APPROVE WITH CHANGES

## Critical Issues (Must Fix)
| # | Issue | Step | Impact on User | Fix |
|---|-------|------|----------------|-----|
| 1 | Headline contradicts the chart | 6 | User thinks the tool is broken or that nothing helps | Hero states the reason and runner-up: "No option pays back in 500 h. Refurbishment saves the most CO₂ (237 kg) but costs €248 net." |
| 2 | Three ways to supply the penalty are not offered as a choice | 2 | Users never find "condition" or "break-even" modes, the core idea | Replace the fuel input with a 3-way switch: Measured · From condition · Unknown (show break-even) |
| 3 | Operator sees expert fields | 5 | Cognitive overload; abandonment | Operator flow ≤ 10 inputs; move Circularity inputs to Engineering; show defaults with evidence badges |
| 4 | Work lost on reload | 7 | An accidental refresh loses a whole case | Autosave the draft in the browser; add Save / Open scenario file |

## Recommendations
| # | Issue | Impact | Fix |
|---|-------|--------|-----|
| 5 | Errors are global, not at the field (clearing fuel shows "Review inputs" only in the hero) | User must hunt for the bad field | Inline message under the field, red border, aria-invalid |
| 6 | Fixed 500 h horizon and L/h only | Trucks think in km; short horizon makes nothing pay back | Horizon "until next service"; units L/h or L/100 km |
| 7 | Jargon: validity, recovery, fixed-policy, virtual age, grades A–F | Non-researchers stall | One-line help on hover/tap; glossary page |
| 8 | Reset component has no confirm or undo | Destructive | "Reset DPF to defaults? Undo" toast |
| 9 | On a phone the result card is ~10 screens below the inputs | No feedback while editing | Sticky bottom bar with the current recommendation |

## Nice-to-Haves
| # | Suggestion | Rationale |
|---|------------|-----------|
| 10 | Starter cases ("Truck DPF, 60% ash, 15 L/h") | First-time users see a meaningful answer in one click |
| 11 | "What would change this decision" line | Turns break-even limits into plain advice |
| 12 | Side-by-side scenario compare | Workshops compare quotes |

## Interaction Consistency Check
Steps, cards and folds are consistent. Deviations: "Enter a forecast" / "Estimate from condition" are link-styled buttons inside prose; the Inspection step changes meaning between example and record mode.

## Verdict Details
- Discoverability: CONCERNS (modes hidden)
- Flow Completeness: CONCERNS (no save/resume)
- Error Recovery: CONCERNS (global errors, no undo)
- Feedback & Status: CONCERNS (headline vs chart)
- Consistency: PASS
