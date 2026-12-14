/**
 * 今日訓練 (Today's Workout) View
 * - Date selector (pick any date, jump back to today)
 * - Quick-logging exercise cards (weight kg, reps, RIR 0-5)
 * - One-tap "複製上一組一撳完成" + automatic rest timer
 * - Sticky rest timer bar (default 90s, adjustable)
 * - Fast offline Exercise Picker (wger 940+ exercises + Traditional Chinese + custom)
 * - Custom Exercise creation modal (10 muscle groups)
 */

import { db, generateId, getTodayDateStr } from '../db.js';
import {
  MUSCLE_GROUPS,
  exerciseLibrary,
  getMuscleLabel,
  getExerciseDisplayName
} from '../exercises.js';
import { calcWorkoutSummary, resolveEntryExercise } from '../analytics.js';
import { restTimer, formatSeconds } from '../timer.js';
import {
  escapeHtml,
  formatDateCantonese,
  formatNumber,
  shiftDateStr,
  showToast,
  showConfirmDialog
} from '../ui.js';

const RIR_OPTIONS = [0, 1, 2, 3, 4, 5];
const QUICK_REST_PRESETS = [60, 90, 120, 180];
const CUSTOM_EQUIP_PRESETS = ['槓鈴', '啞鈴', '機械', '滑輪機', '徒手', '壺鈴'];

export function createTodayView(app) {
  let activeDate = getTodayDateStr();
  let activeWorkoutId = null;
  let currentWorkout = null;
  let unsubscribeTimer = null;
  let containerEl = null;
  let saveDebounce = null;

  async function loadWorkoutForDate(dateStr, specificWorkoutId = null) {
    activeDate = dateStr || getTodayDateStr();
    let found = null;
    if (specificWorkoutId) {
      found = await db.getWorkoutById(specificWorkoutId);
    }
    if (!found) {
      found = await db.getWorkoutByDate(activeDate);
    }

    if (found) {
      activeWorkoutId = found.id;
      currentWorkout = found;
    } else {
      activeWorkoutId = null;
      currentWorkout = {
        id: null,
        date: activeDate,
        entries: []
      };
    }
  }

  async function persistWorkout() {
    if (!currentWorkout) return;
    if (currentWorkout.entries.length === 0) {
      if (currentWorkout.id) {
        await db.deleteWorkout(currentWorkout.id);
        currentWorkout.id = null;
        activeWorkoutId = null;
        await app.refreshWorkoutsCache();
      }
      return;
    }
    const saved = await db.saveWorkout(currentWorkout);
    currentWorkout = saved;
    activeWorkoutId = saved.id;
    await app.refreshWorkoutsCache();
  }

  function findLastSessionBestSet(exerciseId) {
    const workouts = app.state.workouts || [];
    for (const w of workouts) {
      if (w.id === currentWorkout?.id) continue;
      if (w.date > activeDate) continue;
      for (const entry of w.entries || []) {
        if (entry.exerciseId !== exerciseId) continue;
        const done = (entry.sets || []).filter((s) => s.completed !== false && (Number(s.reps) || 0) > 0);
        if (done.length) {
          // Pick heaviest set (or highest weight then reps)
          const best = [...done].sort((a, b) => (b.weight - a.weight) || (b.reps - a.reps))[0];
          return { date: w.date, weight: best.weight, reps: best.reps, rir: best.rir };
        }
      }
    }
    return null;
  }

  function renderTimerBar(state) {
    const bar = containerEl?.querySelector('#rest-timer-bar');
    if (!bar) return;

    const pct = Math.round(state.progress * 100);
    if (state.running) {
      bar.className = 'timer-bar timer-running';
      bar.innerHTML = `
        <div class="timer-progress-track"><div class="timer-progress-fill" style="width:${pct}%"></div></div>
        <div class="timer-row">
          <div class="timer-info">
            <span class="timer-badge">抖緊</span>
            <span class="timer-clock">${formatSeconds(state.remainingSec)}</span>
          </div>
          <div class="timer-controls">
            <button type="button" class="btn-timer-ctrl" data-timer-action="minus15">-15s</button>
            <button type="button" class="btn-timer-ctrl" data-timer-action="plus15">+15s</button>
            <button type="button" class="btn-timer-ctrl btn-timer-stop" data-timer-action="stop">跳過</button>
          </div>
        </div>
      `;
    } else if (state.finished) {
      bar.className = 'timer-bar timer-finished';
      bar.innerHTML = `
        <div class="timer-row">
          <div class="timer-info">
            <span class="timer-badge timer-badge-done">夠鐘！</span>
            <span class="timer-done-text">開下一組啦！</span>
          </div>
          <div class="timer-controls">
            <button type="button" class="btn-timer-ctrl btn-timer-primary" data-timer-action="start">再計</button>
            <button type="button" class="btn-timer-ctrl" data-timer-action="stop">收起</button>
          </div>
        </div>
      `;
    } else {
      bar.className = 'timer-bar timer-idle';
      bar.innerHTML = `
        <div class="timer-row">
          <button type="button" class="timer-start-pill" data-timer-action="start">
            <span class="timer-icon">⏱</span>
            <span>休息計時 <strong>${formatSeconds(state.durationSec)}</strong></span>
          </button>
          <div class="timer-presets">
            ${QUICK_REST_PRESETS.map((sec) => `
              <button type="button" class="timer-preset-btn ${state.durationSec === sec ? 'active' : ''}" data-timer-preset="${sec}">${sec}s</button>
            `).join('')}
          </div>
        </div>
      `;
    }
  }

  function renderSummaryBar() {
    const el = containerEl?.querySelector('#today-summary');
    if (!el || !currentWorkout) return;
    const sum = calcWorkoutSummary(currentWorkout);
    el.innerHTML = `
      <div class="summary-chip">
        <span class="summary-val">${sum.exerciseCount}</span>
        <span class="summary-lbl">個動作</span>
      </div>
      <div class="summary-chip">
        <span class="summary-val accent">${sum.effectiveSets}</span>
        <span class="summary-lbl">有效組 (RIR 0-3)</span>
      </div>
      <div class="summary-chip">
        <span class="summary-val">${formatNumber(sum.tonnage)}</span>
        <span class="summary-lbl">總噸位 kg</span>
      </div>
    `;
  }

  function renderEntryCard(entry, entryIdx) {
    const ex = resolveEntryExercise(entry);
    const displayName = getExerciseDisplayName(ex);
    const showSubEn = ex?.nameZh && ex?.nameEn && ex.nameZh !== ex.nameEn;
    const muscles = (ex?.primaryMuscles || []).map((k) => `<span class="muscle-tag">${escapeHtml(getMuscleLabel(k))}</span>`).join('');
    const equip = exerciseLibrary.formatEquipment(ex?.equipment);
    const lastBest = findLastSessionBestSet(entry.exerciseId);
    const hasSets = entry.sets.length > 0;

    const setsHtml = entry.sets.map((s, sIdx) => {
      const isDone = s.completed !== false;
      const isEff = isDone && Number(s.reps) > 0 && Number(s.rir) >= 0 && Number(s.rir) <= 3;
      return `
        <div class="set-row ${isDone ? 'set-completed' : 'set-pending'}" data-entry-idx="${entryIdx}" data-set-idx="${sIdx}">
          <span class="set-num">${sIdx + 1}</span>
          <input
            type="number"
            inputmode="decimal"
            step="0.5"
            min="0"
            max="1000"
            class="set-input"
            data-field="weight"
            value="${s.weight === '' ? '' : s.weight}"
            placeholder="kg"
            aria-label="第${sIdx + 1}組重量"
          />
          <input
            type="number"
            inputmode="numeric"
            step="1"
            min="0"
            max="200"
            class="set-input"
            data-field="reps"
            value="${s.reps === '' ? '' : s.reps}"
            placeholder="次"
            aria-label="第${sIdx + 1}組次數"
          />
          <select class="set-rir-select ${isEff ? 'rir-eff' : 'rir-warmup'}" data-field="rir" aria-label="第${sIdx + 1}組 RIR">
            ${RIR_OPTIONS.map((r) => `<option value="${r}" ${Number(s.rir) === r ? 'selected' : ''}>${r}</option>`).join('')}
          </select>
          <button
            type="button"
            class="btn-set-check ${isDone ? 'checked' : ''}"
            data-action="toggle-set"
            aria-label="${isDone ? '取消完成' : '標記完成'}"
            title="${isDone ? '已完成' : '一撳完成'}"
          >✓</button>
          <button
            type="button"
            class="btn-set-del"
            data-action="delete-set"
            aria-label="刪除此組"
          >×</button>
        </div>
      `;
    }).join('');

    return `
      <article class="card exercise-card" data-entry-idx="${entryIdx}">
        <div class="exercise-card-head">
          <div class="exercise-title-wrap">
            <h2 class="exercise-title">${escapeHtml(displayName)}</h2>
            ${showSubEn ? `<div class="exercise-sub-en">${escapeHtml(ex.nameEn)}</div>` : ''}
            <div class="exercise-meta">
              ${muscles}
              <span class="equip-tag">${escapeHtml(equip)}</span>
            </div>
            ${lastBest ? `<div class="last-session-hint">上次參考：${lastBest.weight}kg × ${lastBest.reps}（RIR ${lastBest.rir}）</div>` : ''}
          </div>
          <button type="button" class="btn-icon-ghost" data-action="remove-entry" data-entry-idx="${entryIdx}" aria-label="移除動作" title="移除動作">✕</button>
        </div>

        ${hasSets ? `
          <div class="sets-table-head">
            <span>組</span>
            <span>重量 (kg)</span>
            <span>次數</span>
            <span>RIR</span>
            <span>完成</span>
            <span></span>
          </div>
          <div class="sets-list">
            ${setsHtml}
          </div>
        ` : `<div class="sets-empty-hint">未有組數，撳下面即刻開始記錄</div>`}

        <div class="exercise-quick-actions">
          ${hasSets ? `
            <button type="button" class="btn btn-primary btn-quick-copy" data-action="copy-complete-set" data-entry-idx="${entryIdx}">
              ⚡ 複製上一組一撳完成
            </button>
            <button type="button" class="btn btn-secondary btn-add-set" data-action="add-set" data-entry-idx="${entryIdx}">
              + 加組
            </button>
          ` : `
            <button type="button" class="btn btn-primary btn-full" data-action="add-set" data-entry-idx="${entryIdx}">
              + 加入第 1 組
            </button>
          `}
        </div>
      </article>
    `;
  }

  function renderEntriesList() {
    const listEl = containerEl?.querySelector('#today-entries-list');
    if (!listEl || !currentWorkout) return;

    if (currentWorkout.entries.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state card">
          <div class="empty-icon">🏋️</div>
          <h2 class="empty-title">今日操咩好？</h2>
          <p class="empty-desc">撳下面「加入動作」開始記錄，支援離線搜尋 940+ 個動作，或者自訂你嘅專屬動作。</p>
        </div>
      `;
    } else {
      listEl.innerHTML = currentWorkout.entries.map((entry, idx) => renderEntryCard(entry, idx)).join('');
    }
    renderSummaryBar();
  }

  function openExercisePickerModal() {
    const host = document.getElementById('modal-root');
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop sheet-backdrop';

    let searchQuery = '';
    let selectedMuscle = 'all';

    backdrop.innerHTML = `
      <div class="bottom-sheet picker-sheet" role="dialog" aria-modal="true" aria-label="選擇訓練動作">
        <div class="sheet-header">
          <h3 class="sheet-title">揀個動作</h3>
          <div class="sheet-header-actions">
            <button type="button" class="btn btn-sm btn-outline-accent" data-action="open-custom">+ 自訂動作</button>
            <button type="button" class="btn-icon-ghost" data-action="close" aria-label="關閉">✕</button>
          </div>
        </div>

        <div class="picker-search-wrap">
          <input
            type="search"
            id="picker-search-input"
            class="search-input"
            placeholder="搜尋中文或英文（如：臥推、深蹲、Bench）"
            autocomplete="off"
          />
        </div>

        <div class="muscle-chips-wrap" id="picker-muscle-chips">
          <button type="button" class="chip active" data-muscle="all">全部</button>
          ${MUSCLE_GROUPS.map((m) => `
            <button type="button" class="chip" data-muscle="${m.key}">${escapeHtml(m.label)}</button>
          `).join('')}
        </div>

        <div class="picker-count-bar" id="picker-count-bar"></div>
        <div class="picker-list" id="picker-results"></div>
        <div class="picker-footer-attr">
          動作庫來源：<a href="https://wger.de" target="_blank" rel="noopener">wger</a>（CC-BY-SA 4.0，已打包本機離線使用）
        </div>
      </div>
    `;

    const resultsEl = backdrop.querySelector('#picker-results');
    const countEl = backdrop.querySelector('#picker-count-bar');
    const searchInput = backdrop.querySelector('#picker-search-input');
    const chipsWrap = backdrop.querySelector('#picker-muscle-chips');

    const renderList = () => {
      const items = exerciseLibrary.search({ query: searchQuery, muscle: selectedMuscle, limit: 150 });
      countEl.textContent = searchQuery || selectedMuscle !== 'all'
        ? `搵到 ${items.length}${items.length === 150 ? '+' : ''} 個動作`
        : `共 ${exerciseLibrary.getAll().length} 個動作（常用中文動作排最前）`;

      if (items.length === 0) {
        resultsEl.innerHTML = `
          <div class="picker-empty">
            <p>搵唔到「${escapeHtml(searchQuery)}」相關動作</p>
            <button type="button" class="btn btn-primary" data-action="open-custom">自己新增呢個動作</button>
          </div>
        `;
        return;
      }

      resultsEl.innerHTML = items.map((ex) => {
        const displayName = getExerciseDisplayName(ex);
        const showEn = ex.nameZh && ex.nameEn && ex.nameZh !== ex.nameEn;
        const primaryTags = (ex.primaryMuscles || [])
          .map((k) => `<span class="muscle-tag">${escapeHtml(getMuscleLabel(k))}</span>`)
          .join('');
        const secondaryTags = (ex.secondaryMuscles || [])
          .map((k) => `<span class="muscle-tag secondary">${escapeHtml(getMuscleLabel(k))}</span>`)
          .join('');
        const equipText = exerciseLibrary.formatEquipment(ex.equipment);

        return `
          <button type="button" class="picker-item" data-exercise-id="${escapeHtml(ex.id)}">
            <div class="picker-item-main">
              <div class="picker-item-title">
                ${escapeHtml(displayName)}
                ${ex.source === 'custom' ? '<span class="custom-badge">自訂</span>' : ''}
              </div>
              ${showEn ? `<div class="picker-item-en">${escapeHtml(ex.nameEn)}</div>` : ''}
              <div class="picker-item-tags">
                ${primaryTags}
                ${secondaryTags}
                <span class="equip-tag">${escapeHtml(equipText)}</span>
              </div>
            </div>
            <span class="picker-item-add">＋</span>
          </button>
        `;
      }).join('');
    };

    const closeModal = () => backdrop.remove();

    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      renderList();
    });

    chipsWrap.addEventListener('click', (e) => {
      const chip = e.target.closest('.chip[data-muscle]');
      if (!chip) return;
      selectedMuscle = chip.dataset.muscle;
      chipsWrap.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === chip));
      renderList();
    });

    backdrop.addEventListener('click', async (e) => {
      if (e.target === backdrop) {
        closeModal();
        return;
      }
      const actionBtn = e.target.closest('[data-action]');
      if (actionBtn) {
        if (actionBtn.dataset.action === 'close') {
          closeModal();
        } else if (actionBtn.dataset.action === 'open-custom') {
          const prefill = searchQuery.trim();
          closeModal();
          openCustomExerciseModal(prefill);
        }
        return;
      }
      const itemBtn = e.target.closest('.picker-item[data-exercise-id]');
      if (itemBtn) {
        const exId = itemBtn.dataset.exerciseId;
        await addExerciseToWorkout(exId);
        closeModal();
      }
    });

    host.appendChild(backdrop);
    renderList();
    setTimeout(() => searchInput.focus(), 60);
  }

  function openCustomExerciseModal(prefillName = '') {
    const host = document.getElementById('modal-root');
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop sheet-backdrop';

    let selectedPrimary = 'chest';
    const selectedSecondary = new Set();
    let selectedEquip = '啞鈴';

    backdrop.innerHTML = `
      <div class="bottom-sheet custom-ex-sheet" role="dialog" aria-modal="true" aria-label="新增自訂動作">
        <div class="sheet-header">
          <h3 class="sheet-title">新增自訂動作</h3>
          <button type="button" class="btn-icon-ghost" data-action="close" aria-label="關閉">✕</button>
        </div>

        <form id="custom-ex-form" class="sheet-form">
          <label class="field-label">
            <span>動作名稱 *</span>
            <input type="text" id="custom-name-zh" class="text-input" value="${escapeHtml(prefillName)}" placeholder="例如：單手啞鈴划船、上斜機械推胸" required />
          </label>

          <label class="field-label">
            <span>英文名（選填，方便搜尋）</span>
            <input type="text" id="custom-name-en" class="text-input" placeholder="例如：Chest Supported Machine Row" />
          </label>

          <div class="field-group">
            <div class="field-label-text">主要肌肉群 *</div>
            <div class="muscle-chips-wrap" id="custom-primary-chips">
              ${MUSCLE_GROUPS.map((m) => `
                <button type="button" class="chip ${m.key === selectedPrimary ? 'active' : ''}" data-primary="${m.key}">${escapeHtml(m.label)}</button>
              `).join('')}
            </div>
          </div>

          <div class="field-group">
            <div class="field-label-text">次要肌肉群（選填，可多選）</div>
            <div class="muscle-chips-wrap" id="custom-secondary-chips">
              ${MUSCLE_GROUPS.map((m) => `
                <button type="button" class="chip" data-secondary="${m.key}">${escapeHtml(m.label)}</button>
              `).join('')}
            </div>
          </div>

          <div class="field-group">
            <div class="field-label-text">器材</div>
            <div class="muscle-chips-wrap" id="custom-equip-chips">
              ${CUSTOM_EQUIP_PRESETS.map((eq) => `
                <button type="button" class="chip ${eq === selectedEquip ? 'active' : ''}" data-equip="${escapeHtml(eq)}">${escapeHtml(eq)}</button>
              `).join('')}
            </div>
          </div>

          <div class="sheet-form-actions">
            <button type="button" class="btn btn-secondary" data-action="close">取消</button>
            <button type="submit" class="btn btn-primary">儲存並加入訓練</button>
          </div>
        </form>
      </div>
    `;

    const closeModal = () => backdrop.remove();

    backdrop.querySelector('#custom-primary-chips').addEventListener('click', (e) => {
      const btn = e.target.closest('.chip[data-primary]');
      if (!btn) return;
      selectedPrimary = btn.dataset.primary;
      backdrop.querySelectorAll('#custom-primary-chips .chip').forEach((c) => {
        c.classList.toggle('active', c === btn);
      });
      // Prevent same muscle being both primary and secondary
      if (selectedSecondary.has(selectedPrimary)) {
        selectedSecondary.delete(selectedPrimary);
        const secBtn = backdrop.querySelector(`#custom-secondary-chips .chip[data-secondary="${selectedPrimary}"]`);
        if (secBtn) secBtn.classList.remove('active');
      }
    });

    backdrop.querySelector('#custom-secondary-chips').addEventListener('click', (e) => {
      const btn = e.target.closest('.chip[data-secondary]');
      if (!btn) return;
      const key = btn.dataset.secondary;
      if (key === selectedPrimary) return;
      if (selectedSecondary.has(key)) {
        selectedSecondary.delete(key);
        btn.classList.remove('active');
      } else {
        selectedSecondary.add(key);
        btn.classList.add('active');
      }
    });

    backdrop.querySelector('#custom-equip-chips').addEventListener('click', (e) => {
      const btn = e.target.closest('.chip[data-equip]');
      if (!btn) return;
      selectedEquip = btn.dataset.equip;
      backdrop.querySelectorAll('#custom-equip-chips .chip').forEach((c) => {
        c.classList.toggle('active', c === btn);
      });
    });

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop || e.target.closest('[data-action="close"]')) {
        closeModal();
      }
    });

    backdrop.querySelector('#custom-ex-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const rawZh = backdrop.querySelector('#custom-name-zh').value.trim();
      const rawEn = backdrop.querySelector('#custom-name-en').value.trim();
      if (!rawZh) {
        showToast('請輸入動作名稱', 'error');
        return;
      }

      const saved = await db.saveCustomExercise({
        nameZh: rawZh,
        nameEn: rawEn || rawZh,
        primaryMuscles: [selectedPrimary],
        secondaryMuscles: Array.from(selectedSecondary),
        equipment: [selectedEquip]
      });

      const allCustom = await db.getCustomExercises();
      exerciseLibrary.setCustomExercises(allCustom);
      closeModal();
      await addExerciseToWorkout(saved.id);
      showToast(`已新增並加入「${rawZh}」`, 'success');
    });

    host.appendChild(backdrop);
    setTimeout(() => backdrop.querySelector('#custom-name-zh')?.focus(), 60);
  }

  async function addExerciseToWorkout(exerciseId) {
    const ex = exerciseLibrary.getById(exerciseId);
    if (!ex) return;

    const lastBest = findLastSessionBestSet(ex.id);
    const initialSet = {
      id: generateId('set'),
      weight: lastBest ? lastBest.weight : '',
      reps: lastBest ? lastBest.reps : '',
      rir: lastBest ? lastBest.rir : 2,
      completed: false,
      completedAt: null
    };

    currentWorkout.entries.push({
      id: generateId('ent'),
      exerciseId: ex.id,
      exerciseSnapshot: {
        nameEn: ex.nameEn,
        nameZh: ex.nameZh,
        primaryMuscles: [...(ex.primaryMuscles || [])],
        secondaryMuscles: [...(ex.secondaryMuscles || [])],
        equipment: [...(ex.equipment || [])]
      },
      sets: [initialSet]
    });

    await persistWorkout();
    renderEntriesList();

    // Smooth scroll to newly added card
    const cards = containerEl.querySelectorAll('.exercise-card');
    const lastCard = cards[cards.length - 1];
    if (lastCard) lastCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  async function handleAddSet(entryIdx, autoComplete = false) {
    const entry = currentWorkout?.entries[entryIdx];
    if (!entry) return;

    const prev = entry.sets[entry.sets.length - 1];
    const lastBest = !prev ? findLastSessionBestSet(entry.exerciseId) : null;

    const weight = prev ? (prev.weight === '' ? 0 : Number(prev.weight)) : (lastBest ? lastBest.weight : '');
    const reps = prev ? (prev.reps === '' ? 0 : Number(prev.reps)) : (lastBest ? lastBest.reps : '');
    const rir = prev ? Number(prev.rir) : (lastBest ? lastBest.rir : 2);

    if (autoComplete && (!reps || Number(reps) <= 0)) {
      showToast('請先喺上一組填好次數先再複製完成', 'error');
      return;
    }

    entry.sets.push({
      id: generateId('set'),
      weight,
      reps,
      rir: Number.isFinite(rir) ? rir : 2,
      completed: autoComplete,
      completedAt: autoComplete ? new Date().toISOString() : null
    });

    await persistWorkout();
    renderEntriesList();

    if (autoComplete) {
      restTimer.start(app.state.settings.defaultRestSeconds);
      showToast(`第 ${entry.sets.length} 組已完成！開始計時`, 'success');
    }
  }

  async function handleToggleSet(entryIdx, setIdx) {
    const entry = currentWorkout?.entries[entryIdx];
    const set = entry?.sets[setIdx];
    if (!set) return;

    const nextDone = set.completed === false;
    if (nextDone && (set.reps === '' || Number(set.reps) <= 0)) {
      showToast('請先填寫呢組嘅次數', 'error');
      return;
    }
    if (nextDone && set.weight === '') {
      set.weight = 0;
    }

    set.completed = nextDone;
    set.completedAt = nextDone ? new Date().toISOString() : null;

    await persistWorkout();
    renderEntriesList();

    if (nextDone) {
      restTimer.start(app.state.settings.defaultRestSeconds);
    }
  }

  async function handleDeleteSet(entryIdx, setIdx) {
    const entry = currentWorkout?.entries[entryIdx];
    if (!entry) return;
    entry.sets.splice(setIdx, 1);
    await persistWorkout();
    renderEntriesList();
  }

  async function handleRemoveEntry(entryIdx) {
    const entry = currentWorkout?.entries[entryIdx];
    if (!entry) return;
    const ex = resolveEntryExercise(entry);
    const hasCompleted = entry.sets.some((s) => s.completed !== false);
    if (hasCompleted) {
      const ok = await showConfirmDialog({
        title: '移除動作？',
        message: `確定要喺呢課訓練入面移除「${getExerciseDisplayName(ex)}」同佢嘅所有組數？`,
        confirmText: '確定移除',
        danger: true
      });
      if (!ok) return;
    }
    currentWorkout.entries.splice(entryIdx, 1);
    await persistWorkout();
    renderEntriesList();
    showToast('已移除動作');
  }

  function updateDateHeader() {
    const label = containerEl?.querySelector('#today-date-label');
    const input = containerEl?.querySelector('#today-date-input');
    const backTodayBtn = containerEl?.querySelector('#btn-back-today');
    if (label) label.textContent = formatDateCantonese(activeDate);
    if (input) input.value = activeDate;
    if (backTodayBtn) {
      backTodayBtn.hidden = activeDate === getTodayDateStr();
    }
  }

  async function mount(container, params = {}) {
    containerEl = container;
    const targetDate = params.date || activeDate || getTodayDateStr();
    await loadWorkoutForDate(targetDate, params.workoutId || null);

    container.innerHTML = `
      <section class="view-today">
        <header class="top-header">
          <div class="brand-row">
            <div class="brand-mark">
              <span class="brand-ookm">OOKM</span>
              <span class="brand-sub">FITNESS</span>
            </div>
            <button type="button" id="btn-back-today" class="btn-chip-accent" ${activeDate === getTodayDateStr() ? 'hidden' : ''}>返今日</button>
          </div>

          <div class="date-nav-bar">
            <button type="button" class="btn-date-step" data-date-step="-1" aria-label="前一日">‹</button>
            <label class="date-picker-pill">
              <span id="today-date-label">${escapeHtml(formatDateCantonese(activeDate))}</span>
              <input type="date" id="today-date-input" value="${escapeHtml(activeDate)}" aria-label="揀訓練日期" />
            </label>
            <button type="button" class="btn-date-step" data-date-step="1" aria-label="後一日">›</button>
          </div>

          <div class="today-summary" id="today-summary"></div>
        </header>

        <div id="rest-timer-bar" class="timer-bar timer-idle"></div>

        <div id="today-entries-list" class="entries-list"></div>

        <div class="add-exercise-bar">
          <button type="button" id="btn-add-exercise" class="btn btn-primary btn-lg btn-full">
            ＋ 加入動作
          </button>
        </div>
      </section>
    `;

    renderEntriesList();

    // Subscribe to live rest timer updates
    if (unsubscribeTimer) unsubscribeTimer();
    unsubscribeTimer = restTimer.subscribe((st) => renderTimerBar(st));

    // Date navigation listeners
    container.querySelectorAll('.btn-date-step').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const delta = Number(btn.dataset.dateStep);
        await loadWorkoutForDate(shiftDateStr(activeDate, delta));
        updateDateHeader();
        renderEntriesList();
      });
    });

    container.querySelector('#today-date-input').addEventListener('change', async (e) => {
      if (!e.target.value) return;
      await loadWorkoutForDate(e.target.value);
      updateDateHeader();
      renderEntriesList();
    });

    container.querySelector('#btn-back-today').addEventListener('click', async () => {
      await loadWorkoutForDate(getTodayDateStr());
      updateDateHeader();
      renderEntriesList();
    });

    // Rest timer controls
    container.querySelector('#rest-timer-bar').addEventListener('click', async (e) => {
      const presetBtn = e.target.closest('[data-timer-preset]');
      if (presetBtn) {
        const sec = Number(presetBtn.dataset.timerPreset);
        await app.updateSettings({ defaultRestSeconds: sec });
        restTimer.start(sec);
        return;
      }
      const actBtn = e.target.closest('[data-timer-action]');
      if (!actBtn) return;
      const act = actBtn.dataset.timerAction;
      if (act === 'start') restTimer.start(app.state.settings.defaultRestSeconds);
      else if (act === 'minus15') restTimer.adjust(-15);
      else if (act === 'plus15') restTimer.adjust(15);
      else if (act === 'stop') restTimer.stop();
    });

    // Add exercise button
    container.querySelector('#btn-add-exercise').addEventListener('click', () => {
      openExercisePickerModal();
    });

    // Delegated events inside exercise list
    const entriesList = container.querySelector('#today-entries-list');

    entriesList.addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;

      if (action === 'add-set') {
        await handleAddSet(Number(btn.dataset.entryIdx), false);
      } else if (action === 'copy-complete-set') {
        await handleAddSet(Number(btn.dataset.entryIdx), true);
      } else if (action === 'remove-entry') {
        await handleRemoveEntry(Number(btn.dataset.entryIdx));
      } else if (action === 'toggle-set') {
        const row = btn.closest('.set-row');
        await handleToggleSet(Number(row.dataset.entryIdx), Number(row.dataset.setIdx));
      } else if (action === 'delete-set') {
        const row = btn.closest('.set-row');
        await handleDeleteSet(Number(row.dataset.entryIdx), Number(row.dataset.setIdx));
      }
    });

    // Save input changes smoothly without destroying focus
    const handleFieldChange = (e) => {
      const field = e.target.dataset?.field;
      if (!field) return;
      const row = e.target.closest('.set-row');
      if (!row) return;
      const entryIdx = Number(row.dataset.entryIdx);
      const setIdx = Number(row.dataset.setIdx);
      const set = currentWorkout?.entries[entryIdx]?.sets[setIdx];
      if (!set) return;

      if (field === 'weight') {
        set.weight = e.target.value === '' ? '' : Math.max(0, Number(e.target.value));
      } else if (field === 'reps') {
        set.reps = e.target.value === '' ? '' : Math.max(0, parseInt(e.target.value, 10) || 0);
      } else if (field === 'rir') {
        set.rir = Math.min(5, Math.max(0, parseInt(e.target.value, 10) || 0));
        const isEff = set.completed !== false && Number(set.reps) > 0 && set.rir <= 3;
        e.target.classList.toggle('rir-eff', isEff);
        e.target.classList.toggle('rir-warmup', !isEff);
      }

      renderSummaryBar();
      if (saveDebounce) clearTimeout(saveDebounce);
      saveDebounce = setTimeout(() => {
        persistWorkout();
      }, 220);
    };

    entriesList.addEventListener('input', handleFieldChange);
    entriesList.addEventListener('change', handleFieldChange);
  }

  function unmount() {
    if (saveDebounce) {
      clearTimeout(saveDebounce);
      saveDebounce = null;
      persistWorkout();
    }
    if (unsubscribeTimer) {
      unsubscribeTimer();
      unsubscribeTimer = null;
    }
    containerEl = null;
  }

  return { mount, unmount };
}
