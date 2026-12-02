/**
 * app.js
 * Main application entry point: wires navigation, section renderers,
 * shared state, and the About Project view.
 */

import { renderAnalytics } from './analytics.js';
import { renderApplications } from './applications.js';
import { renderComparison } from './comparison.js';
import { renderDashboard } from './dashboard.js';
import { renderDiversityModule } from './diversity-ui.js';
import { initNavigation, navigateTo, registerSectionHandler } from './navigation.js';
import { renderQuiz } from './quiz.js';
import { renderReports } from './reports.js';
import { renderSimulator } from './simulator.js';
import { renderTheory } from './theory.js';

const appState = {
  simStatus: 'Ready (Idle)',
  latestSweep: null,
  latestComparison: null,
  onSimulationComplete: () => {
    renderDashboard(appState);
  },
  onHistorySaved: () => {
    renderDashboard(appState);
  },
  onComparisonComplete: () => {
    renderDashboard(appState);
  }
};

function renderAboutProject() {
  const root = document.getElementById('section-about');
  if (!root) return;

  root.innerHTML = `
    <div class="section-header">
      <div>
        <h1 class="section-title">About DTCAS Project</h1>
        <p class="section-desc">B.Tech Computer Science / Communication Engineering Final-Year Capstone Platform.</p>
      </div>
    </div>

    <div class="grid-2">
      <div class="glass-panel">
        <h2 class="panel-title" style="color:var(--accent-cyan); margin-bottom:10px;">System Architecture &amp; Engineering Rigor</h2>
        <p style="font-size:0.9rem; color:var(--text-secondary);">
          <strong>DTCAS (Diversity Technique Comparison &amp; Analysis System)</strong> is a browser-native wireless communication
          simulation laboratory built with modular ES6 JavaScript, Web Workers for non-blocking Monte Carlo execution,
          Chart.js for interactive analytics, jsPDF for engineering report export, and LocalStorage persistence.
        </p>
        <ul style="font-size:0.87rem; color:var(--text-secondary); padding-left:18px; line-height:1.7;">
          <li><strong>Pure DSP Engine:</strong> Complex baseband modulation (BPSK, QPSK, 16-QAM), AWGN, Rayleigh, Rician (K-factor), Cholesky correlated fading, SC/EGC/MRC, Time, Frequency, Polarization (XPD), and Alamouti 2×1 / 2×2 STBC.</li>
          <li><strong>No Fabricated Numbers:</strong> Every BER, SER, outage probability, and constellation scatter point is computed live from Monte Carlo trials.</li>
          <li><strong>Statistical Honesty:</strong> Reports 95% Wilson confidence intervals and Rule-of-Three upper bounds whenever 0 bit errors are observed.</li>
        </ul>
      </div>

      <div class="glass-panel">
        <h2 class="panel-title" style="color:var(--accent-cyan); margin-bottom:10px;">Documented Assumptions &amp; Limitations</h2>
        <ul style="font-size:0.87rem; color:var(--text-secondary); padding-left:18px; line-height:1.7;">
          <li><strong>SNR Convention:</strong> Uses average bit SNR <em>E<sub>b</sub>/N<sub>0</sub></em> (dB) with unit average constellation energy <em>E<sub>s</sub> = 1</em> and flat symbol-by-symbol quasi-static fading.</li>
          <li><strong>Energy Normalization:</strong> Time and Frequency repetition modes normalize per-branch transmit power by <em>1/L</em> so total transmitted bit energy matches SISO, while explicitly showing the <em>1/L</em> code-rate reduction.</li>
          <li><strong>Channel Estimation:</strong> Assumes ideal coherent channel state information (CSI) at the receiver for MRC, EGC, and Alamouti decoding.</li>
          <li><strong>Browser Runtime:</strong> Designed to run offline or via VS Code Live Server with zero external paid APIs.</li>
        </ul>
      </div>
    </div>
  `;
}

document.addEventListener('DOMContentLoaded', () => {
  initNavigation(() => {
    renderDashboard(appState);
  });

  registerSectionHandler('dashboard', () => renderDashboard(appState));
  registerSectionHandler('theory', (opts) => renderTheory(opts));
  registerSectionHandler('techniques', (opts) => renderDiversityModule(opts));
  registerSectionHandler('simulator', () => renderSimulator(appState));
  registerSectionHandler('comparison', () => renderComparison(appState));
  registerSectionHandler('analytics', () => renderAnalytics(appState));
  registerSectionHandler('applications', () => renderApplications());
  registerSectionHandler('quiz', () => renderQuiz());
  registerSectionHandler('reports', () => renderReports(appState));
  registerSectionHandler('about', () => renderAboutProject());

  // Render initial dashboard immediately
  navigateTo('dashboard');
});
