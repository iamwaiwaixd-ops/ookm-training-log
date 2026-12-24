/**
 * 今日訓練 / Today's Workout View
 * - Date selector (pick any date, jump back to today)
 * - Quick-logging exercise cards (weight kg, reps, RIR 0-5)
 * - One-tap Copy Prev & Complete + automatic rest timer
 * - Sticky rest timer bar:
 *   * Updates clock & progress in-place during countdown (never destroys buttons mid-tap!)
 *   * Preset buttons apply to THIS rest only (never overwrite saved default)
 *   * Unlocks Web Audio synchronously inside click gesture
 * - Fast offline Exercise Picker + Custom Exercise creation modal
 */

import { db, generateId, getTodayDateStr } from '../db.js';
import {
  MUSCLE_GROUPS,
  HARDEST_AT_TYPES,
  MUSCLE_LENGTH_TYPES,
  getMuscleLengthLabel,
  getHardestAtLabel,
  DELT_HEADS,
  CHEST_REGIONS,
  exerciseLibrary,
  getMuscleLabel,
  getDeltHeadLabel,
  getChestRegionLabel,
  getExerciseDisplayName,
  getExerciseSecondaryName,
  getExerciseAliases
} from '../exercises.js';
import { calcWorkoutSummary, resolveEntryExercise } from '../analytics.js';
import { restTimer, formatSeconds, normalizeTimerSoundType } from '../timer.js';
import { getLang, t } from '../i18n.js';
import { getMuscleSimUrl } from '../muscle-sim-map.js';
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
const CUSTOM_EQUIP_KEYS = ['Barbell', 'Dumbbell', '機械', 'Cable machine', 'none (bodyweight exercise)', 'Kettlebell'];

function clearDeepLinkExerciseParam() {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('exercise')) {
      url.searchParams.delete('exercise');
      const nextUrl = `${url.pathname}${url.search}${url.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  } catch {
    // Ignore history API errors in restricted environments
  }
}

export function createTodayView(app) {
  let activeDate = getTodayDateStr();
  let activeWorkoutId = null;
  let currentWorkout = null;
  let unsubscribeTimer = null;
  let containerEl = null;
  let saveDebounce = null;
  let renderedTimerSignature = '';
  let isSubmittingExercise = false;
  // Pending super/giant group waiting for more exercises to be picked:
  // { groupId, groupType, remaining, date }
  let pendingGroup = null;

  const GROUP_TARGET = { superset: 2, giant: 3 };
  const groupTypeName = (type) => (type === 'giant' ? 'Giant set' : 'Super set');

  function groupMembers(groupId) {
    if (!groupId || !currentWorkout) return [];
    return currentWorkout.entries
      .map((entry, idx) => ({ entry, idx }))
      .filter(({ entry }) => entry.groupId === groupId);
  }

  function groupLetter(groupId) {
    const seen = [];
    for (const entry of currentWorkout?.entries || []) {
      if (entry.groupId && !seen.includes(entry.groupId)) seen.push(entry.groupId);
    }
    const i = seen.indexOf(groupId);
    return i >= 0 ? String.fromCharCode(65 + (i % 26)) : '';
  }

  /**
   * No rest inside a drop sequence or between exercises of a super/giant
   * group; rest timer only starts after the last drop / last group exercise.
   */
  function shouldStartRestAfter(entryIdx, setIdx) {
    const entry = currentWorkout?.entries[entryIdx];
    if (!entry) return true;
    const nextSet = entry.sets[setIdx + 1];
    if (nextSet?.setType === 'drop') return false;
    if (entry.groupId) {
      const members = groupMembers(entry.groupId);
      if (members.length > 1 && members[members.length - 1].idx !== entryIdx) return false;
    }
    return true;
  }

  async function loadWorkoutForDate(dateStr, specificWorkoutId = null) {
    activeDate = dateStr || getTodayDateStr();
    if (pendingGroup && pendingGroup.date !== activeDate) pendingGroup = null;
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
    if (saveDebounce) {
      clearTimeout(saveDebounce);
      saveDebounce = null;
    }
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
          const best = [...done].sort((a, b) => (b.weight - a.weight) || (b.reps - a.reps))[0];
          return { date: w.date, weight: best.weight, reps: best.reps, rir: best.rir };
        }
      }
    }
    return null;
  }

  /**
   * Renders rest timer bar without destroying DOM on every 250ms tick.
   * This guarantees the Skip / -15s / +15s buttons stay reliably clickable at all times.
   */
  function renderTimerBar(state) {
    const bar = containerEl?.querySelector('#rest-timer-bar');
    if (!bar) return;

    const mode = state.running ? 'running' : (state.finished ? 'finished' : 'idle');
    const pct = Math.round(state.progress * 100);
    const selectedSound = normalizeTimerSoundType(app.state.settings?.restTimerSoundType);
    const sig = `${mode}:${getLang()}:${mode === 'idle' ? `${state.defaultDurationSec}:${selectedSound}` : ''}`;

    if (mode === 'running' && renderedTimerSignature === sig) {
      const clockEl = bar.querySelector('.timer-clock');
      const fillEl = bar.querySelector('.timer-progress-fill');
      if (clockEl) clockEl.textContent = formatSeconds(state.remainingSec);
      if (fillEl) fillEl.style.width = `${pct}%`;
      return;
    }

    renderedTimerSignature = sig;

    if (mode === 'running') {
      bar.className = 'timer-bar timer-running';
      bar.innerHTML = `
        <div class="timer-progress-track" aria-hidden="true"><div class="timer-progress-fill" style="width:${pct}%"></div></div>
        <div class="timer-row">
          <div class="timer-info">
            <span class="timer-badge">${escapeHtml(t('restingBadge'))}</span>
            <span class="timer-clock">${formatSeconds(state.remainingSec)}</span>
          </div>
          <div class="timer-controls">
            <button type="button" class="btn-timer-ctrl" data-timer-action="minus15">-15s</button>
            <button type="button" class="btn-timer-ctrl" data-timer-action="plus15">+15s</button>
            <button type="button" class="btn-timer-ctrl btn-timer-stop" data-timer-action="stop">${escapeHtml(t('skipRest'))}</button>
          </div>
        </div>
      `;
    } else if (mode === 'finished') {
      bar.className = 'timer-bar timer-finished';
      bar.innerHTML = `
        <div class="timer-row">
          <div class="timer-info">
            <span class="timer-badge timer-badge-done">${escapeHtml(t('timesUpBadge'))}</span>
            <span class="timer-done-text">${escapeHtml(t('timesUpText'))}</span>
          </div>
          <div class="timer-controls">
            <button type="button" class="btn-timer-ctrl btn-timer-primary" data-timer-action="start">${escapeHtml(t('restartTimer'))}</button>
            <button type="button" class="btn-timer-ctrl" data-timer-action="stop">${escapeHtml(t('dismissTimer'))}</button>
          </div>
        </div>
      `;
    } else {
      bar.className = 'timer-bar timer-idle';
      bar.innerHTML = `
        <div class="timer-row">
          <button type="button" class="timer-start-pill" data-timer-action="start">
            <span class="timer-icon">⏱</span>
            <span>${escapeHtml(t('restTimerLabel'))} <strong>${formatSeconds(state.defaultDurationSec)}</strong></span>
          </button>
          <div class="timer-presets">
            ${QUICK_REST_PRESETS.map((sec) => `
              <button type="button" class="timer-preset-btn ${state.defaultDurationSec === sec ? 'active' : ''}" data-timer-preset="${sec}">${sec}s</button>
            `).join('')}
          </div>
          <label class="timer-sound-picker">🔔 ${escapeHtml(t('soundTypeLabel'))}
            <select id="timer-sound-select" aria-label="${escapeHtml(t('soundTypeLabel'))}">
              ${[['gym-bell','soundGymBell'],['classic-beep','soundClassicBeep'],['whistle','soundWhistle'],['chime','soundChime'],['alarm','soundAlarm']].map(([v,k])=>`<option value="${v}" ${selectedSound===v?'selected':''}>${escapeHtml(t(k))}</option>`).join('')}
            </select>
          </label>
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
        <span class="summary-lbl">${escapeHtml(t('exercisesCountLbl'))}</span>
      </div>
      <div class="summary-chip">
        <span class="summary-val accent">${sum.effectiveSets}</span>
        <span class="summary-lbl">${escapeHtml(t('effectiveSetsLbl'))}</span>
      </div>
      <div class="summary-chip">
        <span class="summary-val">${formatNumber(sum.tonnage)}</span>
        <span class="summary-lbl">${escapeHtml(t('tonnageKgLbl'))}</span>
      </div>
    `;
  }

  function renderEntryCard(entry, entryIdx) {
    const ex = resolveEntryExercise(entry);
    const displayName = getExerciseDisplayName(ex);
    const subName = getExerciseSecondaryName(ex);
    const uniquePrimary = Array.from(new Set(ex?.primaryMuscles || []));
    const muscles = uniquePrimary.map((k) => `<span class="muscle-tag">${escapeHtml(getMuscleLabel(k))}</span>`).join('');
    const equip = exerciseLibrary.formatEquipment(ex?.equipment);
    const simUrl = getMuscleSimUrl(ex?.id || entry.exerciseId);
    const lastBest = findLastSessionBestSet(entry.exerciseId);
    const hasSets = entry.sets.length > 0;

    let normalSetCount = 0;
    const setsHtml = entry.sets.map((s, sIdx) => {
      const isDone = s.completed !== false;
      const isDrop = s.setType === 'drop';
      if (!isDrop) normalSetCount++;
      const setLabel = isDrop ? '↳' : String(normalSetCount);
      const isEff = isDone && !isDrop && Number(s.reps) > 0 && Number(s.rir) >= 0 && Number(s.rir) <= 3;
      return `
        <div class="set-row ${isDone ? 'set-completed' : 'set-pending'} ${isDrop ? 'set-drop' : ''}" data-entry-idx="${entryIdx}" data-set-idx="${sIdx}">
          <span class="set-num ${isDrop ? 'set-num-drop' : ''}" title="${isDrop ? escapeHtml(t('dropSetLabel')) : ''}">${setLabel}</span>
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
            aria-label="${escapeHtml(t('setWeightAria', sIdx + 1))}"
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
            placeholder="${getLang() === 'en' ? 'reps' : '次'}"
            aria-label="${escapeHtml(t('setRepsAria', sIdx + 1))}"
          />
          <select class="set-rir-select ${isEff ? 'rir-eff' : 'rir-warmup'}" data-field="rir" aria-label="${escapeHtml(t('setRirAria', sIdx + 1))}">
            ${RIR_OPTIONS.map((r) => `<option value="${r}" ${Number(s.rir) === r ? 'selected' : ''}>${r}</option>`).join('')}
          </select>
          <button
            type="button"
            class="btn-set-check ${isDone ? 'checked' : ''}"
            data-action="toggle-set"
            aria-label="${escapeHtml(isDone ? t('unmarkDoneAria') : t('markDoneAria'))}"
            title="${escapeHtml(isDone ? t('doneTitle') : t('oneTapDoneTitle'))}"
          >✓</button>
          <button
            type="button"
            class="btn-set-del"
            data-action="delete-set"
            aria-label="${escapeHtml(t('deleteSetAria'))}"
          >×</button>
        </div>
      `;
    }).join('');

    const members = entry.groupId ? groupMembers(entry.groupId) : [];
    const groupPos = members.findIndex((m) => m.idx === entryIdx) + 1;
    const groupBadgeHtml = entry.groupId ? `
            <div class="group-badge-row">
              <span class="group-badge group-badge-${entry.groupType || 'superset'}">🔗 ${escapeHtml(t('groupBadge', groupTypeName(entry.groupType), groupLetter(entry.groupId), groupPos, members.length))}</span>
              ${pendingGroup?.groupId === entry.groupId ? `<span class="group-waiting">${escapeHtml(t('groupWaiting', groupTypeName(entry.groupType), pendingGroup.remaining))}</span>` : ''}
              <button type="button" class="btn-group-unlink" data-action="unlink-group" data-entry-idx="${entryIdx}">${escapeHtml(t('unlinkGroupBtn'))}</button>
            </div>` : '';

    return `
      <article class="card exercise-card ${entry.groupId ? `exercise-card-grouped grouped-${entry.groupType || 'superset'}` : ''}" data-entry-idx="${entryIdx}" data-entry-id="${escapeHtml(entry.id || '')}" data-exercise-id="${escapeHtml(entry.exerciseId || '')}">
        <div class="exercise-card-head">
          <div class="exercise-title-wrap">
            <h2 class="exercise-title">${escapeHtml(displayName)}</h2>
            ${subName ? `<div class="exercise-sub-en">${escapeHtml(subName)}</div>` : ''}
            <div class="exercise-meta">
              ${muscles}
              <span class="equip-tag">${escapeHtml(equip)}</span>
              ${simUrl ? `<a class="muscle-sim-link" href="${escapeHtml(simUrl)}" target="_blank" rel="noopener">${escapeHtml(t('openMuscleSim'))}</a>` : ''}
            </div>
            ${ex?.setupNote ? `<div class="exercise-setup-note">${escapeHtml(getLang() === 'en' ? (ex.setupNote.en || ex.setupNote.zh) : (ex.setupNote.zh || ex.setupNote.en))}</div>` : ''}
            ${groupBadgeHtml}
            ${lastBest ? `<div class="last-session-hint">${escapeHtml(t('lastRef', lastBest.weight, lastBest.reps, lastBest.rir))}</div>` : ''}
          </div>
          <button type="button" class="btn-icon-ghost" data-action="remove-entry" data-entry-idx="${entryIdx}" aria-label="${escapeHtml(t('removeExerciseAria'))}" title="${escapeHtml(t('removeExerciseAria'))}">✕</button>
        </div>

        ${hasSets ? `
          <div class="sets-table-head">
            <span>${escapeHtml(t('colSet'))}</span>
            <span>${escapeHtml(t('colWeight'))}</span>
            <span>${escapeHtml(t('colReps'))}</span>
            <span>${escapeHtml(t('colRir'))}</span>
            <span>${escapeHtml(t('colDone'))}</span>
            <span></span>
          </div>
          <div class="sets-list">
            ${setsHtml}
          </div>
        ` : `<div class="sets-empty-hint">${escapeHtml(t('noSetsHint'))}</div>`}

        <div class="exercise-quick-actions">
          ${hasSets ? `
            <button type="button" class="btn btn-primary btn-quick-copy" data-action="copy-complete-set" data-entry-idx="${entryIdx}">
              ${escapeHtml(t('copyCompleteSet'))}
            </button>
            <button type="button" class="btn btn-secondary btn-add-set" data-action="add-set" data-entry-idx="${entryIdx}">
              ${escapeHtml(t('addSet'))}
            </button>
          ` : `
            <button type="button" class="btn btn-primary btn-full" data-action="add-set" data-entry-idx="${entryIdx}">
              ${escapeHtml(t('addFirstSet'))}
            </button>
          `}
        </div>
        <div class="technique-actions">
          <button type="button" class="btn btn-technique" data-action="add-drop-set" data-entry-idx="${entryIdx}">${escapeHtml(t('addDropSet'))}</button>
          ${entry.groupId ? `
            <button type="button" class="btn btn-technique" data-action="add-to-group" data-entry-idx="${entryIdx}">${escapeHtml(t('addToGroupBtn'))}</button>
          ` : `
            <button type="button" class="btn btn-technique" data-action="make-group" data-group-type="superset" data-entry-idx="${entryIdx}">${escapeHtml(t('superSetBtn'))}</button>
            <button type="button" class="btn btn-technique" data-action="make-group" data-group-type="giant" data-entry-idx="${entryIdx}">${escapeHtml(t('giantSetBtn'))}</button>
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
          <h2 class="empty-title">${escapeHtml(t('emptyTodayTitle'))}</h2>
          <p class="empty-desc">${escapeHtml(t('emptyTodayDesc'))}</p>
        </div>
      `;
    } else {
      listEl.innerHTML = currentWorkout.entries.map((entry, idx) => renderEntryCard(entry, idx)).join('');
    }
    renderSummaryBar();
  }

  function openExercisePickerModal(initialOptions = {}) {
    const host = document.getElementById('modal-root');
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop sheet-backdrop';

    let focusExerciseId = initialOptions.focusExerciseId || '';
    const focusEx = focusExerciseId ? exerciseLibrary.getById(focusExerciseId) : null;
    let searchQuery = focusEx ? getExerciseDisplayName(focusEx) : (initialOptions.initialQuery || '');
    let selectedMuscle = 'all';
    let selectedDeltHead = 'all';
    let selectedChestRegion = 'all';
    let selectedHardestAt = 'all';
    let selectedMuscleLength = 'all';
    // Common exercises first: last-30-day use count + recency weight, per user.
    const usageScores = {};
    const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - 30);
    for (const w of app.state.workouts || []) {
      const d = new Date(`${w.date}T00:00:00`);
      if (Number.isNaN(d.getTime()) || d < cutoff) continue;
      const ageDays = Math.max(0, (Date.now() - d.getTime()) / 86400000);
      const recency = Math.max(0, 30 - ageDays);
      for (const entry of w.entries || []) {
        usageScores[entry.exerciseId] = (usageScores[entry.exerciseId] || 0) + 100 + recency;
      }
    }

    backdrop.innerHTML = `
      <div class="bottom-sheet picker-sheet" role="dialog" aria-modal="true" aria-label="${escapeHtml(t('pickExerciseTitle'))}">
        <div class="sheet-header">
          <h3 class="sheet-title">${escapeHtml(t('pickExerciseTitle'))}</h3>
          <div class="sheet-header-actions">
            <button type="button" class="btn btn-sm btn-outline-accent" data-action="open-custom">${escapeHtml(t('addCustomBtn'))}</button>
            <button type="button" class="btn-icon-ghost" data-action="close" aria-label="${escapeHtml(t('close'))}">✕</button>
          </div>
        </div>

        <div class="picker-search-wrap">
          <input
            type="search"
            id="picker-search-input"
            class="search-input"
            value="${escapeHtml(searchQuery)}"
            placeholder="${escapeHtml(t('searchPlaceholder'))}"
            autocomplete="off"
          />
        </div>

        <div class="muscle-chips-wrap" id="picker-muscle-chips">
          <button type="button" class="chip active" data-muscle="all">${escapeHtml(t('all'))}</button>
          ${MUSCLE_GROUPS.map((m) => `
            <button type="button" class="chip" data-muscle="${m.key}">${escapeHtml(getMuscleLabel(m.key))}</button>
          `).join('')}
        </div>

        <div class="picker-filter-row" id="picker-delt-row" hidden>
          <span class="picker-filter-label">${escapeHtml(t('deltFilterLabel'))}</span>
          <div class="delt-chips-wrap" id="picker-delt-chips" aria-label="${escapeHtml(t('deltFilterLabel'))}">
            <button type="button" class="chip chip-sm chip-delt active" data-delt="all">${escapeHtml(t('deltAll'))}</button>
            ${DELT_HEADS.map((dh) => `
              <button type="button" class="chip chip-sm chip-delt chip-delt-${dh.key}" data-delt="${dh.key}">${escapeHtml(getDeltHeadLabel(dh.key))}</button>
            `).join('')}
          </div>
        </div>

        <div class="picker-filter-row" id="picker-chest-row" hidden>
          <span class="picker-filter-label">${escapeHtml(t('chestFilterLabel'))}</span>
          <div class="chest-chips-wrap" id="picker-chest-chips" aria-label="${escapeHtml(t('chestFilterLabel'))}">
            <button type="button" class="chip chip-sm chip-chest active" data-chest="all">${escapeHtml(t('chestAll'))}</button>
            ${CHEST_REGIONS.map((cr) => `
              <button type="button" class="chip chip-sm chip-chest chip-chest-${cr.key}" data-chest="${cr.key}">${escapeHtml(getChestRegionLabel(cr.key))}</button>
            `).join('')}
          </div>
        </div>

        <div class="picker-filter-row">
          <span class="picker-filter-label">${escapeHtml(getLang() === 'en' ? 'Hardest at' : '最吃力位置')}</span>
          <div class="tension-chips-wrap" id="picker-hardest-chips">
            <button type="button" class="chip chip-sm active" data-hardest="all">${escapeHtml(t('tensionAll'))}</button>
            ${HARDEST_AT_TYPES.map((h) => `
              <button type="button" class="chip chip-sm" data-hardest="${h.key}">${escapeHtml(getLang() === 'en' ? h.en : h.zh)}</button>
            `).join('')}
          </div>
        </div>

        <div class="picker-filter-row">
          <span class="picker-filter-label">${escapeHtml(getLang() === 'en' ? 'Muscle length' : '肌肉長度')}</span>
          <div class="tension-chips-wrap" id="picker-length-chips">
            <button type="button" class="chip chip-sm active" data-length="all">${escapeHtml(t('tensionAll'))}</button>
            ${MUSCLE_LENGTH_TYPES.map((h) => `
              <button type="button" class="chip chip-sm" data-length="${h.key}">${escapeHtml(getLang() === 'en' ? h.en : h.zh)}</button>
            `).join('')}
          </div>
        </div>
        <div class="picker-count-bar" id="picker-count-bar"></div>
        <div class="picker-list" id="picker-results"></div>
        <div class="picker-footer-attr">
          ${escapeHtml(t('pickerAttrPrefix'))}<a href="https://wger.de" target="_blank" rel="noopener">wger</a>${escapeHtml(t('pickerAttrSuffix'))}
        </div>
      </div>
    `;

    const sheetEl = backdrop.querySelector('.picker-sheet');
    const resultsEl = backdrop.querySelector('#picker-results');
    const countEl = backdrop.querySelector('#picker-count-bar');
    const searchInput = backdrop.querySelector('#picker-search-input');
    const chipsWrap = backdrop.querySelector('#picker-muscle-chips');
    const deltRow = backdrop.querySelector('#picker-delt-row');
    const deltWrap = backdrop.querySelector('#picker-delt-chips');
    const chestRow = backdrop.querySelector('#picker-chest-row');
    const chestWrap = backdrop.querySelector('#picker-chest-chips');
    const hardestWrap = backdrop.querySelector('#picker-hardest-chips');
    const lengthWrap = backdrop.querySelector('#picker-length-chips');
    const submitState = { isSubmitting: false };

    const setPickerSubmitting = (locked, activeItem = null) => {
      if (sheetEl) sheetEl.classList.toggle('is-submitting', locked);
      searchInput.disabled = locked;
      backdrop.querySelectorAll('button').forEach((btn) => {
        btn.disabled = locked;
      });
      backdrop.querySelectorAll('.picker-item[data-exercise-id]').forEach((item) => {
        if (locked) {
          item.setAttribute('aria-disabled', 'true');
          item.setAttribute('tabindex', '-1');
        } else {
          item.removeAttribute('aria-disabled');
          item.setAttribute('tabindex', '0');
          item.classList.remove('is-submitting');
          item.removeAttribute('aria-busy');
        }
      });
      if (activeItem) {
        activeItem.classList.toggle('is-submitting', locked);
        if (locked) activeItem.setAttribute('aria-busy', 'true');
        else activeItem.removeAttribute('aria-busy');
        const addBadge = activeItem.querySelector('.picker-item-add');
        if (addBadge) addBadge.textContent = locked ? '…' : '＋';
      }
    };

    const renderPickerItem = (ex) => {
      const displayName = getExerciseDisplayName(ex);
      const subName = getExerciseSecondaryName(ex);
      const aliases = getExerciseAliases(ex);
      const primaryUnique = Array.from(new Set(ex.primaryMuscles || []));
      const primarySet = new Set(primaryUnique);
      const secondaryUnique = Array.from(new Set(ex.secondaryMuscles || [])).filter((k) => !primarySet.has(k));

      const primaryTags = primaryUnique
        .map((k) => `<span class="muscle-tag">${escapeHtml(getMuscleLabel(k))}</span>`)
        .join('');
      const secondaryTags = secondaryUnique
        .map((k) => `<span class="muscle-tag secondary">${escapeHtml(getMuscleLabel(k))}</span>`)
        .join('');
      const hardestLabel = getHardestAtLabel(ex);
      const hardestTag = hardestLabel ? `<span class="tension-badge tension-${ex.hardest_at}">${escapeHtml(getLang() === 'en' ? 'Hardest: ' : '最吃力：')}${escapeHtml(hardestLabel)}</span>` : '';
      const lengthLabel = getMuscleLengthLabel(ex);
      const lengthTag = lengthLabel ? `<span class="tension-badge length-${ex.muscle_length}">${escapeHtml(getLang() === 'en' ? 'Length: ' : '肌肉長度：')}${escapeHtml(lengthLabel)}</span>` : '';
      const deltLabel = getDeltHeadLabel(ex.delt_head);
      const deltTag = deltLabel ? `<span class="delt-badge delt-${ex.delt_head}">${escapeHtml(deltLabel)}</span>` : '';
      const chestLabel = getChestRegionLabel(ex.chest_region);
      const chestTag = chestLabel ? `<span class="chest-badge chest-${ex.chest_region}">${escapeHtml(chestLabel)}</span>` : '';
      const equipText = exerciseLibrary.formatEquipment(ex.equipment);
      const simUrl = getMuscleSimUrl(ex.id);
      const isFocused = focusExerciseId && ex.id === focusExerciseId;

      return `
        <div class="picker-item${isFocused ? ' picker-item-focused' : ''}" role="button" tabindex="0" data-exercise-id="${escapeHtml(ex.id)}">
          <div class="picker-item-main">
            <div class="picker-item-title">
              ${escapeHtml(displayName)}
              ${ex.source === 'custom' ? `<span class="custom-badge">${escapeHtml(t('customBadge'))}</span>` : ''}
            </div>
            ${subName ? `<div class="picker-item-en">${escapeHtml(subName)}</div>` : ''}
            ${aliases.length ? `<div class="picker-item-alias">${escapeHtml(t('aliasPrefix'))}${escapeHtml(aliases.join(' / '))}</div>` : ''}
            ${ex.setupNote ? `<div class="picker-item-note">${escapeHtml(getLang() === 'en' ? (ex.setupNote.en || ex.setupNote.zh) : (ex.setupNote.zh || ex.setupNote.en))}</div>` : ''}
            <div class="picker-item-tags">
              ${hardestTag}
              ${lengthTag}
              ${deltTag}
              ${chestTag}
              ${primaryTags}
              ${secondaryTags}
              <span class="equip-tag">${escapeHtml(equipText)}</span>
              ${simUrl ? `<a class="picker-sim-link" href="${escapeHtml(simUrl)}" target="_blank" rel="noopener">${escapeHtml(t('openMuscleSim'))}</a>` : ''}
            </div>
          </div>
          <span class="picker-item-add">＋</span>
        </div>
      `;
    };

    const renderList = () => {
      const groupByTension = selectedMuscle !== 'all' && selectedHardestAt === 'all' && !searchQuery.trim();
      const limit = groupByTension ? 260 : 150;
      let items = exerciseLibrary.search({
        query: searchQuery,
        muscle: selectedMuscle,
        deltHead: selectedMuscle === 'shoulders' ? selectedDeltHead : 'all',
        chestRegion: selectedMuscle === 'chest' ? selectedChestRegion : 'all',
        hardestAt: selectedHardestAt,
        muscleLength: selectedMuscleLength,
        usageScores,
        limit
      });
      if (focusExerciseId) {
        const target = exerciseLibrary.getById(focusExerciseId);
        if (target && !items.some((it) => it.id === focusExerciseId)) {
          items = [target, ...items];
        } else if (target) {
          items = [target, ...items.filter((it) => it.id !== focusExerciseId)];
        }
      }
      countEl.textContent = searchQuery || selectedMuscle !== 'all' || selectedHardestAt !== 'all' || selectedMuscleLength !== 'all'
        ? t('foundCount', items.length, items.length === limit)
        : t('totalCount', exerciseLibrary.getAll().length);

      if (items.length === 0) {
        const emptyHint = searchQuery || selectedHardestAt;
        resultsEl.innerHTML = `
          <div class="picker-empty">
            <p>${escapeHtml(t('noSearchMatch', emptyHint))}</p>
            <button type="button" class="btn btn-primary" data-action="open-custom">${escapeHtml(t('createThisExercise'))}</button>
          </div>
        `;
        return;
      }

      if (groupByTension) {
        const buckets = { stretched: [], middle: [], shortened: [], even: [], setup: [], machine: [], varies: [], none: [] };
        for (const ex of items) {
          const key = ex.hardest_at && buckets[ex.hardest_at] ? ex.hardest_at : 'none';
          buckets[key].push(ex);
        }
        const order = HARDEST_AT_TYPES.map((h) => ({ key: h.key, label: getLang() === 'en' ? h.en : h.zh }));
        resultsEl.innerHTML = order
          .filter((g) => buckets[g.key].length > 0)
          .map((g) => `
            <div class="picker-group-section" data-tension-group="${g.key}">
              <div class="picker-group-head tension-head-${g.key}">
                <span>${escapeHtml(g.label)}</span>
                <span class="picker-group-count">${buckets[g.key].length}</span>
              </div>
              <div class="picker-group-items">
                ${buckets[g.key].map(renderPickerItem).join('')}
              </div>
            </div>
          `).join('');
        return;
      }

      resultsEl.innerHTML = items.map(renderPickerItem).join('');
    };

    const closeModal = () => backdrop.remove();

    const handleSelectExercise = async (itemBtn) => {
      if (!itemBtn || submitState.isSubmitting || isSubmittingExercise) return;
      const exId = itemBtn.dataset.exerciseId;
      if (!exId) return;

      submitState.isSubmitting = true;
      isSubmittingExercise = true;
      setPickerSubmitting(true, itemBtn);

      try {
        const added = await addExerciseToWorkout(exId);
        closeModal();
        await navigateToTodayAfterAdd(added);
      } catch (err) {
        console.error('Failed to add exercise:', err);
        submitState.isSubmitting = false;
        setPickerSubmitting(false, itemBtn);
        showToast(t('addExerciseErr'), 'error');
      } finally {
        isSubmittingExercise = false;
      }
    };

    searchInput.addEventListener('input', (e) => {
      if (submitState.isSubmitting) return;
      searchQuery = e.target.value;
      focusExerciseId = '';
      renderList();
    });

    chipsWrap.addEventListener('click', (e) => {
      if (submitState.isSubmitting) return;
      const chip = e.target.closest('.chip[data-muscle]');
      if (!chip) return;
      selectedMuscle = chip.dataset.muscle;
      chipsWrap.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === chip));
      const isShoulders = selectedMuscle === 'shoulders';
      deltRow.hidden = !isShoulders;
      if (!isShoulders) {
        selectedDeltHead = 'all';
        deltWrap.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c.dataset.delt === 'all'));
      }
      const isChest = selectedMuscle === 'chest';
      chestRow.hidden = !isChest;
      if (!isChest) {
        selectedChestRegion = 'all';
        chestWrap.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c.dataset.chest === 'all'));
      }
      renderList();
    });

    deltWrap.addEventListener('click', (e) => {
      if (submitState.isSubmitting) return;
      const chip = e.target.closest('.chip[data-delt]');
      if (!chip) return;
      selectedDeltHead = chip.dataset.delt;
      deltWrap.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === chip));
      renderList();
    });

    chestWrap.addEventListener('click', (e) => {
      if (submitState.isSubmitting) return;
      const chip = e.target.closest('.chip[data-chest]');
      if (!chip) return;
      selectedChestRegion = chip.dataset.chest;
      chestWrap.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === chip));
      renderList();
    });

    hardestWrap.addEventListener('click', (e) => {
      if (submitState.isSubmitting) return;
      const chip = e.target.closest('.chip[data-hardest]');
      if (!chip) return;
      selectedHardestAt = chip.dataset.hardest;
      hardestWrap.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === chip));
      renderList();
    });
    lengthWrap.addEventListener('click', (e) => {
      const chip = e.target.closest('.chip[data-length]');
      if (!chip) return;
      selectedMuscleLength = chip.dataset.length;
      lengthWrap.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === chip));
      renderList();
    });

    backdrop.addEventListener('click', async (e) => {
      if (e.target.closest('.picker-sim-link')) {
        e.stopPropagation();
        return;
      }
      if (submitState.isSubmitting) {
        e.preventDefault();
        return;
      }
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
        await handleSelectExercise(itemBtn);
      }
    });

    backdrop.addEventListener('keydown', async (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      if (submitState.isSubmitting) {
        e.preventDefault();
        return;
      }
      const itemBtn = e.target.closest('.picker-item[data-exercise-id]');
      if (!itemBtn || e.target.closest('.picker-sim-link')) return;
      e.preventDefault();
      await handleSelectExercise(itemBtn);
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
    let selectedEquip = 'Dumbbell';

    backdrop.innerHTML = `
      <div class="bottom-sheet custom-ex-sheet" role="dialog" aria-modal="true" aria-label="${escapeHtml(t('customExTitle'))}">
        <div class="sheet-header">
          <h3 class="sheet-title">${escapeHtml(t('customExTitle'))}</h3>
          <button type="button" class="btn-icon-ghost" data-action="close" aria-label="${escapeHtml(t('close'))}">✕</button>
        </div>

        <form id="custom-ex-form" class="sheet-form">
          <label class="field-label">
            <span>${escapeHtml(t('customExNameLabel'))}</span>
            <input type="text" id="custom-name-zh" class="text-input" value="${escapeHtml(prefillName)}" placeholder="${escapeHtml(t('customExNamePlaceholder'))}" required />
          </label>

          <label class="field-label">
            <span>${escapeHtml(t('customExEnLabel'))}</span>
            <input type="text" id="custom-name-en" class="text-input" placeholder="${escapeHtml(t('customExEnPlaceholder'))}" />
          </label>

          <div class="field-group">
            <div class="field-label-text">${escapeHtml(t('primaryMuscleLabel'))}</div>
            <div class="muscle-chips-wrap" id="custom-primary-chips">
              ${MUSCLE_GROUPS.map((m) => `
                <button type="button" class="chip ${m.key === selectedPrimary ? 'active' : ''}" data-primary="${m.key}">${escapeHtml(getMuscleLabel(m.key))}</button>
              `).join('')}
            </div>
          </div>

          <div class="field-group">
            <div class="field-label-text">${escapeHtml(t('secondaryMuscleLabel'))}</div>
            <div class="muscle-chips-wrap" id="custom-secondary-chips">
              ${MUSCLE_GROUPS.map((m) => `
                <button type="button" class="chip" data-secondary="${m.key}">${escapeHtml(getMuscleLabel(m.key))}</button>
              `).join('')}
            </div>
          </div>

          <div class="field-group">
            <div class="field-label-text">${escapeHtml(t('equipmentLabel'))}</div>
            <div class="muscle-chips-wrap" id="custom-equip-chips">
              ${CUSTOM_EQUIP_KEYS.map((eq) => `
                <button type="button" class="chip ${eq === selectedEquip ? 'active' : ''}" data-equip="${escapeHtml(eq)}">${escapeHtml(exerciseLibrary.formatEquipment([eq]))}</button>
              `).join('')}
            </div>
          </div>

          <div class="sheet-form-actions">
            <button type="button" class="btn btn-secondary" data-action="close">${escapeHtml(t('cancel'))}</button>
            <button type="submit" class="btn btn-primary">${escapeHtml(t('saveAndAdd'))}</button>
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

    const customSheetEl = backdrop.querySelector('.custom-ex-sheet');
    const customFormEl = backdrop.querySelector('#custom-ex-form');
    const submitBtn = customFormEl.querySelector('button[type="submit"]');
    const submitState = { isSubmitting: false, createdCustomId: null };

    const setFormSubmitting = (locked) => {
      if (customSheetEl) customSheetEl.classList.toggle('is-submitting', locked);
      backdrop.querySelectorAll('button, input').forEach((el) => {
        el.disabled = locked;
      });
      if (submitBtn) {
        submitBtn.disabled = locked;
        if (locked) {
          submitBtn.setAttribute('aria-busy', 'true');
          submitBtn.textContent = t('submittingText');
        } else {
          submitBtn.removeAttribute('aria-busy');
          submitBtn.textContent = t('saveAndAdd');
        }
      }
    };

    backdrop.addEventListener('click', (e) => {
      if (submitState.isSubmitting) {
        e.preventDefault();
        return;
      }
      if (e.target === backdrop || e.target.closest('[data-action="close"]')) {
        closeModal();
      }
    });

    customFormEl.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (submitState.isSubmitting || isSubmittingExercise) return;

      const rawMain = backdrop.querySelector('#custom-name-zh').value.trim();
      const rawAlt = backdrop.querySelector('#custom-name-en').value.trim();
      if (!rawMain) {
        showToast(t('enterExNameErr'), 'error');
        return;
      }

      submitState.isSubmitting = true;
      isSubmittingExercise = true;
      setFormSubmitting(true);

      try {
        if (!submitState.createdCustomId) {
          const isEn = getLang() === 'en';
          const saved = await db.saveCustomExercise({
            nameZh: isEn ? (rawAlt || rawMain) : rawMain,
            nameEn: isEn ? rawMain : (rawAlt || rawMain),
            primaryMuscles: [selectedPrimary],
            secondaryMuscles: Array.from(selectedSecondary),
            equipment: [selectedEquip]
          });
          submitState.createdCustomId = saved.id;
          const allCustom = await db.getCustomExercises();
          exerciseLibrary.setCustomExercises(allCustom);
        }

        const added = await addExerciseToWorkout(submitState.createdCustomId);
        closeModal();
        await navigateToTodayAfterAdd(added);
      } catch (err) {
        console.error('Failed to create/add custom exercise:', err);
        submitState.isSubmitting = false;
        setFormSubmitting(false);
        showToast(t('addExerciseErr'), 'error');
      } finally {
        isSubmittingExercise = false;
      }
    });

    host.appendChild(backdrop);
    setTimeout(() => backdrop.querySelector('#custom-name-zh')?.focus(), 60);
  }

  async function navigateToTodayAfterAdd(added) {
    clearDeepLinkExerciseParam();
    const displayName = getExerciseDisplayName(added.ex);
    await app.navigate('today', {
      date: added.date,
      scrollToEntryId: added.entry.id,
      toast: {
        message: t('exerciseAddedToast', displayName),
        type: 'success'
      }
    });
  }

  async function addExerciseToWorkout(exerciseId) {
    const ex = exerciseLibrary.getById(exerciseId);
    if (!ex) {
      throw new Error(`Exercise not found: ${exerciseId}`);
    }

    if (!currentWorkout) {
      await loadWorkoutForDate(activeDate || getTodayDateStr());
    }

    const lastBest = findLastSessionBestSet(ex.id);
    const initialSet = {
      id: generateId('set'),
      weight: lastBest ? lastBest.weight : '',
      reps: lastBest ? lastBest.reps : '',
      rir: lastBest ? lastBest.rir : 2,
      completed: false,
      completedAt: null,
      setType: 'normal'
    };

    const joinGroup = pendingGroup && pendingGroup.date === activeDate ? pendingGroup : null;
    const newEntry = {
      id: generateId('ent'),
      exerciseId: ex.id,
      groupId: joinGroup ? joinGroup.groupId : null,
      groupType: joinGroup ? joinGroup.groupType : null,
      exerciseSnapshot: {
        nameEn: ex.nameEn,
        nameZh: ex.nameZh,
        primaryMuscles: [...(ex.primaryMuscles || [])],
        secondaryMuscles: [...(ex.secondaryMuscles || [])],
        equipment: [...(ex.equipment || [])]
      },
      sets: [initialSet]
    };

    currentWorkout.entries.push(newEntry);
    if (joinGroup) {
      joinGroup.remaining -= 1;
      if (joinGroup.remaining <= 0) pendingGroup = null;
    }
    try {
      await persistWorkout();
    } catch (err) {
      const idx = currentWorkout.entries.findIndex((item) => item.id === newEntry.id);
      if (idx !== -1) currentWorkout.entries.splice(idx, 1);
      throw err;
    }

    return {
      ex,
      entry: newEntry,
      date: currentWorkout.date
    };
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
      showToast(t('fillPrevRepsErr'), 'error');
      return;
    }

    // Unlock audio synchronously within user click gesture before awaiting IndexedDB
    if (autoComplete) {
      restTimer.unlockAudio();
    }

    entry.sets.push({
      id: generateId('set'),
      weight,
      reps,
      rir: Number.isFinite(rir) ? rir : 2,
      completed: autoComplete,
      completedAt: autoComplete ? new Date().toISOString() : null,
      setType: 'normal'
    });

    await persistWorkout();
    renderEntriesList();

    if (autoComplete) {
      if (shouldStartRestAfter(entryIdx, entry.sets.length - 1)) {
        restTimer.start(app.state.settings.defaultRestSeconds);
        showToast(t('setCompletedToast', entry.sets.length), 'success');
      } else {
        showToast(t('noRestNextToast'), 'success');
      }
    }
  }

  async function handleToggleSet(entryIdx, setIdx) {
    const entry = currentWorkout?.entries[entryIdx];
    const set = entry?.sets[setIdx];
    if (!set) return;

    const nextDone = set.completed === false;
    if (nextDone && (set.reps === '' || Number(set.reps) <= 0)) {
      showToast(t('fillRepsErr'), 'error');
      return;
    }
    if (nextDone && set.weight === '') {
      set.weight = 0;
    }

    // Unlock audio synchronously within user click gesture before awaiting IndexedDB
    if (nextDone) {
      restTimer.unlockAudio();
    }

    set.completed = nextDone;
    set.completedAt = nextDone ? new Date().toISOString() : null;

    await persistWorkout();
    renderEntriesList();

    if (nextDone) {
      if (shouldStartRestAfter(entryIdx, setIdx)) {
        restTimer.start(app.state.settings.defaultRestSeconds);
      } else if (entry.sets[setIdx + 1]?.setType === 'drop') {
        showToast(t('dropNoRestToast'), 'success');
      } else {
        showToast(t('noRestNextToast'), 'success');
      }
    }
  }

  async function handleAddDropSet(entryIdx) {
    const entry = currentWorkout?.entries[entryIdx];
    if (!entry) return;
    const prev = entry.sets[entry.sets.length - 1];
    if (!prev) {
      showToast(t('dropNeedSetErr'), 'error');
      return;
    }
    const prevWeight = Number(prev.weight) || 0;
    // Suggest ~20% reduction, rounded to nearest 0.5kg; fully editable.
    const dropWeight = prevWeight > 0 ? Math.round(prevWeight * 0.8 * 2) / 2 : '';
    entry.sets.push({
      id: generateId('set'),
      weight: dropWeight,
      reps: '',
      rir: 0,
      completed: false,
      completedAt: null,
      setType: 'drop'
    });
    restTimer.stop();
    await persistWorkout();
    renderEntriesList();
    showToast(t('dropAddedToast'), 'success');
  }

  async function handleMakeGroup(entryIdx, groupType) {
    const entry = currentWorkout?.entries[entryIdx];
    if (!entry || entry.groupId) return;
    const target = GROUP_TARGET[groupType] || 2;
    const groupId = generateId('grp');
    entry.groupId = groupId;
    entry.groupType = groupType;
    let joined = 1;
    for (let i = entryIdx + 1; i < currentWorkout.entries.length && joined < target; i++) {
      const other = currentWorkout.entries[i];
      if (other.groupId) continue;
      other.groupId = groupId;
      other.groupType = groupType;
      joined++;
    }
    await persistWorkout();
    renderEntriesList();
    if (joined < target) {
      pendingGroup = { groupId, groupType, remaining: target - joined, date: activeDate };
      renderEntriesList();
      showToast(t('groupPickNext', groupTypeName(groupType)), 'info');
      openExercisePickerModal();
    } else {
      showToast(t('groupFormedToast', groupTypeName(groupType), joined), 'success');
    }
  }

  async function handleAddToGroup(entryIdx) {
    const entry = currentWorkout?.entries[entryIdx];
    if (!entry?.groupId) return;
    pendingGroup = { groupId: entry.groupId, groupType: entry.groupType || 'superset', remaining: 1, date: activeDate };
    renderEntriesList();
    showToast(t('groupPickNext', groupTypeName(entry.groupType)), 'info');
    openExercisePickerModal();
  }

  async function handleUnlinkGroup(entryIdx) {
    const entry = currentWorkout?.entries[entryIdx];
    if (!entry?.groupId) return;
    const groupId = entry.groupId;
    entry.groupId = null;
    entry.groupType = null;
    // A lone remaining member is no longer a group.
    const rest = groupMembers(groupId);
    if (rest.length === 1) {
      rest[0].entry.groupId = null;
      rest[0].entry.groupType = null;
    }
    if (pendingGroup?.groupId === groupId) pendingGroup = null;
    await persistWorkout();
    renderEntriesList();
    showToast(t('groupUnlinkedToast'));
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
        title: t('removeExConfirmTitle'),
        message: t('removeExConfirmMsg', getExerciseDisplayName(ex)),
        confirmText: t('removeExConfirmBtn'),
        cancelText: t('cancel'),
        danger: true
      });
      if (!ok) return;
    }
    const removedGroupId = entry.groupId;
    currentWorkout.entries.splice(entryIdx, 1);
    if (removedGroupId) {
      const rest = groupMembers(removedGroupId);
      if (rest.length === 1) {
        rest[0].entry.groupId = null;
        rest[0].entry.groupType = null;
      }
      if (pendingGroup?.groupId === removedGroupId && rest.length === 0) pendingGroup = null;
    }
    await persistWorkout();
    renderEntriesList();
    showToast(t('removedExToast'));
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
    renderedTimerSignature = '';
    const targetDate = params.date || activeDate || getTodayDateStr();
    await loadWorkoutForDate(targetDate, params.workoutId || null);

    container.innerHTML = `
      <section class="view-today">
        <div id="rest-timer-bar" class="timer-bar timer-idle"></div>

        <header class="top-header">
          <div class="brand-row">
            <div class="brand-mark">
              <span class="brand-ookm">OOKM</span>
              <span class="brand-sub">FITNESS</span>
            </div>
            <button type="button" id="btn-back-today" class="btn-chip-accent" ${activeDate === getTodayDateStr() ? 'hidden' : ''}>${escapeHtml(t('backToToday'))}</button>
          </div>

          <div class="date-nav-bar">
            <button type="button" class="btn-date-step" data-date-step="-1" aria-label="${escapeHtml(t('prevDay'))}">‹</button>
            <label class="date-picker-pill">
              <span id="today-date-label">${escapeHtml(formatDateCantonese(activeDate))}</span>
              <input type="date" id="today-date-input" value="${escapeHtml(activeDate)}" aria-label="${escapeHtml(t('pickDate'))}" />
            </label>
            <button type="button" class="btn-date-step" data-date-step="1" aria-label="${escapeHtml(t('nextDay'))}">›</button>
          </div>

          <div class="today-summary" id="today-summary"></div>
        </header>

        <div id="today-entries-list" class="entries-list"></div>

        <div class="add-exercise-bar">
          <button type="button" id="btn-add-exercise" class="btn btn-primary btn-lg btn-full">
            ${escapeHtml(t('addExercise'))}
          </button>
        </div>
      </section>
    `;

    renderEntriesList();

    if (params.scrollToEntryId) {
      const targetCard = Array.from(container.querySelectorAll('.exercise-card'))
        .find((el) => el.dataset.entryId === params.scrollToEntryId);
      if (targetCard) {
        targetCard.classList.add('exercise-card-just-added');
        requestAnimationFrame(() => {
          targetCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
      }
    }

    if (params.highlightExerciseId && exerciseLibrary.getById(params.highlightExerciseId)) {
      openExercisePickerModal({ focusExerciseId: params.highlightExerciseId });
    }

    if (unsubscribeTimer) unsubscribeTimer();
    unsubscribeTimer = restTimer.subscribe((st) => renderTimerBar(st));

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

    // Rest timer controls: presets apply to THIS rest only; never overwrite Settings default!
    container.querySelector('#rest-timer-bar').addEventListener('change', async (e) => {
      if (e.target.id !== 'timer-sound-select') return;
      const soundType = normalizeTimerSoundType(e.target.value);
      restTimer.previewSound(soundType);
      await app.updateSettings({ restTimerSound: true, restTimerSoundType: soundType });
      showToast(t('soundSelectedToast', e.target.selectedOptions[0]?.textContent || soundType), 'success');
    });
    container.querySelector('#rest-timer-bar').addEventListener('click', (e) => {
      const presetBtn = e.target.closest('[data-timer-preset]');
      if (presetBtn) {
        const sec = Number(presetBtn.dataset.timerPreset);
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

    container.querySelector('#btn-add-exercise').addEventListener('click', () => {
      openExercisePickerModal();
    });

    const entriesList = container.querySelector('#today-entries-list');

    entriesList.addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;

      if (action === 'add-set') {
        await handleAddSet(Number(btn.dataset.entryIdx), false);
      } else if (action === 'add-drop-set') {
        await handleAddDropSet(Number(btn.dataset.entryIdx));
      } else if (action === 'make-group') {
        await handleMakeGroup(Number(btn.dataset.entryIdx), btn.dataset.groupType);
      } else if (action === 'add-to-group') {
        await handleAddToGroup(Number(btn.dataset.entryIdx));
      } else if (action === 'unlink-group') {
        await handleUnlinkGroup(Number(btn.dataset.entryIdx));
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
    renderedTimerSignature = '';
    containerEl = null;
  }

  return { mount, unmount };
}
