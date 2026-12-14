/**
 * Shared UI helpers: HTML escaping, Cantonese date labels, toast, custom modal & confirm dialog
 */

import { parseLocalDate } from './analytics.js';
import { getTodayDateStr } from './db.js';

const WEEKDAYS_ZH = ['日', '一', '二', '三', '四', '五', '六'];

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
  const wd = WEEKDAYS_ZH[d.getDay()];
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const today = getTodayDateStr();
  if (dateStr === today) {
    return `今日 · ${m}月${day}日 (${wd})`;
  }
  const y = d.getFullYear();
  const curY = new Date().getFullYear();
  return y === curY ? `${m}月${day}日 (${wd})` : `${y}年${m}月${day}日 (${wd})`;
}

export function formatNumber(n) {
  const num = Number(n) || 0;
  return num.toLocaleString('zh-HK', { maximumFractionDigits: 1 });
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
export function showToast(message, type = 'info') {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.className = `toast show toast-${type}`;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('show');
  }, 2400);
}

/**
 * Custom mobile-friendly confirmation modal (replaces window.confirm)
 */
export function showConfirmDialog({
  title = '確認操作',
  message = '',
  confirmText = '確認',
  cancelText = '取消',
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
