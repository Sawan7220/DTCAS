/**
 * quiz.js
 * Interactive Quiz & Assessment Module with 32 engineering MCQs,
 * difficulty levels, instant feedback, explanations, progress tracking, and LocalStorage scores.
 */

import { showToast } from './navigation.js';
import { getQuizHistory, saveQuizAttempt } from './storage.js';

const QUESTIONS = [
  {
    topic: 'Wireless Fundamentals',
    difficulty: 'Beginner',
    q: 'What physical phenomenon causes multiple delayed copies of a transmitted radio wave to arrive at the receiver?',
    options: ['Multipath propagation', 'Thermal noise amplification', 'Baseband quantization', 'Carrier frequency offset'],
    ans: 0,
    exp: 'Multipath propagation occurs when EM waves reflect, diffract, and scatter off surrounding objects along different path lengths.'
  },
  {
    topic: 'Wireless Fundamentals',
    difficulty: 'Beginner',
    q: 'In digital communications, how is Bit Error Rate (BER) defined?',
    options: [
      'Signal Power / Noise Power',
      'Number of erroneous bits / Total transmitted bits',
      'Total symbols / Bit duration',
      '10 log10(Eb/N0)'
    ],
    ans: 1,
    exp: 'BER = (Number of erroneous bits) / (Total transmitted bits).'
  },
  {
    topic: 'Multipath Fading',
    difficulty: 'Beginner',
    q: 'Which statistical distribution models the amplitude envelope of a Non-Line-of-Sight (NLoS) multipath channel?',
    options: ['Uniform distribution', 'Rayleigh distribution', 'Poisson distribution', 'Deterministic impulse'],
    ans: 1,
    exp: 'When many independent diffuse NLoS waves add up with no dominant LoS path, the complex channel is zero-mean CN(0,1), whose magnitude follows a Rayleigh distribution.'
  },
  {
    topic: 'Multipath Fading',
    difficulty: 'Intermediate',
    q: 'In a Rician fading channel, what happens as the K-factor approaches 0?',
    options: [
      'It converges to an AWGN channel',
      'It reduces to a Rayleigh fading channel',
      'Bandwidth doubles automatically',
      'Diversity order becomes infinite'
    ],
    ans: 1,
    exp: 'K is the ratio of LoS power to diffuse scattered power. At K = 0 there is zero LoS power, reducing Rician fading identically to Rayleigh fading.'
  },
  {
    topic: 'Multipath Fading',
    difficulty: 'Intermediate',
    q: 'Frequency-selective fading occurs when:',
    options: [
      'Signal bandwidth Bs is much smaller than coherence bandwidth Bc',
      'Signal bandwidth Bs exceeds the channel coherence bandwidth Bc',
      'The transmitter is stationary',
      'Only one path exists between Tx and Rx'
    ],
    ans: 1,
    exp: 'When Bs > Bc (equivalently symbol period Ts < delay spread σ_τ), different spectral components undergo independent fading.'
  },
  {
    topic: 'Multipath Fading',
    difficulty: 'Advanced',
    q: 'In uncoded SISO Rayleigh fading, average BER at high SNR decays approximately as:',
    options: ['exp(−SNR)', '1 / SNR (diversity order 1)', '1 / SNR⁴', 'Independent of SNR'],
    ans: 1,
    exp: 'Unlike AWGN exponential decay exp(−SNR), uncoded Rayleigh SISO BER decays only inversely as 1/(4·SNR), motivating diversity.'
  },
  {
    topic: 'Time Diversity',
    difficulty: 'Beginner',
    q: 'For Time Diversity to provide independent fading across repeated blocks, the time separation Δt must exceed:',
    options: ['Symbol period Ts', 'Channel coherence time Tc', 'Carrier period 1/fc', 'Propagation delay'],
    ans: 1,
    exp: 'Time separation Δt > Tc (often achieved via block interleaving) ensures the channel decorrelates between replicas.'
  },
  {
    topic: 'Time Diversity',
    difficulty: 'Intermediate',
    q: 'What is the main drawback of L-fold repetition coding for Time Diversity?',
    options: [
      'Requires L receive antennas',
      'Reduces net data rate by factor 1/L and adds latency',
      'Cannot be used with BPSK',
      'Requires frequency hopping'
    ],
    ans: 1,
    exp: 'Repeating each symbol L times consumes L time slots per information symbol, lowering spectral efficiency to 1/L and adding interleaver delay.'
  },
  {
    topic: 'Time Diversity',
    difficulty: 'Advanced',
    q: 'When failsafe Time Diversity becomes ineffective in a wireless link, the most likely physical cause is:',
    options: [
      'Zero mobility (stationary channel where Tc → ∞)',
      'High Doppler spread',
      'Using QPSK instead of BPSK',
      'Too many transmit antennas'
    ],
    ans: 0,
    exp: 'If Tx, Rx, and scatterers are stationary, coherence time Tc becomes very large, making time-separated repetitions highly correlated.'
  },
  {
    topic: 'Frequency Diversity',
    difficulty: 'Beginner',
    q: 'Frequency Diversity combats fading by transmitting replicas across carriers separated by at least:',
    options: ['Coherence time Tc', 'Coherence bandwidth Bc', 'Doppler shift fd', 'Guard interval Tg'],
    ans: 1,
    exp: 'Sub-bands separated by Δf ≥ Bc experience quasi-independent frequency-domain fading.'
  },
  {
    topic: 'Frequency Diversity',
    difficulty: 'Intermediate',
    q: 'Coherence bandwidth Bc is inversely proportional to which channel parameter?',
    options: ['RMS delay spread σ_τ', 'Doppler frequency fd', 'Carrier frequency fc', 'Transmit power Pt'],
    ans: 0,
    exp: 'Bc ≈ 1 / (5·σ_τ) (or 1/(2π·σ_τ)); larger multipath delay spread yields narrower coherence bandwidth.'
  },
  {
    topic: 'Frequency Diversity',
    difficulty: 'Intermediate',
    q: 'Which modern modulation technique naturally enables frequency diversity across subcarriers when paired with channel coding?',
    options: ['OFDM', 'Single-carrier AM', 'Baseband NRZ', 'FSK without hopping'],
    ans: 0,
    exp: 'OFDM splits wideband channels into narrow orthogonal subcarriers; coded bits interleaved across subcarriers harvest frequency diversity.'
  },
  {
    topic: 'Space Diversity',
    difficulty: 'Beginner',
    q: 'In an isotropic scattering environment, what minimum antenna spacing is typically required for low spatial correlation?',
    options: ['λ / 20', 'λ / 2 (half wavelength)', '100 λ', 'Exact 1 cm regardless of frequency'],
    ans: 1,
    exp: 'Under Clarke’s 2D isotropic scattering model J_0(2πd/λ), the first zero/low correlation occurs near d ≈ λ/2.'
  },
  {
    topic: 'Space Diversity',
    difficulty: 'Intermediate',
    q: 'Why is Space Diversity often preferred over Time or Frequency repetition when hardware allows?',
    options: [
      'It requires zero RF chains',
      'It achieves diversity gain without sacrificing time/bandwidth rate (full rate 1)',
      'It eliminates AWGN completely',
      'It only works in wired fiber'
    ],
    ans: 1,
    exp: 'Spatial branches operate simultaneously in the same time slot and frequency band, preserving spectral efficiency.'
  },
  {
    topic: 'Space Diversity',
    difficulty: 'Advanced',
    q: 'How does spatial correlation ρ between receive antennas affect BER performance?',
    options: [
      'Improves BER further',
      'Degrades diversity gain and shifts BER curve upward toward SISO',
      'Has zero effect on MRC',
      'Turns Rayleigh fading into AWGN'
    ],
    ans: 1,
    exp: 'Higher branch correlation reduces the effective number of independent fading degrees of freedom, increasing outage and BER.'
  },
  {
    topic: 'SC & MRC',
    difficulty: 'Beginner',
    q: 'How does Selection Combining (SC) operate across N receive branches?',
    options: [
      'Sums all branches with equal weights',
      'Selects the single branch with the highest instantaneous SNR',
      'Discards the strongest branch',
      'Averages phases without amplitude weighting'
    ],
    ans: 1,
    exp: 'SC chooses branch m = argmax_i γ_i, yielding γ_SC = max(γ_1, …, γ_N).'
  },
  {
    topic: 'SC & MRC',
    difficulty: 'Intermediate',
    q: 'In Maximum Ratio Combining (MRC), what is the combined instantaneous SNR across N branches?',
    options: [
      'γ_MRC = max(γ₁, …, γ_N)',
      'γ_MRC = γ₁ + γ₂ + … + γ_N',
      'γ_MRC = (γ₁ + … + γ_N) / N',
      'γ_MRC = min(γ₁, …, γ_N)'
    ],
    ans: 1,
    exp: 'MRC weights each branch by h_i*, maximizing output SNR to the exact sum of individual branch SNRs.'
  },
  {
    topic: 'SC & MRC',
    difficulty: 'Intermediate',
    q: 'What complex weight w_i is applied to branch i in Maximum Ratio Combining (MRC)?',
    options: ['w_i = 1', 'w_i = h_i* (complex conjugate of channel gain)', 'w_i = 1 / h_i', 'w_i = h_i* / |h_i|'],
    ans: 1,
    exp: 'Weighting by w_i = h_i* co-phases the signal and weights stronger branches proportionally to their amplitude |h_i|.'
  },
  {
    topic: 'SC & MRC',
    difficulty: 'Intermediate',
    q: 'How does Equal Gain Combining (EGC) differ from MRC?',
    options: [
      'EGC co-phases branches (w_i = h_i*/|h_i|) with unit magnitude weights instead of amplitude weighting',
      'EGC only uses 1 branch',
      'EGC requires transmit CSI',
      'EGC outperforms MRC in SNR'
    ],
    ans: 0,
    exp: 'EGC aligns branch phases without estimating/weighting by |h_i|, making its SNR slightly below MRC but above SC.'
  },
  {
    topic: 'SC & MRC',
    difficulty: 'Advanced',
    q: 'What is the average SNR gain of N-branch i.i.d. Rayleigh MRC relative to 1-branch SISO?',
    options: ['log2(N)', 'N (i.e., 10 log10(N) dB array gain)', 'Sum_{k=1}^N 1/k', '√N'],
    ans: 1,
    exp: 'E[γ_MRC] = Σ E[γ_i] = N · γ̄, whereas SC yields harmonic mean (Σ_{k=1}^N 1/k)·γ̄.'
  },
  {
    topic: 'Polarization Diversity',
    difficulty: 'Beginner',
    q: 'Polarization Diversity typically uses which two orthogonal wave orientations?',
    options: [
      'Vertical and Horizontal (or +45° / −45°)',
      'AM and FM',
      'Uplink and Downlink',
      'Time and Code'
    ],
    ans: 0,
    exp: 'Orthogonal linear (V/H or ±45°) or circular (RHCP/LHCP) polarizations allow co-located dual-branch reception.'
  },
  {
    topic: 'Polarization Diversity',
    difficulty: 'Intermediate',
    q: 'What is the maximum number of independent polarization diversity branches in a far-field transverse EM wave?',
    options: ['2', '4', '8', 'Unlimited'],
    ans: 0,
    exp: 'A transverse electromagnetic plane wave has exactly two orthogonal polarization degrees of freedom.'
  },
  {
    topic: 'Polarization Diversity',
    difficulty: 'Advanced',
    q: 'In Polarization Diversity, Cross-Polarization Discrimination (XPD) causes:',
    options: [
      'Unequal average power between the co-polarized and cross-polarized branches',
      'Infinite diversity order',
      'Complete elimination of Rayleigh fading',
      'Doubling of transmit carrier frequency'
    ],
    ans: 0,
    exp: 'Because multipath only partially depolarizes the transmitted wave, the cross-polar branch typically has lower mean power by XPD dB.'
  },
  {
    topic: 'MIMO',
    difficulty: 'Beginner',
    q: 'What does MIMO stand for in wireless communications?',
    options: [
      'Multiple Input Multiple Output',
      'Modulated Input Mixed Output',
      'Maximum Interference Minimum Output',
      'Multi-carrier Interleaved Mode'
    ],
    ans: 0,
    exp: 'MIMO uses multiple antennas at both the transmitter (input to channel) and receiver (output of channel).'
  },
  {
    topic: 'MIMO',
    difficulty: 'Intermediate',
    q: 'What is the fundamental difference between Spatial Diversity and Spatial Multiplexing?',
    options: [
      'Spatial Diversity sends redundant copies for reliability (BER); Spatial Multiplexing sends independent streams for higher data rate',
      'Spatial Diversity requires 100 antennas; Multiplexing uses 1',
      'They are identical concepts',
      'Spatial Multiplexing works only in AWGN'
    ],
    ans: 0,
    exp: 'The Diversity-Multiplexing Tradeoff (Zheng & Tse) captures how MIMO antennas can be spent on reliability (diversity) or rate (multiplexing).'
  },
  {
    topic: 'MIMO',
    difficulty: 'Advanced',
    q: 'What is the maximum diversity order achievable by an uncoded 2×2 MIMO system with i.i.d. Rayleigh links?',
    options: ['2', '3', '4 (Nt × Nr)', '8'],
    ans: 2,
    exp: 'Full spatial diversity order equals the product Nt × Nr = 2 × 2 = 4.'
  },
  {
    topic: 'Alamouti STBC',
    difficulty: 'Beginner',
    q: 'In Alamouti 2×1 Space-Time Block Coding, how many symbol periods are used to transmit two symbols (s₁, s₂)?',
    options: ['1 symbol period', '2 symbol periods (full rate = 1)', '4 symbol periods', '8 symbol periods'],
    ans: 1,
    exp: 'Two symbols are sent across two time slots, achieving full symbol rate 2/2 = 1.'
  },
  {
    topic: 'Alamouti STBC',
    difficulty: 'Intermediate',
    q: 'In slot 2 of the Alamouti 2×1 scheme, what do Tx1 and Tx2 transmit?',
    options: [
      'Tx1: s₁, Tx2: s₂',
      'Tx1: −s₂*, Tx2: s₁* (scaled by 1/√2)',
      'Tx1: 0, Tx2: 0',
      'Tx1: s₂, Tx2: s₁'
    ],
    ans: 1,
    exp: 'The orthogonal Alamouti matrix is [s₁, s₂; −s₂*, s₁*] / √2.'
  },
  {
    topic: 'Alamouti STBC',
    difficulty: 'Advanced',
    q: 'Why does 2×1 Alamouti STBC have a 3 dB SNR penalty compared to 1×2 Receive MRC at equal total Tx power?',
    options: [
      'Because total Tx power is split equally (1/2 each) across the 2 Tx antennas and only 1 Rx aperture captures power',
      'Because Alamouti has rate 1/2',
      'Because Alamouti decoding is non-linear',
      'Because Alamouti only achieves diversity order 1'
    ],
    ans: 0,
    exp: 'Both achieve diversity order 2, but 1×2 Rx MRC collects 2× total energy via two Rx antennas without splitting Tx power.'
  },
  {
    topic: 'BER & SNR',
    difficulty: 'Intermediate',
    q: 'For Gray-coded QPSK vs BPSK at the same Eb/N0 in an AWGN channel, how do their theoretical BERs compare?',
    options: [
      'QPSK has 10× worse BER',
      'They have identical BER vs Eb/N0',
      'BPSK has 4× worse BER',
      'QPSK BER is zero'
    ],
    ans: 1,
    exp: 'QPSK consists of two orthogonal BPSK streams (I and Q) each carrying half the symbol energy for 1 bit, so Eb/N0 and BER are identical.'
  },
  {
    topic: 'BER & SNR',
    difficulty: 'Intermediate',
    q: 'If a Monte Carlo simulation observes 0 bit errors in N = 10,000 simulated bits, what is the statistically honest conclusion?',
    options: [
      'True BER is proven to be exactly 0',
      'Observed errors = 0; 95% Rule-of-Three upper bound is BER < 3/10,000 = 3×10⁻⁴',
      'The channel has infinite capacity',
      'Simulation failed'
    ],
    ans: 1,
    exp: 'Zero observed errors in finite trials only bounds BER from above (Rule of Three: 3/N at ~95% confidence); true BER is never zero at finite SNR.'
  },
  {
    topic: 'BER & SNR',
    difficulty: 'Advanced',
    q: 'In our complex baseband simulation with unit symbol energy Es = 1 and k = log₂(M) bits/symbol, what is the noise variance N₀ per complex symbol at given Eb/N0 (linear)?',
    options: [
      'N₀ = 1 / (k · Eb/N0)',
      'N₀ = k · Eb/N0',
      'N₀ = 1 / Eb/N0 regardless of M',
      'N₀ = 2 · k'
    ],
    ans: 0,
    exp: 'Since Eb = Es / k = 1 / k, N0 = Eb / (Eb/N0) = 1 / (k · Eb/N0), and each real/imag component has variance N0/2.'
  }
];

let quizState = {
  questions: [],
  currentIndex: 0,
  score: 0,
  answered: false,
  difficulty: 'All',
  answers: []
};

export function renderQuiz() {
  const root = document.getElementById('section-quiz');
  if (!root) return;

  if (quizState.questions.length === 0) {
    startNewQuiz('All');
    return;
  }

  const history = getQuizHistory();
  const isFinished = quizState.currentIndex >= quizState.questions.length;

  root.innerHTML = `
    <div class="section-header">
      <div>
        <h1 class="section-title">Quiz &amp; Knowledge Assessment</h1>
        <p class="section-desc">32 engineering multiple-choice questions covering wireless fundamentals, fading, diversity combining, and Alamouti STBC.</p>
      </div>
      <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
        <select id="quiz-diff-select" class="form-control" style="width:auto;">
          <option value="All" ${quizState.difficulty === 'All' ? 'selected' : ''}>Full Assessment (32 Qs)</option>
          <option value="Beginner" ${quizState.difficulty === 'Beginner' ? 'selected' : ''}>Beginner Level</option>
          <option value="Intermediate" ${quizState.difficulty === 'Intermediate' ? 'selected' : ''}>Intermediate Level</option>
          <option value="Advanced" ${quizState.difficulty === 'Advanced' ? 'selected' : ''}>Advanced Level</option>
        </select>
        <button id="quiz-restart-btn" class="btn btn-primary">↻ Retake Quiz</button>
      </div>
    </div>

    <div class="grid-2" style="grid-template-columns: minmax(0, 2fr) minmax(280px, 1fr); align-items:start;">
      <div class="glass-panel" id="quiz-main-card"></div>

      <div class="glass-panel">
        <div class="panel-header">
          <h2 class="panel-title">Recent Saved Attempts</h2>
        </div>
        ${
          history.length === 0
            ? `<div class="empty-state" style="padding:20px;">Complete a quiz to record your score in LocalStorage.</div>`
            : `<div style="display:flex; flex-direction:column; gap:8px;">
                ${history
                  .slice(0, 6)
                  .map(
                    (h) => `
                  <div style="padding:10px 12px; border-radius:10px; background:var(--bg-elevated); border:1px solid var(--border-subtle); display:flex; justify-content:space-between; align-items:center;">
                    <div>
                      <div style="font-weight:700; font-size:0.86rem;">${h.score}/${h.total} (${h.percent}%)</div>
                      <div style="font-size:0.74rem; color:var(--text-secondary);">${h.difficulty} · ${new Date(h.date).toLocaleDateString()}</div>
                    </div>
                    <span class="badge ${h.percent >= 75 ? 'badge-success' : h.percent >= 50 ? 'badge-warning' : 'badge-danger'}">${h.grade}</span>
                  </div>`
                  )
                  .join('')}
              </div>`
        }
      </div>
    </div>
  `;

  document.getElementById('quiz-diff-select')?.addEventListener('change', (e) => {
    startNewQuiz(e.target.value);
  });
  document.getElementById('quiz-restart-btn')?.addEventListener('click', () => {
    startNewQuiz(quizState.difficulty);
  });

  if (isFinished) {
    renderQuizSummary();
  } else {
    renderCurrentQuestion();
  }
}

function startNewQuiz(difficulty) {
  const pool = difficulty === 'All' ? [...QUESTIONS] : QUESTIONS.filter((q) => q.difficulty === difficulty);
  quizState = {
    questions: pool,
    currentIndex: 0,
    score: 0,
    answered: false,
    difficulty,
    answers: []
  };
  renderQuiz();
}

function renderCurrentQuestion() {
  const card = document.getElementById('quiz-main-card');
  if (!card) return;
  const qObj = quizState.questions[quizState.currentIndex];
  const pct = Math.round(((quizState.currentIndex) / quizState.questions.length) * 100);

  card.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
      <span class="badge">${qObj.topic}</span>
      <span class="badge ${qObj.difficulty === 'Advanced' ? 'badge-danger' : qObj.difficulty === 'Intermediate' ? 'badge-warning' : 'badge-success'}">${qObj.difficulty}</span>
      <span style="font-size:0.84rem; color:var(--text-secondary);">Question <strong>${quizState.currentIndex + 1}</strong> of ${quizState.questions.length} · Score: <strong id="quiz-live-score">${quizState.score}</strong></span>
    </div>
    <div class="progress-track mb-4"><div class="progress-fill" style="width:${pct}%"></div></div>

    <h3 style="font-size:1.12rem; margin:0 0 16px;">${qObj.q}</h3>

    <div id="quiz-options-list" style="display:flex; flex-direction:column; gap:10px;">
      ${qObj.options
        .map(
          (opt, idx) => `
          <button type="button" class="quiz-option" data-opt-idx="${idx}">
            <span class="badge" style="min-width:26px; justify-content:center;">${String.fromCharCode(65 + idx)}</span>
            <span>${opt}</span>
          </button>`
        )
        .join('')}
    </div>

    <div id="quiz-feedback-box" style="display:none; margin-top:16px; padding:13px 15px; border-radius:11px;"></div>

    <div style="display:flex; justify-content:flex-end; margin-top:16px;">
      <button id="quiz-next-btn" class="btn btn-primary" style="display:none;">
        ${quizState.currentIndex + 1 === quizState.questions.length ? 'View Final Results →' : 'Next Question →'}
      </button>
    </div>
  `;

  card.querySelectorAll('.quiz-option').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (quizState.answered) return;
      quizState.answered = true;
      const chosen = Number(btn.dataset.optIdx);
      const isCorrect = chosen === qObj.ans;
      if (isCorrect) {
        quizState.score++;
        const scoreEl = document.getElementById('quiz-live-score');
        if (scoreEl) scoreEl.textContent = String(quizState.score);
      }
      quizState.answers.push({ q: qObj.q, chosen, correct: qObj.ans, isCorrect });

      card.querySelectorAll('.quiz-option').forEach((b) => {
        b.disabled = true;
        const idx = Number(b.dataset.optIdx);
        if (idx === qObj.ans) b.classList.add('correct');
        else if (idx === chosen && !isCorrect) b.classList.add('wrong');
      });

      const fb = document.getElementById('quiz-feedback-box');
      fb.style.display = 'block';
      fb.style.background = isCorrect ? 'rgba(52,211,153,0.12)' : 'rgba(251,113,133,0.12)';
      fb.style.border = `1px solid ${isCorrect ? 'rgba(52,211,153,0.4)' : 'rgba(251,113,133,0.4)'}`;
      fb.innerHTML = `
        <strong style="color:${isCorrect ? 'var(--accent-emerald)' : 'var(--accent-rose)'};">
          ${isCorrect ? '✓ Correct!' : `✕ Incorrect — Correct answer is ${String.fromCharCode(65 + qObj.ans)}`}
        </strong>
        <p style="margin:6px 0 0; font-size:0.88rem; color:var(--text-secondary);">${qObj.exp}</p>
      `;

      document.getElementById('quiz-next-btn').style.display = 'inline-flex';
    });
  });

  document.getElementById('quiz-next-btn')?.addEventListener('click', () => {
    quizState.currentIndex++;
    quizState.answered = false;
    if (quizState.currentIndex >= quizState.questions.length) {
      const total = quizState.questions.length;
      const percent = Math.round((quizState.score / total) * 100);
      const grade = percent >= 85 ? 'Distinction' : percent >= 70 ? 'First Class' : percent >= 50 ? 'Pass' : 'Review';
      saveQuizAttempt({
        date: new Date().toISOString(),
        difficulty: quizState.difficulty,
        score: quizState.score,
        total,
        percent,
        grade
      });
      showToast(`Quiz completed: ${quizState.score}/${total} (${percent}%)`);
      renderQuiz();
    } else {
      renderCurrentQuestion();
    }
  });
}

function renderQuizSummary() {
  const card = document.getElementById('quiz-main-card');
  if (!card) return;
  const total = quizState.questions.length;
  const percent = Math.round((quizState.score / total) * 100);

  card.innerHTML = `
    <div style="text-align:center; padding:18px 10px;">
      <div class="badge ${percent >= 70 ? 'badge-success' : 'badge-warning'}" style="font-size:0.85rem;">Assessment Completed</div>
      <h2 style="font-size:2rem; margin:12px 0 4px;">${quizState.score} / ${total} (${percent}%)</h2>
      <p style="color:var(--text-secondary); margin-bottom:20px;">
        ${percent >= 80 ? 'Excellent mastery of wireless diversity theory and combining mathematics!' : percent >= 60 ? 'Good foundation. Review any missed explanations below.' : 'Revisit the Theory and Diversity Labs to strengthen core concepts.'}
      </p>
      <button class="btn btn-primary" id="quiz-summary-retake">↻ Retake Assessment</button>
    </div>
    <div style="margin-top:18px; display:flex; flex-direction:column; gap:8px; max-height:360px; overflow-y:auto;">
      ${quizState.answers
        .map(
          (a, i) => `
          <div style="padding:10px 12px; border-radius:9px; border:1px solid ${a.isCorrect ? 'rgba(52,211,153,0.35)' : 'rgba(251,113,133,0.35)'}; background:var(--bg-elevated); font-size:0.83rem;">
            <strong>Q${i + 1}:</strong> ${a.q} — <strong style="color:${a.isCorrect ? 'var(--accent-emerald)' : 'var(--accent-rose)'};">${a.isCorrect ? 'Correct' : 'Incorrect'}</strong>
          </div>`
        )
        .join('')}
    </div>
  `;

  document.getElementById('quiz-summary-retake')?.addEventListener('click', () => {
    startNewQuiz(quizState.difficulty);
  });
}
