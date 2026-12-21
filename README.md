# RE-X circular maintenance decision tool

A browser-based decision tool for degraded diesel engine components. For a component that is wearing or fouling, it estimates the extra fuel the degradation causes and compares Re-X options on cost, greenhouse gas emissions and circularity:

- continue operation
- technician regeneration or cleaning
- repair
- refurbishment
- remanufacturing
- replacement

The question behind it: **under what degradation, restoration and operating conditions does a circular maintenance intervention become environmentally and economically preferable to continued operation or replacement?**

The tool extends my master's thesis at LUT University (*RE-X options for reducing extra fuel consumption caused by component degradation in industrial diesel engines*), carried out in the DaRe-X project (Lifecycle Data for Re-X circularity; University of Oulu, LUT University, VTT).

Author: Mohib Abbasi, Project Researcher, LUT University

## Running it

No build step and no server code. Open `index.html` in a browser, or publish the folder with GitHub Pages (Settings → Pages → deploy from the main branch, root folder).

## What's new in 14.1

- **Researched values on the trajectory page** ("Values" under Plan):
  - *Thesis workbooks*: exactly the thesis inputs.
  - *Thesis wear, researched footprints* (default): new-part and service footprints from published LCAs where they exist. New DPF 137 kg (126 kg hardware, Yoshimura et al. 2024, plus half newly mined PGM, ICCT 2021 and IPA LCA-3); new CAC 95 kg (EU use-mix aluminium, European Aluminium 2024); new and remanufactured EGR valve 10.1 / 4.3 kg (BORG/Linköping LCA); new SCR 167 kg (mass-scaled, with the ASC platinum). Each value lists its source and evidence grade on the page.
  - *Research update: gradual wear and footprints*: maximum penalties for normal wear instead of severe faults (DPF 1.7%, CAC 1.5%, EGR 1%, SCR 0.3% of normal fuel), restoration shares from the research reports, and the researched footprints.
- With thesis wear, a service pays back within one block whatever the footprints, because the penalties are fault-sized. With gradual wear, CO₂e still favours acting, but on cost a part is often best kept running, with a clean when it nears its limit.

## What's new in 14.0

- **Inspection and trajectory for every component** (Engineering → Life plan). A part can be checked at any engine hour: at a whole-vehicle service, after an interval, or whenever. Enter the extra fuel it causes now and the page finds the best Re-X option at that check and the best plan over every later check, with:
  - the answer: the option now, the plan after it as a row of inspections, and what it saves against keeping the part running and against fitting a new part, in CO₂e, diesel and euros, plus how many hours it takes to pay back its footprint and its cost;
  - option cards for keep running, repair, refurbish, remanufacture and replace;
  - the trajectory: cumulative incremental CO₂e (or cost, extra fuel, or extra fuel per block) over engine hours for the best plan, keeping it running, always repair, always refurbish, always remanufacture, always replace and the thesis one-interval rule;
  - "When does a circular option win?": the best option for each level of extra fuel now against hours left, restoration quality, the new-part footprint or the machine-hour value, and the extra fuel at which acting first beats keeping the part running.
- `trajmodel.js` reproduces the thesis workbooks exactly (all four `*_CBM_*.xlsx` models: do nothing, always repair/refurbish/remanufacture and the constrained one-interval rule), then extends them: inspections at any hour and partway through degradation, a plan optimised over every later check rather than one interval at a time, replacement as an option, and costs (price, downtime at the machine-hour value, diesel, carbon) next to CO₂e.
- The detailed DPF ash model (v13) stays below the trajectory for the DPF.

```js
const T = require('./trajmodel.js');
const r = T.run({ part: 'CAC', t0: 4500, pNow: 0.25, horizon: 10000, interval: 1500, objective: 'social' });
r.choice;        // best option at this check
r.plan;          // option at every later check
r.savings;       // against keeping it running and against a new part now
r.strategies;    // cumulative series for each strategy
T.map({ part: 'CAC', t0: 3000, horizon: 10000 }, 'newCo2');   // where circular options win
```

## What's new in 13.2

- **Fewer tabs: 18 became 9.** Operator: Machine & part (setup, inspection, digital twin or passport data), Options (with circularity), Decision. Engineering: Life plan (life policy and the remaining-life plan), Fuel & wear, Cost & risk (payback and uncertainty), Impacts (life cycle and circularity). Research: Validation, Methods.
- **Less text, more pictures.** A condition gauge shows ash load against the ash limit and both derate levels, the ash that cleaning can no longer remove, and cleanings used. The best plan is a row of inspections with an icon for each action. Options now are cards with cost and the gap to the best. Parts and options carry icons. Long explanations wait behind small "?" buttons.
- **Scope and roadmap** under Research → Methods: what each component covers today and what comes next.

## Limitations and roadmap

| Component | Decision now | Plan over its life | Condition input | Learns from inspections |
|---|---|---|---|---|
| DPF | Yes | Yes | Typed in | Next |
| CAC | Yes | Yes (trajectory) | Typed in | Next |
| EGR | Yes | Yes (trajectory) | Typed in | Next |
| SCR | Yes | Yes (trajectory) | Typed in | Next |

- **DPF:** ash load is entered by hand. Next: estimate it from backpressure at a reference flow, regeneration frequency, oil use and cleaning weight; update each filter's own ash rate after every inspection; core deposit, exchange stock and lead time; Euro VI truck warning and derate rules (the defaults today describe a 120 kW Stage V off-road machine).
- **CAC:** most failures are sudden (header cracks, boost leaks) rather than gradual fouling. Next: a life plan with a sudden-failure risk, condition from intake temperature, boost and ambient signals, and washing, flushing, pressure testing, re-coring and replacement as options.
- **EGR:** cooler fouling rises fast and then levels off; valves stick; coolant leaks carry a safety and engine-damage risk. Next: a levelling-off wear model, leaks as a high-consequence risk, a switch for engines without EGR, and the effect on DPF soot and SCR NOx.
- **SCR:** decisions are driven by NOx compliance and inducement more than diesel use. Next: conversion efficiency from the NOx sensors, permanent ageing and poisoning kept apart from reversible sulphur and urea deposits, DEF cost, and the DOC–DPF–SCR unit as one exchange.
- **For every component:** condition from telematics (rFMS, ISO 15143-3) and digital product passports or twins; services grouped into planned stops with workshop capacity and exchange stock; parameters fitted to a fleet's own maintenance and fuel records; wider LCA impacts and circularity inside the life plan; work orders, user accounts and shared fleet settings (a case lives in one browser today); a choice of inspection timing and the value of an extra inspection.

## What's new in 13.1

Fixes from the v13 audit (`reviews/audit-plan-full.md`):

- **Uncertainty draws stay inside each evidence range without piling up on its edges.** A/B values are triangular around the default and cut to the range; C values are redrawn until they fall inside. The CO₂e factor is a scope choice (well-to-wheel or tailpipe), so it is no longer varied.
- **Hard limits on every value.** Percentages stay within 0–100, at most 3 cleanings (the state the model tracks), and the severe derate level must sit above the warning level. Out-of-range values put the plan on hold and list each field with its limit; one click opens and focuses it.
- **Only computed findings.** The uncertainty note now names the values that differed most in the draws where another strategy won (standardised mean difference), instead of a general statement.
- **A stale uncertainty run is dropped** if you change an input while it runs.
- **What each total is made of:** extra fuel, services and parts, lost output, carbon, NOx and the end condition. The headline names the driver when one part explains most of a gap (running to the derate limit is mostly lost output at your machine-hour value).
- **Diesel price and CO₂e factor follow Setup** (marked "From Setup") until you change them on this page.
- **Accessibility:** one short live status line instead of live tables; evidence grades read out as words; invalid fields marked and linked to their messages; table headers scoped.
- The chart is drawn at its real width, so labels stay readable on phones.
- The decision report and the digital-twin export include the life plan (`lifePolicy`, schema `rex-life-policy-v1`).
- Renamed: "Soot fault chance per 1,500 h"; "One-interval CO₂e rule (thesis-style)", because it leaves out the thesis feasibility thresholds.

### Not yet in v13

Charge air cooler, EGR and SCR life policies; value of an extra inspection (EVPI); a cost-versus-CO₂e trade-off curve; a US derate-rule switch; links between components (EGR fouling feeding DPF soot, DPF faults stepping SCR ageing).

### Using the model from a script

`v13model.js` runs in Node with no dependencies:

```js
const M = require('./v13model.js');
const res = M.run({ fuelPrice: 1.5, prodValue: 80 }, { x: 0.6, R: 0, m: 1, engineNow: 3000 }, 'social');
res.now;                         // value of each action now, then the best plan
res.strategies[0].tot.parts;     // cost parts of the best plan
M.uncertainty(res, 200, 13);     // paired draws: P10/median/P90 and drivers
M.problems({ maxCleans: 5 });    // limit checks
```

## What's new in 13.0

**Life policy for the diesel particulate filter** (Engineering → Life policy). It plans the filter over the hours you set and says what to do at each inspection.

- **The filter keeps loading if you do nothing.** Ash builds up as a gamma process whose rate grows with engine age and scales with oil ash and oil burned. "Keep running" follows the same wear as every other choice, so savings are measured against a filter that keeps getting worse, not a flat baseline.
- **Realistic fuel penalties.** Extra fuel comes from backpressure (fuel ≈ ΔP ÷ BMEP, about 0.11% per kPa at the thesis duty point) plus more frequent regeneration. About 1.7% at the ash limit, not the +30% of a blocked filter. Blocked filters are modelled separately, as random soot faults.
- **Restoration that leaves something behind.** A clean removes a share of the ash added since the last clean; the rest stays for good, and each repeat clean removes a little less (at most three). A remanufactured or new filter starts again.
- **Engine computer limits.** Power drops to 85% at the ash warning level and 50% at the severe level; the plan never keeps running at the severe level.
- **A plan for the whole period, not one interval.** Backward induction over every inspection. Five choices: keep running, air-pulse clean, thermal clean, remanufactured exchange unit, new filter.
- **Three ways to decide:** total cost including carbon and NOx (default), company cost only, or CO₂e only. Values in €2025 (carbon €122/t, NOx €4.25/kg for Finland outside cities), 3% real discount rate.
- **Strategy comparison:** best plan, cleaning before the ash limit (manufacturer practice), running to the derate limit, the thesis one-interval CO₂e rule, and remanufacturing at every inspection.
- **Plan map:** the best action for each ash load and inspection, for any filter history.
- **Uncertainty:** 200 paired draws, each value drawn from its evidence grade (A ±10%, B ±30%, C ×/÷1.6, D across its range).
- **Every model value shows its evidence grade and source.** Defaults come from the research report *REX degradation research extended*.

Charge air cooler, EGR and SCR follow in later versions.

## What's new in 12.2

- No disclaimer lines in the interface. Evidence grades (A–F) still show how strong each input is, and a note appears only when a forecast actually runs past a service's validity.

## What's new in 12.1

- **Pay-back points follow the scenario.** In "Unknown" mode the headline now recalculates when you switch Low / Central / High (it used to keep the previous figure).
- **Sections that need a fuel value say so in Unknown mode:** each one states that it assumes zero extra fuel.
- **"Review inputs" names the field and step** (for example "Diesel price (€/L) (Setup)"); one click opens the step and puts the cursor in the field. Errors are linked to their fields for screen readers.
- **Chart lines follow the theme** and meet the 3:1 contrast minimum in light and dark.
- The logic no longer depends on the wording on screen: rewording the headline or a button can't switch a feature off.

## What's new in 12

- **Three ways to say how bad the part is**, chosen up front in Setup: *Measured* (extra fuel known), *From condition* (estimated from the part's own indicator), or *Unknown* (the tool shows how much extra fuel each option needs to pay back).
- **Component-specific condition inputs**: DPF pressure drop, CAC charge-air pressure loss, EGR flow shortfall, SCR dosing deviation, each between its as-new and service-limit value.
- **Hours · L/h or kilometres · L/100 km**, for off-road machines or trucks.
- **A headline that explains itself**: when no option pays back, it names the best one, its net cost, and the extra fuel at which it would pay back.
- **Cost and CO₂ trade-off map** with the efficient options highlighted, in Decision and as a chart option.
- **Evidence badges (A–F)** on the fuel penalty, the curve and every intervention.
- **Quick circularity** for operators (mass kept, function, life); the full inputs moved to Engineering → Circularity detail.
- **Your work is kept**: autosave in the browser with "continue where you left off", Save case / Open case files, and Undo after Reset.
- **Inline errors** at the field, plain-language help (?) on key terms, worked examples, a dark theme and a phone layout with the answer kept on screen.
- **CSV import accepts European spreadsheets** (semicolons and decimal commas).

## How the decision works

1. **Fuel penalty of the degraded component.** Three ways to supply it:
   - *Direct:* enter the measured extra diesel (L/h), or a forecast trajectory from an operator or digital twin.
   - *Condition-based (new in 11.3):* enter the degradation level, or for a DPF the pressure drop between clean and service-limit values. The tool estimates the penalty as `maximum penalty × curve(degradation)`, as a share of the healthy diesel rate. Curves: linear, slow start (quadratic), accelerating (exponential), onset then linear, or custom points. An optional growth rate turns it into a forecast.
   - *Break-even:* when the penalty is unknown, the Decision step shows the minimum fuel saving, recovery and maximum cost each option needs to pay back.
2. **Interventions.** Each option has a recovery range (low, central, high), validity period, cost, GHG per event, growth after service and repeat limits.
3. **Comparison.** Savings against continued operation in fuel, money and GHG, with dominated options flagged. Seven objectives are available, including GHG saving subject to economic break-even and carbon valuation.
4. **Depth on request.** Circularity indicators, Weibull failure risk, discounted life-cycle cost, multi-impact inventories, uncertainty (bounded scenarios or Monte Carlo), remaining-life planning, digital-twin JSON exchange, and a DPF validation protocol for industrial data.

## Evidence for the DPF condition-based presets

Maximum fuel penalty at full degradation, % of healthy fuel use:

| Preset | Max | Evidence |
| --- | --- | --- |
| Ash backpressure, modern heavy-duty engine model | 0.42% | Zhang et al. 2018, *Applied Energy* 229 (modelled, 0.02–0.42% over filter life) |
| Used vs cleaned DPF, highway truck test | 1.43% | Bonsi et al. 2023, SAE 2023-01-0376 (measured, 0.65–1.43%) |
| Older ash backpressure estimate | 3% | DieselNet, DPF ash (2–3%; conflicts with Zhang et al.) |
| Whole DPF including regeneration fuel | 7% | DieselNet, DPF ash (4.5–7%) |
| Severe simulated blockage, 16 t Euro VI truck | 30% | Huang et al. 2019, *Energy Conversion and Management* (fault scenario) |

Curve shapes are assumptions (grade F) until calibrated with before-and-after service observations. For CAC, EGR and SCR no published degradation-to-fuel curve was found, so those values are the user's own estimates (grade E).

Every quantitative input carries an evidence grade, from A (individual measurement) to F (illustrative).

## Project structure

| File | Role |
| --- | --- |
| `index.html` | Page structure and base styles |
| `workspace.css`, `workspace.js` | Operator / Engineering / Research layout |
| `data.js` | Default components (DPF, CAC, EGR, SCR) and intervention values |
| `app.js` | Main controller: inputs, eligibility and decision updates |
| `model.js` | Core fuel, cost and GHG calculation |
| `forecast.js` | Fuel penalty forecasts and diagnostics |
| `condition.js` | Condition-based penalty estimate (degradation → fuel penalty), per-component indicators |
| `v12.js`, `v12.css` | Operator flow, units, explanations, trade-off map, evidence badges, saving, dark theme |
| `v13model.js` | DPF life-policy model: gamma ash wear, restoration with diminishing repeats, soot faults, derate limits, backward induction, strategies, uncertainty (no page code; also runs in Node) |
| `v13.js`, `v13.css` | Life policy page |
| `trajmodel.js`, `traj.js` | Inspection-and-trajectory model (thesis wear law, all four components) and its page |
| `icons.js` | Line icons for parts and Re-X actions, used by the workspace and the life plan |
| `analysis.js` | Recovery thresholds, payback and charts |
| `circular.js` | Circularity and reliability indicators |
| `life.js` | Discounted life-cycle cost and multi-impact inventories |
| `planner.js`, `planUI.js` | Remaining-life intervention planning |
| `extensions.js` | Digital-twin JSON exchange and intervention inventories |
| `portfolio.js` | Multi-component interactions |
| `pilot.js` | DPF validation protocol for industrial observations |
| `cases.js`, `review.js`, `audit.js` | Case history, review tracking and decision report |
| `tests/` | Regression and feature tests: 56 checks for v12, 78 for the v13 life policy and the 13.2 layout, 53 for the v14 trajectory (`npm install && npm test`) |

## Status and limits

Default values are illustrative, not validated industrial data. The fuel calculation is a screening-level inventory, not an ISO 14044-compliant LCA. Regeneration frequency, forced regenerations, derate risk and reductant use are not yet part of the DPF penalty. Planned next steps: the regeneration-frequency part of the DPF penalty, a horizon that runs to the next decision point, more components (injectors, turbocharger, DOC, air filter), and calibration against before-and-after service data.
