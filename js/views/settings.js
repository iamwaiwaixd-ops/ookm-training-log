/**
 * 設定 / Settings View
 * - Language switcher (繁體中文 / English, default 繁體中文, saved & instant)
 * - Rest timer default seconds (default 90s; only editable here) + sound & vibration toggles (with iOS Safari note)
 * - JSON full backup export & import restore
 * - CSV export for Excel (UTF-8 BOM)
 * - Custom exercises list & delete
 * - wger open-source exercise database CC-BY-SA attribution
 */

import { db, getTodayDateStr } from '../db.js';
import { exerciseLibrary, getMuscleLabel, getExerciseDisplayName } from '../exercises.js';
import { generateWorkoutsCSV } from '../analytics.js';
import { getLang, t } from '../i18n.js';
import { escapeHtml, showToast, showConfirmDialog } from '../ui.js';

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 500);
}

export function createSettingsView(app) {
  let containerEl = null;
  let abortCtrl = null;

  function render() {
    if (!containerEl) return;
    const settings = app.state.settings;
    const lang = getLang();
    const workoutsCount = (app.state.workouts || []).length;
    const customList = exerciseLibrary.customExercises || [];
    const wgerCount = exerciseLibrary.wgerExercises.length;
    const wgerZhCount = exerciseLibrary.meta?.zhCount || 0;

    containerEl.innerHTML = `
      <section class="view-settings">
        <header class="page-header">
          <h1 class="page-title">${escapeHtml(t('settingsTitle'))}</h1>
          <p class="page-subtitle">${escapeHtml(t('settingsSubtitle'))}</p>
        </header>

        <!-- Language Switcher -->
        <div class="card settings-card">
          <h2 class="section-title">${escapeHtml(t('languageSection'))}</h2>
          <p class="setting-desc block-desc">${escapeHtml(t('languageDesc'))}</p>
          <div class="lang-toggle-grid" role="group" aria-label="Language">
            <button type="button" class="btn lang-btn ${lang === 'zh-Hant' ? 'btn-primary' : 'btn-secondary'}" data-lang-choice="zh-Hant">
              繁體中文
            </button>
            <button type="button" class="btn lang-btn ${lang === 'en' ? 'btn-primary' : 'btn-secondary'}" data-lang-choice="en">
              English
            </button>
          </div>
        </div>

        <!-- Rest Timer Settings -->
        <div class="card settings-card">
          <h2 class="section-title">${escapeHtml(t('restTimerSection'))}</h2>
          <div class="setting-row">
            <div>
              <div class="setting-label">${escapeHtml(t('defaultRestLabel'))}</div>
              <div class="setting-desc">${escapeHtml(t('defaultRestDesc'))}</div>
            </div>
            <div class="rest-stepper">
              <button type="button" class="btn-step" data-rest-delta="-15">-15</button>
              <input type="number" id="setting-rest-input" class="rest-num-input" min="15" max="600" step="5" value="${settings.defaultRestSeconds}" aria-label="${escapeHtml(t('defaultRestLabel'))}" />
              <button type="button" class="btn-step" data-rest-delta="15">+15</button>
            </div>
          </div>

          <div class="muscle-chips-wrap rest-presets-row">
            ${[60, 90, 120, 150, 180].map((sec) => `
              <button type="button" class="chip ${settings.defaultRestSeconds === sec ? 'active' : ''}" data-rest-preset="${sec}">${escapeHtml(t('secUnit', sec))}</button>
            `).join('')}
          </div>

          <label class="setting-toggle-row">
            <div>
              <div class="setting-label">${escapeHtml(t('soundToggleLabel'))}</div>
              <div class="setting-desc">${escapeHtml(t('soundToggleDesc'))}</div>
            </div>
            <input type="checkbox" id="setting-sound" class="toggle-input" ${settings.restTimerSound ? 'checked' : ''} />
          </label>

          <label class="setting-toggle-row">
            <div>
              <div class="setting-label">${escapeHtml(t('vibrateToggleLabel'))}</div>
              <div class="setting-desc">${escapeHtml(t('vibrateToggleDesc'))}</div>
            </div>
            <input type="checkbox" id="setting-vibrate" class="toggle-input" ${settings.restTimerVibrate ? 'checked' : ''} />
          </label>
        </div>

        <!-- Backup Export / Import -->
        <div class="card settings-card">
          <h2 class="section-title">${escapeHtml(t('backupSection'))}</h2>
          <p class="setting-desc block-desc">${escapeHtml(t('backupDesc'))}</p>
          <div class="data-stats-pill">
            ${t('localStatsText', workoutsCount, customList.length)}
          </div>

          <div class="settings-btn-stack">
            <button type="button" id="btn-export-json" class="btn btn-primary btn-full">
              ${escapeHtml(t('exportJsonBtn'))}
            </button>

            <label class="btn btn-secondary btn-full file-btn-label">
              ${escapeHtml(t('importJsonBtn'))}
              <input type="file" id="input-import-json" accept="application/json,.json" hidden />
            </label>

            <button type="button" id="btn-export-csv" class="btn btn-outline-accent btn-full">
              ${escapeHtml(t('exportCsvBtn'))}
            </button>
          </div>
        </div>

        <!-- Custom Exercises Management -->
        <div class="card settings-card">
          <h2 class="section-title">${escapeHtml(t('customManageTitle', customList.length))}</h2>
          ${customList.length === 0
            ? `<p class="empty-inline">${escapeHtml(t('customManageEmpty'))}</p>`
            : `<div class="custom-ex-list">
                ${customList.map((ex) => {
                  const uniquePrimary = Array.from(new Set(ex.primaryMuscles || []));
                  return `
                    <div class="custom-ex-row">
                      <div class="custom-ex-info">
                        <div class="custom-ex-name">${escapeHtml(getExerciseDisplayName(ex))}</div>
                        <div class="custom-ex-meta">
                          ${uniquePrimary.map((k) => `<span class="muscle-tag">${escapeHtml(getMuscleLabel(k))}</span>`).join('')}
                          <span class="equip-tag">${escapeHtml(exerciseLibrary.formatEquipment(ex.equipment))}</span>
                        </div>
                      </div>
                      <button type="button" class="btn-icon-ghost danger-text" data-delete-custom="${escapeHtml(ex.id)}" data-custom-name="${escapeHtml(getExerciseDisplayName(ex))}" aria-label="${escapeHtml(t('delete'))}">🗑</button>
                    </div>
                  `;
                }).join('')}
              </div>`
          }
        </div>

        <!-- Attribution & App Info -->
        <div class="card settings-card attribution-card">
          <h2 class="section-title">${escapeHtml(t('aboutSection'))}</h2>
          <p class="setting-desc block-desc">${t('aboutSubtitle')}</p>
          <div class="attr-box">
            <div class="attr-title">${escapeHtml(t('attrTitle'))}</div>
            <p class="attr-text">${t('attrBody', wgerCount, wgerZhCount)}</p>
          </div>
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
    render();

    container.addEventListener('click', async (e) => {
      const langBtn = e.target.closest('[data-lang-choice]');
      if (langBtn) {
        const nextLang = langBtn.dataset.langChoice;
        if (nextLang !== getLang()) {
          await app.updateSettings({ language: nextLang });
          render();
          showToast(t('langChangedToast'), 'success');
        }
        return;
      }

      const deltaBtn = e.target.closest('[data-rest-delta]');
      if (deltaBtn) {
        const cur = Number(app.state.settings.defaultRestSeconds) || 90;
        const next = Math.max(15, Math.min(600, cur + Number(deltaBtn.dataset.restDelta)));
        await app.updateSettings({ defaultRestSeconds: next });
        render();
        return;
      }

      const presetBtn = e.target.closest('[data-rest-preset]');
      if (presetBtn) {
        const sec = Number(presetBtn.dataset.restPreset);
        await app.updateSettings({ defaultRestSeconds: sec });
        render();
        showToast(t('restUpdatedToast', sec), 'success');
        return;
      }

      if (e.target.closest('#btn-export-json')) {
        const data = await db.exportAllData();
        const jsonStr = JSON.stringify(data, null, 2);
        const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
        triggerDownload(blob, `ookm-fitness-backup-${getTodayDateStr()}.json`);
        showToast(t('exportedJsonToast'), 'success');
        return;
      }

      if (e.target.closest('#btn-export-csv')) {
        const workouts = await db.getWorkouts();
        if (workouts.length === 0) {
          showToast(t('noWorkoutCsvErr'), 'error');
          return;
        }
        const csv = generateWorkoutsCSV(workouts);
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        triggerDownload(blob, `ookm-fitness-workouts-${getTodayDateStr()}.csv`);
        showToast(t('exportedCsvToast'), 'success');
        return;
      }

      const delCustomBtn = e.target.closest('[data-delete-custom]');
      if (delCustomBtn) {
        const id = delCustomBtn.dataset.deleteCustom;
        const name = delCustomBtn.dataset.customName;
        const ok = await showConfirmDialog({
          title: t('delCustomTitle'),
          message: t('delCustomMsg', name),
          confirmText: t('delete'),
          cancelText: t('cancel'),
          danger: true
        });
        if (!ok) return;
        await db.deleteCustomExercise(id);
        const customList = await db.getCustomExercises();
        exerciseLibrary.setCustomExercises(customList);
        render();
        showToast(t('delCustomToast', name));
      }
    }, { signal });

    container.addEventListener('change', async (e) => {
      if (e.target.id === 'setting-rest-input') {
        const val = Math.max(15, Math.min(600, parseInt(e.target.value, 10) || 90));
        await app.updateSettings({ defaultRestSeconds: val });
        render();
        return;
      }

      if (e.target.id === 'setting-sound') {
        await app.updateSettings({ restTimerSound: e.target.checked });
        return;
      }

      if (e.target.id === 'setting-vibrate') {
        await app.updateSettings({ restTimerVibrate: e.target.checked });
        return;
      }

      if (e.target.id === 'input-import-json') {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;

        try {
          const text = await file.text();
          const parsed = JSON.parse(text);
          if (!parsed || !Array.isArray(parsed.workouts)) {
            throw new Error(t('importInvalidErr'));
          }

          const wkCount = parsed.workouts.length;
          const ceCount = Array.isArray(parsed.customExercises) ? parsed.customExercises.length : 0;

          const confirmed = await showConfirmDialog({
            title: t('importConfirmTitle'),
            message: t('importConfirmMsg', wkCount, ceCount),
            confirmText: t('importConfirmBtn'),
            cancelText: t('cancel'),
            danger: true
          });
          if (!confirmed) return;

          const res = await db.importAllData(parsed);
          await app.reloadAllState();
          render();
          showToast(t('importSuccessToast', res.workoutsRestored), 'success');
        } catch (err) {
          console.error(err);
          showToast(t('importFailToast', err.message || 'JSON error'), 'error');
        }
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
