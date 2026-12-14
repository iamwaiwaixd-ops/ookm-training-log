/**
 * OOKM Fitness Volume Tracker - Main Application Entry
 */

import { db } from './db.js';
import { exerciseLibrary } from './exercises.js';
import { restTimer } from './timer.js';
import { createTodayView } from './views/today.js';
import { createAnalyticsView } from './views/analytics.js';
import { createHistoryView } from './views/history.js';
import { createSettingsView } from './views/settings.js';
import { showToast } from './ui.js';

const app = {
  state: {
    activeTab: 'today',
    settings: null,
    workouts: []
  },
  views: {},
  currentView: null,

  async refreshWorkoutsCache() {
    this.state.workouts = await db.getWorkouts();
  },

  async updateSettings(partial) {
    this.state.settings = await db.saveSettings(partial);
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

    await app.navigate('today');
    registerServiceWorker();
  } catch (err) {
    console.error('App init failed:', err);
    main.innerHTML = `
      <div class="card empty-state">
        <h2 class="empty-title">載入失敗</h2>
        <p class="empty-desc">請重新整理頁面。如果係直接雙擊 HTML 開啟，請改用本地伺服器或 HTTPS 網址開啟 PWA。</p>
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
            showToast('已有新版本，下次重開自動更新');
          }
        });
      });
    }).catch((err) => {
      console.warn('ServiceWorker registration skipped:', err);
    });
  });
}

bootstrap();
