/**
 * theory.js
 * Introduction & Theory Module:
 * Beginner-friendly and engineering-level theory, search within theory,
 * and interactive animated Tx -> Channel -> Rx Canvas diagram demonstrating
 * Direct, Reflected, Scattered paths, Signal Fading, and Signal Combining.
 */

const THEORY_TOPICS = [
  {
    id: 'wireless-comm',
    title: '1. What is Wireless Communication & How Transmission Works?',
    beginner: 'Wireless communication transfers data through electromagnetic (EM) waves across free space instead of physical cables.',
    engineering:
      'Binary information bits are mapped onto complex baseband constellation symbols (e.g., BPSK, QPSK, 16-QAM), pulse-shaped, upconverted onto a radio-frequency (RF) carrier f_c, amplified, and radiated through an antenna. At the receiver, the reverse chain performs low-noise amplification, downconversion, matched filtering, channel estimation, equalization/combining, and symbol-to-bit demapping.',
    formula: 's_RF(t) = Re{ s_bb(t) · e^(j 2π f_c t) }'
  },
  {
    id: 'multipath',
    title: '2. Multipath Propagation',
    beginner: 'Signals bounce off buildings, hills, cars, and trees, creating multiple copies arriving at slightly different times.',
    engineering:
      'Three physical mechanisms govern multipath: Reflection (smooth surfaces large compared to λ), Diffraction (sharp building edges), and Scattering (rough objects smaller than or comparable to λ). Each path k has time-varying attenuation α_k(t), delay τ_k(t), and Doppler phase shift φ_k(t).',
    formula: 'h(τ, t) = Σ_k α_k(t) · e^(−j 2π f_c τ_k(t)) · δ(τ − τ_k(t))'
  },
  {
    id: 'fading',
    title: '3. What is Fading & Types of Fading?',
    beginner: 'Fading is the rapid drop in signal strength when multipath waves arrive out of phase and cancel each other out.',
    engineering:
      'Large-scale fading (path loss + log-normal shadowing) varies over tens to hundreds of meters. Small-scale fading varies over half-wavelengths (λ/2). Time-dispersion produces Flat Fading (signal bandwidth B_s < coherence bandwidth B_c) vs. Frequency-Selective Fading (B_s > B_c). Time-variation due to mobility produces Slow Fading (symbol period T_s < coherence time T_c) vs. Fast Fading (T_s > T_c). Rayleigh models NLoS diffuse multipath; Rician adds a dominant Line-of-Sight (LoS) component controlled by K-factor.',
    formula: 'h_Rician = √(K / (K+1)) · e^(jθ) + √(1 / (K+1)) · CN(0, 1)'
  },
  {
    id: 'diversity-why',
    title: '4. What is Diversity & Why Is It Required?',
    beginner: 'Instead of relying on one fragile signal path, diversity sends or receives copies over independent paths so at least one stays strong.',
    engineering:
      'In uncoded SISO Rayleigh fading, bit error probability decays only inversely with SNR (BER ∝ 1/SNR, diversity order 1) because deep fades dominate average errors. With L independent fading branches, the probability that all L branches simultaneously experience a deep fade below threshold γ_th drops exponentially as p^L. Thus diversity transforms the BER waterfall slope on a log-log plot from 1/SNR to 1/SNR^L.',
    formula: 'P_outage(L) = P(γ₁ < γ_th, …, γ_L < γ_th) = (1 − e^(−γ_th / γ̄))^L'
  },
  {
    id: 'diversity-how',
    title: '5. How Diversity Improves Reliability (Diversity vs. Array Gain)',
    beginner: 'Combining independent signals lifts the receiver out of deep signal dropouts without endlessly cranking up transmitter power.',
    engineering:
      'Diversity Gain (d) governs the asymptotic negative slope of the BER curve at high SNR (d = −lim_{SNR→∞} log(BER)/log(SNR)). Array Gain shifts the BER curve leftward in SNR by coherently summing signal energy across receive antennas (e.g., N-branch receive MRC gives both diversity order N and array gain N). Time and frequency repetition achieve diversity order L without array gain when total transmitted bit energy is conserved.',
    formula: 'γ_MRC = Σ_{i=1}^N γ_i   |   γ_SC = max(γ₁, …, γ_N)   |   γ_EGC = (Σ |h_i|)² / N · γ̄'
  }
];

let theoryAnimId = null;

export function renderTheory(options = {}) {
  const root = document.getElementById('section-theory');
  if (!root) return;

  const initialFilter = options.query || '';

  root.innerHTML = `
    <div class="section-header">
      <div>
        <h1 class="section-title">Introduction &amp; Wireless Channel Theory</h1>
        <p class="section-desc">From electromagnetic wave propagation and multipath fading to diversity combining theory.</p>
      </div>
      <div style="width:280px; max-width:100%;">
        <input id="theory-search-input" class="form-control" type="search" placeholder="Filter theory topics (e.g., Rician, MRC)..." value="${initialFilter}" />
      </div>
    </div>

    <!-- Animated Signal Transmission Diagram -->
    <div class="glass-panel mb-4">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">Interactive Transmission Diagram: Transmitter → Wireless Channel → Receiver</h2>
          <p class="panel-sub">Toggle propagation phenomena to inspect Direct, Reflected, Scattered paths, Fading, and Combining</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
          <label style="font-size:0.82rem; display:flex; align-items:center; gap:5px; cursor:pointer;">
            <input type="checkbox" id="diag-toggle-reflect" checked /> Reflected Path
          </label>
          <label style="font-size:0.82rem; display:flex; align-items:center; gap:5px; cursor:pointer;">
            <input type="checkbox" id="diag-toggle-scatter" checked /> Scattered Path
          </label>
          <label style="font-size:0.82rem; display:flex; align-items:center; gap:5px; cursor:pointer;">
            <input type="checkbox" id="diag-toggle-diversity" checked /> 2-Branch Combining
          </label>
        </div>
      </div>
      <canvas id="theory-tx-rx-canvas" class="canvas-stage" width="1020" height="290"></canvas>
    </div>

    <!-- Theory Topic Cards -->
    <div id="theory-cards-container" style="display:flex; flex-direction:column; gap:16px;"></div>
  `;

  const renderCards = (filterText) => {
    const q = filterText.trim().toLowerCase();
    const container = document.getElementById('theory-cards-container');
    if (!container) return;

    const filtered = THEORY_TOPICS.filter(
      (t) =>
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.beginner.toLowerCase().includes(q) ||
        t.engineering.toLowerCase().includes(q) ||
        t.formula.toLowerCase().includes(q)
    );

    if (filtered.length === 0) {
      container.innerHTML = `<div class="empty-state">No theory topics matched "<strong>${filterText}</strong>". Clear the filter to view all topics.</div>`;
      return;
    }

    container.innerHTML = filtered
      .map(
        (t) => `
        <article class="glass-panel">
          <h3 class="panel-title" style="color:var(--accent-cyan); margin-bottom:10px;">${t.title}</h3>
          <div class="grid-2">
            <div style="padding:12px; border-radius:10px; background:rgba(52,211,153,0.08); border:1px solid rgba(52,211,153,0.22);">
              <div style="font-size:0.75rem; font-weight:700; text-transform:uppercase; color:var(--accent-emerald); margin-bottom:4px;">Beginner Intuition</div>
              <p style="margin:0; font-size:0.89rem;">${t.beginner}</p>
            </div>
            <div style="padding:12px; border-radius:10px; background:rgba(56,189,248,0.08); border:1px solid rgba(56,189,248,0.22);">
              <div style="font-size:0.75rem; font-weight:700; text-transform:uppercase; color:var(--accent-blue); margin-bottom:4px;">Engineering Analysis</div>
              <p style="margin:0; font-size:0.89rem; color:var(--text-secondary);">${t.engineering}</p>
            </div>
          </div>
          <div class="formula-box mt-4">${t.formula}</div>
        </article>
      `
      )
      .join('');
  };

  renderCards(initialFilter);

  document.getElementById('theory-search-input')?.addEventListener('input', (e) => {
    renderCards(e.target.value);
  });

  startTheoryDiagramAnimation();
}

function startTheoryDiagramAnimation() {
  if (theoryAnimId) cancelAnimationFrame(theoryAnimId);
  const canvas = document.getElementById('theory-tx-rx-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let t = 0;

  function draw() {
    if (!document.getElementById('theory-tx-rx-canvas')) return;
    const showReflect = document.getElementById('diag-toggle-reflect')?.checked ?? true;
    const showScatter = document.getElementById('diag-toggle-scatter')?.checked ?? true;
    const showDiversity = document.getElementById('diag-toggle-diversity')?.checked ?? true;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Block Boxes: Transmitter, Channel, Receiver + Combiner
    const drawBox = (x, y, bw, bh, title, sub, stroke) => {
      ctx.fillStyle = 'rgba(15, 27, 56, 0.85)';
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(x, y, bw, bh, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(title, x + 14, y + 26);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px sans-serif';
      ctx.fillText(sub, x + 14, y + 45);
    };

    drawBox(24, 95, 165, 90, 'TRANSMITTER', 'Bits → Mod → RF', '#38bdf8');
    drawBox(255, 22, 470, 246, 'WIRELESS MULTIPATH CHANNEL', 'Rayleigh / Rician Fading + AWGN', 'rgba(148,163,184,0.35)');
    drawBox(785, 80, 210, 125, showDiversity ? 'DIVERSITY RECEIVER' : 'SISO RECEIVER', showDiversity ? '2 Rx + MRC Combiner' : '1 Rx (No Combining)', '#22d3ee');

    // Reflector & Scatterer inside channel
    if (showReflect) {
      ctx.fillStyle = 'rgba(56,189,248,0.18)';
      ctx.fillRect(450, 48, 86, 26);
      ctx.fillStyle = '#38bdf8';
      ctx.font = '11px sans-serif';
      ctx.fillText('Building Reflector', 453, 65);
    }
    if (showScatter) {
      ctx.beginPath();
      ctx.arc(495, 225, 16, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(251,191,36,0.22)';
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.font = '11px sans-serif';
      ctx.fillText('Tree / Vehicle Scatter', 442, 255);
    }

    // Traveling sine wave helper along direct / multipath trajectories
    const txOut = [189, 140];
    const rxIn1 = [785, 118];
    const rxIn2 = [785, 166];

    const drawAnimatedWave = (x1, y1, x2, y2, color, amp, freq, speed) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      const nx = -dy / len;
      const ny = dx / len;
      const steps = 60;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const offset = Math.sin(u * freq - t * speed) * amp;
        const px = x1 + dx * u + nx * offset;
        const py = y1 + dy * u + ny * offset;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    };

    // Direct path
    drawAnimatedWave(txOut[0], txOut[1], rxIn1[0], rxIn1[1], '#34d399', 7, 20, 0.12);
    ctx.fillStyle = '#34d399';
    ctx.font = '11px sans-serif';
    ctx.fillText('Direct LoS Path', 300, 128);

    // Reflected path
    if (showReflect) {
      drawAnimatedWave(txOut[0], txOut[1], 493, 74, '#38bdf8', 5, 14, 0.1);
      drawAnimatedWave(493, 74, rxIn1[0], rxIn1[1], '#38bdf8', 5, 14, 0.1);
    }

    // Scattered path
    if (showScatter) {
      const targetRx = showDiversity ? rxIn2 : rxIn1;
      drawAnimatedWave(txOut[0], txOut[1], 495, 209, '#fbbf24', 5, 16, 0.09);
      drawAnimatedWave(495, 209, targetRx[0], targetRx[1], '#fbbf24', 5, 16, 0.09);
    }

    // Fading & Combining meter inside receiver box
    const fade1 = 0.5 + 0.45 * Math.sin(t * 0.05);
    const fade2 = 0.5 + 0.45 * Math.cos(t * 0.043 + 1.4);
    const combined = showDiversity ? Math.min(1, (fade1 + fade2) * 0.72) : fade1;

    const drawBar = (bx, by, label, val, col) => {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px monospace';
      ctx.fillText(label, bx, by);
      ctx.fillStyle = 'rgba(148,163,184,0.2)';
      ctx.fillRect(bx + 54, by - 9, 120, 10);
      ctx.fillStyle = col;
      ctx.fillRect(bx + 54, by - 9, 120 * val, 10);
    };

    drawBar(798, 150, 'Branch 1', fade1, fade1 < 0.25 ? '#fb7185' : '#38bdf8');
    if (showDiversity) {
      drawBar(798, 168, 'Branch 2', fade2, fade2 < 0.25 ? '#fb7185' : '#fbbf24');
    }
    drawBar(798, 188, 'Combined', combined, '#34d399');

    t += 1;
    theoryAnimId = requestAnimationFrame(draw);
  }
  draw();
}
