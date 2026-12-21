# Production Readiness Audit: RE-X circular maintenance tool v11.3

**Perspective**: Production Readiness Engineer
**Date**: 2026-12-19

## Summary
A static browser app: no server, no build, no external calls. That makes it robust. Risks are hosting, losing user work, and file imports from European spreadsheets.

## Files Reviewed
| File | Production Role | Risk |
|------|----------------|------|
| cases.js | Case history in localStorage | High: browser-only storage |
| forecast.js, pilot.js, extensions.js | CSV / JSON import and export | Medium: locale parsing |
| planner.js | Remaining-life search (≤1200 states/step) | Medium: main-thread freeze |
| model.js | Core calculation | Medium: 23 smoke tests, no unit tests |

## Verdict: APPROVE WITH CHANGES

## Critical Issues (Must Fix)
| # | Issue | File(s) | Production Failure Mode | Fix |
|---|-------|---------|------------------------|-----|
| 1 | Hosted on a chatgpt.site address under another account name | — | Link can disappear; reviewers can't tell it is yours | GitHub Pages under Mohibang |
| 2 | Inputs vanish on reload; case history lives only in one browser | app.js, cases.js | Lost cases; clearing cache deletes history | Autosave draft; Save/Open scenario JSON; remind to export |
| 3 | CSV parsing assumes "," separator and "." decimals | forecast.js, pilot.js | Finnish/EU Excel exports (";" and decimal comma) are rejected | Accept ";" and decimal commas; show which row failed |

## Recommendations
| # | Issue | Why | Fix |
|---|-------|-----|-----|
| 4 | No unit tests for model.js identities | A silent maths change would change every recommendation | Tests for fuel integral, break-even limits, thesis benchmark |
| 5 | Planner and Monte Carlo (400 samples) run on the main thread | Long horizons can freeze the tab | Progress text or a Web Worker |
| 6 | 17 scripts share globals, order-dependent | One rename breaks other files | ES modules over time |
| 7 | No visible message if a script throws | Blank or stale results with no clue | window.onerror banner: "Something failed; export your case" |

## Nice-to-Haves
| # | Suggestion | Rationale |
|---|------------|-----------|
| 8 | Version stamp in every export (already schema-tagged) + import of older versions | Long-term research archive |
| 9 | CHANGELOG.md | Citable versions for papers |

## Failure Mode Analysis
| Scenario | What Fails | User Impact | Recovery | Handled? |
|----------|-----------|-------------|----------|----------|
| Page reload mid-case | All unsaved inputs | Redo the case | None | No |
| Browser blocks storage | Case history | Can't save | Error message (added in 11.3) | Partly |
| EU-format CSV import | Forecast / pilot import | Error, no import | Manual reformat | No |
| Long life-planning run | Main thread | Tab freezes | Wait | No |
| Bad numeric input | Calculation | Hero shows "Review inputs" | Fix field | Partly (not inline) |
| Hosting link removed | Whole tool | Unavailable | None | No |

## Environment Checklist
| Concern | Dev | Prod | Gap? |
|---------|-----|------|------|
| File paths | Relative | Relative | No |
| Network | None | None | No |
| Permissions | Downloads allowed | Some viewers block downloads/storage | Yes |
| Config | Hard-coded defaults in data.js | Same | No |
| Build output | None needed | None | No |

## Verdict Details
- E2E Flow: PASS
- Error Recovery: CONCERNS
- Data Integrity: CONCERNS
- Environment Parity: PASS
- Observability: CONCERNS
