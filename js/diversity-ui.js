/**
 * diversity-ui.js
 * Dedicated interactive educational & simulation module for all 5 diversity techniques:
 * Time, Frequency, Space, Polarization, and MIMO (2x1 Alamouti STBC).
 */

import { cAbs2, cAdd, cMul, createGaussianGenerator, createRng, linearToDb } from './math-utils.js';
import { processAlamoutiPair } from './mimo.js';
import { demodulateSymbols, modulateBits } from './modulation.js';
import { simulatePoint, simulateSweep } from './simulation-engine.js';

let activeTab = 'Time';
let techChart = null;

const TECHNIQUE_CONTENT = {
  Time: {
    title: 'A. Time Diversity (Interleaving & Repetition Coding)',
    concept:
      'Transmits redundant copies (or coded symbols) of the same information across L time slots separated by more than the channel coherence time (Tc ≈ 0.423 / f_d), so each slot experiences quasi-independent fading.',
    blockDiagram: 'Bits → Repetition / FEC Encoder → Block Interleaver (Δt > Tc) → Modulator → Wireless Channel → De-interleaver → MRC/SC Combiner → Detector',
    advantages: [
      'Requires only a single Tx and single Rx antenna (low RF hardware cost).',
      'Immune to antenna spacing constraints on compact handsets.'
    ],
    disadvantages: [
      'Reduces net data rate by factor 1/L (for L-fold repetition) and introduces interleaving latency.',
      'Ineffective in stationary / zero-Doppler channels where Tc → ∞.'
    ],
    applications: 'GSM interleaving, LTE HARQ retransmissions, deep-space telemetry, and slow-moving IoT packets.',
    assumptions: 'Fair energy normalization: each of the L time repetitions transmits with power 1/L so total transmitted bit energy equals SISO.'
  },
  Frequency: {
    title: 'B. Frequency Diversity (Multi-Carrier & Sub-band Transmission)',
    concept:
      'Transmits the same information across L frequency sub-bands separated by more than the channel coherence bandwidth (Bc ≈ 1 / (5·σ_τ)), ensuring frequency-selective fading does not wipe out all replicas simultaneously.',
    blockDiagram: 'Bits → Subcarrier Mapper (Δf ≥ Bc) → IFFT / Multi-Carrier Tx → Frequency-Selective Channel → FFT / Filterbank → Frequency Combiner (SC/EGC/MRC)',
    advantages: [
      'Achieves diversity even when terminals are completely stationary (Tc → ∞).',
      'Naturally integrates with OFDM, FHSS, and wideband CDMA rake receivers.'
    ],
    disadvantages: [
      'Consumes L× bandwidth for repetition-based frequency diversity (rate factor 1/L).',
      'Requires larger RF front-end bandwidth and synchronization across sub-bands.'
    ],
    applications: 'OFDM frequency-domain coding (Wi-Fi/LTE/5G), Frequency-Hopping Spread Spectrum (Bluetooth), and wideband RAKE receivers.',
    assumptions: 'Exponential frequency correlation ρ_f between adjacent sub-bands models Δf relative to Bc; total transmitted energy across L sub-bands equals 1.'
  },
  Space: {
    title: 'C. Space Diversity (Multi-Antenna Receive & Transmit Diversity)',
    concept:
      'Uses multiple physically separated antennas (typically spaced ≥ λ/2 in rich scattering) to obtain independent spatial fading paths without sacrificing bandwidth or time-slot rate.',
    blockDiagram: 'Tx Antenna → Independent Spatial Paths h₁…h_N → N Rx Antennas (d ≥ λ/2) → Channel Estimator → SC / EGC / MRC Combiner → Equalized Symbol',
    advantages: [
      'Preserves full spectral efficiency (rate = 1) and adds zero interleaving delay.',
      'Receive MRC provides both diversity order N and coherent array gain N.'
    ],
    disadvantages: [
      'Increases RF front-end cost, power consumption, and physical device footprint.',
      'Mutual coupling and insufficient antenna spacing raise spatial correlation ρ.'
    ],
    applications: 'Cellular base station receive diversity, Wi-Fi access points, 4G/5G smartphones, and vehicular roof arrays.',
    assumptions: 'Receive diversity with N ∈ {1, 2, 4} antennas; supports Selection Combining (SC), Equal Gain Combining (EGC), and Maximum Ratio Combining (MRC).'
  },
  Polarization: {
    title: 'D. Polarization Diversity (Orthogonal V/H Branches)',
    concept:
      'Deploys co-located orthogonally polarized antennas (Vertical and Horizontal, or ±45° slant) so multipath depolarization creates two weakly correlated branches inside a compact enclosure.',
    blockDiagram: 'Tx Signal → Depolarizing Multipath Channel (XPD, ρ_p) → Co-located V & H Feeds → Dual Rx Chains → SC / EGC / MRC Combiner',
    advantages: [
      'Zero physical antenna separation needed — ideal for tower-top compact panels and phones.',
      'Low correlation in urban/indoor scattering environments.'
    ],
    disadvantages: [
      'Limited to 2 orthogonal polarization states in 2D plane (max diversity order = 2).',
      'Cross-Polarization Discrimination (XPD) attenuates the cross-polarized branch.'
    ],
    applications: 'Cellular ±45° cross-polarized base-station panels, satellite dual-CP links, and compact indoor APs.',
    assumptions: 'Two branches: co-polar branch has unit mean gain; cross-polar branch is attenuated by XPD (dB) with correlation ρ_p.'
  },
  MIMO: {
    title: 'E. MIMO Diversity & Alamouti 2×1 Space-Time Block Coding (STBC)',
    concept:
      'MIMO uses multiple antennas at both transmitter and receiver. Alamouti (1998) proved that 2 transmit antennas can achieve full diversity order 2 at full symbol rate 1 without channel knowledge at the transmitter, using orthogonal space-time block coding.',
    blockDiagram: 'Symbol Pair (s₁, s₂) → Alamouti STBC Matrix [s₁, s₂; −s₂*, s₁*] / √2 → 2 Tx Antennas → Quasi-Static Channel (h₁, h₂) → Rx Antenna → Linear Combiner → (ŝ₁, ŝ₂)',
    advantages: [
      'Shifts diversity hardware complexity from small handheld receivers to base stations (2×1 MISO).',
      'Full rate (1 symbol/slot) and simple linear maximum-likelihood decoding.'
    ],
    disadvantages: [
      'Requires quasi-static channel over 2 consecutive symbol slots.',
      '3 dB power-splitting penalty vs 1×2 Rx MRC because total Tx power is split across 2 Tx antennas.'
    ],
    applications: '4G LTE transmit diversity (SFBC/STBC), Wi-Fi 802.11n/ac/ax STBC modes, and 5G NR control-channel reliability.',
    assumptions: 'Spatial Diversity sends redundant space-time replicas to minimize BER/outage; Spatial Multiplexing sends independent streams to maximize peak bit rate (Mbps).'
  }
};

export function renderDiversityModule(options = {}) {
  if (options.tab && TECHNIQUE_CONTENT[options.tab]) {
    activeTab = options.tab;
  }
  const root = document.getElementById('section-techniques');
  if (!root) return;

  const info = TECHNIQUE_CONTENT[activeTab];

  root.innerHTML = `
    <div class="section-header">
      <div>
        <h1 class="section-title">Diversity Techniques Interactive Labs</h1>
        <p class="section-desc">Explore mathematical architectures, assumptions, and live Monte Carlo mini-simulations for each technique.</p>
      </div>
    </div>

    <div class="tab-strip">
      ${Object.keys(TECHNIQUE_CONTENT)
        .map(
          (key) => `
          <button class="tab-btn ${activeTab === key ? 'active' : ''}" data-tech-tab="${key}">
            ${key} Diversity
          </button>`
        )
        .join('')}
    </div>

    <div class="glass-panel mb-4">
      <div class="panel-header">
        <div>
          <h2 class="panel-title" style="color:var(--accent-cyan);">${info.title}</h2>
          <p class="panel-sub">Assumptions: ${info.assumptions}</p>
        </div>
        <span class="badge">${activeTab}</span>
      </div>

      <p style="font-size:0.92rem; margin-top:0;">${info.concept}</p>

      <div class="formula-box" style="margin:14px 0;">
        <strong>Block Flow:</strong> ${info.blockDiagram}
      </div>

      <div class="grid-3">
        <div style="padding:12px; border-radius:10px; background:rgba(52,211,153,0.08); border:1px solid rgba(52,211,153,0.22);">
          <strong style="color:var(--accent-emerald); font-size:0.84rem;">Advantages</strong>
          <ul style="margin:6px 0 0; padding-left:18px; font-size:0.84rem;">
            ${info.advantages.map((a) => `<li>${a}</li>`).join('')}
          </ul>
        </div>
        <div style="padding:12px; border-radius:10px; background:rgba(251,113,133,0.08); border:1px solid rgba(251,113,133,0.22);">
          <strong style="color:var(--accent-rose); font-size:0.84rem;">Disadvantages</strong>
          <ul style="margin:6px 0 0; padding-left:18px; font-size:0.84rem;">
            ${info.disadvantages.map((d) => `<li>${d}</li>`).join('')}
          </ul>
        </div>
        <div style="padding:12px; border-radius:10px; background:rgba(56,189,248,0.08); border:1px solid rgba(56,189,248,0.22);">
          <strong style="color:var(--accent-blue); font-size:0.84rem;">Real-World Applications</strong>
          <p style="margin:6px 0 0; font-size:0.84rem; color:var(--text-secondary);">${info.applications}</p>
        </div>
      </div>

      ${
        activeTab === 'MIMO'
          ? `<div class="mt-4" style="padding:14px; border-radius:12px; border:1px solid var(--border-strong); background:rgba(14,165,233,0.06);">
              <strong style="color:var(--accent-cyan);">Spatial Diversity vs. Spatial Multiplexing</strong>
              <p style="margin:6px 0 0; font-size:0.86rem; color:var(--text-secondary);">
                <strong>Spatial Diversity (e.g., Alamouti STBC):</strong> Transmits correlated/coded versions of the same symbols across antennas to maximize <em>reliability</em> (lower BER and steeper waterfall slope, diversity gain d = N_t × N_r).<br/>
                <strong>Spatial Multiplexing (e.g., V-BLAST / MIMO-OFDM layers):</strong> Transmits <em>independent</em> data streams simultaneously on each Tx antenna to multiply peak <em>throughput</em> (multiplexing gain r = min(N_t, N_r)), trading away diversity order unless combined with precoding.
              </p>
            </div>`
          : ''
      }
    </div>

    <!-- Technique-Specific Interactive Lab -->
    <div id="tech-interactive-lab" class="glass-panel"></div>
  `;

  root.querySelectorAll('[data-tech-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.techTab;
      renderDiversityModule();
    });
  });

  renderInteractiveLab(activeTab);
}

function renderInteractiveLab(tab) {
  const lab = document.getElementById('tech-interactive-lab');
  if (!lab) return;

  if (tab === 'Time') {
    lab.innerHTML = `
      <div class="panel-header">
        <div>
          <h3 class="panel-title">Interactive Time Diversity Lab</h3>
          <p class="panel-sub">Simulate Rayleigh fading transmission over L interleaved time blocks vs. SISO</p>
        </div>
        <button class="btn btn-primary btn-sm" id="lab-run-time">▶ Run Time Diversity Simulation</button>
      </div>
      <div class="form-grid mb-4">
        <div class="form-field">
          <label class="form-label">Time Repetitions (L)</label>
          <select id="lab-time-L" class="form-control">
            <option value="2">L = 2 blocks (Rate 1/2)</option>
            <option value="4" selected>L = 4 blocks (Rate 1/4)</option>
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">Combining Scheme</label>
          <select id="lab-time-comb" class="form-control">
            <option value="MRC" selected>MRC (Coherent)</option>
            <option value="EGC">EGC</option>
            <option value="SC">SC</option>
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">Temporal Correlation ρ_t</label>
          <input id="lab-time-corr" class="form-control" type="number" min="0" max="0.95" step="0.05" value="0" />
        </div>
      </div>
      <div id="lab-time-metrics" class="metric-chip-row mb-4"></div>
      <div class="chart-box-sm"><canvas id="lab-chart-canvas"></canvas></div>
    `;
    const run = () => {
      const L = Number(document.getElementById('lab-time-L').value);
      const comb = document.getElementById('lab-time-comb').value;
      const corr = Math.max(0, Math.min(0.95, Number(document.getElementById('lab-time-corr').value) || 0));
      const base = { snrStart: 0, snrEnd: 18, snrStep: 3, modulation: 'QPSK', channelModel: 'Rayleigh', numBits: 8000, seed: 501 };
      const siso = simulateSweep({ ...base, technique: 'None', antennas: 1 });
      const timeDiv = simulateSweep({ ...base, technique: 'Time', antennas: L, combining: comb, correlation: corr });
      const lastS = siso.points[siso.points.length - 1];
      const lastT = timeDiv.points[timeDiv.points.length - 1];
      document.getElementById('lab-time-metrics').innerHTML = `
        <div class="metric-chip"><div class="metric-chip-label">Net Code Rate</div><div class="metric-chip-val">1/${L} (${(100 / L).toFixed(0)}%)</div></div>
        <div class="metric-chip"><div class="metric-chip-label">SISO BER @ 18 dB</div><div class="metric-chip-val">${lastS.ber.toExponential(2)}</div></div>
        <div class="metric-chip"><div class="metric-chip-label">Time Div BER @ 18 dB</div><div class="metric-chip-val">${lastT.zeroBitErrors ? '< ' + lastT.berUpperBound95.toExponential(2) : lastT.ber.toExponential(2)}</div></div>
        <div class="metric-chip"><div class="metric-chip-label">Outage Prob @ 18 dB</div><div class="metric-chip-val">${(lastT.outageProbability * 100).toFixed(2)}%</div></div>
      `;
      drawLabChart([
        { label: 'No Diversity (SISO)', color: '#fb7185', points: siso.points },
        { label: `Time Diversity (L=${L}, ${comb}, ρ=${corr})`, color: '#38bdf8', points: timeDiv.points }
      ]);
    };
    document.getElementById('lab-run-time').addEventListener('click', run);
    run();
  } else if (tab === 'Frequency') {
    lab.innerHTML = `
      <div class="panel-header">
        <div>
          <h3 class="panel-title">Interactive Frequency Diversity Lab</h3>
          <p class="panel-sub">Observe how subcarrier correlation ρ_f (relative to Coherence Bandwidth Bc) impacts diversity</p>
        </div>
        <button class="btn btn-primary btn-sm" id="lab-run-freq">▶ Run Frequency Diversity Simulation</button>
      </div>
      <div class="form-grid mb-4">
        <div class="form-field">
          <label class="form-label">Sub-bands (L)</label>
          <select id="lab-freq-L" class="form-control">
            <option value="2">2 Sub-bands (Rate 1/2)</option>
            <option value="4" selected>4 Sub-bands (Rate 1/4)</option>
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">Frequency Correlation ρ_f (0 = Δf ≫ Bc)</label>
          <input id="lab-freq-corr" class="form-control" type="number" min="0" max="0.95" step="0.1" value="0.2" />
        </div>
        <div class="form-field">
          <label class="form-label">Combining</label>
          <select id="lab-freq-comb" class="form-control">
            <option value="MRC" selected>MRC</option>
            <option value="SC">SC</option>
          </select>
        </div>
      </div>
      <div id="lab-freq-metrics" class="metric-chip-row mb-4"></div>
      <div class="chart-box-sm"><canvas id="lab-chart-canvas"></canvas></div>
    `;
    const run = () => {
      const L = Number(document.getElementById('lab-freq-L').value);
      const corr = Math.max(0, Math.min(0.95, Number(document.getElementById('lab-freq-corr').value) || 0));
      const comb = document.getElementById('lab-freq-comb').value;
      const base = { snrStart: 0, snrEnd: 18, snrStep: 3, modulation: 'QPSK', channelModel: 'Rayleigh', numBits: 8000, seed: 601 };
      const uncorr = simulateSweep({ ...base, technique: 'Frequency', antennas: L, combining: comb, correlation: 0 });
      const corrSweep = simulateSweep({ ...base, technique: 'Frequency', antennas: L, combining: comb, correlation: corr });
      const siso = simulateSweep({ ...base, technique: 'None', antennas: 1 });
      const uLast = uncorr.points[uncorr.points.length - 1];
      const cLast = corrSweep.points[corrSweep.points.length - 1];
      document.getElementById('lab-freq-metrics').innerHTML = `
        <div class="metric-chip"><div class="metric-chip-label">Independent (ρ=0) BER @18dB</div><div class="metric-chip-val">${uLast.zeroBitErrors ? '< ' + uLast.berUpperBound95.toExponential(2) : uLast.ber.toExponential(2)}</div></div>
        <div class="metric-chip"><div class="metric-chip-label">Correlated (ρ=${corr}) BER @18dB</div><div class="metric-chip-val">${cLast.zeroBitErrors ? '< ' + cLast.berUpperBound95.toExponential(2) : cLast.ber.toExponential(2)}</div></div>
        <div class="metric-chip"><div class="metric-chip-label">Effective Rate</div><div class="metric-chip-val">1/${L}</div></div>
      `;
      drawLabChart([
        { label: 'SISO Baseline', color: '#fb7185', points: siso.points },
        { label: `Freq Div (ρ=0, Δf ≫ Bc)`, color: '#34d399', points: uncorr.points },
        { label: `Freq Div (ρ=${corr})`, color: '#fbbf24', points: corrSweep.points }
      ]);
    };
    document.getElementById('lab-run-freq').addEventListener('click', run);
    run();
  } else if (tab === 'Space') {
    lab.innerHTML = `
      <div class="panel-header">
        <div>
          <h3 class="panel-title">Interactive Space Diversity Lab (2-Rx &amp; 4-Rx, SC vs. MRC)</h3>
          <p class="panel-sub">Compares Selection Combining and Maximum Ratio Combining mathematically</p>
        </div>
        <button class="btn btn-primary btn-sm" id="lab-run-space">▶ Compare 2-Rx &amp; 4-Rx SC/MRC</button>
      </div>
      <div class="form-grid mb-4">
        <div class="form-field">
          <label class="form-label">Receive Antennas (N)</label>
          <select id="lab-space-N" class="form-control">
            <option value="2" selected>2-Antenna Receiver</option>
            <option value="4">4-Antenna Receiver</option>
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">Primary Combining Highlight</label>
          <select id="lab-space-comb" class="form-control">
            <option value="MRC" selected>Maximum Ratio Combining (MRC)</option>
            <option value="SC">Selection Combining (SC)</option>
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">Modulation</label>
          <select id="lab-space-mod" class="form-control">
            <option value="BPSK" selected>BPSK</option>
            <option value="QPSK">QPSK</option>
            <option value="16-QAM">16-QAM</option>
          </select>
        </div>
      </div>
      <div id="lab-space-metrics" class="metric-chip-row mb-4"></div>
      <div class="chart-box-sm"><canvas id="lab-chart-canvas"></canvas></div>
    `;
    const run = () => {
      const N = Number(document.getElementById('lab-space-N').value);
      const mod = document.getElementById('lab-space-mod').value;
      const base = { snrStart: 0, snrEnd: 18, snrStep: 3, modulation: mod, channelModel: 'Rayleigh', numBits: 8000, seed: 701 };
      const siso = simulateSweep({ ...base, technique: 'None', antennas: 1 });
      const sc = simulateSweep({ ...base, technique: 'Space', antennas: N, combining: 'SC' });
      const mrc = simulateSweep({ ...base, technique: 'Space', antennas: N, combining: 'MRC' });
      const scMid = sc.points[4]; // 12 dB
      const mrcMid = mrc.points[4];
      document.getElementById('lab-space-metrics').innerHTML = `
        <div class="metric-chip"><div class="metric-chip-label">${N}-Rx SC Avg Gain</div><div class="metric-chip-val">+${scMid.diversityGainDb.toFixed(2)} dB</div></div>
        <div class="metric-chip"><div class="metric-chip-label">${N}-Rx MRC Avg Gain</div><div class="metric-chip-val">+${mrcMid.diversityGainDb.toFixed(2)} dB</div></div>
        <div class="metric-chip"><div class="metric-chip-label">SC BER @ 12 dB</div><div class="metric-chip-val">${scMid.ber.toExponential(2)}</div></div>
        <div class="metric-chip"><div class="metric-chip-label">MRC BER @ 12 dB</div><div class="metric-chip-val">${mrcMid.zeroBitErrors ? '< ' + mrcMid.berUpperBound95.toExponential(2) : mrcMid.ber.toExponential(2)}</div></div>
      `;
      drawLabChart([
        { label: 'SISO (1 Rx)', color: '#fb7185', points: siso.points },
        { label: `${N}-Rx SC`, color: '#fbbf24', points: sc.points },
        { label: `${N}-Rx MRC`, color: '#34d399', points: mrc.points }
      ]);
    };
    document.getElementById('lab-run-space').addEventListener('click', run);
    run();
  } else if (tab === 'Polarization') {
    lab.innerHTML = `
      <div class="panel-header">
        <div>
          <h3 class="panel-title">Interactive Polarization Diversity Lab (V &amp; H Branches)</h3>
          <p class="panel-sub">Shows received signal quality before and after 2-branch polarization combining under XPD</p>
        </div>
        <button class="btn btn-primary btn-sm" id="lab-run-pol">▶ Run Polarization Simulation</button>
      </div>
      <div class="form-grid mb-4">
        <div class="form-field">
          <label class="form-label">Cross-Polarization Discrimination XPD (dB)</label>
          <input id="lab-pol-xpd" class="form-control" type="number" min="0" max="15" step="1" value="3" />
        </div>
        <div class="form-field">
          <label class="form-label">Branch Correlation ρ_p</label>
          <input id="lab-pol-corr" class="form-control" type="number" min="0" max="0.9" step="0.1" value="0.2" />
        </div>
        <div class="form-field">
          <label class="form-label">Combining Method</label>
          <select id="lab-pol-comb" class="form-control">
            <option value="MRC" selected>MRC</option>
            <option value="SC">SC</option>
          </select>
        </div>
      </div>
      <div id="lab-pol-metrics" class="metric-chip-row mb-4"></div>
      <div class="chart-box-sm"><canvas id="lab-chart-canvas"></canvas></div>
    `;
    const run = () => {
      const xpdDb = Math.max(0, Math.min(15, Number(document.getElementById('lab-pol-xpd').value) || 0));
      const corr = Math.max(0, Math.min(0.9, Number(document.getElementById('lab-pol-corr').value) || 0));
      const comb = document.getElementById('lab-pol-comb').value;
      const base = { snrStart: 0, snrEnd: 18, snrStep: 3, modulation: 'QPSK', channelModel: 'Rayleigh', numBits: 8000, seed: 801 };
      const singleV = simulateSweep({ ...base, technique: 'None', antennas: 1 });
      const pol = simulateSweep({ ...base, technique: 'Polarization', antennas: 2, combining: comb, xpdDb, correlation: corr });
      const ptBefore = singleV.points[4]; // 12 dB
      const ptAfter = pol.points[4];
      document.getElementById('lab-pol-metrics').innerHTML = `
        <div class="metric-chip"><div class="metric-chip-label">Before Combining (V-only @12dB)</div><div class="metric-chip-val">${ptBefore.ber.toExponential(2)}</div></div>
        <div class="metric-chip"><div class="metric-chip-label">After Combining (V+H @12dB)</div><div class="metric-chip-val">${ptAfter.ber.toExponential(2)}</div></div>
        <div class="metric-chip"><div class="metric-chip-label">Effective SNR Gain</div><div class="metric-chip-val">+${ptAfter.diversityGainDb.toFixed(2)} dB</div></div>
        <div class="metric-chip"><div class="metric-chip-label">Outage Before → After</div><div class="metric-chip-val">${(ptBefore.outageProbability * 100).toFixed(1)}% → ${(ptAfter.outageProbability * 100).toFixed(1)}%</div></div>
      `;
      drawLabChart([
        { label: 'Before Combining (Single V-Polar)', color: '#fb7185', points: singleV.points },
        { label: `After Combining (V+H, XPD=${xpdDb}dB, ${comb})`, color: '#22d3ee', points: pol.points }
      ]);
    };
    document.getElementById('lab-run-pol').addEventListener('click', run);
    run();
  } else if (tab === 'MIMO') {
    lab.innerHTML = `
      <div class="panel-header">
        <div>
          <h3 class="panel-title">2×1 Alamouti Space-Time Block Coding Step-by-Step Demo</h3>
          <p class="panel-sub">Inspect transmitted symbols, Alamouti matrix encoding, channel, received signals, decoding &amp; BER curve</p>
        </div>
        <button class="btn btn-primary btn-sm" id="lab-alamouti-step">↻ New Random Channel &amp; Noise</button>
      </div>
      <div class="form-grid mb-4">
        <div class="form-field">
          <label class="form-label">Transmitted Symbol Pair (QPSK Bits)</label>
          <select id="lab-alamouti-bits" class="form-control">
            <option value="0011">s₁ = 00 (+0.71+0.71j), s₂ = 11 (−0.71−0.71j)</option>
            <option value="0110">s₁ = 01 (+0.71−0.71j), s₂ = 10 (−0.71+0.71j)</option>
            <option value="0001">s₁ = 00 (+0.71+0.71j), s₂ = 01 (+0.71−0.71j)</option>
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">SNR (Eb/N0 dB)</label>
          <input id="lab-alamouti-snr" class="form-control" type="number" min="0" max="30" step="1" value="12" />
        </div>
      </div>
      <div id="lab-alamouti-walkthrough" class="mb-4"></div>
      <div class="chart-box-sm"><canvas id="lab-chart-canvas"></canvas></div>
    `;

    let demoSeed = 909;
    const fmtC = (c) => `${c.re >= 0 ? '+' : ''}${c.re.toFixed(3)}${c.im >= 0 ? '+' : ''}${c.im.toFixed(3)}j`;

    const runAlamouti = () => {
      demoSeed += 17;
      const bitStr = document.getElementById('lab-alamouti-bits').value;
      const snrDb = Number(document.getElementById('lab-alamouti-snr').value) || 12;
      const txBits = Uint8Array.from(bitStr.split('').map(Number));
      const [s1, s2] = modulateBits(txBits, 'QPSK');

      const rng = createRng(demoSeed);
      const randn = createGaussianGenerator(rng);
      const h1 = { re: randn() / Math.SQRT2, im: randn() / Math.SQRT2 };
      const h2 = { re: randn() / Math.SQRT2, im: randn() / Math.SQRT2 };
      const sigma = Math.sqrt(1 / (2 * 2 * Math.pow(10, snrDb / 10)));
      const n1 = { re: randn() * sigma, im: randn() * sigma };
      const n2 = { re: randn() * sigma, im: randn() * sigma };

      const out = processAlamoutiPair(s1, s2, [h1, h2], [[n1, n2]], 1);
      const rxBits = demodulateSymbols([out.s1Hat, out.s2Hat], 'QPSK');
      const recoveredStr = Array.from(rxBits).join('');
      const match = recoveredStr === bitStr;

      document.getElementById('lab-alamouti-walkthrough').innerHTML = `
        <div class="grid-3">
          <div class="alamouti-matrix">
            <div style="grid-column:span 2; font-weight:700; color:var(--accent-cyan);">1. Encoding Matrix (scaled 1/√2)</div>
            <div>Slot 1, Tx1: ${fmtC(out.encoded.slot1[0])}</div>
            <div>Slot 1, Tx2: ${fmtC(out.encoded.slot1[1])}</div>
            <div>Slot 2, Tx1: ${fmtC(out.encoded.slot2[0])}</div>
            <div>Slot 2, Tx2: ${fmtC(out.encoded.slot2[1])}</div>
          </div>
          <div class="alamouti-matrix">
            <div style="grid-column:span 2; font-weight:700; color:var(--accent-amber);">2. Quasi-Static Channel &amp; Rx</div>
            <div>h₁ = ${fmtC(h1)}</div>
            <div>h₂ = ${fmtC(h2)}</div>
            <div>r₁ = ${fmtC(out.rxRecords[0].r1)}</div>
            <div>r₂ = ${fmtC(out.rxRecords[0].r2)}</div>
          </div>
          <div class="alamouti-matrix">
            <div style="grid-column:span 2; font-weight:700; color:${match ? 'var(--accent-emerald)' : 'var(--accent-rose)'};">3. Decoded &amp; Recovered (${match ? 'EXACT MATCH' : 'BIT ERROR'})</div>
            <div>ŝ₁ = ${fmtC(out.s1Hat)}</div>
            <div>ŝ₂ = ${fmtC(out.s2Hat)}</div>
            <div>Tx Bits: <strong>${bitStr}</strong></div>
            <div>Rx Bits: <strong>${recoveredStr}</strong></div>
          </div>
        </div>
      `;

      const base = { snrStart: 0, snrEnd: 18, snrStep: 3, modulation: 'QPSK', channelModel: 'Rayleigh', numBits: 8000, seed: 901 };
      const siso = simulateSweep({ ...base, technique: 'None', antennas: 1 });
      const m2x1 = simulateSweep({ ...base, technique: 'MIMO', antennas: 2 });
      const m2x2 = simulateSweep({ ...base, technique: 'MIMO', antennas: 4 });
      drawLabChart([
        { label: 'SISO (1×1)', color: '#fb7185', points: siso.points },
        { label: 'Alamouti 2×1 (Order 2)', color: '#fbbf24', points: m2x1.points },
        { label: 'Alamouti 2×2 (Order 4)', color: '#34d399', points: m2x2.points }
      ]);
    };

    document.getElementById('lab-alamouti-step').addEventListener('click', runAlamouti);
    document.getElementById('lab-alamouti-bits').addEventListener('change', runAlamouti);
    document.getElementById('lab-alamouti-snr').addEventListener('change', runAlamouti);
    runAlamouti();
  }
}

function drawLabChart(seriesList) {
  const canvas = document.getElementById('lab-chart-canvas');
  if (!canvas || typeof Chart === 'undefined') return;
  if (techChart) {
    techChart.destroy();
    techChart = null;
  }

  techChart = new Chart(canvas, {
    type: 'line',
    data: {
      labels: seriesList[0].points.map((p) => `${p.snrDb} dB`),
      datasets: seriesList.map((s) => ({
        label: s.label,
        data: s.points.map((p) => (p.zeroBitErrors ? p.berUpperBound95 : Math.max(p.ber, 1e-6))),
        borderColor: s.color,
        backgroundColor: s.color,
        borderWidth: 2.2,
        tension: 0.25
      }))
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          type: 'logarithmic',
          min: 1e-5,
          max: 1,
          title: { display: true, text: 'Bit Error Rate (BER)', color: '#94a3b8' },
          ticks: { color: '#94a3b8' },
          grid: { color: 'rgba(148,163,184,0.14)' }
        },
        x: {
          title: { display: true, text: 'Eb/N0 (dB)', color: '#94a3b8' },
          ticks: { color: '#94a3b8' }
        }
      },
      plugins: {
        legend: { labels: { color: '#cbd5e1', font: { size: 11 } } }
      }
    }
  });
}
