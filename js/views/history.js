/**
 * 歷史 / Workout History View
 * - View all past workouts newest-first
 * - Expand to inspect every exercise and set (weight, reps, RIR)
 * - Edit workout (opens in Today view for full editing)
 * - Delete workout with explicit confirmation dialog
 */

import { db } from '../db.js';
import { getMuscleLabel, getExerciseDisplayName } from '../exercises.js';
import { calcWorkoutSummary, isEffectiveSet, resolveEntryExercise } from '../analytics.js';
import { t } from '../i18n.js';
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
          <h2 class="empty-title">${escapeHtml(t('historyEmptyTitle'))}</h2>
          <p class="empty-desc">${escapeHtml(t('historyEmptyDesc'))}</p>
          <button type="button" class="btn btn-primary" data-action="go-today">${escapeHtml(t('goLogWorkout'))}</button>
        </div>
      `
      : workouts.map((w) => {
          const sum = calcWorkoutSummary(w);
          const isOpen = expandedIds.has(w.id);
          const uniqueMuscles = Array.from(new Set(sum.muscles || []));
          const musclesHtml = uniqueMuscles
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
                      <div class="history-ex-name">${escapeHtml(getExerciseDisplayName(ex))}${entry.groupType ? ` <span class="group-badge group-badge-${entry.groupType}">${entry.groupType === 'giant' ? 'Giant set' : 'Super set'}</span>` : ''}</div>
                      <div class="history-sets-list">
                        ${sets.map((s, idx) => {
                          const eff = isEffectiveSet(s, sets[idx - 1]);
                          const pending = s.completed === false;
                          const isDrop = s.setType === 'drop';
                          return `
                            <div class="history-set-line ${pending ? 'pending' : ''} ${isDrop ? 'history-drop-line' : ''}">
                              <span class="h-set-idx">${isDrop ? '↳ Drop' : escapeHtml(t('setNumber', idx + 1))}</span>
                              <span class="h-set-val">${escapeHtml(t('setValFmt', s.weight, s.reps))}</span>
                              <span class="h-set-rir ${eff ? 'eff' : ''}">RIR ${s.rir}${pending ? escapeHtml(t('setPendingTag')) : ''}</span>
                            </div>
                          `;
                        }).join('')}
                      </div>
                    </div>
                  `;
                }).join('')}

                <div class="history-card-actions">
                  <button type="button" class="btn btn-secondary" data-action="edit-workout" data-workout-id="${escapeHtml(w.id)}" data-date="${escapeHtml(w.date)}">
                    ${escapeHtml(t('editWorkoutBtn'))}
                  </button>
                  <button type="button" class="btn btn-danger-outline" data-action="delete-workout" data-workout-id="${escapeHtml(w.id)}" data-date="${escapeHtml(w.date)}">
                    ${escapeHtml(t('deleteWorkoutBtn'))}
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
                <div class="history-muscles">${musclesHtml || `<span class="equip-tag">${escapeHtml(t('uncategorized'))}</span>`}</div>
                <div class="history-stats-row">
                  <span>${escapeHtml(t('histExCount', sum.exerciseCount))}</span>
                  <span>${t('histEffSets', sum.effectiveSets)}</span>
                  <span>${t('histTonnage', formatNumber(sum.tonnage))}</span>
                </div>
              </button>
              ${detailHtml}
            </article>
          `;
        }).join('');

    containerEl.innerHTML = `
      <section class="view-history">
        <header class="page-header">
          <h1 class="page-title">${escapeHtml(t('historyTitle'))}</h1>
          <p class="page-subtitle">${escapeHtml(t('historySubtitle', workouts.length))}</p>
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
          title: t('delWorkoutTitle'),
          message: t('delWorkoutMsg', dateLabel),
          confirmText: t('delWorkoutConfirm'),
          cancelText: t('delWorkoutCancel'),
          danger: true
        });
        if (!confirmed) return;

        await db.deleteWorkout(id);
        expandedIds.delete(id);
        await app.refreshWorkoutsCache();
        render();
        showToast(t('deletedWorkoutToast'), 'info');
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
