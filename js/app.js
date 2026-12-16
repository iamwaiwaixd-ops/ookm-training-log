/**
 * OOKM Fitness Volume Tracker - Main Application Entry
 */

import { db } from './db.js';
import { backupManager, EXPORT_SNOOZE_DAYS } from './backup.js';
import { exerciseLibrary } from './exercises.js';
import { restTimer } from './timer.js';
import { setLang, t } from './i18n.js';
import { createTodayView } from './views/today.js';
import { createAnalyticsView } from './views/analytics.js';
import { createHistoryView } from './views/history.js';
import { createSettingsView } from './views/settings.js';
import { escapeHtml, showToast } from './ui.js';

const THEME_STORAGE_KEY = 'ookm_training_log_theme';

function readSavedTheme() {
  try {
    const t = localStorage.getItem(THEME_STORAGE_KEY);
    return t === 'original' || t === 'bold-v3' ? t : 'bold-v3';
  } catch {
    return 'bold-v3';
  }
}

const TAB_LABEL_KEYS = {
  today: 'navToday',
  analytics: 'navAnalytics',
  history: 'navHistory',
  settings: 'navSettings'
};

const app = {
  state: {
    activeTab: 'today',
    theme: readSavedTheme(),
    settings: null,
    workouts: []
  },
  views: {},
  currentView: null,

  getTheme() {
    return this.state.theme;
  },

  setTheme(nextTheme, persist = true) {
    const valid = nextTheme === 'original' ? 'original' : 'bold-v3';
    this.state.theme = valid;
    document.documentElement.dataset.theme = valid;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', valid === 'bold-v3' ? '#060608' : '#0B0B0D');
    if (persist) {
      try { localStorage.setItem(THEME_STORAGE_KEY, valid); } catch {}
    }
    return valid;
  },

  updateNavLabels() {
    document.querySelectorAll('.bottom-nav-btn[data-tab], .bold-dnav-btn[data-tab]').forEach((btn) => {
      const key = TAB_LABEL_KEYS[btn.dataset.tab];
      const span = btn.querySelector('span');
      if (key && span) span.textContent = t(key);
    });
    const topTitle = document.getElementById('bold-topbar-title');
    if (topTitle) topTitle.textContent = t('appTitle');
  },

  updateExportReminder() {
    const root = document.getElementById('export-reminder-root');
    if (!root) return;
    const status = backupManager.getExportReminderStatus({
      workouts: this.state.workouts || [],
      customExercises: exerciseLibrary.customExercises || []
    });

    if (!status.shouldShow) {
      root.innerHTML = '';
      root.hidden = true;
      return;
    }

    const descText = status.neverExported
      ? t('exportReminderDescNever')
      : t('exportReminderDescDays', Math.max(7, status.daysSinceExport));

    root.hidden = false;
    root.innerHTML = `
      <div class="export-reminder-banner" role="region" aria-label="${escapeHtml(t('exportReminderTitle'))}">
        <div class="export-reminder-copy">
          <div class="export-reminder-title">💾 ${escapeHtml(t('exportReminderTitle'))}</div>
          <div class="export-reminder-desc">${escapeHtml(descText)}</div>
        </div>
        <div class="export-reminder-actions">
          <button type="button" class="btn btn-primary btn-sm" data-reminder-action="export">${escapeHtml(t('exportReminderNow'))}</button>
          <button type="button" class="btn btn-secondary btn-sm" data-reminder-action="snooze">${escapeHtml(t('exportReminderSnooze'))}</button>
        </div>
      </div>
    `;
  },

  async refreshWorkoutsCache() {
    this.state.workouts = await db.getWorkouts();
    this.updateExportReminder();
  },

  async updateSettings(partial) {
    this.state.settings = await db.saveSettings(partial);
    setLang(this.state.settings.language);
    this.updateNavLabels();
    restTimer.configure(this.state.settings);
    this.updateExportReminder();
  },

  async reloadAllState() {
    const [settings, workouts, customExercises] = await Promise.all([
      db.getSettings(),
      db.getWorkouts(),
      db.getCustomExercises()
    ]);
    this.state.settings = settings;
    this.state.workouts = workouts;
    setLang(settings.language);
    this.updateNavLabels();
    exerciseLibrary.setCustomExercises(customExercises);
    restTimer.configure(settings);
    this.updateExportReminder();
  },

  async navigate(tab, params = {}) {
    if (!this.views[tab]) return;
    if (this.currentView && this.currentView.unmount) {
      this.currentView.unmount();
    }

    this.state.activeTab = tab;
    document.querySelectorAll('.bottom-nav-btn, .bold-dnav-btn').forEach((btn) => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-current', active ? 'page' : 'false');
    });

    const main = document.getElementById('app-main');
    main.innerHTML = '';
    main.scrollTop = 0;
    window.scrollTo(0, 0);

    this.currentView = this.views[tab];
    await this.currentView.mount(main, params);

    if (params.toast && params.toast.message) {
      showToast(params.toast.message, params.toast.type || 'info');
    }
  }
};

function bindGlobalBackupHooks() {
  db.onMutation(() => {
    backupManager.scheduleAutoSnapshot('auto');
  });

  backupManager.onStatusChange(() => {
    app.updateExportReminder();
  });

  const reminderRoot = document.getElementById('export-reminder-root');
  if (reminderRoot) {
    reminderRoot.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-reminder-action]');
      if (!btn) return;
      const action = btn.dataset.reminderAction;
      if (action === 'export') {
        btn.disabled = true;
        try {
          await backupManager.exportBackupJson();
          app.updateExportReminder();
          showToast(t('exportedJsonToast'), 'success');
        } catch (err) {
          console.error('Reminder export failed:', err);
          btn.disabled = false;
          showToast(t('importFailToast', err.message || 'Export error'), 'error');
        }
      } else if (action === 'snooze') {
        backupManager.snoozeExportReminder({ days: EXPORT_SNOOZE_DAYS });
        app.updateExportReminder();
        showToast(t('exportReminderSnoozedToast', EXPORT_SNOOZE_DAYS), 'info');
      }
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      backupManager.flushPendingSnapshot();
    }
  });
  window.addEventListener('pagehide', () => {
    backupManager.flushPendingSnapshot();
  });
}

async function bootstrap() {
  const main = document.getElementById('app-main');
  try {
    await db.init();
    const [settings, workouts, customExercises] = await Promise.all([
      db.getSettings(),
      db.getWorkouts(),
      db.getCustomExercises()
    ]);

    setLang(settings.language);
    app.updateNavLabels();

    await exerciseLibrary.load(customExercises);

    app.state.settings = settings;
    app.state.workouts = workouts;
    restTimer.configure(settings);

    app.views = {
      today: createTodayView(app),
      analytics: createAnalyticsView(app),
      history: createHistoryView(app),
      settings: createSettingsView(app)
    };

    bindGlobalBackupHooks();

    app.setTheme(app.getTheme(), false);

    document.getElementById('bottom-nav').addEventListener('click', (e) => {
      const btn = e.target.closest('.bottom-nav-btn[data-tab]');
      if (!btn) return;
      app.navigate(btn.dataset.tab);
    });

    const desktopNav = document.querySelector('.bold-desktop-nav');
    if (desktopNav) {
      desktopNav.addEventListener('click', (e) => {
        const btn = e.target.closest('.bold-dnav-btn[data-tab]');
        if (!btn) return;
        app.navigate(btn.dataset.tab);
      });
    }

    let todayParams = {};
    try {
      const qEx = new URLSearchParams(window.location.search).get('exercise');
      if (qEx && exerciseLibrary.getById(qEx.trim())) {
        todayParams = { highlightExerciseId: qEx.trim() };
      }
    } catch {
      // Ignore malformed query string and load home normally
    }

    await app.navigate('today', todayParams);

    // Run catch-up boot snapshot & reminder check gracefully (never blocks or breaks app boot)
    backupManager.syncOnBoot().finally(() => {
      app.updateExportReminder();
    });

    registerServiceWorker();
  } catch (err) {
    console.error('App init failed:', err);
    main.innerHTML = `
      <div class="card empty-state">
        <h2 class="empty-title">${t('loadErrorTitle')}</h2>
        <p class="empty-desc">${t('loadErrorDesc')}</p>
      </div>
    `;
  }
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    let reloadingForUpdate = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloadingForUpdate) return;
      reloadingForUpdate = true;
      window.location.reload();
    });
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
      reg.update().catch(() => {});
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            showToast(t('swNewVersion'));
          }
        });
      });
    }).catch((err) => {
      console.warn('ServiceWorker registration skipped:', err);
    });
  });
}

bootstrap();
