/**
 * Zero-dependency responsive SVG charts (100% offline, retina-crisp, mobile portrait friendly)
 */

import { RECOMMENDED_MIN_SETS, RECOMMENDED_MAX_SETS } from './analytics.js';
import { t } from './i18n.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Render weekly tonnage bar chart
 */
export function renderTonnageBarChart(series, activeWeekStart) {
  if (!series || !series.length) {
    return `<div class="chart-empty">${escapeHtml(t('chartEmpty'))}</div>`;
  }

  const W = 340;
  const H = 172;
  const padL = 8;
  const padR = 8;
  const padT = 26;
  const padB = 28;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;
  const maxVal = Math.max(100, ...series.map((s) => s.tonnage));
  const barSlot = chartW / series.length;
  const barW = Math.min(28, Math.max(14, barSlot * 0.56));

  let barsSvg = '';
  series.forEach((pt, idx) => {
    const x = padL + idx * barSlot + (barSlot - barW) / 2;
    const h = pt.tonnage > 0 ? Math.max(4, (pt.tonnage / maxVal) * chartH) : 2;
    const y = padT + chartH - h;
    const isActive = pt.weekStart === activeWeekStart;
    const fill = isActive ? '#F97316' : (pt.tonnage > 0 ? '#52525E' : '#26262E');
    const valLabel = pt.tonnage >= 1000
      ? `${(pt.tonnage / 1000).toFixed(1)}t`
      : (pt.tonnage > 0 ? `${Math.round(pt.tonnage)}` : '');

    barsSvg += `
      <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="5" fill="${fill}" />
      ${valLabel ? `<text x="${(x + barW / 2).toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="${isActive ? '700' : '500'}" fill="${isActive ? '#FB923C' : '#A1A1AA'}">${escapeHtml(valLabel)}</text>` : ''}
      <text x="${(x + barW / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="9.5" font-weight="${isActive ? '700' : '400'}" fill="${isActive ? '#FFFFFF' : '#71717A'}">${escapeHtml(pt.label)}</text>
    `;
  });

  return `
    <svg viewBox="0 0 ${W} ${H}" class="svg-chart" role="img" aria-label="${escapeHtml(t('recentTonnageTitle'))}">
      <line x1="${padL}" y1="${padT + chartH}" x2="${W - padR}" y2="${padT + chartH}" stroke="#2A2A32" stroke-width="1"/>
      ${barsSvg}
    </svg>
  `;
}

/**
 * Render per-muscle weekly effective sets (RIR 0-3) trend chart (8 or 12 weeks)
 * with shaded 12-20 sets recommended target band.
 */
export function renderMuscleVolumeTrendChart(series, activeWeekStart, targetMin = RECOMMENDED_MIN_SETS, targetMax = RECOMMENDED_MAX_SETS) {
  if (!series || !series.length) {
    return `<div class="chart-empty">${escapeHtml(t('chartEmpty'))}</div>`;
  }

  const W = 340;
  const H = 196;
  const padL = 30;
  const padR = 12;
  const padT = 20;
  const padB = 28;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;

  const peak = Math.max(...series.map((p) => p.effectiveSets), 0);
  const maxY = Math.max(targetMax + 4, Math.ceil((peak + 2) / 4) * 4);

  const getX = (idx) => {
    if (series.length === 1) return padL + chartW / 2;
    return padL + (idx / (series.length - 1)) * chartW;
  };
  const getY = (val) => padT + chartH - (val / maxY) * chartH;

  // Target band for the selected muscle / delt head
  const yTop20 = getY(targetMax);
  const yBot12 = getY(targetMin);
  const bandH = Math.max(1, yBot12 - yTop20);

  // Reference Y ticks
  const yTicks = [0, targetMin, targetMax];
  if (maxY > targetMax) yTicks.push(maxY);

  let gridSvg = '';
  for (const tk of yTicks) {
    const y = getY(tk);
    const isBandEdge = tk === targetMin || tk === targetMax;
    gridSvg += `
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}"
        stroke="${isBandEdge ? 'rgba(74, 222, 128, 0.55)' : '#24242C'}"
        stroke-dasharray="${isBandEdge ? '4 3' : (tk === 0 ? '' : '2 3')}"
        stroke-width="1"/>
      <text x="${padL - 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5"
        font-weight="${isBandEdge ? '700' : '400'}"
        fill="${isBandEdge ? '#4ADE80' : '#71717A'}">${tk}</text>
    `;
  }

  // Line path breaks across no-record weeks; recorded zero remains a point.
  let linePath = '';
  let inSegment = false;
  series.forEach((p, idx) => {
    if (p.recorded === false) { inSegment = false; return; }
    linePath += `${inSegment ? 'L' : 'M'} ${getX(idx).toFixed(1)} ${getY(p.effectiveSets).toFixed(1)} `;
    inSegment = true;
  });
  const slotW = chartW / Math.max(1, series.length);
  let noRecordSvg = '';
  series.forEach((pt, idx) => {
    if (pt.recorded !== false) return;
    const x = getX(idx);
    noRecordSvg += `
      <rect x="${(x - slotW / 2).toFixed(1)}" y="${padT}" width="${slotW.toFixed(1)}" height="${chartH}" fill="url(#noRecordHatch)" opacity="0.55"/>
      <text x="${x.toFixed(1)}" y="${(padT + chartH / 2).toFixed(1)}" text-anchor="middle" font-size="8" fill="#A1A1AA" transform="rotate(-90 ${x.toFixed(1)} ${(padT + chartH / 2).toFixed(1)})">${escapeHtml(t('noRecord'))}</text>`;
  });

  // Dots + labels
  let dotsSvg = '';
  let xLabelsSvg = '';
  const showEvery = series.length > 8 ? 2 : 1;

  series.forEach((pt, idx) => {
    const x = getX(idx);
    const y = getY(pt.effectiveSets);
    const isActive = pt.weekStart === activeWeekStart;

    if (pt.recorded === false) {
      if (idx % showEvery === 0 || idx === series.length - 1) {
        xLabelsSvg += `
          <text x="${x.toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="9" fill="#71717A">${escapeHtml(pt.label)}</text>`;
      }
      return;
    }
    let dotFill = '#52525E';
    if (pt.status === 'optimal') dotFill = '#22C55E';
    else if (pt.status === 'low') dotFill = '#EAB308';
    else if (pt.status === 'high') dotFill = '#F97316';

    dotsSvg += `
      <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${isActive ? '4.8' : '3.6'}"
        fill="${dotFill}" stroke="${isActive ? '#FFFFFF' : '#151519'}" stroke-width="${isActive ? '1.8' : '1.4'}"/>
    `;

    if (pt.effectiveSets > 0 || pt.effectiveSets === 0 || isActive) {
      const textY = Math.max(padT - 5, y - 8);
      dotsSvg += `
        <text x="${x.toFixed(1)}" y="${textY.toFixed(1)}" text-anchor="middle"
          font-size="9.5" font-weight="${isActive ? '800' : '600'}"
          fill="${isActive ? '#FFFFFF' : '#D4D4D8'}">${pt.effectiveSets}</text>
      `;
    }

    if (idx % showEvery === 0 || idx === series.length - 1) {
      xLabelsSvg += `
        <text x="${x.toFixed(1)}" y="${H - 8}" text-anchor="middle"
          font-size="9" font-weight="${isActive ? '700' : '400'}"
          fill="${isActive ? '#FFFFFF' : '#71717A'}">${escapeHtml(pt.label)}</text>
      `;
    }
  });

  return `
    <svg viewBox="0 0 ${W} ${H}" class="svg-chart" role="img" aria-label="${escapeHtml(t('muscleTrendTitle'))}">
      <defs><pattern id="noRecordHatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#151519"/><line x1="0" y1="0" x2="0" y2="6" stroke="#2A2A32" stroke-width="2"/></pattern></defs>
      <rect x="${padL}" y="${yTop20.toFixed(1)}" width="${chartW}" height="${bandH.toFixed(1)}" fill="rgba(34, 197, 94, 0.14)"/>
      ${noRecordSvg}
      ${gridSvg}
      ${linePath ? `<path d="${linePath}" fill="none" stroke="#F97316" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
      ${dotsSvg}
      ${xLabelsSvg}
    </svg>
  `;
}

/**
 * Render dual-line progression chart for Max Weight and Epley Estimated 1RM
 */
export function renderExerciseLineChart(points) {
  if (!points || points.length === 0) {
    return `<div class="chart-empty">${escapeHtml(t('chartNoExerciseData'))}</div>`;
  }

  const W = 340;
  const H = 190;
  const padL = 36;
  const padR = 14;
  const padT = 18;
  const padB = 28;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;

  const allVals = points.flatMap((p) => [p.maxWeight, p.best1RM]);
  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  const minVal = Math.max(0, Math.floor((rawMin * 0.9) / 5) * 5);
  const maxVal = Math.max(minVal + 10, Math.ceil((rawMax * 1.08) / 5) * 5);
  const range = maxVal - minVal || 1;

  const getX = (idx) => {
    if (points.length === 1) return padL + chartW / 2;
    return padL + (idx / (points.length - 1)) * chartW;
  };
  const getY = (val) => padT + chartH - ((val - minVal) / range) * chartH;

  const ticks = [minVal, Math.round((minVal + maxVal) / 2), maxVal];
  let gridSvg = '';
  for (const tk of ticks) {
    const y = getY(tk);
    gridSvg += `
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#24242C" stroke-dasharray="3 3" stroke-width="1"/>
      <text x="${padL - 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#71717A">${tk}</text>
    `;
  }

  const buildPath = (key) => points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(idx).toFixed(1)} ${getY(p[key]).toFixed(1)}`)
    .join(' ');

  const path1RM = buildPath('best1RM');
  const pathWeight = buildPath('maxWeight');

  const labelIndices = new Set([0, points.length - 1]);
  if (points.length >= 3) labelIndices.add(Math.floor((points.length - 1) / 2));
  if (points.length >= 6) {
    labelIndices.add(Math.floor((points.length - 1) / 4));
    labelIndices.add(Math.floor(((points.length - 1) * 3) / 4));
  }

  let xLabelsSvg = '';
  for (const idx of labelIndices) {
    const p = points[idx];
    const lbl = `${p.date.slice(5, 7)}/${p.date.slice(8, 10)}`;
    xLabelsSvg += `<text x="${getX(idx).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="9.5" fill="#71717A">${escapeHtml(lbl)}</text>`;
  }

  let dotsSvg = '';
  points.forEach((p, idx) => {
    const x = getX(idx);
    const y1 = getY(p.best1RM);
    const yW = getY(p.maxWeight);
    dotsSvg += `<circle cx="${x.toFixed(1)}" cy="${y1.toFixed(1)}" r="3.5" fill="#F97316" stroke="#151519" stroke-width="1.5"/>`;
    dotsSvg += `<circle cx="${x.toFixed(1)}" cy="${yW.toFixed(1)}" r="3.2" fill="#38BDF8" stroke="#151519" stroke-width="1.5"/>`;
  });

  return `
    <svg viewBox="0 0 ${W} ${H}" class="svg-chart" role="img" aria-label="${escapeHtml(t('progressionTitle'))}">
      ${gridSvg}
      ${points.length > 1 ? `<path d="${path1RM}" fill="none" stroke="#F97316" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
      ${points.length > 1 ? `<path d="${pathWeight}" fill="none" stroke="#38BDF8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="4 3"/>` : ''}
      ${dotsSvg}
      ${xLabelsSvg}
    </svg>
  `;
}
