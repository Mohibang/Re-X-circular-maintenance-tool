# Re-X circular maintenance tool

**[▶ Open the tool](https://mohibang.github.io/Re-X-circular-maintenance-tool/)** · runs in any browser, nothing to install

A decision tool for degrading diesel engine components: the diesel particulate filter (DPF), charge air cooler (CAC), exhaust gas recirculation (EGR) and selective catalytic reduction (SCR). When a part is checked, at a planned service, after an interval or at any other time, it has degraded since its last restoration and is costing extra fuel. The tool finds which Re-X option is best at that check and plans the part over the hours left:

- keep running
- repair or clean
- refurbish
- remanufacture
- replace with a new part

Each option is scored on the extra fuel it avoids, its own service footprint, its price and downtime, the value of carbon, and circularity.

The question behind it: **under what degradation, restoration and operating conditions does a circular maintenance intervention become environmentally and economically preferable to continued operation or replacement?**

Author: Mohib Abbasi, Project Researcher, LUT University. The work grew out of the DaRe-X project (Lifecycle Data for Re-X circularity; University of Oulu, LUT University, VTT).

## Opening the tool

- **Online:** [mohibang.github.io/Re-X-circular-maintenance-tool](https://mohibang.github.io/Re-X-circular-maintenance-tool/). Share this link to show the tool to anyone.
- **On your own computer:** download the repository and open `index.html`. There is no build step and no server code.

A 5-minute tour: choose a component, open **Engineering → Life plan**, enter the engine hours and the extra fuel at the check, and read the answer, the trajectory chart and the map "When does a circular option win?". Then open **Research → Methods** for the scope and roadmap.

## What is in the tool

| Tab | What it shows |
|---|---|
| **Operator → Machine & part** | Component, operating conditions, inspection findings, and data from a digital twin or product passport |
| **Operator → Options** | The Re-X options with their recovery, validity, cost and footprint, and quick circularity |
| **Operator → Decision** | The recommended option now, savings against continued operation, payback and the cost–CO₂e trade-off |
| **Engineering → Life plan** | Inspection and trajectory for every component; the detailed DPF ash model; a remaining-life plan |
| **Engineering → Fuel & wear** | Fuel penalty forecast, condition-based penalty estimate, degradation and inventories |
| **Engineering → Cost & risk** | Payback and uncertainty (bounded scenarios or Monte Carlo) |
| **Engineering → Impacts** | Discounted life-cycle cost, multi-impact inventories, circularity and reliability indicators |
| **Research → Validation** | DPF validation protocol for industrial observations; interactions between components |
| **Research → Methods** | Study plan, methods, scope and roadmap |

## How the inspection and trajectory work

1. **The part's condition at the check.** Extra fuel is a share of the machine's normal fuel use (120 kW at 52% load and 208 g/kWh, about 15.5 L/h). After a restoration it stays at the residual the service left, then rises along a straight line to a maximum. The extra fuel entered at the check places the part on that line, so a check can happen at any engine hour.
2. **The options.** Each one has a price, downtime (valued at the machine-hour value), a service footprint in kg CO₂e, the residual penalty it leaves, and service rules (how often it can be used, how far apart, and from what level of wear).
3. **The best plan.** The plan is valued in 250 h blocks. At this check and every later check the tool chooses among the options, optimising over all later checks at once, so a choice now accounts for what it makes possible later. You can decide on total cost including carbon, company cost only, or CO₂e only.
4. **The answer.** The tool shows:
   - the best option now, and the plan at each later check
   - what the plan saves against keeping the part running and against fitting a new part, in CO₂e, diesel and euros
   - the hours the service takes to pay back its footprint and its cost
5. **The trajectory.** Cumulative incremental CO₂e (or cost, or extra fuel) over engine hours for the best plan, keeping it running, always repair, always refurbish, always remanufacture, always replace, and a one-interval CO₂e rule as a benchmark.
6. **When a circular option wins.** A map of the best option for each level of extra fuel against hours left, restoration quality, the new part's footprint or the machine-hour value. It also gives the extra fuel at which acting beats keeping the part running, on CO₂e and on cost.

## How the DPF life policy works

The DPF has a more detailed model under the trajectory page:

- **Ash builds up as a gamma process**, whose rate grows with engine age and scales with oil ash and oil burned. "Keep running" follows the same wear as every other choice.
- **Extra fuel comes from backpressure plus more frequent regeneration** (fuel ≈ ΔP ÷ BMEP, about 0.11% per kPa). This gives about 1.7% at the ash limit.
- **Cleaning leaves something behind.** A clean removes a share of the ash added since the last clean, the rest stays, and each repeat clean removes a little less (at most three). A remanufactured or new filter starts again.
- **Random soot faults** cost fuel, NOx, a recovery regeneration and downtime.
- **Engine computer derates:** 85% power at the warning level and 50% at the severe level.
- **Planning:** a plan over every inspection by backward induction, at a 3% real discount rate. Carbon is valued at €122/t and NOx at €4.25/kg (Finland, outside cities, €2025).
- **Uncertainty:** paired draws, with every value drawn within its evidence grade.

## Values and evidence

Every value on the page shows its evidence grade: A measured on matching engines or set in regulation, B another engine class or conflicting sources, C modelled, analogue or vendor data, D assumption. All values can be edited.

| Component | Maximum extra fuel (gradual wear) | New part footprint | Main sources |
|---|---|---|---|
| DPF | 1.7% at the 4,500 h ash limit (0.7–6%) | 137 kg CO₂e | Cummins ISB6.7 ash ageing; Tracy 2021; Yoshimura et al. 2024; ICCT 2021; IPA LCA-3 |
| CAC | 1.5% at the intake-temperature derate | 95 kg CO₂e | Caterpillar E539 limits; European Aluminium EPR 2024 |
| EGR | 1% at the fouling plateau (0.5–2%) | 10.1 kg CO₂e (valve) | Sobh 2011; ORNL; BORG Automotive / Linköping LCA |
| SCR | 0.3% (0–0.5%), dosing working | 167 kg CO₂e | Deka et al. (ORNL/Cummins); ICCT 2021; Yoshimura et al. 2024 |

Faults such as a disconnected charge-air hose, a blocked filter or a failed dosing system cost far more (10–43% of fuel, Huang et al. 2019). Enter them as a higher maximum to test a fault case.

## Limitations and roadmap

| Component | Decision now | Plan over its life | Condition input | Learns from inspections |
|---|---|---|---|---|
| DPF | Yes | Yes | Typed in | Next |
| CAC | Yes | Yes | Typed in | Next |
| EGR | Yes | Yes | Typed in | Next |
| SCR | Yes | Yes | Typed in | Next |

- **DPF:** ash load is entered by hand. Next steps:
  - estimate ash from backpressure at a reference flow, regeneration frequency, oil use and cleaning weight
  - update each filter's own ash rate after every inspection
  - add core deposit, exchange stock and lead time
  - add Euro VI truck warning and derate rules (the defaults describe a 120 kW Stage V off-road machine)
- **CAC:** most failures are sudden (header cracks, boost leaks) rather than gradual fouling. Next steps:
  - a sudden-failure risk next to fouling
  - condition from intake temperature, boost and ambient signals
- **EGR:** cooler fouling rises fast and then levels off; valves stick; coolant leaks carry a safety and engine-damage risk. Next steps:
  - a levelling-off wear model
  - leaks as a high-consequence risk
  - a switch for engines without EGR
  - the effect on DPF soot and SCR NOx
- **SCR:** decisions depend more on NOx compliance and inducement than on diesel. Next steps:
  - conversion efficiency from the NOx sensors
  - permanent ageing kept apart from reversible deposits
  - DEF cost
  - the DOC–DPF–SCR unit as one exchange
- **For every component:**
  - condition from telematics (rFMS for trucks, ISO 15143-3 for off-road machines) and from digital product passports or twins
  - services grouped into planned stops, with workshop capacity and exchange stock
  - parameters fitted to a fleet's own maintenance and fuel records
  - wider LCA impacts and circularity inside the life plan
  - work orders, user accounts and shared fleet settings (a case lives in one browser today)
  - the value of an extra inspection

## Using the models from a script

`trajmodel.js` and `dpfmodel.js` run in Node with no dependencies:

```js
const T = require('./trajmodel.js');
const r = T.run({ part: 'CAC', t0: 4500, pNow: 0.012, horizon: 10000, interval: 1500, objective: 'social' });
r.choice;        // best option at this check
r.plan;          // option at every later check
r.savings;       // against keeping it running and against a new part now
r.strategies;    // cumulative series for each strategy
T.map({ part: 'CAC', t0: 3000, horizon: 10000 }, 'newCo2');   // where circular options win

const M = require('./dpfmodel.js');
const res = M.run({ fuelPrice: 1.5, prodValue: 80 }, { x: 0.6, R: 0, m: 1, engineNow: 3000 }, 'social');
res.now;                         // value of each action now
M.uncertainty(res, 200, 13);     // P10 / median / P90 and what drives the result
```

## Project structure

| File | Role |
|---|---|
| `index.html` | Page structure and base styles |
| `workspace.js`, `workspace.css` | Operator / Engineering / Research layout, tabs, help buttons, scope and roadmap |
| `operator.js`, `operator.css` | Operator flow, units, explanations, trade-off map, evidence badges, saving, dark theme |
| `trajmodel.js`, `traj.js` | Inspection-and-trajectory model for all four components, and its page |
| `dpfmodel.js`, `dpfpolicy.js` | Detailed DPF life-policy model (gamma ash wear, restoration, faults, derates, backward induction, uncertainty), and its page |
| `lifeplan.css` | Styles for the Life plan tab |
| `icons.js` | Line icons for parts and Re-X actions |
| `data.js`, `app.js`, `model.js` | Components, intervention values, inputs and the core fuel, cost and GHG calculation |
| `forecast.js`, `condition.js` | Fuel penalty forecasts and the condition-based penalty estimate |
| `analysis.js` | Recovery thresholds, payback and charts |
| `circular.js`, `life.js` | Circularity and reliability indicators; life-cycle cost and multi-impact inventories |
| `planner.js`, `planUI.js` | Remaining-life intervention planning |
| `extensions.js` | Digital-twin JSON exchange and intervention inventories |
| `portfolio.js`, `pilot.js` | Interactions between components; DPF validation protocol |
| `cases.js`, `review.js`, `audit.js` | Case history, review tracking and the decision report |
| `tests/` | Feature and regression tests (`npm install && npm test`) |
| `reviews/` | Design and code audits of the tool |

## Tests

`npm install && npm test` runs three suites:

- `workspace.test.js`: the operator flow and layout
- `dpf.test.js`: the DPF life policy, its page and the merged tabs
- `trajectory.test.js`: the trajectory model, its optimality against brute force, and its page
