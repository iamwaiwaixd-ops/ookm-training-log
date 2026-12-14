/**
 * 設定 (Settings) View
 * - Rest timer default seconds (default 90s) + sound/vibration toggles
 * - JSON full backup export & import restore
 * - CSV export for Excel (UTF-8 BOM)
 * - Custom exercises list & delete
 * - wger open-source exercise database CC-BY-SA attribution
 */

import { db, getTodayDateStr } from '../db.js';
import { exerciseLibrary, getMuscleLabel, getExerciseDisplayName } from '../exercises.js';
import { generateWorkoutsCSV } from '../analytics.js';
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
    const workoutsCount = (app.state.workouts || []).length;
    const customList = exerciseLibrary.customExercises || [];
    const wgerCount = exerciseLibrary.wgerExercises.length;
    const wgerZhCount = exerciseLibrary.meta?.zhCount || 0;

    containerEl.innerHTML = `
      <section class="view-settings">
        <header class="page-header">
          <h1 class="page-title">設定</h1>
          <p class="page-subtitle">計時器、本機備份還原同動作庫資訊</p>
        </header>

        <!-- Rest Timer Settings -->
        <div class="card settings-card">
          <h2 class="section-title">組間休息計時器</h2>
          <div class="setting-row">
            <div>
              <div class="setting-label">預設休息時間（秒）</div>
              <div class="setting-desc">完成一組後自動開始倒數（預設 90 秒）</div>
            </div>
            <div class="rest-stepper">
              <button type="button" class="btn-step" data-rest-delta="-15">-15</button>
              <input type="number" id="setting-rest-input" class="rest-num-input" min="15" max="600" step="5" value="${settings.defaultRestSeconds}" aria-label="預設休息秒數" />
              <button type="button" class="btn-step" data-rest-delta="15">+15</button>
            </div>
          </div>

          <div class="muscle-chips-wrap rest-presets-row">
            ${[60, 90, 120, 150, 180].map((sec) => `
              <button type="button" class="chip ${settings.defaultRestSeconds === sec ? 'active' : ''}" data-rest-preset="${sec}">${sec} 秒</button>
            `).join('')}
          </div>

          <label class="setting-toggle-row">
            <div>
              <div class="setting-label">夠鐘提示聲</div>
              <div class="setting-desc">倒數完畢發出提示音</div>
            </div>
            <input type="checkbox" id="setting-sound" class="toggle-input" ${settings.restTimerSound ? 'checked' : ''} />
          </label>

          <label class="setting-toggle-row">
            <div>
              <div class="setting-label">夠鐘震動提醒</div>
              <div class="setting-desc">支援震動嘅手機瀏覽器生效</div>
            </div>
            <input type="checkbox" id="setting-vibrate" class="toggle-input" ${settings.restTimerVibrate ? 'checked' : ''} />
          </label>
        </div>

        <!-- Backup Export / Import -->
        <div class="card settings-card">
          <h2 class="section-title">數據備份同匯出</h2>
          <p class="setting-desc block-desc">
            全部訓練紀錄只存喺你部手機本機（IndexedDB），完全離線運作、唔會上傳去任何伺服器。建議定期匯出 JSON 備份。
          </p>
          <div class="data-stats-pill">
            目前本機紀錄：<strong>${workoutsCount}</strong> 課訓練 · <strong>${customList.length}</strong> 個自訂動作
          </div>

          <div class="settings-btn-stack">
            <button type="button" id="btn-export-json" class="btn btn-primary btn-full">
              📦 匯出全部數據（JSON 備份）
            </button>

            <label class="btn btn-secondary btn-full file-btn-label">
              📥 匯入 JSON 還原備份
              <input type="file" id="input-import-json" accept="application/json,.json" hidden />
            </label>

            <button type="button" id="btn-export-csv" class="btn btn-outline-accent btn-full">
              📊 匯出訓練紀錄 CSV（Excel 用）
            </button>
          </div>
        </div>

        <!-- Custom Exercises Management -->
        <div class="card settings-card">
          <h2 class="section-title">自訂動作管理（${customList.length}）</h2>
          ${customList.length === 0
            ? '<p class="empty-inline">暫時未有自訂動作。你可以喺「今日訓練 → 加入動作」入面隨時新增。</p>'
            : `<div class="custom-ex-list">
                ${customList.map((ex) => `
                  <div class="custom-ex-row">
                    <div class="custom-ex-info">
                      <div class="custom-ex-name">${escapeHtml(getExerciseDisplayName(ex))}</div>
                      <div class="custom-ex-meta">
                        ${(ex.primaryMuscles || []).map((k) => `<span class="muscle-tag">${escapeHtml(getMuscleLabel(k))}</span>`).join('')}
                        <span class="equip-tag">${escapeHtml(exerciseLibrary.formatEquipment(ex.equipment))}</span>
                      </div>
                    </div>
                    <button type="button" class="btn-icon-ghost danger-text" data-delete-custom="${escapeHtml(ex.id)}" data-custom-name="${escapeHtml(getExerciseDisplayName(ex))}" aria-label="刪除自訂動作">🗑</button>
                  </div>
                `).join('')}
              </div>`
          }
        </div>

        <!-- Attribution & App Info -->
        <div class="card settings-card attribution-card">
          <h2 class="section-title">關於同資料來源</h2>
          <p class="setting-desc block-desc">
            <strong>OOKM Fitness 訓練量記錄</strong> · 本機離線 PWA（v1.0）
          </p>
          <div class="attr-box">
            <div class="attr-title">動作資料庫授權標示</div>
            <p class="attr-text">
              內置英文動作清單（共 ${wgerCount} 個動作，其中 ${wgerZhCount} 個配對常用繁體中文名）來自開源專案
              <a href="https://wger.de" target="_blank" rel="noopener">wger Workout Manager</a>
              （API：<code>https://wger.de/api/v2/</code>），採用
              <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">Creative Commons Attribution-ShareAlike 4.0 (CC-BY-SA 4.0)</a>
              授權，已預先打包入本機離線使用。
            </p>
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
        showToast(`預設休息時間已改為 ${sec} 秒`, 'success');
        return;
      }

      if (e.target.closest('#btn-export-json')) {
        const data = await db.exportAllData();
        const jsonStr = JSON.stringify(data, null, 2);
        const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
        triggerDownload(blob, `ookm-fitness-backup-${getTodayDateStr()}.json`);
        showToast('已匯出 JSON 備份檔案', 'success');
        return;
      }

      if (e.target.closest('#btn-export-csv')) {
        const workouts = await db.getWorkouts();
        if (workouts.length === 0) {
          showToast('暫時未有訓練紀錄可以匯出', 'error');
          return;
        }
        const csv = generateWorkoutsCSV(workouts);
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        triggerDownload(blob, `ookm-fitness-workouts-${getTodayDateStr()}.csv`);
        showToast('已匯出 Excel CSV 檔案', 'success');
        return;
      }

      const delCustomBtn = e.target.closest('[data-delete-custom]');
      if (delCustomBtn) {
        const id = delCustomBtn.dataset.deleteCustom;
        const name = delCustomBtn.dataset.customName;
        const ok = await showConfirmDialog({
          title: '刪除自訂動作？',
          message: `確定要刪除自訂動作「${name}」？（已記錄嘅歷史訓練唔會受影響）`,
          confirmText: '確定刪除',
          danger: true
        });
        if (!ok) return;
        await db.deleteCustomExercise(id);
        const customList = await db.getCustomExercises();
        exerciseLibrary.setCustomExercises(customList);
        render();
        showToast(`已刪除「${name}」`);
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
            throw new Error('檔案格式唔啱，搵唔到訓練紀錄');
          }

          const wkCount = parsed.workouts.length;
          const ceCount = Array.isArray(parsed.customExercises) ? parsed.customExercises.length : 0;

          const confirmed = await showConfirmDialog({
            title: '確認匯入還原？',
            message: `呢個備份包含 ${wkCount} 課訓練同 ${ceCount} 個自訂動作。還原會覆蓋目前本機嘅紀錄，確定繼續？`,
            confirmText: '確定還原',
            cancelText: '取消',
            danger: true
          });
          if (!confirmed) return;

          const res = await db.importAllData(parsed);
          await app.reloadAllState();
          render();
          showToast(`成功還原 ${res.workoutsRestored} 課訓練！`, 'success');
        } catch (err) {
          console.error(err);
          showToast(`匯入失敗：${err.message || 'JSON 格式錯誤'}`, 'error');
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
