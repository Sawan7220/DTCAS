/**
 * reports.js
 * Report Generation Module:
 * Generates downloadable CSV and PDF (jsPDF) reports from real Monte Carlo
 * simulation results, plus PNG chart export and full report preview.
 */

import { exportChartAsPng, getChartDataUrl, renderChart } from './charts.js';
import { showToast } from './navigation.js';
import { addSimulationRun, getSimulationHistory } from './storage.js';

function getAvailableRuns(appState) {
  const history = getSimulationHistory();
  const runs = [...history];
  if (appState?.latestSweep && !runs.some((r) => r.timestamp === appState.latestSweep.timestamp)) {
    runs.unshift({ ...appState.latestSweep, isUnsavedCurrent: true });
  }
  return runs;
}

export function renderReports(appState) {
  const root = document.getElementById('section-reports');
  if (!root) return;

  const runs = getAvailableRuns(appState);

  root.innerHTML = `
    <div class="section-header">
      <div>
        <h1 class="section-title">Simulation Reports &amp; Data Export</h1>
        <p class="section-desc">Export authentic Monte Carlo BER, SER, Outage, and methodology reports to CSV, PDF, and PNG.</p>
      </div>
    </div>

    ${
      runs.length === 0
        ? `<div class="glass-panel"><div class="empty-state">No simulation data available yet. Run a simulation in <strong>Signal Simulator</strong> (or save a run) to generate CSV and PDF reports.</div></div>`
        : `
        <div class="glass-panel mb-4">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Select Simulation Run for Report</h2>
              <p class="panel-sub">All numerical figures below are directly measured simulation outputs</p>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button id="rep-dl-csv" class="btn">⬇ Download CSV</button>
              <button id="rep-dl-pdf" class="btn btn-primary">⬇ Download PDF Report</button>
              <button id="rep-dl-png" class="btn">⬇ Export Chart PNG</button>
              <button id="rep-save-btn" class="btn">💾 Save Run to History</button>
            </div>
          </div>

          <div class="form-field mb-4" style="max-width:520px;">
            <label class="form-label" for="rep-run-select">Simulation Dataset</label>
            <select id="rep-run-select" class="form-control">
              ${runs
                .map(
                  (r, i) => `
                  <option value="${i}">
                    ${r.isUnsavedCurrent ? '[Active Run] ' : ''}${r.config.technique} (${r.config.combining || 'STBC'}) · ${r.config.channelModel} · ${r.config.modulation} · ${new Date(r.timestamp).toLocaleString()}
                  </option>`
                )
                .join('')}
            </select>
          </div>

          <div id="rep-preview-container"></div>
        </div>
      `
    }
  `;

  if (runs.length === 0) return;

  const selectEl = document.getElementById('rep-run-select');
  const getSelectedRun = () => runs[Number(selectEl.value) || 0];

  const updatePreview = () => {
    const run = getSelectedRun();
    renderReportPreview(run);
  };

  selectEl.addEventListener('change', updatePreview);
  updatePreview();

  document.getElementById('rep-dl-csv')?.addEventListener('click', () => {
    downloadCsvReport(getSelectedRun());
    showToast('CSV report downloaded');
  });

  document.getElementById('rep-dl-pdf')?.addEventListener('click', () => {
    downloadPdfReport(getSelectedRun());
  });

  document.getElementById('rep-dl-png')?.addEventListener('click', () => {
    exportChartAsPng('rep-preview-chart', 'dtcas-report-ber-chart.png');
    showToast('Report chart PNG exported');
  });

  document.getElementById('rep-save-btn')?.addEventListener('click', () => {
    const run = getSelectedRun();
    addSimulationRun(run);
    showToast('Saved to simulation history');
    renderReports(appState);
  });
}

function renderReportPreview(run) {
  const container = document.getElementById('rep-preview-container');
  if (!container || !run) return;
  const pts = run.points;
  const first = pts[0];
  const last = pts[pts.length - 1];

  container.innerHTML = `
    <div style="padding:18px; border-radius:14px; border:1px solid var(--border-strong); background:var(--bg-elevated);">
      <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:10px; border-bottom:1px solid var(--border-subtle); padding-bottom:12px; margin-bottom:14px;">
        <div>
          <h3 style="margin:0; font-size:1.15rem;">DTCAS – Diversity Technique Comparison &amp; Analysis System</h3>
          <div style="font-size:0.82rem; color:var(--text-secondary);">Simulation Report · Generated ${new Date(run.timestamp).toLocaleString()}</div>
        </div>
        <span class="badge badge-success">Verified Monte Carlo Output</span>
      </div>

      <div class="metric-chip-row mb-4">
        <div class="metric-chip"><div class="metric-chip-label">Technique</div><div class="metric-chip-val">${run.config.technique}</div></div>
        <div class="metric-chip"><div class="metric-chip-label">Combining</div><div class="metric-chip-val">${last.combining}</div></div>
        <div class="metric-chip"><div class="metric-chip-label">Channel Model</div><div class="metric-chip-val">${run.config.channelModel}</div></div>
        <div class="metric-chip"><div class="metric-chip-label">Modulation</div><div class="metric-chip-val">${run.config.modulation}</div></div>
        <div class="metric-chip"><div class="metric-chip-label">Branches / Ant</div><div class="metric-chip-val">${last.branches}</div></div>
        <div class="metric-chip"><div class="metric-chip-label">SNR Range</div><div class="metric-chip-val">${first.snrDb}–${last.snrDb} dB</div></div>
      </div>

      <div class="grid-2 mb-4">
        <div>
          <h4 style="margin:0 0 8px;">Simulation Methodology &amp; Observations</h4>
          <p style="font-size:0.85rem; color:var(--text-secondary); margin:0 0 8px;">
            Complex baseband Monte Carlo simulation using Box-Muller Gaussian noise calibrated to Eb/N0 (${run.config.numBits.toLocaleString()} bits/point).
            ${last.summary}
          </p>
          <p style="font-size:0.85rem; color:var(--text-secondary); margin:0;">
            <strong>Key Observation:</strong> Moving from ${first.snrDb} dB to ${last.snrDb} dB reduces BER from
            <span class="mono">${first.ber.toExponential(3)}</span> to
            <span class="mono">${last.zeroBitErrors ? '< ' + last.berUpperBound95.toExponential(2) + ' (95% UB)' : last.ber.toExponential(3)}</span>,
            and lowers outage probability from ${(first.outageProbability * 100).toFixed(2)}% to ${(last.outageProbability * 100).toFixed(2)}%.
          </p>
        </div>
        <div class="chart-box-sm"><canvas id="rep-preview-chart"></canvas></div>
      </div>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>SNR (dB)</th>
              <th>Bits</th>
              <th>Bit Errors</th>
              <th>BER</th>
              <th>SER</th>
              <th>Outage Prob (%)</th>
              <th>Eff. SNR (dB)</th>
            </tr>
          </thead>
          <tbody>
            ${pts
              .map(
                (p) => `
                <tr>
                  <td class="mono">${p.snrDb}</td>
                  <td class="mono">${p.totalBits}</td>
                  <td class="mono">${p.bitErrors}</td>
                  <td class="mono">${p.zeroBitErrors ? '< ' + p.berUpperBound95.toExponential(2) + ' (0 obs)' : p.ber.toExponential(4)}</td>
                  <td class="mono">${p.zeroSymbolErrors ? '< ' + p.serUpperBound95.toExponential(2) + ' (0 obs)' : p.ser.toExponential(4)}</td>
                  <td class="mono">${(p.outageProbability * 100).toFixed(2)}%</td>
                  <td class="mono">${p.effectiveSnrDb.toFixed(2)}</td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  renderChart('rep-preview-chart', {
    type: 'line',
    data: {
      labels: pts.map((p) => `${p.snrDb} dB`),
      datasets: [
        {
          label: `${run.config.technique} (${last.combining}) BER`,
          data: pts.map((p) => (p.zeroBitErrors ? p.berUpperBound95 : Math.max(p.ber, 1e-6))),
          borderColor: '#22d3ee',
          backgroundColor: '#22d3ee',
          borderWidth: 2.2
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { type: 'logarithmic', min: 1e-5, max: 1, ticks: { color: '#94a3b8' }, grid: { color: 'rgba(148,163,184,0.14)' } },
        x: { ticks: { color: '#94a3b8' } }
      },
      plugins: { legend: { labels: { color: '#cbd5e1' } } }
    }
  });
}

export function downloadCsvReport(run) {
  if (!run) return;
  const headers = [
    'Timestamp',
    'Technique',
    'Combining',
    'Channel',
    'Modulation',
    'Branches',
    'SNR_dB',
    'Total_Bits',
    'Bit_Errors',
    'BER',
    'BER_95_Upper_Bound',
    'SER',
    'Outage_Probability',
    'Effective_SNR_dB'
  ];
  const rows = run.points.map((p) => [
    run.timestamp,
    p.technique,
    p.combining,
    p.channelModel,
    p.modulation,
    p.branches,
    p.snrDb,
    p.totalBits,
    p.bitErrors,
    p.zeroBitErrors ? `0 (<${p.berUpperBound95.toExponential(3)})` : p.ber,
    p.berUpperBound95,
    p.zeroSymbolErrors ? `0 (<${p.serUpperBound95.toExponential(3)})` : p.ser,
    p.outageProbability,
    p.effectiveSnrDb.toFixed(3)
  ]);

  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `dtcas-${run.config.technique.toLowerCase()}-report.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadPdfReport(run) {
  if (!run || !window.jspdf?.jsPDF) {
    showToast('PDF library not loaded.');
    return;
  }
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pts = run.points;
  const first = pts[0];
  const last = pts[pts.length - 1];

  let y = 44;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('DTCAS - Diversity Technique Comparison & Analysis System', 40, y);
  y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Simulation Date: ${new Date(run.timestamp).toLocaleString()}`, 40, y);
  y += 22;

  doc.setFont('helvetica', 'bold');
  doc.text('Configuration Summary', 40, y);
  y += 15;
  doc.setFont('helvetica', 'normal');
  const lines = [
    `Diversity Technique: ${run.config.technique}   |   Combining: ${last.combining}`,
    `Channel Model: ${run.config.channelModel}   |   Modulation: ${run.config.modulation}`,
    `Branches / Antennas: ${last.branches}   |   Bits per SNR Point: ${run.config.numBits}`,
    `Methodology: ${last.summary}`
  ];
  lines.forEach((line) => {
    const wrapped = doc.splitTextToSize(line, 515);
    doc.text(wrapped, 40, y);
    y += wrapped.length * 13;
  });

  y += 10;
  doc.setFont('helvetica', 'bold');
  doc.text('Measured Numerical Simulation Results', 40, y);
  y += 14;

  // Table header
  doc.setFont('courier', 'bold');
  doc.setFontSize(9);
  doc.text('SNR(dB)   Errors/Bits        BER                SER                Outage(%)   EffSNR', 40, y);
  y += 12;
  doc.setFont('courier', 'normal');

  pts.forEach((p) => {
    const berStr = p.zeroBitErrors ? `<${p.berUpperBound95.toExponential(1)}(0)` : p.ber.toExponential(3);
    const serStr = p.zeroSymbolErrors ? `<${p.serUpperBound95.toExponential(1)}(0)` : p.ser.toExponential(3);
    const rowStr = `${String(p.snrDb).padEnd(9)} ${`${p.bitErrors}/${p.totalBits}`.padEnd(18)} ${berStr.padEnd(18)} ${serStr.padEnd(18)} ${(p.outageProbability * 100).toFixed(2).padEnd(11)} ${p.effectiveSnrDb.toFixed(2)}`;
    doc.text(rowStr, 40, y);
    y += 13;
  });

  // Embed chart image if rendered
  const chartUrl = getChartDataUrl('rep-preview-chart');
  if (chartUrl && y < 560) {
    y += 14;
    doc.addImage(chartUrl, 'PNG', 40, y, 500, 190);
    y += 205;
  }

  if (y < 760) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('Final Engineering Observations', 40, y);
    y += 14;
    doc.setFont('helvetica', 'normal');
    const obs = `Across ${first.snrDb}-${last.snrDb} dB Eb/N0, ${run.config.technique} (${last.combining}) achieved an effective SNR of ${last.effectiveSnrDb.toFixed(2)} dB and outage probability of ${(last.outageProbability * 100).toFixed(2)}% at ${last.snrDb} dB.`;
    doc.text(doc.splitTextToSize(obs, 515), 40, y);
  }

  doc.save(`DTCAS-Report-${run.config.technique}.pdf`);
  showToast('PDF report downloaded');
}
