/**
 * Analytics & Volume Calculation Engine (pure functions)
 * - Effective sets: completed sets with reps > 0 and RIR 0..3
 * - Recommended weekly effective sets range: 12-20 sets per muscle group
 * - Weekly tonnage: sum(weight * reps)
 * - Per-muscle 8/12-week effective-set trend (identical calculation)
 * - Exercise progression: max weight & estimated 1RM via Epley formula
 * - Monthly calendar mapping
 */

import { MUSCLE_GROUPS, exerciseLibrary, getExerciseDisplayName, getMuscleLabel, getMuscleGroupWeights, getDeltCreditWeights } from './exercises.js';
import { t } from './i18n.js';

export const RECOMMENDED_MIN_SETS = 12;
export const RECOMMENDED_MAX_SETS = 20;

// Shoulder volume is reported as stimulus credits by delt head, never as
// one combined shoulder total. Direct credit = 1.0; indirect credit = 0.5.
export const DELT_CREDIT_GROUPS = [
  { key: 'front_delt', labelKey: 'deltFront', min: 6, max: 10 },
  { key: 'side_delt', labelKey: 'deltMid', min: 8, max: 14 },
  { key: 'rear_delt', labelKey: 'deltRear', min: 6, max: 12 },
  { key: 'delt_unclassified', labelKey: 'deltUnclassified', min: null, max: null }
];
export const ANALYTICS_MUSCLE_GROUPS = MUSCLE_GROUPS.flatMap((m) =>
  m.key === 'shoulders' ? DELT_CREDIT_GROUPS : [{ ...m, min: RECOMMENDED_MIN_SETS, max: RECOMMENDED_MAX_SETS }]
);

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

export function calcWeeklyAnalytics(workouts, weekStartStr) {
  const weekEndStr = getWeekEndStr(weekStartStr);
  const inWeek = workouts.filter((w) => w.date >= weekStartStr && w.date <= weekEndStr);

  const muscleEffectiveSets = Object.fromEntries(ANALYTICS_MUSCLE_GROUPS.map((m) => [m.key, 0]));
  const muscleCompletedSets = Object.fromEntries(ANALYTICS_MUSCLE_GROUPS.map((m) => [m.key, 0]));
  const muscleDirectSets = Object.fromEntries(ANALYTICS_MUSCLE_GROUPS.map((m) => [m.key, 0]));
  const muscleIndirectSets = Object.fromEntries(ANALYTICS_MUSCLE_GROUPS.map((m) => [m.key, 0]));
  const muscleLengthSets = Object.fromEntries(ANALYTICS_MUSCLE_GROUPS.map((m) => [m.key, { lengthened: 0, overall: 0, shortened: 0 }]));
  let totalEffectiveSets = 0;
  let totalCompletedSets = 0;
  let totalTonnage = 0;

  for (const w of inWeek) {
    for (const entry of w.entries || []) {
      const ex = resolveEntryExercise(entry);
      const groupWeights = getMuscleGroupWeights(ex);
      delete groupWeights.shoulders;
      const creditWeights = { ...groupWeights, ...getDeltCreditWeights(ex) };

      const sets = entry.sets || [];
      for (let i = 0; i < sets.length; i++) {
        const s = sets[i];
        if (s.completed === false) continue;
        const wKg = Number(s.weight) || 0;
        const reps = Number(s.reps) || 0;
        if (reps <= 0) continue;

        const dropExt = isDropExtension(s, sets[i - 1]);
        if (!dropExt) totalCompletedSets++;
        totalTonnage += wKg * reps;

        const effective = isEffectiveSet(s, sets[i - 1]);
        if (effective) totalEffectiveSets++;

        for (const [m, weight] of Object.entries(creditWeights)) {
          if (muscleCompletedSets[m] === undefined) continue;
          if (!dropExt) muscleCompletedSets[m] += weight;
          if (!effective) continue;
          muscleEffectiveSets[m] += weight;
          if (weight >= 1) muscleDirectSets[m] += weight;
          else muscleIndirectSets[m] += weight;
          if (ex && muscleLengthSets[m][ex.muscle_length] !== undefined) {
            muscleLengthSets[m][ex.muscle_length] += weight;
          }
        }
      }
    }
  }

  const perMuscle = ANALYTICS_MUSCLE_GROUPS
    .filter((m) => m.key !== 'delt_unclassified' || muscleEffectiveSets[m.key] > 0)
    .map((m) => {
      const sets = muscleEffectiveSets[m.key];
      let status = 'none';
      let statusLabel = t('statusNone');
      if (m.min !== null && sets > 0 && sets < m.min) {
        status = 'low';
        statusLabel = t('statusLowRange', m.min);
      } else if (m.min !== null && sets >= m.min && sets <= m.max) {
        status = 'optimal';
        statusLabel = t('statusOptimalRange', m.min, m.max);
      } else if (m.max !== null && sets > m.max) {
        status = 'high';
        statusLabel = t('statusHighRange', m.max);
      } else if (sets > 0) {
        status = 'optimal';
        statusLabel = t('statusUnclassified');
      }
      return {
        key: m.key,
        label: m.labelKey ? t(m.labelKey) : getMuscleLabel(m.key),
        effectiveSets: Math.round(sets * 10) / 10,
        completedSets: Math.round(muscleCompletedSets[m.key] * 10) / 10,
        directSets: Math.round(muscleDirectSets[m.key] * 10) / 10,
        indirectSets: Math.round(muscleIndirectSets[m.key] * 10) / 10,
        recommendedMin: m.min,
        recommendedMax: m.max,
        isDeltCredit: DELT_CREDIT_GROUPS.some((d) => d.key === m.key),
        status,
        statusLabel,
        lengthenedSets: Math.round(muscleLengthSets[m.key].lengthened * 10) / 10,
        overallSets: Math.round(muscleLengthSets[m.key].overall * 10) / 10,
        shortenedSets: Math.round(muscleLengthSets[m.key].shortened * 10) / 10,
        lengthRatio: muscleLengthSets[m.key].shortened > 0 ? Math.round((muscleLengthSets[m.key].lengthened / muscleLengthSets[m.key].shortened) * 10) / 10 : null
      };
    });

  return {
    weekStartStr,
    weekEndStr,
    workoutCount: inWeek.length,
    totalEffectiveSets,
    totalCompletedSets,
    totalTonnage: Math.round(totalTonnage * 10) / 10,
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
  let inRangeCount = 0;

  for (let i = weeksCount - 1; i >= 0; i--) {
    const ws = shiftWeek(anchorWeekStart, -i);
    const stats = calcWeeklyAnalytics(workouts, ws);
    const row = stats.perMuscle.find((m) => m.key === muscleKey);
    const sets = row ? row.effectiveSets : 0;
    const status = row ? row.status : 'none';
    sum += sets;
    if (row && row.recommendedMin !== null && sets >= row.recommendedMin && sets <= row.recommendedMax) {
      inRangeCount++;
    }
    series.push({
      weekStart: ws,
      label: `${ws.slice(5, 7)}/${ws.slice(8, 10)}`,
      effectiveSets: sets,
      status
    });
  }

  return {
    muscleKey,
    recommendedMin: ANALYTICS_MUSCLE_GROUPS.find((m) => m.key === muscleKey)?.min ?? RECOMMENDED_MIN_SETS,
    recommendedMax: ANALYTICS_MUSCLE_GROUPS.find((m) => m.key === muscleKey)?.max ?? RECOMMENDED_MAX_SETS,
    weeksCount,
    series,
    avgSets: Math.round((sum / Math.max(1, weeksCount)) * 10) / 10,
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
