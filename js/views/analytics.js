/**
 * 分析 (Volume Analytics) View
 * 1. 每週每組肌肉有效組數 (RIR 0-3) & 12-20 建議範圍
 * 2. 每週總噸位 (重量 x 次數) + 8 週趨勢
 * 3. 每個動作進步曲線 (最高重量 + Epley 估算 1RM)
 * 4. 月曆檢視 (邊日操咗咩)
 */

import { getTodayDateStr } from '../db.js';
import { getMuscleLabel, getExerciseDisplayName } from '../exercises.js';
import {
  RECOMMENDED_MIN_SETS,
  RECOMMENDED_MAX_SETS,
  getWeekStartStr,
  shiftWeek,
  calcWeeklyAnalytics,
  calcWeeklyTonnageTrend,
  getLoggedExercises,
  calcExerciseProgression,
  buildCalendarMonthMap,
  resolveEntryExercise
} from '../analytics.js';
import { renderTonnageBarChart, renderExerciseLineChart } from '../charts.js';
import { escapeHtml, formatDateCantonese, formatNumber } from '../ui.js';

const WEEKDAY_HEADERS = ['一', '二', '三', '四', '五', '六', '日'];

export function createAnalyticsView(app) {
  const todayStr = getTodayDateStr();
  let activeWeekStart = getWeekStartStr(todayStr);
  let selectedExerciseId = '';
  let calYear = new Date().getFullYear();
  let calMonth = new Date().getMonth(); // 0-indexed
  let selectedCalDate = todayStr;
  let containerEl = null;
  let abortCtrl = null;

  function formatWeekRangeLabel(ws, we) {
    const thisWeekStart = getWeekStartStr(getTodayDateStr());
    const shortRange = `${ws.slice(5, 7)}/${ws.slice(8, 10)} – ${we.slice(5, 7)}/${we.slice(8, 10)}`;
    if (ws === thisWeekStart) return `今個禮拜 · ${shortRange}`;
    if (ws === shiftWeek(thisWeekStart, -1)) return `上個禮拜 · ${shortRange}`;
    return `${ws.slice(0, 4)} · ${shortRange}`;
  }

  function renderWeeklySection(workouts) {
    const weekly = calcWeeklyAnalytics(workouts, activeWeekStart);
    const trend = calcWeeklyTonnageTrend(workouts, activeWeekStart, 8);
    const tonnes = (weekly.totalTonnage / 1000).toFixed(2);
    const scaleMax = 24;

    const muscleRowsHtml = weekly.perMuscle.map((m) => {
      const pct = Math.min(100, Math.round((m.effectiveSets / scaleMax) * 100));
      return `
        <div class="muscle-vol-row">
          <div class="muscle-vol-head">
            <span class="muscle-vol-name">${escapeHtml(m.label)}</span>
            <div class="muscle-vol-right">
              <span class="muscle-vol-sets"><strong>${m.effectiveSets}</strong> 組</span>
              <span class="vol-status-badge vol-${m.status}">${escapeHtml(m.statusLabel)}</span>
            </div>
          </div>
          <div class="muscle-bar-track">
            <div class="target-zone-band" style="left:${(RECOMMENDED_MIN_SETS / scaleMax) * 100}%; width:${((RECOMMENDED_MAX_SETS - RECOMMENDED_MIN_SETS) / scaleMax) * 100}%"></div>
            <div class="muscle-bar-fill vol-fill-${m.status}" style="width:${pct}%"></div>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="card analytics-card">
        <div class="card-section-head">
          <h2 class="section-title">每週訓練量</h2>
          <div class="week-nav">
            <button type="button" class="btn-mini-nav" data-week-step="-1" aria-label="上一週">‹</button>
            <span class="week-label">${escapeHtml(formatWeekRangeLabel(weekly.weekStartStr, weekly.weekEndStr))}</span>
            <button type="button" class="btn-mini-nav" data-week-step="1" aria-label="下一週">›</button>
          </div>
        </div>

        <div class="kpi-grid-3">
          <div class="kpi-box">
            <div class="kpi-val accent">${formatNumber(weekly.totalTonnage)}</div>
            <div class="kpi-lbl">總噸位 (kg)</div>
            <div class="kpi-sub">${tonnes} 噸</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-val">${weekly.totalEffectiveSets}</div>
            <div class="kpi-lbl">有效組數</div>
            <div class="kpi-sub">RIR 0-3</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-val">${weekly.workoutCount}</div>
            <div class="kpi-lbl">訓練日數</div>
            <div class="kpi-sub">本週課數</div>
          </div>
        </div>

        <div class="sub-block">
          <div class="sub-block-head">
            <h3 class="sub-title">各肌肉群有效組數（RIR 0-3）</h3>
            <span class="sub-hint">建議範圍 12–20 組</span>
          </div>
          <div class="muscle-vol-list">
            ${muscleRowsHtml}
          </div>
          <div class="scale-legend">
            <span>0</span>
            <span style="margin-left:44%">12組</span>
            <span style="margin-left:24%">20組</span>
            <span style="margin-left:auto">24+</span>
          </div>
        </div>

        <div class="sub-block">
          <div class="sub-block-head">
            <h3 class="sub-title">近 8 週總噸位趨勢</h3>
            <span class="sub-hint">重量 × 次數總和</span>
          </div>
          ${renderTonnageBarChart(trend, activeWeekStart)}
        </div>
      </div>
    `;
  }

  function renderProgressionSection(workouts) {
    const logged = getLoggedExercises(workouts);
    if (logged.length === 0) {
      return `
        <div class="card analytics-card">
          <h2 class="section-title">動作進步曲線</h2>
          <p class="empty-inline">記錄咗訓練之後，就可以喺度睇每個動作嘅最高重量同 Epley 估算 1RM 趨勢。</p>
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
          <h2 class="section-title">動作進步曲線</h2>
          <span class="sub-hint">Epley 公式</span>
        </div>

        <select id="analytics-exercise-select" class="select-full" aria-label="選擇分析動作">
          ${logged.map((ex) => `
            <option value="${escapeHtml(ex.exerciseId)}" ${ex.exerciseId === selectedExerciseId ? 'selected' : ''}>
              ${escapeHtml(ex.name)}（${ex.sessionCount} 課）
            </option>
          `).join('')}
        </select>

        <div class="kpi-grid-3 compact-top">
          <div class="kpi-box">
            <div class="kpi-val sky">${bestWeight} kg</div>
            <div class="kpi-lbl">最高重量</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-val accent">${best1RM} kg</div>
            <div class="kpi-lbl">最高估算 1RM</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-val">${latest ? `${latest.best1RM}` : '-'}</div>
            <div class="kpi-lbl">最近 1RM</div>
          </div>
        </div>

        <div class="chart-legend">
          <span class="legend-item"><i class="legend-dot dot-orange"></i>估算 1RM（重量 × (1 + 次數/30)）</span>
          <span class="legend-item"><i class="legend-dot dot-sky"></i>最高重量 (kg)</span>
        </div>

        ${renderExerciseLineChart(points)}

        <div class="progression-table">
          <div class="prog-row prog-head">
            <span>日期</span>
            <span>最佳組</span>
            <span>最高重</span>
            <span>估算1RM</span>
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
    // Convert JS Sunday=0..Saturday=6 into Monday=0..Sunday=6
    const startOffset = (firstDay.getDay() + 6) % 7;
    const today = getTodayDateStr();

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
        ? info.muscles.slice(0, 2).map((k) => getMuscleLabel(k)).join('·')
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
          exNames.push(`${getExerciseDisplayName(ex)}（${doneCount}組）`);
        }
      }
      const firstWorkoutId = selectedInfo.workouts[0]?.id;
      selectedDetailHtml = `
        <div class="cal-day-detail">
          <div class="cal-detail-head">
            <div>
              <strong>${escapeHtml(formatDateCantonese(selectedCalDate))}</strong>
              <div class="cal-detail-stats">有效組 ${selectedInfo.effectiveSets} 組 · 總噸位 ${formatNumber(selectedInfo.tonnage)} kg</div>
            </div>
            <button type="button" class="btn btn-sm btn-outline-accent" data-edit-workout-date="${selectedCalDate}" data-edit-workout-id="${escapeHtml(firstWorkoutId || '')}">
              睇 / 編輯
            </button>
          </div>
          <div class="cal-detail-muscles">
            ${selectedInfo.muscles.map((k) => `<span class="muscle-tag">${escapeHtml(getMuscleLabel(k))}</span>`).join('')}
          </div>
          <div class="cal-detail-exercises">${escapeHtml(exNames.join('、'))}</div>
        </div>
      `;
    } else if (selectedCalDate && selectedCalDate.startsWith(`${calYear}-${String(calMonth + 1).padStart(2, '0')}-`)) {
      selectedDetailHtml = `
        <div class="cal-day-detail cal-rest-day">
          <div class="cal-detail-head">
            <span><strong>${escapeHtml(formatDateCantonese(selectedCalDate))}</strong> · 休息日，未有訓練記錄</span>
            <button type="button" class="btn btn-sm btn-secondary" data-edit-workout-date="${selectedCalDate}">補記</button>
          </div>
        </div>
      `;
    }

    return `
      <div class="card analytics-card">
        <div class="card-section-head">
          <h2 class="section-title">訓練月曆</h2>
          <div class="week-nav">
            <button type="button" class="btn-mini-nav" data-month-step="-1" aria-label="上個月">‹</button>
            <span class="week-label">${calYear} 年 ${calMonth + 1} 月</span>
            <button type="button" class="btn-mini-nav" data-month-step="1" aria-label="下個月">›</button>
          </div>
        </div>

        <div class="cal-weekdays">
          ${WEEKDAY_HEADERS.map((w) => `<span>${w}</span>`).join('')}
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
          <h1 class="page-title">訓練量分析</h1>
          <p class="page-subtitle">每週有效組數、總噸位、動作進步同月曆</p>
        </header>

        ${renderWeeklySection(workouts)}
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
      const weekBtn = e.target.closest('[data-week-step]');
      if (weekBtn) {
        activeWeekStart = shiftWeek(activeWeekStart, Number(weekBtn.dataset.weekStep));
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
