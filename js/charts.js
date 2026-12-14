/**
 * Zero-dependency responsive SVG charts (100% offline, retina-crisp, mobile portrait friendly)
 */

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
    return '<div class="chart-empty">暫未有訓練數據</div>';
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
    <svg viewBox="0 0 ${W} ${H}" class="svg-chart" role="img" aria-label="每週總噸位趨勢圖">
      <line x1="${padL}" y1="${padT + chartH}" x2="${W - padR}" y2="${padT + chartH}" stroke="#2A2A32" stroke-width="1"/>
      ${barsSvg}
    </svg>
  `;
}

/**
 * Render dual-line progression chart for Max Weight and Epley Estimated 1RM
 */
export function renderExerciseLineChart(points) {
  if (!points || points.length === 0) {
    return '<div class="chart-empty">呢個動作暫未有記錄</div>';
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

  // Grid lines (3 horizontal levels)
  const ticks = [minVal, Math.round((minVal + maxVal) / 2), maxVal];
  let gridSvg = '';
  for (const t of ticks) {
    const y = getY(t);
    gridSvg += `
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#24242C" stroke-dasharray="3 3" stroke-width="1"/>
      <text x="${padL - 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#71717A">${t}</text>
    `;
  }

  const buildPath = (key) => points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(idx).toFixed(1)} ${getY(p[key]).toFixed(1)}`)
    .join(' ');

  const path1RM = buildPath('best1RM');
  const pathWeight = buildPath('maxWeight');

  // X-axis date labels (at most 5 evenly spaced)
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
    <svg viewBox="0 0 ${W} ${H}" class="svg-chart" role="img" aria-label="動作最高重量與估算1RM進步曲線">
      ${gridSvg}
      ${points.length > 1 ? `<path d="${path1RM}" fill="none" stroke="#F97316" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
      ${points.length > 1 ? `<path d="${pathWeight}" fill="none" stroke="#38BDF8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="4 3"/>` : ''}
      ${dotsSvg}
      ${xLabelsSvg}
    </svg>
  `;
}
