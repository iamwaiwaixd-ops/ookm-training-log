/**
 * Analytics & Volume Calculation Engine (pure functions)
 * - Effective sets: completed sets with reps > 0 and RIR 0..3
 * - Recommended weekly effective sets range: 12-20 sets per muscle group
 * - Weekly tonnage: sum(weight * reps)
 * - Per-muscle 8/12-week effective-set trend (identical calculation)
 * - Exercise progression: max weight & estimated 1RM via Epley formula
 * - Monthly calendar mapping
 */

import { MUSCLE_GROUPS, exerciseLibrary, getExerciseDisplayName, getMuscleLabel, getCanonicalCredits, isHamstringKneeFlexion } from './exercises.js';
import { t, getLang } from './i18n.js';

export const RECOMMENDED_MIN_SETS = 12;
export const RECOMMENDED_MAX_SETS = 20;

export const ANALYTICS_MUSCLE_GROUPS = [
  { key: 'chest', min: 12, max: 20, directMin: 8, subregions: [
    { key: 'chest_upper', label: '上胸', labelEn: 'Upper chest', min: 6, max: 10, directMin: 4 },
    { key: 'chest_mid_lower', label: '中下胸', labelEn: 'Mid/lower chest', min: null, max: null, directMin: null }
  ]},
  { key: 'back', min: 14, max: 22, directMin: 8, subregions: [
    { key: 'lats', label: '背闊', labelEn: 'Lats', min: 8, max: 14, directMin: 4 },
    { key: 'mid_upper_back', label: '中上背', labelEn: 'Mid/upper back', min: 6, max: 12, directMin: 4 },
    { key: 'upper_traps', label: '上斜方', labelEn: 'Upper traps', min: null, max: null, directMin: null },
    { key: 'lower_back', label: '下背（只記錄）', labelEn: 'Lower back (tracking only)', min: null, max: null, directMin: null }
  ]},
  { key: 'front_delt', labelKey: 'deltFront', min: 4, max: 8, directMin: 0 },
  { key: 'side_delt', labelKey: 'deltMid', min: 10, max: 18, directMin: 8 },
  { key: 'rear_delt', labelKey: 'deltRear', min: 8, max: 14, directMin: 6 },
  { key: 'biceps', min: 8, max: 16, directMin: 4 },
  { key: 'triceps', min: 8, max: 16, directMin: 4 },
  { key: 'quads', min: 12, max: 20, directMin: 6 },
  { key: 'hamstrings', min: 10, max: 16, directMin: 6, kneeFlexionDirectMin: 4 },
  { key: 'glutes', min: 8, max: 16, directMin: 0 },
  { key: 'calves', min: 10, max: 18, directMin: 8 },
  { key: 'core', min: 6, max: 12, directMin: 0, support: true },
  { key: 'adductors', min: 4, max: 8, directMin: 0, support: true },
  { key: 'forearms', min: 4, max: 8, directMin: 0, support: true },
  { key: 'neck', min: null, max: null, directMin: null, support: true },
  { key: 'delt_unclassified', labelKey: 'deltUnclassified', min: null, max: null, directMin: null, support: true }
];
export const DELT_CREDIT_GROUPS = ANALYTICS_MUSCLE_GROUPS.filter((m) => m.key.endsWith('_delt') || m.key === 'delt_unclassified');
const ALL_CREDIT_KEYS = [...new Set(ANALYTICS_MUSCLE_GROUPS.flatMap((m) => [m.key, ...(m.subregions || []).map((s) => s.key)]))];

/**
 * Epley 1RM formula: weight * (1 + reps / 30)
 * If reps === 1, returns weight directly.
 */
export function calcEpley1RM(weight, reps) {
  const w = Number(weight) || 0;
  const r = Number(reps) || 0;
  if (w <= 0 || r <= 0) return 0;
  if (r === 1) return Math.round(w * 10) / 10;
  return Math.round(w * (1 + r / 30) * 10) / 10;
}

export function isDropSet(set) {
  return set?.setType === 'drop';
}

/**
 * A drop segment extends the previous set: it adds tonnage/reps but is not
 * counted as an extra effective/completed set when the set it extends was
 * completed. A standalone drop row (no completed set before it) still counts.
 */
export function isDropExtension(set, prevSet) {
  return isDropSet(set) && !!prevSet && prevSet.completed !== false && (Number(prevSet.reps) || 0) > 0;
}

export function isEffectiveSet(set, prevSet = null) {
  if (!set || set.completed === false) return false;
  if (isDropExtension(set, prevSet)) return false;
  const reps = Number(set.reps) || 0;
  if (reps <= 0) return false;
  const rir = Number(set.rir);
  return Number.isFinite(rir) && rir >= 0 && rir <= 3;
}

export function parseLocalDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatLocalDate(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getWeekStartStr(dateStr) {
  const d = parseLocalDate(dateStr);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return formatLocalDate(d);
}

export function getWeekEndStr(weekStartStr) {
  const d = parseLocalDate(weekStartStr);
  d.setDate(d.getDate() + 6);
  return formatLocalDate(d);
}

export function shiftWeek(weekStartStr, deltaWeeks) {
  const d = parseLocalDate(weekStartStr);
  d.setDate(d.getDate() + deltaWeeks * 7);
  return formatLocalDate(d);
}

export function resolveEntryExercise(entry) {
  return exerciseLibrary.getById(entry.exerciseId, entry.exerciseSnapshot);
}

export function calcWorkoutSummary(workout) {
  let totalSets = 0;
  let completedSets = 0;
  let effectiveSets = 0;
  let tonnage = 0;
  const muscles = new Set();

  for (const entry of workout.entries || []) {
    const ex = resolveEntryExercise(entry);
    if (ex) {
      for (const m of ex.primaryMuscles || []) muscles.add(m);
    }
    const sets = entry.sets || [];
    for (let i = 0; i < sets.length; i++) {
      const s = sets[i];
      const dropExt = isDropExtension(s, sets[i - 1]);
      if (!dropExt) totalSets++;
      if (s.completed !== false) {
        if (!dropExt) completedSets++;
        const w = Number(s.weight) || 0;
        const r = Number(s.reps) || 0;
        tonnage += w * r;
        if (isEffectiveSet(s, sets[i - 1])) {
          effectiveSets++;
        }
      }
    }
  }

  return {
    exerciseCount: (workout.entries || []).length,
    totalSets,
    completedSets,
    effectiveSets,
    tonnage: Math.round(tonnage * 10) / 10,
    muscles: Array.from(muscles)
  };
}

/** 本月至今 vs 上月同期總重量（kg），同網站學生報告同一計法：
 * 完成組 weight×reps 總和；上月用相同已過日數，百分比升正跌負。 */
export function calcMonthlyTonnageComparison(workouts, todayStr) {
  const [y, m, d] = todayStr.split('-').map(Number);
  const curFrom = `${y}-${String(m).padStart(2, '0')}-01`;
  const prevDate = new Date(y, m - 2, 1);
  const py = prevDate.getFullYear(), pm = prevDate.getMonth() + 1;
  const prevLastDay = new Date(py, pm, 0).getDate();
  const prevFrom = `${py}-${String(pm).padStart(2, '0')}-01`;
  const prevTo = `${py}-${String(pm).padStart(2, '0')}-${String(Math.min(d, prevLastDay)).padStart(2, '0')}`;
  const sum = (from, to) => Math.round(workouts
    .filter((w) => w.date >= from && w.date <= to)
    .reduce((s, w) => s + calcWorkoutSummary(w).tonnage, 0) * 10) / 10;
  const currentKg = sum(curFrom, todayStr);
  const previousKg = sum(prevFrom, prevTo);
  const changeKg = Math.round((currentKg - previousKg) * 10) / 10;
  return {
    currentKg, previousKg, changeKg,
    changePct: previousKg > 0 ? Math.round(changeKg / previousKg * 1000) / 10 : null,
    previousFrom: prevFrom, previousTo: prevTo
  };
}

export function calcWeeklyAnalytics(workouts, weekStartStr) {
  const weekEndStr = getWeekEndStr(weekStartStr);
  const inWeek = workouts.filter((w) => w.date >= weekStartStr && w.date <= weekEndStr);
  const blank = () => ({ directCount: 0, indirectCount: 0, weightedSets: 0, completedWeighted: 0, kg: 0, lengthened: 0, overall: 0, shortened: 0, sources: new Map() });
  const stats = Object.fromEntries(ALL_CREDIT_KEYS.map((key) => [key, blank()]));
  let totalEffectiveSets = 0;
  let totalCompletedSets = 0;
  let totalTonnage = 0;
  let hamstringKneeFlexionDirect = 0;

  for (const workout of inWeek) {
    for (const entry of workout.entries || []) {
      const ex = resolveEntryExercise(entry);
      const credits = getCanonicalCredits(ex);
      const sets = entry.sets || [];
      for (let i = 0; i < sets.length; i++) {
        const set = sets[i];
        if (set.completed === false) continue;
        const weightKg = Number(set.weight) || 0;
        const reps = Number(set.reps) || 0;
        if (reps <= 0) continue;
        const dropExt = isDropExtension(set, sets[i - 1]);
        const tonnage = weightKg * reps;
        if (!dropExt) totalCompletedSets++;
        totalTonnage += tonnage;
        const effective = isEffectiveSet(set, sets[i - 1]);
        if (effective) totalEffectiveSets++;
        if (effective && credits.hamstrings >= 1 && isHamstringKneeFlexion(ex)) hamstringKneeFlexionDirect++;

        for (const [key, credit] of Object.entries(credits)) {
          const row = stats[key];
          if (!row || !(credit > 0)) continue;
          if (!dropExt) row.completedWeighted += credit;
          row.kg += tonnage * credit;
          if (!effective) continue;
          row.weightedSets += credit;
          if (credit >= 1) row.directCount++;
          else row.indirectCount++;
          if (ex && row[ex.muscle_length] !== undefined) row[ex.muscle_length] += credit;
          const sourceKey = entry.exerciseId || getExerciseDisplayName(ex);
          const source = row.sources.get(sourceKey) || { exerciseId: entry.exerciseId, name: getExerciseDisplayName(ex), directCount: 0, indirectCount: 0, weightedSets: 0, kg: 0 };
          if (credit >= 1) source.directCount++;
          else source.indirectCount++;
          source.weightedSets += credit;
          source.kg += tonnage * credit;
          row.sources.set(sourceKey, source);
        }
      }
    }
  }

  const round1 = (value) => Math.round(value * 10) / 10;
  const makeRow = (group, label) => {
    const row = stats[group.key];
    const sets = round1(row.weightedSets);
    let status = 'none';
    let statusLabel = t('statusNone');
    if (group.support) {
      status = sets > 0 ? 'support' : 'none';
      statusLabel = group.key === 'neck' ? t('optionalLabel') : t('supportLabel');
    } else if (sets > 0 && (sets < group.min || row.directCount < group.directMin || (group.key === 'hamstrings' && hamstringKneeFlexionDirect < group.kneeFlexionDirectMin))) {
      status = 'low';
      statusLabel = t('statusLowRange', group.min);
    } else if (sets >= group.min && sets <= group.max) {
      status = 'optimal';
      statusLabel = t('statusOptimalRange', group.min, group.max);
    } else if (sets > group.max) {
      status = 'high';
      statusLabel = t('statusHighRange', group.max);
    }
    return {
      key: group.key,
      label,
      effectiveSets: sets,
      weightedSets: sets,
      completedSets: round1(row.completedWeighted),
      directCount: row.directCount,
      indirectCount: row.indirectCount,
      directSets: row.directCount,
      indirectSets: row.indirectCount,
      kg: round1(row.kg),
      recommendedMin: group.min,
      recommendedMax: group.max,
      directMin: group.directMin,
      support: !!group.support,
      isDeltCredit: group.key.endsWith('_delt'),
      status,
      statusLabel,
      lengthenedSets: round1(row.lengthened),
      overallSets: round1(row.overall),
      shortenedSets: round1(row.shortened),
      lengthRatio: row.shortened > 0 ? round1(row.lengthened / row.shortened) : null,
      sources: [...row.sources.values()].map((source) => ({ ...source, weightedSets: round1(source.weightedSets), kg: round1(source.kg) })).sort((a, b) => b.weightedSets - a.weightedSets),
      ...(group.key === 'hamstrings' ? { kneeFlexionDirect: hamstringKneeFlexionDirect, kneeFlexionDirectMin: group.kneeFlexionDirectMin } : {})
    };
  };

  const perMuscle = ANALYTICS_MUSCLE_GROUPS
    .filter((group) => group.key !== 'delt_unclassified' || stats[group.key].weightedSets > 0)
    .map((group) => ({
      ...makeRow(group, group.labelKey ? t(group.labelKey) : getMuscleLabel(group.key)),
      subregions: (group.subregions || []).map((sub) => makeRow(sub, getLang() === 'en' ? (sub.labelEn || sub.label) : sub.label))
    }));

  return {
    weekStartStr,
    weekEndStr,
    workoutCount: inWeek.length,
    totalEffectiveSets,
    totalCompletedSets,
    totalTonnage: round1(totalTonnage),
    perMuscle
  };
}

export function calcWeeklyTonnageTrend(workouts, anchorWeekStart, weeksCount = 8) {
  const series = [];
  for (let i = weeksCount - 1; i >= 0; i--) {
    const ws = shiftWeek(anchorWeekStart, -i);
    const stats = calcWeeklyAnalytics(workouts, ws);
    const label = `${ws.slice(5, 7)}/${ws.slice(8, 10)}`;
    series.push({
      weekStart: ws,
      label,
      tonnage: stats.totalTonnage,
      effectiveSets: stats.totalEffectiveSets,
      workoutCount: stats.workoutCount
    });
  }
  return series;
}

/**
 * Per-muscle weekly effective-set trend over N weeks (8 or 12 weeks).
 * Uses the exact same calcWeeklyAnalytics() effective-set rule (RIR 0-3, primary muscle).
 */
export function calcMuscleWeeklyTrend(workouts, muscleKey, anchorWeekStart, weeksCount = 8) {
  const series = [];
  let sum = 0;
  let recordedWeeks = 0;
  let inRangeCount = 0;

  for (let i = weeksCount - 1; i >= 0; i--) {
    const ws = shiftWeek(anchorWeekStart, -i);
    const stats = calcWeeklyAnalytics(workouts, ws);
    const row = stats.perMuscle.find((m) => m.key === muscleKey);
    const sets = row ? row.effectiveSets : 0;
    const status = row ? row.status : 'none';
    // Website parity: a week with no training records at all is missing data,
    // not a valid zero. A recorded week with zero for this muscle stays valid.
    const recorded = stats.workoutCount > 0 || stats.totalCompletedSets > 0;
    if (recorded) {
      recordedWeeks++;
      sum += sets;
      if (row && row.recommendedMin !== null && sets >= row.recommendedMin && sets <= row.recommendedMax) {
        inRangeCount++;
      }
    }
    series.push({
      weekStart: ws,
      label: `${ws.slice(5, 7)}/${ws.slice(8, 10)}`,
      effectiveSets: sets,
      status,
      recorded,
      workoutCount: stats.workoutCount
    });
  }

  return {
    muscleKey,
    recommendedMin: ANALYTICS_MUSCLE_GROUPS.find((m) => m.key === muscleKey)?.min ?? RECOMMENDED_MIN_SETS,
    recommendedMax: ANALYTICS_MUSCLE_GROUPS.find((m) => m.key === muscleKey)?.max ?? RECOMMENDED_MAX_SETS,
    weeksCount,
    recordedWeeks,
    series,
    avgSets: recordedWeeks ? Math.round((sum / recordedWeeks) * 10) / 10 : 0,
    inRangeCount
  };
}

export function getLoggedExercises(workouts) {
  const map = new Map();
  for (const w of workouts) {
    for (const entry of w.entries || []) {
      const hasCompleted = (entry.sets || []).some((s) => s.completed !== false && (Number(s.reps) || 0) > 0);
      if (!hasCompleted) continue;

      const existing = map.get(entry.exerciseId);
      const ex = resolveEntryExercise(entry);
      const name = getExerciseDisplayName(ex);
      if (!existing) {
        map.set(entry.exerciseId, {
          exerciseId: entry.exerciseId,
          name,
          nameEn: ex?.nameEn || '',
          lastDate: w.date,
          sessionCount: 1
        });
      } else {
        existing.sessionCount += 1;
        if (w.date > existing.lastDate) existing.lastDate = w.date;
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => b.lastDate.localeCompare(a.lastDate));
}

export function calcExerciseProgression(workouts, exerciseId) {
  const byDate = new Map();

  for (const w of workouts) {
    for (const entry of w.entries || []) {
      if (entry.exerciseId !== exerciseId) continue;
      const sets = entry.sets || [];
      for (let i = 0; i < sets.length; i++) {
        const s = sets[i];
        if (s.completed === false) continue;
        const weight = Number(s.weight) || 0;
        const reps = Number(s.reps) || 0;
        if (reps <= 0) continue;

        const e1rm = calcEpley1RM(weight, reps);
        const cur = byDate.get(w.date) || {
          date: w.date,
          maxWeight: 0,
          best1RM: 0,
          bestSetText: '',
          tonnage: 0,
          sets: 0
        };
        if (weight > cur.maxWeight) cur.maxWeight = weight;
        if (e1rm >= cur.best1RM) {
          cur.best1RM = e1rm;
          cur.bestSetText = `${weight}kg × ${reps}`;
        }
        cur.tonnage += weight * reps;
        if (!isDropExtension(s, sets[i - 1])) cur.sets += 1;
        byDate.set(w.date, cur);
      }
    }
  }

  return Array.from(byDate.values())
    .map((p) => ({ ...p, tonnage: Math.round(p.tonnage * 10) / 10 }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function buildCalendarMonthMap(workouts, year, monthIndex0) {
  const prefix = `${year}-${String(monthIndex0 + 1).padStart(2, '0')}-`;
  const dayMap = new Map();

  for (const w of workouts) {
    if (!w.date.startsWith(prefix)) continue;
    const summary = calcWorkoutSummary(w);
    const existing = dayMap.get(w.date) || {
      date: w.date,
      workouts: [],
      muscles: new Set(),
      effectiveSets: 0,
      tonnage: 0
    };
    existing.workouts.push(w);
    for (const m of summary.muscles) existing.muscles.add(m);
    existing.effectiveSets += summary.effectiveSets;
    existing.tonnage += summary.tonnage;
    dayMap.set(w.date, existing);
  }

  for (const val of dayMap.values()) {
    val.muscles = Array.from(val.muscles);
    val.tonnage = Math.round(val.tonnage * 10) / 10;
  }

  return dayMap;
}

/**
 * Generate RFC-4180 CSV with UTF-8 BOM for Excel (Traditional Chinese safe)
 */
export function generateWorkoutsCSV(workouts) {
  const headers = [
    '日期',
    '動作中文名',
    '動作英文名',
    '主要肌肉群',
    '組數序號',
    '組類型',
    '組合',
    '重量(kg)',
    '次數',
    'RIR',
    '有效組(RIR 0-3)',
    '組噸位(kg)',
    '估算1RM(Epley)'
  ];

  const escapeCsv = (val) => {
    const str = String(val ?? '');
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = [headers.map(escapeCsv).join(',')];

  const sorted = [...workouts].sort((a, b) => a.date.localeCompare(b.date));
  for (const w of sorted) {
    for (const entry of w.entries || []) {
      const ex = resolveEntryExercise(entry);
      const zh = ex?.nameZh || '';
      const en = ex?.nameEn || '';
      const muscles = Array.from(new Set(ex?.primaryMuscles || []))
        .map((k) => MUSCLE_GROUPS.find((m) => m.key === k)?.label || k)
        .join('/');

      const groupLabel = entry.groupType === 'superset' ? 'Super set'
        : entry.groupType === 'giant' ? 'Giant set' : '';
      let setIdx = 0;
      const sets = entry.sets || [];
      for (let i = 0; i < sets.length; i++) {
        const s = sets[i];
        if (s.completed === false) continue;
        if (!isDropExtension(s, sets[i - 1])) setIdx++;
        const weight = Number(s.weight) || 0;
        const reps = Number(s.reps) || 0;
        const rir = Number.isFinite(Number(s.rir)) ? Number(s.rir) : '';
        const eff = isEffectiveSet(s, sets[i - 1]) ? '是' : '否';
        const ton = Math.round(weight * reps * 10) / 10;
        const e1rm = calcEpley1RM(weight, reps);

        rows.push([
          w.date,
          zh || en,
          en,
          muscles,
          setIdx,
          isDropSet(s) ? 'Drop set' : '正常組',
          groupLabel,
          weight,
          reps,
          rir,
          eff,
          ton,
          e1rm
        ].map(escapeCsv).join(','));
      }
    }
  }

  return '\uFEFF' + rows.join('\r\n');
}
