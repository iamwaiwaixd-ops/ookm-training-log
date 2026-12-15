/**
 * Shared UI helpers: HTML escaping, bilingual date labels, toast, custom confirm dialog
 */

import { parseLocalDate } from './analytics.js';
import { getTodayDateStr } from './db.js';
import { getLang, t } from './i18n.js';

const WEEKDAYS_ZH = ['日', '一', '二', '三', '四', '五', '六'];
const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatDateCantonese(dateStr) {
  if (!dateStr) return '';
  const d = parseLocalDate(dateStr);
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const y = d.getFullYear();
  const curY = new Date().getFullYear();
  const today = getTodayDateStr();

  if (getLang() === 'en') {
    const wd = WEEKDAYS_EN[d.getDay()];
    const mon = MONTHS_EN[d.getMonth()];
    if (dateStr === today) return `Today · ${mon} ${day} (${wd})`;
    return y === curY ? `${mon} ${day} (${wd})` : `${mon} ${day}, ${y} (${wd})`;
  }

  const wd = WEEKDAYS_ZH[d.getDay()];
  if (dateStr === today) {
    return `今日 · ${m}月${day}日 (${wd})`;
  }
  return y === curY ? `${m}月${day}日 (${wd})` : `${y}年${m}月${day}日 (${wd})`;
}

export function formatNumber(n) {
  const num = Number(n) || 0;
  return num.toLocaleString(getLang() === 'en' ? 'en-US' : 'zh-HK', { maximumFractionDigits: 1 });
}

export function shiftDateStr(dateStr, deltaDays) {
  const d = parseLocalDate(dateStr);
  d.setDate(d.getDate() + deltaDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

let toastTimer = null;
let lastToastKey = '';
let lastToastAt = 0;

export function showToast(message, type = 'info', durationMs = 2800) {
  const el = document.getElementById('toast');
  if (!el || !message) return;
  const now = Date.now();
  const key = `${type}:${message}`;
  if (key === lastToastKey && now - lastToastAt < 400 && el.classList.contains('show')) {
    return;
  }
  lastToastKey = key;
  lastToastAt = now;

  el.textContent = message;
  el.className = `toast show toast-${type}`;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('show');
  }, durationMs);
}

/**
 * Custom mobile-friendly confirmation modal (replaces window.confirm)
 */
export function showConfirmDialog({
  title = t('confirm'),
  message = '',
  confirmText = t('confirm'),
  cancelText = t('cancel'),
  danger = false
}) {
  return new Promise((resolve) => {
    const host = document.getElementById('modal-root');
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="confirm-dialog" role="alertdialog" aria-modal="true">
        <h3 class="confirm-title">${escapeHtml(title)}</h3>
        <p class="confirm-message">${escapeHtml(message)}</p>
        <div class="confirm-actions">
          <button type="button" class="btn btn-secondary" data-action="cancel">${escapeHtml(cancelText)}</button>
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-action="confirm">${escapeHtml(confirmText)}</button>
        </div>
      </div>
    `;

    const cleanup = (result) => {
      backdrop.remove();
      resolve(result);
    };

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) cleanup(false);
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      cleanup(btn.dataset.action === 'confirm');
    });

    host.appendChild(backdrop);
  });
}
