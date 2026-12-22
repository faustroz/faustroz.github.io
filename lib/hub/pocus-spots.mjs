// Scan windows on the model. `x` casts from the front; `angle` casts inward from that many degrees
// off anterior (negative = patient's right). `clips` are Edus2 clip ids, one window each.
export const POCUS_SPOTS = [
  { id: "plax", label: "Parasternal long axis", x: 0.35, y: 4.35, clips: ["cardiac_PSLV_normal"] },
  { id: "a4c", label: "Apical 4-chamber", x: 0.95, y: 3.8, clips: ["cardiac_A4C_normal"] },
  { id: "subx", label: "Subxiphoid", x: 0, y: 3.4, clips: ["PCE_negative", "PCE", "PCE_2"] },
  { id: "chest-r", label: "Right pleural base", angle: -80, y: 3.9, clips: ["Hemothorax_right_positive"] },
  { id: "chest-l", label: "Left pleural base", angle: 80, y: 3.9, clips: ["Hemothorax_left"] },
  { id: "ruq", label: "RUQ (Morison)", angle: -92, y: 2.9, clips: ["FAST_RUQ_neg", "FAST_RUQ_neg_2", "FAST_RUQ_Positive_Small_Free_Fluid", "FAST_RUQ_positive_abdominal_fluid_"] },
  { id: "luq", label: "LUQ (splenorenal)", angle: 80, y: 3, clips: ["FAST_LUQ_positive_free_fluid"] },
  { id: "gb", label: "Gallbladder", x: -0.8, y: 2.75, clips: ["cholecystitis_1", "cholecystitis_2"] },
  { id: "kidney-r", label: "Right kidney", angle: -100, y: 2.1, clips: ["Hydronephrosis_pos_rt"] },
  { id: "kidney-l", label: "Left kidney", angle: 100, y: 2.2, clips: ["Hydronephrosis_neg_lt"] },
  { id: "aorta", label: "Aorta", x: 0, y: 2.35, clips: ["AAA_neg", "AAA_pos"] },
  { id: "pelvis", label: "Suprapubic", x: 0, y: 0.2, clips: ["FAST_pelvis_positive_free_fluid", "IUP", "IUP_2", "NDIUP_External_Longitudinal", "NDIUP_External_Transverse", "NDIUP_FF_long", "NDIUP_FF_trans"] },
];

export const SPOT_RADIUS = 0.55;

/** Id of the closest window within reach of the probe tip, else null. `positions` maps id → {x,y,z}. */
export function nearestSpot(point, positions, radius = SPOT_RADIUS) {
  let best = null;
  let bestDistance = radius;
  for (const [id, at] of Object.entries(positions)) {
    const distance = Math.hypot(point.x - at.x, point.y - at.y, point.z - at.z);
    if (distance <= bestDistance) [best, bestDistance] = [id, distance];
  }
  return best;
}
