// CSV rows from European spreadsheets: ';' or tab separators may use decimal commas (v12).
function csvCells(line){const sep=line.includes(';')?';':line.includes('\t')?'\t':',';return line.split(sep).map(s=>{s=s.trim();return sep===','?s:s.replace(/^(-?\d+),(\d+)$/,'$1.$2')})}
const defaults=[["Continue operation", "Yes", 0, 0, 0, 500, "No", 0, 0], ["Technician regeneration", "Yes", 0.1, 0.2, 0.3, 125, "Yes", 10, 35], ["Off-machine cleaning", "Yes", 0.4, 0.6, 0.7, 500, "No", 81, 210], ["Repair", "No", 0.2, 0.4, 0.6, 500, "No", 90, 250], ["Refurbishment", "Yes", 0.55, 0.72, 0.83, 1000, "No", 200, 450], ["Remanufacturing", "Yes", 0.7, 0.85, 0.93, 1500, "No", 360, 690], ["Replacement", "Yes", 0.85, 0.95, 1, 2000, "No", 510, 900]];
const initial=[500, 0.5, 1.5, 3.24];
const reference=defaults[0];
const components={
 DPF:{shared:initial,rows:defaults,guide:'Check filter restriction, soot and ash estimates, and regeneration history. Technician regeneration and off-machine cleaning are separate actions.'},
 CAC:{shared:[500,0.35,1.5,3.24],guide:'Use the pressure test and intake-temperature response at comparable engine load to identify leakage or fouling. Record excess diesel attributable to the cooler.',rows:[
 reference,['Clean cooler surfaces','Yes',.25,.5,.75,500,'No',18,120],
 ['Repair charge-air leak','No',.35,.65,.85,750,'No',30,220],
 ['Refurbish cooler assembly','Yes',.5,.75,.9,1000,'No',80,410],
 ['Remanufacture cooler assembly','No',.6,.85,.96,1500,'No',130,580],
 ['Replace cooler assembly','Yes',.8,.95,1,2000,'No',220,850]]},
 EGR:{shared:[500,0.25,1.5,3.24],guide:'Identify whether the valve or cooler is affected using valve or flow response and cooler inspection findings. Select only procedures that address the diagnosed defect.',rows:[
 reference,['Clean EGR valve','Yes',.25,.55,.72,400,'No',16,115],
 ['Clean EGR cooler','No',.2,.5,.7,450,'No',24,160],
 ['Repair valve actuator','No',.35,.65,.85,750,'No',45,230],
 ['Refurbish EGR valve','Yes',.45,.72,.88,1000,'No',66,320],
 ['Remanufacture EGR valve','No',.65,.85,.95,1500,'No',100,460],
 ['Replace EGR valve','Yes',.75,.95,1,1800,'No',160,600],
 ['Replace EGR cooler','No',.7,.93,1,1800,'No',210,780]]},
 SCR:{shared:[500,null,1.5,3.24],guide:'Identify the dosing-system or catalyst fault using dosing checks and NOₓ readings. Enter a duty-matched estimate of attributable extra diesel in L/h, or zero for a zero-penalty scenario. NOₓ conversion alone cannot provide this input. Confirm emissions performance separately.',rows:[
 reference,['Clean reductant doser','Yes',.25,.5,.7,500,'No',16,110],
 ['Repair dosing system','Yes',.35,.65,.85,700,'No',42,240],
 ['Refurbish dosing unit','No',.5,.75,.9,1000,'No',75,350],
 ['Remanufacture dosing unit','No',.65,.85,.95,1200,'No',110,495],
 ['Replace dosing unit','Yes',.8,.95,1,1800,'No',185,685],
 ['Replace SCR catalyst','No',.75,.95,1,2000,'No',425,1400]]}
};
