/**
 * comparison.js
 * Side-by-side Performance Comparison Module.
 * Evaluates multiple selected diversity techniques under identical random data,
 * modulation, and channel assumptions via Web Worker.
 */

import { showToast } from './navigation.js';
import { getPreferences } from './storage.js';

const COMPARE_CATALOG = [
  {
    id: 'none',
    label: 'No Diversity (SISO)',
    technique: 'None',
    antennas: 1,
    combining: 'None',
    theoOrder: '1 (Theoretical)',
    complexity: 'Low (1 RF chain)',
    requirements: '1 Tx, 1 Rx antenna',
    pros: 'Minimal hardware and full symbol rate.',
    cons: 'Severe 1/SNR BER slope in multipath fading.'
  },
  {
    id: 'time2',
    label: 'Time Diversity (L=2, MRC)',
    technique: 'Time',
    antennas: 2,
    combining: 'MRC',
    theoOrder: '2 (Theoretical)',
    complexity: 'Low–Medium (Interleaver)',
    requirements: '1 Tx, 1 Rx, Δt > Tc',
    pros: 'No extra antennas required.',
    cons: '50% net data rate (1/2) & interleaving delay.'
  },
  {
    id: 'freq2',
    label: 'Frequency Diversity (L=2, MRC)',
    technique: 'Frequency',
    antennas: 2,
    combining: 'MRC',
    theoOrder: '2 (Theoretical)',
    complexity: 'Medium (Multi-carrier)',
    requirements: '1 Tx, 1 Rx, Δf ≥ Bc',
    pros: 'Works even for stationary terminals.',
    cons: '50% spectral rate (1/2) & wider RF bandwidth.'
  },
  {
    id: 'space2sc',
    label: 'Space Diversity (2 Rx, SC)',
    technique: 'Space',
    antennas: 2,
    combining: 'SC',
    theoOrder: '2 (Theoretical)',
    complexity: 'Low–Medium (Switch + 2 Ant)',
    requirements: '2 Rx antennas spaced ≥ λ/2',
    pros: 'Simplest multi-antenna combining (1 RF demod chain).',
    cons: 'Discards weaker branch energy (no array gain).'
  },
  {
    id: 'space2mrc',
    label: 'Space Diversity (2 Rx, MRC)',
    technique: 'Space',
    antennas: 2,
    combining: 'MRC',
    theoOrder: '2 (Theoretical)',
    complexity: 'Medium (2 RF chains + CSI)',
    requirements: '2 Rx antennas + phase/amp CSI',
    pros: 'Optimal SNR maximizing combiner + 3 dB array gain.',
    cons: 'Needs coherent channel estimation on every branch.'
  },
  {
    id: 'space4mrc',
    label: 'Space Diversity (4 Rx, MRC)',
    technique: 'Space',
    antennas: 4,
    combining: 'MRC',
    theoOrder: '4 (Theoretical)',
    complexity: 'High (4 RF chains)',
    requirements: '4 Rx antennas spaced ≥ λ/2',
    pros: 'Steepest diversity order 4 + 6 dB array gain.',
    cons: 'Higher power, cost, and physical footprint.'
  },
  {
    id: 'pol2',
    label: 'Polarization Diversity (V/H, MRC)',
    technique: 'Polarization',
    antennas: 2,
    combining: 'MRC',
    theoOrder: '2 (Theoretical, XPD-limited)',
    complexity: 'Medium (Dual-pol feed)',
    requirements: 'Co-located V/H or ±45° antennas',
    pros: 'Zero physical spacing required.',
    cons: 'Max 2 branches; cross-polar loss via XPD.'
  },
  {
    id: 'mimo2x1',
    label: 'MIMO Alamouti 2×1 STBC',
    technique: 'MIMO',
    antennas: 2,
    combining: 'Alamouti STBC',
    theoOrder: '2 (Theoretical)',
    complexity: 'Medium (2 Tx + linear decoder)',
    requirements: '2 Tx, 1 Rx, quasi-static 2 slots',
    pros: 'Full rate 1, Tx diversity without Tx CSI.',
    cons: '3 dB Tx power split vs 1×2 Rx MRC.'
  },
  {
    id: 'mimo2x2',
    label: 'MIMO Alamouti 2×2 STBC',
    technique: 'MIMO',
    antennas: 4,
    combining: 'Alamouti STBC',
    theoOrder: '4 (Theoretical)',
    complexity: 'High (2 Tx, 2 Rx)',
    requirements: '2 Tx, 2 Rx antennas',
    pros: 'Diversity order 4 at full symbol rate 1.',
    cons: 'Highest multi-antenna RF complexity.'
  }
];

let compareWorker = null;
let compareChart = null;
let compareJobId = 0;

export function renderComparison(appState) {
  const root = document.getElementById('section-comparison');
  if (!root) return;

  const prefs = getPreferences();

  root.innerHTML = `
    <div class="section-header">
      <div>
        <h1 class="section-title">Side-by-Side Performance Comparison</h1>
        <p class="section-desc">Fair Monte Carlo comparison using identical PRNG seed, modulation, channel model, and energy conventions.</p>
      </div>
      <button id="cmp-run-btn" class="btn btn-primary">⚖️ Run Side-by-Side Comparison</button>
    </div>

    <div class="glass-panel mb-4">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">1. Select Common Channel &amp; Techniques</h2>
          <p class="panel-sub">All selected techniques are evaluated across 0–18 dB SNR with identical bit sequences</p>
        </div>
        <span id="cmp-status-pill" class="badge">Ready</span>
      </div>

      <div class="form-grid mb-4">
        <div class="form-field">
          <label class="form-label" for="cmp-mod">Modulation</label>
          <select id="cmp-mod" class="form-control">
            <option value="BPSK">BPSK</option>
            <option value="QPSK" selected>QPSK</option>
            <option value="16-QAM">16-QAM</option>
          </select>
        </div>
        <div class="form-field">
          <label class="form-label" for="cmp-chan">Channel Model</label>
          <select id="cmp-chan" class="form-control">
            <option value="Rayleigh" selected>Rayleigh Fading</option>
            <option value="Rician">Rician Fading (K=3)</option>
            <option value="AWGN">AWGN</option>
          </select>
        </div>
        <div class="form-field">
          <label class="form-label" for="cmp-ref-snr">Reference SNR for Table (dB)</label>
          <select id="cmp-ref-snr" class="form-control">
            <option value="6">6 dB</option>
            <option value="12" selected>12 dB</option>
            <option value="18">18 dB</option>
          </select>
        </div>
        <div class="form-field">
          <label class="form-label" for="cmp-bits">Bits per SNR Point</label>
          <input id="cmp-bits" class="form-control" type="number" min="2000" max="100000" step="2000" value="${Math.min(20000, prefs.defaultBits)}" />
        </div>
      </div>

      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(230px, 1fr)); gap:8px;">
        ${COMPARE_CATALOG.map((item, idx) => {
          const checked = ['none', 'time2', 'space2sc', 'space2mrc', 'space4mrc', 'pol2', 'mimo2x1'].includes(item.id);
          return `
            <label style="display:flex; align-items:center; gap:8px; padding:9px 11px; border-radius:9px; border:1px solid var(--border-subtle); background:var(--bg-elevated); font-size:0.84rem; cursor:pointer;">
              <input type="checkbox" class="cmp-tech-check" value="${item.id}" ${checked ? 'checked' : ''} />
              <span>${item.label}</span>
            </label>
          `;
        }).join('')}
      </div>
    </div>

    <div class="grid-2 mb-4">
      <div class="glass-panel">
        <div class="panel-header">
          <h2 class="panel-title">BER Comparison Curves</h2>
        </div>
        <div class="chart-box"><canvas id="cmp-ber-chart"></canvas></div>
      </div>
      <div class="glass-panel">
        <div class="panel-header">
          <h2 class="panel-title">Comparison Summary &amp; Winner</h2>
        </div>
        <div id="cmp-summary-box">
          <div class="empty-state">Click <strong>Run Side-by-Side Comparison</strong> to compute comparative BER, SER, Outage, and Diversity Gain.</div>
        </div>
      </div>
    </div>

    <div class="glass-panel">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">Detailed Comparison Matrix</h2>
          <p class="panel-sub">Numerical performance values come directly from Monte Carlo simulation; Complexity &amp; Theoretical Order are reference classifications</p>
        </div>
      </div>
      <div id="cmp-table-container">
        <div class="empty-state">Comparison table will populate after simulation completes.</div>
      </div>
    </div>
  `;

  document.getElementById('cmp-run-btn')?.addEventListener('click', () => runComparisonBatch(appState));

  if (appState.latestComparison) {
    renderComparisonResults(appState.latestComparison);
  }
}

function runComparisonBatch(appState) {
  const selectedIds = Array.from(document.querySelectorAll('.cmp-tech-check:checked')).map((el) => el.value);
  if (selectedIds.length < 2) {
    showToast('Select at least 2 techniques to compare.');
    return;
  }

  const prefs = getPreferences();
  const modulation = document.getElementById('cmp-mod').value;
  const channelModel = document.getElementById('cmp-chan').value;
  const numBits = Math.max(2000, Math.min(100000, Number(document.getElementById('cmp-bits').value) || 12000));

  const configs = selectedIds.map((id) => {
    const meta = COMPARE_CATALOG.find((c) => c.id === id);
    return {
      id: meta.id,
      label: meta.label,
      snrStart: 0,
      snrEnd: 18,
      snrStep: 3,
      modulation,
      channelModel,
      ricianK: 3,
      technique: meta.technique,
      antennas: meta.antennas,
      combining: meta.combining,
      numBits,
      correlation: 0,
      xpdDb: 3,
      outageThresholdDb: prefs.outageThresholdDb,
      seed: prefs.deterministicSeed ? prefs.seedValue : Date.now()
    };
  });

  if (!compareWorker) {
    compareWorker = new Worker(new URL('./simulation-worker.js', import.meta.url), { type: 'module' });
  }
  const jobId = ++compareJobId;
  const pill = document.getElementById('cmp-status-pill');
  const btn = document.getElementById('cmp-run-btn');
  if (pill) pill.textContent = 'Running 0%';
  if (btn) btn.disabled = true;

  compareWorker.onmessage = (event) => {
    const msg = event.data;
    if (msg.jobId !== jobId) return;
    if (msg.type === 'progress') {
      if (pill) pill.textContent = `${msg.progress.percent}% — ${msg.progress.label}`;
    } else if (msg.type === 'complete') {
      if (btn) btn.disabled = false;
      if (pill) pill.textContent = 'Completed';
      appState.latestComparison = msg.result.results;
      renderComparisonResults(msg.result.results);
      showToast('Side-by-side comparison finished!');
      if (appState.onComparisonComplete) appState.onComparisonComplete(msg.result.results);
    } else if (msg.type === 'error') {
      if (btn) btn.disabled = false;
      if (pill) pill.textContent = 'Error';
      showToast(`Comparison error: ${msg.error}`);
    }
  };

  compareWorker.postMessage({ type: 'runCompareBatch', jobId, payload: { configs } });
}

function renderComparisonResults(results) {
  if (!results || results.length === 0) return;
  const refSnr = Number(document.getElementById('cmp-ref-snr')?.value || 12);

  // Pick point closest to refSnr
  const rows = results.map((res) => {
    const meta = COMPARE_CATALOG.find((c) => c.label === res.label) || {};
    const pt = res.points.reduce((best, p) =>
      Math.abs(p.snrDb - refSnr) < Math.abs(best.snrDb - refSnr) ? p : best
    );
    const sortBer = pt.zeroBitErrors ? pt.berUpperBound95 : pt.ber;
    return { res, meta, pt, sortBer };
  });

  const sorted = [...rows].sort((a, b) => a.sortBer - b.sortBer);
  const bestItem = sorted[0];

  // Summary box
  const summaryEl = document.getElementById('cmp-summary-box');
  if (summaryEl) {
    const bestBerStr = bestItem.pt.zeroBitErrors
      ? `< ${bestItem.pt.berUpperBound95.toExponential(2)} (95% UB)`
      : bestItem.pt.ber.toExponential(3);

    summaryEl.innerHTML = `
      <div style="padding:14px; border-radius:12px; background:rgba(52,211,153,0.12); border:1px solid rgba(52,211,153,0.35); margin-bottom:12px;">
        <div class="badge badge-success" style="margin-bottom:6px;">Best Performing @ ${bestItem.pt.snrDb} dB</div>
        <h3 style="margin:0; font-size:1.1rem;">${bestItem.res.label}</h3>
        <p style="margin:6px 0 0; font-size:0.86rem;">
          BER: <strong class="mono">${bestBerStr}</strong> ·
          Outage: <strong class="mono">${(bestItem.pt.outageProbability * 100).toFixed(2)}%</strong> ·
          Effective Channel Gain: <strong class="mono">${bestItem.pt.diversityGainDb >= 0 ? '+' : ''}${bestItem.pt.diversityGainDb.toFixed(2)} dB</strong>
        </p>
      </div>
      <div style="font-size:0.84rem; color:var(--text-secondary); display:flex; flex-direction:column; gap:8px;">
        <div><strong>Key Engineering Insights:</strong></div>
        <div>• <strong>MRC vs SC:</strong> Maximum Ratio Combining consistently outperforms Selection Combining because MRC coherently harvests energy from every branch rather than discarding weaker branches.</div>
        <div>• <strong>Space vs Time/Freq:</strong> Receive Space Diversity achieves both diversity slope and array gain at full rate 1, whereas normalized Time/Frequency repetition trades rate (1/L) to gain diversity without extra antennas.</div>
        <div>• <strong>Alamouti 2×1 vs 1×2 Rx MRC:</strong> Both achieve diversity order 2, with Alamouti trailing by 3 dB because transmit power is divided between 2 Tx antennas.</div>
      </div>
    `;
  }

  // Table
  const tableEl = document.getElementById('cmp-table-container');
  if (tableEl) {
    tableEl.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Technique</th>
              <th>BER @ ${bestItem.pt.snrDb} dB</th>
              <th>SER @ ${bestItem.pt.snrDb} dB</th>
              <th>Eff. SNR (dB)</th>
              <th>Outage Prob</th>
              <th>Diversity Order (Theo)</th>
              <th>Branches</th>
              <th>Complexity (Ref)</th>
              <th>Reliability</th>
              <th>Requirements &amp; Pros/Cons</th>
            </tr>
          </thead>
          <tbody>
            ${sorted
              .map(({ res, meta, pt }, idx) => {
                const isBest = idx === 0;
                const berDisp = pt.zeroBitErrors ? `< ${pt.berUpperBound95.toExponential(2)}*` : pt.ber.toExponential(3);
                const serDisp = pt.zeroSymbolErrors ? `< ${pt.serUpperBound95.toExponential(2)}*` : pt.ser.toExponential(3);
                const relBadge =
                  pt.outageProbability < 0.02
                    ? '<span class="badge badge-success">High</span>'
                    : pt.outageProbability < 0.15
                      ? '<span class="badge badge-warning">Moderate</span>'
                      : '<span class="badge badge-danger">Low</span>';
                return `
                  <tr class="${isBest ? 'highlight-best' : ''}">
                    <td><strong>${res.label}</strong> ${isBest ? '<span class="badge badge-success">Best BER</span>' : ''}</td>
                    <td class="mono">${berDisp}</td>
                    <td class="mono">${serDisp}</td>
                    <td class="mono">${pt.effectiveSnrDb.toFixed(2)} dB</td>
                    <td class="mono">${(pt.outageProbability * 100).toFixed(2)}%</td>
                    <td>${meta.theoOrder || pt.branches}</td>
                    <td class="mono">${pt.branches}</td>
                    <td>${meta.complexity || '—'}</td>
                    <td>${relBadge}</td>
                    <td style="min-width:220px; font-size:0.78rem;">
                      <div><strong>Req:</strong> ${meta.requirements || '—'}</div>
                      <div style="color:var(--accent-emerald);">+ ${meta.pros || ''}</div>
                      <div style="color:var(--accent-rose);">− ${meta.cons || ''}</div>
                    </td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  // Chart
  const canvas = document.getElementById('cmp-ber-chart');
  if (canvas && typeof Chart !== 'undefined') {
    if (compareChart) { compareChart.destroy(); compareChart = null; }
    const palette = ['#fb7185', '#38bdf8', '#34d399', '#fbbf24', '#a78bfa', '#22d3ee', '#f97316', '#e879f9', '#94a3b8'];
    compareChart = new Chart(canvas, {
      type: 'line',
      data: {
        labels: results[0].points.map((p) => `${p.snrDb} dB`),
        datasets: results.map((r, i) => ({
          label: r.label,
          data: r.points.map((p) => (p.zeroBitErrors ? p.berUpperBound95 : Math.max(p.ber, 1e-6))),
          borderColor: palette[i % palette.length],
          backgroundColor: palette[i % palette.length],
          borderWidth: 2.2,
          tension: 0.22
        }))
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { type: 'logarithmic', min: 1e-5, max: 1, ticks: { color: '#94a3b8' }, grid: { color: 'rgba(148,163,184,0.14)' } },
          x: { ticks: { color: '#94a3b8' } }
        },
        plugins: { legend: { labels: { color: '#cbd5e1', font: { size: 11 } } } }
      }
    });
  }
}
