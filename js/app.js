/**
 * OOKM Fitness Volume Tracker - Main Application Entry
 */

import { db } from './db.js';
import { exerciseLibrary } from './exercises.js';
import { restTimer } from './timer.js';
import { setLang, t } from './i18n.js';
import { createTodayView } from './views/today.js';
import { createAnalyticsView } from './views/analytics.js';
import { createHistoryView } from './views/history.js';
import { createSettingsView } from './views/settings.js';
import { showToast } from './ui.js';

const TAB_LABEL_KEYS = {
  today: 'navToday',
  analytics: 'navAnalytics',
  history: 'navHistory',
  settings: 'navSettings'
};

const app = {
  state: {
    activeTab: 'today',
    settings: null,
    workouts: []
  },
  views: {},
  currentView: null,

  updateNavLabels() {
    document.querySelectorAll('.bottom-nav-btn[data-tab]').forEach((btn) => {
      const key = TAB_LABEL_KEYS[btn.dataset.tab];
      const span = btn.querySelector('span');
      if (key && span) span.textContent = t(key);
    });
  },

  async refreshWorkoutsCache() {
    this.state.workouts = await db.getWorkouts();
  },

  async updateSettings(partial) {
    this.state.settings = await db.saveSettings(partial);
    setLang(this.state.settings.language);
    this.updateNavLabels();
    restTimer.configure(this.state.settings);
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
  },

  async navigate(tab, params = {}) {
    if (!this.views[tab]) return;
    if (this.currentView && this.currentView.unmount) {
      this.currentView.unmount();
    }

    this.state.activeTab = tab;
    document.querySelectorAll('.bottom-nav-btn').forEach((btn) => {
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

    document.getElementById('bottom-nav').addEventListener('click', (e) => {
      const btn = e.target.closest('.bottom-nav-btn[data-tab]');
      if (!btn) return;
      app.navigate(btn.dataset.tab);
    });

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
    navigator.serviceWorker.register('./sw.js').then((reg) => {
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
