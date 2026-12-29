/**
 * 分析 / Analytics View
 * 1. Weekly effective sets per muscle (RIR 0-3) & 12-20 recommended range
 * 2. Weekly total tonnage + 8-week trend
 * 3. Per-muscle weekly effective-set trend chart (8 / 12 weeks toggle + 12-20 target band)
 * 4. Per-exercise progression curves (Max Weight & Epley 1RM)
 * 5. Monthly training calendar
 */

import { getTodayDateStr } from '../db.js';
import { getMuscleLabel, getExerciseDisplayName } from '../exercises.js';
import {
  RECOMMENDED_MIN_SETS,
  RECOMMENDED_MAX_SETS,
  ANALYTICS_MUSCLE_GROUPS,
  getWeekStartStr,
  shiftWeek,
  calcWeeklyAnalytics,
  calcWeeklyTonnageTrend,
  calcMuscleWeeklyTrend,
  getLoggedExercises,
  calcExerciseProgression,
  buildCalendarMonthMap,
  resolveEntryExercise
} from '../analytics.js';
import {
  renderTonnageBarChart,
  renderMuscleVolumeTrendChart,
  renderExerciseLineChart
} from '../charts.js';
import { t, getLang } from '../i18n.js';
import { escapeHtml, formatDateCantonese, formatNumber } from '../ui.js';

export function createAnalyticsView(app) {
  const todayStr = getTodayDateStr();
  let activeWeekStart = getWeekStartStr(todayStr);
  let selectedTrendMuscle = 'chest';
  let trendWeeks = 8; // 8 or 12
  let selectedExerciseId = '';
  let calYear = new Date().getFullYear();
  let calMonth = new Date().getMonth();
  let selectedCalDate = todayStr;
  let containerEl = null;
  let abortCtrl = null;
  let expandedMuscle = '';
  let pressState = null;
  let suppressClickUntil = 0;

  function formatWeekRangeLabel(ws, we) {
    const thisWeekStart = getWeekStartStr(getTodayDateStr());
    const shortRange = `${ws.slice(5, 7)}/${ws.slice(8, 10)} – ${we.slice(5, 7)}/${we.slice(8, 10)}`;
    if (ws === thisWeekStart) return `${t('thisWeek')} · ${shortRange}`;
    if (ws === shiftWeek(thisWeekStart, -1)) return `${t('lastWeek')} · ${shortRange}`;
    return `${ws.slice(0, 4)} · ${shortRange}`;
  }

  function renderWeeklySection(workouts) {
    const weekly = calcWeeklyAnalytics(workouts, activeWeekStart);
    const trend = calcWeeklyTonnageTrend(workouts, activeWeekStart, 8);
    const tonnes = (weekly.totalTonnage / 1000).toFixed(2);
    const scaleMax = 24;

    const detailHtml = (m) => {
      const subRows = (m.subregions || []).map((sub) => `
        <div class="muscle-detail-sub ${sub.status === 'low' ? 'is-low' : ''}">
          <span>其中 ${escapeHtml(sub.label)}</span>
          <strong>${sub.effectiveSets} 組</strong>
          <span>直接 ${sub.directCount} · 間接 ${sub.indirectCount}${sub.recommendedMin !== null ? ` · 目標 ${sub.recommendedMin}–${sub.recommendedMax}` : ''}</span>
        </div>`).join('');
      const sources = (m.sources || []).slice(0, 6).map((source) => `
        <div class="muscle-detail-source"><span>${escapeHtml(source.name)}</span><span>直接 ${source.directCount} · 間接 ${source.indirectCount} · ${formatNumber(source.kg)} kg</span></div>`).join('');
      return `
        <div class="muscle-detail" ${expandedMuscle === m.key ? '' : 'hidden'}>
          <div class="muscle-detail-grid">
            <span>直接 <strong>${m.directCount} 組</strong></span>
            <span>間接 <strong>${m.indirectCount} 組</strong></span>
            <span>加權 <strong>${m.effectiveSets} 組</strong></span>
            <span>分配重量 <strong>${formatNumber(m.kg)} kg</strong></span>
          </div>
          ${(m.lengthenedSets || m.overallSets || m.shortenedSets) ? `<div class="muscle-length-line">拉長 ${m.lengthenedSets} · 整體 ${m.overallSets} · 縮短 ${m.shortenedSets}${m.lengthRatio !== null ? ` · 拉長:縮短 ${m.lengthRatio}:1` : ''}</div>` : ''}
          ${m.key === 'hamstrings' ? `<div class="muscle-length-line">屈膝直接 ${m.kneeFlexionDirect} 組（最低 ${m.kneeFlexionDirectMin}）</div>` : ''}
          ${subRows}
          ${sources || '<div class="muscle-length-line">今週未有來源動作</div>'}
        </div>`;
    };
    const muscleRowsHtml = weekly.perMuscle.map((m) => {
      const directPct = Math.min(100, (m.directCount / scaleMax) * 100);
      const indirectPct = Math.min(100 - directPct, ((m.indirectCount * 0.5) / scaleMax) * 100);
      const tick = m.recommendedMin !== null && !m.support
        ? `<i class="muscle-min-tick" style="left:${(m.recommendedMin / scaleMax) * 100}%"></i>`
        : '';
      const expanded = expandedMuscle === m.key;
      return `
        <div class="muscle-vol-row ${m.support ? 'is-support' : ''}" data-muscle-row="${m.key}">
          <button type="button" class="muscle-vol-head" data-muscle-toggle="${m.key}" aria-expanded="${expanded}">
            <span class="muscle-vol-name">${escapeHtml(m.label)} <span class="muscle-chevron">${expanded ? '▲' : '▼'}</span></span>
            <span class="muscle-vol-right">
              <span class="muscle-vol-sets"><strong>${m.key === 'neck' && m.effectiveSets === 0 ? '—' : m.effectiveSets}</strong> ${m.key === 'neck' && m.effectiveSets === 0 ? '' : '組'}</span>
              ${m.support ? '' : `<span class="vol-status-badge vol-${m.status}">${escapeHtml(m.statusLabel)}</span>`}
            </span>
          </button>
          <div class="muscle-bar-track" aria-hidden="true">
            <i class="muscle-bar-direct" style="width:${directPct}%"></i>
            <i class="muscle-bar-indirect" style="left:${directPct}%; width:${indirectPct}%"></i>
            ${tick}
          </div>
          ${detailHtml(m)}
        </div>
      `;
    }).join('');

    return `
      <div class="card analytics-card">
        <div class="card-section-head">
          <h2 class="section-title">${escapeHtml(t('weeklyVolumeTitle'))}</h2>
          <div class="week-nav">
            <button type="button" class="btn-mini-nav" data-week-step="-1" aria-label="${escapeHtml(t('prevWeek'))}">‹</button>
            <span class="week-label">${escapeHtml(formatWeekRangeLabel(weekly.weekStartStr, weekly.weekEndStr))}</span>
            <button type="button" class="btn-mini-nav" data-week-step="1" aria-label="${escapeHtml(t('nextWeek'))}">›</button>
          </div>
        </div>

        <div class="kpi-grid-3">
          <div class="kpi-box">
            <div class="kpi-val accent">${formatNumber(weekly.totalTonnage)}</div>
            <div class="kpi-lbl">${escapeHtml(t('tonnageLabel'))}</div>
            <div class="kpi-sub">${escapeHtml(t('tonnesUnit', tonnes))}</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-val">${weekly.totalEffectiveSets}</div>
            <div class="kpi-lbl">${escapeHtml(t('effSetsShort'))}</div>
            <div class="kpi-sub">RIR 0-3</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-val">${weekly.workoutCount}</div>
            <div class="kpi-lbl">${escapeHtml(t('workoutDays'))}</div>
            <div class="kpi-sub">${escapeHtml(t('sessionsThisWeek'))}</div>
          </div>
        </div>

        <div class="sub-block">
          <div class="sub-block-head">
            <h3 class="sub-title">${escapeHtml(t('perMuscleEffTitle'))}</h3>
            <span class="sub-hint">${escapeHtml(t('recommendedRangeHint'))}</span>
          </div>
          <div class="muscle-vol-list">
            ${muscleRowsHtml}
          </div>
          <div class="scale-legend">
            <span><i class="legend-swatch direct"></i>直接</span><span><i class="legend-swatch indirect"></i>間接×0.5</span><span>黑線＝最低目標</span><span style="margin-left:auto">24+</span>
          </div>
        </div>

        <div class="sub-block">
          <div class="sub-block-head">
            <h3 class="sub-title">${escapeHtml(t('recentTonnageTitle'))}</h3>
            <span class="sub-hint">${escapeHtml(t('tonnageFormulaHint'))}</span>
          </div>
          ${renderTonnageBarChart(trend, activeWeekStart)}
        </div>
      </div>
    `;
  }

  function renderMuscleTrendSection(workouts) {
    const trendData = calcMuscleWeeklyTrend(workouts, selectedTrendMuscle, activeWeekStart, trendWeeks);
    const trendGroup = ANALYTICS_MUSCLE_GROUPS.find((m) => m.key === selectedTrendMuscle);
    const muscleName = trendGroup?.labelKey ? t(trendGroup.labelKey) : getMuscleLabel(selectedTrendMuscle);

    return `
      <div class="card analytics-card">
        <div class="card-section-head">
          <h2 class="section-title">${escapeHtml(t('muscleTrendTitle'))}</h2>
          <div class="seg-toggle" role="group" aria-label="Trend window">
            <button type="button" class="seg-btn ${trendWeeks === 8 ? 'active' : ''}" data-trend-weeks="8">${escapeHtml(t('weeks8'))}</button>
            <button type="button" class="seg-btn ${trendWeeks === 12 ? 'active' : ''}" data-trend-weeks="12">${escapeHtml(t('weeks12'))}</button>
          </div>
        </div>
        <p class="setting-desc block-desc">${escapeHtml(t('muscleTrendSubtitle'))}</p>

        <div class="muscle-chips-wrap trend-muscle-chips">
          ${ANALYTICS_MUSCLE_GROUPS.filter((m) => m.key !== 'delt_unclassified').map((m) => `
            <button type="button" class="chip ${m.key === selectedTrendMuscle ? 'active' : ''}" data-trend-muscle="${m.key}">
              ${escapeHtml(m.labelKey ? t(m.labelKey) : getMuscleLabel(m.key))}
            </button>
          `).join('')}
        </div>

        <div class="trend-meta-strip">
          <span class="trend-stat-pill">${escapeHtml(t('avgPerWeek', trendData.avgSets))}</span>
          <span class="trend-stat-pill green">${escapeHtml(t('inRangeWeeks', trendData.inRangeCount, trendData.weeksCount))}</span>
        </div>

        <div class="chart-legend">
          <span class="legend-item"><i class="legend-dot dot-orange"></i>${escapeHtml(t('muscleTrendLineLegend', muscleName))}</span>
          <span class="legend-item"><i class="legend-dot dot-green"></i>${escapeHtml(t('targetBandLegend'))}</span>
        </div>

        ${renderMuscleVolumeTrendChart(trendData.series, activeWeekStart, trendData.recommendedMin, trendData.recommendedMax)}
      </div>
    `;
  }

  function renderProgressionSection(workouts) {
    const logged = getLoggedExercises(workouts);
    if (logged.length === 0) {
      return `
        <div class="card analytics-card">
          <h2 class="section-title">${escapeHtml(t('progressionTitle'))}</h2>
          <p class="empty-inline">${escapeHtml(t('progressionEmpty'))}</p>
        </div>
      `;
    }

    if (!selectedExerciseId || !logged.some((x) => x.exerciseId === selectedExerciseId)) {
      selectedExerciseId = logged[0].exerciseId;
    }

    const points = calcExerciseProgression(workouts, selectedExerciseId);
    const bestWeight = points.length ? Math.max(...points.map((p) => p.maxWeight)) : 0;
    const best1RM = points.length ? Math.max(...points.map((p) => p.best1RM)) : 0;
    const latest = points[points.length - 1];
    const recentRows = [...points].reverse().slice(0, 8);

    return `
      <div class="card analytics-card">
        <div class="card-section-head">
          <h2 class="section-title">${escapeHtml(t('progressionTitle'))}</h2>
          <span class="sub-hint">${escapeHtml(t('epleyLabel'))}</span>
        </div>

        <select id="analytics-exercise-select" class="select-full" aria-label="${escapeHtml(t('selectExerciseAria'))}">
          ${logged.map((ex) => `
            <option value="${escapeHtml(ex.exerciseId)}" ${ex.exerciseId === selectedExerciseId ? 'selected' : ''}>
              ${escapeHtml(ex.name)} (${escapeHtml(t('sessionsCount', ex.sessionCount))})
            </option>
          `).join('')}
        </select>

        <div class="kpi-grid-3 compact-top">
          <div class="kpi-box">
            <div class="kpi-val sky">${bestWeight} kg</div>
            <div class="kpi-lbl">${escapeHtml(t('maxWeightLbl'))}</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-val accent">${best1RM} kg</div>
            <div class="kpi-lbl">${escapeHtml(t('best1RMLbl'))}</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-val">${latest ? `${latest.best1RM}` : '-'}</div>
            <div class="kpi-lbl">${escapeHtml(t('latest1RMLbl'))}</div>
          </div>
        </div>

        <div class="chart-legend">
          <span class="legend-item"><i class="legend-dot dot-orange"></i>${escapeHtml(t('legend1RM'))}</span>
          <span class="legend-item"><i class="legend-dot dot-sky"></i>${escapeHtml(t('legendMaxWeight'))}</span>
        </div>

        ${renderExerciseLineChart(points)}

        <div class="progression-table">
          <div class="prog-row prog-head">
            <span>${escapeHtml(t('colDate'))}</span>
            <span>${escapeHtml(t('colBestSet'))}</span>
            <span>${escapeHtml(t('colMaxWeight'))}</span>
            <span>${escapeHtml(t('colEst1RM'))}</span>
          </div>
          ${recentRows.map((p) => `
            <div class="prog-row">
              <span>${escapeHtml(p.date.slice(5))}</span>
              <span>${escapeHtml(p.bestSetText)}</span>
              <span>${p.maxWeight}kg</span>
              <span class="accent-text">${p.best1RM}kg</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  function renderCalendarSection(workouts) {
    const dayMap = buildCalendarMonthMap(workouts, calYear, calMonth);
    const firstDay = new Date(calYear, calMonth, 1);
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7;
    const today = getTodayDateStr();
    const weekdays = t('weekdays');

    let cellsHtml = '';
    for (let i = 0; i < startOffset; i++) {
      cellsHtml += '<div class="cal-cell cal-empty"></div>';
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const info = dayMap.get(dateStr);
      const isToday = dateStr === today;
      const isSelected = dateStr === selectedCalDate;
      const muscleShort = info && info.muscles.length
        ? info.muscles.slice(0, getLang() === 'en' ? 1 : 2).map((k) => getMuscleLabel(k)).join('·')
        : '';

      cellsHtml += `
        <button
          type="button"
          class="cal-cell ${info ? 'cal-trained' : ''} ${isToday ? 'cal-today' : ''} ${isSelected ? 'cal-selected' : ''}"
          data-cal-date="${dateStr}"
        >
          <span class="cal-day-num">${day}</span>
          ${info ? `<span class="cal-muscle-mini">${escapeHtml(muscleShort)}</span>` : '<span class="cal-dot-spacer"></span>'}
        </button>
      `;
    }

    const selectedInfo = dayMap.get(selectedCalDate);
    let selectedDetailHtml = '';
    if (selectedInfo) {
      const exNames = [];
      for (const w of selectedInfo.workouts) {
        for (const entry of w.entries || []) {
          const ex = resolveEntryExercise(entry);
          const doneCount = (entry.sets || []).filter((s) => s.completed !== false).length;
          exNames.push(t('exSetsTag', getExerciseDisplayName(ex), doneCount));
        }
      }
      const firstWorkoutId = selectedInfo.workouts[0]?.id;
      const sep = getLang() === 'en' ? ', ' : '、';
      selectedDetailHtml = `
        <div class="cal-day-detail">
          <div class="cal-detail-head">
            <div>
              <strong>${escapeHtml(formatDateCantonese(selectedCalDate))}</strong>
              <div class="cal-detail-stats">${escapeHtml(t('calStatsLine', selectedInfo.effectiveSets, formatNumber(selectedInfo.tonnage)))}</div>
            </div>
            <button type="button" class="btn btn-sm btn-outline-accent" data-edit-workout-date="${selectedCalDate}" data-edit-workout-id="${escapeHtml(firstWorkoutId || '')}">
              ${escapeHtml(t('viewOrEdit'))}
            </button>
          </div>
          <div class="cal-detail-muscles">
            ${selectedInfo.muscles.map((k) => `<span class="muscle-tag">${escapeHtml(getMuscleLabel(k))}</span>`).join('')}
          </div>
          <div class="cal-detail-exercises">${escapeHtml(exNames.join(sep))}</div>
        </div>
      `;
    } else if (selectedCalDate && selectedCalDate.startsWith(`${calYear}-${String(calMonth + 1).padStart(2, '0')}-`)) {
      selectedDetailHtml = `
        <div class="cal-day-detail cal-rest-day">
          <div class="cal-detail-head">
            <span><strong>${escapeHtml(formatDateCantonese(selectedCalDate))}</strong> · ${escapeHtml(t('restDayText'))}</span>
            <button type="button" class="btn btn-sm btn-secondary" data-edit-workout-date="${selectedCalDate}">${escapeHtml(t('logRetroactively'))}</button>
          </div>
        </div>
      `;
    }

    return `
      <div class="card analytics-card">
        <div class="card-section-head">
          <h2 class="section-title">${escapeHtml(t('calendarTitle'))}</h2>
          <div class="week-nav">
            <button type="button" class="btn-mini-nav" data-month-step="-1" aria-label="${escapeHtml(t('prevMonth'))}">‹</button>
            <span class="week-label">${escapeHtml(t('monthYearLabel', calYear, calMonth + 1))}</span>
            <button type="button" class="btn-mini-nav" data-month-step="1" aria-label="${escapeHtml(t('nextMonth'))}">›</button>
          </div>
        </div>

        <div class="cal-weekdays">
          ${weekdays.map((w) => `<span>${escapeHtml(w)}</span>`).join('')}
        </div>
        <div class="cal-grid">
          ${cellsHtml}
        </div>
        ${selectedDetailHtml}
      </div>
    `;
  }

  function render() {
    if (!containerEl) return;
    const workouts = app.state.workouts || [];
    containerEl.innerHTML = `
      <section class="view-analytics">
        <header class="page-header">
          <h1 class="page-title">${escapeHtml(t('analyticsTitle'))}</h1>
          <p class="page-subtitle">${escapeHtml(t('analyticsSubtitle'))}</p>
        </header>

        ${renderWeeklySection(workouts)}
        <div class="muscle-preview" hidden></div>
        ${renderMuscleTrendSection(workouts)}
        ${renderProgressionSection(workouts)}
        ${renderCalendarSection(workouts)}
      </section>
    `;
  }

  async function mount(container) {
    containerEl = container;
    if (abortCtrl) abortCtrl.abort();
    abortCtrl = new AbortController();
    const { signal } = abortCtrl;

    await app.refreshWorkoutsCache();
    render();

    container.addEventListener('click', (e) => {
      const muscleBtn = e.target.closest('[data-muscle-toggle]');
      if (muscleBtn) {
        if (Date.now() < suppressClickUntil) return;
        expandedMuscle = expandedMuscle === muscleBtn.dataset.muscleToggle ? '' : muscleBtn.dataset.muscleToggle;
        render();
        return;
      }
      const weekBtn = e.target.closest('[data-week-step]');
      if (weekBtn) {
        activeWeekStart = shiftWeek(activeWeekStart, Number(weekBtn.dataset.weekStep));
        render();
        return;
      }

      const trendWeeksBtn = e.target.closest('[data-trend-weeks]');
      if (trendWeeksBtn) {
        trendWeeks = Number(trendWeeksBtn.dataset.trendWeeks) === 12 ? 12 : 8;
        render();
        return;
      }

      const trendMuscleBtn = e.target.closest('[data-trend-muscle]');
      if (trendMuscleBtn) {
        selectedTrendMuscle = trendMuscleBtn.dataset.trendMuscle;
        render();
        return;
      }

      const monthBtn = e.target.closest('[data-month-step]');
      if (monthBtn) {
        const delta = Number(monthBtn.dataset.monthStep);
        const d = new Date(calYear, calMonth + delta, 1);
        calYear = d.getFullYear();
        calMonth = d.getMonth();
        render();
        return;
      }

      const calCell = e.target.closest('.cal-cell[data-cal-date]');
      if (calCell) {
        selectedCalDate = calCell.dataset.calDate;
        render();
        return;
      }

      const editBtn = e.target.closest('[data-edit-workout-date]');
      if (editBtn) {
        app.navigate('today', {
          date: editBtn.dataset.editWorkoutDate,
          workoutId: editBtn.dataset.editWorkoutId || null
        });
      }
    }, { signal });

    const hidePreview = () => {
      const preview = container.querySelector('.muscle-preview');
      if (preview) preview.hidden = true;
    };
    container.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-muscle-row]')) e.preventDefault(); }, { signal });
    container.addEventListener('pointerdown', (e) => {
      const row = e.target.closest('[data-muscle-row]');
      if (!row) return;
      const key = row.dataset.muscleRow;
      pressState = { key, x: e.clientX, y: e.clientY, shown: false, timer: setTimeout(() => {
        if (!pressState || pressState.key !== key) return;
        const weekly = calcWeeklyAnalytics(app.state.workouts || [], activeWeekStart);
        const muscle = weekly.perMuscle.find((item) => item.key === key);
        const preview = container.querySelector('.muscle-preview');
        if (!muscle || !preview) return;
        pressState.shown = true;
        preview.innerHTML = `<strong>${escapeHtml(muscle.label)} ${muscle.effectiveSets} 組</strong><span>直接 ${muscle.directCount} · 間接 ${muscle.indirectCount}</span><span>${formatNumber(muscle.kg)} kg</span>`;
        preview.hidden = false;
        preview.style.left = `${Math.min(window.innerWidth - 150, Math.max(12, e.clientX - 70))}px`;
        preview.style.top = `${Math.max(12, e.clientY - 96)}px`;
      }, 160) };
    }, { signal });
    container.addEventListener('pointermove', (e) => {
      if (!pressState) return;
      if (Math.hypot(e.clientX - pressState.x, e.clientY - pressState.y) > 8) {
        clearTimeout(pressState.timer);
        pressState = null;
        hidePreview();
      }
    }, { signal });
    const endPress = () => {
      if (!pressState) return;
      clearTimeout(pressState.timer);
      if (pressState.shown) suppressClickUntil = Date.now() + 350;
      pressState = null;
      hidePreview();
    };
    container.addEventListener('pointerup', endPress, { signal });
    container.addEventListener('pointercancel', endPress, { signal });

    container.addEventListener('change', (e) => {
      if (e.target.id === 'analytics-exercise-select') {
        selectedExerciseId = e.target.value;
        render();
      }
    }, { signal });
  }

  function unmount() {
    if (abortCtrl) {
      abortCtrl.abort();
      abortCtrl = null;
    }
    containerEl = null;
  }

  return { mount, unmount };
}
