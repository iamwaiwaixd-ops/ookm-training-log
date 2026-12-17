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
import { backupManager, validateBackupPayload } from '../backup.js';
import { exerciseLibrary, getMuscleLabel, getExerciseDisplayName } from '../exercises.js';
import { generateWorkoutsCSV } from '../analytics.js';
import { getLang, t } from '../i18n.js';
import { escapeHtml, showToast, showConfirmDialog } from '../ui.js';
import { restTimer, normalizeTimerSoundType } from '../timer.js';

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

function formatDateTimeLocal(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function getSnapshotReasonLabel(reason) {
  if (reason === 'boot-sync') return t('snapshotReasonBoot');
  if (reason === 'pre-restore') return t('snapshotReasonPreRestore');
  if (reason === 'manual') return t('snapshotReasonManual');
  return t('snapshotReasonAuto');
}

export function createSettingsView(app) {
  let containerEl = null;
  let abortCtrl = null;
  let unsubscribeBackup = null;
  let snapshots = [];
  let isRestoring = false;

  async function refreshSnapshots() {
    await backupManager.flushPendingSnapshot();
    snapshots = await backupManager.listSnapshots();
  }

  function renderSnapshotsCard() {
    const available = backupManager.isAvailable();
    const listHtml = !available
      ? `<div class="snapshot-notice">${escapeHtml(t('snapshotsUnavailable'))}</div>`
      : snapshots.length === 0
        ? `<p class="empty-inline">${escapeHtml(t('snapshotsEmpty'))}</p>`
        : `<div class="snapshots-list">
            ${snapshots.map((snap) => {
              const dt = formatDateTimeLocal(snap.createdAt);
              const reasonKey = snap.reason || 'auto';
              const wCount = Number(snap.workoutCount) || 0;
              const sCount = Number(snap.setCount) || 0;
              const cCount = Number(snap.customExerciseCount) || 0;
              const ver = Number(snap.dataVersion) || 1;
              return `
                <div class="snapshot-row" data-snapshot-id="${escapeHtml(snap.id)}" data-snapshot-reason="${escapeHtml(reasonKey)}">
                  <div class="snapshot-info">
                    <div class="snapshot-top">
                      <span class="snapshot-time">${escapeHtml(dt)}</span>
                      <span class="snapshot-badge snapshot-badge-${escapeHtml(reasonKey)}">${escapeHtml(getSnapshotReasonLabel(reasonKey))}</span>
                    </div>
                    <div class="snapshot-meta">${escapeHtml(t('snapshotMetaLine', wCount, sCount, cCount, ver))}</div>
                  </div>
                  <button type="button" class="btn btn-secondary btn-sm snapshot-restore-btn" data-restore-snapshot="${escapeHtml(snap.id)}">
                    ${escapeHtml(t('restoreBtn'))}
                  </button>
                </div>
              `;
            }).join('')}
          </div>`;

    return `
      <div class="card settings-card" id="snapshots-card">
        <div class="snapshots-header-row">
          <h2 class="section-title">${escapeHtml(t('snapshotsSection', snapshots.length))}</h2>
          ${available ? `<button type="button" id="btn-create-snapshot" class="btn btn-outline-accent btn-sm">${escapeHtml(t('createSnapshotBtn'))}</button>` : ''}
        </div>
        <p class="setting-desc block-desc">${escapeHtml(t('snapshotsDesc'))}</p>
        ${listHtml}
      </div>
    `;
  }

  function render() {
    if (!containerEl) return;
    const settings = app.state.settings;
    const lang = getLang();
    const workoutsCount = (app.state.workouts || []).length;
    const customList = exerciseLibrary.customExercises || [];
    const wgerCount = exerciseLibrary.wgerExercises.length;
    const wgerZhCount = exerciseLibrary.meta?.zhCount || 0;
    const backupMeta = backupManager.getMeta();
    const selectedSoundType = normalizeTimerSoundType(settings.restTimerSoundType);
    const soundOptions = [
      ['gym-bell', t('soundGymBell')],
      ['classic-beep', t('soundClassicBeep')],
      ['whistle', t('soundWhistle')],
      ['chime', t('soundChime')],
      ['alarm', t('soundAlarm')]
    ];
    const lastExportHtml = backupMeta.lastExportedAt
      ? t('lastExportText', formatDateTimeLocal(backupMeta.lastExportedAt), backupMeta.lastExportedVersion || 0)
      : escapeHtml(t('neverExportedText'));

    const activeTheme = app.getTheme ? app.getTheme() : 'bold-v3';

    containerEl.innerHTML = `
      <section class="view-settings">
        <header class="page-header">
          <h1 class="page-title">${escapeHtml(t('settingsTitle'))}</h1>
          <p class="page-subtitle">${escapeHtml(t('settingsSubtitle'))}</p>
        </header>

        <!-- Theme Switcher (Bold v3 / Original, instant switch, stored in dedicated localStorage key) -->
        <div class="card settings-card" id="theme-settings-card">
          <h2 class="section-title">${escapeHtml(t('themeSection'))}</h2>
          <p class="setting-desc block-desc">${escapeHtml(t('themeDesc'))}</p>
          <div class="theme-toggle-grid" role="radiogroup" aria-label="Theme">
            <button type="button" class="btn theme-choice-btn ${activeTheme === 'bold-v3' ? 'btn-primary' : 'btn-secondary'}" data-theme-choice="bold-v3" aria-checked="${activeTheme === 'bold-v3'}">
              <span class="tc-title">Bold v3</span>
              <span class="tc-sub">${escapeHtml(t('themeBoldV3Desc'))}</span>
            </button>
            <button type="button" class="btn theme-choice-btn ${activeTheme === 'original' ? 'btn-primary' : 'btn-secondary'}" data-theme-choice="original" aria-checked="${activeTheme === 'original'}">
              <span class="tc-title">${escapeHtml(t('themeOriginal'))}</span>
              <span class="tc-sub">${escapeHtml(t('themeOriginalDesc'))}</span>
            </button>
          </div>
        </div>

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

          <div class="sound-picker">
            <div class="setting-label">${escapeHtml(t('soundTypeLabel'))}</div>
            <div class="setting-desc">${escapeHtml(t('soundTypeDesc'))}</div>
            <div class="sound-options" role="radiogroup" aria-label="${escapeHtml(t('soundTypeLabel'))}">
              ${soundOptions.map(([value, label]) => `
                <div class="sound-option ${selectedSoundType === value ? 'active' : ''}">
                  <button type="button" class="sound-select-btn" data-sound-choice="${value}" data-sound-label="${escapeHtml(label)}" role="radio" aria-checked="${selectedSoundType === value}">
                    <span>${escapeHtml(label)}</span>
                    ${selectedSoundType === value ? `<span class="sound-selected-badge">${escapeHtml(t('selectedSoundBadge'))}</span>` : ''}
                  </button>
                  <button type="button" class="btn btn-secondary btn-sm sound-preview-btn" data-sound-preview="${value}" aria-label="${escapeHtml(t('previewSoundBtn'))} ${escapeHtml(label)}">
                    ${escapeHtml(t('previewSoundBtn'))}
                  </button>
                </div>
              `).join('')}
            </div>
          </div>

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
          <div class="export-meta-line" id="export-meta-line">${lastExportHtml}</div>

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

        <!-- IndexedDB Local Auto-Snapshots & Restore -->
        ${renderSnapshotsCard()}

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
    await refreshSnapshots();
    render();

    if (unsubscribeBackup) unsubscribeBackup();
    unsubscribeBackup = backupManager.onStatusChange(async () => {
      if (!containerEl || isRestoring) return;
      snapshots = await backupManager.listSnapshots();
      if (containerEl) render();
    });

    container.addEventListener('click', async (e) => {
      const themeBtn = e.target.closest('[data-theme-choice]');
      if (themeBtn) {
        const nextTheme = themeBtn.dataset.themeChoice;
        if (nextTheme !== app.getTheme()) {
          app.setTheme(nextTheme, true);
          render();
          const label = nextTheme === 'bold-v3' ? 'Bold v3' : t('themeOriginal');
          showToast(t('themeChangedToast', label), 'success');
        }
        return;
      }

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

      const previewBtn = e.target.closest('[data-sound-preview]');
      if (previewBtn) {
        restTimer.previewSound(previewBtn.dataset.soundPreview);
        return;
      }

      const soundBtn = e.target.closest('[data-sound-choice]');
      if (soundBtn) {
        const soundType = normalizeTimerSoundType(soundBtn.dataset.soundChoice);
        restTimer.previewSound(soundType);
        await app.updateSettings({ restTimerSound: true, restTimerSoundType: soundType });
        render();
        showToast(t('soundSelectedToast', soundBtn.dataset.soundLabel), 'success');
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
        try {
          await backupManager.exportBackupJson();
          app.updateExportReminder();
          render();
          showToast(t('exportedJsonToast'), 'success');
        } catch (err) {
          console.error('Export JSON failed:', err);
          showToast(t('importFailToast', err.message || 'Export error'), 'error');
        }
        return;
      }

      if (e.target.closest('#btn-create-snapshot')) {
        const btn = e.target.closest('#btn-create-snapshot');
        btn.disabled = true;
        try {
          const res = await backupManager.createSnapshot({ reason: 'manual', force: false });
          snapshots = await backupManager.listSnapshots();
          render();
          if (res.saved) {
            showToast(t('snapshotCreatedToast'), 'success');
          } else if (res.reason === 'duplicate') {
            showToast(t('snapshotUnchangedToast'), 'info');
          } else if (res.reason === 'empty-initial' || res.reason === 'empty') {
            showToast(t('snapshotsEmpty'), 'info');
          } else {
            showToast(t('snapshotFailedToast'), 'error');
          }
        } catch (err) {
          console.error(err);
          btn.disabled = false;
          showToast(t('snapshotFailedToast'), 'error');
        }
        return;
      }

      const restoreBtn = e.target.closest('[data-restore-snapshot]');
      if (restoreBtn) {
        if (isRestoring) return;
        const snapId = restoreBtn.dataset.restoreSnapshot;
        const inspected = await backupManager.inspectSnapshotForRestore(snapId);
        if (!inspected.valid || !inspected.snapshot) {
          showToast(t('restoreCorruptToast'), 'error');
          return;
        }

        const snap = inspected.snapshot;
        const dt = formatDateTimeLocal(snap.createdAt);
        const wCount = Array.isArray(snap.payload?.workouts) ? snap.payload.workouts.length : 0;
        const cCount = Array.isArray(snap.payload?.customExercises) ? snap.payload.customExercises.length : 0;
        const ver = Number(snap.dataVersion) || 1;

        const confirmed = await showConfirmDialog({
          title: t('restoreConfirmTitle'),
          message: t('restoreConfirmMsg', dt, wCount, cCount, ver),
          confirmText: t('restoreConfirmBtn'),
          cancelText: t('cancel'),
          danger: false
        });
        if (!confirmed) return;

        isRestoring = true;
        restoreBtn.disabled = true;
        restoreBtn.textContent = t('restoringBtn');

        try {
          const res = await backupManager.restoreSnapshot(snapId);
          await app.reloadAllState();
          snapshots = await backupManager.listSnapshots();
          render();
          showToast(t('restoreSuccessToast', res.workoutsRestored), 'success');
        } catch (err) {
          console.error('Snapshot restore failed:', err);
          restoreBtn.disabled = false;
          restoreBtn.textContent = t('restoreBtn');
          if (err?.code === 'INVALID_SNAPSHOT') {
            showToast(t('restoreCorruptToast'), 'error');
          } else {
            showToast(t('restoreFailToast', err?.message || 'Unknown error'), 'error');
          }
        } finally {
          isRestoring = false;
        }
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
          danger: false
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
          const check = validateBackupPayload(parsed);
          if (!check.valid) {
            throw new Error(t('importInvalidErr'));
          }

          const wkCount = parsed.workouts.length;
          const ceCount = Array.isArray(parsed.customExercises) ? parsed.customExercises.length : 0;

          const preview = await db.mergeImportData(parsed, undefined, true);
          const confirmed = await showConfirmDialog({
            title: t('importConfirmTitle'),
            message: `合併匯入：新增 ${preview.added}、更新 ${preview.updated}、不變 ${preview.unchanged}；自訂動作新增 ${preview.customAdded}、更新 ${preview.customUpdated}。現有記錄唔會被覆蓋刪除。`,
            confirmText: t('importConfirmBtn'),
            cancelText: t('cancel'),
            danger: false
          });
          if (!confirmed) return;

          // Save safety pre-restore snapshot before overwriting
          await backupManager.createSnapshot({ reason: 'pre-restore', force: true, skipEmpty: false });
          const res = await db.mergeImportData(parsed);
          await backupManager.syncAfterExternalImport();
          await app.reloadAllState();
          snapshots = await backupManager.listSnapshots();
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
    if (unsubscribeBackup) {
      unsubscribeBackup();
      unsubscribeBackup = null;
    }
    if (abortCtrl) {
      abortCtrl.abort();
      abortCtrl = null;
    }
    containerEl = null;
  }

  return { mount, unmount };
}
