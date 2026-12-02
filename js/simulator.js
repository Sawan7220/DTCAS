/**
 * simulator.js
 * Advanced Signal Simulator UI, Web Worker controller, Visual Signal Transmission
 * Simulator (Transmitter -> Encoder -> Diversity -> Channel -> Receiver -> Decoder -> Output),
 * and live BER/Constellation visualization.
 */

import { getConstellationPoints } from './modulation.js';
import { navigateTo, showToast } from './navigation.js';
import { addSimulationRun, getPreferences } from './storage.js';

let worker = null;
let currentJobId = 0;
let berChart = null;
let constChart = null;
let visualAnimId = null;

function createWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('./simulation-worker.js', import.meta.url), { type: 'module' });
  return worker;
}

export function renderSimulator(appState) {
  const root = document.getElementById('section-simulator');
  if (!root) return;

  const prefs = getPreferences();

  root.innerHTML = `
    <div class="section-header">
      <div>
        <h1 class="section-title">Advanced Signal Simulator &amp; Visual Link</h1>
        <p class="section-desc">Monte Carlo complex-baseband simulation engine executed in a background Web Worker.</p>
      </div>
      <div style="display:flex; gap:8px; align-items:center;">
        <span id="sim-status-badge" class="badge">Status: ${appState.simStatus || 'Idle'}</span>
      </div>
    </div>

    <!-- Visual Signal Transmission Simulator (Section 10) -->
    <div class="glass-panel mb-4">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">Visual Signal Transmission Simulator</h2>
          <p class="panel-sub">Real-time animated link matching your selected diversity technique, channel model, and combining scheme</p>
        </div>
        <span class="badge" id="vis-mode-pill">Space · MRC</span>
      </div>
      <div class="pipeline-flow" id="vis-pipeline-nodes">
        <div class="pipeline-node" data-stage="0">TRANSMITTER<small id="vis-mod-sub">QPSK</small></div>
        <div class="pipeline-node" data-stage="1">ENCODER<small id="vis-enc-sub">Symbol Map</small></div>
        <div class="pipeline-node" data-stage="2">DIVERSITY<small id="vis-div-sub">Space (2 Rx)</small></div>
        <div class="pipeline-node" data-stage="3">CHANNEL<small id="vis-chan-sub">Rayleigh</small></div>
        <div class="pipeline-node" data-stage="4">RECEIVER<small id="vis-comb-sub">MRC Combiner</small></div>
        <div class="pipeline-node" data-stage="5">DECODER<small>Hard Demap</small></div>
        <div class="pipeline-node" data-stage="6">OUTPUT<small id="vis-ber-sub">Measured BER</small></div>
      </div>
      <canvas id="sim-visual-canvas" class="canvas-stage" width="1060" height="210"></canvas>
      <div id="vis-bit-recovery-strip" class="formula-box mt-4" style="font-size:0.8rem;">
        Run a simulation to inspect actual transmitted vs. recovered bit streams and channel fading statistics.
      </div>
    </div>

    <div class="sim-layout">
      <!-- Left: Parameter Controls -->
      <div class="glass-panel">
        <div class="panel-header">
          <h2 class="panel-title">Simulation Parameters</h2>
          <button id="sim-reset-btn" class="btn btn-sm">Reset</button>
        </div>

        <form id="sim-form" class="form-grid" style="grid-template-columns:1fr;">
          <div class="grid-2" style="gap:10px;">
            <div class="form-field">
              <label class="form-label" for="sim-snr-start">SNR Start (dB)</label>
              <input id="sim-snr-start" class="form-control" type="number" min="0" max="28" step="1" value="0" />
            </div>
            <div class="form-field">
              <label class="form-label" for="sim-snr-end">SNR End (dB)</label>
              <input id="sim-snr-end" class="form-control" type="number" min="2" max="30" step="1" value="20" />
            </div>
          </div>

          <div class="grid-2" style="gap:10px;">
            <div class="form-field">
              <label class="form-label" for="sim-snr-step">SNR Step (dB)</label>
              <select id="sim-snr-step" class="form-control">
                <option value="1">1 dB (Fine)</option>
                <option value="2" selected>2 dB (Standard)</option>
                <option value="4">4 dB (Fast)</option>
              </select>
            </div>
            <div class="form-field">
              <label class="form-label" for="sim-mod">Modulation</label>
              <select id="sim-mod" class="form-control">
                <option value="BPSK">BPSK (1 b/sym)</option>
                <option value="QPSK" selected>QPSK (2 b/sym)</option>
                <option value="16-QAM">16-QAM (4 b/sym)</option>
              </select>
            </div>
          </div>

          <div class="form-field">
            <label class="form-label" for="sim-channel">Channel Model</label>
            <select id="sim-channel" class="form-control">
              <option value="AWGN">AWGN (Additive White Gaussian Noise)</option>
              <option value="Rayleigh" selected>Rayleigh Fading (NLoS Multipath)</option>
              <option value="Rician">Rician Fading (LoS + Diffuse)</option>
            </select>
          </div>

          <div class="form-field" id="sim-k-group" style="display:none;">
            <label class="form-label" for="sim-rician-k">Rician K-Factor (Linear, 0 = Rayleigh)</label>
            <input id="sim-rician-k" class="form-control" type="number" min="0" max="50" step="0.5" value="3" />
          </div>

          <div class="form-field">
            <label class="form-label" for="sim-technique">Diversity Technique</label>
            <select id="sim-technique" class="form-control">
              <option value="None">No Diversity (SISO Baseline)</option>
              <option value="Time">Time Diversity (Interleaved Blocks)</option>
              <option value="Frequency">Frequency Diversity (Sub-bands)</option>
              <option value="Space" selected>Space Diversity (Multi-Antenna Rx)</option>
              <option value="Polarization">Polarization Diversity (V/H Orthogonal)</option>
              <option value="MIMO">MIMO Diversity (Alamouti STBC)</option>
            </select>
          </div>

          <div class="grid-2" style="gap:10px;">
            <div class="form-field">
              <label class="form-label" for="sim-antennas">Antennas / Branches</label>
              <select id="sim-antennas" class="form-control">
                <option value="1">1</option>
                <option value="2" selected>2</option>
                <option value="4">4</option>
              </select>
            </div>
            <div class="form-field">
              <label class="form-label" for="sim-combining">Combining</label>
              <select id="sim-combining" class="form-control">
                <option value="SC">Selection (SC)</option>
                <option value="EGC">Equal Gain (EGC)</option>
                <option value="MRC" selected>Max Ratio (MRC)</option>
              </select>
            </div>
          </div>

          <div class="form-field" id="sim-xpd-group" style="display:none;">
            <label class="form-label" for="sim-xpd">Cross-Polarization Discrimination XPD (dB)</label>
            <input id="sim-xpd" class="form-control" type="number" min="0" max="15" step="0.5" value="3" />
          </div>

          <div class="grid-2" style="gap:10px;">
            <div class="form-field">
              <label class="form-label" for="sim-bits">Simulation Bits / SNR</label>
              <input id="sim-bits" class="form-control" type="number" min="1000" max="200000" step="1000" value="${prefs.defaultBits}" />
            </div>
            <div class="form-field">
              <label class="form-label" for="sim-corr">Branch Correlation ρ</label>
              <input id="sim-corr" class="form-control" type="number" min="0" max="0.95" step="0.05" value="0" />
            </div>
          </div>

          <div id="sim-error-msg" style="display:none; color:var(--accent-rose); font-size:0.82rem; padding:8px; border-radius:8px; background:rgba(251,113,133,0.12);"></div>

          <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:4px;">
            <button type="submit" id="sim-run-btn" class="btn btn-primary" style="flex:1;">▶ Run Simulation</button>
            <button type="button" id="sim-stop-btn" class="btn btn-danger" disabled>■ Stop</button>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:8px;">
            <button type="button" id="sim-save-btn" class="btn" style="flex:1;" disabled>💾 Save Results</button>
            <button type="button" id="sim-compare-btn" class="btn" style="flex:1;">⚖️ Compare Results</button>
          </div>
        </form>

        <div class="mt-4">
          <div style="display:flex; justify-content:space-between; font-size:0.78rem; color:var(--text-secondary); margin-bottom:5px;">
            <span id="sim-progress-label">Ready</span>
            <span id="sim-progress-pct">0%</span>
          </div>
          <div class="progress-track">
            <div id="sim-progress-fill" class="progress-fill"></div>
          </div>
        </div>
      </div>

      <!-- Right: Live Numerical Output & Charts -->
      <div style="display:flex; flex-direction:column; gap:18px;">
        <div class="glass-panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Measured Simulation Output</h2>
              <p class="panel-sub" id="sim-summary-sub">Configure parameters and click Run Simulation</p>
            </div>
          </div>
          <div id="sim-metrics-grid" class="metric-chip-row">
            <div class="metric-chip"><div class="metric-chip-label">Measured BER (@ Max SNR)</div><div class="metric-chip-val">—</div></div>
            <div class="metric-chip"><div class="metric-chip-label">Measured SER (@ Max SNR)</div><div class="metric-chip-val">—</div></div>
            <div class="metric-chip"><div class="metric-chip-label">Outage Prob (γ &lt; ${prefs.outageThresholdDb} dB)</div><div class="metric-chip-val">—</div></div>
            <div class="metric-chip"><div class="metric-chip-label">Effective Diversity Gain</div><div class="metric-chip-val">—</div></div>
          </div>
          <div id="sim-uncertainty-note" style="margin-top:10px; font-size:0.8rem; color:var(--text-secondary);"></div>
        </div>

        <div class="grid-2">
          <div class="glass-panel">
            <div class="panel-header">
              <h3 class="panel-title">BER vs. Eb/N0 (Simulated + Theory)</h3>
            </div>
            <div class="chart-box-sm"><canvas id="sim-ber-chart"></canvas></div>
          </div>
          <div class="glass-panel">
            <div class="panel-header">
              <h3 class="panel-title">Equalized Rx Constellation (Max SNR)</h3>
            </div>
            <div class="chart-box-sm"><canvas id="sim-const-chart"></canvas></div>
          </div>
        </div>

        <div class="glass-panel">
          <div class="panel-header">
            <h3 class="panel-title">SNR-by-SNR Numerical Results Table</h3>
          </div>
          <div id="sim-results-table-wrap" class="empty-state">
            Run a simulation to view per-SNR BER, 95% confidence bounds, SER, and outage probability.
          </div>
        </div>
      </div>
    </div>
  `;

  wireSimulatorEvents(appState);
  updateConditionalFields();
  startVisualPipelineAnimation();

  if (appState.latestSweep) {
    renderSimulationOutput(appState.latestSweep);
  }
}

function updateConditionalFields() {
  const chan = document.getElementById('sim-channel')?.value;
  const tech = document.getElementById('sim-technique')?.value;
  const antSel = document.getElementById('sim-antennas');
  const combSel = document.getElementById('sim-combining');
  const kGroup = document.getElementById('sim-k-group');
  const xpdGroup = document.getElementById('sim-xpd-group');

  if (kGroup) kGroup.style.display = chan === 'Rician' ? 'flex' : 'none';
  if (xpdGroup) xpdGroup.style.display = tech === 'Polarization' ? 'flex' : 'none';

  if (tech === 'None' && antSel && combSel) {
    antSel.value = '1';
    antSel.disabled = true;
    combSel.disabled = true;
  } else if (tech === 'Polarization' && antSel && combSel) {
    antSel.value = '2';
    antSel.disabled = true;
    combSel.disabled = false;
  } else if (tech === 'MIMO' && antSel && combSel) {
    if (antSel.value === '1') antSel.value = '2';
    antSel.disabled = false;
    combSel.disabled = true;
  } else if ((tech === 'Time' || tech === 'Frequency') && antSel && combSel) {
    if (antSel.value === '1') antSel.value = '2';
    antSel.disabled = false;
    combSel.disabled = false;
  } else if (antSel && combSel) {
    antSel.disabled = false;
    combSel.disabled = Number(antSel.value) === 1;
  }

  // Sync visual pipeline labels
  const mod = document.getElementById('sim-mod')?.value || 'QPSK';
  const ant = antSel?.value || '2';
  const comb = combSel?.value || 'MRC';
  const combLabel = tech === 'MIMO' ? 'Alamouti 2×' + (Number(ant) >= 4 ? '2' : '1') : tech === 'None' ? 'None' : comb;

  document.getElementById('vis-mode-pill').textContent = `${tech} · ${combLabel}`;
  document.getElementById('vis-mod-sub').textContent = mod;
  document.getElementById('vis-enc-sub').textContent = tech === 'MIMO' ? 'STBC Matrix' : tech === 'Time' ? `${ant}× Repeat` : 'Gray Map';
  document.getElementById('vis-div-sub').textContent = `${tech} (${ant})`;
  document.getElementById('vis-chan-sub').textContent = chan;
  document.getElementById('vis-comb-sub').textContent = combLabel;
}

function readFormConfig() {
  const prefs = getPreferences();
  const snrStart = Number(document.getElementById('sim-snr-start').value);
  const snrEnd = Number(document.getElementById('sim-snr-end').value);
  const snrStep = Number(document.getElementById('sim-snr-step').value);
  const modulation = document.getElementById('sim-mod').value;
  const channelModel = document.getElementById('sim-channel').value;
  const ricianK = Number(document.getElementById('sim-rician-k').value);
  const technique = document.getElementById('sim-technique').value;
  const antennas = Number(document.getElementById('sim-antennas').value);
  const combining = document.getElementById('sim-combining').value;
  const numBits = Number(document.getElementById('sim-bits').value);
  const correlation = Number(document.getElementById('sim-corr').value);
  const xpdDb = Number(document.getElementById('sim-xpd').value);

  const errEl = document.getElementById('sim-error-msg');
  const fail = (msg) => {
    if (errEl) {
      errEl.textContent = msg;
      errEl.style.display = 'block';
    }
    return null;
  };
  if (errEl) errEl.style.display = 'none';

  if (Number.isNaN(snrStart) || Number.isNaN(snrEnd) || snrStart < 0 || snrEnd > 30 || snrStart > snrEnd) {
    return fail('SNR range must satisfy 0 ≤ Start ≤ End ≤ 30 dB.');
  }
  if (Number.isNaN(numBits) || numBits < 1000 || numBits > 200000) {
    return fail('Simulation bits must be between 1,000 and 200,000.');
  }
  if (Number.isNaN(correlation) || correlation < 0 || correlation > 0.95) {
    return fail('Branch correlation ρ must be between 0 and 0.95.');
  }

  return {
    snrStart,
    snrEnd,
    snrStep,
    modulation,
    channelModel,
    ricianK: Math.max(0, ricianK || 0),
    technique,
    antennas,
    combining,
    numBits,
    correlation,
    xpdDb: Math.max(0, xpdDb || 0),
    outageThresholdDb: prefs.outageThresholdDb,
    seed: prefs.deterministicSeed ? prefs.seedValue : Date.now()
  };
}

function wireSimulatorEvents(appState) {
  ['sim-channel', 'sim-technique', 'sim-antennas', 'sim-combining', 'sim-mod'].forEach((id) => {
    document.getElementById(id)?.addEventListener('change', updateConditionalFields);
  });

  document.getElementById('sim-reset-btn')?.addEventListener('click', () => {
    const prefs = getPreferences();
    document.getElementById('sim-snr-start').value = 0;
    document.getElementById('sim-snr-end').value = 20;
    document.getElementById('sim-snr-step').value = '2';
    document.getElementById('sim-mod').value = 'QPSK';
    document.getElementById('sim-channel').value = 'Rayleigh';
    document.getElementById('sim-rician-k').value = 3;
    document.getElementById('sim-technique').value = 'Space';
    document.getElementById('sim-antennas').value = '2';
    document.getElementById('sim-combining').value = 'MRC';
    document.getElementById('sim-bits').value = prefs.defaultBits;
    document.getElementById('sim-corr').value = 0;
    document.getElementById('sim-xpd').value = 3;
    updateConditionalFields();
    showToast('Simulator parameters reset to defaults');
  });

  document.getElementById('sim-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const cfg = readFormConfig();
    if (!cfg) return;

    const w = createWorker();
    const jobId = ++currentJobId;
    appState.simStatus = 'Running...';
    setRunningState(true, 'Running Monte Carlo trials...');

    w.onmessage = (event) => {
      const msg = event.data;
      if (msg.jobId !== jobId) return;

      if (msg.type === 'progress') {
        const pct = msg.progress.percent;
        document.getElementById('sim-progress-fill').style.width = `${pct}%`;
        document.getElementById('sim-progress-pct').textContent = `${pct}%`;
        document.getElementById('sim-progress-label').textContent = `Simulated ${msg.progress.latestPoint.snrDb} dB`;
      } else if (msg.type === 'complete') {
        if (msg.result.cancelled) {
          appState.simStatus = 'Stopped by user';
          setRunningState(false, 'Stopped');
          showToast('Simulation stopped');
          return;
        }
        appState.latestSweep = msg.result;
        appState.simStatus = 'Completed';
        setRunningState(false, 'Completed');
        document.getElementById('sim-save-btn').disabled = false;
        renderSimulationOutput(msg.result);
        showToast('Monte Carlo simulation complete!');
        if (appState.onSimulationComplete) appState.onSimulationComplete(msg.result);
      } else if (msg.type === 'error') {
        appState.simStatus = 'Error';
        setRunningState(false, 'Error');
        showToast(`Simulation error: ${msg.error}`);
      }
    };

    w.postMessage({ type: 'runSweep', jobId, payload: cfg });
  });

  document.getElementById('sim-stop-btn')?.addEventListener('click', () => {
    if (worker) worker.postMessage({ type: 'cancel' });
  });

  document.getElementById('sim-save-btn')?.addEventListener('click', () => {
    if (!appState.latestSweep) return;
    addSimulationRun(appState.latestSweep);
    showToast('Simulation run saved to LocalStorage history');
    if (appState.onHistorySaved) appState.onHistorySaved();
  });

  document.getElementById('sim-compare-btn')?.addEventListener('click', () => {
    navigateTo('comparison');
  });
}

function setRunningState(isRunning, statusText) {
  const runBtn = document.getElementById('sim-run-btn');
  const stopBtn = document.getElementById('sim-stop-btn');
  const badge = document.getElementById('sim-status-badge');
  const kpiStatus = document.getElementById('kpi-sim-status');
  if (runBtn) runBtn.disabled = isRunning;
  if (stopBtn) stopBtn.disabled = !isRunning;
  if (badge) badge.textContent = `Status: ${statusText}`;
  if (kpiStatus) kpiStatus.textContent = statusText;
  if (isRunning) {
    document.getElementById('sim-progress-fill').style.width = '4%';
    document.getElementById('sim-progress-pct').textContent = '4%';
    document.getElementById('sim-progress-label').textContent = statusText;
  }
}

function renderSimulationOutput(sweep) {
  const pts = sweep.points;
  if (!pts || pts.length === 0) return;
  const last = pts[pts.length - 1];

  const berStr = last.zeroBitErrors ? `< ${last.berUpperBound95.toExponential(2)}*` : last.ber.toExponential(3);
  const serStr = last.zeroSymbolErrors ? `< ${last.serUpperBound95.toExponential(2)}*` : last.ser.toExponential(3);

  document.getElementById('sim-summary-sub').textContent = last.summary;
  document.getElementById('vis-ber-sub').textContent = `BER ${berStr}`;

  document.getElementById('sim-metrics-grid').innerHTML = `
    <div class="metric-chip"><div class="metric-chip-label">BER @ ${last.snrDb} dB</div><div class="metric-chip-val">${berStr}</div></div>
    <div class="metric-chip"><div class="metric-chip-label">SER @ ${last.snrDb} dB</div><div class="metric-chip-val">${serStr}</div></div>
    <div class="metric-chip"><div class="metric-chip-label">Outage Prob (γ &lt; ${last.outageThresholdDb} dB)</div><div class="metric-chip-val">${(last.outageProbability * 100).toFixed(2)}%</div></div>
    <div class="metric-chip"><div class="metric-chip-label">Effective Channel Gain</div><div class="metric-chip-val">${last.diversityGainDb >= 0 ? '+' : ''}${last.diversityGainDb.toFixed(2)} dB</div></div>
  `;

  const noteEl = document.getElementById('sim-uncertainty-note');
  if (last.zeroBitErrors) {
    noteEl.innerHTML = `<span class="badge badge-warning">Zero-Error Upper Bound Notice</span> 0 bit errors observed out of ${last.totalBits.toLocaleString()} bits at ${last.snrDb} dB. True BER is NOT claimed to be zero; Rule-of-Three 95% upper confidence bound is &lt; ${last.berUpperBound95.toExponential(2)}. Increase simulation bits for lower BER resolution.`;
  } else {
    noteEl.innerHTML = `<span class="badge badge-success">95% Wilson CI @ ${last.snrDb} dB</span> [${last.berCiLow.toExponential(2)}, ${last.berCiHigh.toExponential(2)}] &nbsp;|&nbsp; Net Rate Factor: ${(last.rateFactor * 100).toFixed(0)}%`;
  }

  document.getElementById('vis-bit-recovery-strip').innerHTML = `
    <strong>Link Telemetry @ ${last.snrDb} dB:</strong> Transmitted ${last.totalBits.toLocaleString()} bits (${last.totalSymbols.toLocaleString()} ${last.modulation} symbols) · Observed Bit Errors: <strong>${last.bitErrors}</strong> · Effective Avg SNR: <strong>${last.effectiveSnrDb.toFixed(2)} dB</strong> · Rate Factor: <strong>${last.rateFactor}</strong>
  `;

  // Results Table
  document.getElementById('sim-results-table-wrap').innerHTML = `
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>Eb/N0 (dB)</th>
            <th>Bit Errors / Bits</th>
            <th>Measured BER</th>
            <th>95% CI / Upper Bound</th>
            <th>Measured SER</th>
            <th>Outage Prob</th>
            <th>Theoretical BER</th>
          </tr>
        </thead>
        <tbody>
          ${pts
            .map(
              (p) => `
              <tr>
                <td class="mono">${p.snrDb}</td>
                <td class="mono">${p.bitErrors} / ${p.totalBits.toLocaleString()}</td>
                <td class="mono">${p.zeroBitErrors ? '0 obs (< ' + p.berUpperBound95.toExponential(2) + ')' : p.ber.toExponential(3)}</td>
                <td class="mono">${p.zeroBitErrors ? '< ' + p.berUpperBound95.toExponential(2) : `[${p.berCiLow.toExponential(1)}, ${p.berCiHigh.toExponential(1)}]`}</td>
                <td class="mono">${p.zeroSymbolErrors ? '< ' + p.serUpperBound95.toExponential(2) : p.ser.toExponential(3)}</td>
                <td class="mono">${(p.outageProbability * 100).toFixed(2)}%</td>
                <td class="mono">${p.theoreticalBer !== null ? p.theoreticalBer.toExponential(3) : 'N/A (Monte Carlo)'}</td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;

  renderSimCharts(pts);
}

function renderSimCharts(pts) {
  if (typeof Chart === 'undefined') return;
  const berCanvas = document.getElementById('sim-ber-chart');
  const constCanvas = document.getElementById('sim-const-chart');

  if (berChart) { berChart.destroy(); berChart = null; }
  if (constChart) { constChart.destroy(); constChart = null; }

  const datasets = [
    {
      label: 'Simulated BER',
      data: pts.map((p) => (p.zeroBitErrors ? p.berUpperBound95 : Math.max(p.ber, 1e-6))),
      borderColor: '#22d3ee',
      backgroundColor: '#22d3ee',
      borderWidth: 2.5,
      tension: 0.2
    }
  ];

  if (pts.some((p) => p.theoreticalBer !== null)) {
    datasets.push({
      label: 'Theoretical Reference',
      data: pts.map((p) => (p.theoreticalBer !== null ? Math.max(p.theoreticalBer, 1e-6) : null)),
      borderColor: '#fbbf24',
      borderDash: [5, 4],
      borderWidth: 2,
      pointRadius: 2,
      tension: 0.2
    });
  }

  berChart = new Chart(berCanvas, {
    type: 'line',
    data: { labels: pts.map((p) => `${p.snrDb} dB`), datasets },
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

  const last = pts[pts.length - 1];
  const idealPts = getConstellationPoints(last.modulation).map((p) => ({ x: p.re, y: p.im }));
  const rxPts = (last.sampleConstellation || []).map((p) => ({ x: p.re, y: p.im }));

  constChart = new Chart(constCanvas, {
    type: 'scatter',
    data: {
      datasets: [
        {
          label: 'Equalized Rx Symbols',
          data: rxPts,
          backgroundColor: 'rgba(56, 189, 248, 0.58)',
          pointRadius: 3
        },
        {
          label: 'Ideal Constellation',
          data: idealPts,
          backgroundColor: '#fb7185',
          pointRadius: 6,
          pointStyle: 'crossRot',
          borderColor: '#fb7185',
          borderWidth: 2
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { min: -1.6, max: 1.6, ticks: { color: '#94a3b8' }, grid: { color: 'rgba(148,163,184,0.12)' } },
        y: { min: -1.6, max: 1.6, ticks: { color: '#94a3b8' }, grid: { color: 'rgba(148,163,184,0.12)' } }
      },
      plugins: { legend: { labels: { color: '#cbd5e1', font: { size: 11 } } } }
    }
  });
}

function startVisualPipelineAnimation() {
  if (visualAnimId) cancelAnimationFrame(visualAnimId);
  const canvas = document.getElementById('sim-visual-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let frameCount = 0;

  function tick() {
    if (!document.getElementById('sim-visual-canvas')) return;
    const tech = document.getElementById('sim-technique')?.value || 'Space';
    const chan = document.getElementById('sim-channel')?.value || 'Rayleigh';
    const ant = Number(document.getElementById('sim-antennas')?.value || 2);
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Highlight active pipeline stage cyclically
    const activeStage = Math.floor(frameCount / 28) % 7;
    document.querySelectorAll('#vis-pipeline-nodes .pipeline-node').forEach((n) => {
      n.classList.toggle('active-stage', Number(n.dataset.stage) === activeStage);
    });

    // Left: Tx Waveform + Antennas
    const txCount = tech === 'MIMO' ? 2 : 1;
    const rxCount = tech === 'None' ? 1 : tech === 'Polarization' ? 2 : ant;

    for (let i = 0; i < txCount; i++) {
      const y = txCount === 1 ? 105 : 65 + i * 80;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(70, y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(`Tx${i + 1}`, 28, y + 4);
    }

    // Channel Branches (time slots / frequency bands / spatial paths / polarization / Alamouti)
    const branchCount = tech === 'MIMO' ? 2 * (ant >= 4 ? 2 : 1) : rxCount;
    for (let b = 0; b < branchCount; b++) {
      const yStart = txCount === 1 ? 105 : 65 + (b % 2) * 80;
      const yEnd = rxCount === 1 ? 105 : 38 + ((b % rxCount) / Math.max(1, rxCount - 1)) * 134;
      const fade = chan === 'AWGN' ? 1 : 0.45 + 0.5 * Math.sin(frameCount * 0.05 + b * 1.9);
      const color = tech === 'Polarization' && b === 1 ? '#fbbf24' : b % 2 === 0 ? '#38bdf8' : '#34d399';

      ctx.strokeStyle = color;
      ctx.globalAlpha = Math.max(0.25, fade);
      ctx.lineWidth = 1.6 + fade * 1.4;
      ctx.beginPath();
      for (let s = 0; s <= 50; s++) {
        const u = s / 50;
        const px = 80 + u * 640;
        const noise = chan === 'AWGN' ? Math.sin(s * 3 + frameCount) * 2 : Math.sin(s * 2.4 - frameCount * 0.14 + b) * (8 * fade);
        const py = yStart + (yEnd - yStart) * u + noise;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Right: Rx Antennas -> Combiner -> Clean Output Wave
    for (let r = 0; r < rxCount; r++) {
      const y = rxCount === 1 ? 105 : 38 + (r / Math.max(1, rxCount - 1)) * 134;
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(730, y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px monospace';
      ctx.fillText(tech === 'Polarization' ? (r === 0 ? 'Rx-V' : 'Rx-H') : `Rx${r + 1}`, 742, y + 3);
    }

    // Combiner block & clean output waveform
    ctx.strokeStyle = '#22d3ee';
    ctx.fillStyle = 'rgba(15, 27, 56, 0.9)';
    ctx.beginPath();
    ctx.roundRect(790, 72, 92, 66, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('Combiner', 809, 102);
    ctx.fillStyle = '#34d399';
    ctx.font = '10px sans-serif';
    ctx.fillText(tech === 'None' ? 'Pass-thru' : 'Gain ↑', 816, 120);

    // Recovered clean pulse train
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let x = 0; x <= 140; x += 2) {
      const bit = Math.floor((x + frameCount * 2) / 28) % 2;
      const py = bit === 0 ? 82 : 128;
      if (x === 0) ctx.moveTo(900 + x, py);
      else ctx.lineTo(900 + x, py);
    }
    ctx.stroke();

    frameCount++;
    visualAnimId = requestAnimationFrame(tick);
  }
  tick();
}
