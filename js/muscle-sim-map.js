/**
 * Shared 39-exercise mapping between OOKM Muscle Sim and OOKM Training Log (wger IDs).
 * Never rely on fuzzy string matching: every mapped exercise uses this explicit lookup table.
 */

export const MUSCLE_SIM_BASE_URL = 'https://iamwaiwaixd-ops.github.io/ookm-muscle-sim/';

export const MUSCLE_SIM_MAPPING = [
  // 1. Chest
  { muscle_sim_id: 'barbell_bench_press', wger_id: 'wger-73',   nameZh: '槓鈴平胸臥推',     nameEn: 'Barbell Bench Press' },
  { muscle_sim_id: 'pec_deck',            wger_id: 'wger-1904', nameZh: '蝴蝶機夾胸',       nameEn: 'Pec Deck' },
  { muscle_sim_id: 'cable_fly',           wger_id: 'wger-1690', nameZh: '高滑輪纜繩夾胸',   nameEn: 'High-to-Low Cable Fly' },
  // 2. Lats
  { muscle_sim_id: 'single_arm_cable_pulldown', wger_id: 'wger-1972', nameZh: '單臂高位纜繩下拉', nameEn: 'Single-Arm Cable Pulldown' },
  { muscle_sim_id: 'lat_pulldown',        wger_id: 'wger-1510', nameZh: '高位下拉',         nameEn: 'Lat Pulldown' },
  { muscle_sim_id: 'straight_arm_pulldown', wger_id: 'wger-1727', nameZh: '直臂下壓',       nameEn: 'Straight-Arm Pulldown' },
  // 3. Traps / Upper Back
  { muscle_sim_id: 'bent_over_row',       wger_id: 'wger-1698', nameZh: '俯身槓鈴划船',     nameEn: 'Bent-Over Barbell Row' },
  { muscle_sim_id: 'seated_row',          wger_id: 'wger-1928', nameZh: '坐姿纜繩划船',     nameEn: 'Seated Cable Row' },
  { muscle_sim_id: 'face_pull_ub',        wger_id: 'wger-222',  nameZh: '面拉',             nameEn: 'Face Pull' },
  // 4. Front Delt
  { muscle_sim_id: 'cable_overhead_front_raise', wger_id: 'ookm-single-arm-behind-low-cable-front-raise', nameZh: '單臂背對滑輪纜繩前平舉', nameEn: 'Single-Arm Behind-Back Cable Front Raise' },
  { muscle_sim_id: 'cable_overhead_front_raise', wger_id: 'ookm-two-arm-behind-low-cable-front-raise',    nameZh: '雙手背向低滑輪纜繩前平舉', nameEn: 'Two-Arm Behind-Back Low Cable Front Raise' },
  { muscle_sim_id: 'incline_bench_press_fd', wger_id: 'wger-537', nameZh: '上斜啞鈴推舉',   nameEn: 'Incline DB Press' },
  { muscle_sim_id: 'overhead_press',      wger_id: 'wger-687',  nameZh: '過頭肩推',         nameEn: 'Overhead Press' },
  { muscle_sim_id: 'front_raise',         wger_id: 'wger-256',  nameZh: '啞鈴前平舉',       nameEn: 'Dumbbell Front Raise' },
  // 5. Side Delt
  { muscle_sim_id: 'cable_lateral_raise', wger_id: 'wger-1378', nameZh: '纜繩側平舉',       nameEn: 'Cable Lateral Raise' },
  { muscle_sim_id: 'lean_in_lateral_raise', wger_id: 'wger-1654', nameZh: '側傾側平舉',     nameEn: 'Lean-In Lateral Raise' },
  { muscle_sim_id: 'dumbbell_lateral_raise', wger_id: 'wger-348', nameZh: '啞鈴側平舉',     nameEn: 'Dumbbell Lateral Raise' },
  // 6. Rear Delt
  { muscle_sim_id: 'cable_rear_delt_fly', wger_id: 'wger-822',  nameZh: '滑輪後束飛鳥',     nameEn: 'Cable Rear Delt Fly' },
  { muscle_sim_id: 'face_pull_rd',        wger_id: 'wger-222',  nameZh: '面拉（後束）',     nameEn: 'Face Pull (Rear Delt)' },
  { muscle_sim_id: 'reverse_fly',         wger_id: 'wger-82',   nameZh: '俯身啞鈴反向飛鳥', nameEn: 'Bent-Over Reverse Fly' },
  // 7. Biceps
  { muscle_sim_id: 'bayesian_curl',       wger_id: 'wger-1493', nameZh: '貝葉斯滑輪彎舉',   nameEn: 'Bayesian Cable Curl' },
  { muscle_sim_id: 'incline_curl',        wger_id: 'wger-204',  nameZh: '上斜啞鈴彎舉',     nameEn: 'Incline DB Curl' },
  { muscle_sim_id: 'high_pulley_curl',    wger_id: 'wger-1109', nameZh: '高滑輪彎舉',       nameEn: 'High-Pulley Cable Curl' },
  // 8. Triceps
  { muscle_sim_id: 'overhead_extension',  wger_id: 'wger-1519', nameZh: '過頭三頭伸展',     nameEn: 'Overhead Triceps Extension' },
  { muscle_sim_id: 'triceps_pushdown',    wger_id: 'wger-1185', nameZh: '繩索下壓',         nameEn: 'Triceps Pushdown' },
  { muscle_sim_id: 'db_kickback',         wger_id: 'wger-655',  nameZh: '啞鈴三頭後踢',     nameEn: 'Dumbbell Kickback' },
  // 9. Quads
  { muscle_sim_id: 'reverse_nordic',      wger_id: 'wger-909',  nameZh: '反向北歐腿屈伸',   nameEn: 'Reverse Nordic Curl' },
  { muscle_sim_id: 'squat_quads',         wger_id: 'wger-1801', nameZh: '槓鈴深蹲',         nameEn: 'Barbell Squat' },
  { muscle_sim_id: 'leg_extension',       wger_id: 'wger-369',  nameZh: '坐姿腿伸展機',     nameEn: 'Leg Extension' },
  // 10. Glutes
  { muscle_sim_id: 'bulgarian_split_squat', wger_id: 'wger-1706', nameZh: '保加利亞分腿蹲（臀向）', nameEn: 'Bulgarian Split Squat (Glute)' },
  { muscle_sim_id: 'back_extension_45',   wger_id: 'wger-301',  nameZh: '45° 背伸展',       nameEn: '45° Back Extension' },
  { muscle_sim_id: 'hip_thrust',          wger_id: 'wger-294',  nameZh: '槓鈴臀推',         nameEn: 'Barbell Hip Thrust' },
  // 11. Hamstrings
  { muscle_sim_id: 'rdl_hams',            wger_id: 'wger-1700', nameZh: '羅馬尼亞硬舉',     nameEn: 'Romanian Deadlift (RDL)' },
  { muscle_sim_id: 'nordic_curl',         wger_id: 'wger-910',  nameZh: '北歐腿彎舉',       nameEn: 'Nordic Curl' },
  { muscle_sim_id: 'lying_leg_curl',      wger_id: 'wger-365',  nameZh: '俯臥腿彎舉',       nameEn: 'Lying Leg Curl' },
  // 12. Calves
  { muscle_sim_id: 'standing_calf_raise', wger_id: 'wger-622',  nameZh: '站姿提踵',         nameEn: 'Standing Calf Raise' },
  { muscle_sim_id: 'seated_calf_raise',   wger_id: 'wger-590',  nameZh: '坐姿提踵',         nameEn: 'Seated Calf Raise' },
  { muscle_sim_id: 'leg_press_calf_raise', wger_id: 'wger-146', nameZh: '腿推機提踵',       nameEn: 'Leg Press Calf Raise' },
  // 13. Abs
  { muscle_sim_id: 'ab_wheel_rollout',    wger_id: 'wger-1573', nameZh: '健腹輪滾出',       nameEn: 'Ab Wheel Rollout' },
  { muscle_sim_id: 'hanging_leg_raise',   wger_id: 'wger-283',  nameZh: '懸垂舉腿',         nameEn: 'Hanging Leg Raise' },
  { muscle_sim_id: 'cable_crunch',        wger_id: 'wger-173',  nameZh: '跪姿纜繩捲腹',     nameEn: 'Cable Crunch' },
];

export const WGER_TO_MUSCLE_SIM = {};
for (const row of MUSCLE_SIM_MAPPING) {
  if (!WGER_TO_MUSCLE_SIM[row.wger_id]) {
    WGER_TO_MUSCLE_SIM[row.wger_id] = row.muscle_sim_id;
  }
}

export function getMuscleSimId(wgerId) {
  return WGER_TO_MUSCLE_SIM[wgerId] || null;
}

export function getMuscleSimUrl(wgerId) {
  const simId = getMuscleSimId(wgerId);
  if (!simId) return null;
  return `${MUSCLE_SIM_BASE_URL}?exercise=${encodeURIComponent(simId)}`;
}
