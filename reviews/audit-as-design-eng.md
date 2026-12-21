# Design Engineering Audit: RE-X circular maintenance tool v11.3

**Perspective**: Design Engineer
**Date**: 2026-12-19

## Summary
Clean, calm teal design with good type hierarchy (Inter, large H1, tabular numbers, visible focus rings). Weaknesses: no dark theme, hard-coded colours split over two style blocks, and results shown one metric at a time when the decision is a trade-off.

## Files Reviewed
| File | Visual Role | Risk |
|------|-------------|------|
| index.html (inline style) | Base type, boxes, tables, charts | Medium: second colour source |
| workspace.css | Header, steps, cards, bars | Medium: 4 tokens only |
| analysis.js curveChart | All SVG charts | Low |
| workspace.js | Layout, folds, bars | Low |

## Verdict: APPROVE WITH CHANGES

## Critical Issues (Must Fix)
| # | Issue | File(s) | Impact | Fix |
|---|-------|---------|--------|-----|
| 1 | Decision shown as single-metric bars | workspace.js | The cost-vs-GHG trade-off (the research point) is invisible | Add a cost × GHG scatter with the efficient frontier; dominated options greyed |
| 2 | Evidence quality not visible next to numbers | all | Illustrative and measured values look identical | A–F badges beside every default and result |
| 3 | No dark theme; ~20 hard-coded hex colours, five near-identical greens (#087d70, #147461, #00816b, #007461, #006250) | index.html, workspace.css | Harsh at night; inconsistent accents | One token set (ink, muted, line, surface, accent, good, bad) with light and dark values |

## Recommendations
| # | Issue | File(s) | Why | Fix |
|---|-------|---------|-----|-----|
| 4 | Decision step is prose-heavy (five "illustrative growth …" lines) | audit.js | Hard to scan | Compact table with badges |
| 5 | Phone: step nav wraps to 3 rows, header to 3 lines | workspace.css | Wastes first screen | Horizontal scroll steps; compact header |
| 6 | Charts have only min/max labels | analysis.js | Values hard to read | Gridlines + value at marker |
| 7 | Text-link buttons inside sentences | workspace.js | Weak affordance | Segmented control / outline buttons |

## Nice-to-Haves
| # | Suggestion | Rationale |
|---|------------|-----------|
| 8 | Component illustration (DPF, EGR…) on the cards | Faster recognition for workshop staff |
| 9 | Print stylesheet for the decision report | Workshops print |

## Design System Compliance
Tokens exist (--ink, --line, --muted, --teal) but most rules use raw hex; two style sources overlap.

## Visual State Coverage
| Element | Hover | Focus | Active | Disabled | Loading | Empty | Error | Dark |
|---------|-------|-------|--------|----------|---------|-------|-------|------|
| Buttons / step nav | Yes | Yes | Partial | Partial | n/a | n/a | n/a | No |
| Inputs | No | Yes | n/a | read-only only | n/a | Placeholder | No inline | No |
| Result hero | n/a | n/a | n/a | n/a | No | "Review inputs" | Text only | No |
| Compare bars | Yes | Yes | Pressed | n/a | n/a | "No eligible results" | n/a | No |
| Charts | No | No | n/a | n/a | n/a | Blank | No | No |

## Verdict Details
- Design Token Fidelity: CONCERNS
- Visual State Coverage: CONCERNS (inline error, dark)
- Dark Mode Parity: CONCERNS (none)
- Animation Quality: PASS (none used)
- Visual Consistency: PASS
