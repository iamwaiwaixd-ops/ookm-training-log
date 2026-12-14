/**
 * 歷史 (History) View
 * - View all past workouts newest-first
 * - Expand to inspect every exercise and set (weight, reps, RIR)
 * - Edit workout (opens in 今日訓練 view for full editing)
 * - Delete workout with explicit confirmation dialog
 */

import { db } from '../db.js';
import { getMuscleLabel, getExerciseDisplayName } from '../exercises.js';
import { calcWorkoutSummary, isEffectiveSet, resolveEntryExercise } from '../analytics.js';
import {
  escapeHtml,
  formatDateCantonese,
  formatNumber,
  showToast,
  showConfirmDialog
} from '../ui.js';

export function createHistoryView(app) {
  const expandedIds = new Set();
  let containerEl = null;
  let abortCtrl = null;

  function render() {
    if (!containerEl) return;
    const workouts = app.state.workouts || [];

    const bodyHtml = workouts.length === 0
      ? `
        <div class="empty-state card">
          <div class="empty-icon">📋</div>
          <h2 class="empty-title">暫時未有訓練歷史</h2>
          <p class="empty-desc">返去「今日訓練」記返一課，呢度就會整理好你每次操過嘅紀錄。</p>
          <button type="button" class="btn btn-primary" data-action="go-today">去記錄訓練</button>
        </div>
      `
      : workouts.map((w) => {
          const sum = calcWorkoutSummary(w);
          const isOpen = expandedIds.has(w.id);
          const musclesHtml = sum.muscles
            .map((k) => `<span class="muscle-tag">${escapeHtml(getMuscleLabel(k))}</span>`)
            .join('');

          const detailHtml = isOpen
            ? `
              <div class="history-detail">
                ${(w.entries || []).map((entry) => {
                  const ex = resolveEntryExercise(entry);
                  const sets = entry.sets || [];
                  return `
                    <div class="history-ex-block">
                      <div class="history-ex-name">${escapeHtml(getExerciseDisplayName(ex))}</div>
                      <div class="history-sets-list">
                        ${sets.map((s, idx) => {
                          const eff = isEffectiveSet(s);
                          const pending = s.completed === false;
                          return `
                            <div class="history-set-line ${pending ? 'pending' : ''}">
                              <span class="h-set-idx">第 ${idx + 1} 組</span>
                              <span class="h-set-val">${s.weight} kg × ${s.reps} 次</span>
                              <span class="h-set-rir ${eff ? 'eff' : ''}">RIR ${s.rir}${pending ? '（未完成）' : ''}</span>
                            </div>
                          `;
                        }).join('')}
                      </div>
                    </div>
                  `;
                }).join('')}

                <div class="history-card-actions">
                  <button type="button" class="btn btn-secondary" data-action="edit-workout" data-workout-id="${escapeHtml(w.id)}" data-date="${escapeHtml(w.date)}">
                    ✏️ 編輯呢課
                  </button>
                  <button type="button" class="btn btn-danger-outline" data-action="delete-workout" data-workout-id="${escapeHtml(w.id)}" data-date="${escapeHtml(w.date)}">
                    🗑 刪除
                  </button>
                </div>
              </div>
            `
            : '';

          return `
            <article class="card history-card ${isOpen ? 'expanded' : ''}">
              <button type="button" class="history-card-toggle" data-action="toggle-expand" data-workout-id="${escapeHtml(w.id)}" aria-expanded="${isOpen}">
                <div class="history-card-top">
                  <div class="history-date">${escapeHtml(formatDateCantonese(w.date))}</div>
                  <span class="history-chevron">${isOpen ? '▴' : '▾'}</span>
                </div>
                <div class="history-muscles">${musclesHtml || '<span class="equip-tag">未分類</span>'}</div>
                <div class="history-stats-row">
                  <span>${sum.exerciseCount} 個動作</span>
                  <span>有效組 <strong>${sum.effectiveSets}</strong></span>
                  <span>總噸位 <strong>${formatNumber(sum.tonnage)} kg</strong></span>
                </div>
              </button>
              ${detailHtml}
            </article>
          `;
        }).join('');

    containerEl.innerHTML = `
      <section class="view-history">
        <header class="page-header">
          <h1 class="page-title">歷史紀錄</h1>
          <p class="page-subtitle">共 ${workouts.length} 課訓練 · 撳開可以睇詳細、編輯或者刪除</p>
        </header>

        <div class="history-list">
          ${bodyHtml}
        </div>
      </section>
    `;
  }

  async function mount(container) {
    containerEl = container;
    if (abortCtrl) abortCtrl.abort();
    abortCtrl = new AbortController();
    const { signal } = abortCtrl;

    await app.refreshWorkoutsCache();
    // Auto-expand the most recent workout for convenience
    if (app.state.workouts.length > 0 && expandedIds.size === 0) {
      expandedIds.add(app.state.workouts[0].id);
    }
    render();

    container.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;

      if (action === 'go-today') {
        app.navigate('today');
        return;
      }

      if (action === 'toggle-expand') {
        const id = btn.dataset.workoutId;
        if (expandedIds.has(id)) expandedIds.delete(id);
        else expandedIds.add(id);
        render();
        return;
      }

      if (action === 'edit-workout') {
        app.navigate('today', {
          date: btn.dataset.date,
          workoutId: btn.dataset.workoutId
        });
        return;
      }

      if (action === 'delete-workout') {
        const id = btn.dataset.workoutId;
        const dateLabel = formatDateCantonese(btn.dataset.date);
        const confirmed = await showConfirmDialog({
          title: '確定刪除呢課訓練？',
          message: `你將會永久刪除「${dateLabel}」嘅所有動作同組數紀錄，刪咗之後唔可以復原。`,
          confirmText: '確定刪除',
          cancelText: '唔刪住',
          danger: true
        });
        if (!confirmed) return;

        await db.deleteWorkout(id);
        expandedIds.delete(id);
        await app.refreshWorkoutsCache();
        render();
        showToast('已刪除該課訓練', 'info');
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
