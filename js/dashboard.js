/**
 * dashboard.js
 * Dashboard KPI cards, overview, multipath & fading live Canvas demos,
 * technique overview with favorites, simulation history, and live Chart.js preview.
 */

import { createGaussianGenerator, createRng, linearToDb } from './math-utils.js';
import { navigateTo, showToast } from './navigation.js';
import { simulateSweep } from './simulation-engine.js';
import {
  clearSimulationHistory,
  getFavorites,
  getSimulationHistory,
  toggleFavorite
} from './storage.js';

const TECHNIQUE_CARDS = [
  {
    id: 'Time',
    name: 'Time Diversity',
    order: 'L (Interleaved Blocks)',
    desc: 'Repeats or codes symbols across time slots separated by > coherence time (Tc).',
    tradeoff: 'Requires no extra antennas; reduces net data rate (1/L) and adds latency.'
  },
  {
    id: 'Frequency',
    name: 'Frequency Diversity',
    order: 'L (Sub-bands)',
    desc: 'Transmits information over carriers separated by > coherence bandwidth (Bc).',
    tradeoff: 'Mitigates frequency-selective fading; consumes additional spectrum.'
  },
  {
    id: 'Space',
    name: 'Space Diversity',
    order: 'N (Rx Antennas)',
    desc: 'Uses multiple antennas spaced > λ/2 with SC, EGC, or MRC combining.',
    tradeoff: 'Full rate 1 + array gain; requires physical antenna separation & RF chains.'
  },
  {
    id: 'Polarization',
    name: 'Polarization Diversity',
    order: '2 (V & H Branches)',
    desc: 'Exploits orthogonal Vertical & Horizontal polarizations in compact enclosures.',
    tradeoff: 'Zero spacing needed; limited to 2 branches and affected by XPD.'
  },
  {
    id: 'MIMO',
    name: 'MIMO (Alamouti STBC)',
    order: 'N_t × N_r',
    desc: 'Orthogonal space-time block coding across 2 Tx antennas (2×1 or 2×2).',
    tradeoff: 'Full diversity order at Tx without CSI; 3 dB power-split vs Rx MRC.'
  }
];

let dashboardChart = null;
let multipathAnimId = null;
let fadingAnimId = null;
let baselineCache = null;

function formatBer(point) {
  if (!point) return '—';
  if (point.zeroBitErrors) return `< ${point.berUpperBound95.toExponential(2)} (95% UB)`;
  return point.ber.toExponential(3);
}

function getBaselineSweeps() {
  if (baselineCache) return baselineCache;
  const common = {
    snrStart: 0,
    snrEnd: 18,
    snrStep: 3,
    modulation: 'QPSK',
    channelModel: 'Rayleigh',
    numBits: 6000,
    seed: 2026
  };
  baselineCache = [
    { label: 'No Diversity (SISO)', color: '#fb7185', ...simulateSweep({ ...common, technique: 'None', antennas: 1 }) },
    { label: 'Space MRC (2 Rx)', color: '#38bdf8', ...simulateSweep({ ...common, technique: 'Space', combining: 'MRC', antennas: 2 }) },
    { label: 'Space MRC (4 Rx)', color: '#34d399', ...simulateSweep({ ...common, technique: 'Space', combining: 'MRC', antennas: 4 }) },
    { label: 'MIMO Alamouti 2×1', color: '#fbbf24', ...simulateSweep({ ...common, technique: 'MIMO', antennas: 2 }) }
  ];
  return baselineCache;
}

export function renderDashboard(appState) {
  const root = document.getElementById('section-dashboard');
  if (!root) return;

  const history = getSimulationHistory();
  const favorites = getFavorites();

  // Compute best performing technique dynamically from actual saved history (or latest baseline)
  let bestTechniqueLabel = 'Space MRC (4 Rx)';
  let bestBerSub = 'Baseline benchmark (run simulator to personalize)';
  if (history.length > 0) {
    let bestRun = null;
    for (const run of history) {
      const refPoint = run.points?.[run.points.length - 1];
      if (!refPoint) continue;
      const metric = refPoint.zeroBitErrors ? refPoint.berUpperBound95 : refPoint.ber;
      if (!bestRun || metric < bestRun.metric) {
        bestRun = { run, metric, refPoint };
      }
    }
    if (bestRun) {
      bestTechniqueLabel = `${bestRun.run.config.technique} (${bestRun.run.config.combining || 'STBC'})`;
      bestBerSub = `BER ${formatBer(bestRun.refPoint)} @ ${bestRun.refPoint.snrDb} dB`;
    }
  }

  root.innerHTML = `
    <div class="section-header">
      <div>
        <h1 class="section-title">Wireless Diversity Engineering Dashboard</h1>
        <p class="section-desc">Interactive Monte Carlo evaluation of Time, Frequency, Space, Polarization, and MIMO diversity systems.</p>
      </div>
      <div style="display:flex; gap:10px; flex-wrap:wrap;">
        <button class="btn btn-primary" id="dash-go-sim">⚡ Launch Simulator</button>
        <button class="btn" id="dash-go-compare">⚖️ Compare Techniques</button>
      </div>
    </div>

    <!-- KPI Cards -->
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">Diversity Techniques</div>
        <div class="kpi-value">5</div>
        <div class="kpi-foot">Time · Freq · Space · Pol · MIMO</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Saved Simulation Runs</div>
        <div class="kpi-value" id="kpi-total-runs">${history.length}</div>
        <div class="kpi-foot">Persisted in LocalStorage</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Best Performing Technique</div>
        <div class="kpi-value" style="font-size:1.25rem;">${bestTechniqueLabel}</div>
        <div class="kpi-foot">${bestBerSub}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Simulation Engine Status</div>
        <div class="kpi-value" style="font-size:1.25rem;" id="kpi-sim-status">${appState?.simStatus || 'Ready (Idle)'}</div>
        <div class="kpi-foot">Web Worker Monte Carlo DSP</div>
      </div>
    </div>

    <!-- Project Overview & Quick Navigation -->
    <div class="grid-2">
      <div class="glass-panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Project Overview &amp; Wireless Fundamentals</h2>
            <p class="panel-sub">Why multipath fading requires diversity combining</p>
          </div>
          <span class="badge">B.Tech Final Year</span>
        </div>
        <p style="font-size:0.9rem; color:var(--text-secondary); margin-top:0;">
          In mobile wireless channels, transmitted radio waves reflect, diffract, and scatter off buildings, terrain, and vehicles.
          Multiple delayed copies interfere constructively or destructively at the receiver, causing severe <span class="term-tip" data-tip="Rapid fluctuation in received signal amplitude caused by constructive/destructive interference of multipath waves.">small-scale fading</span>
          (up to 20–40 dB deep fades). Diversity combats fading by supplying the receiver with multiple independently fading replicas of the same information.
        </p>
        <div class="formula-box" style="margin-top:12px;">
          P(all L branches fade below γ_th) ≈ p^L &nbsp;|&nbsp; γ_MRC = γ₁ + γ₂ + … + γ_N
        </div>
        <div class="quick-nav-grid mt-4">
          <button class="quick-nav-btn" data-nav="theory">
            <span>📘 <strong>Theory &amp; Channel</strong></span>
            <small style="color:var(--text-secondary);">Multipath &amp; fading guide</small>
          </button>
          <button class="quick-nav-btn" data-nav="techniques">
            <span>📡 <strong>5 Techniques</strong></span>
            <small style="color:var(--text-secondary);">Interactive micro-labs</small>
          </button>
          <button class="quick-nav-btn" data-nav="analytics">
            <span>📈 <strong>8 Live Charts</strong></span>
            <small style="color:var(--text-secondary);">BER, SER &amp; Outage</small>
          </button>
          <button class="quick-nav-btn" data-nav="quiz">
            <span>🎓 <strong>32-Q Assessment</strong></span>
            <small style="color:var(--text-secondary);">Test your mastery</small>
          </button>
        </div>
      </div>

      <!-- Performance Comparison Preview Chart -->
      <div class="glass-panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Computed BER Comparison (Rayleigh QPSK)</h2>
            <p class="panel-sub" id="dash-chart-subtitle">Live Monte Carlo baseline (6,000 bits/point) — updates with your runs</p>
          </div>
          <button class="btn btn-sm" id="dash-open-analytics">Full Charts →</button>
        </div>
        <div class="chart-box-sm">
          <canvas id="dash-perf-chart"></canvas>
        </div>
      </div>
    </div>

    <!-- Multipath Propagation & Signal Fading Illustrations -->
    <div class="grid-2 mt-6">
      <div class="glass-panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Multipath Propagation Illustration</h2>
            <p class="panel-sub">Direct LoS, Reflected, and Scattered paths arriving at Rx</p>
          </div>
          <span class="badge badge-success">Live Physics</span>
        </div>
        <canvas id="dash-multipath-canvas" class="canvas-stage" width="560" height="220"></canvas>
      </div>

      <div class="glass-panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Signal Fading vs. Diversity Combining</h2>
            <p class="panel-sub">Rayleigh single-branch deep fades vs. 4-branch MRC envelope</p>
          </div>
          <button class="btn btn-sm" id="dash-regen-fading">↻ New Channel Realization</button>
        </div>
        <canvas id="dash-fading-canvas" class="canvas-stage" width="560" height="220"></canvas>
      </div>
    </div>

    <!-- Diversity Technique Overview Cards -->
    <div class="glass-panel mt-6">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">Diversity Techniques Overview</h2>
          <p class="panel-sub">Click ★ to bookmark favorite techniques or open their interactive lab</p>
        </div>
      </div>
      <div class="tech-pill-grid">
        ${TECHNIQUE_CARDS.map((t) => {
          const isFav = favorites.includes(t.id);
          return `
            <div class="tech-summary-card">
              <div>
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                  <strong style="font-size:0.98rem;">${t.name}</strong>
                  <button class="btn btn-sm fav-toggle-btn" data-tech="${t.id}" title="Toggle Favorite">
                    ${isFav ? '★' : '☆'}
                  </button>
                </div>
                <div class="badge" style="margin:8px 0;">Order: ${t.order}</div>
                <p style="font-size:0.83rem; color:var(--text-secondary); margin:4px 0;">${t.desc}</p>
                <p style="font-size:0.77rem; color:var(--text-muted); margin:6px 0 0;"><em>Trade-off:</em> ${t.tradeoff}</p>
              </div>
              <button class="btn btn-sm open-tech-btn" data-tech="${t.id}">Explore ${t.id} →</button>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <!-- Latest Simulation History -->
    <div class="glass-panel mt-6">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">Latest Simulation History</h2>
          <p class="panel-sub">Saved Monte Carlo sweeps from Signal Simulator</p>
        </div>
        <div style="display:flex; gap:8px;">
          <button class="btn btn-sm" id="dash-export-reports">📄 Export Reports</button>
          <button class="btn btn-sm btn-danger" id="dash-clear-history" ${history.length === 0 ? 'disabled' : ''}>🗑 Clear History</button>
        </div>
      </div>
      ${
        history.length === 0
          ? `<div class="empty-state">No saved simulations yet. Go to <strong>Signal Simulator</strong>, run a Monte Carlo sweep, and click <strong>Save Results</strong> to store it here.</div>`
          : `<div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Technique</th>
                    <th>Combining</th>
                    <th>Channel</th>
                    <th>Modulation</th>
                    <th>Branches</th>
                    <th>BER @ Max SNR</th>
                    <th>Outage Prob</th>
                  </tr>
                </thead>
                <tbody>
                  ${history
                    .slice(0, 8)
                    .map((run) => {
                      const lastPt = run.points[run.points.length - 1];
                      return `
                        <tr>
                          <td>${new Date(run.timestamp).toLocaleString()}</td>
                          <td><strong>${run.config.technique}</strong></td>
                          <td>${lastPt?.combining || run.config.combining}</td>
                          <td>${run.config.channelModel}</td>
                          <td>${run.config.modulation}</td>
                          <td class="mono">${lastPt?.branches ?? run.config.antennas}</td>
                          <td class="mono">${formatBer(lastPt)} <small>(${lastPt?.snrDb} dB)</small></td>
                          <td class="mono">${lastPt ? (lastPt.outageProbability * 100).toFixed(2) + '%' : '—'}</td>
                        </tr>
                      `;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>`
      }
    </div>
  `;

  // Wire buttons
  document.getElementById('dash-go-sim')?.addEventListener('click', () => navigateTo('simulator'));
  document.getElementById('dash-go-compare')?.addEventListener('click', () => navigateTo('comparison'));
  document.getElementById('dash-open-analytics')?.addEventListener('click', () => navigateTo('analytics'));
  document.getElementById('dash-export-reports')?.addEventListener('click', () => navigateTo('reports'));

  root.querySelectorAll('.quick-nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.nav));
  });

  root.querySelectorAll('.open-tech-btn').forEach((btn) => {
    btn.addEventListener('click', () => navigateTo('techniques', { tab: btn.dataset.tech }));
  });

  root.querySelectorAll('.fav-toggle-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      toggleFavorite(btn.dataset.tech);
      showToast(`Updated favorites for ${btn.dataset.tech} diversity`);
      renderDashboard(appState);
    });
  });

  document.getElementById('dash-clear-history')?.addEventListener('click', () => {
    askConfirm(
      'Clear Simulation History',
      'Are you sure you want to delete all saved simulation runs from LocalStorage?',
      () => {
        clearSimulationHistory();
        showToast('Simulation history cleared');
        renderDashboard(appState);
      }
    );
  });

  renderDashboardChart(history);
  startMultipathAnimation();
  drawFadingEnvelope(Date.now());

  document.getElementById('dash-regen-fading')?.addEventListener('click', () => {
    drawFadingEnvelope(Date.now());
  });
}

function askConfirm(title, message, onConfirm) {
  const modal = document.getElementById('confirm-modal');
  const titleEl = document.getElementById('confirm-modal-title');
  const msgEl = document.getElementById('confirm-modal-msg');
  const okBtn = document.getElementById('confirm-ok-btn');
  const cancelBtn = document.getElementById('confirm-cancel-btn');
  if (!modal || !okBtn || !cancelBtn) return;

  titleEl.textContent = title;
  msgEl.textContent = message;
  modal.classList.add('open');

  const cleanup = () => {
    modal.classList.remove('open');
    okBtn.replaceWith(okBtn.cloneNode(true));
    cancelBtn.replaceWith(cancelBtn.cloneNode(true));
  };

  document.getElementById('confirm-ok-btn').addEventListener('click', () => {
    cleanup();
    onConfirm();
  });
  document.getElementById('confirm-cancel-btn').addEventListener('click', cleanup);
}

function renderDashboardChart(history) {
  const canvas = document.getElementById('dash-perf-chart');
  if (!canvas || typeof Chart === 'undefined') return;
  if (dashboardChart) {
    dashboardChart.destroy();
    dashboardChart = null;
  }

  let seriesList;
  const subEl = document.getElementById('dash-chart-subtitle');

  if (history.length >= 2) {
    const palette = ['#38bdf8', '#34d399', '#fbbf24', '#fb7185', '#a78bfa'];
    seriesList = history.slice(0, 4).map((run, idx) => ({
      label: `${run.config.technique} (${run.config.modulation}, ${run.config.channelModel})`,
      color: palette[idx % palette.length],
      points: run.points
    }));
    if (subEl) subEl.textContent = 'Showing your latest saved simulation runs';
  } else {
    seriesList = getBaselineSweeps();
  }

  const labels = seriesList[0].points.map((p) => `${p.snrDb} dB`);
  const datasets = seriesList.map((s) => ({
    label: s.label,
    data: s.points.map((p) => (p.zeroBitErrors ? p.berUpperBound95 : Math.max(p.ber, 1e-6))),
    borderColor: s.color,
    backgroundColor: s.color,
    borderWidth: 2.2,
    tension: 0.25,
    pointRadius: 3
  }));

  dashboardChart = new Chart(canvas, {
    type: 'line',
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          type: 'logarithmic',
          min: 1e-5,
          max: 1,
          title: { display: true, text: 'BER (log scale)', color: '#94a3b8' },
          ticks: { color: '#94a3b8' },
          grid: { color: 'rgba(148,163,184,0.14)' }
        },
        x: {
          title: { display: true, text: 'Eb/N0 (dB)', color: '#94a3b8' },
          ticks: { color: '#94a3b8' },
          grid: { color: 'rgba(148,163,184,0.1)' }
        }
      },
      plugins: {
        legend: { labels: { color: '#cbd5e1', boxWidth: 12, font: { size: 11 } } }
      }
    }
  });
}

function startMultipathAnimation() {
  if (multipathAnimId) cancelAnimationFrame(multipathAnimId);
  const canvas = document.getElementById('dash-multipath-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let phase = 0;

  function frame() {
    if (!document.getElementById('dash-multipath-canvas')) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Building obstacle
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.fillRect(235, 22, 74, 44);
    ctx.strokeRect(235, 22, 74, 44);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px sans-serif';
    ctx.fillText('Reflector', 249, 48);

    // Scatterer
    ctx.beginPath();
    ctx.arc(280, 178, 18, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('Scatterer', 256, 208);

    // Tx & Rx Towers
    const txX = 56, txY = 120;
    const rxX = 500, rxY = 120;

    // Paths
    const drawRay = (pts, color, dash, label) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
      ctx.restore();

      // Moving pulse along ray
      const t = (phase % 100) / 100;
      const segs = pts.length - 1;
      const segIdx = Math.min(segs - 1, Math.floor(t * segs));
      const localT = t * segs - segIdx;
      const px = pts[segIdx][0] + (pts[segIdx + 1][0] - pts[segIdx][0]) * localT;
      const py = pts[segIdx][1] + (pts[segIdx + 1][1] - pts[segIdx][1]) * localT;
      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();

      ctx.fillStyle = color;
      ctx.font = '11px sans-serif';
      ctx.fillText(label, pts[1] ? pts[1][0] - 20 : 250, pts[1] ? pts[1][1] - 8 : 110);
    };

    drawRay([[txX, txY - 12], [rxX, rxY - 12]], '#34d399', [], 'Direct (LoS)');
    drawRay([[txX, txY - 12], [272, 66], [rxX, rxY - 12]], '#38bdf8', [6, 4], 'Reflected');
    drawRay([[txX, txY - 12], [280, 160], [rxX, rxY - 12]], '#fbbf24', [3, 4], 'Scattered');

    // Towers
    [ [txX, 'Tx'], [rxX, 'Rx'] ].forEach(([x, lbl]) => {
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, 160);
      ctx.lineTo(x, 108);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, 106, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#22d3ee';
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(lbl, x - 8, 178);
    });

    phase += 0.9;
    multipathAnimId = requestAnimationFrame(frame);
  }
  frame();
}

function drawFadingEnvelope(seed) {
  const canvas = document.getElementById('dash-fading-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Generate temporally smoothed Rayleigh realizations from real Gaussian draws
  const rng = createRng(seed);
  const randn = createGaussianGenerator(rng);
  const N = 160;
  const branches = 4;
  const rawDb = [];
  const mrcDb = [];

  let state = Array.from({ length: branches }, () => ({ re: randn() * 0.707, im: randn() * 0.707 }));
  const alpha = 0.92;
  const beta = Math.sqrt(1 - alpha * alpha);

  for (let i = 0; i < N; i++) {
    let mrcPow = 0;
    for (let b = 0; b < branches; b++) {
      state[b].re = alpha * state[b].re + beta * randn() * 0.707;
      state[b].im = alpha * state[b].im + beta * randn() * 0.707;
      const p = state[b].re * state[b].re + state[b].im * state[b].im;
      if (b === 0) rawDb.push(Math.max(-25, Math.min(12, linearToDb(p))));
      mrcPow += p;
    }
    mrcDb.push(Math.max(-25, Math.min(12, linearToDb(mrcPow / branches))));
  }

  const mapY = (db) => h - 22 - ((db + 25) / 37) * (h - 44);

  // Grid + threshold line at -10 dB
  ctx.strokeStyle = 'rgba(148,163,184,0.2)';
  ctx.lineWidth = 1;
  [-20, -10, 0, 10].forEach((db) => {
    const y = mapY(db);
    ctx.beginPath();
    ctx.moveTo(40, y);
    ctx.lineTo(w - 14, y);
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px monospace';
    ctx.fillText(`${db}dB`, 4, y + 3);
  });

  const drawTrace = (arr, color, width) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    arr.forEach((db, i) => {
      const x = 42 + (i / (N - 1)) * (w - 58);
      const y = mapY(db);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  };

  drawTrace(rawDb, '#fb7185', 1.8);
  drawTrace(mrcDb, '#34d399', 2.4);

  ctx.fillStyle = '#fb7185';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('— Single Branch (Deep Fades)', 50, 18);
  ctx.fillStyle = '#34d399';
  ctx.fillText('— 4-Branch MRC Normalized Envelope', 250, 18);
}
